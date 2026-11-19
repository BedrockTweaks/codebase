import { shareCodePrefix, shareCodeSchema, sharedPackSchema, type SharedPack } from '@bt/types';
import { randomBytes, randomUUID } from 'node:crypto';
import { link, mkdir, opendir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const DEFAULT_SHARES_MAX_BYTES = 128 * 1024 * 1024;
const alphabet = '0123456789abcdefghjkmnpqrstvwxyz';

interface ShareDirectory {
  usage: ShareDirectoryUsage | undefined;
  writes: Promise<void>;
}

interface ShareDirectoryUsage {
  bytes: number;
  otherBytes: number;
  shares: Map<string, number>;
}

const shareDirectories = new Map<string, ShareDirectory>();

function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

async function measureShareDirectory(directory: string): Promise<ShareDirectoryUsage> {
  await mkdir(directory, { recursive: true, mode: 0o750 });
  const entries = await opendir(directory);
  const shares: Array<{ name: string; size: number; mtimeMs: number }> = [];
  let bytes = 0;
  let otherBytes = 0;

  for await (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const { size, mtimeMs } = await stat(join(directory, entry.name));

    bytes += size;

    if (entry.name.endsWith('.json') && shareCodeSchema.safeParse(entry.name.slice(0, -5)).success) {
      shares.push({ name: entry.name, size, mtimeMs });
    } else {
      otherBytes += size;
    }
  }

  shares.sort((a, b) => a.mtimeMs - b.mtimeMs || a.name.localeCompare(b.name));

  return { bytes, otherBytes, shares: new Map(shares.map(share => [share.name, share.size])) };
}

async function writeShare(directory: string, payload: string, section: SharedPack['section']): Promise<string> {
  const pending = join(directory, `.${randomUUID()}.tmp`);

  try {
    await writeFile(pending, payload, { flag: 'wx', mode: 0o640 });

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = Array.from(randomBytes(8), byte => alphabet[byte & 31]).join('');
      const code = shareCodePrefix[section] + suffix;

      try {
        // Publish a complete file without replacing an existing share on collision.
        await link(pending, join(directory, `${code}.json`));

        return code;
      } catch (error) {
        if (!hasErrorCode(error, 'EEXIST')) {
          throw error;
        }
      }
    }

    throw new Error('Could not allocate a share code.');
  } finally {
    await rm(pending, { force: true });
  }
}

export async function saveShare(directory: string, pack: SharedPack, maxBytes: number): Promise<string | null> {
  const path = resolve(directory);
  const payload = JSON.stringify(pack);
  const bytes = Buffer.byteLength(payload);

  if (bytes > maxBytes) {
    return null;
  }

  const storage = shareDirectories.get(path) ?? { usage: undefined, writes: Promise.resolve() };

  shareDirectories.set(path, storage);

  // Rotate and publish under the same queue so concurrent requests stay within the limit.
  const write = storage.writes.then(async (): Promise<string | null> => {
    const usage = storage.usage ??= await measureShareDirectory(path);

    if (usage.otherBytes + bytes > maxBytes) {
      return null;
    }

    try {
      for (const [name, size] of usage.shares) {
        if (usage.bytes + bytes <= maxBytes) {
          break;
        }

        await rm(join(path, name), { force: true });
        usage.shares.delete(name);
        usage.bytes -= size;
      }

      const code = await writeShare(path, payload, pack.section);

      usage.shares.set(`${code}.json`, bytes);
      usage.bytes += bytes;

      return code;
    } catch (error) {
      storage.usage = undefined;
      throw error;
    }
  });

  storage.writes = write.then(() => undefined, () => undefined);

  return write;
}

export async function loadShare(directory: string, code: string): Promise<SharedPack | null> {
  try {
    const payload = await readFile(join(directory, `${code}.json`), 'utf8');

    return sharedPackSchema.parse(JSON.parse(payload));
  } catch (error) {
    if (hasErrorCode(error, 'ENOENT')) {
      return null;
    }

    throw error;
  }
}
