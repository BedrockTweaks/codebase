import { shareCodeResponseSchema, type SharedPack } from '@bt/types';
import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSharesApp } from './index';

const selection: SharedPack = {
  section: 'resource_packs',
  name: 'Mi selección 🌱',
  categories: [{ id: 'nested/variants', packs: ['second_variant', 'first_variant'] }],
};

describe('shared selection API', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'bt-share-test-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const save = async (pack: SharedPack, maxBytes?: number): Promise<Response> => createSharesApp(directory, maxBytes).request('/api/shares', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(pack),
  });

  it('persists complete selections across app restarts and concurrent writes', async () => {
    const crafting: SharedPack = {
      ...selection,
      section: 'crafting_tweaks',
      categories: Array.from({ length: 10 }, (_, i) => ({
        id: `category_${i}`,
        packs: Array.from({ length: 40 }, (_, j) => `pack_${j}`),
      })),
    };
    const [created, other] = await Promise.all([save(selection), save(crafting)]);

    expect(created.status).toBe(201);
    expect(other.status).toBe(201);

    const { code } = shareCodeResponseSchema.parse(await created.json());
    const { code: otherCode } = shareCodeResponseSchema.parse(await other.json());

    expect(code).toMatch(/^r.{8}$/);
    expect(otherCode).toMatch(/^c.{8}$/);

    const restarted = createSharesApp(directory);
    const response = await restarted.request(`/api/shares/${code}`);
    const otherResponse = await restarted.request(`/api/shares/${otherCode}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(selection);
    expect(otherResponse.status).toBe(200);
    expect(await otherResponse.json()).toEqual(crafting);
  });

  it('rejects empty and oversized selections', async () => {
    expect((await save({ ...selection, categories: [] })).status).toBe(400);
    expect((await save({ ...selection, name: 'x'.repeat(64 * 1024) })).status).toBe(413);
  });

  it('enforces the byte limit across concurrent writes to the same directory', async () => {
    const maxBytes = Buffer.byteLength(JSON.stringify(selection));
    const responses = await Promise.all([save(selection, maxBytes), save(selection, maxBytes)]);
    const app = createSharesApp(directory, maxBytes);

    expect(responses.map(response => response.status)).toEqual([201, 201]);

    const codes = await Promise.all(responses.map(async response => shareCodeResponseSchema.parse(await response.json()).code));
    const loaded = await Promise.all(codes.map(code => app.request(`/api/shares/${code}`)));

    expect(loaded.map(response => response.status).sort()).toEqual([200, 404]);
    expect(await readdir(directory)).toHaveLength(1);
  });

  it('rotates the oldest existing share and keeps newer shares and unrelated files', async () => {
    const payload = JSON.stringify(selection);
    const oldest = 'r01234567';
    const newer = 'r76543210';
    const oldDate = new Date('2020-01-01');
    const maxBytes = Buffer.byteLength(payload) * 2 + 1;
    const app = createSharesApp(directory, maxBytes);

    await writeFile(join(directory, `${oldest}.json`), payload);
    await utimes(join(directory, `${oldest}.json`), oldDate, oldDate);
    await writeFile(join(directory, `${newer}.json`), payload);
    await writeFile(join(directory, 'other.txt'), 'x');

    const created = await save(selection, maxBytes);

    expect(created.status).toBe(201);

    const { code } = shareCodeResponseSchema.parse(await created.json());

    expect((await app.request(`/api/shares/${oldest}`)).status).toBe(404);
    expect((await app.request(`/api/shares/${newer}`)).status).toBe(200);
    expect((await readdir(directory)).sort()).toEqual([`${code}.json`, `${newer}.json`, 'other.txt'].sort());
  });

  it('leaves existing shares readable when a selection cannot fit in the configured limit', async () => {
    const payload = JSON.stringify(selection);
    const code = 'r01234567';
    const maxBytes = Buffer.byteLength(payload);

    await writeFile(join(directory, `${code}.json`), payload);
    expect((await save({ ...selection, name: `${selection.name} longer` }, maxBytes)).status).toBe(507);

    const response = await createSharesApp(directory, maxBytes).request(`/api/shares/${code}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(selection);
    expect(await readdir(directory)).toEqual([`${code}.json`]);
  });

  it('returns 404 for missing and malformed codes', async () => {
    const app = createSharesApp(directory);

    expect((await app.request('/api/shares/r01234567')).status).toBe(404);
    expect((await app.request('/api/shares/R01234567')).status).toBe(404);
    expect((await app.request('/api/shares/r..%2F..%2Foutside')).status).toBe(404);
  });
});
