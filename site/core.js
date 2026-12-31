// ---------------------------------------------------------------- data + helpers
const D = JSON.parse(window.__DATA);
const S = D.seasons, X = D.stats, M = D.managers, PL = D.players;
const $ = sel => document.querySelector(sel);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = v => v == null || v === '' || isNaN(v) ? null : +v;
const f0 = v => num(v) == null ? '–' : Math.round(v).toLocaleString();
const f1 = v => num(v) == null ? '–' : (+v).toFixed(1);
const f2 = v => num(v) == null ? '–' : (+v).toFixed(2);
const sgn = (v, d = 1) => num(v) == null ? '–' : (v > 0 ? '+' : '') + (+v).toFixed(d);
const p3 = v => num(v) == null ? '–' : (+v).toFixed(3).replace(/^0/, '');      // .625
const pc = v => num(v) == null ? '–' : (+v).toFixed(1) + '%';
const plural = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const rec = (w, l, t) => `${w}–${l}${t ? '–' + t : ''}`;
const SY = y => S.find(s => s.year == y);
const XS = y => X.seasons[String(y)];
const team = (s, tid) => s.teams.find(t => t.id == tid) || {name: '?', owner: 'm0'};
const mname = m => M[m] || '?';
const mgrOf = (s, tid) => team(s, tid).owner;
const latest = S[S.length - 1];
const done = S.filter(s => s.champ);
const pn = i => PL[i] ? PL[i][0] : '?', ppos = i => PL[i] ? PL[i][1] : '', pnfl = i => PL[i] ? PL[i][2] : '';
const SLOTN = {0: 'QB', 2: 'RB', 4: 'WR', 6: 'TE', 23: 'FLEX', 16: 'D/ST', 17: 'K', 20: 'BN', 21: 'IR'};
const isBench = sl => sl === 20 || sl === 21;
// dropdowns and in-page pickers go through here: staying on the same page keeps your place
const go = h => { render.nav = render.keep = true; location.hash = h; };
const mids = Object.keys(X.managers).sort((a, b) => mname(a).localeCompare(mname(b)));
const COLORS = ['#39ff5a', '#4fc3f7', '#ff8a65', '#ffd54f', '#ba68c8', '#4db6ac', '#f06292', '#e8efe9', '#90a4ae', '#c9a27e', '#7986cb', '#e57373'];
const mcolor = m => COLORS[mids.indexOf(m) % COLORS.length];
// a week's games -> the tier that names it: the playoff round if any game is in the winners' bracket (not whichever ESPN lists first)
const tierOf = list => ((list || []).find(g => g.tier === 'WINNERS_BRACKET') || (list || [])[0] || {}).tier;
// g (optional): the game itself {h, a}, needed to tell the third-place game from other placement games
const periodLabel = (s, p, tier, g) => {
  if (!tier || tier === 'NONE') return 'Week ' + p;
  if (tier === 'WINNERS_BRACKET') { const back = s.finalPeriod - p; return ['Championship', 'Semifinal', 'Quarterfinal'][back] || 'Playoffs'; }
  if (tier === 'WINNERS_CONSOLATION_LADDER') {
    if (p !== s.finalPeriod) return 'Placement game';   // not yet for a place: ESPN names the places in the final week (third, fifth)
    if (!g) return 'Third-place game';
    // third place is played by the two semifinal losers; any other game that week is for a lower place
    const semi = s.games.concat(s.upcoming || []).filter(z => z.tier === 'WINNERS_BRACKET' && z.p === s.finalPeriod - 1).flatMap(z => [z.h, z.a]);
    if (!semi.length || (semi.includes(g.h) && semi.includes(g.a))) return 'Third-place game';
    const rk = Math.min(team(s, g.h).rank || 99, team(s, g.a).rank || 99);
    if (s.champ && rk < 99) return `${ord(rk)}-place game`;
    // before the final standings exist: with exactly two playoff teams outside the semifinals (six-team
    // playoffs: the quarterfinal losers), their final-week game is for the next place down (5th)
    return s.playoffTeams - semi.length === 2 && !semi.includes(g.h) && !semi.includes(g.a) ? `${ord(semi.length + 1)}-place game` : 'Placement game';
  }
  return 'Toilet Bowl';
};
// when a game was played, in words: a regular-season week number, or the playoff round (rounds can span two weeks)
const gameWhen = (s, p, tier, g) => !tier || tier === 'NONE' ? 'wk ' + p : periodLabel(s, p, tier, g);
const weeksOf = (s, p) => s.periodWeeks[p] || [p];

