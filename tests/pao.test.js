import { describe, it, expect } from 'vitest';
import { addMonthsClamped, diffDays, isValidISODate, todayISO } from '../src/lib/dates.js';
import {
  PAO_OPTIONS,
  computePao,
  describeDays,
  filterAndSortInventory,
  summarizeInventory,
} from '../src/lib/pao.js';

describe('date helpers', () => {
  it('validates ISO dates including leap years', () => {
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2027-02-29')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('2026-04-31')).toBe(false);
    expect(isValidISODate('2026-1-01')).toBe(false);
    expect(isValidISODate(20260101)).toBe(false);
  });

  it('adds months and clamps to month end', () => {
    expect(addMonthsClamped('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonthsClamped('2027-08-31', 6)).toBe('2028-02-29');
    expect(addMonthsClamped('2026-01-31', 3)).toBe('2026-04-30');
    expect(addMonthsClamped('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonthsClamped('2026-03-10', 24)).toBe('2028-03-10');
  });

  it('computes day differences across DST and year boundaries', () => {
    expect(diffDays('2026-12-26', '2027-01-25')).toBe(30);
    expect(diffDays('2026-03-01', '2026-04-01')).toBe(31);
    expect(diffDays('2026-12-31', '2026-12-30')).toBe(-1);
  });

  it('formats local today', () => {
    expect(todayISO(new Date(2026, 11, 26, 23, 30))).toBe('2026-12-26');
  });
});

describe('PAO calculation', () => {
  it('supports the six PAO durations', () => {
    expect(PAO_OPTIONS).toEqual(['3M', '6M', '9M', '12M', '18M', '24M']);
    expect(computePao('2026-01-10', '3M', '2026-01-10').expiryDate).toBe('2026-04-10');
    expect(computePao('2026-01-10', '6M', '2026-01-10').expiryDate).toBe('2026-07-10');
    expect(computePao('2026-01-10', '9M', '2026-01-10').expiryDate).toBe('2026-10-10');
    expect(computePao('2026-01-10', '12M', '2026-01-10').expiryDate).toBe('2027-01-10');
    expect(computePao('2026-01-10', '18M', '2026-01-10').expiryDate).toBe('2027-07-10');
    expect(computePao('2026-01-10', '24M', '2026-01-10').expiryDate).toBe('2028-01-10');
  });

  it('classifies Fresh when more than 30 days remain', () => {
    const r = computePao('2026-06-01', '12M', '2026-12-26');
    expect(r.expiryDate).toBe('2027-06-01');
    expect(r.status).toBe('fresh');
    expect(r.statusLabel).toBe('Fresh');
    expect(r.daysRemaining).toBe(157);
  });

  it('classifies Expiring Soon at exactly 30 days and on the PAO date', () => {
    const r30 = computePao('2026-01-25', '12M', '2026-12-26');
    expect(r30.expiryDate).toBe('2027-01-25');
    expect(r30.daysRemaining).toBe(30);
    expect(r30.status).toBe('soon');
    expect(r30.statusLabel).toBe('Expiring Soon (≤30d)');

    const r31 = computePao('2026-01-26', '12M', '2026-12-26');
    expect(r31.daysRemaining).toBe(31);
    expect(r31.status).toBe('fresh');

    const r0 = computePao('2025-12-26', '12M', '2026-12-26');
    expect(r0.daysRemaining).toBe(0);
    expect(r0.status).toBe('soon');
  });

  it('classifies Past PAO after the PAO date', () => {
    const r = computePao('2025-06-01', '12M', '2026-12-26');
    expect(r.expiryDate).toBe('2026-06-01');
    expect(r.daysRemaining).toBe(-208);
    expect(r.status).toBe('past');
    expect(r.statusLabel).toBe('Past PAO');
  });

  it('rejects invalid input', () => {
    expect(() => computePao('2026-02-30', '12M', '2026-12-26')).toThrow();
    expect(() => computePao('2026-02-01', '5M', '2026-12-26')).toThrow();
  });

  it('describes remaining days', () => {
    expect(describeDays(12)).toBe('12 days left');
    expect(describeDays(1)).toBe('1 day left');
    expect(describeDays(0)).toBe('Reaches PAO today');
    expect(describeDays(-1)).toBe('1 day past PAO');
    expect(describeDays(-5)).toBe('5 days past PAO');
  });
});

describe('PAO inventory filter & sort', () => {
  const today = '2026-12-26';
  const items = [
    { id: 'a', name: 'Gentle Gel Cleanser', openedOn: '2026-06-01', pao: '12M' },
    { id: 'b', name: 'Hydrating Essence Toner', openedOn: '2026-01-20', pao: '12M' },
    { id: 'c', name: 'Retinol 0.3% Night Serum', openedOn: '2025-06-01', pao: '12M' },
    { id: 'd', name: 'Ceramide Barrier Cream', openedOn: '2026-10-01', pao: '6M' },
  ];

  it('summarizes counts by status', () => {
    expect(summarizeInventory(items, today)).toEqual({ total: 4, fresh: 2, soon: 1, past: 1 });
  });

  it('sorts by days remaining ascending by default', () => {
    expect(filterAndSortInventory(items, { today }).map((i) => i.id)).toEqual(['c', 'b', 'd', 'a']);
  });

  it('sorts by name and open date', () => {
    expect(filterAndSortInventory(items, { today, sort: 'name-asc' }).map((i) => i.id)).toEqual(['d', 'a', 'b', 'c']);
    expect(filterAndSortInventory(items, { today, sort: 'opened-desc' }).map((i) => i.id)).toEqual(['d', 'a', 'b', 'c']);
    expect(filterAndSortInventory(items, { today, sort: 'days-desc' }).map((i) => i.id)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('filters by status', () => {
    expect(filterAndSortInventory(items, { today, filter: 'fresh' }).map((i) => i.id)).toEqual(['d', 'a']);
    expect(filterAndSortInventory(items, { today, filter: 'soon' }).map((i) => i.id)).toEqual(['b']);
    expect(filterAndSortInventory(items, { today, filter: 'past' }).map((i) => i.id)).toEqual(['c']);
  });

  it('does not mutate the source array', () => {
    const copy = JSON.stringify(items);
    filterAndSortInventory(items, { today });
    expect(JSON.stringify(items)).toBe(copy);
  });
});
