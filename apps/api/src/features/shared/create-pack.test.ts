import type { CreatePackDto, GeneratedPackResponse, PacksJSON } from '@bt/types';
import { generatedPackResponseSchema, getPackConflictRules } from '@bt/types';
import AdmZip from 'adm-zip';
import type { Context } from 'hono';
import { mkdtempSync, rmSync } from 'node:fs';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { assembleResourcePacks, finalizeResourcePacks } from '../resource-packs/assembly';
import { initCacheDir } from './cache';
import { handleCreatePack } from './create-pack';

const ZOMBIE_ENTITY_PATH = '/entity/zombie.entity.json';

const packsJSON: PacksJSON = {
  section: 'resource_packs',
  version: [1, 21, 0],
  categories: [
    {
      id: 'aesthetic',
      name: 'Aesthetic',
      packs: [
        { id: 'alex_zombies', name: 'Alex Zombies', version: '1.2.3' },
        { id: 'ari_zombies', name: 'Ari Zombies' },
        { id: 'broken_zombies', name: 'Broken Zombies', disabled: true },
      ],
    },
    {
      id: 'hearts',
      name: 'Hearts',
      mutuallyExclusive: true,
      packs: [{ id: 'red', incompatibilities: ['aesthetic/'] }, { id: 'blue' }],
    },
    {
      id: 'hearts/pride',
      packs: [{ id: 'rainbow' }],
    },
    {
      id: 'hearts/holiday/snow',
      mutuallyExclusive: true,
      packs: [{ id: 'rainbow' }],
    },
  ],
  combinations: [
    { id: 'extras/red_alex', combines: ['hearts/red', 'aesthetic/alex_zombies'], resolvesIncompatibilities: [['hearts/red', 'aesthetic/alex_zombies']] },
    {
      id: 'extras/red_alex_ari',
      combines: ['hearts/red', 'aesthetic/alex_zombies', 'aesthetic/ari_zombies'],
      resolvesIncompatibilities: [['aesthetic/ari_zombies', 'hearts/red']],
    },
  ],
  deepMergeFiles: [ZOMBIE_ENTITY_PATH, '/texts/en_US.lang'],
};

const createPackDto: CreatePackDto = {
  name: 'My Zombie Pack',
  categories: [{ id: 'aesthetic', packs: ['alex_zombies', 'ari_zombies'] }],
};

const errorMessageSchema = z.object({ message: z.string(), statusCode: z.number() });

// The handler only reads req.json, req.header and req.url, and replies via c.json.
const createContext = (dto: CreatePackDto): Context => {
  const context = {
    req: {
      json: (): Promise<CreatePackDto> => Promise.resolve(dto),
      header: (): undefined => undefined,
      url: 'http://localhost:8000/api/v1/resource_packs/create',
    },
    json: (body: unknown, status: number): Response => Response.json(body, { status }),
  };

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
  return context as unknown as Context;
};

