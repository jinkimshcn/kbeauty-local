import { STORAGE_KEY, emptyState, validateBackup } from './schema.js';

/** Load state from localStorage. Falls back to empty state if missing or invalid. */
export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { state: emptyState(), warning: null };
    const parsed = JSON.parse(raw);
    const result = validateBackup(parsed, { requireEnvelope: false });
    if (!result.ok) return { state: emptyState(), warning: 'Saved data could not be read and was reset.' };
    return { state: result.state, warning: null };
  } catch {
    return { state: emptyState(), warning: 'Saved data could not be read and was reset.' };
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ routines: state.routines, inventory: state.inventory }));
    return true;
  } catch {
    return false;
  }
}
