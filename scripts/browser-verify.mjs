// Headless browser verification for the production build (dist/).
// Serves dist/ locally under "/" and under the GitHub Pages subpath "/kbeauty-local/",
// then drives desktop (1280x800) and mobile (390x844) Chromium sessions.
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const OUT = join(ROOT, 'verify-output');
const DISCLAIMER = 'For personal routine tracking and general cosmetic reference only. Not medical or dermatological advice.';
const EN_RESULT = 'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=result_cta&utm_campaign=annual_calendar_free&utm_content=en';
const EN_FOOTER = 'https://jinkim6.gumroad.com/l/2027-free-annual-calendar-sheets?utm_source=kbeauty-local&utm_medium=footer_cta&utm_campaign=annual_calendar_free&utm_content=en';
const EN_COPY = {
  resultTitle: '2027 Free Annual Calendar ($0+)',
  resultButton: 'Get the free starter ($0+)',
  footerButton: '2027 Free Annual Calendar ($0+)',
};
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;

function isStoreHome(href) {
  try {
    const url = new URL(href);
    return url.hostname === 'jinkim6.gumroad.com' && (url.pathname === '/' || url.pathname === '');
  } catch {
    return false;
  }
}

async function measureCls(page) {
  return page.evaluate(() => new Promise((resolve) => {
    let cls = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) cls += entry.value;
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => {
      observer.disconnect();
      resolve(cls);
    }, 500);
  }));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
};

