import { describe, it, expect } from 'vitest';
import {
  buildExport,
  parseBackupText,
  validateBackup,
  exportFilename,
  emptyState,
  APP_ID,
} from '../src/lib/schema.js';
import { loadState, saveState } from '../src/lib/storage.js';

const sampleState = {
  routines: {
    am: [{ id: 's1', category: 'Cleanser', name: 'Gentle Gel Cleanser', frequency: 'Daily', notes: '' }],
    pm: [{ id: 's2', category: 'Serum/Ampoule', name: 'Retinol 0.3% Night Serum', frequency: '2–3× per week', notes: 'Alternate nights' }],
  },
  inventory: [{ id: 'p1', name: 'Hydrating Essence Toner', openedOn: '2026-10-01', pao: '12M', notes: '' }],
};

describe('JSON export', () => {
  it('builds an enveloped export that validates', () => {
    const now = new Date('2026-12-26T05:00:00Z');
    const payload = buildExport(sampleState, now);
    expect(payload.app).toBe(APP_ID);
    expect(payload.schemaVersion).toBe(1);
    expect(payload.exportedAt).toBe('2026-12-26T05:00:00.000Z');
    const round = parseBackupText(JSON.stringify(payload));
    expect(round.ok).toBe(true);
    expect(round.state).toEqual(sampleState);
  });

  it('creates a timestamped filename', () => {
    expect(exportFilename(new Date(2026, 11, 26, 14, 5, 9))).toBe('kbeauty-local-backup-20261226-140509.json');
  });
});

describe('JSON import validation', () => {
  const valid = () => buildExport(sampleState);

  it('accepts a valid backup with BOM', () => {
    expect(parseBackupText('\uFEFF' + JSON.stringify(valid())).ok).toBe(true);
  });

  it('rejects empty and invalid JSON with clear messages', () => {
    expect(parseBackupText('').errors[0]).toMatch(/empty/);
    expect(parseBackupText('{not json').errors[0]).toMatch(/not valid JSON/);
    expect(parseBackupText('[1,2]').errors[0]).toMatch(/JSON object/);
  });

  it('rejects wrong app or schema version', () => {
    expect(parseBackupText(JSON.stringify({ ...valid(), app: 'other' })).errors.join(' ')).toMatch(/Not a K-Beauty/);
    expect(parseBackupText(JSON.stringify({ ...valid(), schemaVersion: 99 })).errors.join(' ')).toMatch(/schemaVersion/);
  });

  it('rejects missing routines or inventory', () => {
    const a = valid(); delete a.routines;
    expect(parseBackupText(JSON.stringify(a)).errors.join(' ')).toMatch(/"routines"/);
    const b = valid(); b.inventory = {};
    expect(parseBackupText(JSON.stringify(b)).errors.join(' ')).toMatch(/"inventory"/);
  });

  it('rejects invalid step category, empty name and bad frequency', () => {
    const a = valid(); a.routines.am[0].category = 'Lip Balm';
    expect(parseBackupText(JSON.stringify(a)).errors.join(' ')).toMatch(/category/);
    const b = valid(); b.routines.pm[0].name = '   ';
    expect(parseBackupText(JSON.stringify(b)).errors.join(' ')).toMatch(/name/);
    const c = valid(); c.routines.am[0].frequency = 'Hourly';
    expect(parseBackupText(JSON.stringify(c)).errors.join(' ')).toMatch(/frequency/);
  });

  it('rejects invalid open dates and PAO values', () => {
    const a = valid(); a.inventory[0].openedOn = '2026-02-30';
    expect(parseBackupText(JSON.stringify(a)).errors.join(' ')).toMatch(/openedOn/);
    const b = valid(); b.inventory[0].pao = '4M';
    expect(parseBackupText(JSON.stringify(b)).errors.join(' ')).toMatch(/pao/);
  });

  it('assigns ids when missing and drops unknown fields', () => {
    const a = valid();
    delete a.routines.am[0].id;
    a.routines.am[0].extra = '<script>';
    const r = parseBackupText(JSON.stringify(a));
    expect(r.ok).toBe(true);
    expect(r.state.routines.am[0].id).toBeTruthy();
    expect(r.state.routines.am[0].extra).toBeUndefined();
  });

  it('defaults optional notes and frequency', () => {
    const a = valid();
    delete a.routines.am[0].notes;
    delete a.routines.am[0].frequency;
    const r = parseBackupText(JSON.stringify(a));
    expect(r.ok).toBe(true);
    expect(r.state.routines.am[0]).toMatchObject({ notes: '', frequency: 'Daily' });
  });
});

describe('localStorage persistence', () => {
  function memStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
    };
  }

  it('round-trips state', () => {
    const s = memStorage();
    expect(saveState(sampleState, s)).toBe(true);
    expect(loadState(s).state).toEqual(sampleState);
  });

  it('returns empty state when nothing is stored', () => {
    expect(loadState(memStorage()).state).toEqual(emptyState());
  });

  it('recovers from corrupt stored data', () => {
    const s = memStorage();
    s.setItem('kbeauty-local:v1', '{broken');
    const r = loadState(s);
    expect(r.state).toEqual(emptyState());
    expect(r.warning).toMatch(/reset/);
    const s2 = memStorage();
    s2.setItem('kbeauty-local:v1', JSON.stringify({ routines: { am: 'x', pm: [] }, inventory: [] }));
    expect(validateBackup(JSON.parse(s2.getItem('kbeauty-local:v1')), { requireEnvelope: false }).ok).toBe(false);
    expect(loadState(s2).state).toEqual(emptyState());
  });
});
