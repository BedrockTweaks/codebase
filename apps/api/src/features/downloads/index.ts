import type { Config } from '@/config';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { join } from 'node:path';
import { z } from 'zod';
import { getDownloadsDir } from '../shared/cache';

/** Apache serves these files in production. Expose only generated downloads during local development. */
export function createDownloadsApp(config: Config): Hono {
  const app = new Hono();

  if (config.production) {
    return app;
  }

  app.get('/download/:id/:file', async (c, next) => {
    const { id, file } = c.req.param();

    if (!z.uuidv4().safeParse(id).success || !/^[a-zA-Z0-9._-]+\.mc(?:addon|pack)$/.test(file)) {
      return next();
    }

    const response = await serveStatic({ path: join(getDownloadsDir(config), id, file) })(c, next);

    if (response?.ok) {
      response.headers.set('Content-Disposition', `attachment; filename="${file}"`);
    }

    return response;
  });

  return app;
}
