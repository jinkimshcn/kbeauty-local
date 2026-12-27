/** English-only $0+ free annual calendar starter URLs and CTA copy. */

export const STARTER_SLUG = '2027-free-annual-calendar-sheets';

export const CTA_COPY = {
  resultTitle: '2027 Free Annual Calendar ($0+)',
  resultBody: 'A free annual calendar sheet for noting PAO dates and skincare routine days. For personal tracking only; not medical advice.',
  resultButton: 'Get the free starter ($0+)',
  footerButton: '2027 Free Annual Calendar ($0+)',
};

export function starterHref(medium) {
  const params = new URLSearchParams({
    utm_source: 'kbeauty-local',
    utm_medium: medium,
    utm_campaign: 'annual_calendar_free',
    utm_content: 'en',
  });
  return 'https://jinkim6.gumroad.com/l/' + STARTER_SLUG + '?' + params.toString();
}

export const EN_RESULT_HREF = starterHref('result_cta');
export const EN_FOOTER_HREF = starterHref('footer_cta');

export const APPROVED_STARTER_HREFS = [
  EN_RESULT_HREF,
  EN_FOOTER_HREF,
];

export function isStoreHomeHref(href) {
  try {
    const url = new URL(href);
    return url.hostname === 'jinkim6.gumroad.com' && (url.pathname === '/' || url.pathname === '');
  } catch {
    return false;
  }
}
