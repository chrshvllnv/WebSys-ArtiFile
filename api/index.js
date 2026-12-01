// Vercel serverless entrypoint for the ArtiFile REST API.
// The same Express app is used locally and in production.
const app = require('../server/src/app');

function restoreApiPath(req) {
  // Vercel rewrites /api/* to this single function. In most cases the original
  // URL is preserved, but some routing setups hand the function the rewritten
  // path (/api/index). Restore it from Vercel's forwarding headers so Express
  // routes still match. Asset paths are also accepted for compatibility.
  if (
    (req.url.startsWith('/api/') && !req.url.startsWith('/api/index')) ||
    req.url.startsWith('/assets/')
  ) return;

  const headers = ['x-vercel-original-path', 'x-forwarded-path', 'x-forwarded-url'];
  const queryIndex = req.url.indexOf('?');
  const query = queryIndex >= 0 ? req.url.slice(queryIndex) : '';

  for (const header of headers) {
    const raw = req.headers[header];
    if (typeof raw !== 'string' || !raw) continue;

    let path = raw;
    if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw);
        path = `${url.pathname}${url.search}`;
      } catch {
        continue;
      }
    }

    if (path.startsWith('/api/') || path.startsWith('/assets/')) {
      req.url = `${path}${query}`;
      return;
    }
  }
}

module.exports = (req, res) => {
  restoreApiPath(req);
  return app(req, res);
};
