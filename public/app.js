const timeZone = 'Europe/Berlin';
const storagePrefix = 'wintersport-tv';
const views = ['today', 'tomorrow', 'weekend', 'week', 'season'];

const texts = {
  de: {
    locale: 'de-DE',
    pageTitle: 'Wintersport im TV – Weltcups, Sender und Livestreams',
    title: 'Wintersport im TV',
    lead: 'Weltcups und Weltmeisterschaften mit Startzeit, Sender und offiziellem Livestream.',
    subscribe: 'Kalender abonnieren',
    today: 'Heute',
    tomorrow: 'Morgen',
    weekend: 'Wochenende',
    week: '7 Tage',
    season: 'Saison',
    tvOnly: 'nur mit TV oder Stream',
    showSwiss: 'Schweizer Sender (SRF) anzeigen',
    all: 'alle',
    eurosport:
      '<strong>Eurosport:</strong> Fast alle Weltcups laufen zusätzlich bei Eurosport 1/2 und im Stream bei HBO Max bzw. discovery+. Eurosport stellt sein Programm nicht zum Abruf bereit, daher fehlen dort die Sendezeiten: <a href="https://www.eurosport.de/tv-programm.shtml" rel="noopener">Eurosport-Programm</a>.',
    timesNote: 'Zeiten in deutscher Zeit. „ca.“ heißt: Zeit laut Sendeablauf, Änderungen möglich. SRF ist in Deutschland meist nicht zu sehen: Die Streams sind auf die Schweiz beschränkt, der Satellitenempfang ist verschlüsselt. Alle Angaben ohne Gewähr.',
    sources: 'Datenquellen',
    iconsCredit: 'Piktogramme: Parutakupiu und Thadius856, gemeinfrei, über <a href="https://commons.wikimedia.org/wiki/Category:Olympic_sport_pictograms" rel="noopener">Wikimedia Commons</a>.',
    noTracking: 'Kein Tracking, keine Werbung, keine Cookies.',
    sourceCode: 'Quellcode auf GitHub',
    seasonUpdated: (season, time) => `Saison ${season} · aktualisiert ${time} Uhr`,
    todayHeading: label => `Heute, ${label}`,
    tomorrowHeading: label => `Morgen, ${label}`,
    liveNow: 'Jetzt live',
    timeOpen: 'Zeit offen',
    multiDay: 'mehrtägig',
    fromTv: 'laut TV',
    results: 'Ergebnisse',
    cancelled: 'abgesagt',
    noTv: 'Noch kein ARD/ZDF-Termin bekannt · evtl. Eurosport',
    stream: 'Stream',
    approx: 'ca. ',
    streamExact: 'direkter Link zum Livestream',
    streamOverview: 'Link zur Livestream-Übersicht des Senders',
    swissOnly: 'Stream nur in der Schweiz',
    emptyToday: 'Heute steht nichts an. Schau in „7 Tage“ oder „Saison“.',
    emptyRange: 'Keine Wettkämpfe in diesem Zeitraum.',
    loadError: message => `Das Programm konnte nicht geladen werden (${message}).`,
    sourceOk: count => `${count} Einträge`,
    sourceFailed: time => `gerade nicht erreichbar, Stand ${time}`,
    unknown: 'unbekannt',
    gender: { Frauen: 'Frauen', Männer: 'Männer', Mixed: 'Mixed' },
    series: { WM: 'WM', EM: 'EM' },
    tags: {},
    switchTo: 'English',
  },
  en: {
    locale: 'en-GB',
    pageTitle: 'Winter sports on TV – World Cups, channels and live streams',
    title: 'Winter sports on TV',
    lead: 'World Cups and World Championships with start time, TV channel and official live stream.',
    subscribe: 'Subscribe to calendar',
    today: 'Today',
    tomorrow: 'Tomorrow',
    weekend: 'Weekend',
    week: '7 days',
    season: 'Season',
    tvOnly: 'only with TV or stream',
    showSwiss: 'show Swiss channels (SRF)',
    all: 'all',
    eurosport:
      '<strong>Eurosport:</strong> Almost every World Cup is also on Eurosport 1/2 and streamed on HBO Max or discovery+. Eurosport does not publish its schedule for automated use, so its air times are missing: <a href="https://www.eurosport.de/tv-programm.shtml" rel="noopener">Eurosport schedule</a>.',
    timesNote: 'Times are German time (CET). “approx.” means the time comes from the broadcast running order and may change. ARD and ZDF streams can be restricted outside Germany; SRF streams are limited to Switzerland. No guarantee for any information.',
    sources: 'Data sources',
    iconsCredit: 'Pictograms: Parutakupiu and Thadius856, public domain, via <a href="https://commons.wikimedia.org/wiki/Category:Olympic_sport_pictograms" rel="noopener">Wikimedia Commons</a>.',
    noTracking: 'No tracking, no ads, no cookies.',
    sourceCode: 'Source code on GitHub',
    seasonUpdated: (season, time) => `Season ${season} · updated ${time}`,
    todayHeading: label => `Today, ${label}`,
    tomorrowHeading: label => `Tomorrow, ${label}`,
    liveNow: 'Live now',
    timeOpen: 'time TBA',
    multiDay: 'several days',
    fromTv: 'per TV',
    results: 'Results',
    cancelled: 'cancelled',
    noTv: 'No ARD/ZDF slot known yet · maybe Eurosport',
    stream: 'stream',
    approx: 'approx. ',
    streamExact: 'direct link to the live stream',
    streamOverview: 'link to the channel’s live stream overview',
    swissOnly: 'stream only in Switzerland',
    emptyToday: 'Nothing on today. Try “7 days” or “Season”.',
    emptyRange: 'No competitions in this period.',
    loadError: message => `The schedule could not be loaded (${message}).`,
    sourceOk: count => `${count} entries`,
    sourceFailed: time => `currently unreachable, data from ${time}`,
    unknown: 'unknown',
    gender: { Frauen: 'Women', Männer: 'Men', Mixed: 'Mixed' },
    series: { WM: 'World Championships', EM: 'European Championships', 'Vier Kontinente': 'Four Continents' },
    tags: { Vierschanzentournee: 'Four Hills Tournament' },
    switchTo: 'Deutsch',
  },
};

