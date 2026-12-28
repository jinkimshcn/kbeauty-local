import { describe, it, expect } from 'vitest';
import {
  starterHref,
  isStoreHomeHref,
  EN_RESULT_HREF,
  EN_FOOTER_HREF,
  CTA_COPY,
} from '../src/lib/gumroadCta.js';

describe('Gumroad $0+ starter CTA alignment', () => {
  it('builds the exact English starter URLs for result and footer CTAs', () => {
    expect(EN_RESULT_HREF).toBe('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=en');
    expect(EN_FOOTER_HREF).toBe('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=en');
    expect(starterHref('result_cta')).toBe(EN_RESULT_HREF);
    expect(starterHref('footer_cta')).toBe(EN_FOOTER_HREF);
  });

  it('detects bare store-home links and KR starter slugs', () => {
    expect(isStoreHomeHref('https://jinkim6.gumroad.com/')).toBe(true);
    expect(isStoreHomeHref('https://jinkim6.gumroad.com/?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=store_home')).toBe(true);
    expect(isStoreHomeHref(EN_RESULT_HREF)).toBe(false);
    expect(isStoreHomeHref(EN_FOOTER_HREF)).toBe(false);
    expect(EN_RESULT_HREF.includes('2027-kr-free-annual-calendar-sheets')).toBe(false);
    expect(EN_FOOTER_HREF.includes('utm_content=en')).toBe(true);
  });

  it('keeps English CTA copy free of medical claims, Korean characters, and includes $0+', () => {
    const copy = Object.values(CTA_COPY).join(' ');
    expect(copy).toContain('$0+');
    expect(copy.toLowerCase()).not.toMatch(/\b(treat|cure|heal|acne|wrinkle)\b/);
    expect(copy).not.toMatch(/[\u3131-\u318E\uAC00-\uD7A3]/);
  });
});
