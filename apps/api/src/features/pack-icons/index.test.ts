import type { Config } from '@/config';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPackIconsApp } from './index';

describe('local pack icons', () => {
  let storageUrl: string;
  let config: Config;
  const pngPath = '/static/resource_packs/files/aesthetic/cherry_picking/pack_icon.png';
  const gifPath = '/static/crafting_tweaks/files/recipes/nested/animated/pack_icon.gif';
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const gif = Buffer.from('GIF89a');

  beforeAll(async () => {
    storageUrl = await fs.mkdtemp(join(tmpdir(), 'bt-pack-icons-'));
    config = { storageUrl, sharesDir: join(storageUrl, 'shares'), production: false, nodePort: 8000, metadataAuthors: 'BedrockTweaks' };

    for (const [path, contents] of [[pngPath, png], [gifPath, gif]] as const) {
      const diskPath = join(storageUrl, path.replace('/static/', ''));

      await fs.mkdir(dirname(diskPath), { recursive: true });
      await fs.writeFile(diskPath, contents);
    }

    await fs.writeFile(join(storageUrl, 'pack_icon.png'), png);
    await fs.writeFile(join(storageUrl, 'resource_packs', 'packs.json'), '{}');
  });

  afterAll(async () => {
    await fs.rm(storageUrl, { recursive: true, force: true });
  });

  it('serves PNG and GIF icons, including nested categories', async () => {
    const app = createPackIconsApp(config);

    for (const [path, contentType, contents] of [[pngPath, 'image/png', png], [gifPath, 'image/gif', gif]] as const) {
      const response = await app.request(path);

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe(contentType);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(contents);
    }
  });

  it.each([
    '/static/resource_packs/files/aesthetic/missing/pack_icon.png',
    '/static/resource_packs/packs.json',
    '/static/private/files/category/pack/pack_icon.png',
    '/static/resource_packs/files/aesthetic/cherry_picking/manifest.json',
    '/static/resource_packs/files/%2e%2e%5c%2e%2e%5c/pack_icon.png',
  ])('returns 404 for missing icons and paths outside pack icons: %s', async (path) => {
    const response = await createPackIconsApp(config).request(path);

    expect(response.status).toBe(404);
  });

  it('does not serve icons from the production API', async () => {
    const response = await createPackIconsApp({ ...config, production: true }).request(pngPath);

    expect(response.status).toBe(404);
  });
});
