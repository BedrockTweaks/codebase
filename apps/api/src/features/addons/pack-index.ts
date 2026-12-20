import type { IconExtension } from '@bt/types';
import AdmZip from 'adm-zip';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';

const version = z.union([
  z.string().regex(/^\d+\.\d+\.\d+$/).transform(value => value.split('.').map(Number)),
  z.array(z.int().nonnegative()).length(3),
]);
const uuid = z.guid().toLowerCase();
const packDependency = z.object({ uuid, version: version.transform(parts => parts.join('.')) });
const manifestSchema = z.object({
  header: z.object({
    uuid,
    name: z.string().min(1),
    description: z.string().optional(),
    version,
    min_engine_version: version,
  }),
  modules: z.array(z.object({ type: z.string() })).min(1),
  dependencies: z.array(z.union([packDependency, z.object({ module_name: z.string() })])).default([]),
});

export interface ResolvedPack {
  id: string;
  uuid: string;
  version: string;
  name: string;
  kind: 'behavior' | 'resource';
  directory: string;
  folder: string;
  source: { type: 'brpak'; archives: string[] } | { type: 'mcpack'; filename: string };
  digest: string;
  minEngineVersion: number[];
  dependencies: z.infer<typeof packDependency>[];
}

interface BuiltPack extends ResolvedPack {
  description?: string;
  iconPath?: string;
  iconExtension?: IconExtension;
}

interface PackIndex {
  revision: string;
  get: (path: string) => BuiltPack;
  resolve: (paths: Iterable<string>) => BuiltPack[];
}

// Avoid reading every archive again on each request. A replaced or edited file invalidates its digest.
const digests = new Map<string, { stamp: string; digest: string }>();
const sharedPacks = new Map<string, { stamp: string; pack: BuiltPack }>();

async function archiveStamp(file: string): Promise<string> {
  const info = await stat(file, { bigint: true });

  if (!info.size) {
    throw new Error(`Empty add-on archive: ${file}`);
  }

  return `${info.ino}:${info.size}:${info.ctimeNs}:${info.mtimeNs}`;
}

async function archiveDigest(file: string): Promise<string> {
  const stamp = await archiveStamp(file);
  const previous = digests.get(file);

  if (previous?.stamp === stamp) {
    return previous.digest;
  }

  const hash = createHash('sha256');

  for await (const chunk of createReadStream(file)) {
    hash.update(chunk);
  }

  const digest = hash.digest('hex');

  digests.set(file, { stamp, digest });

  return digest;
}

function packDetails(json: string, folder: string): Omit<BuiltPack, 'id' | 'directory' | 'source' | 'digest'> {
  const { header, dependencies, modules } = manifestSchema.parse(JSON.parse(json));
  const resource = modules.some(module => module.type === 'resources');
  const behavior = modules.some(module => module.type === 'data' || module.type === 'script');

  if (behavior === resource || !/^[@\w+-][@\w.+-]*$/.test(folder)) {
    throw new Error(`Invalid add-on modules or folder: ${folder}`);
  }

  return {
    uuid: header.uuid,
    name: header.name,
    description: header.description,
    version: header.version.join('.'),
    minEngineVersion: header.min_engine_version,
    kind: resource ? 'resource' : 'behavior',
    dependencies: dependencies.filter(dependency => 'uuid' in dependency),
    folder,
  };
}

async function readPack(root: string, project: string, folder: string): Promise<BuiltPack> {
  const build = `${project}/build/${folder}`;
  const directory = join(root, project, 'dist', folder);
  const [json, files, outputs] = await Promise.all([
    readFile(join(root, build, 'manifest.json'), 'utf8'),
    readdir(join(root, build)),
    readdir(directory, { withFileTypes: true }),
  ]);
  const archives = outputs.filter(file => file.isFile() && file.name.endsWith('.brpak')).map(file => file.name).sort();

  if (!archives.length || archives.some(name => !/^[@\w+-][@\w.+-]*\.brpak$/.test(name))) {
    throw new Error(`Invalid BRPAK output: ${directory}`);
  }

  const hash = createHash('sha256').update(json);

  for (const archive of archives) {
    hash.update(archive).update(await archiveDigest(join(directory, archive)));
  }

  const iconExtension = (['png', 'gif'] as const).find(ext => files.includes(`pack_icon.${ext}`));

  return {
    ...packDetails(json, folder),
    id: `${project.slice('files/'.length)}/${folder}`,
    directory,
    source: { type: 'brpak', archives },
    digest: hash.digest('hex'),
    ...(iconExtension ? { iconExtension, iconPath: `${build}/pack_icon.${iconExtension}` } : {}),
  };
}

