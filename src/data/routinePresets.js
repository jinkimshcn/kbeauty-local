export const STEP_CATEGORIES = [
  'Cleanser',
  'Toner',
  'Essence',
  'Serum/Ampoule',
  'Moisturizer',
  'Sunscreen/SPF',
  'Eye Care',
  'Mask/Treatment',
];

export const FREQUENCIES = [
  'Daily',
  'Every other day',
  '2–3× per week',
  'Weekly',
  'As needed',
];

// Generic sample routine. No real brand or product names.
export const GENERIC_SAMPLE_ROUTINE = {
  am: [
    { category: 'Cleanser', name: 'Gentle Gel Cleanser', frequency: 'Daily', notes: '' },
    { category: 'Toner', name: 'Hydrating Essence Toner', frequency: 'Daily', notes: '' },
    { category: 'Serum/Ampoule', name: 'Vitamin C Brightening Serum', frequency: 'Daily', notes: 'Apply before moisturizer' },
    { category: 'Moisturizer', name: 'Lightweight Gel Moisturizer', frequency: 'Daily', notes: '' },
    { category: 'Sunscreen/SPF', name: 'Daily Sunscreen SPF 50+', frequency: 'Daily', notes: 'Last AM step' },
  ],
  pm: [
    { category: 'Cleanser', name: 'Gentle Gel Cleanser', frequency: 'Daily', notes: '' },
    { category: 'Toner', name: 'Hydrating Essence Toner', frequency: 'Daily', notes: '' },
    { category: 'Serum/Ampoule', name: 'Retinol 0.3% Night Serum', frequency: '2–3× per week', notes: 'Alternate nights with exfoliating toner' },
    { category: 'Toner', name: 'Gentle AHA Exfoliating Toner', frequency: '2–3× per week', notes: 'Alternate nights with retinol serum' },
    { category: 'Eye Care', name: 'Simple Eye Cream', frequency: 'Daily', notes: '' },
    { category: 'Moisturizer', name: 'Ceramide Barrier Cream', frequency: 'Daily', notes: '' },
  ],
};

// Generic PAO sample. Open dates are computed from today at load time.
export const GENERIC_SAMPLE_PAO = [
  { name: 'Gentle Gel Cleanser', pao: '12M', openedMonthsAgo: 2, notes: '' },
  { name: 'Hydrating Essence Toner', pao: '3M', expiresInDays: 10, notes: '' },
  { name: 'Retinol 0.3% Night Serum', pao: '12M', openedMonthsAgo: 14, notes: '' },
];