// ---------------------------------------------------------------- icons (one line-drawn set)
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  football: '<ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-45 12 12)"/><path d="m9.5 14.5 5-5M10 11.5l2.5 2.5M11.5 10l2.5 2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 4.6a3.5 3.5 0 0 1 0 6.8M19 14.3a5 5 0 0 1 3 4.7v1"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  news: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3"/>',
  medal: '<circle cx="12" cy="15" r="5.5"/><path d="M9 10.3 6 3h4l2 4 2-4h4l-3 7.3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  swap: '<path d="m17 3 4 4-4 4"/><path d="M21 7H7a4 4 0 0 0-4 4M7 21l-4-4 4-4"/><path d="M3 17h14a4 4 0 0 0 4-4"/>',
  versus: '<path d="M4 4l11 11M20 4 9 15M14 18l4-4M6 14l4 4M17 17l3 3M7 17l-3 3"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.500-8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5M12 8h.01"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.500 1.200 4.300 3 5.400V18a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.600c1.800-1.100 3-2.900 3-5.400a7 7 0 0 0-7-7z"/><circle cx="9.300" cy="10.800" r="1.400"/><circle cx="14.700" cy="10.800" r="1.400"/><path d="M12 13.800v.600M10.300 19v-2M13.700 19v-2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.800-3.800"/>',
  shield: '<path d="M12 3 4.5 5.8V11c0 4.600 3.100 8.300 7.500 10 4.400-1.700 7.500-5.400 7.500-10V5.800z"/><path d="m9 11.500 2.200 2.200L15.200 9.700"/>',
  rules: '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
  flame: '<path d="M12 3c1 3.500 5 5.500 5 10a5 5 0 0 1-10 0c0-1.700.7-3 1.500-4 .3 1.500 1 2.200 2 2.500C10 9 10.500 5.500 12 3z"/>',
  rain: '<path d="M7 15a4 4 0 0 1 .5-8 5.500 5.500 0 0 1 10.600 1.500A3.300 3.300 0 0 1 17.500 15H7zM8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  wind: '<path d="M3 8h10a2.500 2.500 0 1 0-2.500-2.500M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
  snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  alert: '<path d="M10.300 4.300 2.600 17.500A2 2 0 0 0 4.300 20.500h15.400a2 2 0 0 0 1.700-3L13.700 4.300a2 2 0 0 0-3.400 0z"/><path d="M12 10v4M12 17.500h.01"/>',
  star: '<path d="m12 3 2.800 5.700 6.200.9-4.500 4.400 1.100 6.200L12 17.300l-5.600 2.900 1.100-6.200L3 9.600l6.200-.9z"/>',
  up: '<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
  live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>',
  paper: '<path d="M4 5h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v10a2 2 0 0 1-2 2M7 9h7M7 13h7M7 17h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/><circle cx="12" cy="12" r="6.5"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
};
const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
// podium marks: trophy for a title, numbered medals for 2nd and 3rd
const medal = place => `<span class="md md${place}" title="${['Champion', 'Runner-up', 'Third place'][place - 1]}">${place === 1 ? ic('trophy') : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.medal}<text x="12" y="18">${place}</text></svg>`}</span>`;
// the Fantasy Loser's mark: last place (it carries no medal points)
const skull = () => `<span class="md md4" title="Fantasy loser (last place)">${ic('skull')}</span>`;
const medals = (t, s, b, last) => medal(1).repeat(t || 0) + medal(2).repeat(s || 0) + medal(3).repeat(b || 0) + skull().repeat(last || 0);
// every section of the site: [link, icon, name] (menu sheet and the home page tiles)
// Every section, in the order and groups the sidebar, the phone menu and Home's Explore show them: [link, icon, title, group]
const SECTIONS = [
  ['#/live', 'live', 'Live', 'This week'], ['#/games', 'football', 'Gamecenter', 'This week'], ['#/recap', 'news', 'Weekly recap', 'This week'], ['#/power', 'flame', 'Power rankings', 'This week'], ['#/news', 'paper', 'News', 'This week'], ['#/activity', 'star', 'League activity', 'This week'],
  ['#/season', 'calendar', 'Seasons', 'Season'], ['#/playoffs', 'trophy', 'Playoffs', 'Season'], ['#/draft', 'list', 'Draft', 'Season'], ['#/habits', 'target', 'Draft habits', 'Season'], ['#/moves', 'swap', 'Transactions', 'Season'], ['#/wrapped', 'star', 'Season Wrapped', 'Season'], ['#/awards', 'award', 'Season awards', 'Season'],
  ['#/players', 'user', 'Players', 'Players and managers'], ['#/managers', 'users', 'Managers', 'Players and managers'], ['#/report', 'target', 'Scouting report', 'Players and managers'], ['#/versus', 'versus', 'Versus', 'Players and managers'], ['#/rivalry', 'flame', 'Rivalries', 'Players and managers'], ['#/compare', 'users', 'Compare', 'Players and managers'],
  ['#/history', 'clock', 'History', 'History'], ['#/records', 'chart', 'Record book', 'History'], ['#/champions', 'trophy', 'Hall of Champions', 'History'], ['#/badges', 'award', 'Achievements', 'History'],
  ['#/league', 'shield', 'League info', 'League'], ['#/about', 'info', 'How stats work', 'League'], ['#/settings', 'gear', 'Settings', 'League']];
// the sections as html, a heading before each group: one(link, icon, title) draws a link, head(group) a heading
const navGroups = (one, head) => SECTIONS.map(([h, i, t, g], k) => (k === 0 || SECTIONS[k - 1][3] !== g ? head(g) : '') + one(h, i, t)).join('');
const hotcold = tag => pill(ic(tag === 'hot' ? 'flame' : 'snow') + ' ' + tag, tag);
const bicon = kind => ic(kind === 'good' ? 'award' : 'alert', kind === 'good' ? 'good' : 'bad');

// ---------------------------------------------------------------- images
function headshot(pi, size = 36) {
  const p = PL[pi]; if (!p) return '';
  const id = p[3], ab = (p[2] || '').toLowerCase();
  // small chips keep the small picture; bigger boxes ask for one sized for a phone's sharp screen (3x)
  const w = size <= 40 ? 96 : Math.min(600, Math.round(size * 3)), lw = size <= 40 ? 80 : Math.min(500, Math.round(size * 3));
  const src = id > 0 ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=${w}&h=${Math.round(w * 254 / 350)}&scale=crop&cb=1`
    : ab && ab !== 'fa' ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ab}.png&w=${lw}&h=${lw}` : '';
  const ini = p[0].split(' ').map(w => w[0]).join('').slice(0, 2);
  return `<span class="av ${id > 0 ? 'hs' : 'tl'}" style="--s:${size}px"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" src="${src}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
}
// a team's logo; when its own link is dead, the same manager's logo from the nearest season
function logoOf(s, t) {
  const ok = u => u && /^(https:|logos\/)/.test(u);
  if (ok(t.logo)) return t.logo;
  let best = '', gap = 99;
  for (const o of S) for (const x of o.teams) {
    const g = Math.abs(o.year - s.year);
    if (x.owner === t.owner && ok(x.logo) && g < gap) { best = x.logo; gap = g; }
  }
  return best;
}
// a team's color, taken from the logo shown for it (build_data.py logo_color); silver when none
const LOGO_COLOR = {}; S.forEach(z => z.teams.forEach(t => { if (t.logo && t.color) LOGO_COLOR[t.logo] = t.color; }));
const teamColorsOn = () => { try { return localStorage.getItem('bbl-colors') !== 'off'; } catch (e) { return true; } };
const tcolor = (s, tid) => { if (!teamColorsOn()) return '#39ff5a'; const t = team(s, tid), l = logoOf(s, t); return (l && LOGO_COLOR[l]) || t.color || '#c3cbc6'; };
// a win-chance bar in the two teams' colors
const wpStyle = (s, h, a) => { const hc = tcolor(s, h), ac = tcolor(s, a), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), near = /^#[0-9a-f]{6}$/i.test(hc) && /^#[0-9a-f]{6}$/i.test(ac) && rgb(hc).reduce((q, v, i) => q + Math.abs(v - rgb(ac)[i]), 0) < 90;
  return ` style="--hc:${hc};--ac:${near ? '#5c6660' : ac}"`; };   // two close colors: the away side in gray, so the bar still reads
