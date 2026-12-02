const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.disable('x-powered-by');

app.use(helmet({
  crossOriginResourcePolicy: false,
  contentSecurityPolicy: false
}));

const allowedOrigins = env.clientOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Same-origin requests (the app uses relative /api URLs) and Vercel
    // preview/production domains are allowed. CLIENT_ORIGIN may contain a
    // comma-separated list of custom domains.
    if (
      !origin ||
      allowedOrigins.length === 0 ||
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      /\.vercel\.app$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ArtiFile API is running.',
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv
  });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/student', require('./routes/student.routes'));
app.use('/api/documents', require('./routes/document.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/borrowing', require('./routes/borrowing.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/resources', require('./routes/resource.routes'));

const clientDir = path.resolve(__dirname, '../../client');

app.use((req, res, next) => {
  if (req.path.startsWith('/css/') || req.path.startsWith('/js/') || req.path === '/') {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

// Shared office forms, manual, and cultural group logos are kept in the
// repository's assets folder so both local and deployed builds can serve them.
app.use('/assets', express.static(path.resolve(__dirname, '../../assets'), {
  fallthrough: true,
  maxAge: '1h'
}));

app.use(express.static(clientDir, { index: false }));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  return res.sendFile(path.join(clientDir, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
