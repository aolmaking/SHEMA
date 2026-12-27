'use strict';

/**
 * Shared IPC & domain data schemas / normalizers (zero dependencies).
 * Used across producers (main/services) and consumers (tests/UI contracts).
 */

const { ALLOWED_SETTINGS_KEYS, sanitizeSettingsPatch } = require('./ipc-guard');

const PROTECTED_FOLDER_KEYS = new Set(['id', 'widgetIds', 'bounds', '__proto__', 'constructor', 'prototype']);

function validateBounds(b) {
  if (!b || typeof b !== 'object') return null;
  const x = Math.round(Number(b.x));
  const y = Math.round(Number(b.y));
  const width = Math.round(Number(b.width));
  const height = Math.round(Number(b.height));
  if (![x, y, width, height].every(Number.isFinite)) return null;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

function normalizeTodoItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  if (!id) return null;
  const text = String(raw.text ?? raw.title ?? '').trim();
  return {
    ...raw,
    id,
    text,
    done: Boolean(raw.done),
    priority: ['urgent', 'high', 'medium', 'low', 'normal'].includes(raw.priority) ? raw.priority : 'normal',
    due: raw.due ? String(raw.due) : '',
  };
}

function normalizeNoteItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  if (!id) return null;
  return {
    ...raw,
    id,
    title: String(raw.title || '').trim(),
    body: String(raw.body ?? raw.content ?? ''),
  };
}

function normalizeCalendarEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  const date = String(raw.date || '').trim();
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const recurring = ['yearly', 'monthly', 'weekly'].includes(raw.recurring || raw.recurrence)
    ? (raw.recurring || raw.recurrence)
    : '';
  return {
    ...raw,
    id,
    title: String(raw.title || '').trim(),
    date,
    time: raw.time && /^\d{1,2}:\d{2}$/.test(String(raw.time)) ? String(raw.time) : '',
    recurring,
  };
}

function sanitizeFolderPatch(patch, existingFolder) {
  const base = existingFolder && typeof existingFolder === 'object' ? existingFolder : {};
  const clean = (patch && typeof patch === 'object' && !Array.isArray(patch)) ? { ...patch } : {};
  for (const key of PROTECTED_FOLDER_KEYS) delete clean[key];
  return {
    ...base,
    ...clean,
    id: base.id,
    widgetIds: base.widgetIds,
    ...(base.bounds !== undefined ? { bounds: base.bounds } : {}),
  };
}

module.exports = {
  ALLOWED_SETTINGS_KEYS,
  PROTECTED_FOLDER_KEYS,
  sanitizeSettingsPatch,
  validateBounds,
  normalizeTodoItem,
  normalizeNoteItem,
  normalizeCalendarEvent,
  sanitizeFolderPatch,
};
