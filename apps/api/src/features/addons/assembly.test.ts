import { getConfig } from '@/config';
import { addonListingSchema, generatedPackResponseSchema, type CreatePackDto } from '@bt/types';
import AdmZip from 'adm-zip';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, unlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { computeAssemblyCacheKey, getAssembledPackPath, initCacheDir } from '../shared/cache';
import { getDownloadAnalyticsDir } from '../shared/download-analytics';
import { prepareAddons } from './assembly';
import { addonsApp } from './index';

const timer = { uuid: '11111111-2222-3333-4444-555555555555', version: '2.1.0' };
const counter = { uuid: '22222222-2222-3333-4444-555555555555', version: '1.0.0' };
const ui = { uuid: '33333333-2222-3333-4444-555555555555', version: '3.2.1' };
const extra = { uuid: '44444444-2222-3333-4444-555555555555', version: '2.0.0' };
const bundle = { uuid: '55555555-2222-3333-4444-555555555555', version: '1.2.0' };
const selection: CreatePackDto = {
  name: 'Time Tools',
  categories: [{ id: 'utility', packs: ['tools/timer_bp', 'tools/counter_bp'] }],
};

describe('add-on downloads', () => {
  let root: string;
  let cacheDir: string;
  let downloadsDir: string;
  let uiArchive: string;

  function uiPack(content = 'shared'): Buffer {
    const zip = new AdmZip();

    zip.addFile('manifest.json', Buffer.from(JSON.stringify({
      header: { ...ui, name: 'Shared UI', version: [3, 2, 1], min_engine_version: [1, 21, 80] },
      modules: [{ type: 'resources' }],
    })));
    zip.addFile('textures/ui/frame.png', Buffer.from(content));

    return zip.toBuffer();
  }

  const write = async (path: string, value: string | Buffer): Promise<void> => {
    const file = join(root, 'addons', path);

    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, value);
  };

  const request = async (dto: CreatePackDto): Promise<Response> => addonsApp.request('/api/addons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  const download = async (name = selection.name, categories = selection.categories): Promise<{ zip: AdmZip; url: string }> => {
    const response = await request({ name, categories });

    expect(response.status).toBe(200);

    const { downloadUrl, packName } = generatedPackResponseSchema.parse(await response.json());

    expect(packName).toBe(name);

    const path = new URL(downloadUrl).pathname.split('/').slice(-2);

    return { zip: new AdmZip(join(downloadsDir, ...path)), url: downloadUrl };
  };

  const cachedZips = async (): Promise<string[]> => (await readdir(cacheDir)).filter(file => file.endsWith('.zip'));
  const analytics = async (): Promise<unknown[]> => (await readFile(join(getDownloadAnalyticsDir(getConfig()), 'generated.jsonl'), 'utf8'))
    .trim().split('\n').map(line => JSON.parse(line));

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'bt-addons-'));
    cacheDir = join(root, 'cache');
    downloadsDir = join(root, 'downloads');
    uiArchive = join(root, 'addons/dependencies/ui.mcpack');
    vi.stubEnv('STORAGE_URL', root);
    vi.stubEnv('PRODUCTION', 'false');
    vi.stubEnv('CACHE_DIR', root);
    vi.stubEnv('DOWNLOADS_DIR', downloadsDir);
    vi.stubEnv('METADATA_AUTHORS', 'BedrockTweaks');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await initCacheDir(getConfig());
    await write('packs.json', JSON.stringify({
      section: 'addons',
      categories: [{
        id: 'utility',
        name: 'Utility',
        packs: [{ path: 'tools/timer_bp' }, { path: 'tools/counter_bp' }, { path: 'tools/extra_bp' }],
      }],
      combinations: [{
        id: 'utility/tools/bundle_bp',
        combines: ['utility/tools/timer_bp', 'utility/tools/extra_bp'],
      }],
    }));

    const tools = 'files/utility/tools';

    for (const [folder, header] of Object.entries({ timer_bp: timer, counter_bp: counter, extra_bp: extra, bundle_bp: bundle })) {
      await write(`${tools}/build/${folder}/manifest.json`, JSON.stringify({
        header: { ...header, name: folder === 'timer_bp' ? 'Timer' : folder, min_engine_version: '1.21.20' },
        modules: [{ type: 'data' }],
        dependencies: [ui, { module_name: '@minecraft/server', version: '2.0.0' }],
      }));
      await write(`${tools}/dist/${folder}/${folder}.brpak`, folder);
    }

    await write(`${tools}/build/timer_bp/pack_icon.png`, 'icon');
    await write(`${tools}/dist/timer_bp/unrelated.txt`, 'unrelated');
    await write('dependencies/ui.mcpack', uiPack());
    const unused = new AdmZip();

    unused.addFile('manifest.json', Buffer.from(JSON.stringify({
      header: { uuid: '66666666-2222-3333-4444-555555555555', version: '1.0.0', name: 'Unused', min_engine_version: '1.26.99' },
      modules: [{ type: 'resources' }],
    })));
    await write('dependencies/unused.mcpack', unused.toBuffer());
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  });

  it('lists per-pack metadata from build manifests without a root version', async () => {
    const response = await addonsApp.request('/api/addons');
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body).not.toHaveProperty('version');
    expect(addonListingSchema.parse(body).categories[0].packs[0]).toMatchObject({
      id: 'tools/timer_bp',
      name: 'Timer',
      version: '2.1.0',
      iconExtension: 'png',
    });
  });

  it('expands the required MCPACK once beside the BRPAKs and records exact wrapper dependencies', async () => {
    const { zip, url } = await download();
    const entries = zip.getEntries();

    expect(url).toMatch(/\/download\/[0-9a-f-]{36}\/Time-Tools\.mcaddon$/);
    expect(entries.map(entry => entry.entryName).sort()).toEqual([
      'BedrockTweaks/manifest.json', 'BedrockTweaks/pack_icon.png', 'counter_bp/counter_bp.brpak',
      'credits.txt', 'timer_bp/timer_bp.brpak', 'ui/manifest.json', 'ui/textures/ui/frame.png',
    ]);

    for (const entry of entries) {
      expect(entry.getData().length).toBeGreaterThan(0);
    }

    expect(zip.readAsText('ui/textures/ui/frame.png')).toBe('shared');
    expect(JSON.parse(zip.readAsText('ui/manifest.json')).header.uuid).toBe(ui.uuid);
    const manifest = JSON.parse(zip.readAsText('BedrockTweaks/manifest.json'));

    expect(manifest.dependencies).toHaveLength(3);
    expect(manifest).toMatchObject({
      header: {
        name: 'Time Tools',
        description: expect.stringContaining('Timer'),
        min_engine_version: [1, 21, 80],
      },
      modules: [{ type: 'data' }],
      dependencies: expect.arrayContaining([timer, counter, ui]),
      metadata: {
        section: 'addons',
        product_type: 'addon',
        url,
        generated_with: { bedrock_tweaks: ['unknown'] },
        selected_packs: { utility: selection.categories[0].packs, combinations: [] },
      },
    });
  });

  it('reuses the archive for concurrent downloads with independent wrapper names and URLs', async () => {
    await download();

    const beforeZips = await cachedZips();
    const { revision } = await prepareAddons(selection, getConfig());
    const cachedPath = getAssembledPackPath(computeAssemblyCacheKey('addons', selection, revision), getConfig());
    const before = await stat(cachedPath);
    const [first, second] = await Promise.all([download('First'), download('Second')]);

    expect(first.url).not.toBe(second.url);
    expect(JSON.parse(first.zip.readAsText('BedrockTweaks/manifest.json')).header.name).toBe('First');
    expect(JSON.parse(second.zip.readAsText('BedrockTweaks/manifest.json')).header.name).toBe('Second');
    expect(await cachedZips()).toEqual(beforeZips);
    expect((await stat(cachedPath)).mtimeMs).toBe(before.mtimeMs);
    expect(new AdmZip(cachedPath).getEntry('BedrockTweaks/manifest.json')).toBeNull();

    const records = await analytics();

    for (const { url } of [first, second]) {
      const [downloadId, filename] = new URL(url).pathname.split('/').slice(-2);
      const { size } = await stat(join(downloadsDir, downloadId, filename));
      const matches = records.filter(record => record && typeof record === 'object' && 'downloadId' in record && record.downloadId === downloadId);

      expect(matches).toEqual([expect.objectContaining({
        schemaVersion: 1,
        downloadId,
        section: 'addons',
        selectedPacks: [
          expect.objectContaining({ id: 'utility/tools/counter_bp', ...counter, dependencies: [ui] }),
          expect.objectContaining({ id: 'utility/tools/timer_bp', ...timer, dependencies: [ui] }),
        ],
        combinations: [],
        minEngineVersion: [1, 21, 80],
        revision,
        sizeBytes: size,
        includedPacks: expect.arrayContaining([
          expect.objectContaining({ id: 'utility/tools/timer_bp', ...timer, kind: 'behavior', dependencies: [ui] }),
          expect.objectContaining({ id: 'utility/tools/counter_bp', ...counter, kind: 'behavior', dependencies: [ui] }),
          expect.objectContaining({ id: 'dependencies/ui.mcpack', ...ui, kind: 'resource', dependencies: [] }),
        ]),
      })]);
    }
  });

  it('ships a combination instead of its inputs and preserves the original choices for import', async () => {
    const packs = ['tools/timer_bp', 'tools/extra_bp'];
    const { zip, url } = await download('Combined', [{ id: 'utility', packs }]);
    const manifest = JSON.parse(zip.readAsText('BedrockTweaks/manifest.json'));

    expect(manifest.metadata.selected_packs).toEqual({ utility: packs, combinations: ['utility/tools/bundle_bp'] });
    expect(manifest.dependencies).toEqual([bundle, ui]);
    expect(zip.readAsText('bundle_bp/bundle_bp.brpak')).toBe('bundle_bp');
    expect(zip.getEntry('timer_bp/timer_bp.brpak')).toBeNull();
    expect(zip.getEntry('extra_bp/extra_bp.brpak')).toBeNull();
    expect(await analytics()).toContainEqual(expect.objectContaining({
      downloadId: new URL(url).pathname.split('/').at(-2),
      selectedPacks: [
        expect.objectContaining({ id: 'utility/tools/extra_bp', ...extra, dependencies: [ui] }),
        expect.objectContaining({ id: 'utility/tools/timer_bp', ...timer, dependencies: [ui] }),
      ],
      combinations: ['utility/tools/bundle_bp'],
      includedPacks: [
        expect.objectContaining({ id: 'utility/tools/bundle_bp', ...bundle, dependencies: [ui] }),
        expect.objectContaining({ id: 'dependencies/ui.mcpack', ...ui }),
      ],
    }));
  });

  it('rejects unknown selections before creating a cache entry or a download', async () => {
    const before = [await cachedZips(), await readdir(downloadsDir), await analytics()];
    const response = await request({ name: 'Invalid', categories: [{ id: 'utility', packs: ['tools/none'] }] });

    expect(response.status).toBe(400);
    expect([await cachedZips(), await readdir(downloadsDir), await analytics()]).toEqual(before);
  });

  it('rejects a dependency replaced between indexing and assembly', async () => {
    const plan = await prepareAddons(selection, getConfig());

    try {
      await writeFile(uiArchive, uiPack('replacement'));
      await expect(plan.assemble(join(root, 'stale.zip'))).rejects.toThrow('Shared pack changed');
    } finally {
      await writeFile(uiArchive, uiPack());
    }
  });

  it('invalidates cached selections when a shared archive is replaced with an older timestamp', async () => {
    await download();

    const before = await cachedZips();

    try {
      await writeFile(uiArchive, uiPack('new-ui'));
      await utimes(uiArchive, 1, 1);
      expect((await download()).zip.readAsText('ui/textures/ui/frame.png')).toBe('new-ui');
      expect(await cachedZips()).toHaveLength(before.length + 1);
    } finally {
      await writeFile(uiArchive, uiPack());
    }
  });

  it('fails assembly and returns a safe catalog error if an archive disappears during a rebuild', async () => {
    const plan = await prepareAddons(selection, getConfig());
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      await unlink(uiArchive);
      await expect(plan.assemble(join(root, 'missing.zip'))).rejects.toThrow(/ENOENT/);

      const response = await addonsApp.request('/api/addons');

      expect(response.status).toBe(503);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(await response.json()).toEqual({
        message: 'Add-ons are temporarily unavailable. Please try again later.',
        statusCode: 503,
      });
      expect(log).toHaveBeenCalledWith('Failed to load add-on catalog:', expect.any(Error));
    } finally {
      log.mockRestore();
      await writeFile(uiArchive, uiPack());
    }
  });
});
