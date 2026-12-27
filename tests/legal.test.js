import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { analyzeInci } from '../src/lib/inci.js';
import { GENERIC_SAMPLE_INCI, INGREDIENT_GROUPS, PAIRING_RULES } from '../src/data/inciRuleset.js';
import { GENERIC_SAMPLE_ROUTINE } from '../src/data/routinePresets.js';

const ROOT = new URL('..', import.meta.url).pathname;
const DISCLAIMER = 'For personal routine tracking and general cosmetic reference only. Not medical or dermatological advice.';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const srcFiles = walk(join(ROOT, 'src'));
const scanned = [{ path: 'index.html', text: html }, ...srcFiles.map((p) => ({ path: relative(ROOT, p), text: readFileSync(p, 'utf8') }))];

// Medical / therapeutic efficacy claims (English + Korean) that must not appear anywhere.
const FORBIDDEN_MEDICAL = [
  /\btreats?\b/i, /\btreated\b/i, /\btreating\b/i, /\btreatment of\b/i,
  /\bcures?\b/i, /\bcured\b/i, /\bcuring\b/i,
  /\bheals?\b/i, /\bhealed\b/i, /\bhealing\b/i,
  /\bdiagnos(e|es|ed|ing|is|tic)\b/i,
  /\bprescri(be|bes|bed|bing|ption)\b/i,
  /\bregenerat\w*/i,
  /\bwrinkles?\b/i, /\banti[- ]?wrinkle\b/i,
  /\beczema\b/i, /\batopic\b/i, /\bdermatitis\b/i,
  /\bacne\b/i, /\banti[- ]?acne\b/i,
  /\bmedicinal\b/i, /\bdrug\b/i,
  /치료/, /재생/, /주름/, /아토피/, /완치/, /여드름/, /진단/, /처방/,
];

// Common K-beauty and global skincare brand names that must not appear.
const BRAND_NAMES = [
  'innisfree', 'laneige', 'sulwhasoo', 'amorepacific', 'etude', 'missha', 'tony moly', 'tonymoly',
  'the face shop', 'nature republic', 'skinfood', 'holika holika', 'banila co', 'iope', 'hera',
  'cosrx', 'klairs', 'dear klairs', 'beauty of joseon', 'anua', 'round lab', 'torriden', 'isntree',
  'purito', 'some by mi', 'medicube', 'dr.jart', 'dr jart', 'dr. jart', 'skin1004', 'numbuzin',
  'mediheal', 'benton', 'pyunkang yul', 'axis-y', 'mixsoon', 'abib', 'goodal', 'belif', 'mamonde',
  'the ordinary', 'cerave', 'cetaphil', 'la roche-posay', 'la roche posay', 'paula\'s choice',
  'neutrogena', 'olay', 'sk-ii', 'skii', 'shiseido', 'clinique', 'estee lauder', 'estée lauder',
  'kiehl\'s', 'kiehls', 'drunk elephant', 'glow recipe', 'tatcha', 'sunday riley', 'the inkey list',
  'bioderma', 'avene', 'avène', 'vichy', 'eucerin', 'nivea', 'garnier', "l'oreal", "l'oréal", 'loreal',
  'aveeno', 'murad', 'dermalogica', 'origins', 'fresh beauty', 'summer fridays', 'rhode skin',
  'curology', 'differin', 'panoxyl', 'aquaphor', 'vaseline', 'dove', 'nuxe', 'caudalie',
  'incidecoder', 'cosdna', 'skinsort', 'ewg', 'skincarisma',
];

function brandRegex(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^a-z0-9])' + escaped + '($|[^a-z0-9])', 'i');
}

// External resources, trackers, CDNs, affiliate networks.
const ALLOWED_HTTPS = [
  'https://jinkimshcn.github.io/kbeauty-local/',
  'https://jinkimshcn.github.io/sheetfix-local/',
  'https://jinkimshcn.github.io/devclean-local/',
  'https://jinkimshcn.github.io/imgclean-local/',
  'https://jinkimshcn.github.io/pdf-local/',
  'https://jinkimshcn.github.io/qr-local/',
  'https://www.w3.org/',
  'https://schema.org',
  'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=en',
  'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=en',
  'https://jinkim6.gumroad.com/l/',
];

