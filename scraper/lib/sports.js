const sports = [
  { id: 'biathlon', label: 'Biathlon' },
  { id: 'ski-alpin', label: 'Ski alpin' },
  { id: 'skispringen', label: 'Skispringen' },
  { id: 'nordische-kombination', label: 'Nordische Kombination' },
  { id: 'langlauf', label: 'Langlauf' },
  { id: 'snowboard', label: 'Snowboard' },
  { id: 'ski-freestyle', label: 'Ski Freestyle' },
  { id: 'rodeln', label: 'Rodeln' },
  { id: 'bob', label: 'Bob' },
  { id: 'skeleton', label: 'Skeleton' },
  { id: 'eisschnelllauf', label: 'Eisschnelllauf' },
  { id: 'shorttrack', label: 'Shorttrack' },
  { id: 'eiskunstlauf', label: 'Eiskunstlauf' },
];

const sportKeywords = [
  ['nordische-kombination', /nordische kombination|kombinierer|gundersen/i],
  ['biathlon', /biathlon/i],
  ['skispringen', /skispring|vierschanzentournee|skiflug|schanze|raw air|planica|\bspringen\b|ski jumping/i],
  ['langlauf', /langlauf|tour de ski|skiathlon|ski nordisch.*(sprint|lauf)/i],
  ['skeleton', /skeleton/i],
  ['bob', /\bbob\b|bob-weltcup|zweierbob|viererbob|monobob|bobsport|bobsleigh/i],
  ['rodeln', /rodel|einsitzer|doppelsitzer|\bluge\b/i],
  ['eisschnelllauf', /eisschnelllauf|eisschnellauf|speed skating/i],
  ['shorttrack', /short ?track/i],
  ['eiskunstlauf', /eiskunstlauf|eistanz|kurzprogramm|kür\b|paarlauf|figure skating/i],
  ['snowboard', /snowboard/i],
  ['ski-freestyle', /freestyle|skicross|ski cross|buckelpiste|moguls|aerials|halfpipe ski|freeski/i],
  ['ski-alpin', /ski alpin|alpine?r? ski|ski-weltcup|skiweltcup|abfahrt|slalom|super-g|super g|riesenslalom|alpine kombination|parallel-?rennen/i],
];

function detectSport(text) {
  if (!text) return null;
  const match = sportKeywords.find(([, pattern]) => pattern.test(text));
  return match ? match[0] : null;
}

const sportLabel = id => sports.find(sport => sport.id === id)?.label ?? id;

export { sports, detectSport, sportLabel };