function tlogo(s, tid, size = 32) {
  const t = team(s, tid);
  const ini = (t.abbrev || t.name || '?').slice(0, 4);
  const src = logoOf(s, t);
  return `<span class="av tm${/\.svg$/.test(src) ? ' stock' : ''}${ini.length > 3 ? ' long' : ''}" style="--s:${size}px;--c:${mcolor(t.owner)}"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(src)}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
}
// latest team (logo + name) a manager used, for manager-level lists
function mteam(m) {
  for (let i = S.length - 1; i >= 0; i--) { const t = S[i].teams.find(t => t.owner === m); if (t) return [S[i], t.id]; }
  return [latest, null];
}
function mlogo(m, size = 28) { const [s, tid] = mteam(m); return tid == null ? '' : tlogo(s, tid, size); }

// ---------------------------------------------------------------- small components
const mlink = m => `<a class="ml" href="#/manager/${m}">${esc(mname(m))}</a>`;
const tlink = (s, tid) => `<a href="#/team/${s.year}/${tid}">${esc(team(s, tid).name)}</a>`;
let PCTX = '';   // '/year/wN' while a matchup page builds its links: the player page then opens on that week
const plink = pi => `<a href="#/player/${pi}${PCTX}">${esc(pn(pi))}</a>`;
function tchip(s, tid, extra = '') {
  return `<span class="chip${mgrOf(s, tid) === render.me ? ' me' : ''}">${tlogo(s, tid)}<span class="ct"><span class="cn">${tlink(s, tid)}</span><span class="sub">${mlink(mgrOf(s, tid))}${extra}</span></span></span>`;
}
function mchip(m, extra = '') {
  return `<span class="chip${m === render.me ? ' me' : ''}">${mlogo(m)}<span class="ct"><span class="cn">${mlink(m)}</span>${extra ? `<span class="sub">${extra}</span>` : ''}</span></span>`;
}
// injury tag from ESPN's latest snapshot, only while the latest season is being played
const INJ = {QUESTIONABLE: ['Q', 'Questionable'], DOUBTFUL: ['D', 'Doubtful'], OUT: ['O', 'Out'], INJURY_RESERVE: ['IR', 'Injured reserve'], SUSPENSION: ['SUS', 'Suspended']};
const injTag = pi => { const e = !latest.champ && latest.espn && latest.espn[pi], t = e && INJ[e[0]]; return t ? ` <span class="inj" title="${t[1]}">${t[0]}</span>` : ''; };
function pchip(pi, extra = '') {
  return `<span class="chip">${headshot(pi)}<span class="ct"><span class="cn">${plink(pi)}</span><span class="sub">${esc(ppos(pi))}${pnfl(pi) && pnfl(pi) !== 'FA' ? ' · ' + esc(pnfl(pi)) : ''}${extra}</span></span></span>`;
}
// Tidy layouts for facts that used to be strung together with dots (the owner's ask, 2026-12-31: nothing
// crammed into one line). kv = label/value pairs in a small grid, each label in small caps above its value;
// chips = short items as separate pills.
const kv = (pairs, cls = '') => { const p = pairs.filter(z => z && z[1] != null && z[1] !== ''); return p.length ? `<span class="kv${cls ? ' ' + cls : ''}">${p.map(([k, v]) => `<span><i>${k}</i><b>${v}</b></span>`).join('')}</span>` : ''; };
const chips = (items, cls = '') => `<span class="chps${cls ? ' ' + cls : ''}">${items.filter(Boolean).map(x => `<span class="chp">${x}</span>`).join('')}</span>`;
const stk = st => !st || st === '–' ? '' : `<span class="stk ${st[0] === 'W' ? 'w' : st[0] === 'L' ? 'l' : ''}" title="Streak">${st}</span>`;
// a stat block. href: the game, player or page the number comes from; the whole block then opens it (links inside
// the description are flattened, since a link cannot sit inside a link). Blocks without href that hold exactly
// one link are made tappable by tagLook().
const card = (k, v, d = '', href = '') => href ? `<a class="stat go" href="${href}"><div class="k">${k}</div><div class="v">${v}</div>${d ? `<div class="d">${String(d).replace(/<\/?a\b[^>]*>/g, '')}</div>` : ''}</a>`
  : `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
const stats = items => `<div class="stats">${items.join('')}</div>`;
const sec = (title, body, note = '') => `<section class="sec"><h2>${title}</h2>${body}${note ? `<p class="note">${note}</p>` : ''}</section>`;
const pill = (t, cls = '') => `<span class="pill ${cls}">${t}</span>`;
const empty = (t, href, label) => `<div class="empty">${ic('info')}<span>${t}${href ? ` <a href="${href}">${label || 'See more'} →</a>` : ''}</span></div>`;
// a dead end (old link, mistyped address): say so and offer ways on
const notFound = what => `<div class="ph"><h1>${what} not found</h1></div><p class="lede">That link does not lead anywhere. It may be from an older version of the site.</p><div class="row"><a class="btn" href="#/">Home →</a><a class="btn" href="#/season">Seasons →</a><a class="btn" href="#/players">Players →</a><a class="btn" href="#/managers">Managers →</a></div>`;
// has this season played a game yet?
const hasGames = s => s.games.length > 0;
// table: cols = [{t: header, l: left-align, s: sort key type}], rows = [[cells]]; first column sticks
// what the less obvious column titles mean (hover on a computer, press and hold on a phone); wording
// follows "How stats work"
const GLOSS = {'PPG': 'Points per game.', 'vs proj.': 'Points minus ESPN\'s projection.', 'All-play': 'Your record if you had played every team every week.', 'All-play %': 'All-play win %: your record if you had played every team every week.',
  'Luck': 'Actual wins minus expected wins (the share of the league you outscored each week). Plus = luckier than your scores.',
  'Score': 'Season score (0–100): 50% all-play win %, 30% win %, 20% points.', 'Rating': 'League rating: Elo from every game, starting at 1500.',
  'Win %': 'Wins divided by games (a tie counts as half).', 'Proj.': "ESPN's projection.", 'Seed': 'Playoff seed.', 'Medals': 'Champion, runner-up and third places.',
  'Medal score': 'Champion 3, runner-up 2, third 1.', 'Lineup efficiency': 'Points scored ÷ the best possible lineup that week.', 'Waiver value': "Added players' starter points minus what the players you dropped scored elsewhere.",
  'Trade value': 'Starter points from players you got minus what your old players gave the other team.', 'Draft value': "Full-season points minus what that draft slot usually produces.",
  'Total value': 'Waiver value plus trade value.', 'Expected': 'Expected wins from the share of the league you outscored each week.', 'Opponents\' points per game': "Your opponents' average score.",
  'Beef': 'Beef meter (0–100): meetings, an even series, close games, playoff meetings and lead changes.', 'All-Pro': "Made the league's best lineup of the season at that position.",
  'Starts': 'Weeks in a starting lineup.', 'Bench points': 'Points scored while on the bench.', 'Left on bench': 'Points the best possible lineup had that you did not start.',
  'Projected wins': 'Average wins across the simulated rest of the season.', 'Final': 'Chance of reaching the championship game.', 'Title': 'Chance of winning the title.',
  'Playoffs': 'Chance of making the playoffs.', 'Bye': 'Chance of a first-round bye.', 'Hit rate': 'Share of picks that held up as starters.', 'Average margin': 'Average winning or losing margin per week.'};
// columns where a plus is good and a minus bad: their signed numbers are colored green / red everywhere
const GOODCOLS = new Set(['Luck', 'Value', 'Waiver value', 'Trade value', 'Total value', 'Draft value', 'Points gained', 'Margin', 'Move value', 'Avg margin', '+/–']);
// a small trend line (e.g. points by week) for a table cell
function spark(vals, color, w = 90, h = 26) {
  vals = vals.filter(v => v != null); if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), sx = i => (i / (vals.length - 1)) * (w - 4) + 2, sy = v => h - 3 - ((v - lo) / (hi - lo || 1)) * (h - 6);
  return `<svg class="spk" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Trend"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${vals.map((v, i) => sx(i).toFixed(1) + ',' + sy(v).toFixed(1)).join(' ')}"/><circle cx="${sx(vals.length - 1).toFixed(1)}" cy="${sy(vals[vals.length - 1]).toFixed(1)}" r="2.6" fill="${color}"/></svg>`;
}
// a team's streak with a flame (3+ wins) or a snowflake (3+ losses)
const streakTag = st => !st || st === '–' ? '–' : `${st}${+st.slice(1) >= 3 ? ' ' + (st[0] === 'W' ? ic('flame', 'good') : ic('snow', 'cold')) : ''}`;
// places gained or lost: ▲ green, ▼ red
const moveTag = d => d > 0 ? `<span class="pos">▲${d}</span>` : d < 0 ? `<span class="negc">▼${-d}</span>` : '<span class="sub">–</span>';
function table(cols, rows, opts = {}) {
  if (!rows.length) return empty(opts.empty || 'Nothing here yet.');
  const lab = cols.map(c => esc(String(c.t).replace(/<[^>]+>/g, '')));
  const hide = new Set(opts.phoneHide || []);   // columns left out on phones
  // column meaning: the column's own def (or def: false for none), else the shared GLOSS entry
  const th = cols.map((c, i) => { const d = c.def === false ? '' : c.def || GLOSS[String(c.t).replace(/<[^>]+>/g, '').trim()]; return `<th class="${c.l ? 'l' : ''}${d ? ' hasdef' : ''}${hide.has(i) ? ' phx' : ''}" data-i="${i}"${d ? ` title="${esc(d)}" data-def="${esc(d)}"` : ''}>${c.t}</th>`; }).join('');
  const html = c => String(c && typeof c === 'object' && 'h' in c ? c.h : c);
  // phones: a table with three or more team/manager columns reads better as one card per row
  const stack = opts.stack ?? rows[0].filter(c => html(c).includes('class="chip"')).length > 2;
  const tr = rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${r.map((c, i) => {
    const v = c && typeof c === 'object' && 'h' in c ? {...c} : {h: c};
    if (GOODCOLS.has(lab[i]) && typeof v.h === 'string' && /^[+-]\d[\d.,]*( pts)?$/.test(v.h)) v.h = `<span class="${v.h[0] === '+' ? 'pos' : 'negc'}">${v.h}</span>`;
    return `<td class="${cols[i] && cols[i].l ? 'l' : ''}${hide.has(i) ? ' phx' : ''}" data-l="${lab[i] || ''}"${v.v != null ? ` data-v="${v.v}"` : ''}>${v.h == null ? '–' : v.h}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="tw"><table class="${opts.sort === false ? '' : 'sortable'}${stack ? ' stack' : ''}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
const tabs = (items, cur, cls = '') => `<nav class="tabs ${cls}">${items.map(([id, label, href]) => `<a href="${esc(href)}" class="${id === cur ? 'on' : ''}">${label}</a>`).join('')}</nav>`;
const select = (label, opts, cur) => `<label class="sel"><span>${label}</span><select onchange="go(this.value)">${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
// position filter: 'DST' in links because 'D/ST' would split the route
const POSF = ['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DST'];
const posOf = p => POSF.includes(p) ? p : 'ALL';
const posName = p => p === 'DST' ? 'D/ST' : p === 'ALL' ? 'All' : p;
const isPos = (pi, p) => p === 'ALL' || ppos(pi).replace('/', '') === p;
const posTabs = (hrefOf, cur) => tabs(POSF.map(p => [p, posName(p), hrefOf(p)]), cur);
// head-to-head between two managers, all time or in one season (from the saved game list)
function h2hFor(a, b, y = 'all') {
  const r = X.h2h[a] && X.h2h[a][b]; if (!r || y === 'all') return r || null;
  const g = r.g.filter(x => x[0] === +y); if (!g.length) return null;
  let streak = ''; g.forEach(x => { streak = streak && streak[0] === x[4] ? x[4] + (+streak.slice(1) + 1) : x[4] + 1; });
  const n = k => g.filter(x => x[4] === k).length;
  return {w: n('W'), l: n('L'), t: n('T'), pf: g.reduce((q, x) => q + x[2], 0), pa: g.reduce((q, x) => q + x[3], 0), streak, g};
}
// season picker for league-wide pages: all time or one season (hrefOf turns the choice into a link)
const YEARS = ['all'].concat(S.slice().reverse().map(s => String(s.year)));
const inYear = (y, yr) => y === 'all' || +y === yr;
const yearOf = y => YEARS.includes(String(y)) ? String(y) : 'all';
const seasonSel = (hrefOf, cur, label = 'Season') => select(label, YEARS.map(y => [hrefOf(y), y === 'all' ? 'All time' : y]), hrefOf(cur));

// sortable tables (tap a header)
document.addEventListener('click', e => {
  const th = e.target.closest('table.sortable th'); if (!th) return;
  const tb = th.closest('table'), i = +th.dataset.i, body = tb.tBodies[0];
  const dir = th.dataset.dir === 'desc' ? 'asc' : 'desc';
  tb.querySelectorAll('th').forEach(x => delete x.dataset.dir); th.dataset.dir = dir;
  const val = td => { if (!td) return ''; const v = td.dataset.v ?? td.textContent.trim().replace(/[,%+]/g, ''); return isNaN(parseFloat(v)) ? v.toLowerCase() : parseFloat(v); };
  [...body.rows].sort((a, b) => { const x = val(a.cells[i]), y = val(b.cells[i]); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return dir === 'desc' ? -c : c; })
    .forEach(r => body.appendChild(r));
});

// ---------------------------------------------------------------- charts (inline SVG)
// A chart call only reserves a box; drawCharts() fills it once the page is in the DOM, using the
// box's real pixel width, so text is 11px on a phone and on a desktop alike. Tap or hover a chart
// for exact values; tap a line or its name to spotlight it.
const CH = [], DRAW = {};
const C_ACC = '#39ff5a', C_NEG = '#ff7466', C_BLUE = '#4fc3f7', C_DIM = '#5d7a64', SURF = '#0a140d';
const chartBox = (kind, a) => `<div class="chart" data-c="${CH.push({kind, a}) - 1}"></div>`;
function lineChart(series, xs, o = {}) {   // series: [{label, short, color, pts: [[xIndex, value]]}]
  series = series.map(s => ({...s, pts: s.pts.filter(p => p[1] != null)})).filter(s => s.pts.length);
  return series.length ? chartBox('line', {series, xs, o}) : empty('No data yet.');
}
function barChart(labels, series, o = {}) {   // series: [{label, color (string or fn(v, i)), vals}]
  return series.some(s => s.vals.some(v => v != null)) ? chartBox('bar', {labels, series, o}) : empty('No data yet.');
}
function scatter(points, o = {}) {   // points: [{x, y, label, color}]
  return points.length ? chartBox('scatter', {points, o}) : empty('No data yet.');
}
function niceTicks(lo, hi, n, ints) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  let step = (ints ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map(m => m * mag).find(v => v >= raw - 1e-9);
  if (ints) step = Math.max(1, Math.round(step));
  const out = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) out.push(+v.toFixed(8));
  return out;
}
const tickFmt = ticks => { const dec = ticks.some(t => t % 1) ? (ticks.some(t => (t * 10) % 1) ? 2 : 1) : 0; return v => (+v).toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec}); };
const textW = t => String(t).length * 6.2;
// x-axis labels: thinned so they never touch; with `group` (one name per column) each run of
// equal names gets one centred label and a divider (seasons on a week-by-week chart)
function xLabels(labels, xOf, yText, top, bottom, pw, group) {
  if (group) {
    let out = '', start = 0;
    for (let i = 1; i <= group.length; i++) if (i === group.length || group[i] !== group[start]) {
      const a = xOf(start), b = xOf(i - 1);
      if (b - a + 20 >= textW(group[start]) || group.length < 3) out += `<text x="${((a + b) / 2).toFixed(1)}" y="${yText}" class="ax" text-anchor="middle">${esc(group[start])}</text>`;
      if (i < group.length) { const m = ((b + xOf(i)) / 2).toFixed(1); out += `<line x1="${m}" x2="${m}" y1="${top}" y2="${bottom + 6}" class="sep"/>`; }
      start = i;
    }
    return out;
  }
  const lw = Math.max(...labels.map(textW)) + 10, step = Math.max(1, Math.ceil(labels.length * lw / (pw || 1)));
  return labels.map((l, i) => i % step ? '' : `<text x="${xOf(i).toFixed(1)}" y="${yText}" class="ax" text-anchor="middle">${esc(l)}</text>`).join('');
}
const yGrid = (ticks, Y_, x1, x2, fmt) => ticks.map(v => `<line x1="${x1}" x2="${x2}" y1="${Y_(v).toFixed(1)}" y2="${Y_(v).toFixed(1)}" class="gl"/><text x="${x1 - 6}" y="${(Y_(v) + 3.5).toFixed(1)}" class="ax" text-anchor="end">${fmt(v)}</text>`).join('');

// chart height: 190 on a phone, growing with the width on a computer (up to 340)
const chartH = w => Math.round(Math.min(340, Math.max(190, w * 0.3)));
DRAW.line = (w, {series, xs, o}) => {
  const n = xs.length, multi = series.length > 1, rank = !!o.rank, inv = rank || !!o.invert;
  const vals = series.flatMap(s => s.pts.map(p => p[1])).concat(o.ref != null ? [o.ref] : []);
  const ticks = rank ? Array.from({length: Math.max(2, o.max)}, (_, i) => i + 1) : niceTicks(Math.min(...vals), Math.max(...vals), 4, vals.every(Number.isInteger));
  const fmt = o.yfmt || tickFmt(ticks), tfmt = rank ? ord : (o.tfmt || (v => Number.isInteger(v) ? v.toLocaleString() : f2(v)));
  const lo = ticks[0], hi = ticks[ticks.length - 1], names = series.map(s => s.short || s.label);
  const pl = Math.max(...ticks.map(t => textW(fmt(t)))) + 12, pr = multi ? Math.min(104, Math.max(...names.map(textW)) + 24) : 14, pt = 10, pb = 26;
  const H = o.h || (rank ? pt + pb + (ticks.length - 1) * (w > 700 ? 28 : 22) : chartH(w)), pw = Math.max(40, w - pl - pr), ph = H - pt - pb;
  const X_ = i => pl + (n < 2 ? pw / 2 : i * pw / (n - 1)), Y_ = v => inv ? pt + (v - lo) * ph / (hi - lo) : pt + ph - (v - lo) * ph / (hi - lo);
  const dots = n <= 6;
  const body = series.map((s, k) => {
    const d = s.pts.map((p, j) => `${j ? 'L' : 'M'}${X_(p[0]).toFixed(1)},${Y_(p[1]).toFixed(1)}`).join(''), e = s.pts[s.pts.length - 1];
    const area = multi || inv ? '' : `<path d="${d}L${X_(e[0]).toFixed(1)},${pt + ph}L${X_(s.pts[0][0]).toFixed(1)},${pt + ph}Z" fill="${s.color}" opacity=".1"/>`;
    return `${area}<g class="ln" data-s="${k}"><path d="${d}" class="hit"/><path d="${d}" stroke="${s.color}" class="l"/>${(dots ? s.pts : [e]).map(p => `<circle cx="${X_(p[0]).toFixed(1)}" cy="${Y_(p[1]).toFixed(1)}" r="3.5" fill="${s.color}" class="dot"/>`).join('')}</g>`;
  }).join('');
  // names at the line ends, pushed apart where lines finish close together
  let ends = '';
  if (multi) {
    const groups = {};
    series.forEach((s, k) => { const e = s.pts[s.pts.length - 1]; (groups[e[0]] = groups[e[0]] || []).push({k, y: Y_(e[1]), y0: Y_(e[1])}); });
    Object.entries(groups).forEach(([xi, g]) => {
      g.sort((a, b) => a.y - b.y);
      // labels that would overlap form a block centred on its members' true positions
      const GAP = 12, lo_ = pt - 2, hi_ = pt + ph + 4;
      let blocks = g.map(q => ({q: [q], sum: q.y0}));
      const place = b => { const half = (b.q.length - 1) * GAP / 2; b.top = Math.max(lo_, Math.min(hi_ - 2 * half, b.sum / b.q.length - half)); b.bot = b.top + 2 * half; };
      blocks.forEach(place);
      for (let i = 0; i < blocks.length - 1;) {
        if (blocks[i + 1].top < blocks[i].bot + GAP) { blocks[i].q.push(...blocks[i + 1].q); blocks[i].sum += blocks[i + 1].sum; blocks.splice(i + 1, 1); place(blocks[i]); i = Math.max(0, i - 1); }
        else i++;
      }
      blocks.forEach(b => b.q.forEach((q, j) => { q.y = b.top + j * GAP; }));
      const moved = g.some(q => Math.abs(q.y - q.y0) > 3), lx = X_(+xi) + (moved ? 16 : 8);
      g.forEach(q => { ends += (moved ? `<path d="M${(X_(+xi) + 5).toFixed(1)},${q.y0.toFixed(1)}L${(lx - 3).toFixed(1)},${q.y.toFixed(1)}" class="ld" data-s="${q.k}" stroke="${series[q.k].color}"/>` : '') + `<text x="${lx.toFixed(1)}" y="${(q.y + 4).toFixed(1)}" class="el" data-s="${q.k}">${esc(names[q.k])}</text>`; });
    });
  }
  const ref = o.ref != null ? `<line x1="${pl}" x2="${pl + pw}" y1="${Y_(o.ref)}" y2="${Y_(o.ref)}" class="ref"/>` : '';
  const svg = yGrid(ticks, Y_, pl, pl + pw, fmt) + xLabels(xs, X_, H - 7, pt, pt + ph, pw, o.xgroup) + ref + body + ends;
  const hit = mx => {
    const i = Math.max(0, Math.min(n - 1, Math.round((mx - pl) / pw * (n - 1))));
    const rows = series.map((s, k) => { const p = s.pts.find(p => p[0] === i); return p ? {k, v: p[1]} : null; }).filter(Boolean).sort((a, b) => inv ? a.v - b.v : b.v - a.v);
    return rows.length ? {x: X_(i), title: o.xtitle ? o.xtitle(i) : xs[i], rows: rows.map(r => [series[r.k].color, series[r.k].label, tfmt(r.v), r.k])} : null;
  };
  return {H, svg, hit, top: pt, bottom: pt + ph};
};

DRAW.bar = (w, {labels, series, o}) => {
  const n = labels.length, k = series.length, marks = o.marks;
  const vals = series.flatMap(s => s.vals).concat(marks ? marks.vals : []).filter(v => v != null);
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 3, vals.every(Number.isInteger));
  const fmt = o.yfmt || tickFmt(ticks), tfmt = o.tfmt || (v => Number.isInteger(v) ? v.toLocaleString() : f2(v));
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const pl = Math.max(...ticks.map(t => textW(fmt(t)))) + 12, pr = 6, pt = 16, pb = 26, H = o.h || chartH(w), pw = Math.max(40, w - pl - pr), ph = H - pt - pb;
  const Y_ = v => pt + ph - (v - lo) * ph / (hi - lo);
  const gw = pw / n, gap = k > 1 ? 2 : 0, bw = Math.max(1.5, Math.min(24, (gw * (gw > 10 ? 0.7 : 0.82) - gap * (k - 1)) / k)), grp = k * bw + gap * (k - 1);
  const X_ = i => pl + i * gw + gw / 2, showV = n * k <= 12 && bw >= (o.vfmt ? 44 : 16);   // vfmt (fantasy points, two decimals) needs wider bars; narrower ones show the value on a tap
  const col = (s, v, i) => typeof s.color === 'function' ? s.color(v, i) : s.color;
  let bars = '';
  labels.forEach((lb, i) => {
    series.forEach((s, j) => {
      const v = s.vals[i]; if (v == null) return;
      const x = X_(i) - grp / 2 + j * (bw + gap), y0 = Y_(0), y1 = v === 0 ? y0 - 1 : Y_(v), up = y1 < y0, r = Math.min(3, bw / 2, Math.abs(y1 - y0)), q = up ? r : -r;
      bars += `<path d="M${x.toFixed(1)},${y0.toFixed(1)}V${(y1 + q).toFixed(1)}Q${x.toFixed(1)},${y1.toFixed(1)} ${(x + r).toFixed(1)},${y1.toFixed(1)}H${(x + bw - r).toFixed(1)}Q${(x + bw).toFixed(1)},${y1.toFixed(1)} ${(x + bw).toFixed(1)},${(y1 + q).toFixed(1)}V${y0.toFixed(1)}Z" fill="${col(s, v, i)}"/>`;
      if (showV) bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${(up ? y1 - 4 : y1 + 12).toFixed(1)}" class="vl" text-anchor="middle">${o.vfmt ? o.vfmt(v) : Math.abs(v) >= 100 ? f0(v) : Number.isInteger(v) ? v : f1(v)}</text>`;
    });
    if (marks && marks.vals[i] != null) { const y = Y_(marks.vals[i]).toFixed(1); bars += `<line x1="${(X_(i) - grp / 2 - 2).toFixed(1)}" x2="${(X_(i) + grp / 2 + 2).toFixed(1)}" y1="${y}" y2="${y}" class="mk"/>`; }
  });
  const svg = yGrid(ticks, Y_, pl, pl + pw, fmt) + `<line x1="${pl}" x2="${pl + pw}" y1="${Y_(0)}" y2="${Y_(0)}" class="bl"/>` + xLabels(labels, X_, H - 7, pt, pt + ph, pw, o.xgroup) + bars;
  const lg = (o.legend || (k > 1 ? series.map(s => [typeof s.color === 'string' ? s.color : C_DIM, s.label]) : [])).map(([c, l]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).concat(marks ? [`<span><i class="mk"></i>${esc(marks.label)}</span>`] : []);
  const hit = mx => {
    const i = Math.max(0, Math.min(n - 1, Math.floor((mx - pl) / gw)));
    const rows = series.map(s => s.vals[i] == null ? null : [col(s, s.vals[i], i), o.rowLabel ? o.rowLabel(s, i) : s.label, tfmt(s.vals[i])]).filter(Boolean);
    if (marks && marks.vals[i] != null) rows.push(['', marks.label, tfmt(marks.vals[i])]);
    return rows.length ? {x: X_(i), title: o.xtitle ? o.xtitle(i) : labels[i], rows, band: [pl + i * gw, gw]} : null;
  };
  return {H, svg, hit, legend: lg.length ? `<div class="legend">${lg.join('')}</div>` : '', top: pt, bottom: pt + ph};
};

DRAW.scatter = (w, {points, o}) => {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), xpad = (x1 - x0 || 1) * 0.03;
  const tx = niceTicks(x0, x1, 4, xs.every(Number.isInteger)).filter(v => v >= x0 - xpad && v <= x1 + xpad);
  const ty = o.invertY ? niceTicks(Math.min(1, ...ys), Math.max(...ys), 5, true) : niceTicks(Math.min(...ys), Math.max(...ys), 4, ys.every(Number.isInteger));
  const fx = tickFmt(tx), fy = tickFmt(ty);
  const pl = Math.max(...ty.map(t => textW(fy(t)))) + 12, pr = 14, pt = o.yl ? 26 : 10, pb = 40, H = o.h || Math.round(Math.min(420, Math.max(240, w * 0.42))), pw = Math.max(40, w - pl - pr), ph = H - pt - pb;
  const X_ = v => pl + (v - (x0 - xpad)) * pw / ((x1 - x0 || 1) + 2 * xpad);
  const Y_ = v => o.invertY ? pt + (v - ty[0]) * ph / (ty[ty.length - 1] - ty[0]) : pt + ph - (v - ty[0]) * ph / (ty[ty.length - 1] - ty[0]);
  const zero = (x0 < 0 && x1 > 0 ? `<line x1="${X_(0)}" x2="${X_(0)}" y1="${pt}" y2="${pt + ph}" class="bl"/>` : '') + (!o.invertY && ty[0] < 0 && ty[ty.length - 1] > 0 ? `<line x1="${pl}" x2="${pl + pw}" y1="${Y_(0)}" y2="${Y_(0)}" class="bl"/>` : '');
  const svg = yGrid(ty, Y_, pl, pl + pw, fy) + tx.map(v => `<text x="${X_(v).toFixed(1)}" y="${pt + ph + 16}" class="ax" text-anchor="middle">${fx(v)}</text>`).join('') + zero +
    (o.yl ? `<text x="2" y="12" class="ax at">${esc(o.yl)}</text>` : '') + (o.xl ? `<text x="${pl + pw / 2}" y="${H - 5}" class="ax at" text-anchor="middle">${esc(o.xl)}</text>` : '') +
    points.map(p => `<circle cx="${X_(p.x).toFixed(1)}" cy="${Y_(p.y).toFixed(1)}" r="4" fill="${p.color || C_BLUE}" class="dot"/>`).join('');
  const hit = (mx, my) => {
    let best = null, bd = 30 * 30;
    points.forEach(p => { const d = (X_(p.x) - mx) ** 2 + (Y_(p.y) - my) ** 2; if (d < bd) { bd = d; best = p; } });
    return best ? {x: X_(best.x), y: Y_(best.y), title: best.label, rows: (best.rows || []).map(r => ['', r[0], r[1]]), ring: true} : null;
  };
  return {H, svg, hit, top: pt, bottom: pt + ph};
};

// after each render: position colors (a lineup slot or position tab gets data-p, colored in theme.css)
// and the points column of a table in the scoreboard font (.ptcol)
const POS_KEY = {QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', K: 'K', 'D/ST': 'DST', FLEX: 'FLEX', BN: 'BN', IR: 'BN'};
function tagLook() {
  if (typeof peekHide === 'function') peekHide();   // a quick look left open would point at a name that is gone
  // rows that name exactly one player open that player on a tap anywhere (boot.js)
  document.querySelectorAll('#main tbody tr, #main div.li, #main .ldr').forEach(r => { const a = r.querySelectorAll('a[href^="#/player/"]'); if (!a.length) return;
    const h = a[0].getAttribute('href'); for (let i = 1; i < a.length; i++) if (a[i].getAttribute('href') !== h) return; r.classList.add('rowtap'); r.dataset.go = h; });
  // a stat block that names one game (or holds a single link) opens it on a tap anywhere
  document.querySelectorAll('#main div.stat').forEach(b => { const a = [...b.querySelectorAll('a[href^="#/"]')]; if (!a.length) return;
    const g = a.filter(z => /^#\/game\//.test(z.getAttribute('href'))), pick = g.length === 1 ? g[0] : a.length === 1 ? a[0] : null;
    if (pick) { b.classList.add('rowtap', 'go'); b.dataset.go = pick.getAttribute('href'); } });
  document.querySelectorAll('#main .slot, #main .tabs a, #main .ldb h3').forEach(e => { const k = POS_KEY[e.textContent.trim()]; if (k) e.dataset.p = k; });
  document.querySelectorAll('#main .tw table:not(.stack):not(.grid)').forEach(t => { const i = [...t.querySelectorAll('thead th')].findIndex(h => h.textContent.trim() === 'Points');
    if (i >= 0) t.querySelectorAll('tbody tr').forEach(r => { if (r.children[i]) r.children[i].classList.add('ptcol'); }); });
}
function drawCharts() {
  document.querySelectorAll('.chart[data-c]').forEach(el => {
    const c = CH[+el.dataset.c]; if (!c) return;
    const w = Math.max(240, Math.floor(el.clientWidth) - 16);
    if (el._w === w) return; el._w = w;
    const r = DRAW[c.kind](w, c.a);
    el.innerHTML = `<svg width="${w}" height="${r.H}" viewBox="0 0 ${w} ${r.H}" role="img" aria-label="Chart. Tap for values.">` +
      `<rect class="xb" y="${r.top}" height="${r.bottom - r.top}" visibility="hidden"/>${r.svg}<line class="xh" y1="${r.top}" y2="${r.bottom}" visibility="hidden"/><circle class="xc" r="7" visibility="hidden"/></svg>${r.legend || ''}<div class="tip" hidden></div>`;
    el._hit = r.hit;
  });
}
function chartTip(el, e) {
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'); if (!svg || !tip) return;
  const box = svg.getBoundingClientRect(), z = zoomOf(), h = e && el._hit ? el._hit((e.clientX - box.left) / z, (e.clientY - box.top) / z) : null;
  const xh = svg.querySelector('.xh'), xb = svg.querySelector('.xb'), xc = svg.querySelector('.xc');
  [xh, xb, xc].forEach(z => z.setAttribute('visibility', 'hidden'));
  if (!h) { tip.hidden = true; return; }
  const f = el.dataset.f;
  tip.innerHTML = `<b>${esc(h.title)}</b>` + h.rows.map(([c, l, v, k]) => `<div class="${f != null && String(k) === f ? 'f' : ''}"><span>${c ? `<i style="background:${c}"></i>` : '<i class="mk"></i>'}${esc(l)}</span><b>${esc(v)}</b></div>`).join('');
  tip.hidden = false;
  if (h.band) { xb.setAttribute('x', h.band[0]); xb.setAttribute('width', h.band[1]); xb.setAttribute('visibility', 'visible'); }
  else if (h.ring) { xc.setAttribute('cx', h.x); xc.setAttribute('cy', h.y); xc.setAttribute('visibility', 'visible'); }
  else { xh.setAttribute('x1', h.x); xh.setAttribute('x2', h.x); xh.setAttribute('visibility', 'visible'); }
  const cw = el.clientWidth, tw = tip.offsetWidth, x = h.x + svg.offsetLeft;
  let left = x + 12; if (left + tw > cw - 4) left = x - 12 - tw;
  tip.style.left = Math.max(4, Math.min(cw - tw - 4, left)) + 'px';
  tip.style.top = (h.y != null ? Math.max(4, h.y - tip.offsetHeight - 6) : 8) + 'px';
}
let _tipEl = null;
function chartPointer(e) {
  const el = e.target.closest && e.target.closest('.chart[data-c]');
  if (_tipEl && _tipEl !== el) chartTip(_tipEl, null);
  _tipEl = el;
  if (el && e.target.closest('svg')) chartTip(el, e); else if (el) chartTip(el, null);
}
document.addEventListener('pointerdown', chartPointer);
document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons || e.pressure > 0) chartPointer(e); });
document.addEventListener('click', e => {   // spotlight one line
  const t = e.target.closest('.chart [data-s]'); if (!t) return;
  const el = t.closest('.chart'), k = t.dataset.s, on = el.dataset.f !== k;
  if (on) el.dataset.f = k; else delete el.dataset.f;
  el.classList.toggle('hasf', on);
  el.querySelectorAll('[data-s]').forEach(z => z.classList.toggle('f', on && z.dataset.s === k));
});
let _rz = 0;
addEventListener('resize', () => { clearTimeout(_rz); _rz = setTimeout(drawCharts, 150); });

