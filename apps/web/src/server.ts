import * as Sentry from '@sentry/tanstackstart-react';
import handler, { createServerEntry } from '@tanstack/react-start/server-entry';

const sentryDsn = import.meta.env?.VITE_SENTRY_DSN ?? process.env.VITE_SENTRY_DSN;

if (!sentryDsn) {
  console.warn('VITE_SENTRY_DSN is not defined. Sentry is not running.');
} else {
  Sentry.init({
    dsn: sentryDsn,
  });
}

export default createServerEntry({
  async fetch(request) {
    const response = await handler.fetch(request);
    // Both reload modes have the same navigation type. Only a cache bypass
    // carries no-cache in the document request in supporting browsers.
    const cacheControl = request.headers.get('cache-control') ?? request.headers.get('pragma');

    if (response.headers.get('content-type')?.startsWith('text/html')
      && cacheControl?.split(',').some(value => value.trim().toLowerCase() === 'no-cache')) {
      response.headers.append('Server-Timing', 'bt-cache-bypass');
    }

    return response;
  },
});
