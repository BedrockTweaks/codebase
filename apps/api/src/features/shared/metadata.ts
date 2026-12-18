import { v4 as uuidv4 } from 'uuid';
import type { Config } from '@/config';
import type {
  Combination,
  CreatePackDto,
  PacksJSON,
  Section,
} from '@bt/types';
import { fetchAppVersion } from '@/version';
import { getPacks } from './listing';

const buildPackListDescription = (
  createPackDto: CreatePackDto,
  packsJson: PacksJSON,
  selectedCombinations: string[],
): string => {
  const lines: string[] = [];

  for (const categorySelection of createPackDto.categories) {
    if (categorySelection.packs.length === 0) {
      continue;
    }

    const categoryDef = packsJson.categories.find(c => c.id === categorySelection.id);
    const categoryName = categoryDef?.name ?? categorySelection.id;

    lines.push(`§6${categoryName}§r`);

    for (const packId of categorySelection.packs) {
      const packDef = categoryDef?.packs.find(p => p.id === packId);
      const packName = packDef?.name ?? packId;

      lines.push(`  ${packName}`);
    }
  }

  if (selectedCombinations.length > 0) {
    lines.push(`§7Combinations: ${selectedCombinations.join(', ')}§r`);
  }

  return lines.length > 0 ? `\n${lines.join('\n')}` : '';
};

interface ManifestSource {
  listing: PacksJSON;
  dependencies: { uuid: string; version: string }[];
  minEngineVersion: number[];
  combinations: string[];
}

const getCombinations = (createPackDto: CreatePackDto, combinations: Combination[] = []): string[] => {
  const selected = new Set(createPackDto.categories.flatMap(category =>
    category.packs.map(packId => `${category.id}/${packId}`),
  ));

  return combinations.filter(combination => combination.combines.every(path => selected.has(path)))
    .map(combination => combination.id);
};

const getMergedManifestSource = async (
  section: Exclude<Section, 'addons'>,
  selection: CreatePackDto,
  config: Config,
): Promise<ManifestSource> => {
  const listing = await getPacks(section, config);

  return {
    listing,
    minEngineVersion: listing.version,
    combinations: getCombinations(selection, listing.combinations),
    dependencies: [],
  };
};

export const generateManifest = async (
  createPackDto: CreatePackDto,
  downloadUrl: string,
  source: Exclude<Section, 'addons'> | ManifestSource,
  config: Config,
): Promise<string> => {
  const { listing, minEngineVersion, combinations, dependencies } = typeof source === 'string'
    ? await getMergedManifestSource(source, createPackDto, config)
    : source;
  const section = listing.section;
  const categories = new Map<string, string[]>();

  for (const { id, packs: ids } of createPackDto.categories) {
    categories.set(id, [...(categories.get(id) ?? []), ...ids]);
  }

  const authors = config.metadataAuthors.split(', ');
  const appVersion = await fetchAppVersion();

  let type: string;
  let description: string;
  const name = createPackDto.name.replace('.mcpack', '').replace('.mcaddon', '');

  switch (section) {
    case 'resource_packs':
      type = 'resources';
      description = `Bedrock Tweaks §aResource Packs§r`;

      break;
    case 'addons':
      type = 'data';
      description = `Bedrock Tweaks §dAddons§r`;

      break;
    case 'crafting_tweaks':
      type = 'data';
      description = `Bedrock Tweaks §eCrafting Tweaks§r`;

      break;
    default:
      throw new Error(`Manifest generation not supported for section: ${section}`);
  }

  description += buildPackListDescription(createPackDto, listing, combinations);

  const metadata: Record<string, unknown> = {
    authors,
    generated_with: {
      bedrock_tweaks: [appVersion],
    },
    url: downloadUrl,
    selected_packs: { ...Object.fromEntries(categories), combinations },
  };

  if (section === 'addons' || section === 'crafting_tweaks') {
    metadata['product_type'] = 'addon';
  }

  if (section === 'addons') {
    metadata['section'] = section;
  }

  const manifest: Record<string, unknown> = {
    format_version: 2,
    header: {
      name,
      description,
      uuid: uuidv4(),
      version: [1, 0, 0],
      min_engine_version: minEngineVersion,
    },
    modules: [
      {
        type,
        uuid: uuidv4(),
        version: [1, 0, 0],
      },
    ],
    metadata,
    dependencies,
  };

  if (section === 'resource_packs') {
    manifest['capabilities'] = ['pbr'];
  }

  return JSON.stringify(manifest, null, '\t');
};