describe('handleCreatePack', () => {
  let storageUrl: string;
  let cacheDir: string;
  let downloadsDir: string;

  const writePackFile = async (packPath: string, filePath: string, contents: string): Promise<void> => {
    const fullPath = join(storageUrl, 'resource_packs', packPath, filePath);

    await fs.mkdir(dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, contents);
  };

  const request = async (dto: CreatePackDto): Promise<Response> => {
    const result = await handleCreatePack(
      createContext(dto),
      'resource_packs',
      assembleResourcePacks,
      finalizeResourcePacks,
    );

    // handleCreatePack is typed against Hono's phantom TypedResponse, but the
    // value it returns is whatever c.json produced: a real Response.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return result as unknown as Response;
  };

  const rejection = async (dto: CreatePackDto): Promise<{ status: number; message: string }> => {
    const response = await request(dto);
    const body: unknown = await response.json();

    return { status: response.status, message: errorMessageSchema.parse(body).message };
  };

  const generate = async (dto = createPackDto): Promise<GeneratedPackResponse> => {
    const response = await request(dto);

    expect(response.status).toBe(200);

    // Parsing with the published schema also asserts the response shape.
    return generatedPackResponseSchema.parse(await response.json());
  };

  const downloadedPack = async (): Promise<AdmZip> => {
    const [downloadId] = await fs.readdir(downloadsDir);
    const files = await fs.readdir(join(downloadsDir, downloadId));

    expect(files).toEqual(['My-Zombie-Pack.mcpack']);

    return new AdmZip(join(downloadsDir, downloadId, files[0]));
  };

  beforeAll(async () => {
    storageUrl = mkdtempSync(join(tmpdir(), 'bt-e2e-storage-'));
    cacheDir = mkdtempSync(join(tmpdir(), 'bt-e2e-cache-'));
    downloadsDir = join(cacheDir, 'downloads');
    const sharesDir = join(cacheDir, 'shares');

    process.env['STORAGE_URL'] = storageUrl;
    process.env['METADATA_AUTHORS'] = 'BedrockTweaks';
    process.env['CACHE_DIR'] = cacheDir;
    process.env['SHARES_DIR'] = sharesDir;

    // fetchAppVersion() would otherwise call the GitHub releases API.
    vi.stubGlobal('fetch', () => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ tag_name: 'v1.2.3' }),
    }));

    await fs.mkdir(join(storageUrl, 'resource_packs'), { recursive: true });
    await fs.writeFile(join(storageUrl, 'resource_packs', 'packs.json'), JSON.stringify(packsJSON));

    await writePackFile('files/aesthetic/alex_zombies', ZOMBIE_ENTITY_PATH, JSON.stringify({
      'minecraft:client_entity': { description: { textures: { alex: 'textures/alex' } } },
    }));
    await writePackFile('files/aesthetic/ari_zombies', ZOMBIE_ENTITY_PATH, JSON.stringify({
      'minecraft:client_entity': { description: { textures: { ari: 'textures/ari' } } },
    }));
    await writePackFile('files/aesthetic/alex_zombies', '/texts/en_US.lang', 'pack.alex=Alex');
    await writePackFile('files/aesthetic/ari_zombies', '/texts/en_US.lang', 'pack.ari=Ari');
    await writePackFile('files/aesthetic/alex_zombies', '/textures/entity/alex.png', 'alex');
    await writePackFile('files/aesthetic/ari_zombies', '/textures/entity/ari.png', 'ari');
    await writePackFile('files/aesthetic/alex_zombies', '/pack_icon.png', 'should be replaced');
    await writePackFile('files/hearts/red', '/textures/ui/heart.png', 'red');
    await writePackFile('files/hearts/pride/rainbow', '/textures/ui/rainbow.png', 'rainbow');
    await writePackFile('extras/red_alex', '/textures/ui/heart.png', 'combined');
    await writePackFile('extras/red_alex_ari', '/textures/ui/heart.png', 'three-pack combination');

    await initCacheDir({
      storageUrl,
      cacheDir,
      sharesDir,
      production: false,
      nodePort: 8000,
      metadataAuthors: 'BedrockTweaks',
    });

    await generate();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    rmSync(storageUrl, { recursive: true, force: true });
    rmSync(cacheDir, { recursive: true, force: true });
  });

  it('returns a download url for the generated pack', async () => {
    const [downloadId] = await fs.readdir(downloadsDir);

    const response = await generate();

    expect(response).toEqual({
      downloadUrl: expect.stringMatching(/^http:\/\/localhost:8000\/download\/[0-9a-f-]{36}\/My-Zombie-Pack\.mcpack$/),
      packName: 'My Zombie Pack',
    });
    expect(downloadId).toBeDefined();

    const records = (await fs.readFile(join(`${downloadsDir}-analytics`, 'generated.jsonl'), 'utf8'))
      .trim().split('\n').map(line => JSON.parse(line));

    expect(records).toContainEqual(expect.objectContaining({
      schemaVersion: 1,
      downloadId: new URL(response.downloadUrl).pathname.split('/').at(-2),
      section: 'resource_packs',
      selectedPacks: [{ id: 'aesthetic/alex_zombies', version: '1.2.3' }, { id: 'aesthetic/ari_zombies' }],
      includedPacks: [{ id: 'aesthetic/alex_zombies', version: '1.2.3' }, { id: 'aesthetic/ari_zombies' }],
      combinations: [],
      minEngineVersion: [1, 21, 0],
    }));
  });

  it('writes every entry of the downloadable pack exactly once', async () => {
    const names = (await downloadedPack()).getEntries().map(entry => entry.entryName);

    expect(names).toEqual([...new Set(names)]);
  });

  it('deep merges the entity file across both selected packs', async () => {
    const merged: unknown = JSON.parse(
      (await downloadedPack()).getEntry('entity/zombie.entity.json')!.getData().toString('utf8'),
    );

    expect(merged).toEqual({
      'minecraft:client_entity': {
        description: { textures: { alex: 'textures/alex', ari: 'textures/ari' } },
      },
    });
  });

  it('merges the lang file across both selected packs', async () => {
    const lang = (await downloadedPack()).getEntry('texts/en_US.lang')!.getData().toString('utf8');

    expect(lang).toContain('pack.alex=Alex');
    expect(lang).toContain('pack.ari=Ari');
  });

  it('ships the generated manifest, icon and credits', async () => {
    const pack = await downloadedPack();
    const manifest = JSON.parse(pack.getEntry('manifest.json')!.getData().toString('utf8'));

    expect(manifest.header.name).toBe('My Zombie Pack');
    expect(manifest.header.min_engine_version).toEqual([1, 21, 0]);
    expect(manifest.metadata.generated_with.bedrock_tweaks).toEqual(['1.2.3']);
    expect(manifest.metadata.selected_packs.aesthetic).toEqual(['alex_zombies', 'ari_zombies']);
    expect(pack.getEntry('pack_icon.png')).not.toBeNull();
    expect(pack.getEntry('credits.txt')).not.toBeNull();
  });

  it('copies the plain textures from both packs', async () => {
    const names = (await downloadedPack()).getEntries().map(entry => entry.entryName);

    expect(names).toContain('textures/entity/alex.png');
    expect(names).toContain('textures/entity/ari.png');
  });

  it('reuses the cached assembly instead of rebuilding it', async () => {
    const assemblyDir = join(cacheDir, 'cache');
    const before = await fs.readdir(assemblyDir);
    const zip = before.find(name => name.endsWith('.zip'))!;
    const { mtimeMs } = await fs.stat(join(assemblyDir, zip));

    await generate();

    expect(await fs.stat(join(assemblyDir, zip))).toHaveProperty('mtimeMs', mtimeMs);
    expect((await fs.readdir(assemblyDir)).filter(name => name.endsWith('.zip'))).toHaveLength(1);
  });

  it('gives each request its own download so concurrent users cannot collide', async () => {
    const before = (await fs.readdir(downloadsDir)).length;

    await Promise.all([generate(), generate(), generate()]);

    expect((await fs.readdir(downloadsDir)).length).toBe(before + 3);
  });

  it('rejects an unknown pack id instead of shipping a pack without it', async () => {
    expect(await rejection({
      name: 'My Zombie Pack',
      categories: [{ id: 'aesthetic', packs: ['alex_zombies', 'nope_zombies'] }],
    })).toEqual({
      status: 400,
      message: expect.stringContaining('unknown packs: aesthetic/nope_zombies'),
    });
  });

  it('rejects an unknown category id with 400 rather than 500', async () => {
    expect(await rejection({
      name: 'My Zombie Pack',
      categories: [{ id: 'nope', packs: ['alex_zombies'] }],
    })).toEqual({
      status: 400,
      message: expect.stringContaining('unknown categories: nope'),
    });
  });

  it('rejects a pack packs.json marks as disabled', async () => {
    expect(await rejection({
      name: 'My Zombie Pack',
      categories: [{ id: 'aesthetic', packs: ['alex_zombies', 'broken_zombies'] }],
    })).toEqual({
      status: 400,
      message: expect.stringContaining('disabled packs: aesthetic/broken_zombies'),
    });
  });

  it('rejects an empty selection', async () => {
    expect(await rejection({ name: 'Empty', categories: [] })).toEqual({
      status: 400,
      message: 'Select at least one pack.',
    });

    expect(await rejection({ name: 'Empty', categories: [{ id: 'aesthetic', packs: [] }] })).toEqual({
      status: 400,
      message: 'Select at least one pack.',
    });
  });

  it('reports every problem at once so one refresh fixes them all', async () => {
    const { message } = await rejection({
      name: 'My Zombie Pack',
      categories: [
        { id: 'gone', packs: ['whatever'] },
        { id: 'aesthetic', packs: ['nope_zombies', 'broken_zombies'] },
      ],
    });

    expect(message).toContain('unknown categories: gone');
    expect(message).toContain('unknown packs: aesthetic/nope_zombies');
    expect(message).toContain('disabled packs: aesthetic/broken_zombies');
  });

  it('neither caches nor writes a download for a rejected selection', async () => {
    const assemblies = (await fs.readdir(join(cacheDir, 'cache'))).length;
    const downloads = (await fs.readdir(downloadsDir)).length;

    await rejection({ name: 'Bad', categories: [{ id: 'aesthetic', packs: ['nope_zombies'] }] });

    expect((await fs.readdir(join(cacheDir, 'cache'))).length).toBe(assemblies);
    expect((await fs.readdir(downloadsDir)).length).toBe(downloads);
  });

  it('rebuilds after packs.json changes, so priority edits take effect', async () => {
    const assemblyDir = join(cacheDir, 'cache');
    const zip = (await fs.readdir(assemblyDir)).find(name => name.endsWith('.zip'))!;
    const before = await fs.stat(join(assemblyDir, zip));
    const future = new Date(Date.now() + 5000);

    await fs.utimes(join(storageUrl, 'resource_packs', 'packs.json'), future, future);
    await generate();

    expect((await fs.stat(join(assemblyDir, zip))).mtimeMs).toBeGreaterThan(before.mtimeMs);
  });

  it.each([
    { name: 'two choices in one category', categories: [{ id: 'hearts', packs: ['red', 'blue'] }] },
    { name: 'repeated category rows', categories: [{ id: 'hearts', packs: ['red'] }, { id: 'hearts', packs: ['blue'] }] },
    { name: 'a parent and a descendant', categories: [{ id: 'hearts', packs: ['red'] }, { id: 'hearts/pride', packs: ['rainbow'] }] },
    { name: 'two descendants with the same pack ID', categories: [{ id: 'hearts/pride', packs: ['rainbow'] }, { id: 'hearts/holiday/snow', packs: ['rainbow'] }] },
  ])('rejects $name before writing a download', async ({ categories }) => {
    const before = (await fs.readdir(downloadsDir)).length;

    expect(await rejection({ name: 'Conflicting choices', categories })).toEqual({
      status: 400,
      message: 'Choose at most one pack in each of these categories and their subcategories: Hearts.',
    });
    expect((await fs.readdir(downloadsDir)).length).toBe(before);
  });

  it('assembles a descendant with a compatible pack outside its exclusive subtree', async () => {
    const result = await generate({
      name: 'Rainbow Alex',
      categories: [{ id: 'aesthetic', packs: ['alex_zombies'] }, { id: 'hearts/pride', packs: ['rainbow'] }],
    });
    const downloadPath = new URL(result.downloadUrl).pathname.split('/').slice(-2);
    const pack = new AdmZip(join(downloadsDir, ...downloadPath));

    expect(pack.readAsText('textures/entity/alex.png')).toBe('alex');
    expect(pack.readAsText('textures/ui/rainbow.png')).toBe('rainbow');
  });

  it('still applies a combination across categories when each choice is valid', async () => {
    const result = await generate({
      name: 'Red Alex',
      categories: [{ id: 'hearts', packs: ['red'] }, { id: 'aesthetic', packs: ['alex_zombies'] }],
    });
    const downloadPath = new URL(result.downloadUrl).pathname.split('/').slice(-2);
    const pack = new AdmZip(join(downloadsDir, ...downloadPath));

    expect(pack.readAsText('textures/ui/heart.png')).toBe('combined');

    const records = (await fs.readFile(join(`${downloadsDir}-analytics`, 'generated.jsonl'), 'utf8'))
      .trim().split('\n').map(line => JSON.parse(line));

    expect(records).toContainEqual(expect.objectContaining({
      downloadId: downloadPath[0],
      selectedPacks: [{ id: 'aesthetic/alex_zombies', version: '1.2.3' }, { id: 'hearts/red' }],
      includedPacks: [{ id: 'extras/red_alex' }, { id: 'aesthetic/alex_zombies', version: '1.2.3' }, { id: 'hearts/red' }],
      combinations: ['extras/red_alex'],
    }));
  });

  it('rejects a category conflict in either request order until the whole combination is selected', async () => {
    const categories = [{ id: 'aesthetic', packs: ['ari_zombies'] }, { id: 'hearts', packs: ['red'] }];

    for (const selection of [categories, [...categories].reverse()]) {
      expect(await rejection({ name: 'Conflicting pair', categories: selection })).toEqual({
        status: 400,
        message: expect.stringContaining('red and Ari Zombies'),
      });
    }

    const result = await generate({
      name: 'All variants combined',
      categories: [...categories, { id: 'aesthetic', packs: ['alex_zombies'] }],
    });
    const pack = new AdmZip(join(downloadsDir, ...new URL(result.downloadUrl).pathname.split('/').slice(-2)));

    expect(pack.readAsText('textures/ui/heart.png')).toBe('three-pack combination');
  });

  it('expands literal category references across descendants and keeps category boundaries', () => {
    const rules = getPackConflictRules([
      { id: 'aesthetic', packs: [{ id: 'dragon_elytra', incompatibilities: ['colors/elytra/', 'extras/*/'] }] },
      { id: 'colors/elytra', packs: [{ id: 'blue' }, { id: 'disabled', disabled: true }] },
      { id: 'colors/elytra/shades', packs: [{ id: 'navy' }] },
      { id: 'colors/elytra_extra', packs: [{ id: 'rainbow' }] },
      { id: 'extras/elytra', packs: [{ id: 'white' }] },
    ]);

    expect(rules.map(({ packs }) => packs.map(pack => pack.path))).toEqual([
      ['aesthetic/dragon_elytra', 'colors/elytra/blue'],
      ['aesthetic/dragon_elytra', 'colors/elytra/shades/navy'],
    ]);
  });
});
