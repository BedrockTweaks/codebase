import type { Category, Combination } from './types';

interface PackReference {
  path: string;
  name: string;
}

export interface PackConflictRule {
  packs: [PackReference, PackReference];
  resolvedBy: readonly string[][];
}

function pairKey(a: string, b: string): string {
  return JSON.stringify(a < b ? [a, b] : [b, a]);
}

/** One declaration covers both directions. Resolutions require every pack in the combination. */
export function getPackConflictRules(categories: Category[], combinations: Combination[] = []): PackConflictRule[] {
  const packs = new Map<string, PackReference>();
  const resolutions = new Map<string, string[][]>();
  const rules = new Map<string, PackConflictRule>();

  for (const category of categories) {
    for (const pack of category.packs) {
      if (pack.disabled) {
        continue;
      }

      const path = `${category.id}/${pack.id}`;

      packs.set(path, { path, name: pack.name ?? pack.id });
    }
  }

  for (const combination of combinations) {
    for (const [a, b] of combination.resolvesIncompatibilities ?? []) {
      if (!combination.combines.includes(a) || !combination.combines.includes(b)) {
        continue;
      }

      const key = pairKey(a, b);
      const options = resolutions.get(key) ?? [];

      options.push(combination.combines);
      resolutions.set(key, options);
    }
  }

  const availablePacks = [...packs.values()];

  for (const category of categories) {
    for (const pack of category.packs) {
      const source = packs.get(`${category.id}/${pack.id}`);

      if (!source) {
        continue;
      }

      for (const path of pack.incompatibilities ?? []) {
        const targets = path.endsWith('/')
          ? availablePacks.filter(target => target.path.startsWith(path))
          : [packs.get(path)];

        for (const target of targets) {
          if (!target || source === target) {
            continue;
          }

          const key = pairKey(source.path, target.path);

          if (!rules.has(key)) {
            rules.set(key, { packs: [source, target], resolvedBy: resolutions.get(key) ?? [] });
          }
        }
      }
    }
  }

  return [...rules.values()];
}

/** Returns selected conflicts and optionally conflicts that adding one more pack would cause. */
export function findPackConflicts(
  rules: PackConflictRule[],
  selected: ReadonlySet<string>,
  includeCandidates = false,
): PackConflictRule[] {
  return rules.filter(({ packs: [a, b], resolvedBy }) => {
    const aSelected = selected.has(a.path);
    const bSelected = selected.has(b.path);

    if (!(includeCandidates ? aSelected || bSelected : aSelected && bSelected)) {
      return false;
    }

    return !resolvedBy.some(required => required.every(path => path === a.path || path === b.path || selected.has(path)));
  });
}
