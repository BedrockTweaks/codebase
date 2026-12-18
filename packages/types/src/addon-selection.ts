import type { Combination } from './types';

/** Larger combinations take precedence. Each selected entry can be replaced only once. */
export function resolveAddonSelection(
  paths: readonly string[],
  combinations: readonly Combination[] = [],
): { remaining: string[]; replacements: Combination[] } {
  const remaining = new Set(paths);
  const replacements: Combination[] = [];

  for (const combination of [...combinations].sort((a, b) => b.combines.length - a.combines.length)) {
    if (combination.combines.every(path => remaining.has(path))) {
      combination.combines.forEach(path => remaining.delete(path));
      replacements.push(combination);
    }
  }

  return { remaining: [...remaining], replacements };
}
