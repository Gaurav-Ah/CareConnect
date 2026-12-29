const crypto = require('crypto');

let cachedDevSecret = null;

/**
 * Returns the JWT signing secret. Fails fast in production if unset;
 * generates an ephemeral secret in development so local startup never crashes.
 */
function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0) {
    return process.env.JWT_SECRET;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
  }

  if (!cachedDevSecret) {
    cachedDevSecret = crypto.randomBytes(32).toString('hex');
    console.warn('⚠️  JWT_SECRET not set. Using an ephemeral development secret.');
  }
  return cachedDevSecret;
}

module.exports = { getJwtSecret };