const readSetting = (key, fallback) => localStorage.getItem(`${storagePrefix}:${key}`) ?? fallback;
const writeSetting = (key, value) => localStorage.setItem(`${storagePrefix}:${key}`, value);

const browserLanguage = () => ((navigator.languages?.[0] ?? navigator.language ?? 'de').toLowerCase().startsWith('de') ? 'de' : 'en');

const state = {
  data: null,
  view: 'today',
  language: readSetting('language', browserLanguage()),
  sports: new Set(JSON.parse(readSetting('sports', '[]'))),
  tvOnly: readSetting('tvOnly', '0') === '1',
  showSwiss: readSetting('showSwiss', '0') === '1',
};

const t = () => texts[state.language] ?? texts.de;

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = date => dayKeyFormat.format(new Date(date));
const formatTime = iso => new Intl.DateTimeFormat(t().locale, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const formatDayHeading = key => new Intl.DateTimeFormat(t().locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${key}T12:00:00Z`));
const formatUpdated = iso => new Intl.DateTimeFormat(t().locale, { timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

function addDays(key, days) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const weekdayOf = key => new Date(`${key}T12:00:00Z`).getUTCDay();

function rangeFor(view, today) {
  if (view === 'today') return [today, today];
  if (view === 'tomorrow') return [addDays(today, 1), addDays(today, 1)];
  if (view === 'week') return [today, addDays(today, 6)];
  if (view === 'weekend') {
    const weekday = weekdayOf(today);
    if (weekday === 0) return [today, today];
    if (weekday === 6) return [today, addDays(today, 1)];
    const saturday = addDays(today, 6 - weekday);
    return [saturday, addDays(saturday, 1)];
  }
  return [today, '9999-12-31'];
}

function daysOf(competition) {
  if (!competition.allDay) return [dayKey(competition.start)];
  const first = competition.start.slice(0, 10);
  const last = competition.endDate ?? first;
  const days = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

function headingFor(key, today) {
  const label = formatDayHeading(key);
  if (key === today) return t().todayHeading(label);
  if (key === addDays(today, 1)) return t().tomorrowHeading(label);
  return label;
}

const sportOf = id => state.data.sports.find(sport => sport.id === id);
const sportLabel = id => (state.language === 'en' ? sportOf(id)?.labelEn : sportOf(id)?.label) ?? id;

const element = (tag, attributes = {}, text) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) if (value !== undefined && value !== null && value !== false && value !== '') node.setAttribute(key, value === true ? '' : value);
  if (text !== undefined) node.textContent = text;
  return node;
};

const sportIcon = id => {
  const icon = element('span', { class: 'icon', 'aria-hidden': 'true' });
  icon.style.setProperty('--icon', `url("icons/${id}.svg")`);
  return icon;
};

const visibleBroadcasts = competition => (competition.broadcasts ?? []).filter(broadcast => state.showSwiss || broadcast.provider !== 'SRF');

const broadcastEnd = broadcast => (broadcast.end ? new Date(broadcast.end) : new Date(new Date(broadcast.start).getTime() + 2 * 3600000));

const isOnAir = (broadcast, now) => new Date(broadcast.start) <= now && now < broadcastEnd(broadcast);

const formatShortDay = iso => new Intl.DateTimeFormat(t().locale, { timeZone, weekday: 'short', day: 'numeric', month: 'numeric' }).format(new Date(iso));

const isMultiDay = competition => Boolean(competition.allDay && competition.endDate && competition.endDate !== competition.start.slice(0, 10));

function broadcastChip(broadcast, now, withDay) {
  const item = element('li');
  const live = isOnAir(broadcast, now);
  const label = broadcast.streamOnly ? `${broadcast.channel} (${t().stream})` : broadcast.channel;
  const timeText = `${withDay ? `${formatShortDay(broadcast.start)} ` : ''}${broadcast.approx ? t().approx : ''}${formatTime(broadcast.start)}`;
  const titleParts = [broadcast.program, broadcast.geoBlocked ? t().swissOnly : null, broadcast.streamExact ? t().streamExact : t().streamOverview].filter(Boolean);
  const target = broadcast.streamUrl
    ? element('a', { href: broadcast.streamUrl, rel: 'noopener', target: '_blank', class: ['stream', live ? 'on-air' : ''].join(' ').trim(), title: titleParts.join(' · ') })
    : element('span', { class: 'chip', title: broadcast.program ?? '' });
  target.append(element('span', { class: 'chip-time' }, timeText), document.createTextNode(` ${label}${broadcast.geoBlocked ? ' (CH)' : ''}`));
  item.append(target);
  return item;
}

function disciplineText(competition) {
  const discipline = state.language === 'en' ? (competition.disciplineEn ?? competition.discipline) : competition.discipline;
  const gender = competition.gender ? (t().gender[competition.gender] ?? competition.gender) : '';
  return [discipline, gender].filter(Boolean).join(' ');
}

function rowFor(competition, broadcasts, now) {
  const row = document.getElementById('row-template').content.firstElementChild.cloneNode(true);
  if (competition.cancelled) row.classList.add('cancelled');
  if (competition.minor) row.classList.add('minor');
  const time = row.querySelector('.time');
  if (competition.allDay) {
    time.textContent = '–';
    time.append(element('small', {}, isMultiDay(competition) ? t().multiDay : t().timeOpen));
  } else {
    time.textContent = formatTime(competition.start);
    if (competition.timeFromTv) time.append(element('small', {}, t().fromTv));
  }
  const sport = row.querySelector('.sport');
  sport.append(sportIcon(competition.sport), document.createTextNode(sportLabel(competition.sport)));
  const what = row.querySelector('.what');
  what.textContent = disciplineText(competition) || sportLabel(competition.sport);
  if (competition.series && competition.series !== 'Weltcup') what.append(element('span', { class: 'badge' }, t().series[competition.series] ?? competition.series));
  for (const tag of competition.tags ?? []) what.append(element('span', { class: 'badge' }, t().tags[tag] ?? tag));
  if (competition.cancelled) what.append(element('span', { class: 'badge' }, t().cancelled));
  const where = row.querySelector('.where');
  where.textContent = [competition.venue, competition.country].filter(Boolean).join(', ');
  if (competition.note && state.language === 'de') where.textContent += ` · ${competition.note}`;
  if (competition.url) {
    where.append(document.createTextNode(' · '), element('a', { href: competition.url, rel: 'noopener', target: '_blank' }, t().results));
  }
  const list = row.querySelector('.broadcasts');
  for (const broadcast of broadcasts) list.append(broadcastChip(broadcast, now, isMultiDay(competition)));
  if (!broadcasts.length && !competition.cancelled) list.replaceWith(element('div', { class: 'no-tv' }, t().noTv));
  return row;
}

function isVisible(competition) {
  if (state.sports.size && !state.sports.has(competition.sport)) return false;
  const broadcasts = visibleBroadcasts(competition);
  if (state.tvOnly && !broadcasts.length) return false;
  if (competition.source === 'tv' && !broadcasts.length) return false;
  return true;
}

function renderLiveNow(now) {
  const container = document.getElementById('live-now');
  container.replaceChildren();
  const live = state.data.competitions.filter(competition => isVisible(competition) && visibleBroadcasts(competition).some(broadcast => isOnAir(broadcast, now)));
  if (!live.length) return;
  container.append(element('h2', {}, t().liveNow));
  for (const competition of live) container.append(rowFor(competition, visibleBroadcasts(competition).filter(broadcast => isOnAir(broadcast, now)), now));
}

function renderProgram() {
  const now = new Date();
  const today = dayKey(now);
  const [from, to] = rangeFor(state.view, today);
  const groups = new Map();
  for (const competition of state.data.competitions) {
    if (!isVisible(competition)) continue;
    const day = daysOf(competition).find(entry => entry >= from && entry <= to);
    if (!day) continue;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(competition);
  }
  const container = document.getElementById('program');
  container.replaceChildren();
  renderLiveNow(now);
  if (!groups.size) {
    container.append(element('p', { class: 'empty' }, state.view === 'today' ? t().emptyToday : t().emptyRange));
    return;
  }
  for (const day of [...groups.keys()].sort()) {
    container.append(element('h2', { class: 'day' }, headingFor(day, today)));
    const entries = groups.get(day).sort((a, b) => Number(Boolean(a.allDay)) - Number(Boolean(b.allDay)) || a.start.localeCompare(b.start));
    for (const competition of entries) container.append(rowFor(competition, visibleBroadcasts(competition), now));
  }
}

function renderSportButtons() {
  const container = document.getElementById('sports');
  container.replaceChildren();
  const present = new Set(state.data.competitions.map(competition => competition.sport));
  const saveAndRender = () => {
    writeSetting('sports', JSON.stringify([...state.sports]));
    renderSportButtons();
    renderProgram();
  };
  for (const sport of state.data.sports.filter(entry => present.has(entry.id))) {
    const button = element('button', { type: 'button', 'aria-pressed': String(state.sports.has(sport.id)) });
    button.append(sportIcon(sport.id), document.createTextNode(sportLabel(sport.id)));
    button.addEventListener('click', () => {
      if (state.sports.has(sport.id)) state.sports.delete(sport.id);
      else state.sports.add(sport.id);
      saveAndRender();
    });
    container.append(button);
  }
  if (!state.sports.size) return;
  const reset = element('button', { type: 'button', class: 'reset' }, t().all);
  reset.addEventListener('click', () => {
    state.sports.clear();
    saveAndRender();
  });
  container.append(reset);
}

function renderStaticTexts() {
  document.documentElement.lang = state.language;
  document.title = t().pageTitle;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t()[node.dataset.i18n];
  for (const node of document.querySelectorAll('[data-i18n-html]')) node.innerHTML = t()[node.dataset.i18nHtml];
  const switcher = document.getElementById('language');
  switcher.textContent = t().switchTo;
  switcher.lang = state.language === 'de' ? 'en' : 'de';
  document.getElementById('controls').setAttribute('aria-label', state.language === 'de' ? 'Filter' : 'Filters');
}

function renderMeta() {
  document.getElementById('updated').textContent = t().seasonUpdated(state.data.season, formatUpdated(state.data.generatedAt));
  const calendarUrl = new URL('wintersport.ics', location.href);
  if (calendarUrl.protocol === 'https:') document.getElementById('calendar-link').href = `webcal://${calendarUrl.host}${calendarUrl.pathname}`;
  const list = document.getElementById('sources');
  list.replaceChildren();
  for (const source of Object.values(state.data.sources)) {
    const status = source.ok ? t().sourceOk(source.count) : t().sourceFailed(source.fetchedAt ? formatUpdated(source.fetchedAt) : t().unknown);
    list.append(element('li', { class: source.ok ? '' : 'source-failed' }, `${source.label}: ${status}`));
  }
}

function renderViewButtons() {
  for (const button of document.querySelectorAll('[data-view]')) button.setAttribute('aria-selected', String(button.dataset.view === state.view));
}

function renderAll() {
  renderStaticTexts();
  renderMeta();
  renderSportButtons();
  renderViewButtons();
  renderProgram();
}

function setView(view) {
  state.view = view;
  history.replaceState(null, '', `#${view}`);
  renderViewButtons();
  renderProgram();
}

function bindToggle(id, key) {
  const input = document.getElementById(id);
  input.checked = state[key];
  input.addEventListener('change', () => {
    state[key] = input.checked;
    writeSetting(key, input.checked ? '1' : '0');
    renderProgram();
  });
}

function initialView() {
  const requested = location.hash.slice(1);
  if (views.includes(requested)) return requested;
  const today = dayKey(new Date());
  const hasToday = state.data.competitions.some(competition => daysOf(competition).includes(today) && visibleBroadcasts(competition).length);
  return hasToday ? 'today' : 'week';
}

async function init() {
  renderStaticTexts();
  const response = await fetch(`data/program.json?v=${Math.floor(Date.now() / 600000)}`);
  state.data = await response.json();
  state.view = initialView();
  for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => setView(button.dataset.view));
  bindToggle('tv-only', 'tvOnly');
  bindToggle('show-swiss', 'showSwiss');
  document.getElementById('language').addEventListener('click', () => {
    state.language = state.language === 'de' ? 'en' : 'de';
    writeSetting('language', state.language);
    renderAll();
  });
  renderAll();
  setInterval(renderProgram, 60000);
}

init().catch(error => {
  document.getElementById('program').append(element('p', { class: 'empty' }, t().loadError(error.message)));
});