function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path === '/kbeauty-local') path = '/kbeauty-local/';
      if (path.startsWith('/kbeauty-local/')) path = path.slice('/kbeauty-local'.length);
      if (path.endsWith('/')) path += 'index.html';
      const file = normalize(join(DIST, path));
      if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
      const st = await stat(file).catch(() => null);
      if (!st || !st.isFile()) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(await readFile(file));
    } catch (e) {
      res.writeHead(500).end(String(e));
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function isoShift(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function isoShiftMonths(months) {
  const d = new Date();
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

const results = [];
function check(scenario, name, cond, detail = '') {
  results.push({ scenario, name, pass: !!cond, detail });
  if (!cond) console.log('  FAIL [' + scenario + '] ' + name + (detail ? ' — ' + detail : ''));
}

async function runScenario(browser, scenario, baseUrl, viewport, mobile) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];
  const failedRequests = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleErrors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('request', (r) => {
    const u = r.url();
    if (!(u.startsWith(baseUrl.origin) || u.startsWith('blob:') || u.startsWith('data:'))) externalRequests.push(u);
  });
  page.on('requestfailed', (r) => failedRequests.push(r.url() + ' ' + (r.failure()?.errorText || '')));
  page.on('dialog', (d) => d.accept());

  const resp = await page.goto(baseUrl.href, { waitUntil: 'networkidle' });
  check(scenario, 'HTTP 200', resp.status() === 200, String(resp.status()));
  const cls = await measureCls(page);
  check(scenario, 'CLS <= 0.02', cls <= 0.02, 'cls=' + cls);
  results[results.length - 1].cls = cls;
  check(scenario, 'robots meta index,follow', (await page.getAttribute('meta[name="robots"]', 'content')) === 'index,follow');
  check(scenario, 'GSC verification meta', (await page.getAttribute('meta[name="google-site-verification"]', 'content')) === 'mxK98tR5WlJCBDQMYTrxXlJ8VPRVt_---oWSYVXvLMU');
  check(scenario, 'referrer policy meta', (await page.getAttribute('meta[name="referrer"]', 'content')) === 'strict-origin-when-cross-origin');
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  check(scenario, 'CSP connect-src none', !!csp && csp.includes("connect-src 'none'"), csp || '');
  check(scenario, 'canonical URL', (await page.getAttribute('link[rel="canonical"]', 'href')) === 'https://jinkimshcn.github.io/kbeauty-local/');
  check(scenario, 'og:title present', !!(await page.getAttribute('meta[property="og:title"]', 'content')));
  check(scenario, 'og:description present', !!(await page.getAttribute('meta[property="og:description"]', 'content')));
  check(scenario, 'og:type website', (await page.getAttribute('meta[property="og:type"]', 'content')) === 'website');
  check(scenario, 'og:url canonical', (await page.getAttribute('meta[property="og:url"]', 'content')) === 'https://jinkimshcn.github.io/kbeauty-local/');
  check(scenario, 'og:image local static card', (await page.getAttribute('meta[property="og:image"]', 'content')) === 'https://jinkimshcn.github.io/kbeauty-local/og-card.png');
  check(scenario, 'twitter:card summary_large_image', (await page.getAttribute('meta[name="twitter:card"]', 'content')) === 'summary_large_image');
  check(scenario, 'twitter:image local static card', (await page.getAttribute('meta[name="twitter:image"]', 'content')) === 'https://jinkimshcn.github.io/kbeauty-local/og-card.png');
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  let jsonLdOk = false;
  try { jsonLdOk = JSON.parse(jsonLd)['@type'] === 'WebApplication'; } catch { jsonLdOk = false; }
  check(scenario, 'WebApplication JSON-LD', jsonLdOk, jsonLd || '');
  check(scenario, 'skip target tabindex=-1', (await page.getAttribute('#main', 'tabindex')) === '-1');
  check(scenario, 'single polite live region', (await page.locator('[aria-live="polite"]').count()) === 1);
  check(scenario, 'single alert region', (await page.locator('[role="alert"]').count()) === 1);
  const sisterHrefs = await page.locator('.sister-nav a').evaluateAll((els) => els.map((a) => a.href));
  check(scenario, 'five sister tool links', sisterHrefs.length === 5, sisterHrefs.join(' | '));
  const storeHref = await page.locator('.store-cta').getAttribute('href');
  check(scenario, 'Gumroad footer $0+ starter URL', storeHref === EN_FOOTER, storeHref || '');
  check(scenario, 'footer CTA copy is English', (await page.locator('.store-cta').innerText()) === EN_COPY.footerButton, await page.locator('.store-cta').innerText());
  const gumroadHrefs = await page.locator('a[href*="gumroad.com"]').evaluateAll((els) => els.map((a) => a.href));
  check(scenario, 'zero store-home Gumroad links', gumroadHrefs.every((href) => !isStoreHome(href)), gumroadHrefs.join(' | '));
  check(scenario, 'zero KR Gumroad starter slugs', gumroadHrefs.every((href) => !href.includes('2027-kr-free-annual-calendar-sheets')), gumroadHrefs.join(' | '));
  check(scenario, 'every Gumroad link is the English $0+ starter', gumroadHrefs.length >= 1 && gumroadHrefs.every((href) => href === EN_FOOTER || href === EN_RESULT), gumroadHrefs.join(' | '));
  check(scenario, 'no KR/EN language toggle', (await page.locator('#lang-switch, #lang-ko, #lang-en').count()) === 0);
  const pageText = await page.locator('body').innerText();
  check(scenario, 'zero Korean characters in rendered page', !HANGUL.test(pageText), pageText.match(HANGUL)?.[0] || '');
  check(scenario, 'html lang is en', (await page.getAttribute('html', 'lang')) === 'en');
  const affiliateHrefs = await page.locator('a[href]').evaluateAll((els) => els.map((a) => a.href).filter((href) => /coupang|amzn\.to|amazon\.[a-z.]+\/.*tag=|shareasale|awin|rakuten|clickbank|partnerize|impact\.com/i.test(href)));
  check(scenario, 'zero affiliate links', affiliateHrefs.length === 0, affiliateHrefs.join(' | '));
  const outboundRel = await page.locator('a[href^="https://"]').evaluateAll((els) => els.every((a) => a.rel.includes('noopener') && a.rel.includes('noreferrer')));
  check(scenario, 'outbound links use noopener noreferrer', outboundRel);
  const ogCard = await context.request.get(new URL('og-card.png', baseUrl).href);
  check(scenario, 'og-card.png served (200)', ogCard.status() === 200);
  for (const f of ['robots.txt', 'sitemap.xml']) {
    const r = await context.request.get(new URL(f, baseUrl).href);
    check(scenario, f + ' served (200)', r.status() === 200);
  }
  const cssLoaded = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(scenario, 'stylesheet applied (dark background)', cssLoaded === 'rgb(11, 15, 20)', cssLoaded);

  const topText = await page.locator('#top-disclaimer').innerText();
  const footText = await page.locator('#footer-disclaimer').innerText();
  check(scenario, 'top disclaimer visible with exact text', (await page.locator('#top-disclaimer').isVisible()) && topText.includes(DISCLAIMER));
  check(scenario, 'footer disclaimer visible with exact text', (await page.locator('#footer-disclaimer').isVisible()) && footText.includes(DISCLAIMER));

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(scenario, 'no horizontal overflow', overflow <= 0, 'overflow=' + overflow + 'px');
  if (mobile) {
    const smallTargets = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('.tab, .subtab, .btn, .icon-btn, .sister-nav a, .store-cta, .result-cta')];
      return nodes.filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44);
      }).map((n) => (n.id || n.className) + ' ' + Math.round(n.getBoundingClientRect().width) + 'x' + Math.round(n.getBoundingClientRect().height));
    });
    check(scenario, 'mobile key controls meet 44px touch targets', smallTargets.length === 0, smallTargets.join(' | '));
    const orphanRows = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.btn-row, .step-actions')].filter((row) => row.getClientRects().length > 0);
      return rows.flatMap((row) => {
        const buttons = [...row.querySelectorAll('button, a')].filter((b) => b.getClientRects().length > 0);
        if (buttons.length < 2) return [];
        const tops = buttons.map((b) => Math.round(b.getBoundingClientRect().top));
        const lastTop = tops[tops.length - 1];
        const lastCount = tops.filter((t) => Math.abs(t - lastTop) <= 2).length;
        const uniqueTops = [...new Set(tops)];
        if (uniqueTops.length > 1 && lastCount === 1) return [(row.className || 'row') + ' orphan'];
        return [];
      });
    });
    check(scenario, 'mobile action rows have no orphaned last button', orphanRows.length === 0, orphanRows.join(' | '));
  }
  const tabsClipped = await page.evaluate(() => [...document.querySelectorAll('.tab')].some((t) => { const r = t.getBoundingClientRect(); return r.right > window.innerWidth + 1 || r.left < -1; }) || document.querySelector('.tabs').scrollWidth > document.querySelector('.tabs').clientWidth + 1);
  check(scenario, 'all 4 section tabs fully visible (no tab clipping)', !tabsClipped);
  if (await page.locator('#tab-pao').isVisible()) {
    await page.click('#tab-pao');
    const dv = await page.inputValue('#pao-opened');
    check(scenario, 'PAO open-date defaults to today', dv === isoShift(0), dv);
    await page.click('#tab-routine');
  }
  await page.screenshot({ path: join(OUT, scenario + '-01-routine-empty.png'), fullPage: true });

  check(scenario, 'benefit subhead present', (await page.locator('.tagline').textContent()).includes('Plan AM/PM steps'));
  check(scenario, 'primary Try an example visible on first screen', await page.locator('#btn-load-sample-routine').isVisible());
  const exampleButtons = await page.locator('button', { hasText: 'Try an example' }).evaluateAll((els) => els.filter((el) => el.getClientRects().length > 0).map((el) => el.id));
  check(scenario, 'exactly one visible Try an example on the first screen', exampleButtons.length === 1 && exampleButtons[0] === 'btn-load-sample-routine', exampleButtons.join(' | '));
  const trustChips = await page.locator('.pill-row .pill').count();
  check(scenario, 'header keeps at most 3 trust chips', trustChips <= 3 && trustChips >= 1, 'chips=' + trustChips);
  const bodyText = await page.locator('body').innerText();
  check(scenario, 'no extra gray local/no-account/no-upload trust line', !/unlimited local|no account|no upload|Saved only in this browser|Nothing is uploaded/i.test(bodyText));
  if (mobile) {
    const headerBox = await page.locator('.site-header').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return { h: Math.round(r.height), sticky: style.position === 'sticky' };
    });
    check(scenario, 'mobile header is sticky and <= 80px', headerBox.sticky && headerBox.h <= 80, JSON.stringify(headerBox));
    const margin = await page.locator('#routine-result').evaluate((el) => parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
    check(scenario, 'result card scroll-margin-top matches sticky header', margin >= headerBox.h, 'margin=' + margin + ' header=' + headerBox.h);
  }
  const visiblePrimaries = await page.locator('.btn-primary').evaluateAll((els) => els.filter((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  }).map((el) => el.id || el.textContent.trim()));
  check(scenario, 'exactly one primary CTA on the first screen', visiblePrimaries.length === 1 && visiblePrimaries[0] === 'btn-load-sample-routine', visiblePrimaries.join(' | '));
  const gumroadCount = await page.locator('a[href*="gumroad.com"]').count();
  check(scenario, 'Gumroad CTA count stays at 3', gumroadCount === 3, 'count=' + gumroadCount);
  const firstScreenHangul = HANGUL.test(await page.locator('body').innerText());
  check(scenario, 'EN first screen has 0 Hangul', !firstScreenHangul);
  const headingGap = await page.evaluate(() => {
    const tabs = document.querySelector('.tabs').getBoundingClientRect();
    const h2 = document.querySelector('#panel-routine h2').getBoundingClientRect();
    return Math.round(h2.top - tabs.bottom);
  });
  check(scenario, 'routine heading sits at least 16px below the tab underline', headingGap >= 16, 'gap=' + headingGap);

  // ---- Routine builder ----
  await page.click('#btn-load-sample-routine');
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const toastBox = await page.locator('#toast').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      hidden: el.hidden,
      rightGap: Math.round(window.innerWidth - r.right),
      bottomGap: Math.round(window.innerHeight - r.bottom),
      left: Math.round(r.left),
      width: Math.round(r.width),
    };
  });
  check(scenario, 'example toast is small and pinned to the right edge', !toastBox.hidden && toastBox.rightGap <= 16 && toastBox.left > 120 && toastBox.width <= 240 && (mobile ? toastBox.bottomGap > 40 : toastBox.bottomGap <= 16), JSON.stringify(toastBox));
  const toastOverlap = await page.evaluate(() => {
    const toast = document.querySelector('#toast');
    if (toast.hidden) return [];
    const t = toast.getBoundingClientRect();
    return [...document.querySelectorAll('.sister-nav a, .store-cta, .result-summary, .subtab, .step-name, .step-actions, #btn-copy-routine, #btn-clear-routine, #btn-load-sample-routine, #routine-result h3')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !(t.right <= r.left || t.left >= r.right || t.bottom <= r.top || t.top >= r.bottom);
    }).map((el) => el.className || el.id);
  });
  check(scenario, 'example toast does not overlap result cards, steps, or footer links', toastOverlap.length === 0, toastOverlap.join(' | '));
  const amCount = await page.locator('#routine-list .step-item').count();
  check(scenario, 'sample routine loaded (AM 5 steps)', amCount === 5, 'count=' + amCount);
  check(scenario, 'sample includes generic names', (await page.locator('#routine-list').innerText()).includes('Gentle Gel Cleanser'));
  check(scenario, 'example routine summary visible', (await page.locator('#routine-summary').innerText()).includes('5 AM steps'));
  check(scenario, 'EN routine example has 0 Hangul', !HANGUL.test(await page.locator('body').innerText()));
  const routineResultVisible = await page.locator('#routine-result').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 80;
  });
  const copyRoutineVisible = await page.locator('#btn-copy-routine').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return !el.hidden && r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0;
  });
  check(scenario, 'routine result scrolled into view', routineResultVisible);
  check(scenario, 'routine result and Copy routine visible together', copyRoutineVisible);
  await page.waitForTimeout(2000);
  check(scenario, 'example toast auto-dismisses within 2 seconds', await page.locator('#toast').isHidden());
  const clsAfterToast = await measureCls(page);
  check(scenario, 'CLS stays <= 0.02 after toast dismiss', clsAfterToast <= 0.02, 'cls=' + clsAfterToast);

  await page.selectOption('#step-category', 'Mask/Treatment');
  await page.fill('#step-name', 'Weekly Clay Mask');
  await page.selectOption('#step-frequency', 'Weekly');
  await page.fill('#step-notes', 'Sunday evening');
  await page.click('#step-submit');
  check(scenario, 'add step', (await page.locator('#routine-list .step-item').count()) === 6);

  await page.fill('#step-name', '   ');
  await page.click('#step-submit');
  check(scenario, 'empty step name shows validation error', await page.locator('#step-error').isVisible());

  // reorder: move last step up
  await page.locator('#routine-list .step-item').nth(5).getByRole('button', { name: /Move .* up/ }).click();
  const namesAfterUp = await page.locator('#routine-list .step-name').allInnerTexts();
  check(scenario, 'reorder step up', namesAfterUp[4] === 'Weekly Clay Mask', namesAfterUp.join(' | '));
  await page.locator('#routine-list .step-item').nth(4).getByRole('button', { name: /Move .* down/ }).click();
  const namesAfterDown = await page.locator('#routine-list .step-name').allInnerTexts();
  check(scenario, 'reorder step down', namesAfterDown[5] === 'Weekly Clay Mask', namesAfterDown.join(' | '));

  // edit
  await page.locator('#routine-list .step-item').nth(5).getByRole('button', { name: /^Edit/ }).click();
  check(scenario, 'edit populates form', (await page.inputValue('#step-name')) === 'Weekly Clay Mask');
  await page.fill('#step-name', 'Weekly Clay Mask (edited)');
  await page.click('#step-submit');
  check(scenario, 'edit saves', (await page.locator('#routine-list .step-name').allInnerTexts())[5] === 'Weekly Clay Mask (edited)');

  // delete
  await page.locator('#routine-list .step-item').nth(5).getByRole('button', { name: /^Delete/ }).click();
  check(scenario, 'delete step', (await page.locator('#routine-list .step-item').count()) === 5);

  // PM tab
  await page.click('#subtab-pm');
  const pmText = await page.locator('#routine-list').innerText();
  check(scenario, 'PM tab shows PM sample incl. Retinol 0.3% Night Serum', pmText.includes('Retinol 0.3% Night Serum'));
  await page.selectOption('#step-category', 'Mask/Treatment');
  await page.fill('#step-name', 'Overnight Sleeping Mask');
  await page.click('#step-submit');
  const pmCount = await page.locator('#routine-list .step-item').count();
  check(scenario, 'add step to PM', pmCount === 7, 'pm=' + pmCount);
  await page.screenshot({ path: join(OUT, scenario + '-02-routine-pm.png'), fullPage: true });

  // persistence across reload
  await page.reload({ waitUntil: 'networkidle' });
  check(scenario, 'routine persisted in localStorage after reload', (await page.locator('#count-pm').innerText()) === '7');

  // ---- PAO tracker ----
  await page.click('#tab-pao');
  await page.click('#btn-load-sample-pao');
  check(scenario, 'PAO example loads 3 products', (await page.locator('#pao-list .pao-item').count()) === 3);
  const sampleStatuses = await page.locator('#pao-list .pao-item').evaluateAll((els) => els.map((e) => e.dataset.status).sort().join(','));
  check(scenario, 'PAO example covers fresh/soon/past', sampleStatuses === 'fresh,past,soon', sampleStatuses);
  check(scenario, 'EN PAO example has 0 Hangul', !HANGUL.test(await page.locator('body').innerText()));
  const paoCopyVisible = await page.locator('#btn-copy-pao').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return !el.hidden && r.top < window.innerHeight && r.bottom > 0 && r.height > 0;
  });
  check(scenario, 'PAO result and Copy inventory visible together', paoCopyVisible);
  for (const name of ['Gentle Gel Cleanser', 'Hydrating Essence Toner', 'Retinol 0.3% Night Serum']) {
    await page.locator('.pao-item', { hasText: name }).getByRole('button', { name: /^Delete/ }).click();
  }
  check(scenario, 'PAO inventory empty after removing example', (await page.locator('#pao-list .pao-item').count()) === 0);
  const addProduct = async (name, opened, pao) => {
    await page.fill('#pao-name', name);
    await page.fill('#pao-opened', opened);
    await page.selectOption('#pao-duration', pao);
    await page.click('#pao-submit');
  };
  await addProduct('Gentle Gel Cleanser', isoShiftMonths(-2), '12M');
  await addProduct('Hydrating Essence Toner', isoShift(-10 + 0), '3M'); // opened 10 days ago, 3M -> depends; recompute below
  // Make toner expiring soon deterministically: opened = 3 months ago + 10 days
  await page.locator('.pao-item', { hasText: 'Hydrating Essence Toner' }).getByRole('button', { name: /^Edit/ }).click();
  const soonOpen = (() => { const d = new Date(); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - 3); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); d.setDate(d.getDate() + 10); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();
  await page.fill('#pao-opened', soonOpen);
  await page.click('#pao-submit');
  await addProduct('Retinol 0.3% Night Serum', isoShiftMonths(-14), '12M');
  check(scenario, 'PAO: 3 products added', (await page.locator('#pao-list .pao-item').count()) === 3);
  const statusOf = async (name) => page.locator('.pao-item', { hasText: name }).getAttribute('data-status');
  check(scenario, 'PAO status Fresh', (await statusOf('Gentle Gel Cleanser')) === 'fresh', await statusOf('Gentle Gel Cleanser'));
  check(scenario, 'PAO status Expiring Soon', (await statusOf('Hydrating Essence Toner')) === 'soon', await statusOf('Hydrating Essence Toner'));
  check(scenario, 'PAO status Past PAO', (await statusOf('Retinol 0.3% Night Serum')) === 'past', await statusOf('Retinol 0.3% Night Serum'));
  const stats = [await page.locator('#stat-fresh').innerText(), await page.locator('#stat-soon').innerText(), await page.locator('#stat-past').innerText()];
  check(scenario, 'PAO summary counts 1/1/1', stats.join('/') === '1/1/1', stats.join('/'));
  const order = await page.locator('#pao-list .step-name').allInnerTexts();
  check(scenario, 'PAO default sort: fewest days first', order[0] === 'Retinol 0.3% Night Serum' && order[1] === 'Hydrating Essence Toner', order.join(' | '));
  await page.selectOption('#pao-filter', 'soon');
  const filtered = await page.locator('#pao-list .step-name').allInnerTexts();
  check(scenario, 'PAO filter Expiring Soon', filtered.length === 1 && filtered[0] === 'Hydrating Essence Toner', filtered.join(' | '));
  await page.selectOption('#pao-filter', 'all');
  await page.selectOption('#pao-sort', 'name-asc');
  const byName = await page.locator('#pao-list .step-name').allInnerTexts();
  check(scenario, 'PAO sort by name', byName[0] === 'Gentle Gel Cleanser', byName.join(' | '));
  await page.selectOption('#pao-sort', 'days-asc');
  const paoText = await page.locator('#pao-list').innerText();
  check(scenario, 'PAO badges show labels', paoText.includes('Fresh') && paoText.includes('Expiring Soon (≤30d)') && paoText.includes('Past PAO'));
  check(scenario, 'PAO result CTA visible after inventory output', await page.locator('#pao-starter-cta').isVisible());
  check(scenario, 'PAO result CTA URL', (await page.locator('#pao-starter-link').getAttribute('href')) === EN_RESULT, await page.locator('#pao-starter-link').getAttribute('href'));
  check(scenario, 'PAO result CTA copy', (await page.locator('#pao-starter-link').innerText()) === EN_COPY.resultButton);
  await page.screenshot({ path: join(OUT, scenario + '-03-pao.png'), fullPage: true });

  // ---- INCI checker ----
  await page.click('#tab-inci');
  const inciEmptyPrimary = await page.locator('#panel-inci .btn-primary').evaluateAll((els) => els.map((el) => el.id));
  check(scenario, 'INCI empty state keeps Try an example as the primary action', inciEmptyPrimary.length === 1 && inciEmptyPrimary[0] === 'btn-inci-sample', inciEmptyPrimary.join(' | '));
  await page.click('#btn-inci-sample');
  const inciFilledPrimary = await page.locator('#panel-inci .btn-primary').evaluateAll((els) => els.map((el) => el.id));
  check(scenario, 'INCI filled input makes Check ingredients primary', inciFilledPrimary.length === 1 && inciFilledPrimary[0] === 'btn-inci-check', inciFilledPrimary.join(' | '));
  const groups = await page.locator('#inci-groups .group-item').count();
  check(scenario, 'INCI sample detects the realistic night-serum groups', groups === 5, 'groups=' + groups);
  const listed = await page.locator('#inci-groups .group-item').evaluateAll((els) => els.map((e) => e.dataset.group + ':' + (e.querySelector('.badge-pos')?.textContent || '')));
  check(scenario, 'INCI sample listed order matches the paste list', listed.includes('retinoid:Listed #6') && listed.includes('niacinamide:Listed #4') && listed.includes('hyaluronic:Listed #7'), listed.join(' | '));
  check(scenario, 'INCI example produces a visible result summary', (await page.locator('#inci-summary').innerText()).includes('ingredient'));
  check(scenario, 'EN INCI example has 0 Hangul', !HANGUL.test(await page.locator('body').innerText()));
  const inciResultOnScreen = await page.locator('#inci-results').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight && r.bottom > 80;
  });
  const inciCopyVisible = await page.locator('#btn-copy-inci').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return !el.hidden && r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0;
  });
  check(scenario, 'INCI result scrolled into view', inciResultOnScreen);
  check(scenario, 'INCI result and Copy results visible together', inciCopyVisible);
  const notesText = await page.locator('#inci-notes').innerText();
  check(scenario, 'INCI pairing notes shown (retinoid placement, gentle layering, niacinamide)',
    notesText.includes('Retinoid placement') && notesText.includes('Gentle layering companions') && notesText.includes('Niacinamide layering'));
  check(scenario, 'INCI sample does not combine retinoid with acids or benzoyl peroxide',
    !notesText.includes('Retinoids + AHA/BHA/PHA') && !notesText.includes('Retinoids + Benzoyl Peroxide') && !(await page.locator('#inci-groups').innerText()).includes('Bakuchiol'));
  await page.fill('#inci-input', 'Aqua; Glycerin\nCeramide NP; Panthenol');
  await page.click('#btn-inci-check');
  const g2 = await page.locator('#inci-groups .group-item').evaluateAll((els) => els.map((e) => e.dataset.group));
  check(scenario, 'INCI semicolon/newline parsing + gentle layering', g2.includes('ceramides') && g2.includes('panthenol') && (await page.locator('#inci-notes').innerText()).includes('Gentle layering'), g2.join(','));
  await page.fill('#inci-input', '');
  const inciClearedPrimary = await page.locator('#panel-inci .btn-primary').evaluateAll((els) => els.map((el) => el.id));
  check(scenario, 'INCI empty input restores Try an example as primary', inciClearedPrimary.length === 1 && inciClearedPrimary[0] === 'btn-inci-sample', inciClearedPrimary.join(' | '));
  await page.click('#btn-inci-check');
  check(scenario, 'INCI empty input message', (await page.locator('#inci-empty').innerText()).includes('Paste an INCI list'));
  await page.click('#btn-inci-sample');
  check(scenario, 'INCI result CTA visible after result output', await page.locator('#inci-starter-cta').isVisible());
  check(scenario, 'INCI result CTA URL', (await page.locator('#inci-starter-link').getAttribute('href')) === EN_RESULT, await page.locator('#inci-starter-link').getAttribute('href'));
  check(scenario, 'INCI result CTA copy', (await page.locator('#inci-starter-title').innerText()) === EN_COPY.resultTitle);
  const inciPageText = await page.locator('body').innerText();
  check(scenario, 'zero Korean characters after INCI result CTA', !HANGUL.test(inciPageText), inciPageText.match(HANGUL)?.[0] || '');
  await page.screenshot({ path: join(OUT, scenario + '-04-inci.png'), fullPage: true });

  // ---- Backup ----
  await page.click('#tab-backup');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export')]);
  const dlName = download.suggestedFilename();
  const dlPath = join(OUT, scenario + '-' + dlName);
  await download.saveAs(dlPath);
  const exported = JSON.parse(await readFile(dlPath, 'utf8'));
  check(scenario, 'export filename timestamped', /^kbeauty-local-backup-\d{8}-\d{6}\.json$/.test(dlName), dlName);
  check(scenario, 'export contains routine + inventory', exported.app === 'kbeauty-local' && exported.routines.pm.length === 7 && exported.inventory.length === 3,
    JSON.stringify({ pm: exported.routines.pm.length, inv: exported.inventory.length }));

  // clear, then restore
  await page.click('#tab-routine');
  await page.click('#btn-clear-routine');
  check(scenario, 'routine cleared', (await page.locator('#count-am').innerText()) === '0');
  await page.click('#tab-backup');
  await page.setInputFiles('#import-file', dlPath);
  await page.waitForFunction(() => document.getElementById('import-status').textContent.includes('Imported'));
  check(scenario, 'import restores data', (await page.locator('#import-status').innerText()).includes('12 routine steps, 3 PAO products'), await page.locator('#import-status').innerText());
  await page.click('#tab-routine');
  check(scenario, 'restored AM steps visible', (await page.locator('#count-am').innerText()) === '5');

  // invalid imports
  const badJson = join(OUT, scenario + '-bad.json');
  await writeFile(badJson, '{ this is not json');
  await page.click('#tab-backup');
  await page.setInputFiles('#import-file', badJson);
  await page.waitForSelector('#import-error:not([hidden])');
  check(scenario, 'invalid JSON shows error', (await page.locator('#import-error').innerText()).includes('not valid JSON'));
  const badSchema = join(OUT, scenario + '-bad-schema.json');
  await writeFile(badSchema, JSON.stringify({ app: 'kbeauty-local', schemaVersion: 1, routines: { am: [{ category: 'Lip', name: '' }], pm: [] }, inventory: [{ name: 'X', openedOn: '2026-02-30', pao: '4M' }] }));
  await page.setInputFiles('#import-file', badSchema);
  await page.waitForFunction(() => document.getElementById('import-error').textContent.includes('category'));
  const errText = await page.locator('#import-error').innerText();
  check(scenario, 'schema violations listed, data unchanged', errText.includes('category') && errText.includes('openedOn') && errText.includes('pao') && errText.includes('not changed'), errText.replace(/\n/g, ' / '));
  await page.click('#tab-routine');
  check(scenario, 'data unchanged after failed import', (await page.locator('#count-am').innerText()) === '5');
  await page.click('#tab-backup');
  await page.screenshot({ path: join(OUT, scenario + '-05-backup.png'), fullPage: true });

  const cookies = await context.cookies();
  const lsKeys = await page.evaluate(() => Object.keys(localStorage));
  check(scenario, 'no cookies set', cookies.length === 0, 'cookies=' + cookies.length);
  check(scenario, 'only app localStorage key used', lsKeys.length === 1 && lsKeys[0] === 'kbeauty-local:v1', lsKeys.join(','));
  check(scenario, 'zero console errors/warnings', consoleErrors.length === 0, consoleErrors.join(' || '));
  check(scenario, 'zero page errors', pageErrors.length === 0, pageErrors.join(' || '));
  check(scenario, 'zero external network requests', externalRequests.length === 0, externalRequests.join(', '));
  check(scenario, 'zero failed requests', failedRequests.length === 0, failedRequests.join(', '));

  await context.close();
  return { consoleErrors, pageErrors, externalRequests };
}