// ---------------------------------------------------------------- shared data helpers
// every game with manager ids, from the base data
const G = [];
S.forEach(s => s.games.forEach((g, i) => G.push({s, y: s.year, i, p: g.p, tier: g.tier, reg: g.tier === 'NONE', h: g.h, a: g.a, hs: g.hs, as: g.as_, win: g.win,
  hm: mgrOf(s, g.h), am: mgrOf(s, g.a), comb: g.hs + g.as_, margin: Math.abs(g.hs - g.as_)})));
const gameLink = g => `#/game/${g.y}/${g.i}`;
// The game a team (number) or manager (id) played in a given week of a season, for "tap for the box score" links.
// wk is an NFL week unless `period` is set (matchup records store the matchup period: a two-week playoff round is one period).
function gameAt(y, wk, who, period) {
  const s = SY(y); if (!s || !wk || who == null) return null;
  const tm = typeof who === 'number';
  return G.find(g => g.s === s && (period ? g.p === +wk : weeksOf(s, g.p).includes(+wk)) && (tm ? g.h === who || g.a === who : g.hm === who || g.am === who)) || null;
}
const gameA = (g, html) => g ? `<a href="${gameLink(g)}">${html}</a>` : html;
// the game behind a record entry (single games and player weeks; not streaks, totals or roster moves)
const entryGame = e => e && e.tid != null && !e.add && !e.gave ? gameAt(e.y, e.wk, e.tid, !!e.score) : null;
// the game a badge or milestone was earned in
const earnedGame = e => e && e.wk ? gameAt(e.y, e.wk, e.tid != null ? e.tid : e.m) : null;
function gameCard(g, tag) {
  const s = g.s, hw = g.win === 'HOME', aw = g.win === 'AWAY';
  const side = (tid, sc, w) => `<div class="gs ${w ? 'w' : ''}" style="--tc:${tcolor(s, tid)}">${tlogo(s, tid, 26)}<span class="gn"><span>${esc(team(s, tid).name)}</span><span class="sub">${esc(mname(mgrOf(s, tid)))}</span></span><b>${f2(sc)}</b></div>`;
  return `<a class="game" href="${gameLink(g)}">${tag ? `<span class="tag">${tag}</span>` : ''}${side(g.h, g.hs, hw)}${side(g.a, g.as, aw)}</a>`;
}
// record entry -> description of who/when
function entryWho(e) {
  const s = e.y ? SY(e.y) : null;
  let who = e.tid != null && s ? tchip(s, e.tid) : mchip(e.m);
  if (e.pi != null) who = pchip(e.pi, ` · ${esc(mname(e.m))}`);
  return who;
}
// ' wk 7', or ' · Semifinal' for a matchup record set in the playoffs (those store the round, not an NFL week)
function wkTxt(e, word = 'wk') {
  if (!e.wk) return '';
  const es = e.y ? SY(e.y) : null;
  return e.score && es && e.wk > es.regPeriods ? ' · ' + periodLabel(es, e.wk, 'WINNERS_BRACKET') : ` ${word} ${e.wk}`;
}
// rating history is kept per matchup period: name playoff rounds instead of calling them a week
// m (optional): whose rating it is, so a Toilet Bowl week is not named as a playoff round
function eloWhen(y, p, m) { const es = SY(y); if (!es || p <= es.regPeriods) return 'week ' + p; const g = m != null ? gameAt(y, p, m, true) : null; return m == null ? periodLabel(es, p, 'WINNERS_BRACKET') : g ? periodLabel(es, p, g.tier, g) : 'week ' + p; }
function entryWhen(e) {
  const parts = [];
  if (e.y) parts.push(e.y);
  // matchup records store the matchup period; in the playoffs that is a round, not a week number
  const es = e.y ? SY(e.y) : null;
  if (e.wk) parts.push(e.score && es && e.wk > es.regPeriods ? periodLabel(es, e.wk, 'WINNERS_BRACKET') : 'wk ' + e.wk);
  let t = parts.join(' · ');
  if (e.opp) t += ` vs ${esc(mname(e.opp))}`;
  if (e.score) t += ` (${f2(e.score[0])}–${f2(e.score[1])})`;
  if (e.pick) t += ` · pick ${e.pick[0]}.${e.pick[1]}`;
  return t;
}
const fmtRec = (r, v) => r.fmt === 'pct' ? p3(v) : r.fmt === 'neg' ? f2(-v) : /^pts/.test(r.unit || '') ? f2(v) : (Math.abs(v) >= 100 && Number.isInteger(v) ? f0(v) : (Number.isInteger(v) ? v : f2(v)));
// unit with the right number (1 win, 2 wins); records nobody wants to hold
const unitOf = (r, v) => Math.abs(v) === 1 ? ({losses: 'loss'}[r.unit] || r.unit.replace(/s$/, '')) : r.unit;
const DUBIOUS = /loss|losing|low scores|left on bench|bench points|bench week|interceptions|fumbles|drought|bottom-half|opponent|last-place/i;
const dubious = r => DUBIOUS.test(r.name);
const RECS = Object.fromEntries(X.records.map(r => [r.id, r]));
const BADGES = Object.fromEntries(X.badges.map(b => [b.id, b]));
const CATS = [['reigns', 'Reigns'], ['career', 'All-time'], ['season', 'Season'], ['matchup', 'Matchup'], ['player', 'Players'], ['stats', 'NFL stats'], ['draft', 'Draft & moves'], ['streaks', 'Streaks & droughts'], ['milestones', 'Milestones']];

