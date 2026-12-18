export enum Section {
  ResourcePacks = 'resource_packs',
  Addons = 'addons',
  CraftingTweaks = 'crafting_tweaks',
}

export const SECTION_NAME_MAP: Record<Section, string> = {
  [Section.ResourcePacks]: 'Resource Packs',
  [Section.Addons]: 'Addons',
  [Section.CraftingTweaks]: 'Crafting Tweaks',
};

export const SECTION_PATH_MAP = {
  [Section.ResourcePacks]: '/resource-packs',
  [Section.Addons]: '/addons',
  [Section.CraftingTweaks]: '/crafting-tweaks',
} as const;

export type Severity = 'success' | 'info' | 'warn' | 'error' | 'secondary';

export interface Message {
  text: string;
  severity: Severity;
}
