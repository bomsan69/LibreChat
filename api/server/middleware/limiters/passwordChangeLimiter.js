const { createPasswordChangeLimiter, limiterCache, removePorts } = require('@librechat/api');
const { logViolation } = require('~/cache');

module.exports = createPasswordChangeLimiter({
  env: process.env,
  limiterCache,
  removePorts,
  logViolation,
});
