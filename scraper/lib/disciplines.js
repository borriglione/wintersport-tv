const disciplineNames = [
  [/^giant slalom$/i, 'Riesenslalom'],
  [/^parallel giant slalom$/i, 'Parallel-Riesenslalom'],
  [/^parallel slalom$/i, 'Parallelslalom'],
  [/^slalom$/i, 'Slalom'],
  [/^super g$/i, 'Super-G'],
  [/^downhill$/i, 'Abfahrt'],
  [/^downhill training$/i, 'Abfahrtstraining'],
  [/^alpine combined$/i, 'Alpine Kombination'],
  [/^team combined$/i, 'Team-Kombination'],
  [/^parallel$/i, 'Parallel-Rennen'],
  [/^team parallel$/i, 'Team-Parallel'],
  [/^individual large hill$/i, 'Großschanze'],
  [/^individual normal hill$/i, 'Normalschanze'],
  [/^individual ski flying$/i, 'Skifliegen'],
  [/^team large hill$/i, 'Team Großschanze'],
  [/^team normal hill$/i, 'Team Normalschanze'],
  [/^team ski flying$/i, 'Team Skifliegen'],
  [/^super team large hill$/i, 'Super-Team Großschanze'],
  [/^super team normal hill$/i, 'Super-Team Normalschanze'],
  [/^super team ski flying$/i, 'Super-Team Skifliegen'],
  [/^qualification/i, 'Qualifikation'],
  [/^sprint$/i, 'Sprint'],
  [/^team sprint$/i, 'Teamsprint'],
  [/^relay$/i, 'Staffel'],
  [/^mixed relay$/i, 'Mixed-Staffel'],
  [/^skiathlon$/i, 'Skiathlon'],
  [/^mass start$/i, 'Massenstart'],
  [/^pursuit$/i, 'Verfolgung'],
  [/^individual$/i, 'Einzel'],
  [/^gundersen/i, 'Gundersen'],
  [/^mass start/i, 'Massenstart'],
  [/^snowboard cross$/i, 'Snowboardcross'],
  [/^team snowboard cross$/i, 'Team-Snowboardcross'],
  [/^snowboard cross team$/i, 'Team-Snowboardcross'],
  [/^ski cross team$/i, 'Team-Skicross'],
  [/^aerials team$/i, 'Team-Aerials'],
  [/^dual moguls team$/i, 'Team-Parallel-Buckelpiste'],
  [/^ski cross$/i, 'Skicross'],
  [/^team ski cross$/i, 'Team-Skicross'],
  [/^big air$/i, 'Big Air'],
  [/^slopestyle$/i, 'Slopestyle'],
  [/^halfpipe$/i, 'Halfpipe'],
  [/^moguls$/i, 'Buckelpiste'],
  [/^dual moguls$/i, 'Parallel-Buckelpiste'],
  [/^aerials$/i, 'Aerials'],
  [/^team aerials$/i, 'Team-Aerials'],
];

const wordReplacements = [
  [/\bmass start\b/gi, 'Massenstart'],
  [/\binterval start\b/gi, 'Einzelstart'],
  [/\bclassic\b/gi, 'klassisch'],
  [/\bfree\b/gi, 'Freistil'],
  [/\bpursuit\b/gi, 'Verfolgung'],
  [/\bteam sprint\b/gi, 'Teamsprint'],
  [/\brelay\b/gi, 'Staffel'],
  [/\bindividual gundersen\b/gi, 'Gundersen'],
  [/\bindividual compact\b/gi, 'Compact'],
  [/\bnormal hill\b/gi, 'Normalschanze'],
  [/\blarge hill\b/gi, 'Großschanze'],
  [/\bski flying\b/gi, 'Skifliegen'],
  [/\bindividual flying hill\b/gi, 'Skifliegen'],
  [/\bflying hill\b/gi, 'Skifliegen'],
  [/\bqualification\b/gi, 'Qualifikation'],
  [/\bfinal\b/gi, 'Finale'],
  [/\bdual moguls\b/gi, 'Parallel-Buckelpiste'],
  [/\bski cross\b/gi, 'Skicross'],
  [/\bparallel team\b/gi, 'Parallel-Team'],
  [/\bmixed team\b/gi, 'Mixed-Team'],
  [/\bindividual\b/gi, 'Einzel'],
  [/\bstage\b/gi, 'Etappe'],
  [/(\d+)\s*km\b/gi, '$1 km'],
];

function translateDiscipline(name) {
  if (!name) return '';
  const trimmed = name.trim();
  const qualification = trimmed.match(/^(.*?)\s*qualification$/i);
  if (qualification?.[1]) return `Qualifikation ${translateDiscipline(qualification[1])}`;
  const match = disciplineNames.find(([pattern]) => pattern.test(trimmed));
  if (match) return match[1];
  return wordReplacements.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), trimmed).replace(/\s+/g, ' ');
}

const genderNames = { women: 'Frauen', ladies: 'Frauen', men: 'Männer', mixed: 'Mixed', w: 'Frauen', m: 'Männer', f: 'Frauen', x: 'Mixed' };

const translateGender = gender => genderNames[String(gender ?? '').trim().toLowerCase()] ?? '';

export { translateDiscipline, translateGender };
