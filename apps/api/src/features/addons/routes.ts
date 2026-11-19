import { createRoute, z } from '@hono/zod-openapi';
import { createPackSchema, generatedPackResponseSchema, packsJSONSchema } from '@bt/types';

export const getAddonsRoute = createRoute({
  method: 'get',
  path: '/api/addons',
  tags: ['Addons'],
  responses: {
    200: {
      description: 'Returns the list of addons',
      content: {
        'application/json': {
          schema: packsJSONSchema,
        },
      },
    },
  },
});

export const createAddonRoute = createRoute({
  method: 'post',
  path: '/api/addons',
  tags: ['Addons'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: createPackSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Returns download URL for the generated addon pack',
      content: {
        'application/json': {
          schema: generatedPackResponseSchema,
        },
      },
    },
    400: {
      description: 'The selection references unavailable packs or violates a catalog selection rule',
      content: {
        'application/json': {
          schema: z.object({
            message: z.string(),
            statusCode: z.number(),
          }),
        },
      },
    },
    500: {
      description: 'Internal server error',
      content: {
        'application/json': {
          schema: z.object({
            message: z.string(),
            statusCode: z.number(),
          }),
        },
      },
    },
  },
});
