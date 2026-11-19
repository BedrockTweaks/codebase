import type { Category } from './types';

/** Maps each category in a single-choice subtree to its highest marked ancestor. */
export function getExclusiveCategoryRoots<T extends Pick<Category, 'id' | 'mutuallyExclusive'>>(categories: readonly T[]): Map<string, T> {
  const marked = categories.filter(category => category.mutuallyExclusive).sort((a, b) => a.id.length - b.id.length);
  const roots = new Map<string, T>();

  for (const category of categories) {
    const root = marked.find(candidate => category.id === candidate.id || category.id.startsWith(`${candidate.id}/`));

    if (root) {
      roots.set(category.id, root);
    }
  }

  return roots;
}
