import type { Config } from '@/config';
import type { CreatePackDto } from '@bt/types';
import AdmZip from 'adm-zip';
import { ZipArchive } from 'archiver';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import type { AssemblyPlan } from '../shared/create-pack';
import type { DownloadPack } from '../shared/download-analytics';
import { generateManifest } from '../shared/metadata';
import { finalizeZipToFile, writeZipToFile } from '../shared/zip';
import { getAddonCatalog, type ResolvedPack } from './catalog';

const describePack = ({ id, uuid, version, kind, minEngineVersion, dependencies }: ResolvedPack): DownloadPack => ({
  id, uuid, version, kind, minEngineVersion, dependencies,
});

export const prepareAddons = async (selection: CreatePackDto, config: Config): Promise<AssemblyPlan> => {
  const catalog = await getAddonCatalog(config);
  const { packs, minEngineVersion, combinations, selectedPacks } = catalog.resolve(selection);
  const root = join(config.storageUrl, 'addons');

  return {
    revision: catalog.revision,
    selectedPacks: selectedPacks.map(describePack),
    combinations,
    minEngineVersion,
    packsPaths: packs.map(pack => relative(root, pack.directory)),
    includedPacks: packs.map(describePack),
    assemble: async (assemblyZipPath): Promise<void> => {
      const zip = new ZipArchive({ store: true });

      for (const { directory, folder, source, digest } of packs) {
        if (source.type === 'mcpack') {
          const bytes = await readFile(join(directory, source.filename));

          if (createHash('sha256').update(bytes).digest('hex') !== digest) {
            throw new Error(`Shared pack changed during assembly: ${source.filename}`);
          }

          // The activation pack and each dependency occupy a sibling folder in the MCADDON.
          for (const entry of new AdmZip(bytes).getEntries()) {
            if (!entry.isDirectory) {
              zip.append(entry.getData(), { name: `${folder}/${entry.entryName}` });
            }
          }

          continue;
        }

        for (const filename of source.archives) {
          // A concurrent rebuild may remove the file. Fail the request instead of
          // caching a ZIP that lacks a dependency of the activation pack.
          const bytes = await readFile(join(directory, filename));

          zip.append(bytes, { name: `${folder}/${filename}` });
        }
      }

      await finalizeZipToFile(zip, assemblyZipPath);
    },
    finalize: async (assemblyZipPath, outputPath, downloadUrl): Promise<void> => {
      const [manifest, icon, credits] = await Promise.all([
        generateManifest(selection, downloadUrl, {
          listing: catalog.listing,
          minEngineVersion,
          combinations,
          dependencies: packs.map(({ uuid, version }) => ({ uuid, version })),
        }, config),
        readFile('./assets/images/pack_icon.png'),
        readFile('./assets/text/credits.txt'),
      ]);
      const zip = new AdmZip(assemblyZipPath);

      zip.addFile('BedrockTweaks/manifest.json', Buffer.from(manifest));
      zip.addFile('BedrockTweaks/pack_icon.png', icon);
      zip.addFile('credits.txt', credits);
      await writeZipToFile(zip, outputPath);
    },
  };
};
