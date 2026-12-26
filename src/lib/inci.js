import {
  INGREDIENT_GROUPS,
  PAIRING_RULES,
  NO_PAIRING_NOTE,
} from '../data/inciRuleset.js';

/** Normalize text for matching: lowercase, strip accents, unify separators. */
export function normalizeText(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Split a pasted INCI list into tokens.
 * Separators: comma, semicolon, new lines, bullets, middle dots, pipes.
 * Also handles numbered lists ("1. Aqua") and strips leading list markers.
 */
export function parseInciList(text) {
  if (typeof text !== 'string') return [];
  return text
    .replace(/\r/g, '\n')
    .split(/[,;\n•·|]+/)
    .map((t) =>
      t
        .replace(/^\s*ingredients?\s*:\s*/i, '')
        .replace(/^\s*(?:\d+[.)]|[-*–—])\s+/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[.]+$/, '')
        .trim(),
    )
    .filter((t) => t.length > 0);
}

function compilePattern(p) {
  if (typeof p === 'string') {
    const norm = normalizeText(p);
    const escaped = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return { key: norm, re: new RegExp('\\b' + escaped + '\\b') };
  }
  return { key: p.key || p.re.source, re: p.re };
}

const COMPILED_GROUPS = INGREDIENT_GROUPS.map((g) => ({
  ...g,
  compiled: g.patterns.map(compilePattern),
}));

function matchToken(normToken, group) {
  for (const c of group.compiled) {
    if (c.re.test(normToken)) return c.key;
  }
  return null;
}

/**
 * Analyze a pasted INCI list.
 * Returns detected groups (with matched tokens), unmatched tokens and pairing notes.
 */
export function analyzeInci(text) {
  const tokens = parseInciList(text);
  const matchesByGroup = {};
  const matchedTokenIdx = new Set();

  tokens.forEach((token, idx) => {
    const norm = normalizeText(token);
    if (!norm) return;
    for (const group of COMPILED_GROUPS) {
      const pattern = matchToken(norm, group);
      if (pattern) {
        matchedTokenIdx.add(idx);
        if (!matchesByGroup[group.id]) matchesByGroup[group.id] = [];
        matchesByGroup[group.id].push({ token, pattern, index: idx });
      }
    }
  });

  const detected = INGREDIENT_GROUPS.filter((g) => matchesByGroup[g.id]).map((g) => ({
    id: g.id,
    label: g.label,
    description: g.description,
    matchedTokens: [...new Set(matchesByGroup[g.id].map((m) => m.token))],
    position: Math.min(...matchesByGroup[g.id].map((m) => m.index)) + 1,
  }));

  const groupSet = new Set(detected.map((g) => g.id));
  const ctx = { matchesByGroup };
  const notes = PAIRING_RULES.filter((rule) => rule.test(groupSet, ctx)).map((rule) => ({
    id: rule.id,
    type: rule.type,
    title: rule.title,
    note: rule.note,
  }));

  const unmatched = tokens.filter((_, idx) => !matchedTokenIdx.has(idx));

  return {
    tokens,
    tokenCount: tokens.length,
    detected,
    notes: notes.length ? notes : detected.length ? [{ id: 'none', type: 'info', title: 'No specific pairing notes', note: NO_PAIRING_NOTE }] : [],
    unmatched,
  };
}
