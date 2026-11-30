// Vercel serverless entrypoint for the ArtiFile REST API.
// The same Express app is used locally and in production.
const app = require('../server/src/app');

module.exports = (req, res) => app(req, res);
