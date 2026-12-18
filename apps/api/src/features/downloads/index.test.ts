import type { Config } from '@/config';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateDownloadId, prepareDownloadPath } from '../shared/cache';
import { createDownloadsApp } from './index';

describe('development downloads', () => {
  const id = generateDownloadId();
  let config: Config;
  let cacheDir: string;

  beforeAll(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), 'bt-local-downloads-'));
    config = { cacheDir, production: false, nodePort: 8000, storageUrl: '', metadataAuthors: 'Bedrock Tweaks' };

    for (const file of ['test.mcpack', 'test.mcaddon', 'test.zip']) {
      await writeFile(await prepareDownloadPath(id, file, config), file);
    }
  });

  afterAll(async () => {
    await rm(cacheDir, { recursive: true, force: true });
  });

  it.each(['test.mcpack', 'test.mcaddon'])('serves %s as a downloadable attachment', async (file) => {
    const response = await createDownloadsApp(config).request(`/download/${id}/${file}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toBe(`attachment; filename="${file}"`);
    expect(await response.text()).toBe(file);
  });

  it('only serves generated filenames and IDs in development', async () => {
    const app = createDownloadsApp(config);

    for (const path of ['cache/test.mcaddon', `${id}/test.zip`, `${id}/other.mcpack`, `${id}/a%2f..%2ftest.mcaddon`]) {
      const response = await app.request(`/download/${path}`);

      expect(response.status).toBe(404);
      expect(response.headers.has('Content-Disposition')).toBe(false);
    }

    const production = createDownloadsApp({ ...config, production: true });

    expect((await production.request(`/download/${id}/test.mcaddon`)).status).toBe(404);
  });
});
