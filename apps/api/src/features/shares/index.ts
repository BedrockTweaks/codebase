import { shareCodeResponseSchema, shareCodeSchema, sharedPackSchema } from '@bt/types';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { bodyLimit } from 'hono/body-limit';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_SHARES_MAX_BYTES, loadShare, saveShare } from './storage';

const errorSchema = z.object({ message: z.string() });

const createShareRoute = createRoute({
  method: 'post',
  path: '/api/shares',
  tags: ['Shares'],
  middleware: [bodyLimit({
    maxSize: 64 * 1024,
    onError: c => c.json({ message: 'This selection is too large to share.' }, 413),
  })] as const,
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: sharedPackSchema } },
    },
  },
  responses: {
    201: {
      description: 'Code for the saved selection',
      content: { 'application/json': { schema: shareCodeResponseSchema } },
    },
    400: {
      description: 'Invalid or empty selection',
      content: { 'application/json': { schema: errorSchema } },
    },
    413: {
      description: 'Selection exceeds 64 KiB',
      content: { 'application/json': { schema: errorSchema } },
    },
    500: {
      description: 'Unable to save selection',
      content: { 'application/json': { schema: errorSchema } },
    },
    507: {
      description: 'Share storage is full',
      content: { 'application/json': { schema: errorSchema } },
    },
  },
});

const getShareRoute = createRoute({
  method: 'get',
  path: '/api/shares/{code}',
  tags: ['Shares'],
  request: { params: z.object({ code: shareCodeSchema }) },
  responses: {
    200: {
      description: 'Saved selection',
      content: { 'application/json': { schema: sharedPackSchema } },
    },
    404: {
      description: 'Unknown share code',
      content: { 'application/json': { schema: errorSchema } },
    },
    500: {
      description: 'Unable to load selection',
      content: { 'application/json': { schema: errorSchema } },
    },
  },
});

export function createSharesApp(configuredDir?: string, configuredMaxBytes?: number): OpenAPIHono {
  const directory = configuredDir || join(tmpdir(), 'bedrock-tweaks-shares');
  const maxBytes = configuredMaxBytes || DEFAULT_SHARES_MAX_BYTES;

  return new OpenAPIHono().openapi(createShareRoute, async (c) => {
    const pack = c.req.valid('json');

    if (!pack.categories.some(category => category.packs.length > 0)) {
      return c.json({ message: 'Select at least one tweak to share.' }, 400);
    }

    try {
      const code = await saveShare(directory, pack, maxBytes);

      if (code === null) {
        return c.json({ message: 'Share storage is full.' }, 507);
      }

      return c.json({ code }, 201);
    } catch (error) {
      console.error('Unable to save shared pack:', error);

      return c.json({ message: 'Could not save this share. Please try again.' }, 500);
    }
  }, (result, c) => {
    if (!result.success) {
      return c.json({ message: 'This selection is invalid.' }, 400);
    }
  }).openapi(getShareRoute, async (c) => {
    try {
      const pack = await loadShare(directory, c.req.valid('param').code);

      return pack ? c.json(pack, 200) : c.json({ message: 'This share link could not be found.' }, 404);
    } catch (error) {
      console.error('Unable to load shared pack:', error);

      return c.json({ message: 'Could not load this share. Please try again.' }, 500);
    }
  }, (result, c) => {
    if (!result.success) {
      return c.json({ message: 'This share link could not be found.' }, 404);
    }
  });
}
