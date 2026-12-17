import AdmZip from 'adm-zip';
import { ZipArchive } from 'archiver';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AssemblePackCallback, FinalizePackCallback } from '../shared/assembly';
import { pathExists } from '../shared/assembly';
import { generateManifest, type ManifestDependency } from '../shared/metadata';
import { finalizeZipToFile, writeZipToFile } from '../shared/zip';

const DEFAULT_VERSION = [1, 0, 0] as const;

interface Manifest {
  header: {
    uuid: string;
    version?: number[];
  };
}

const sanitizePackNameForFolder = (name: string): string => {
  const sanitizedName = name
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (sanitizedName.length === 0) {
    return 'addon';
  }

  return sanitizedName;
};

const extractDependencyFromManifest = (manifestContent: string): ManifestDependency | null => {
  try {
    const manifest = JSON.parse(manifestContent) satisfies Manifest;

    if (!manifest.header.uuid) {
      return null;
    }

    return {
      uuid: manifest.header.uuid,
      version: manifest.header.version || [...DEFAULT_VERSION],
    };
  } catch {
    return null;
  }
};

const getAddonPackDependencies = (zip: AdmZip): ManifestDependency[] => {
  const bpManifestEntries = zip.getEntries()
    .filter(e => !e.isDirectory && /^[^/]+_bp\/manifest\.json$/.test(e.entryName))
    .sort((a, b) => a.entryName.localeCompare(b.entryName));

  const dependencies: ManifestDependency[] = [];

  for (const entry of bpManifestEntries) {
    const content = entry.getData().toString('utf8');
    const dep = extractDependencyFromManifest(content);

    if (!dep) {
      console.warn(`Addon pack manifest at ${entry.entryName} is invalid. Skipping dependency entry.`);

      continue;
    }

    dependencies.push(dep);
  }

  return dependencies;
};

async function samePackOutput(first: string, second: string): Promise<boolean> {
  const [firstEntries, secondEntries] = await Promise.all([
    readdir(first, { withFileTypes: true }),
    readdir(second, { withFileTypes: true }),
  ]);

  if (firstEntries.length !== secondEntries.length) {
    return false;
  }

  const matchingEntries = new Map(secondEntries.map(entry => [entry.name, entry]));

  for (const entry of firstEntries) {
    const match = matchingEntries.get(entry.name);
    const firstPath = join(first, entry.name);
    const secondPath = join(second, entry.name);

    if (entry.isDirectory() && match?.isDirectory()) {
      if (!(await samePackOutput(firstPath, secondPath))) {
        return false;
      }
    } else if (entry.isFile() && match?.isFile()) {
      const [firstFile, secondFile] = await Promise.all([readFile(firstPath), readFile(secondPath)]);

      if (!firstFile.equals(secondFile)) {
        return false;
      }
    } else {
      return false;
    }
  }

  return true;
}

export const assembleAddons: AssemblePackCallback = async (
  packsPaths,
  assemblyZipPath,
  config,
) => {
  const zip = new ZipArchive();
  const writtenDirs = new Map<string, string>();

  for (const packPath of packsPaths) {
    if (!packPath.startsWith('files/')) {
      continue;
    }

    const builtPackRootPath = join(
      config.storageUrl,
      'addons',
      packPath,
      'build',
      'bedrock-tweaks',
    );

    if (!(await pathExists(builtPackRootPath))) {
      console.warn(`Addon build directory ${builtPackRootPath} does not exist. Skipping.`);

      continue;
    }

    const builtEntries = await readdir(builtPackRootPath, { withFileTypes: true });

    for (const entry of builtEntries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const sourcePath = join(builtPackRootPath, entry.name);
      const previousPath = writtenDirs.get(entry.name);

      if (previousPath) {
        if (!(await samePackOutput(previousPath, sourcePath))) {
          throw new Error(`Duplicate addon output folder ${entry.name} has different contents.`);
        }

        continue;
      }

      zip.directory(sourcePath, entry.name);
      writtenDirs.set(entry.name, sourcePath);
    }
  }

  if (writtenDirs.size === 0) {
    throw new Error('No addon outputs were found for the selected packs.');
  }

  await finalizeZipToFile(zip, assemblyZipPath);
};

export const finalizeAddons: FinalizePackCallback = async (
  createPackDto,
  assemblyZipPath,
  outputPath,
  downloadUrl,
  config,
) => {
  const addonPackFolderName = sanitizePackNameForFolder(createPackDto.name);
  const zip = new AdmZip(assemblyZipPath);
  const dependencies = getAddonPackDependencies(zip);

  if (dependencies.length === 0) {
    throw new Error('No addon pack dependencies were found in assembled output.');
  }

  const manifest = await generateManifest(
    createPackDto,
    downloadUrl,
    'addons',
    config,
    { dependencies },
  );
  const [packIconBuffer, creditsBuffer] = await Promise.all([
    readFile('./assets/images/pack_icon.png'),
    readFile('./assets/text/credits.txt'),
  ]);

  zip.addFile(`${addonPackFolderName}/manifest.json`, Buffer.from(manifest));
  zip.addFile(`${addonPackFolderName}/pack_icon.png`, packIconBuffer);
  zip.addFile('credits.txt', creditsBuffer);

  await writeZipToFile(zip, outputPath);
};
