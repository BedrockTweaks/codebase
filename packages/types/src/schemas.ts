import { z } from 'zod';

export const sectionSchema = z.enum(['resource_packs', 'addons', 'crafting_tweaks']);

export const severitySchema = z.enum(['success', 'info', 'warn', 'error', 'secondary']);

export const messageSchema = z.object({
  text: z.string(),
  severity: severitySchema,
});

export const iconExtensionSchema = z.enum(['png', 'gif']);

export const packSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  description: z.string().optional(),
  message: messageSchema.optional(),
  version: z.string().optional(),
  incompatibilities: z.array(z.string()).optional(),
  priority: z.number().optional(),
  disabled: z.boolean().optional(),
  /**
   * Resolved by the API from disk, not authored in packs.json. Absent when the pack
   * has no icon at all. Lets the client request the right URL once instead of asking
   * for `.png` and falling back to `.gif` on a 404.
   */
  iconExtension: iconExtensionSchema.optional(),
});

export const categorySchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  mutuallyExclusive: z.boolean().optional(),
  packs: z.array(packSchema),
  message: messageSchema.optional(),
});

export const combinationSchema = z.object({
  id: z.string(),
  combines: z.array(z.string()),
  resolvesIncompatibilities: z.array(z.tuple([z.string(), z.string()])).optional(),
});

export const deepMergeFileSchema = z.object({
  filename: z.string(),
  filepath: z.string(),
});

export const packsJSONSchema = z.object({
  section: sectionSchema,
  version: z.array(z.number()),
  categories: z.array(categorySchema),
  combinations: z.array(combinationSchema),
  deepMergeFiles: z.array(deepMergeFileSchema),
});

export const categorySelectionSchema = z.object({
  id: z.string(),
  packs: z.array(z.string()),
});

export const createPackSchema = z.object({
  name: z.string().min(1),
  categories: z.array(categorySelectionSchema),
});

export const sharedPackSchema = createPackSchema.extend({
  section: sectionSchema,
});

export const bedrockTweaksManifestSchema = z.object({
  header: z.object({ name: z.string().min(1) }),
  modules: z.array(z.object({ type: z.string() })),
  metadata: z.object({
    generated_with: z.object({ bedrock_tweaks: z.array(z.string()).min(1) }),
    selected_packs: z.record(z.string(), z.array(z.string())),
  }),
});

export const shareCodePrefix = {
  resource_packs: 'r',
  addons: 'a',
  crafting_tweaks: 'c',
} as const satisfies Record<z.infer<typeof sectionSchema>, string>;

export const shareCodeSchema = z.string().regex(/^[acr][0-9a-hjkmnp-tv-z]{8}$/);
export const shareCodeResponseSchema = z.object({ code: shareCodeSchema });

export const generatedPackResponseSchema = z.object({
  downloadUrl: z.string().url(),
  packName: z.string(),
});
