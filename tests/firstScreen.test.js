import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GENERIC_SAMPLE_PAO, GENERIC_SAMPLE_ROUTINE } from '../src/data/routinePresets.js';
import { GENERIC_SAMPLE_INCI } from '../src/data/inciRuleset.js';
import { addMonthsClamped, todayISO } from '../src/lib/dates.js';
import { computePao } from '../src/lib/pao.js';

const ROOT = new URL('..', import.meta.url).pathname;
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');

describe('first screen and example actions', () => {
  it('states the visitor benefit in the header subhead', () => {
    expect(html).toContain('Plan AM/PM steps, track PAO dates, and paste an INCI list.');
    expect(html).toContain('100% browser-local');
    expect(html).not.toContain('Saved only in this browser');
    expect(html).not.toContain('Nothing is uploaded');
  });

  it('exposes Try an example as the primary first action on routine, PAO, and INCI', () => {
    expect(html).toContain('id="btn-load-sample-routine"');
    expect(html).toContain('id="btn-load-sample-pao"');
    expect(html).toContain('id="btn-inci-sample"');
    expect(html).toMatch(/id="btn-inci-sample"[^>]*class="btn btn-primary"|class="btn btn-primary"[^>]*id="btn-inci-sample"/);
    expect(html).toMatch(/id="btn-inci-check"[^>]*class="btn"|class="btn"[^>]*id="btn-inci-check"/);
    expect(html).not.toContain('id="btn-empty-try-routine"');
    expect(html).not.toContain('id="btn-empty-try-pao"');
    expect(html).not.toContain('id="btn-empty-try-inci"');
    expect(html).not.toContain('id="btn-inci-hero-sample"');
    expect((html.match(/<button\b[^>]*>Try an example<\/button>/g) || []).length).toBe(3);
    expect(html).toMatch(/id="btn-load-sample-routine"[^>]*class="btn btn-primary"|class="btn btn-primary"[^>]*id="btn-load-sample-routine"/);
    expect(html).toContain('id="btn-copy-routine"');
    expect(html).toContain('id="btn-copy-pao"');
    expect(html).toContain('id="btn-copy-inci"');
  });

  it('keeps example datasets free of Hangul', () => {
    const hangul = /[\u3131-\u318E\uAC00-\uD7A3]/;
    expect(hangul.test(JSON.stringify(GENERIC_SAMPLE_ROUTINE))).toBe(false);
    expect(hangul.test(JSON.stringify(GENERIC_SAMPLE_PAO))).toBe(false);
    expect(hangul.test(GENERIC_SAMPLE_INCI)).toBe(false);
  });

  it('keeps empty states actionable and result panels identifiable', () => {
    expect(html).toContain('id="routine-empty"');
    expect(html).toContain('id="pao-empty"');
    expect(html).toContain('id="inci-empty"');
    expect(html).toContain('id="routine-result"');
    expect(html).toContain('id="pao-result"');
    expect(html).toContain('id="inci-results"');
    expect(html).toContain('Paste an INCI list');
  });

  it('does not add Gumroad CTAs beyond the existing result and footer starters', () => {
    const gumroad = [...html.matchAll(/https:\/\/jinkim6\.gumroad\.com\/[^"']+/g)].map((m) => m[0]);
    expect(gumroad).toHaveLength(3);
  });
});

describe('example datasets stay generic and produce a real result shape', () => {
  it('keeps a five-step AM sample and a six-step PM sample', () => {
    expect(GENERIC_SAMPLE_ROUTINE.am).toHaveLength(5);
    expect(GENERIC_SAMPLE_ROUTINE.pm).toHaveLength(6);
  });

  it('keeps a non-empty generic INCI sample', () => {
    expect(GENERIC_SAMPLE_INCI.split(',').length).toBeGreaterThan(10);
  });

  it('builds a three-product PAO sample covering Fresh, Expiring Soon, and Past PAO', () => {
    expect(GENERIC_SAMPLE_PAO).toHaveLength(3);
    const today = todayISO();
    const statuses = GENERIC_SAMPLE_PAO.map((item) => {
      let openedOn;
      if (item.expiresInDays != null) {
        const expiry = (() => {
          const [y, m, d] = today.split('-').map(Number);
          const dt = new Date(y, m - 1, d + item.expiresInDays);
          const p = (n) => String(n).padStart(2, '0');
          return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
        })();
        openedOn = addMonthsClamped(expiry, -Number(item.pao.slice(0, -1)));
      } else {
        openedOn = addMonthsClamped(today, -item.openedMonthsAgo);
      }
      return computePao(openedOn, item.pao, today).status;
    });
    expect(statuses.sort()).toEqual(['fresh', 'past', 'soon']);
  });
});
