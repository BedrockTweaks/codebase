# @bt/types

Shared TypeScript types and Zod schemas for Bedrock Tweaks API and web application.

## Usage

```typescript
import { createPackSchema, packsJSONSchema } from '@bt/types';

const selection = createPackSchema.parse(userInput);
const catalog = packsJSONSchema.parse(await response.json());
```

## Catalog Fields

- `PacksJSON.combinations` and `PacksJSON.deepMergeFiles` are optional. `deepMergeFiles` lists paths inside the pack, such as `/textures/terrain_texture.json`.
- `Category.mutuallyExclusive` allows one pick across the marked category and all its descendants. `getExclusiveCategoryRoots` maps each affected category ID to the highest marked ancestor.
- `Pack.incompatibilities` accepts a full `categoryId/packId` reference or a literal category path ending in `/`, such as `world_of_color/elytra/`. A category reference covers its packs and descendants. All path characters are literal. The `PackConflictRule` type and the `getPackConflictRules` and `findPackConflicts` helpers resolve these pairs for the picker and download validation.
- `Combination.resolvesIncompatibilities` lists pairs made compatible by that combination. Both packs must appear in `combines`, and the resolution applies when every pack in `combines` is selected.
- `Pack.iconExtension` is an optional `IconExtension` of `'png'` or `'gif'`. The API derives it from the pack icon on disk.

## Shared Contracts

| Contract | Zod schema | TypeScript type |
| --- | --- | --- |
| Section ID | `sectionSchema` | `Section` |
| Pack catalog | `packsJSONSchema` | `PacksJSON` |
| Category | `categorySchema` | `Category` |
| Pack | `packSchema` | `Pack` |
| Combination | `combinationSchema` | `Combination` |
| Pack IDs selected in one category | `categorySelectionSchema` | `CategorySelection` |
| Generate a download | `createPackSchema` | `CreatePackDto` |
| Generated download URL and name | `generatedPackResponseSchema` | `GeneratedPackResponse` |
| Saved selection with its section | `sharedPackSchema` | `SharedPack` |
| Share code and creation response | `shareCodeSchema`, `shareCodeResponseSchema` | Inferred from the schemas |
| Bedrock Tweaks manifest fields used to import a selection | `bedrockTweaksManifestSchema` | Inferred from the schema |
