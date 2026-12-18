import type { Config } from '@/config';
import type { CreatePackDto } from '@bt/types';
import AdmZip from 'adm-zip';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InvalidSelectionError } from '../shared/selection-error';
import { getAddonCatalog } from './catalog';

const category = 'decorative/blocks';
const project = `files/${category}/mini`;
const both = `${category}/mini/both`;
const selection = (...packs: string[]): CreatePackDto => ({
  name: 'Test',
  categories: [{ id: category, packs: packs.map(pack => `mini/${pack}`) }],
});

describe('manifest-driven addon catalog', () => {
  let config: Config;
  let storageUrl: string;
  const shared = { uuid: randomUUID(), version: [1, 0, 0] };
  const classic = { uuid: randomUUID(), version: '2.0.0' };
  const behavior = { uuid: randomUUID(), version: '2.1.0' };

  async function write(path: string, value: string | Buffer): Promise<void> {
    const file = join(storageUrl, 'addons', path);

    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, value);
  }

  async function pack(
    folder: string, identity: { uuid: string; version: string | number[] }, dependencies: unknown[],
    options: { resource?: boolean; engine?: string; shared?: boolean } = {},
  ): Promise<void> {
    const manifest = JSON.stringify({
      header: {
        ...identity, name: `Test ${folder}`, description: 'From manifest',
        min_engine_version: options.engine ?? '1.26.9',
      },
      modules: [{ type: options.resource ? 'resources' : 'data' }],
      dependencies,
    });

    if (options.shared) {
      const archive = new AdmZip();

      archive.addFile('manifest.json', Buffer.from(manifest));
      await write(`dependencies/${folder}.mcpack`, archive.toBuffer());

      return;
    }

    await write(`${project}/build/${folder}/manifest.json`, manifest);
    await write(`${project}/dist/${folder}/${folder}.brpak`, folder);
  }

  beforeEach(async () => {
    storageUrl = await mkdtemp(join(tmpdir(), 'bt-addon-picker-'));
    config = { storageUrl, production: false, nodePort: 8000, metadataAuthors: 'Bedrock Tweaks' };
    await write('packs.json', JSON.stringify({
      section: 'addons',
      categories: [
        { id: category, packs: [
          { path: 'mini/classic', incompatibilities: [`${category}/mini/alt`] },
          { path: 'mini/alt' },
          { path: 'mini/trades' },
        ] },
        { id: 'gameplay', packs: [{ path: 'graves/preview', disabled: true }] },
      ],
      combinations: [{ id: both, combines: [`${category}/mini/alt`, `${category}/mini/trades`] }],
    }));
    await pack('classic', classic, [behavior], { resource: true });
    await pack('base', behavior, [classic, { ...shared, version: '1.0.0' }, { module_name: '@minecraft/server' }]);
    await write(`${project}/build/base/pack_icon.png`, 'icon');
    await pack('alt', { ...classic, uuid: randomUUID() }, [shared], { resource: true });
    await pack('trades', { ...behavior, uuid: randomUUID() }, [], { engine: '1.26.99' });
    await pack('both', { ...behavior, uuid: randomUUID() }, [shared], { engine: '1.27.0' });
    await pack('ui', shared, [], { resource: true, shared: true, engine: '1.26.10' });
  });

  afterEach(async () => {
    await rm(storageUrl, { recursive: true, force: true });
  });

  it('reads metadata and inherited icons, handles cycles and includes the shared pack only once', async () => {
    const { listing, resolve } = await getAddonCatalog(config);

    expect(listing).not.toHaveProperty('version');
    expect(listing.categories[0].packs[0]).toMatchObject({
      id: 'mini/classic', name: 'Test classic', description: 'From manifest', version: '2.0.0',
      minEngineVersion: [1, 26, 10], iconPath: `${project}/build/base/pack_icon.png`,
    });
    expect(listing.categories[1].packs[0]).toMatchObject({ name: 'Graves', disabled: true });

    const resolved = resolve(selection('classic', 'classic', 'trades'));

    expect(resolved.packs.map(pack => pack.folder)).toEqual(['classic', 'base', 'ui', 'trades']);
    expect(resolved.minEngineVersion).toEqual([1, 26, 99]);
  });

  it('uses a catalog name for the listing and keeps the selected pack and its dependencies intact', async () => {
    await write('packs.json', JSON.stringify({
      section: 'addons',
      categories: [{ id: category, packs: [{ path: 'mini/classic', name: 'Mini Blocks' }] }],
    }));

    const { listing, resolve } = await getAddonCatalog(config);

    expect(listing.categories[0].packs[0]).toMatchObject({
      id: 'mini/classic', name: 'Mini Blocks', description: 'From manifest', version: '2.0.0',
    });
    expect(resolve(selection('classic')).packs.map(pack => pack.name)).toEqual(['Test classic', 'Test base', 'Test ui']);
  });

  it('expands only the replacement and its dependencies when both inputs are chosen', async () => {
    const { listing, resolve } = await getAddonCatalog(config);
    const resolved = resolve(selection('trades', 'alt'));

    expect(resolved.combinations).toEqual([both]);
    expect(resolved.minEngineVersion).toEqual([1, 27, 0]);
    expect(listing.combinations?.[0].minEngineVersion).toEqual(resolved.minEngineVersion);
    expect(resolved.packs.map(pack => pack.folder)).toEqual(['both', 'ui']);
  });

  it('rejects conflicts, disabled, hidden, empty and unknown selections', async () => {
    const { resolve } = await getAddonCatalog(config);

    for (const dto of [selection('alt', 'classic'), selection('both'), selection('base'), selection(), selection('../alt'),
      { name: 'test', categories: [{ id: 'gameplay', packs: ['graves/preview'] }] }]) {
      expect(() => resolve(dto)).toThrow(InvalidSelectionError);
    }
  });

  it('resolves transitive shared dependencies by manifest identity regardless of filename', async () => {
    const icons = { uuid: randomUUID(), version: [1, 0, 0] };

    await pack('ui', shared, [icons], { shared: true, resource: true });
    await pack('textures-1.0', icons, [], { shared: true, resource: true });
    const { resolve } = await getAddonCatalog(config);

    expect(resolve(selection('classic')).packs.map(pack => pack.folder)).toEqual(['classic', 'base', 'ui', 'textures-1.0']);
    expect(resolve(selection('trades')).packs.map(pack => pack.folder)).toEqual(['trades']);
  });

  it('requires the dependency manifest at the archive root', async () => {
    const archive = new AdmZip();

    archive.addFile('nested/manifest.json', Buffer.from('{}'));
    await write('dependencies/ui.mcpack', archive.toBuffer());
    await expect(getAddonCatalog(config)).rejects.toThrow('Missing root manifest.json');
  });

  it('rejects ambiguous dependency paths before publishing a download', async () => {
    const archive = new AdmZip();

    archive.addFile('manifest.json', Buffer.from('{}'));
    archive.addFile('MANIFEST.JSON', Buffer.from('{}'));
    await write('dependencies/ui.mcpack', archive.toBuffer());
    await expect(getAddonCatalog(config)).rejects.toThrow('Invalid or duplicate MCPACK entry');
  });

  it('requires an exact UUID and version for transitive dependencies', async () => {
    await pack('ui', { ...shared, version: '1.0.1' }, [], { resource: true, shared: true });
    await expect(getAddonCatalog(config)).rejects.toThrow(`${shared.uuid}@1.0.0`);
  });

  it('rejects ambiguous pack identities', async () => {
    await pack('duplicate', shared, []);

    await expect(getAddonCatalog(config)).rejects.toThrow('Duplicate add-on pack');
  });

  it.each(['../outside', '/root', 'mini/../classic', 'mini\\classic', 'C:/pack'])('rejects unsafe path %s', async (path) => {
    await write('packs.json', JSON.stringify({ section: 'addons', categories: [{ id: category, packs: [{ path }] }] }));
    await expect(getAddonCatalog(config)).rejects.toThrow('path');
  });

  it('rejects stale authored metadata, including a global version', async () => {
    await write('packs.json', JSON.stringify({ section: 'addons', version: [1, 0, 0], categories: [] }));
    await expect(getAddonCatalog(config)).rejects.toThrow('version');
  });
});
