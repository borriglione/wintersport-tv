const sports = [
  { id: 'biathlon', label: 'Biathlon', labelEn: 'Biathlon' },
  { id: 'ski-alpin', label: 'Ski alpin', labelEn: 'Alpine skiing' },
  { id: 'skispringen', label: 'Skispringen', labelEn: 'Ski jumping' },
  { id: 'nordische-kombination', label: 'Nordische Kombination', labelEn: 'Nordic combined' },
  { id: 'langlauf', label: 'Langlauf', labelEn: 'Cross-country' },
  { id: 'snowboard', label: 'Snowboard', labelEn: 'Snowboard' },
  { id: 'ski-freestyle', label: 'Ski Freestyle', labelEn: 'Freestyle skiing' },
  { id: 'rodeln', label: 'Rodeln', labelEn: 'Luge' },
  { id: 'bob', label: 'Bob', labelEn: 'Bobsleigh' },
  { id: 'skeleton', label: 'Skeleton', labelEn: 'Skeleton' },
  { id: 'eisschnelllauf', label: 'Eisschnelllauf', labelEn: 'Speed skating' },
  { id: 'shorttrack', label: 'Shorttrack', labelEn: 'Short track' },
  { id: 'eiskunstlauf', label: 'Eiskunstlauf', labelEn: 'Figure skating' },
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

const sharedFreestyleDisciplines = /big ?air|slopestyle|halfpipe/i;

function detectSport(text) {
  if (!text) return null;
  const match = sportKeywords.find(([, pattern]) => pattern.test(text));
  return match ? match[0] : null;
}

function detectSports(text) {
  const sport = detectSport(text);
  if (sport) return [sport];
  if (sharedFreestyleDisciplines.test(text ?? '')) return ['snowboard', 'ski-freestyle'];
  return [];
}

const sportLabel = id => sports.find(sport => sport.id === id)?.label ?? id;

export { sports, detectSport, detectSports, sportLabel };
