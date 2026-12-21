const timeZone = 'Europe/Berlin';
const storageKey = 'wintersport-tv:sports';

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('de-DE', { timeZone, hour: '2-digit', minute: '2-digit' });
const dayHeadingFormat = new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const updatedFormat = new Intl.DateTimeFormat('de-DE', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const dayKey = date => dayKeyFormat.format(new Date(date));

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
  const label = dayHeadingFormat.format(new Date(`${key}T12:00:00Z`));
  if (key === today) return `Heute, ${label}`;
  if (key === addDays(today, 1)) return `Morgen, ${label}`;
  return label;
}

const state = {
  data: null,
  view: 'today',
  sports: new Set(JSON.parse(localStorage.getItem(storageKey) ?? '[]')),
  tvOnly: localStorage.getItem(`${storageKey}:tvOnly`) === '1',
};

const sportLabel = id => state.data.sports.find(sport => sport.id === id)?.label ?? id;

const element = (tag, attributes = {}, text) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) if (value !== undefined && value !== null && value !== false) node.setAttribute(key, value === true ? '' : value);
  if (text !== undefined) node.textContent = text;
  return node;
};

const broadcastEnd = broadcast => (broadcast.end ? new Date(broadcast.end) : new Date(new Date(broadcast.start).getTime() + 2 * 3600000));

const isOnAir = (broadcast, now) => new Date(broadcast.start) <= now && now < broadcastEnd(broadcast);

function broadcastChip(broadcast, now) {
  const item = element('li');
  const live = isOnAir(broadcast, now);
  const label = broadcast.streamOnly ? `${broadcast.channel} (Stream)` : broadcast.channel;
  const timeText = `${broadcast.approx ? 'ca. ' : ''}${timeFormat.format(new Date(broadcast.start))}`;
  const titleParts = [broadcast.program, broadcast.geoBlocked ? 'Stream meist nur in der Schweiz' : null, broadcast.streamExact ? 'direkter Link zum Livestream' : 'Link zur Livestream-Übersicht des Senders'].filter(Boolean);
  const target = broadcast.streamUrl
    ? element('a', { href: broadcast.streamUrl, rel: 'noopener', target: '_blank', class: [broadcast.streamUrl ? 'stream' : '', live ? 'on-air' : ''].join(' ').trim(), title: titleParts.join(' · ') })
    : element('span', { class: 'chip', title: broadcast.program ?? '' });
  target.append(element('span', { class: 'chip-time' }, timeText), document.createTextNode(` ${label}${broadcast.geoBlocked ? ' 🇨🇭' : ''}`));
  item.append(target);
  return item;
}

function describe(competition) {
  const parts = [competition.discipline, competition.gender].filter(Boolean);
  return parts.join(' ');
}

function rowFor(competition, now) {
  const row = document.getElementById('row-template').content.firstElementChild.cloneNode(true);
  if (competition.cancelled) row.classList.add('cancelled');
  if (competition.minor) row.classList.add('minor');
  const time = row.querySelector('.time');
  if (competition.allDay) {
    time.textContent = '–';
    time.append(element('small', {}, competition.endDate && competition.endDate !== competition.start.slice(0, 10) ? 'mehrtägig' : 'Zeit offen'));
  } else {
    time.textContent = timeFormat.format(new Date(competition.start));
    if (competition.timeFromTv) time.append(element('small', {}, 'laut TV'));
  }
  row.querySelector('.sport').textContent = sportLabel(competition.sport);
  const what = row.querySelector('.what');
  what.textContent = describe(competition) || sportLabel(competition.sport);
  if (competition.series && competition.series !== 'Weltcup') what.append(element('span', { class: 'badge' }, competition.series));
  for (const tag of competition.tags ?? []) what.append(element('span', { class: 'badge' }, tag));
  if (competition.cancelled) what.append(element('span', { class: 'badge' }, 'abgesagt'));
  const where = row.querySelector('.where');
  where.textContent = [competition.venue, competition.country].filter(Boolean).join(', ');
  if (competition.note) where.textContent += ` · ${competition.note}`;
  if (competition.url) {
    where.append(document.createTextNode(' · '));
    where.append(element('a', { href: competition.url, rel: 'noopener', target: '_blank' }, 'Ergebnisse'));
  }
  const list = row.querySelector('.broadcasts');
  const broadcasts = competition.broadcasts ?? [];
  for (const broadcast of broadcasts) list.append(broadcastChip(broadcast, now));
  if (!broadcasts.length && !competition.cancelled) list.replaceWith(element('div', { class: 'no-tv' }, 'Noch kein ARD/ZDF-Termin bekannt · evtl. Eurosport'));
  return row;
}

function matchesFilters(competition) {
  if (state.sports.size && !state.sports.has(competition.sport)) return false;
  if (state.tvOnly && !competition.broadcasts?.length) return false;
  return true;
}