// ---------------------------------------------------------------- router
// Big screens zoom the whole page (theme.css). Mouse positions and getBoundingClientRect() then come
// in screen pixels, page layout in CSS pixels: divide the first by this to get the second.
function zoomOf() {   // measured, not read from the CSS: browsers differ in whether getBoundingClientRect() includes zoom
  const b = document.body, w = b && b.offsetWidth; if (!w) return 1;
  const z = b.getBoundingClientRect().width / w; return z > 0.5 && z < 4 ? z : 1;
}
const PAGES = {};
const TITLES = {};
// Scroll: a new page starts at the top; a dropdown or tab on the same page keeps your place;
// the browser's back/forward buttons return to where you were.
const SCROLL = {};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // opening in a new tab or window: this page does not move
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const same = a.getAttribute('href') === (location.hash || '#/') || (a.getAttribute('href') === '#/' && location.hash === '#');
  if (same) {   // already on that page: no navigation will happen, so tidy up here
    closeMenu(); closeSearch(); scrollToPart(a.dataset.to); return;
  }
  render.to = a.dataset.to || null;   // data-to="id": land on that part of the new page
  render.nav = true; if (a.closest('.tabs') && !a.closest('.tabs.pin')) render.keep = true;   // pinned page tabs open the new tab from its top
});
function render() {
  const h = (render.route || location.hash).replace(/^#\/?/, '');   // render.route: set by the tests to draw a page without navigating
  // Route parts are only ever ids, years and short keys. Anything else (a mistyped or hostile
  // address) is dropped, so nothing from the address bar can reach the page as markup.
  let parts = [];
  try { parts = h.split('/').filter(Boolean).map(decodeURIComponent).map(p => /^[\w.-]+$/.test(p) ? p : ''); } catch (e) {}
  const key = parts[0] || 'home';
  const fn = PAGES[key] || (() => notFound('Page'));
  // inPlace: the same page drawn again (a tab or dropdown choice, or fresh live numbers): nothing the
  // reader has open or scrolled sideways may move
  const inPlace = !!render.keep && key === render.key, sx = {};
  if (inPlace) document.querySelectorAll('#main .nfl, #main .tw, #main .champs').forEach((n, i) => { if (n.scrollLeft) sx[n.className.split(' ')[0] + i] = n.scrollLeft; });
  render.key = key;   // set before the page is built, so the page knows where it is (the Live page's refresh pace)
  document.body.classList.toggle('tv', key === 'live' && parts[1] === 'tv');   // TV mode: the live board alone on the screen
  const y = inPlace ? scrollY : !render.nav && SCROLL[location.hash] != null ? SCROLL[location.hash] : 0;
  let html;
  CH.length = 0; PCTX = '';
  render.me = me();
  try { html = fn(...parts.slice(1)); }
  catch (err) { console.error(err); html = `<div class="sec"><h2>Something went wrong</h2><p class="note">${esc(err.message)}</p><p><a href="#/">Back to home</a></p></div>`; window.__err = (window.__err || []).concat(String(err && err.stack || err)); }
  const main = $('#main');
  main.innerHTML = html;
  main.dataset.route = render.route || location.hash;
  // a new page fades in quickly (no movement); a choice on the same page (season, week, tab) and the
  // Live page's refreshes just update in place, so nothing jumps
  main.classList.remove('in'); if (!inPlace) { void main.offsetWidth; main.classList.add('in'); }
  $('#backbtn').hidden = key === 'home';
  if (!inPlace) closeSearch();
  try { drawCharts(); drawBrackets(); markScroll(); tagLook(); const pin = main.querySelector('.tabs.pin'); document.documentElement.style.setProperty('--pin', pin ? pin.offsetHeight + 'px' : '0px'); if (typeof fillPlayerNews === 'function') fillPlayerNews(); } catch (err) { console.error(err); window.__err = (window.__err || []).concat(String(err && err.stack || err)); }
  document.querySelectorAll('.bnav a').forEach(a => a.classList.toggle('on', (a.dataset.k || '').split(' ').includes(key)));
  if (typeof updateTicker === 'function') updateTicker(key);   // the moving bar at the bottom of the Live tab
  const sk = SIDE_KEY[key] || key; document.querySelectorAll('#side a').forEach(a => a.classList.toggle('on', a.dataset.k === sk));
  // keep the chosen tab in view when a tab row is wider than the screen
  document.querySelectorAll('.tabs').forEach(n => { const on = n.querySelector('.on'); if (on) n.scrollLeft = on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; });
  $('#ptitle').textContent = TITLES[key] || '';
  document.title = (TITLES[key] ? TITLES[key] + ' · ' : '') + (D.siteName || 'League history');
  if (!inPlace) { closeMenu(); if (typeof closeShare === 'function') closeShare(); }
  else document.querySelectorAll('#main .nfl, #main .tw, #main .champs').forEach((n, i) => { const v = sx[n.className.split(' ')[0] + i]; if (v) n.scrollLeft = v; });
  window.scrollTo(0, y);
  if (render.to) scrollToPart(render.to, true);
  SCROLL[location.hash] = scrollY;
  render.nav = render.keep = false; render.to = null;
}
// tables wider than the screen fade out on the side that has more to scroll to
function markScroll() {
  document.querySelectorAll('.tw').forEach(t => {
    const tb = t.querySelector('table'); t.classList.remove('fit');
    const wide = t.scrollWidth - t.clientWidth > 4;
    t.classList.toggle('fit', !wide && !!tb && !(tb.classList.contains('stack') && innerWidth <= 640));   // fits: its header can stick to the top of the screen
    t.classList.toggle('mr', t.scrollWidth - t.clientWidth - t.scrollLeft > 4);
    // wide table: keep the name column in view while the numbers scroll
    if (tb && !tb.dataset.st && wide && !tb.classList.contains('grid')) {
      tb.dataset.st = 1;
      const hs = [...tb.querySelectorAll('thead th')], i = hs.findIndex(h => h.classList.contains('l'));
      if (i >= 0 && i < 2 && hs.length > 3) { t.classList.add('stick'); tb.querySelectorAll('tr').forEach(r => r.children[i] && r.children[i].classList.add('st')); }
    }
  });
}
document.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('tw')) e.target.classList.toggle('mr', e.target.scrollWidth - e.target.clientWidth - e.target.scrollLeft > 4); }, true);
addEventListener('resize', markScroll);
// the sidebar entry to light up for pages that are not a section of their own
const SIDE_KEY = {team: 'season', game: 'games', player: 'players', manager: 'managers', record: 'records', preview: 'games', redraft: 'draft'};
function closeMenu() { document.body.classList.remove('menu'); }
// remember where the page being left was scrolled to, then draw the new one
addEventListener('hashchange', e => { if (e.oldURL) SCROLL[new URL(e.oldURL).hash] = scrollY; render.depth = Math.max(0, (render.depth || 0) + (render.nav ? 1 : -1)); render(); });
// header back button: back through this visit's pages, or home when there is nowhere to go back to
// scroll to a named part of the page (below the sticky header), or to the top
function scrollToPart(id, instant) {
  const el = id && document.getElementById(id), top = el ? Math.max(0, el.getBoundingClientRect().top + scrollY - ($('.top').offsetHeight + 10) * zoomOf()) : 0;
  window.scrollTo({top, behavior: instant ? 'auto' : 'smooth'});
}
function goBack() { if (render.depth > 0) history.back(); else go('#/'); }

