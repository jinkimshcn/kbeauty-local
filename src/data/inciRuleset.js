// Self-authored general reference ruleset for the INCI paste-in checker.
// Built only from publicly used INCI ingredient names and commonly described
// routine-organization practices. No third-party ingredient database was
// copied, scraped, or queried. Labels are neutral and descriptive only.

export const INGREDIENT_GROUPS = [
  {
    id: 'retinoid',
    label: 'Retinoids (Retinol / Retinal / Retinyl esters)',
    description: 'Vitamin A derivative family listed under names such as retinol, retinal, and retinyl esters.',
    patterns: [
      'retinol', 'retinal', 'retinaldehyde', 'retinyl palmitate', 'retinyl acetate',
      'retinyl linoleate', 'retinyl retinoate', 'hydroxypinacolone retinoate',
      'retinoid',
    ],
  },
  {
    id: 'bakuchiol',
    label: 'Retinol alternatives',
    description: 'Bakuchiol is a plant-derived ingredient sometimes listed as a retinol alternative. It is not a retinoid.',
    patterns: ['bakuchiol'],
  },
  {
    id: 'aha',
    label: 'AHA (Alpha Hydroxy Acids)',
    description: 'Water-soluble exfoliating acids such as glycolic, lactic and mandelic acid.',
    patterns: [
      'glycolic acid', 'lactic acid', 'mandelic acid', 'malic acid', 'tartaric acid',
      'citric acid', 'alpha hydroxy acid', 'aha',
    ],
  },
  {
    id: 'bha',
    label: 'BHA (Beta Hydroxy Acid)',
    description: 'Oil-soluble exfoliating acid, most commonly salicylic acid.',
    patterns: ['salicylic acid', 'betaine salicylate', 'capryloyl salicylic acid', 'beta hydroxy acid', 'bha'],
  },
  {
    id: 'pha',
    label: 'PHA (Polyhydroxy Acids)',
    description: 'Larger-molecule hydroxy acids such as gluconolactone and lactobionic acid.',
    patterns: ['gluconolactone', 'lactobionic acid', 'galactose', 'polyhydroxy acid', 'pha'],
  },
  {
    id: 'vitamin_c',
    label: 'Vitamin C (L-Ascorbic Acid & derivatives)',
    description: 'Pure L-ascorbic acid and stabilized ascorbyl derivatives.',
    patterns: [
      'ascorbic acid', 'l ascorbic acid', 'sodium ascorbyl phosphate', 'magnesium ascorbyl phosphate',
      'ascorbyl glucoside', 'ascorbyl tetraisopalmitate', 'tetrahexyldecyl ascorbate',
      '3 o ethyl ascorbic acid', 'ethyl ascorbic acid', 'ascorbyl palmitate', 'aminopropyl ascorbyl phosphate',
    ],
  },
  {
    id: 'benzoyl_peroxide',
    label: 'Benzoyl Peroxide',
    description: 'Oxidizing ingredient listed in some blemish-care products.',
    patterns: ['benzoyl peroxide'],
  },
  {
    id: 'niacinamide',
    label: 'Niacinamide',
    description: 'Vitamin B3 form commonly listed in essences and serums.',
    patterns: ['niacinamide', 'nicotinamide'],
  },
  {
    id: 'peptides',
    label: 'Peptides',
    description: 'Short amino-acid chains, often listed with “peptide” or “oligopeptide” in the name.',
    patterns: [
      { re: /\b[a-z]*peptides?\b/ }, 'palmitoyl tripeptide', 'palmitoyl pentapeptide',
      'palmitoyl tetrapeptide', 'palmitoyl hexapeptide', 'copper tripeptide', 'acetyl hexapeptide',
    ],
  },
  {
    id: 'ceramides',
    label: 'Ceramides',
    description: 'Lipid ingredients commonly listed in barrier-focused moisturizers.',
    patterns: [{ re: /\bceramides?\b/ }, 'sphingo lipids'],
  },
  {
    id: 'hyaluronic',
    label: 'Hyaluronic Acid / Sodium Hyaluronate',
    description: 'Humectant family including hyaluronate salts and hydrolyzed forms.',
    patterns: [
      'hyaluronic acid', 'sodium hyaluronate', 'hydrolyzed hyaluronic acid',
      'hydrolyzed sodium hyaluronate', 'sodium acetylated hyaluronate', 'potassium hyaluronate',
      'hydroxypropyltrimonium hyaluronate',
    ],
  },
  {
    id: 'centella',
    label: 'Centella Asiatica / Madecassoside',
    description: 'Centella asiatica extracts and their triterpene components.',
    patterns: [
      'centella asiatica', 'madecassoside', 'asiaticoside', 'asiatic acid', 'madecassic acid',
      'gotu kola',
    ],
  },
  {
    id: 'panthenol',
    label: 'Panthenol',
    description: 'Provitamin B5, commonly listed in toners, creams and masks.',
    patterns: ['panthenol', 'pantothenol', 'd panthenol'],
  },
  {
    id: 'fragrance',
    label: 'Fragrance / Parfum / Essential Oils',
    description: 'Added scent components, including fragrance-mix constituents often listed separately.',
    patterns: [
      'fragrance', 'parfum', 'aroma', 'essential oil',
      'limonene', 'linalool', 'citronellol', 'geraniol', 'citral', 'eugenol', 'coumarin',
      'lavandula angustifolia', 'melaleuca alternifolia', 'citrus aurantium bergamia',
      'citrus limon peel oil', 'citrus aurantium dulcis peel oil', 'rosmarinus officinalis leaf oil',
      'pelargonium graveolens', 'cananga odorata', 'pogostemon cablin', 'santalum album',
    ],
  },
];

