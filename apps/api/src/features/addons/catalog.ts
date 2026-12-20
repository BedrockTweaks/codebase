import type { Config } from '@/config';
import {
  addonListingSchema, categorySchema, combinationSchema, maxEngineVersion, packSchema, resolveAddonSelection,
  type CreatePackDto, type Pack, type PacksJSON,
} from '@bt/types';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { convertToCategories } from '../shared/generation';
import { readPackIndex, type ResolvedPack } from './pack-index';

export type { ResolvedPack } from './pack-index';

export interface ResolvedAddons {
  packs: ResolvedPack[];
  minEngineVersion: number[];
  combinations: string[];
  selectedPacks: ResolvedPack[];
}

export interface AddonCatalog {
  listing: Extract<PacksJSON, { section: 'addons' }>;
  revision: string;
  resolve: (selection: CreatePackDto) => ResolvedAddons;
}

const relativePath = z.string().regex(/^[\w+-][\w.+-]*(\/[\w+-][\w.+-]*)*$/);
const entry = packSchema.pick({ message: true, priority: true, disabled: true, incompatibilities: true })
  .extend({
    path: relativePath.refine(path => path.split('/').length === 2, 'Expected project/pack'),
    name: z.string().trim().min(1).optional(),
  }).strict();
const sourceSchema = addonListingSchema.extend({
  $schema: z.string().optional(),
  categories: z.array(categorySchema.extend({ id: relativePath, packs: z.array(entry) }).strict()),
  combinations: z.array(combinationSchema.omit({ minEngineVersion: true }).extend({
    id: relativePath.refine(path => path.split('/').length >= 3, 'Expected category/project/pack'),
    combines: z.array(relativePath).min(2).refine(paths => new Set(paths).size === paths.length),
  }).strict()).optional(),
}).strict();

function getProjects(source: z.infer<typeof sourceSchema>): Set<string> {
  const projects = new Set<string>();
  const entries = new Set<string>();
  const categories = new Set<string>();

  for (const category of source.categories) {
    if (categories.has(category.id)) {
      throw new Error(`Duplicate add-on category ${category.id}`);
    }

    categories.add(category.id);

    for (const pack of category.packs) {
      const path = `${category.id}/${pack.path}`;

      if (entries.has(path)) {
        throw new Error(`Duplicate add-on entry ${path}`);
      }

      entries.add(path);

      if (!pack.disabled) {
        projects.add(`files/${path.slice(0, path.lastIndexOf('/'))}`);
      }
    }
  }

  for (const { id, combines } of source.combinations ?? []) {
    if (combines.some(path => !entries.has(path))) {
      throw new Error(`Unknown add-on in combination ${id}`);
    }

    projects.add(`files/${id.slice(0, id.lastIndexOf('/'))}`);
  }

  return projects;
}

export async function getAddonCatalog(config: Config): Promise<AddonCatalog> {
  const root = join(config.storageUrl, 'addons');
  const json = await readFile(join(root, 'packs.json'), 'utf8');
  const source = sourceSchema.parse(JSON.parse(json));
  const index = await readPackIndex(root, getProjects(source), json);

  const listing: AddonCatalog['listing'] = {
    section: 'addons',
    combinations: source.combinations?.map(combination => ({
      ...combination,
      minEngineVersion: maxEngineVersion(index.resolve([combination.id]).map(pack => pack.minEngineVersion)),
    })),
    categories: source.categories.map(category => ({
      ...category,
      packs: category.packs.map(({ path, name, ...options }): Pack => {
        if (options.disabled) {
          return {
            ...options,
            id: path,
            name: name ?? path.split('/')[0].replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase()),
          };
        }

        const packs = index.resolve([`${category.id}/${path}`]);
        const [pack] = packs;
        const icon = packs.find(candidate => candidate.iconPath);

        return {
          ...options,
          id: path,
          name: name ?? pack.name,
          description: pack.description,
          version: pack.version,
          minEngineVersion: maxEngineVersion(packs.map(item => item.minEngineVersion)),
          iconPath: icon?.iconPath,
          iconExtension: icon?.iconExtension,
        };
      }),
    })),
  };

  function resolve(selection: CreatePackDto): ResolvedAddons {
    const categories = convertToCategories(selection, listing);
    const entries = categories.flatMap(category => category.packs.map(pack => ({
      path: `${category.id}/${pack.id}`,
      priority: pack.priority ?? 0,
    })));
    const paths = entries.sort((a, b) => b.priority - a.priority).map(entry => entry.path);
    const { remaining, replacements } = resolveAddonSelection(paths, listing.combinations);
    const combinations = replacements.map(combination => combination.id);
    const packs = index.resolve([...combinations, ...remaining]);

    return {
      packs,
      minEngineVersion: maxEngineVersion(packs.map(pack => pack.minEngineVersion)),
      combinations,
      selectedPacks: [...new Set(paths)].sort().map(index.get),
    };
  }

  return { listing, revision: index.revision, resolve };
}
