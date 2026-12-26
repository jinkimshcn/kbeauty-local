import { isValidISODate } from './dates.js';
import { PAO_OPTIONS } from './pao.js';
import { STEP_CATEGORIES, FREQUENCIES } from '../data/routinePresets.js';

export const APP_ID = 'kbeauty-local';
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'kbeauty-local:v1';
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_STEPS_PER_ROUTINE = 100;
const MAX_INVENTORY = 500;
const MAX_NAME = 80;
const MAX_NOTES = 300;

export function emptyState() {
  return { routines: { am: [], pm: [] }, inventory: [] };
}

export function newId(prefix = 'id') {
  const rnd =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return prefix + '-' + Date.now().toString(36) + '-' + rnd;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function cleanString(v, max) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (s.length > max) return null;
  return s;
}

function validateStep(step, path, errors) {
  if (!isPlainObject(step)) {
    errors.push(path + ' must be an object.');
    return null;
  }
  const name = cleanString(step.name, MAX_NAME);
  if (!name) errors.push(path + '.name must be a non-empty text (max ' + MAX_NAME + ' characters).');
  if (!STEP_CATEGORIES.includes(step.category)) {
    errors.push(path + '.category must be one of: ' + STEP_CATEGORIES.join(', ') + '.');
  }
  const frequency = step.frequency === undefined || step.frequency === '' ? 'Daily' : step.frequency;
  if (!FREQUENCIES.includes(frequency)) {
    errors.push(path + '.frequency must be one of: ' + FREQUENCIES.join(', ') + '.');
  }
  const notes = step.notes === undefined || step.notes === null ? '' : cleanString(step.notes, MAX_NOTES);
  if (notes === null) errors.push(path + '.notes must be text (max ' + MAX_NOTES + ' characters).');
  return {
    id: typeof step.id === 'string' && step.id ? step.id.slice(0, 64) : newId('step'),
    category: step.category,
    name: name || '',
    frequency,
    notes: notes || '',
  };
}

function validateInventoryItem(item, path, errors) {
  if (!isPlainObject(item)) {
    errors.push(path + ' must be an object.');
    return null;
  }
  const name = cleanString(item.name, MAX_NAME);
  if (!name) errors.push(path + '.name must be a non-empty text (max ' + MAX_NAME + ' characters).');
  if (!isValidISODate(item.openedOn)) errors.push(path + '.openedOn must be a valid date in YYYY-MM-DD format.');
  if (!PAO_OPTIONS.includes(item.pao)) errors.push(path + '.pao must be one of: ' + PAO_OPTIONS.join(', ') + '.');
  const notes = item.notes === undefined || item.notes === null ? '' : cleanString(item.notes, MAX_NOTES);
  if (notes === null) errors.push(path + '.notes must be text (max ' + MAX_NOTES + ' characters).');
  return {
    id: typeof item.id === 'string' && item.id ? item.id.slice(0, 64) : newId('pao'),
    name: name || '',
    openedOn: item.openedOn,
    pao: item.pao,
    notes: notes || '',
  };
}

/**
 * Validate a parsed backup object (or stored state).
 * Returns { ok: true, state } or { ok: false, errors: string[] }.
 */
export function validateBackup(data, { requireEnvelope = true } = {}) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { ok: false, errors: ['The file must contain a JSON object.'] };
  }
  if (requireEnvelope) {
    if (data.app !== APP_ID) errors.push('Not a K-Beauty Routine & INCI Checker backup (missing "app": "' + APP_ID + '").');
    if (data.schemaVersion !== SCHEMA_VERSION) {
      errors.push('Unsupported schemaVersion ' + JSON.stringify(data.schemaVersion) + ' (expected ' + SCHEMA_VERSION + ').');
    }
  }
  const routines = data.routines;
  if (!isPlainObject(routines)) {
    errors.push('"routines" must be an object with "am" and "pm" arrays.');
  }
  const out = emptyState();
  if (isPlainObject(routines)) {
    for (const key of ['am', 'pm']) {
      const list = routines[key];
      if (!Array.isArray(list)) {
        errors.push('"routines.' + key + '" must be an array.');
        continue;
      }
      if (list.length > MAX_STEPS_PER_ROUTINE) {
        errors.push('"routines.' + key + '" has too many steps (max ' + MAX_STEPS_PER_ROUTINE + ').');
        continue;
      }
      out.routines[key] = list.map((s, i) => validateStep(s, 'routines.' + key + '[' + i + ']', errors)).filter(Boolean);
    }
  }
  const inv = data.inventory;
  if (!Array.isArray(inv)) {
    errors.push('"inventory" must be an array.');
  } else if (inv.length > MAX_INVENTORY) {
    errors.push('"inventory" has too many products (max ' + MAX_INVENTORY + ').');
  } else {
    out.inventory = inv.map((it, i) => validateInventoryItem(it, 'inventory[' + i + ']', errors)).filter(Boolean);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, state: out };
}

/** Parse backup text and validate. */
export function parseBackupText(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, errors: ['The file is empty.'] };
  }
  if (text.length > MAX_IMPORT_BYTES) {
    return { ok: false, errors: ['The file is too large (max 2 MB).'] };
  }
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (e) {
    return { ok: false, errors: ['The file is not valid JSON: ' + e.message] };
  }
  return validateBackup(data, { requireEnvelope: true });
}

/** Build the export payload. */
export function buildExport(state, now = new Date()) {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    routines: {
      am: state.routines.am.map(({ id, category, name, frequency, notes }) => ({ id, category, name, frequency, notes })),
      pm: state.routines.pm.map(({ id, category, name, frequency, notes }) => ({ id, category, name, frequency, notes })),
    },
    inventory: state.inventory.map(({ id, name, openedOn, pao, notes }) => ({ id, name, openedOn, pao, notes })),
  };
}

export function exportFilename(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return (
    'kbeauty-local-backup-' +
    now.getFullYear() + p(now.getMonth() + 1) + p(now.getDate()) + '-' +
    p(now.getHours()) + p(now.getMinutes()) + p(now.getSeconds()) +
    '.json'
  );
}
