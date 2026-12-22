/**
 * Calculation history manager with localStorage persistence.
 */

import { STORAGE_KEYS, loadFromStorage, saveToStorage } from './storage.js';

const MAX_HISTORY_ITEMS = 60;

export class HistoryManager {
  constructor() {
    this.items = this._load();
  }

  /**
   * Load validated history items from storage.
   * @returns {Array<{id: string, expression: string, result: string, angleMode: string, timestamp: number}>}
   */
  _load() {
    const saved = loadFromStorage(STORAGE_KEYS.HISTORY, []);
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (item) =>
        item &&
        typeof item.expression === 'string' &&
        typeof item.result === 'string'
    );
  }

  _persist() {
    saveToStorage(STORAGE_KEYS.HISTORY, this.items);
  }

  /**
   * Add a calculation to the top of history.
   * Avoids adding consecutive identical entries.
   * @param {{ expression: string, result: string, angleMode?: string }} entry
   * @returns {object|null}
   */
  add({ expression, result, angleMode = 'DEG' }) {
    if (!expression || !result) return null;
    const latest = this.items[0];
    if (latest && latest.expression === expression && latest.result === result) {
      return latest;
    }

    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expression,
      result,
      angleMode,
      timestamp: Date.now(),
    };

    this.items.unshift(record);
    if (this.items.length > MAX_HISTORY_ITEMS) {
      this.items = this.items.slice(0, MAX_HISTORY_ITEMS);
    }

    this._persist();
    return record;
  }

  /**
   * Get all history records.
   */
  getAll() {
    return [...this.items];
  }

  /**
   * Remove a single record by ID.
   * @param {string} id
   */
  remove(id) {
    this.items = this.items.filter((item) => item.id !== id);
    this._persist();
  }

  /**
   * Clear all saved history records.
   */
  clear() {
    this.items = [];
    this._persist();
  }

  /**
   * Return the number of history items.
   * @returns {number}
   */
  count() {
    return this.items.length;
  }
}
