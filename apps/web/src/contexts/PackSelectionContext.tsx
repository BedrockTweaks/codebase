import { Category, DownloadRequest, Section } from '@/models';
import { findPackConflicts, getExclusiveCategoryRoots, getPackConflictRules, type Combination } from '@bt/types';
import {
  createContext,
  Dispatch,
  JSX,
  ReactNode,
  SetStateAction,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

// Map<categoryId, Set<packId>>
type SelectionState = Map<string, Set<string>>;

export interface RestorePackResult {
  unavailable: number;
  extraChoices: number;
}

export interface PackSelectionActions {
  section: Section;
  isCategoryExclusive: (categoryId: string) => boolean;
  togglePack: (categoryId: string, packId: string) => void;
  toggleAll: (categoryId: string) => void;
  restorePack: (pack: DownloadRequest) => RestorePackResult;
}

/**
 * Selection actions keep a stable identity in a separate context. Pack cards receive
 * their selected state from the grid and skip unrelated changes through memoization;
 * bulk controls and the sidebar subscribe to selection state.
 */
const PackSelectionActionsContext = createContext<PackSelectionActions | undefined>(undefined);

interface PackSelectionState {
  selection: SelectionState;
  categoryMap: Map<string, Category>;
  conflicts: PackConflicts;
}

interface PackConflicts {
  hasConflicts: boolean;
  warningsByPack: ReadonlyMap<string, string>;
}

const PackSelectionStateContext = createContext<PackSelectionState | undefined>(undefined);

interface PackNameState {
  packName: string | undefined;
  setPackName: Dispatch<SetStateAction<string | undefined>>;
}

const PackNameContext = createContext<PackNameState | undefined>(undefined);

export function usePackName(): PackNameState {
  const context = useContext(PackNameContext);

  if (!context) {
    throw new Error('usePackName must be used within PackSelectionProvider');
  }

  return context;
}

export function usePackSelectionActions(): PackSelectionActions {
  const ctx = useContext(PackSelectionActionsContext);

  if (!ctx) {
    throw new Error(
      'usePackSelectionActions must be used within PackSelectionProvider',
    );
  }

  return ctx;
}

function usePackSelectionState(): PackSelectionState {
  const ctx = useContext(PackSelectionStateContext);

  if (!ctx) {
    throw new Error(
      'usePackSelectionState must be used within PackSelectionProvider',
    );
  }

  return ctx;
}

/** The set of selected pack ids for one category, or undefined when none are selected. */
export function useCategorySelection(categoryId: string): Set<string> | undefined {
  return usePackSelectionState().selection.get(categoryId);
}

export function usePackConflicts(): PackConflicts {
  return usePackSelectionState().conflicts;
}

/** The current selection as categories carrying only their selected packs. */
export function useSelectedPacks(): Category[] {
  const { selection, categoryMap } = usePackSelectionState();

  return useMemo<Category[]>(() => Array.from(selection.entries()).map(
    ([categoryId, packIds]) => {
      const category = categoryMap.get(categoryId)!;

      return {
        ...category,
        packs: category.packs.filter(p => packIds.has(p.id)),
      };
    },
  ), [selection, categoryMap]);
}

interface PackSelectionProviderProps {
  section: Section;
  categories: Category[];
  combinations?: Combination[];
  children: ReactNode;
}

export function PackSelectionProvider({ section, categories, combinations, children }: PackSelectionProviderProps): JSX.Element {
  const [packName, setPackName] = useState<string | undefined>();
  const [selection, setSelection] = useState<SelectionState>(
    () => new Map(),
  );

  // O(1) category lookup
  const categoryMap = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const exclusiveRoots = useMemo(() => getExclusiveCategoryRoots(categories), [categories]);
  const isCategoryExclusive = useCallback((categoryId: string) => exclusiveRoots.has(categoryId), [exclusiveRoots]);
  const rules = useMemo(() => getPackConflictRules(categories, combinations), [categories, combinations]);
  const conflicts = useMemo<PackConflicts>(() => {
    const selected = new Set<string>();
    const warnings = new Map<string, string[]>();
    let hasConflicts = false;

    for (const [category, ids] of selection) {
      for (const id of ids) {
        selected.add(`${category}/${id}`);
      }
    }

    for (const { packs: [a, b] } of findPackConflicts(rules, selected, true)) {
      if (selected.has(a.path)) {
        warnings.set(b.path, [...(warnings.get(b.path) ?? []), a.name]);
      }

      if (selected.has(b.path)) {
        warnings.set(a.path, [...(warnings.get(a.path) ?? []), b.name]);
      }

      if (selected.has(a.path) && selected.has(b.path)) {
        hasConflicts = true;
      }
    }

    return {
      hasConflicts,
      warningsByPack: new Map([...warnings].map(([path, names]) => [path, names.join(', ')])),
    };
  }, [selection, rules]);

  const togglePack = useCallback((categoryId: string, packId: string) => {
    const category = categoryMap.get(categoryId);
    const pack = category?.packs.find(candidate => candidate.id === packId);
    const root = exclusiveRoots.get(categoryId);

    if (!category || !pack || pack.disabled) {
      return;
    }

    setSelection((prev) => {
      const next = new Map(prev);
      const packSet = new Set(next.get(categoryId) ?? []);

      if (packSet.has(packId)) {
        packSet.delete(packId);
      } else if (root) {
        for (const selectedCategoryId of next.keys()) {
          if (exclusiveRoots.get(selectedCategoryId) === root) {
            next.delete(selectedCategoryId);
          }
        }

        next.set(categoryId, new Set([packId]));

        return next;
      } else {
        packSet.add(packId);
      }

      if (packSet.size === 0) {
        next.delete(categoryId);
      } else {
        next.set(categoryId, packSet);
      }

      return next;
    });
  }, [categoryMap, exclusiveRoots]);

  const toggleAll = useCallback((categoryId: string) => {
    setSelection((prev) => {
      const category = categoryMap.get(categoryId);

      if (!category || isCategoryExclusive(categoryId)) {
        return prev;
      }

      const enabledPackIds = category.packs
        .filter(p => !p.disabled)
        .map(p => p.id);

      if (enabledPackIds.length === 0) {
        return prev;
      }

      const next = new Map(prev);
      const existingSet = next.get(categoryId);

      const allSelected
        = existingSet
          && enabledPackIds.every(id => existingSet.has(id));

      if (allSelected) {
        next.delete(categoryId);
      } else {
        next.set(categoryId, new Set(enabledPackIds));
      }

      return next;
    });
  }, [categoryMap, isCategoryExclusive]);

  const restorePack = useCallback((pack: DownloadRequest): RestorePackResult => {
    const next: SelectionState = new Map();
    const selectedRoots = new Set<Category>();
    let unavailable = 0;
    let extraChoices = 0;

    for (const category of pack.categories) {
      const offered = categoryMap.get(category.id);
      const root = exclusiveRoots.get(category.id);
      const availableIds = new Set(offered?.packs.filter(candidate => !candidate.disabled).map(candidate => candidate.id));
      const selectedIds = next.get(category.id) ?? new Set<string>();

      for (const id of new Set(category.packs)) {
        if (!availableIds.has(id)) {
          unavailable++;
          continue;
        }

        if (selectedIds.has(id)) {
          continue;
        }

        if (root && selectedRoots.has(root)) {
          extraChoices++;
          continue;
        }

        selectedIds.add(id);

        if (root) {
          selectedRoots.add(root);
        }
      }

      if (selectedIds.size > 0) {
        next.set(category.id, selectedIds);
      }
    }

    setSelection(next);
    setPackName(pack.name);

    return { unavailable, extraChoices };
  }, [categoryMap, exclusiveRoots]);

  const actions = useMemo<PackSelectionActions>(
    () => ({ section, isCategoryExclusive, togglePack, toggleAll, restorePack }),
    [section, isCategoryExclusive, togglePack, toggleAll, restorePack],
  );

  const state = useMemo<PackSelectionState>(
    () => ({ selection, categoryMap, conflicts }),
    [selection, categoryMap, conflicts],
  );

  const nameState = useMemo(() => ({ packName, setPackName }), [packName]);

  return (
    <PackSelectionActionsContext value={actions}>
      <PackSelectionStateContext value={state}>
        <PackNameContext value={nameState}>
          {children}
        </PackNameContext>
      </PackSelectionStateContext>
    </PackSelectionActionsContext>
  );
}
