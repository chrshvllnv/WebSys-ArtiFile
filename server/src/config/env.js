const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(required('PORT', '5000')),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'artifile_token',
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  clientOrigin: process.env.CLIENT_ORIGIN || '',
  gsuiteDomain: (process.env.GSUITE_DOMAIN || '@g.batstate-u.edu.ph').toLowerCase(),
  seedAdminEmail: (process.env.SEED_ADMIN_EMAIL || 'cultureandarts.alangilan@g.batstate-u.edu.ph').toLowerCase(),
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || '',
  seedAdminName: process.env.SEED_ADMIN_NAME || 'Administrative Aide VI',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || '587'),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || 'ArtiFile <no-reply@batstate-u.edu.ph>',
  uploadDir: path.resolve(__dirname, '../../uploads'),
  isProduction: (process.env.NODE_ENV || 'development') === 'production'
});

module.exports = env;
