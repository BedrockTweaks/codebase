import type { Combination, CreatePackDto } from '@bt/types';
import type { Category } from './category';
import { Section } from './common';

export type SectionResponse = {
  categories: Category[];
  combinations?: Combination[];
} & (
  | { section: Section.Addons; version?: never }
  | { section: Section.ResourcePacks | Section.CraftingTweaks; version: number[] }
);

export type DownloadRequest = CreatePackDto;
export type CategorySelection = CreatePackDto['categories'][number];