// ---------------------------------------------------------------- "my team" (remembered on this device only)
function me() { try { const m = localStorage.getItem('bbl-me'); return X.managers[m] ? m : null; } catch (e) { return null; } }
function setMe(m) { try { if (m) localStorage.setItem('bbl-me', m); else localStorage.removeItem('bbl-me'); } catch (e) {} render.keep = true; render(); }

// ---------------------------------------------------------------- search (players, teams, managers, pages)
let SIDX = null;
const sNorm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '');
function searchIndex() {
  if (SIDX) return SIDX; SIDX = [];
  const put = (t, k, h, i) => SIDX.push({t, k, h, i, n: sNorm(t), c: sNorm(t).replace(/ /g, '')});
  mids.forEach(m => put(mname(m), 'Manager', '#/manager/' + m, () => mlogo(m, 30)));
  const seen = {};
  S.slice().reverse().forEach(s => s.teams.forEach(t => { const k = t.name.toLowerCase() + '|' + t.owner; if (seen[k]) seen[k].yrs.push(s.year); else seen[k] = {t, s, yrs: [s.year]}; }));
  Object.values(seen).forEach(x => put(x.t.name, `Team · ${mname(x.t.owner)} · ${x.yrs.slice().reverse().join(', ')}`, `#/team/${x.s.year}/${x.t.id}`, () => tlogo(x.s, x.t.id, 30)));
  PL.forEach((p, pi) => { if (p && p[0] && p[0] !== 'Unknown player') put(p[0], [p[1], p[2]].filter(Boolean).join(' · ') || 'Player', '#/player/' + pi, () => headshot(pi, 30)); });
  SECTIONS.forEach(([h, icn, t]) => put(t, 'Page', h, () => `<span class="av" style="--s:30px">${ic(icn)}</span>`));
  return SIDX;
}
function runSearch(q) {
  const n = sNorm(q).trim(), c = n.replace(/ /g, ''), out = $('#qres');
  if (!c) { out.innerHTML = '<p class="note">Type a player, team or manager.</p>'; return; }
  const hits = searchIndex().map(x => x.n.startsWith(n) ? [0, x] : x.n.includes(' ' + n) ? [1, x] : x.n.includes(n) || x.c.includes(c) ? [2, x] : null).filter(Boolean)
    .sort((a, b) => a[0] - b[0] || a[1].t.localeCompare(b[1].t)).slice(0, 25);
  out.innerHTML = hits.length ? `<div class="list">${hits.map(([, x]) => `<a class="li sr" href="${x.h}">${x.i()}<span class="ct"><b>${esc(x.t)}</b><span class="sub">${esc(x.k)}</span></span></a>`).join('')}</div>` : '<p class="note">No matches.</p>';
}
function openSearch() { closeMenu(); document.body.classList.add('searching'); const q = $('#q'); q.value = ''; runSearch(''); q.focus(); }
function closeSearch() { document.body.classList.remove('searching'); }
