import { describe, it, expect } from 'vitest';
import {
  detectCtaLang,
  starterHref,
  isStoreHomeHref,
  KR_RESULT_HREF,
  KR_FOOTER_HREF,
  EN_RESULT_HREF,
  EN_FOOTER_HREF,
  CTA_COPY,
} from '../src/lib/gumroadCta.js';

describe('Gumroad $0+ starter CTA branching', () => {
  it('defaults to KR and treats lang=ko as KR', () => {
    expect(detectCtaLang('')).toBe('kr');
    expect(detectCtaLang('?')).toBe('kr');
    expect(detectCtaLang('?lang=ko')).toBe('kr');
    expect(detectCtaLang('lang=KO')).toBe('kr');
    expect(detectCtaLang('?foo=1')).toBe('kr');
  });

  it('uses EN only when lang=en', () => {
    expect(detectCtaLang('?lang=en')).toBe('en');
    expect(detectCtaLang('lang=EN')).toBe('en');
    expect(detectCtaLang('?utm_source=x&lang=en')).toBe('en');
  });

  it('builds the exact KR and EN starter URLs for result and footer CTAs', () => {
    expect(KR_RESULT_HREF).toBe('https://jinkim6.gumroad.com/l/2027-kr-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=kr');
    expect(KR_FOOTER_HREF).toBe('https://jinkim6.gumroad.com/l/2027-kr-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=kr');
    expect(EN_RESULT_HREF).toBe('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=en');
    expect(EN_FOOTER_HREF).toBe('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=en');
    expect(starterHref('kr', 'result_cta')).toBe(KR_RESULT_HREF);
    expect(starterHref('en', 'footer_cta')).toBe(EN_FOOTER_HREF);
  });

  it('detects bare store-home links and ignores product starters', () => {
    expect(isStoreHomeHref('https://jinkim6.gumroad.com/')).toBe(true);
    expect(isStoreHomeHref('https://jinkim6.gumroad.com/?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=store_home')).toBe(true);
    expect(isStoreHomeHref(KR_RESULT_HREF)).toBe(false);
    expect(isStoreHomeHref(EN_FOOTER_HREF)).toBe(false);
  });

  it('keeps KR and EN CTA copy free of medical claims and includes $0+', () => {
    for (const lang of ['kr', 'en']) {
      const copy = Object.values(CTA_COPY[lang]).join(' ');
      expect(copy).toContain('$0+');
      expect(copy.toLowerCase()).not.toMatch(/\b(treat|cure|heal|acne|wrinkle)\b/);
    }
  });
});