export const EXFOLIATING_ACID_GROUPS = ['aha', 'bha', 'pha'];
export const GENTLE_LAYERING_GROUPS = ['ceramides', 'hyaluronic', 'panthenol', 'centella'];

/**
 * Pairing rules are general routine-organization notes only.
 * type: 'alternate' (commonly scheduled apart) | 'layer' (commonly layered) | 'info'
 */
export const PAIRING_RULES = [
  {
    id: 'retinoid-acids',
    type: 'alternate',
    title: 'Retinoids + AHA/BHA/PHA exfoliating acids',
    test: (g) => g.has('retinoid') && EXFOLIATING_ACID_GROUPS.some((x) => g.has(x)),
    note: 'General routine-organization note: retinoid steps and exfoliating acid steps (AHA/BHA/PHA) are commonly alternated between different nights rather than layered in the same routine.',
  },
  {
    id: 'retinoid-bpo',
    type: 'alternate',
    title: 'Retinoids + Benzoyl Peroxide',
    test: (g) => g.has('retinoid') && g.has('benzoyl_peroxide'),
    note: 'General routine-organization note: retinoid steps and benzoyl peroxide steps are commonly scheduled at different times (for example AM vs PM, or alternate nights) to avoid routine overlap.',
  },
  {
    id: 'bpo-vitamin-c',
    type: 'alternate',
    title: 'Benzoyl Peroxide + L-Ascorbic Acid (Vitamin C)',
    test: (g) => g.has('benzoyl_peroxide') && g.has('vitamin_c'),
    note: 'General routine-organization note: benzoyl peroxide and L-ascorbic acid steps are commonly placed in separate routines, such as one in the AM and the other in the PM.',
  },
  {
    id: 'multiple-acids',
    type: 'alternate',
    title: 'Multiple exfoliating acids together',
    test: (g, ctx) => {
      const acidGroups = EXFOLIATING_ACID_GROUPS.filter((x) => g.has(x));
      const distinctAcids = new Set();
      for (const id of acidGroups) for (const hit of ctx.matchesByGroup[id] || []) distinctAcids.add(hit.pattern);
      return acidGroups.length >= 2 || distinctAcids.size >= 2;
    },
    note: 'General routine-organization note: when several strong exfoliating acids appear together, they are commonly used on alternate days or kept to one exfoliating step per routine.',
  },
  {
    id: 'vitamin-c-acids',
    type: 'alternate',
    title: 'L-Ascorbic Acid (Vitamin C) + exfoliating acids',
    test: (g) => g.has('vitamin_c') && (g.has('aha') || g.has('bha')),
    note: 'General routine-organization note: low-pH L-ascorbic acid and AHA/BHA exfoliating steps are commonly separated between AM and PM or used on different days.',
  },
  {
    id: 'vitamin-c-am',
    type: 'info',
    title: 'Vitamin C placement',
    test: (g) => g.has('vitamin_c') && !g.has('benzoyl_peroxide') && !g.has('aha') && !g.has('bha'),
    note: 'General routine-organization note: vitamin C serums are commonly placed in the AM routine, followed by moisturizer and sunscreen.',
  },
  {
    id: 'retinoid-pm',
    type: 'info',
    title: 'Retinoid placement',
    test: (g) => g.has('retinoid'),
    note: 'General routine-organization note: retinoid products are commonly placed in the PM routine, with sunscreen included in the following AM routine.',
  },
  {
    id: 'bakuchiol-info',
    type: 'info',
    title: 'Retinol alternatives',
    test: (g) => g.has('bakuchiol'),
    note: 'General reference note: bakuchiol is listed. It is a separate ingredient from retinoids such as retinol, retinal, and retinyl esters.',
  },
  {
    id: 'gentle-layering',
    type: 'layer',
    title: 'Gentle layering companions',
    test: (g) => GENTLE_LAYERING_GROUPS.some((x) => g.has(x)),
    note: 'General routine-organization note: ceramides, hyaluronic acid / sodium hyaluronate, panthenol and centella asiatica are commonly layered alongside other steps, including on nights when retinoids or acids are scheduled.',
  },
  {
    id: 'niacinamide-neutral',
    type: 'layer',
    title: 'Niacinamide layering',
    test: (g) => g.has('niacinamide'),
    note: 'General routine-organization note: niacinamide is commonly layered with most other routine steps, in either the AM or PM routine.',
  },
  {
    id: 'fragrance-info',
    type: 'info',
    title: 'Fragrance listing',
    test: (g) => g.has('fragrance'),
    note: 'General reference note: fragrance, parfum or essential oils are listed. If you prefer fragrance-free routines, you can flag this product in your personal notes.',
  },
];

export const NO_PAIRING_NOTE =
  'No specific routine-pairing notes apply to the detected groups. Organize steps in your preferred order and follow each product label.';

export const GENERIC_SAMPLE_INCI = [
  'Aqua',
  'Glycerin',
  'Caprylic/Capric Triglyceride',
  'Niacinamide',
  'Squalane',
  'Retinol',
  'Sodium Hyaluronate',
  'Ceramide NP',
  'Panthenol',
  'Tocopherol',
  'Carbomer',
  'Xanthan Gum',
  'Phenoxyethanol',
].join(', ');
