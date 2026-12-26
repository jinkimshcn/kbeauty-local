import { addMonthsClamped, diffDays, isValidISODate } from './dates.js';

export const PAO_OPTIONS = ['3M', '6M', '9M', '12M', '18M', '24M'];

export const PAO_STATUS = {
  FRESH: 'fresh',
  SOON: 'soon',
  PAST: 'past',
};

export const PAO_STATUS_LABEL = {
  fresh: 'Fresh',
  soon: 'Expiring Soon (≤30d)',
  past: 'Past PAO',
};

export const EXPIRING_SOON_DAYS = 30;

export function paoToMonths(pao) {
  if (!PAO_OPTIONS.includes(pao)) throw new Error('Unsupported PAO duration: ' + pao);
  return Number(pao.slice(0, -1));
}

/**
 * Compute PAO expiry date, days remaining and status.
 * - daysRemaining < 0  -> Past PAO
 * - 0..30              -> Expiring Soon (<=30d)
 * - > 30               -> Fresh
 */
export function computePao(openedOn, pao, today) {
  if (!isValidISODate(openedOn)) throw new Error('Open date must be a valid YYYY-MM-DD date.');
  if (!isValidISODate(today)) throw new Error('Today must be a valid YYYY-MM-DD date.');
  const months = paoToMonths(pao);
  const expiryDate = addMonthsClamped(openedOn, months);
  const daysRemaining = diffDays(today, expiryDate);
  let status = PAO_STATUS.FRESH;
  if (daysRemaining < 0) status = PAO_STATUS.PAST;
  else if (daysRemaining <= EXPIRING_SOON_DAYS) status = PAO_STATUS.SOON;
  return { expiryDate, daysRemaining, status, statusLabel: PAO_STATUS_LABEL[status] };
}

export function describeDays(daysRemaining) {
  if (daysRemaining < 0) {
    const n = Math.abs(daysRemaining);
    return n + (n === 1 ? ' day past PAO' : ' days past PAO');
  }
  if (daysRemaining === 0) return 'Reaches PAO today';
  return daysRemaining + (daysRemaining === 1 ? ' day left' : ' days left');
}

/** Return a new array of inventory items annotated with PAO info, filtered and sorted. */
export function filterAndSortInventory(items, { filter = 'all', sort = 'days-asc', today }) {
  const annotated = items.map((item) => ({ ...item, ...computePao(item.openedOn, item.pao, today) }));
  const filtered = filter === 'all' ? annotated : annotated.filter((i) => i.status === filter);
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  const sorters = {
    'days-asc': (a, b) => a.daysRemaining - b.daysRemaining || byName(a, b),
    'days-desc': (a, b) => b.daysRemaining - a.daysRemaining || byName(a, b),
    'opened-desc': (a, b) => b.openedOn.localeCompare(a.openedOn) || byName(a, b),
    'name-asc': byName,
  };
  return filtered.sort(sorters[sort] || sorters['days-asc']);
}

export function summarizeInventory(items, today) {
  const summary = { total: items.length, fresh: 0, soon: 0, past: 0 };
  for (const item of items) summary[computePao(item.openedOn, item.pao, today).status] += 1;
  return summary;
}
