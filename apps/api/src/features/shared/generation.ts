import type { Config } from '@/config';
import type {
  Category,
  Combination,
  CreatePackDto,
  Pack,
  PacksJSON,
  Section,
} from '@bt/types';
import { findPackConflicts, getExclusiveCategoryRoots, getPackConflictRules } from '@bt/types';
import { getPacks } from './listing';
import { InvalidSelectionError } from './selection-error';

export const getRealPaths = (categories: Category[], combinations: Combination[] = []): string[] => {
  const finalPaths: string[] = [];

  // Collect all packs from all categories with their full paths and priorities
  const allPacks = categories.flatMap(category =>
    category.packs.map(pack => ({
      id: pack.id,
      path: `${category.id}/${pack.id}`,
      priority: pack.priority ?? 0,
    })),
  );

  // Sort all packs by their priority (higher priority first)
  allPacks.sort((a, b) => b.priority - a.priority);

  // Map the sorted packs to their paths
  const sortedPackPaths = allPacks.map(pack => `files/${pack.path}`);

  // Sort combinations by the number of packs they combine, in descending order
  const sortedCombinations = [...combinations].sort((a, b) => b.combines.length - a.combines.length);

  // Keep track of which combination packs have been added
  const combinationPaths: string[] = [];

  for (const combination of sortedCombinations) {
    // Check if all packs in the combination are present in the sorted packs list
    if (combination.combines.every(packPath => allPacks.some(pack => pack.path === packPath))) {
      combinationPaths.push(combination.id);
    }
  }

  // Add combination packs to the final paths
  finalPaths.push(...combinationPaths);

  // Add all sorted packs to the final paths
  finalPaths.push(...sortedPackPaths);

  return finalPaths;
};

export const getPacksPaths = async (
  createPackDto: CreatePackDto,
  section: Exclude<Section, 'addons'>,
  config: Config,
): Promise<string[]> => {
  const catalog = await getPacks(section, config);
  const categories = convertToCategories(createPackDto, catalog);

  return getRealPaths(categories, catalog.combinations);
};

/**
 * Resolves the selection against packs.json, collecting every problem rather
 * than failing on the first, so one response tells the client everything that
 * drifted after a packs.json update.
 */
export const convertToCategories = (
  createPackDto: CreatePackDto,
  packsJSON: PacksJSON,
): Category[] => {
  const unknownCategories: string[] = [];
  const unknownPacks: string[] = [];
  const disabledPacks: string[] = [];
  const exclusiveRoots = getExclusiveCategoryRoots(packsJSON.categories);
  const selectionsByExclusiveCategory = new Map<Category, Set<string>>();
  const categories: Category[] = [];

  for (const categoryDto of createPackDto.categories) {
    const fullCategory = packsJSON.categories.find(category => category.id === categoryDto.id);

    if (!fullCategory) {
      unknownCategories.push(categoryDto.id);

      continue;
    }

    const root = exclusiveRoots.get(fullCategory.id);
    const packs: Pack[] = [];

    for (const packId of categoryDto.packs) {
      const pack = fullCategory.packs.find(candidate => candidate.id === packId);

      if (!pack) {
        unknownPacks.push(`${categoryDto.id}/${packId}`);
      } else if (pack.disabled) {
        disabledPacks.push(`${categoryDto.id}/${packId}`);
      } else {
        packs.push(pack);

        if (root) {
          const selected = selectionsByExclusiveCategory.get(root) ?? new Set<string>();

          selected.add(`${fullCategory.id}/${packId}`);
          selectionsByExclusiveCategory.set(root, selected);
        }
      }
    }

    categories.push({ ...fullCategory, packs });
  }

  const requestedPacks = createPackDto.categories.reduce((total, category) => total + category.packs.length, 0);
  const conflictingCategories = Array.from(selectionsByExclusiveCategory)
    .filter(([, packs]) => packs.size > 1)
    .map(([category]) => category.name ?? category.id);
  const selectedPaths = new Set(categories.flatMap(category => category.packs.map(pack => `${category.id}/${pack.id}`)));
  const incompatiblePairs = findPackConflicts(getPackConflictRules(categories, packsJSON.combinations), selectedPaths)
    .map(({ packs: [a, b] }) => `${a.name} and ${b.name}`);

  if (requestedPacks === 0 || unknownCategories.length || unknownPacks.length || disabledPacks.length || conflictingCategories.length || incompatiblePairs.length) {
    throw new InvalidSelectionError({
      unknownCategories,
      unknownPacks,
      disabledPacks,
      conflictingCategories,
      incompatiblePairs,
      empty: requestedPacks === 0,
    });
  }

  return categories;
};
