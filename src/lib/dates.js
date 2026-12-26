// Date-only helpers. All dates are handled as 'YYYY-MM-DD' strings in the
// user's local calendar, never as timestamps, so no timezone drift occurs.

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISODate(value) {
  if (typeof value !== 'string') return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function daysInMonth(year, month1) {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

function toParts(iso) {
  const m = ISO_RE.exec(iso);
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function pad(n, w = 2) {
  return String(n).padStart(w, '0');
}

export function formatISO(y, m, d) {
  return pad(y, 4) + '-' + pad(m) + '-' + pad(d);
}

/** Local calendar date of a Date object as 'YYYY-MM-DD'. */
export function todayISO(now = new Date()) {
  return formatISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Add calendar months, clamping to the last day of the target month
 * (e.g. 2026-08-31 + 6M = 2027-02-28).
 */
export function addMonthsClamped(iso, months) {
  if (!isValidISODate(iso)) throw new Error('Invalid date: ' + iso);
  if (!Number.isInteger(months)) throw new Error('Months must be an integer');
  const { y, m, d } = toParts(iso);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12 + 12) % 12 + 1;
  const nd = Math.min(d, daysInMonth(ny, nm));
  return formatISO(ny, nm, nd);
}

function toDayNumber(iso) {
  const { y, m, d } = toParts(iso);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/** Whole days from 'from' to 'to' (negative if 'to' is earlier). */
export function diffDays(from, to) {
  if (!isValidISODate(from) || !isValidISODate(to)) throw new Error('Invalid date');
  return toDayNumber(to) - toDayNumber(from);
}
