import { createRoute, z } from '@hono/zod-openapi';
import { createPackSchema, generatedPackResponseSchema, mergedPackListingSchema } from '@bt/types';

export const getResourcePacksRoute = createRoute({
  method: 'get',
  path: '/api/resource-packs',
  tags: ['Resource Packs'],
  responses: {
    200: {
      description: 'Returns the list of resource packs',
      content: {
        'application/json': {
          schema: mergedPackListingSchema,
        },
      },
    },
  },
});

export const createResourcePackRoute = createRoute({
  method: 'post',
  path: '/api/resource-packs',
  tags: ['Resource Packs'],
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
      description: 'Returns download URL for the generated resource pack',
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