await mkdir(OUT, { recursive: true });
const server = await startServer();
const port = server.address().port;
const origin = 'http://127.0.0.1:' + port;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
try {
  await runScenario(browser, 'desktop-1280x800-root', new URL(origin + '/'), { width: 1280, height: 800 }, false);
  await runScenario(browser, 'desktop-1280x800-root-lang-en', new URL(origin + '/?lang=en'), { width: 1280, height: 800 }, false);
  await runScenario(browser, 'desktop-1280x800-subpath', new URL(origin + '/kbeauty-local/'), { width: 1280, height: 800 }, false);
  await runScenario(browser, 'desktop-1280x800-subpath-lang-en', new URL(origin + '/kbeauty-local/?lang=en'), { width: 1280, height: 800 }, false);
  await runScenario(browser, 'mobile-390x844-subpath', new URL(origin + '/kbeauty-local/'), { width: 390, height: 844 }, true);
  await runScenario(browser, 'mobile-390x844-subpath-lang-en', new URL(origin + '/kbeauty-local/?lang=en'), { width: 390, height: 844 }, true);
} finally {
  await browser.close();
  server.close();
}

const passed = results.filter((r) => r.pass).length;
const failed = results.length - passed;
const clsByScenario = Object.fromEntries(results.filter((r) => r.name === 'CLS <= 0.02').map((r) => [r.scenario, r.cls]));
const summary = { total: results.length, passed, failed, clsByScenario, results };
await writeFile(join(OUT, 'browser-verify-results.json'), JSON.stringify(summary, null, 2));
for (const s of [...new Set(results.map((r) => r.scenario))]) {
  const rs = results.filter((r) => r.scenario === s);
  console.log(s + ': ' + rs.filter((r) => r.pass).length + '/' + rs.length + ' checks passed');
}
console.log('TOTAL: ' + passed + '/' + results.length + ' passed, ' + failed + ' failed');
for (const [scenario, cls] of Object.entries(clsByScenario)) console.log('CLS ' + scenario + ': ' + cls);
process.exit(failed ? 1 : 0);
