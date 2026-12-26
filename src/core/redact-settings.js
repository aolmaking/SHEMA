'use strict';

const SECRET_FIELDS = {
  email: [['pass', 'hasPass']],
  classroom: [
    ['clientSecret', 'hasClientSecret'],
    ['accessToken', 'hasAccessToken'],
    ['refreshToken', 'hasRefreshToken'],
  ],
  whatsapp: [['apiKey', 'hasApiKey']],
  atlas: [['apiKey', 'hasApiKey']],
};

/**
 * Returns a safe copy of settings with all secret values blanked and replaced
 * by boolean `has*` flags so renderers never receive live credentials.
 */
function redactSettings(raw) {
  const out = raw && typeof raw === 'object' ? { ...raw } : {};
  for (const [section, pairs] of Object.entries(SECRET_FIELDS)) {
    if (out[section] && typeof out[section] === 'object') {
      const copy = { ...out[section] };
      for (const [key, flag] of pairs) {
        copy[flag] = Boolean(copy[key]);
        copy[key] = '';
      }
      out[section] = copy;
    }
  }
  return out;
}

/**
 * Merges incoming section patch into existing section without letting a blank
 * redacted value accidentally wipe an already-stored secret.
 * Explicit `null` clears the secret.
 */
function mergeSectionPreservingSecrets(section, existing, incoming) {
  const merged = { ...(existing || {}), ...(incoming || {}) };
  const pairs = SECRET_FIELDS[section];
  if (!pairs) return merged;
  for (const [key, flag] of pairs) {
    delete merged[flag];
    if (incoming && Object.prototype.hasOwnProperty.call(incoming, key)) {
      if (incoming[key] === null) {
        merged[key] = '';
      } else if (incoming[key] === '' && existing && existing[key]) {
        merged[key] = existing[key];
      }
    }
  }
  return merged;
}

module.exports = {
  SECRET_FIELDS,
  redactSettings,
  mergeSectionPreservingSecrets,
};
