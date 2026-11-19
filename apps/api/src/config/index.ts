import { z } from 'zod';

const configSchema = z.object({
  nodePort: z.coerce.number().default(8000),
  production: z.string().default('false').transform(val => val === 'true'),
  storageUrl: z.string().min(1),
  metadataAuthors: z.string().min(1),
  cacheDir: z.string().optional(),
  downloadsDir: z.string().optional(),
  sharesDir: z.string().optional(),
  cacheMaxBytes: z.coerce.number().optional(),
  downloadsMaxBytes: z.coerce.number().optional(),
  sharesMaxBytes: z.coerce.number().int().nonnegative().optional(),
});

export type Config = z.infer<typeof configSchema>;

let cachedConfig: Config | null = null;

export const getConfig = (): Config => {
  if (cachedConfig) {
    return cachedConfig;
  }

  const result = configSchema.safeParse({
    nodePort: process.env['NODE_PORT'],
    production: process.env['PRODUCTION'],
    storageUrl: process.env['STORAGE_URL'],
    metadataAuthors: process.env['METADATA_AUTHORS'],
    cacheDir: process.env['CACHE_DIR'],
    downloadsDir: process.env['DOWNLOADS_DIR'],
    sharesDir: process.env['SHARES_DIR'],
    cacheMaxBytes: process.env['CACHE_MAX_BYTES'],
    downloadsMaxBytes: process.env['DOWNLOADS_MAX_BYTES'],
    sharesMaxBytes: process.env['SHARES_MAX_BYTES'],
  });

  if (!result.success) {
    console.error('Configuration validation failed:', result.error.format());

    throw new Error('Invalid environment variables. Check .env file.');
  }

  cachedConfig = result.data;

  return cachedConfig;
};
