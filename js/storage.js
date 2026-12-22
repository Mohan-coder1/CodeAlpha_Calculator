/**
 * Safe localStorage wrapper with in-memory fallback.
 * Gracefully handles private browsing, disabled storage, and quota errors.
 */

const memoryFallback = new Map();

export const STORAGE_KEYS = Object.freeze({
  HISTORY: 'codealpha_calc_history_v1',
  SETTINGS: 'codealpha_calc_settings_v1',
  THEME: 'codealpha_calc_theme_v1',
});

/**
 * Safely read and JSON-parse a value from storage.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function loadFromStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return memoryFallback.has(key) ? memoryFallback.get(key) : fallback;
  }
}

/**
 * Safely JSON-stringify and persist a value to storage.
 * @param {string} key
 * @param {any} value
 * @returns {boolean} whether persistence succeeded
 */
export function saveToStorage(key, value) {
  memoryFallback.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely remove a key from storage.
 * @param {string} key
 */
export function removeFromStorage(key) {
  memoryFallback.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}