async function readSharedPack(directory: string, filename: string): Promise<BuiltPack> {
  const file = join(directory, filename);
  const stamp = await archiveStamp(file);
  const cached = sharedPacks.get(file);

  if (cached?.stamp === stamp) {
    return cached.pack;
  }

  const bytes = await readFile(file);
  const archive = new AdmZip(bytes);
  const entries = archive.getEntries().filter(entry => !entry.isDirectory);
  const names = new Set<string>();

  for (const { entryName } of entries) {
    const key = entryName.toLowerCase();

    if (names.has(key) || /[\\:\0]/.test(key) || key.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error(`Invalid or duplicate MCPACK entry in ${filename}: ${entryName}`);
    }

    names.add(key);
  }

  const manifest = archive.readAsText('manifest.json');

  if (!manifest) {
    throw new Error(`Missing root manifest.json in ${filename}`);
  }

  const pack: BuiltPack = {
    ...packDetails(manifest, filename.slice(0, -'.mcpack'.length)),
    id: `dependencies/${filename}`,
    directory,
    source: { type: 'mcpack', filename },
    digest: createHash('sha256').update(bytes).digest('hex'),
  };

  sharedPacks.set(file, { stamp, pack });

  return pack;
}

async function readDependencies(root: string): Promise<{ path: string; pack: BuiltPack }[]> {
  const directory = join(root, 'dependencies');
  const files = await readdir(directory, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  });

  return Promise.all(files.filter(file => file.isFile() && /\.mcpack$/i.test(file.name)).map(async file => ({
    path: `dependencies/${file.name}`,
    pack: await readSharedPack(directory, file.name),
  })));
}

/** Index enabled projects and the shared artifacts referenced by their manifests. */
export async function readPackIndex(root: string, projects: Set<string>, source: string): Promise<PackIndex> {
  const groups = await Promise.all([...projects].map(async (project) => {
    const folders = await readdir(join(root, project, 'build'), { withFileTypes: true });

    return Promise.all(folders.filter(folder => folder.isDirectory()).map(async folder => ({
      path: `${project}/${folder.name}`,
      pack: await readPack(root, project, folder.name),
    })));
  }));

  groups.push(await readDependencies(root));

  const byPath = new Map<string, BuiltPack>();
  const byId = new Map<string, BuiltPack>();
  const hash = createHash('sha256').update(source);

  for (const { path, pack } of groups.flat().sort((a, b) => a.path.localeCompare(b.path))) {
    const id = `${pack.uuid}@${pack.version}`;

    if (byId.has(id)) {
      throw new Error(`Duplicate add-on pack ${id} at ${path}`);
    }

    byPath.set(path, pack);
    byId.set(id, pack);
    hash.update(path).update(pack.digest);
  }

  function get(path: string): BuiltPack {
    const pack = byPath.get(`files/${path}`);

    if (!pack) {
      throw new Error(`Missing add-on build for ${path}`);
    }

    return pack;
  }

  function resolve(paths: Iterable<string>): BuiltPack[] {
    const selected = new Map<string, BuiltPack>();
    const folders = new Set(['bedrocktweaks']);

    function add(pack: BuiltPack): void {
      const previous = selected.get(pack.uuid);

      if (previous === pack) {
        return;
      }

      if (previous || folders.has(pack.folder.toLowerCase())) {
        throw new Error(`Conflicting add-on versions or folder names for ${pack.folder} (${pack.uuid})`);
      }

      // Register first because paired behavior and resource packs can refer to each other.
      selected.set(pack.uuid, pack);
      folders.add(pack.folder.toLowerCase());

      for (const { uuid, version } of pack.dependencies) {
        const dependency = byId.get(`${uuid}@${version}`);

        if (!dependency) {
          throw new Error(`${pack.folder} requires missing add-on pack ${uuid}@${version}`);
        }

        add(dependency);
      }
    }

    for (const path of paths) {
      add(get(path));
    }

    return [...selected.values()];
  }

  return { revision: hash.digest('hex'), get, resolve };
}
