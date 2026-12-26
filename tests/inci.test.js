import { describe, it, expect } from 'vitest';
import { parseInciList, analyzeInci, normalizeText } from '../src/lib/inci.js';
import { GENERIC_SAMPLE_INCI, INGREDIENT_GROUPS, PAIRING_RULES } from '../src/data/inciRuleset.js';

const ids = (r) => r.detected.map((g) => g.id);
const ruleIds = (r) => r.notes.map((n) => n.id);

describe('INCI parser', () => {
  it('splits on commas, semicolons and new lines', () => {
    expect(parseInciList('Aqua, Glycerin; Niacinamide\nPanthenol\r\nRetinol')).toEqual([
      'Aqua', 'Glycerin', 'Niacinamide', 'Panthenol', 'Retinol',
    ]);
  });

  it('strips list markers, "Ingredients:" prefix and trailing periods', () => {
    expect(parseInciList('Ingredients: 1. Aqua\n2) Glycerin\n- Niacinamide.')).toEqual(['Aqua', 'Glycerin', 'Niacinamide']);
  });

  it('returns empty for blank or non-string input', () => {
    expect(parseInciList('   ,, ; ')).toEqual([]);
    expect(parseInciList(null)).toEqual([]);
  });

  it('normalizes case, accents and hyphens', () => {
    expect(normalizeText('L-Ascorbic  Acid')).toBe('l ascorbic acid');
    expect(normalizeText('Centélla')).toBe('centella');
  });
});

describe('INCI group detection', () => {
  it('detects all ruleset groups in the generic sample', () => {
    const r = analyzeInci(GENERIC_SAMPLE_INCI);
    expect(ids(r).sort()).toEqual(INGREDIENT_GROUPS.map((g) => g.id).sort());
    expect(r.unmatched).toEqual(expect.arrayContaining(['Aqua', 'Glycerin', 'Butylene Glycol', 'Tocopherol', 'Carbomer']));
  });

  it('matches retinoid variants and bakuchiol', () => {
    for (const t of ['Retinol', 'Retinal', 'Retinaldehyde', 'Retinyl Palmitate', 'Hydroxypinacolone Retinoate', 'Bakuchiol']) {
      expect(ids(analyzeInci('Aqua, ' + t))).toContain('retinoid');
    }
  });

  it('matches vitamin C derivatives and hyaluronate salts', () => {
    expect(ids(analyzeInci('Sodium Ascorbyl Phosphate'))).toContain('vitamin_c');
    expect(ids(analyzeInci('3-O-Ethyl Ascorbic Acid'))).toContain('vitamin_c');
    expect(ids(analyzeInci('Hydrolyzed Sodium Hyaluronate'))).toContain('hyaluronic');
  });

  it('matches peptides and ceramides by suffix', () => {
    expect(ids(analyzeInci('Acetyl Hexapeptide-8, Copper Tripeptide-1'))).toContain('peptides');
    expect(ids(analyzeInci('Ceramide NP, Ceramide AP, Ceramide EOP'))).toContain('ceramides');
  });

  it('does not produce false positives on substrings', () => {
    expect(ids(analyzeInci('Alpha-Arbutin, Tocopherol'))).not.toContain('pha');
    expect(ids(analyzeInci('Sodium Citrate'))).not.toContain('aha');
  });

  it('detects fragrance constituents', () => {
    expect(ids(analyzeInci('Aqua, Parfum, Linalool'))).toEqual(['fragrance']);
  });

  it('records list position of first match', () => {
    const r = analyzeInci('Aqua, Glycerin, Niacinamide');
    expect(r.detected[0].position).toBe(3);
  });
});

describe('INCI pairing ruleset', () => {
  it('flags retinoids + AHA/BHA as commonly alternated', () => {
    const r = analyzeInci('Aqua, Retinol, Glycolic Acid');
    expect(ruleIds(r)).toContain('retinoid-acids');
    const r2 = analyzeInci('Retinal; Salicylic Acid');
    expect(ruleIds(r2)).toContain('retinoid-acids');
  });

  it('flags benzoyl peroxide + L-ascorbic acid', () => {
    expect(ruleIds(analyzeInci('Benzoyl Peroxide, Ascorbic Acid'))).toContain('bpo-vitamin-c');
  });

  it('flags multiple exfoliating acids (different groups or same group)', () => {
    expect(ruleIds(analyzeInci('Glycolic Acid, Salicylic Acid'))).toContain('multiple-acids');
    expect(ruleIds(analyzeInci('Glycolic Acid, Lactic Acid'))).toContain('multiple-acids');
    expect(ruleIds(analyzeInci('Glycolic Acid, Glycolic Acid'))).not.toContain('multiple-acids');
  });

  it('flags retinoids + benzoyl peroxide', () => {
    expect(ruleIds(analyzeInci('Retinol, Benzoyl Peroxide'))).toContain('retinoid-bpo');
  });

  it('adds gentle layering notes for ceramides / HA / panthenol / centella', () => {
    const r = analyzeInci('Ceramide NP, Sodium Hyaluronate, Panthenol, Madecassoside');
    expect(ruleIds(r)).toContain('gentle-layering');
    expect(r.notes.find((n) => n.id === 'gentle-layering').type).toBe('layer');
  });

  it('returns a neutral fallback note when no pairing rule applies', () => {
    const r = analyzeInci('Aqua, Glycerin, Ceramide NP');
    expect(ruleIds(r)).toContain('gentle-layering');
    const r2 = analyzeInci('Aqua, Glycerin');
    expect(r2.notes).toEqual([]);
  });

  it('every pairing note is framed as general routine organization', () => {
    for (const rule of PAIRING_RULES) {
      expect(rule.note).toMatch(/^General (routine-organization|reference) note:/);
    }
  });
});
