/**
 * history.js – Calculation history manager
 * Exposed on window as: window.HistoryManager
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'smartcalc_history';
  var MAX_ENTRIES = 100;
  var entries = [];

  /**
   * Persists the current entries array to localStorage.
   */
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      /* Storage might be unavailable (private browsing quota) – silently ignore */
    }
  }

  /**
   * Loads history from localStorage.
   * Called automatically when this module is first evaluated.
   */
  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          entries = parsed;
        }
      }
    } catch (e) {
      entries = [];
    }
  }

  /**
   * Prepends a new entry. Keeps at most MAX_ENTRIES.
   * @param {string} expression
   * @param {string|number} result
   */
  function add(expression, result) {
    var entry = {
      expression: String(expression),
      result: String(result),
      timestamp: Date.now()
    };
    entries.unshift(entry);
    if (entries.length > MAX_ENTRIES) {
      entries = entries.slice(0, MAX_ENTRIES);
    }
    save();
  }

  /**
   * Returns a copy of all entries, most recent first.
   * @returns {Array}
   */
  function getAll() {
    return entries.slice();
  }

  /**
   * Clears all history from memory and localStorage.
   */
  function clear() {
    entries = [];
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  /* Load immediately on script parse */
  load();

  window.HistoryManager = {
    add: add,
    getAll: getAll,
    clear: clear,
    load: load
  };

}());
