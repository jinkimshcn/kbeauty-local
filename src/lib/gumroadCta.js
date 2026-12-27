/** Context-matched $0+ free annual calendar starter URLs and CTA copy. */

export const STARTER_SLUG = {
  kr: '2027-kr-free-annual-calendar-sheets',
  en: '2027-free-annual-calendar-sheets',
};

export const CTA_COPY = {
  kr: {
    resultTitle: '2027 무료 연간 캘린더 ($0+)',
    resultBody: 'PAO 날짜와 스킨케어 루틴을 연간 캘린더에 기록하는 무료 시트입니다. 개인 기록용이며 의료 조언이 아닙니다.',
    resultButton: '무료 스타터 받기 ($0+)',
    footerButton: '2027 무료 연간 캘린더 ($0+)',
    langSwitchAria: '언어',
  },
  en: {
    resultTitle: '2027 Free Annual Calendar ($0+)',
    resultBody: 'A free annual calendar sheet for noting PAO dates and skincare routine days. For personal tracking only; not medical advice.',
    resultButton: 'Get the free starter ($0+)',
    footerButton: '2027 Free Annual Calendar ($0+)',
    langSwitchAria: 'Language',
  },
};

export function detectCtaLang(search = '') {
  const raw = String(search || '');
  const query = raw.startsWith('?') ? raw.slice(1) : raw;
  const lang = (new URLSearchParams(query).get('lang') || '').toLowerCase();
  return lang === 'en' ? 'en' : 'kr';
}

export function starterHref(lang, medium) {
  const content = lang === 'en' ? 'en' : 'kr';
  const params = new URLSearchParams({
    utm_source: 'kbeauty-local',
    utm_medium: medium,
    utm_campaign: 'annual_calendar_free',
    utm_content: content,
  });
  return 'https://jinkim6.gumroad.com/l/' + STARTER_SLUG[content] + '?' + params.toString();
}

export const KR_RESULT_HREF = starterHref('kr', 'result_cta');
export const KR_FOOTER_HREF = starterHref('kr', 'footer_cta');
export const EN_RESULT_HREF = starterHref('en', 'result_cta');
export const EN_FOOTER_HREF = starterHref('en', 'footer_cta');

export const APPROVED_STARTER_HREFS = [
  KR_RESULT_HREF,
  KR_FOOTER_HREF,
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