function renderLiveNow(now) {
  const container = document.getElementById('live-now');
  container.replaceChildren();
  const live = state.data.competitions.filter(competition => matchesFilters(competition) && (competition.broadcasts ?? []).some(broadcast => isOnAir(broadcast, now)));
  if (!live.length) return;
  container.append(element('h2', {}, 'Jetzt live'));
  for (const competition of live) container.append(rowFor({ ...competition, broadcasts: competition.broadcasts.filter(broadcast => isOnAir(broadcast, now)) }, now));
}

function renderProgram() {
  const now = new Date();
  const today = dayKey(now);
  const [from, to] = rangeFor(state.view, today);
  const groups = new Map();
  for (const competition of state.data.competitions) {
    if (!matchesFilters(competition)) continue;
    const days = daysOf(competition).filter(day => day >= from && day <= to);
    if (!days.length) continue;
    const day = competition.allDay ? days[0] : days[0];
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(competition);
  }
  const container = document.getElementById('program');
  container.replaceChildren();
  renderLiveNow(now);
  if (!groups.size) {
    container.append(element('p', { class: 'empty' }, state.view === 'today' ? 'Heute steht nichts an. Schau in „7 Tage“ oder „Saison“.' : 'Keine Wettkämpfe in diesem Zeitraum.'));
    return;
  }
  for (const day of [...groups.keys()].sort()) {
    container.append(element('h2', { class: 'day' }, headingFor(day, today)));
    const entries = groups.get(day).sort((a, b) => Number(Boolean(a.allDay)) - Number(Boolean(b.allDay)) || a.start.localeCompare(b.start));
    for (const competition of entries) container.append(rowFor(competition, now));
  }
}

function renderSportButtons() {
  const container = document.getElementById('sports');
  container.replaceChildren();
  const present = new Set(state.data.competitions.map(competition => competition.sport));
  for (const sport of state.data.sports.filter(entry => present.has(entry.id))) {
    const button = element('button', { type: 'button', 'aria-pressed': String(state.sports.has(sport.id)) }, sport.label);
    button.addEventListener('click', () => {
      if (state.sports.has(sport.id)) state.sports.delete(sport.id);
      else state.sports.add(sport.id);
      localStorage.setItem(storageKey, JSON.stringify([...state.sports]));
      renderSportButtons();
      renderProgram();
    });
    container.append(button);
  }
  if (state.sports.size) {
    const reset = element('button', { type: 'button' }, 'alle');
    reset.addEventListener('click', () => {
      state.sports.clear();
      localStorage.setItem(storageKey, '[]');
      renderSportButtons();
      renderProgram();
    });
    container.append(reset);
  }
}

function renderViewButtons() {
  for (const button of document.querySelectorAll('[data-view]')) button.setAttribute('aria-selected', String(button.dataset.view === state.view));
}

function renderMeta() {
  document.getElementById('updated').textContent = `Saison ${state.data.season} · aktualisiert ${updatedFormat.format(new Date(state.data.generatedAt))} Uhr`;
  const calendarUrl = new URL('wintersport.ics', location.href);
  if (calendarUrl.protocol === 'https:') document.getElementById('calendar-link').href = `webcal://${calendarUrl.host}${calendarUrl.pathname}`;
  const list = document.getElementById('sources');
  list.replaceChildren();
  for (const source of Object.values(state.data.sources)) {
    const status = source.ok ? `${source.count} Einträge` : `gerade nicht erreichbar, Stand ${source.fetchedAt ? updatedFormat.format(new Date(source.fetchedAt)) : 'unbekannt'}`;
    list.append(element('li', { class: source.ok ? '' : 'source-failed' }, `${source.label}: ${status}`));
  }
}

function setView(view) {
  state.view = view;
  history.replaceState(null, '', `#${view}`);
  renderViewButtons();
  renderProgram();
}

async function init() {
  const response = await fetch(`data/program.json?v=${Math.floor(Date.now() / 600000)}`);
  state.data = await response.json();
  const requested = location.hash.slice(1);
  const views = ['today', 'tomorrow', 'weekend', 'week', 'season'];
  if (views.includes(requested)) state.view = requested;
  else {
    const today = dayKey(new Date());
    const hasToday = state.data.competitions.some(competition => daysOf(competition).includes(today) && competition.broadcasts?.length);
    state.view = hasToday ? 'today' : 'week';
  }
  for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => setView(button.dataset.view));
  const tvOnly = document.getElementById('tv-only');
  tvOnly.checked = state.tvOnly;
  tvOnly.addEventListener('change', () => {
    state.tvOnly = tvOnly.checked;
    localStorage.setItem(`${storageKey}:tvOnly`, tvOnly.checked ? '1' : '0');
    renderProgram();
  });
  renderMeta();
  renderSportButtons();
  renderViewButtons();
  renderProgram();
  setInterval(renderProgram, 60000);
}

init().catch(error => {
  document.getElementById('program').append(element('p', { class: 'empty' }, `Das Programm konnte nicht geladen werden (${error.message}).`));
});