const FORBIDDEN_EXTERNAL = [
  /https?:\/\/(?!jinkimshcn\.github\.io\/(?:kbeauty-local|sheetfix-local|devclean-local|imgclean-local|pdf-local|qr-local)\/|www\.w3\.org\/|schema\.org|jinkim6\.gumroad\.com\/l\/(?:2027-free-annual-calendar-sheets|['"?]|$))/i,
  /\/\/(cdn|unpkg|cdnjs|fonts\.googleapis|fonts\.gstatic|ajax\.googleapis)/i,
  /fonts\.googleapis|fonts\.gstatic/i,
  /google-analytics|googletagmanager|gtag\(|\bga\(|facebook\.net|fbq\(|hotjar|mixpanel|segment\.(com|io)|amplitude|clarity\.ms|plausible|umami/i,
  /coupang|link\.coupang|amzn\.to|amazon\.[a-z.]+\/[^\s"']*tag=|shareasale|awin|rakuten|clickbank|partnerize|impact\.com/i,
  /https?:\/\/jinkim6\.gumroad\.com\/?(?:\?|$|")/i,
  /gumroad\.com\/l\/(?!2027-free-annual-calendar-sheets|['"]|$)/i,
  /2027-kr-free-annual-calendar-sheets/i,
  /document\.cookie/i,
  /navigator\.sendBeacon/i,
  /XMLHttpRequest|\bfetch\s*\(|new WebSocket|EventSource/i,
];

function findHits(patterns, text) {
  const hits = [];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m) hits.push(re.toString() + ' -> "' + m[0] + '"');
  }
  return hits;
}

describe('legal compliance: disclaimers', () => {
  it('shows the exact English disclaimer in the top banner', () => {
    const m = /<div class="disclaimer-banner" id="top-disclaimer"[^>]*>([\s\S]*?)<\/div>/.exec(html);
    expect(m).not.toBeNull();
    expect(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toContain(DISCLAIMER);
    // Banner appears before the header and main content.
    expect(html.indexOf('id="top-disclaimer"')).toBeLessThan(html.indexOf('<header'));
  });

  it('shows the exact English disclaimer in the footer', () => {
    const m = /<footer[\s\S]*?<\/footer>/.exec(html);
    expect(m).not.toBeNull();
    expect(m[0]).toContain(DISCLAIMER);
  });
});

describe('legal compliance: content scan of src/ and index.html', () => {
  it('scans index.html and all src files', () => {
    expect(scanned.length).toBeGreaterThan(5);
  });

  it('scanner patterns actually detect planted violations (self-check)', () => {
    expect(findHits(FORBIDDEN_MEDICAL, 'This serum treats wrinkles and cures acne.').length).toBeGreaterThanOrEqual(3);
    expect(findHits(FORBIDDEN_MEDICAL, 'Mask/Treatment step').length).toBe(0);
    expect(BRAND_NAMES.some((b) => brandRegex(b).test('I use COSRX and CeraVe daily'))).toBe(true);
    expect(BRAND_NAMES.some((b) => brandRegex(b).test('Fresh status badge'))).toBe(false);
    expect(findHits(FORBIDDEN_EXTERNAL, '<script src="https://cdn.jsdelivr.net/x.js">').length).toBeGreaterThan(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://fonts.googleapis.com/css').length).toBeGreaterThan(0);
    expect(findHits(FORBIDDEN_EXTERNAL, '<link rel="canonical" href="https://jinkimshcn.github.io/kbeauty-local/" />').length).toBe(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkimshcn.github.io/sheetfix-local/?utm_source=kbeauty-local&utm_medium=sister_cta&utm_campaign=footer').length).toBe(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=en').length).toBe(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=en').length).toBe(0);
    expect(findHits(FORBIDDEN_EXTERNAL, '{"@context":"https://schema.org"}').length).toBe(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkim6.gumroad.com/?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=store_home').length).toBeGreaterThan(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkim6.gumroad.com/l/2027-kr-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=kr').length).toBeGreaterThan(0);
    expect(findHits(FORBIDDEN_EXTERNAL, 'https://jinkim6.gumroad.com/l/some-product').length).toBeGreaterThan(0);
    expect(findHits(FORBIDDEN_EXTERNAL, "'https://jinkim6.gumroad.com/l/' + slug").length).toBe(0);
  });

  it('contains zero forbidden medical/efficacy terms', () => {
    const problems = [];
    for (const f of scanned) {
      // "Mask/Treatment" is a required neutral step-category label, not an efficacy claim.
      const text = f.text.replace(/Mask\/Treatment/g, 'Mask/Step');
      const hits = findHits(FORBIDDEN_MEDICAL, text);
      if (/\btreatments?\b/i.test(text)) hits.push('treatment(s) outside category label');
      if (hits.length) problems.push(f.path + ': ' + hits.join('; '));
    }
    expect(problems).toEqual([]);
  });

  it('contains zero real brand names', () => {
    const problems = [];
    for (const f of scanned) {
      for (const b of BRAND_NAMES) {
        if (brandRegex(b).test(f.text)) problems.push(f.path + ': ' + b);
      }
    }
    expect(problems).toEqual([]);
  });

  it('contains zero external tracker/CDN/affiliate URLs or network calls', () => {
    const problems = [];
    for (const f of scanned) {
      const hits = findHits(FORBIDDEN_EXTERNAL, f.text);
      if (hits.length) problems.push(f.path + ': ' + hits.join('; '));
    }
    expect(problems).toEqual([]);
  });

  it('loads no external scripts, stylesheets, fonts or images in index.html', () => {
    const refs = [...html.matchAll(/<(?:script|link|img|iframe|source)\b[^>]*?(?:src|href)=["']([^"']+)["']/gi)].map((m) => m[1]);
    for (const r of refs) {
      const local = r.startsWith('./') || r.startsWith('/') || r.startsWith('data:') || r.startsWith('https://jinkimshcn.github.io/kbeauty-local/');
      expect(local, 'non-local reference: ' + r).toBe(true);
    }
  });

  it('declares index,follow and the GSC verification token', () => {
    expect(html).toContain('<meta name="robots" content="index,follow" />');
    expect(html).toContain('<meta name="google-site-verification" content="mxK98tR5WlJCBDQMYTrxXlJ8VPRVt_---oWSYVXvLMU" />');
  });

  it('keeps a strict static CSP with connect-src none and a referrer policy', () => {
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain('<meta name="referrer" content="strict-origin-when-cross-origin" />');
    expect(html).toContain('<link rel="canonical" href="https://jinkimshcn.github.io/kbeauty-local/" />');
  });
});

describe('legal compliance: approved outbound navigation only', () => {
  it('links the five sister tools and the $0+ free starter with noopener noreferrer', () => {
    const sisters = [
      'https://jinkimshcn.github.io/sheetfix-local/',
      'https://jinkimshcn.github.io/devclean-local/',
      'https://jinkimshcn.github.io/imgclean-local/',
      'https://jinkimshcn.github.io/pdf-local/',
      'https://jinkimshcn.github.io/qr-local/',
    ];
    for (const href of sisters) {
      expect(html).toContain(href);
    }
    expect(html).toContain('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&amp;utm_medium=result_cta&amp;utm_campaign=annual_calendar_free&amp;utm_content=en');
    expect(html).toContain('https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&amp;utm_medium=footer_cta&amp;utm_campaign=annual_calendar_free&amp;utm_content=en');
    expect(html).not.toMatch(/https:\/\/jinkim6\.gumroad\.com\/?(?:\?|"|')/);
    expect(html).not.toContain('utm_campaign=store_home');
    expect(html).not.toContain('2027-kr-free-annual-calendar-sheets');
    const anchors = [...html.matchAll(/<a\b[^>]*href="(https:[^"]+)"[^>]*>/g)];
    expect(anchors.length).toBeGreaterThanOrEqual(8);
    for (const m of anchors) {
      expect(m[0]).toContain('rel="noopener noreferrer"');
      const decoded = m[1].replace(/&amp;/g, '&');
      if (decoded.startsWith('https://jinkim6.gumroad.com/')) {
        expect(ALLOWED_HTTPS.includes(decoded), decoded).toBe(true);
      } else {
        expect(ALLOWED_HTTPS.some((allowed) => decoded === allowed || decoded.startsWith(allowed)), decoded).toBe(true);
      }
    }
  });

  it('keeps English-only starter CTAs and no KR/EN language switch', () => {
    expect(html).toContain('<html lang="en">');
    expect(html).not.toContain('id="lang-ko"');
    expect(html).not.toContain('id="lang-en"');
    expect(html).not.toContain('id="lang-switch"');
    expect(html).toContain('id="inci-starter-cta"');
    expect(html).toContain('id="pao-starter-cta"');
    expect(html).toContain('2027 Free Annual Calendar ($0+)');
    expect(html).toContain('Get the free starter ($0+)');
    expect(html).not.toMatch(/[\u3131-\u318E\uAC00-\uD7A3]/);
  });

  it('contains zero Korean characters in index.html and src', () => {
    const hangul = /[\u3131-\u318E\uAC00-\uD7A3]/;
    const problems = [];
    for (const f of scanned) {
      if (hangul.test(f.text)) problems.push(f.path);
    }
    expect(problems).toEqual([]);
  });
});

describe('legal compliance: sample presets and ruleset output', () => {
  const presetText = JSON.stringify(GENERIC_SAMPLE_ROUTINE) + ' ' + GENERIC_SAMPLE_INCI;
  const outputText = JSON.stringify(analyzeInci(GENERIC_SAMPLE_INCI)) + JSON.stringify(INGREDIENT_GROUPS) + JSON.stringify(PAIRING_RULES);

  it('sample presets use only generic names (no brands)', () => {
    for (const b of BRAND_NAMES) expect(brandRegex(b).test(presetText), b).toBe(false);
    expect(presetText).toContain('Gentle Gel Cleanser');
    expect(presetText).toContain('Hydrating Essence Toner');
    expect(presetText).toContain('Retinol 0.3% Night Serum');
  });

  it('ruleset output and presets contain no medical/efficacy terms', () => {
    const text = (presetText + ' ' + outputText).replace(/Mask\/Treatment/g, '');
    expect(findHits(FORBIDDEN_MEDICAL, text)).toEqual([]);
  });
});
