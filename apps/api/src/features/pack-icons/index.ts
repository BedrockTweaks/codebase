import type { Config } from '@/config';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

export const createPackIconsApp = (config: Config): Hono => {
  const app = new Hono();

  if (config.production) {
    return app;
  }

  const serveIcon = serveStatic({
    root: config.storageUrl,
    rewriteRequestPath: path => path.replace(/^\/static\//, ''),
  });

  app.get('/static/:section/files/*', (c, next) => {
    const section = c.req.param('section');

    if (!['resource_packs', 'crafting_tweaks', 'addons'].includes(section)
      || !/\/pack_icon\.(?:png|gif)$/.test(c.req.path)) {
      return next();
    }

    return serveIcon(c, next);
  });

  return app;
};
