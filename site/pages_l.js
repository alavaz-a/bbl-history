// ================================================================ LIVE: scores straight from ESPN while games are on
// The league is public on ESPN and ESPN's API allows this site's address, so the browser reads the
// league itself: the Live page, TV mode, the Sync button and the alerts need no rebuild. The saved
// data (s.upcoming, s.preview) is the fallback: offline, ESPN down, or the tests (file://, where a
// fixture can stand in: window.__LIVE_FIXTURE = {league, nfl}).
const NFL_AB = {1: 'ATL', 2: 'BUF', 3: 'CHI', 4: 'CIN', 5: 'CLE', 6: 'DAL', 7: 'DEN', 8: 'DET', 9: 'GB', 10: 'TEN', 11: 'IND', 12: 'KC', 13: 'LV', 14: 'LAR', 15: 'MIA', 16: 'MIN', 17: 'NE',
  18: 'NO', 19: 'NYG', 20: 'NYJ', 21: 'PHI', 22: 'ARI', 23: 'PIT', 24: 'LAC', 25: 'SF', 26: 'SEA', 27: 'TB', 28: 'WSH', 29: 'CAR', 30: 'JAX', 33: 'BAL', 34: 'HOU'};
const POS_ID = {1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K', 16: 'D/ST'};
// a player's stat line from ESPN's stat ids (same as line_of in build_data.py)
const LINE = [['3', 'passing yard', 'passing yards'], ['4', 'passing touchdown', 'passing touchdowns'], ['20', 'interception', 'interceptions'], ['24', 'rushing yard', 'rushing yards'], ['25', 'rushing touchdown', 'rushing touchdowns'],
  ['53', 'catch', 'catches'], ['42', 'receiving yard', 'receiving yards'], ['43', 'receiving touchdown', 'receiving touchdowns'], ['72', 'fumble lost', 'fumbles lost']];
const statLab = (v, one, many) => { v = Number.isInteger(+v) ? +v : +(+v).toFixed(1); return `${v} ${v === 1 ? one : many}`; };
function lineOf(st, pos) {   // short ESPN-style line, the same as build_data.py line_of
  st = st || {}; const n = k => +st[k] || 0, c = (v, lab) => !Math.round(v) ? '' : Math.round(v) === 1 ? lab : `${Math.round(v)} ${lab}`;
  if (pos === 'K' && (st['84'] || st['87'])) return `${n('83')}/${n('84')} FG, ${n('86')}/${n('87')} XP`;
  if (pos === 'D/ST') return [c(n('99'), 'SACK'), c(n('95'), 'INT'), c(n('96'), 'FR'), c(n('105'), 'TD'), '120' in st ? `${n('120')} PA` : ''].filter(Boolean).map(x => x.replace(/ /g, '\u00a0')).join(', ');
  const parts = pos === 'QB' ? [n('3') ? `${Math.round(n('3'))} YDS` : '', c(n('4'), 'TD'), c(n('20'), 'INT'), Math.abs(n('24')) >= 10 ? `${Math.round(n('24'))} RUSH YDS` : '', c(n('25'), 'RUSH TD'), c(n('72'), 'FUM')]
    : [n('53') ? `${n('53')} REC` : '', n('24') + n('42') ? `${Math.round(n('24') + n('42'))} YDS` : '', c(n('25') + n('43'), 'TD'), c(n('72'), 'FUM')];
  return parts.filter(Boolean).map(x => x.replace(/ /g, '\u00a0')).join(', ');   // a number never splits from its label
}
const PLX = {}; PL.forEach((p, i) => { if (p[3]) PLX[p[3]] = i; });
const LIVE = {games: null, nfl: null, events: [], at: 0, err: '', busy: false, timer: 0, snap: null, said: {}, plays: [], swings: [], ptsPrev: null, rzPrev: null, tkI: 0, tkSeen: null, tkTimer: 0};
// the season whose games can be live: the newest one, while it is not finished
const liveSeason = () => latest.champ || !latest.leagueId ? null : latest;
// ESPN's projections as the site was built, before any live update: "before kickoff" numbers and upset alerts
const PRE = {}; (latest.upcoming || []).forEach(u => { PRE[u.p + ':' + u.h] = winChance(u.hp, u.ap); });

async function getJSON(url, headers) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(url, {headers, cache: 'no-store', signal: ctl.signal}); if (!r.ok) throw new Error('ESPN answered ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
// Read ESPN now; true when fresh data arrived. Data use (compressed): league status <1 KB, NFL
// scoreboard ~22 KB, league ~85 KB. The league is downloaded only when a score can have changed:
// an NFL game is in progress, a new week began, or a game started or ended in the last few
// refreshes (ESPN's fantasy totals settle a little after the NFL feed). force = the Sync button.
// A refresh already under way is shared, not started twice.
function liveFetch(force) {
  if (LIVE.pend) return force ? LIVE.pend.then(() => liveFetch(true)) : LIVE.pend;   // Sync during a routine refresh: wait for it, then do the full one
  const b = document.getElementById('syncbtn'); if (b) b.classList.add('spin');   // the header button turns while ESPN is being read
  LIVE.pend = liveFetch1(force).finally(() => { LIVE.pend = null; if (b) b.classList.remove('spin'); });
  return LIVE.pend;
}
// a saved answer from ESPN in place of the network (tests, screenshots): {league, nfl, fa: the six free agent lists}
function liveFixture(F) {
  const s = liveSeason(); if (!s) return;
  if (F.fa) LIVE.fa = {wk: F.league.scoringPeriodId, sig: '', at: Date.now(), list: faParse(F.fa, s.year, F.league.scoringPeriodId)};
  liveApply(F.league, F.nfl);
}
async function liveFetch1(force) {
  const s = liveSeason(); if (!s) return false;
  if (window.__LIVE_FIXTURE) { liveFixture(window.__LIVE_FIXTURE); return true; }
  if (location.protocol !== 'https:' && !window.__LIVE_NET) return false;   // __LIVE_NET: tests/live_test.py, with a stand-in for ESPN
  LIVE.tried = Date.now();
  try {
    const base = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${s.year}/segments/0/leagues/${s.leagueId}`;
    const st = await getJSON(base + '?view=mStatus');   // which matchup period and NFL week are in play
    const per = st.status.currentMatchupPeriod, sp = st.scoringPeriodId;
    // the NFL week that matches the fantasy week (the default scoreboard moves on to the next week early)
    const nfl = await getJSON(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${sp}&dates=${s.year}`).catch(() => null);
    const n = nfl && parseNfl(nfl), sig = per + ':' + (n ? n.events.map(e => e.state).join('') : '');
    if (sig !== LIVE.sig) LIVE.settle = 3;   // something started or ended: keep downloading for a few refreshes
    // the Top 5 boards also need this week's best free agents: only where the boards show (Live, TV mode), once a game has kicked off
    const wantFa = render.key === 'live' && !!n && n.events.some(e => e.state !== 'pre');
    if (!force && LIVE.games && n && sig === LIVE.sig && !(LIVE.settle > 0) && !n.events.some(e => e.state === 'in')) {   // no score can have changed
      if (wantFa && !(LIVE.fa && LIVE.fa.wk === sp)) await faFetch(base, s.year, sp, sig);
      LIVE.nfl = n.by; LIVE.events = n.events; LIVE.at = Date.now(); LIVE.err = ''; liveNav(); return true;
    }
    const [lg] = await Promise.all([getJSON(`${base}?view=mMatchupScore&view=mBoxscore&view=mScoreboard&scoringPeriodId=${sp}`, {'x-fantasy-filter': JSON.stringify({schedule: {filterMatchupPeriodIds: {value: [per]}}})}),
      wantFa ? faFetch(base, s.year, sp, sig, force) : null]);
    lg.status = st.status; lg.scoringPeriodId = sp;
    LIVE.sig = sig; LIVE.settle = (LIVE.settle || 0) - 1;
    liveApply(lg, nfl); LIVE.err = ''; return true;
  } catch (e) { LIVE.err = 'ESPN could not be reached'; return false; }
}
// This week's best free agents, for the Top 5 boards: the five highest scorers at each position that
// no team in the league has (ESPN's FREEAGENT and WAIVERS), in the league's scoring. Six small
// requests, ~95 KB compressed together, so: every 5 minutes at most (15 with data saver), or at once
// when an NFL game starts or ends, or on Sync. A failure keeps the last list; the boards work without it.
const FA_SLOT = {QB: 0, RB: 2, WR: 4, TE: 6, K: 17, 'D/ST': 16};
async function faFetch(base, year, sp, sig, force) {
  const f = LIVE.fa, every = saver() ? 15 * 60e3 : 5 * 60e3;
  if (!force && f && f.wk === sp && f.sig === sig && Date.now() - f.at < every) return;
  try {
    const lists = await Promise.all(Object.values(FA_SLOT).map(sl => getJSON(`${base}?view=kona_player_info&scoringPeriodId=${sp}`, {'x-fantasy-filter': JSON.stringify({players: {
      filterStatus: {value: ['FREEAGENT', 'WAIVERS']}, filterSlotIds: {value: [sl]}, limit: 5,
      sortAppliedStatTotalForScoringPeriodId: {sortAsc: false, sortPriority: 1, value: sp}, filterStatsForCurrentSeasonScoringPeriodId: {value: [sp]}}})})));
    LIVE.fa = {wk: sp, sig, at: Date.now(), list: faParse(lists, year, sp)};
  } catch (e) {}
}
function faParse(lists, year, sp) {
  return lists.flatMap(d => (d && d.players || []).map(e => {
    const pl = e.player || {}, pos = POS_ID[pl.defaultPositionId] || '';
    const f = src => (pl.stats || []).find(z => z.scoringPeriodId === sp && z.statSourceId === src && z.statSplitTypeId === 1 && z.seasonId === year), a = f(0), pr = f(1);
    return {id: pl.id, pi: PLX[pl.id], name: pl.fullName || '?', pos, pro: pl.proTeamId, slot: null, fa: 1, pts: a ? a.appliedTotal || 0 : 0, proj: pr ? pr.appliedTotal : null, line: a ? lineOf(a.stats, pos) : ''};
  })).filter(p => p.id != null && p.pos);
}
// ESPN's red zone flag can lag the ball: when the field position is given ("MIA 14"), it must be
// the other team's side, 20 yards or closer
function inRedZone(sit, ab) {
  if (!sit.isRedZone) return false;
  const m = /^([A-Z]{2,3})\s+(\d+)$/.exec(String(sit.possessionText || '').trim());
  return !m || (m[1] !== ab && +m[2] <= 20);
}
function parseNfl(d) {
  const out = {}, events = [];
  (d && d.events || []).forEach(e => {
    const c = e.competitions && e.competitions[0]; if (!c) return;
    const st = c.status || e.status || {}, ty = st.type || {}, q = st.period || 0, clk = st.clock || 0;
    if (/POSTPONED|CANCELED/.test(ty.name || '')) return;   // not played this week: its players have no game (ESPN marks these 'post', which would read as Final 0-0)
    const frac = ty.state === 'post' ? 1 : ty.state === 'in' ? q > 4 ? 0.97 : Math.min(1, Math.max(0, ((Math.min(q, 4) - 1) * 900 + (900 - Math.min(900, clk))) / 3600)) : 0;
    const cs = c.competitors || [], sit = c.situation || {};
    // forecast for games not started yet (ESPN gives temperature and conditions; indoor stadiums are domes)
    const w = e.weather || c.weather, wx = c.venue && c.venue.indoor ? 'Dome' : w && w.temperature != null ? `${w.temperature}° ${w.displayValue && !/^\d+$/.test(w.displayValue) ? w.displayValue : ''}`.trim() : '';
    cs.forEach(t => { const o = cs.find(z => z !== t) || {team: {}};
      out[+t.team.id] = {state: ty.state, detail: ty.shortDetail || '', frac, ab: t.team.abbreviation, opp: o.team.abbreviation, home: t.homeAway === 'home', sc: t.score, osc: o.score, at: e.date, poss: sit.possession === t.team.id, rz: inRedZone(sit, t.team.abbreviation), wx, dd: sit.possession === t.team.id ? sit.downDistanceText || sit.shortDownDistanceText || '' : ''}; });
    const hm = cs.find(t => t.homeAway === 'home') || cs[0], aw = cs.find(t => t !== hm);
    if (hm && aw) events.push({state: ty.state, detail: ty.shortDetail || '', at: e.date, h: hm.team.abbreviation, a: aw.team.abbreviation, hs: hm.score, as: aw.score, wx});
  });
  return {by: out, events};
}
function liveApply(lg, nfl) {
  const s = liveSeason(); if (!s || !lg || !lg.schedule) return;
  const per = lg.status && lg.status.currentMatchupPeriod || Math.max(...lg.schedule.map(m => m.matchupPeriodId)), sp = lg.scoringPeriodId;
  const side = x => {
    const ros = ((x.rosterForCurrentScoringPeriod || {}).entries || []).map(e => {
      const pe = e.playerPoolEntry || {}, pl = pe.player || {}, st = pl.stats || [];
      const f = src => st.find(z => z.scoringPeriodId === sp && z.statSourceId === src && z.statSplitTypeId === 1), a = f(0), pr = f(1);
      return {id: pl.id, pi: PLX[pl.id], name: pl.fullName || '?', pos: POS_ID[pl.defaultPositionId] || '', pro: pl.proTeamId, slot: e.lineupSlotId,
        pts: a ? a.appliedTotal : pe.appliedStatTotal || 0, proj: pr ? pr.appliedTotal : null, inj: pl.injuryStatus, line: a ? lineOf(a.stats, POS_ID[pl.defaultPositionId]) : '', st: a && a.stats || null,
        pb: a && a.appliedStats ? Object.entries(a.appliedStats).filter(([, v]) => Math.round(v * 100)).map(([k, v]) => [+k, +((a.stats || {})[k] || 0), +(+v).toFixed(2)]) : null};
    });
    return {tid: x.teamId, proj0: x.totalProjectedPoints, pts: x.totalPointsLive != null ? x.totalPointsLive : x.totalPoints || 0, proj: x.totalProjectedPointsLive != null ? x.totalProjectedPointsLive : x.totalProjectedPoints, ros};
  };
  const games = lg.schedule.filter(m => m.matchupPeriodId === per && m.home && m.away && s.teams.some(t => t.id === m.home.teamId))
    .map(m => ({p: per, wk: sp, tier: m.playoffTierType || 'NONE', win: m.winner, H: side(m.home), A: side(m.away)}));
  games.forEach(g => { const k = g.p + ':' + g.H.tid, c = winChance(g.H.proj0, g.A.proj0); if (c != null) PRE[k] = c; });   // ESPN's pre-game projection
  logPlays(games);
  LIVE.games = games;
  // teams with no game this week (a playoff bye): their players still count on the Top 5 boards
  LIVE.idle = lg.schedule.filter(m => m.matchupPeriodId === per && !(m.home && m.away)).map(m => m.home || m.away).filter(x => x && s.teams.some(t => t.id === x.teamId)).map(side);
  if (nfl) { const n = parseNfl(nfl); LIVE.nfl = n.by; LIVE.events = n.events; }
  LIVE.at = Date.now();
  liveMerge(s);
  liveAlerts();
  liveNav();
}
// put the fresh numbers into the saved season, so the home page, previews and Gamecenter show them too
function liveMerge(s) {
  (LIVE.games || []).forEach(g => {
    const u = (s.upcoming || []).find(z => z.p === g.p && z.h === g.H.tid && z.a === g.A.tid); if (!u) return;
    const on = liveStarted(g);
    u.hp = g.H.proj != null ? +(+g.H.proj).toFixed(2) : u.hp; u.ap = g.A.proj != null ? +(+g.A.proj).toFixed(2) : u.ap;
    if (on) { u.hl = +(+g.H.pts).toFixed(2); u.al = +(+g.A.pts).toFixed(2); }
    [g.H, g.A].forEach(t => { const rows = s.preview && s.preview[g.wk] && s.preview[g.wk][t.tid]; if (!rows) return;
      rows.forEach(r => { const p = t.ros.find(z => z.pi === r[0]); if (!p) return; if (p.proj != null) r[3] = +p.proj.toFixed(2); if (pState(p) !== 'pre' && (p.pts || pState(p) !== 'none')) r[2] = +(+p.pts).toFixed(2); }); });
  });
}
// The games to show: ESPN's when we have them, otherwise the saved week in play
function liveGames() {
  if (LIVE.games) return LIVE.games;
  const s = liveSeason(); if (!s || !(s.upcoming || []).length) return [];
  const p = Math.min(...s.upcoming.map(u => u.p)), wks = weeksOf(s, p), wk = wks.find(w => s.preview && s.preview[w]);
  const ros = tid => (wk != null && s.preview[wk][tid] || []).map(r => ({pi: r[0], id: PL[r[0]] && PL[r[0]][3], name: pn(r[0]), pos: ppos(r[0]), pro: null, slot: r[1], pts: r[2] || 0, proj: r[3]}));
  return s.upcoming.filter(u => u.p === p).map(u => ({p, wk: wk || wks[0], tier: u.tier, win: 'UNDECIDED', saved: true,
    H: {tid: u.h, pts: u.hl || 0, proj: u.hp, ros: ros(u.h)}, A: {tid: u.a, pts: u.al || 0, proj: u.ap, ros: ros(u.a)}}));
}
// a player's NFL game: none (no data), bye, pre, in, post
function pGame(p) { return LIVE.nfl && p.pro != null ? LIVE.nfl[p.pro] || null : null; }
function pState(p) { if (!LIVE.nfl || p.pro == null) return 'none'; const g = LIVE.nfl[p.pro]; return g ? g.state : p.pro ? 'bye' : 'none'; }
const starters = t => t.ros.filter(p => !isBench(p.slot));
// projected points still to come from a player (their projection times the share of their game left)
function pLeft(p) {
  if (p.proj == null) return 0;
  const st = pState(p), g = pGame(p);
  if (st === 'post' || st === 'bye') return 0;
  if (st === 'in') return Math.max(0, p.proj * (1 - g.frac));
  if (st === 'pre') return p.proj;
  return p.pts ? Math.max(0, p.proj - p.pts) : p.proj;   // no NFL data: what is left of the projection
}
const liveStarted = g => [g.H, g.A].some(t => t.pts > 0 || t.ros.some(p => ['in', 'post'].includes(pState(p))));
const liveOver = g => g.win && g.win !== 'UNDECIDED' || (LIVE.nfl && [g.H, g.A].every(t => starters(t).length && starters(t).every(p => ['post', 'bye'].includes(pState(p)))) && liveStarted(g));
function normCdf(z) { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), x = z / Math.SQRT2;
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -erf : erf)); }
// home team's live win chance: the live projection gap against the spread still left to play
// Home team's live win chance, by simulating what each starter still has to play. Fantasy points are
// skewed: a running back or receiver can't really go below zero but can break a long one, so their
// remaining points are drawn from a gamma curve (never negative, long upside tail); kickers and
// defenses can lose points, so theirs are a bell curve that may dip a little below zero. Each player's
// spread is k·√(points left), with k set so a whole lineup varies by the ±sd measured from past weeks
// (X.projSpread). 4,000 runs with a fixed seed: the same scores always give the same number.
const _lc = {};
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gammaDraw(k, rnd, nrm) {   // Marsaglia-Tsang, mean k, scale 1
  if (k < 1) return gammaDraw(k + 1, rnd, nrm) * Math.pow(rnd() || 1e-9, 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = nrm(); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = rnd(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}
function liveChance(g) {
  if (liveOver(g)) return g.H.pts > g.A.pts ? 1 : g.H.pts < g.A.pts ? 0 : 0.5;
  const sd = (X.projSpread || {}).sd; if (!sd) return null;
  const left = t => starters(t).map(p => ({m: pLeft(p), neg: p.pos === 'K' || p.pos === 'D/ST'})).filter(x => x.m > 0.05);
  const full = t => starters(t).reduce((a, p) => a + (p.proj || 0), 0);
  const LH = left(g.H), LA = left(g.A);
  if (!LH.length && !LA.length) return g.H.pts > g.A.pts ? 0.99 : g.H.pts < g.A.pts ? 0.01 : 0.5;
  const key = [g.H.pts, g.A.pts, ...LH.map(x => x.m.toFixed(2)), '|', ...LA.map(x => x.m.toFixed(2))].join(',');
  if (_lc[key] != null) return _lc[key];
  if ((_lc.n = (_lc.n || 0) + 1) > 400) { for (const z in _lc) delete _lc[z]; }   // a screen left on all day: start the cache over
  const k = sd / Math.sqrt(Math.max(60, (full(g.H) + full(g.A)) / 2));   // per-player spread factor
  const rnd = mulberry(hashStr(key)), nrm = () => { const u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const draw = x => { const s = k * Math.sqrt(x.m); if (x.neg) return Math.max(-5, x.m + s * nrm()); const shape = (x.m / s) ** 2; return gammaDraw(shape, rnd, nrm) * (s * s / x.m); };
  let win = 0; const N = 4000;
  for (let i = 0; i < N; i++) {
    let h = g.H.pts, a = g.A.pts;
    for (const x of LH) h += draw(x);
    for (const x of LA) a += draw(x);
    win += h > a ? 1 : h === a ? 0.5 : 0;
  }
  return (_lc[key] = Math.min(0.99, Math.max(0.01, win / N)));
}
const counts = t => { const c = {pre: 0, in: 0, post: 0}; starters(t).forEach(p => { const st = pState(p); if (st in c) c[st]++; }); return c; };

// ---- alerts: lead changes, big games, upsets, finals (only while the site is open)
const alertsOn = () => { try { return localStorage.getItem('bbl-alerts') !== 'off'; } catch (e) { return true; } };
function toggleAlerts() { try { localStorage.setItem('bbl-alerts', alertsOn() ? 'off' : 'on'); } catch (e) {} render.keep = true; render(); }
function toast(html, kind = '') {
  let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = html; box.appendChild(t);
  if (kind === 'rz' && navigator.vibrate) try { navigator.vibrate([60, 40, 60]); } catch (e) {}   // a short buzz for red zone alerts (Android; iPhones do not allow it)
  // swipe sideways to dismiss (finger or mouse); a short drag snaps back, and a swipe is not a tap on the link
  let x0 = null, dx = 0;
  t.addEventListener('pointerdown', e => { x0 = e.clientX; dx = 0; t.style.transition = 'none'; });
  t.addEventListener('pointermove', e => { if (x0 == null) return; dx = (e.clientX - x0) / zoomOf(); if (Math.abs(dx) > 8 && !t.hasPointerCapture(e.pointerId)) try { t.setPointerCapture(e.pointerId); } catch (er) {} t.style.transform = `translateX(${dx}px)`; t.style.opacity = String(Math.max(0.15, 1 - Math.abs(dx) / 220)); });
  const end = () => { if (x0 == null) return; x0 = null; t.style.transition = '';
    if (Math.abs(dx) > 70) { t.style.transform = `translateX(${dx > 0 ? 420 : -420}px)`; t.style.opacity = '0'; setTimeout(() => t.remove(), 260); }
    else { t.style.transform = ''; t.style.opacity = ''; } };
  t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
  t.addEventListener('click', e => { if (Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); } }, true);
  setTimeout(() => t.classList.add('out'), 7000); setTimeout(() => t.remove(), 7600);
  while (box.children.length > 4) box.firstChild.remove();
}
function liveAlerts() {
  const s = liveSeason(), games = LIVE.games || [], snap = {}; let sent = 0;
  games.forEach(g => {
    const k = g.p + ':' + g.H.tid, lead = g.H.pts > g.A.pts ? 'h' : g.A.pts > g.H.pts ? 'a' : '', wc = liveChance(g);
    snap[k] = {lead, big: new Set(g.H.ros.concat(g.A.ros).filter(p => !isBench(p.slot) && p.pts >= 30).map(p => p.id)), over: liveOver(g)};
    const was = LIVE.snap && LIVE.snap[k]; if (!was) return;
    const nm = t => esc(mname(mgrOf(s, t.tid))), sc = `${f2(g.H.pts)}–${f2(g.A.pts)}`, W = lead === 'h' ? g.H : g.A, L = lead === 'h' ? g.A : g.H;
    // each event goes to the bottom bar (always) and to a pop-up (alerts on, 3 a refresh at most)
    const say = (id, html, kind, tk) => { if (LIVE.said[id]) return; LIVE.said[id] = 1;
      if (tk) LIVE.swings.unshift({at: Date.now(), id, href: `#/live/game/${g.H.tid}`, html: tk});
      if (alertsOn() && sent < 3) { sent++; toast(`<a href="#/live/game/${g.H.tid}">${html}</a>`, kind); } };
    if (snap[k].over && !was.over) say('f' + k, `${ic('trophy')}<span><b>Final:</b> ${lead ? `${nm(W)} beats ${nm(L)}` : `${nm(g.H)} and ${nm(g.A)} tie`}, ${sc}</span>`, 'win', `<b class="gold">FINAL</b> ${lead ? `${nm(W)} beats ${nm(L)}` : `${nm(g.H)} and ${nm(g.A)} tie`}, ${sc}`);
    else if (lead && was.lead && lead !== was.lead && Math.min(g.H.pts, g.A.pts) > 10) say('l' + k + Math.floor(Date.now() / 600e3), `${ic('swap')}<span><b>Lead change:</b> ${nm(W)} goes ahead of ${nm(L)}, ${sc}</span>`, '', `<b>LEAD CHANGE</b> ${nm(W)} ahead of ${nm(L)}, ${sc}`);
    g.H.ros.concat(g.A.ros).forEach(p => { if (!isBench(p.slot) && p.pts >= 30 && !was.big.has(p.id)) say('b' + p.id + g.wk, `${ic('flame')}<span><b>${esc(p.name)}</b> has ${f2(p.pts)} points for ${nm(g.H.ros.includes(p) ? g.H : g.A)}</span>`, 'hot', `<b class="pos">30+</b> ${esc(shortName(p.name))} has ${f2(p.pts)} for ${nm(g.H.ros.includes(p) ? g.H : g.A)}`); });
    const pre = PRE[k];
    if (pre != null && wc != null && !snap[k].over) {
      if (pre < 0.3 && wc > 0.65) say('u' + k, `${ic('alert')}<span><b>Upset brewing:</b> ${nm(g.H)} (${Math.round(pre * 100)}% before kickoff) now ${Math.round(wc * 100)}% to beat ${nm(g.A)}</span>`, 'hot', `<b class="negc">UPSET WATCH</b> ${nm(g.H)} ${Math.round(pre * 100)}% → ${Math.round(wc * 100)}% vs ${nm(g.A)}`);
      if (pre > 0.7 && wc < 0.35) say('u' + k, `${ic('alert')}<span><b>Upset brewing:</b> ${nm(g.A)} (${Math.round((1 - pre) * 100)}% before kickoff) now ${Math.round((1 - wc) * 100)}% to beat ${nm(g.H)}</span>`, 'hot', `<b class="negc">UPSET WATCH</b> ${nm(g.A)} ${Math.round((1 - pre) * 100)}% → ${Math.round((1 - wc) * 100)}% vs ${nm(g.H)}`);
    }
  });
  const rz = redZone(), rzNow = new Set(rz.map(r => r.pro));
  if (LIVE.rzPrev && alertsOn()) rz.filter(r => !LIVE.rzPrev.has(r.pro)).forEach(r => { if (sent >= 3) return; sent++;
    toast(`<a href="#/live">${ic('alert')}<span><b>RED ZONE:</b> ${esc(r.ab)} ball${r.dd ? ', ' + esc(r.dd) : ''}. ${r.who.map(w => `${esc(w.p.name)} (${esc(w.m)})`).join(', ')}</span></a>`, 'rz'); });
  LIVE.rzPrev = rzNow;
  LIVE.swings = LIVE.swings.filter(x => Date.now() - x.at < 40 * 60e3).slice(0, 10);
  LIVE.snap = snap;
}

// ---- keeping up: how often to ask ESPN, and the Live tab in the menus
const nflLive = () => !!LIVE.nfl && Object.values(LIVE.nfl).some(g => g.state === 'in');
function liveNav() {
  const on = nflLive() && (LIVE.games || []).some(g => !liveOver(g));
  document.querySelectorAll('#side a[data-k="live"]').forEach(a => a.classList.toggle('hot', on));
  const b = $('#bngames'); if (!b) return;
  if (on && !b.dataset.live) { b.dataset.live = 1; b.setAttribute('href', '#/live'); b.dataset.k = 'live games game recap'; b.innerHTML = `${ic('live')}Live<i class="ldot"></i>`; }
  if (!on && b.dataset.live) { delete b.dataset.live; b.setAttribute('href', '#/games'); b.dataset.k = 'games game recap'; b.innerHTML = `${ic('football')}Games`; }
}
// How often to ask: TV mode 30 s, the Live page 60 s, elsewhere 3 min while NFL games are on;
// 5 min (Live) or 15 min otherwise. Data saver (the switch, or the phone's own setting): 3 min at best, others doubled.
const phoneSaver = () => !!(navigator.connection && navigator.connection.saveData);
const saver = () => { try { const v = localStorage.getItem('bbl-saver'); return v === 'on' ? true : v === 'off' ? false : phoneSaver(); } catch (e) { return phoneSaver(); } };   // the switch wins over the phone's setting
function toggleSaver() { try { localStorage.setItem('bbl-saver', saver() ? 'off' : 'on'); } catch (e) {} render.keep = true; render(); livePoll(); }
function pollEvery() {
  const onLive = render.key === 'live', tv = document.body.classList.contains('tv');
  const ms = nflLive() ? (tv ? 30e3 : onLive ? 60e3 : 180e3) : onLive ? 300e3 : 900e3;
  return saver() ? Math.max(180e3, ms * 2) : ms;
}
function livePoll() {
  clearTimeout(LIVE.timer);
  if (!liveSeason() || location.protocol !== 'https:') return;
  // next refresh: this page's pace counted from the last try (moving between pages never pushes it back)
  const ms = Math.max(5e3, (LIVE.tried || 0) + pollEvery() - Date.now());
  LIVE.timer = setTimeout(async () => {
    if (document.visibilityState !== 'visible') return;   // in the background: stop; coming back restarts it (liveStart)
    // fresh numbers: redraw in place the pages that show them (not while a dropdown is open)
    if (await liveFetch() && ['live', 'home', 'preview', 'team', 'games'].includes(render.key) && !(document.activeElement && document.activeElement.tagName === 'SELECT')) { render.keep = true; render(); }
    livePoll();
  }, ms);
}
function liveStart() {
  if (!liveSeason()) return;
  liveFetch().then(ok => { if (ok && ['live', 'home', 'preview'].includes(render.key)) { render.keep = true; render(); } livePoll(); });
  // opening the Live page: fresh numbers now if they are over a minute old, then its faster pace
  addEventListener('hashchange', () => setTimeout(() => {
    if (render.key === 'live' && Date.now() - LIVE.at > 60e3) liveFetch().then(ok => { if (ok && render.key === 'live') { render.keep = true; render(); } livePoll(); });
    else livePoll();
  }, 0));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return;
    if (Date.now() - LIVE.at > 60e3) liveFetch().then(ok => { if (ok && render.key === 'live') { render.keep = true; render(); } livePoll(); }); else livePoll(); });
}
// header button: newest scores from ESPN now, and a reload if a newer build of the site is out
async function syncNow() {
  const b = $('#syncbtn'); if (b) b.classList.add('spin');
  let newer = false;
  try { const v = await fetch('version.txt?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.text() : ''); newer = !!v.trim() && !!window.__BUILD && !/^__/.test(window.__BUILD) && v.trim() !== window.__BUILD; } catch (e) {}
  if (newer) { toast(`${ic('sync')}<span>A newer version of the site is out. Loading it…</span>`); setTimeout(() => location.reload(), 900); return; }
  const ok = await liveFetch(true);
  if (b) b.classList.remove('spin');
  render.keep = true; render(); livePoll();
  const t = new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'});
  toast(ok ? `${ic('sync')}<span>Synced with ESPN at ${t}. Live scores and projections are current; season stats update with the next site build.</span>`
    : liveSeason() ? `${ic('alert')}<span>${LIVE.err || 'ESPN could not be reached'}. Showing the data saved at the last site build.</span>` : `${ic('sync')}<span>The site is up to date. No games are in play.</span>`, ok ? 'win' : '');
}

// ---- RedZone-style feed: rostered starters inside the 20, and scoring plays (points jumps between refreshes)
// NFL teams with the ball inside the 20 right now, with the league's starters on them
function redZone() {
  if (!LIVE.nfl || !LIVE.games) return [];
  const s = liveSeason() || latest, out = [];
  Object.entries(LIVE.nfl).forEach(([pro, g]) => {
    if (g.state !== 'in' || !g.poss || !g.rz) return;
    const who = LIVE.games.flatMap(x => [x.H, x.A].flatMap(t => starters(t).filter(p => String(p.pro) === pro && p.pos !== 'D/ST').map(p => ({p, m: mname(mgrOf(s, t.tid))}))));
    if (who.length) out.push({pro, ab: g.ab, opp: g.opp, dd: g.dd, sc: g.sc, osc: g.osc, detail: g.detail, who});
  });
  return out;
}
// remember how many points each starter had, and log the jumps as scoring plays (newest first)
// what a player did since the last refresh, from the change in their stats: "rushing touchdown, 12 rushing yards"
function whyText(pos, d) {
  const n = k => Math.round(d[k] || 0), out = [], td = (k, kind) => { if (n(k) > 0) out.push(n(k) > 1 ? `${n(k)} ${kind} touchdowns` : `${kind} touchdown`); };
  if (pos === 'K') { if (n('83') > 0) out.push(n('83') > 1 ? `${n('83')} field goals` : 'field goal'); if (n('86') > 0) out.push(n('86') > 1 ? `${n('86')} extra points` : 'extra point'); }
  else if (pos === 'D/ST') [['99', 'sack', 'sacks'], ['95', 'interception', 'interceptions'], ['96', 'fumble recovery', 'fumble recoveries'], ['105', 'touchdown', 'touchdowns']].forEach(([k, one, many]) => { if (n(k) > 0) out.push(statLab(n(k), one, many)); });
  else {
    td('4', 'passing'); td('25', 'rushing'); td('43', 'receiving');
    if (n('53') > 0) out.push(n('53') === 1 ? `${n('42')}-yard catch` : `${n('53')} catches for ${n('42')} yards`); else if (n('42') > 0) out.push(`${n('42')} receiving yards`);
    if (n('24') > 0) out.push(`${n('24')} rushing yards`);
    if (n('3') > 0) out.push(`${n('3')} passing yards`);
  }
  return out.join(', ');
}
function logPlays(games) {
  const s = liveSeason() || latest, prev = LIVE.ptsPrev, prevSt = LIVE.stPrev || {}, now = {}, nowSt = {};
  // after a long gap (the tab was in the background) everything scored since would land as one play stamped now: start over instead
  const gap = !LIVE.ptsAt || Date.now() - LIVE.ptsAt > 4 * 60e3; LIVE.ptsAt = Date.now();
  games.forEach(g => [g.H, g.A].forEach(t => starters(t).forEach(p => {
    const k = g.wk + ':' + p.id; now[k] = p.pts; nowSt[k] = p.st || {};
    if (!gap && prev && prev[k] != null && p.pts - prev[k] >= 1.5) {
      const before = prevSt[k] || {}, d = {}; Object.keys(nowSt[k]).forEach(id => { d[id] = (+nowSt[k][id] || 0) - (+before[id] || 0); });
      LIVE.plays.unshift({at: Date.now(), name: p.name, pos: p.pos, d: p.pts - prev[k], pts: p.pts, m: mname(mgrOf(s, t.tid)), tid: g.H.tid, why: whyText(p.pos, d)});
    }
  })));
  LIVE.ptsPrev = now; LIVE.stPrev = nowSt; LIVE.plays = LIVE.plays.filter(x => Date.now() - x.at < 45 * 60e3).slice(0, 20);
}
function rzBanner() {
  const rz = redZone(); if (!rz.length) return '';
  return `<div class="rzone">${rz.map(r => `<div class="rzi"><span class="rzt">Red zone</span><span><b>${esc(r.ab)} ball${r.dd ? ' · ' + esc(r.dd) : ''}</b> <span class="sub">${esc(r.ab)} ${esc(r.sc)}–${esc(r.osc)} ${esc(r.opp)} · ${esc(r.detail)}</span><br>${r.who.map(w => `${esc(w.p.name)} <span class="sub">(${esc(w.m)})</span>`).join(', ')}</span></div>`).join('')}</div>`;
}
const playsList = () => LIVE.plays.length ? `<div class="list">${LIVE.plays.slice(0, 8).map(x => `<a class="li gl" href="#/live/game/${x.tid}"><span><b class="pos">+${f2(x.d)}</b> ${esc(x.name)}${x.why ? `: <b>${esc(x.why)}</b>` : ''} <span class="sub">${esc(x.pos)} · ${esc(x.m)} · ${f2(x.pts)} total</span></span><span class="sub">${new Date(x.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}</span></a>`).join('')}</div>` : '';
// Top 5 boards, RedZone-style: this week's five highest scorers at each position so far, out of every
// player on a league roster (bench too, tagged BN; teams on a bye included) and the best free agents
// (tagged FA). Only players whose NFL game has kicked off. Before the week's first kickoff: the five
// highest projections on league rosters instead (mode 'proj'). null when ESPN has not been read.
const BOARD_POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
function leaders(n = 5) {
  const s = liveSeason(); if (!s || !LIVE.games || !LIVE.games.length) return null;
  const wk = LIVE.games[0].wk, seen = new Set(), all = [];
  LIVE.games.flatMap(g => [g.H, g.A]).concat(LIVE.idle || []).forEach(t => t.ros.forEach(p => { if (p.id == null || seen.has(p.id)) return; seen.add(p.id); all.push({p, who: mname(mgrOf(s, t.tid)), tid: t.tid, bn: isBench(p.slot)}); }));
  if (LIVE.fa && LIVE.fa.wk === wk) LIVE.fa.list.forEach(p => { if (!seen.has(p.id)) { seen.add(p.id); all.push({p, fa: 1}); } });
  const begun = x => { const st = pState(x.p); return st === 'in' || st === 'post' || (st === 'none' && !!x.p.pts); };
  const mode = all.some(begun) ? 'pts' : 'proj', by = {};
  BOARD_POS.forEach(pos => {
    const rows = all.filter(x => x.p.pos === pos && (mode === 'pts' ? begun(x) : !x.fa && x.p.proj != null && pState(x.p) !== 'bye'))
      .map(x => ({...x, v: mode === 'pts' ? +x.p.pts || 0 : +x.p.proj})).sort((a, b) => b.v - a.v || String(a.p.name).localeCompare(String(b.p.name))).slice(0, n);
    if (rows.length) by[pos] = rows;
  });
  return Object.keys(by).length ? {mode, wk, by} : null;
}
const ownTag = x => x.fa ? '<span class="fatag" title="Free agent: on no team in the league">FA</span>' : `<span class="sub">${esc(x.who)}${x.bn ? ' <span class="bntag" title="On the bench">BN</span>' : ''}</span>`;
// the Live page's own copy of the boards (the bar's boards scroll here when tapped)
function leaderBoards(s) {
  const L = leaders(); if (!L) return '';
  const name = x => x.p.pi != null ? `<a href="#/player/${x.p.pi}/${s.year}/w${L.wk}">${esc(x.p.name)}</a>` : esc(x.p.name);
  const sub = x => { const g = pGame(x.p), st = pState(x.p); return [x.p.line || '', L.mode === 'pts' && st === 'in' && g ? `<span class="lv">${esc(clockShort(g.detail))}</span>` : ''].filter(Boolean).join(' · '); };
  const html = `<div class="ldrs" id="ldrs">${BOARD_POS.filter(pos => L.by[pos]).map(pos => `<div class="ldb"><h3>${pos}</h3>${L.by[pos].map((x, i) => `<div class="ldr${pState(x.p) === 'in' ? ' on' : ''}"><i>${i + 1}</i><span class="ldn"><span>${name(x)} ${ownTag(x)}</span>${sub(x) ? `<small>${sub(x)}</small>` : ''}</span><b>${f2(x.v)}</b></div>`).join('')}</div>`).join('')}</div>`;
  const fa = LIVE.fa && LIVE.fa.wk === L.wk;
  return sec(L.mode === 'pts' ? 'Top 5 by position' : 'Top 5 projected by position', html, L.mode === 'pts'
    ? `This week's highest scorers so far among players whose game has kicked off: every league roster, bench (BN) included${fa ? ', plus free agents (FA), the best players on no team' : ''}.${fa ? ` Free agents as of ${new Date(LIVE.fa.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}.` : ''}`
    : 'ESPN\'s highest projections on league rosters, bench (BN) included. Points and free agents take over at the first kickoff.');
}
// The bar at the bottom of the Live tab, ESPN BottomLine-style, about our league only (the game cards
// already show the fantasy scores): red zone trips, scoring plays (15 min), swings (lead changes, upsets,
// 30-point games, finals; 30 min), the Top 5 boards (one item per position, leaders()) and the real
// NFL scores of games with our starters in them.
// Phones: one item at a time, changing every 5 s (a board is wider than the bar: it slides sideways
// and stays until it has been read); a new red zone trip or score jumps to the front and
// flashes. Computers and TV mode: the scrolling crawl. Every item opens its game; a board, the boards on the Live page.
function tickerItems(s, games) {
  const now = Date.now(), out = [];
  redZone().forEach(r => out.push({key: 'rz' + r.pro + r.dd, hot: 1, href: '#/live', html: `<b class="rzb">RED ZONE</b> ${esc(r.ab)}${r.dd ? ' · ' + esc(r.dd) : ''} · ${r.who.map(w => `${esc(shortName(w.p.name))} (${esc(w.m)})`).join(', ')}`}));
  LIVE.plays.filter(x => now - x.at < 15 * 60e3).slice(0, 6).forEach(x => out.push({key: 'p' + x.at + x.name, hot: 1, href: '#/live/game/' + x.tid, html: `<b class="pos">+${f2(x.d)}</b> ${esc(shortName(x.name))}${x.why ? ' · ' + esc(x.why) : ''} (${esc(x.m)})`}));
  LIVE.swings.filter(x => now - x.at < 30 * 60e3).forEach(x => out.push({key: x.id, href: x.href, html: x.html}));
  // NFL scores for games with our starters (in play first, then finals); before kickoff, the next games
  const ours = new Set(games.flatMap(g => [g.H, g.A].flatMap(t => starters(t).map(p => LIVE.nfl && LIVE.nfl[p.pro] && LIVE.nfl[p.pro].ab))).filter(Boolean));
  const ev = LIVE.events.filter(e => ours.has(e.h) || ours.has(e.a)), on = ev.filter(e => e.state !== 'pre').sort((a, b) => (a.state === 'in' ? 0 : 1) - (b.state === 'in' ? 0 : 1));
  const L = leaders();
  if (L) BOARD_POS.filter(pos => L.by[pos]).forEach(pos => out.push({key: 'top' + pos, board: 1, href: '#/live',
    html: `<b class="tkpos">${L.mode === 'pts' ? 'TOP' : 'PROJ.'} ${pos}</b>` + L.by[pos].map((x, i) => `<span class="tke"><i>${i + 1}</i>${esc(shortName(x.p.name))} <b>${f2(x.v)}</b> ${x.fa ? '<span class="fatag">FA</span>' : `<span class="sub">${esc(x.who)}${x.bn ? ' BN' : ''}</span>`}</span>`).join('')}));
  if (!on.length) ev.filter(e => e.state === 'pre').slice(0, 4).forEach(e => out.push({key: 'k' + e.a + e.h, href: '#/live', html: `<span class="sub">Kickoff ${new Date(e.at).toLocaleString('en-US', {weekday: 'short', hour: 'numeric', minute: '2-digit'})}</span> ${esc(e.a)} @ ${esc(e.h)}`}));
  on.forEach(e => out.push({key: 'n' + e.a + e.h, href: '#/live', html: `<span class="nfls">${esc(e.a)} <b>${esc(e.as)}</b> · ${esc(e.h)} <b>${esc(e.hs)}</b></span> <span class="sub">${e.state === 'post' ? 'Final' : esc(clockShort(e.detail))}</span>`}));
  if (!out.length) games.forEach(g => out.push({key: 'g' + g.H.tid, href: '#/live/game/' + g.H.tid, html: `${esc(mname(mgrOf(s, g.H.tid)))} <b>${f2(g.H.pts)}</b> · ${esc(mname(mgrOf(s, g.A.tid)))} <b>${f2(g.A.pts)}</b>`}));
  return out;
}
const flipMode = () => innerWidth < 1100 && !document.body.classList.contains('tv');
function tkShow(flash) {
  const el = $('#ticker'), items = LIVE.tk || []; if (!el || el.hidden || !items.length || !flipMode()) return;
  const it = items[LIVE.tkI % items.length], win = el.querySelector('.tkwin');
  win.innerHTML = `<a class="tk one${flash ? ' flash' : ''}${it.board ? ' board' : ''}" href="${it.href}"${it.board ? ' onclick="return tkBoard()"' : ''}><span class="tkin">${it.html}</span></a>${items.length > 1 ? `<span class="tkn">${LIVE.tkI % items.length + 1}/${items.length}</span>` : ''}`;
  win.dataset.h = ''; LIVE.tkKey = it.key + it.html;
  // wider than the bar (a board): wait a moment, slide to its end at reading pace, wait, then the next item
  const a = win.firstChild, inn = a.firstChild, ov = inn.scrollWidth - a.clientWidth + 12; let ms = 5000;
  if (ov > 16 && inn.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    ms = 2600 + ov * 22; const h = 1200 / ms;
    inn.animate([{transform: 'translateX(0)'}, {transform: 'translateX(0)', offset: h}, {transform: `translateX(${-ov}px)`, offset: 1 - h}, {transform: `translateX(${-ov}px)`}], {duration: ms, fill: 'forwards'});
  } else if (ov > 16) a.classList.add('cut');   // no motion wanted: the item can be dragged sideways instead
  clearTimeout(LIVE.tkTimer);
  LIVE.tkTimer = setTimeout(function next() {
    if (document.visibilityState !== 'visible' || !flipMode() || $('#ticker').hidden) { LIVE.tkTimer = setTimeout(next, 5000); return; }
    if (LIVE.tk && LIVE.tk.length > 1) { LIVE.tkI++; tkShow(false); } else LIVE.tkTimer = setTimeout(next, 5000);
  }, ms);
}
// a tap on a board: down to the full boards on the Live page (TV mode has none: nothing happens)
function tkBoard() { const e = $('#ldrs'); if (e) e.scrollIntoView({behavior: 'smooth', block: 'center'}); return !e && !document.body.classList.contains('tv'); }
function updateTicker(key) {
  let el = $('#ticker');
  const s = liveSeason(), games = key === 'live' && s ? liveGames() : [];
  const items = games.length ? tickerItems(s, games) : [];
  if (!items.length) { if (el) { el.hidden = true; el.querySelector('.tkwin').innerHTML = ''; } clearTimeout(LIVE.tkTimer); document.body.classList.remove('ticking'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'ticker'; el.innerHTML = '<span class="tklab">BBL LIVE</span><div class="tkwin"></div>'; document.body.appendChild(el); }
  el.hidden = false; document.body.classList.add('ticking');
  // a new red zone trip or scoring play goes to the front (phones), and flashes
  const seen = LIVE.tkSeen, fresh = seen ? items.findIndex(x => x.hot && !seen.has(x.key)) : -1;
  LIVE.tkSeen = new Set(items.map(x => x.key)); LIVE.tk = items;
  el.classList.toggle('flip', flipMode());
  const win0 = el.querySelector('.tkwin');
  if (flipMode()) {
    // a refresh must not restart the item on show (a board would never get to its end): redraw only for
    // something new and urgent, when nothing is showing yet, or when the item on show changed
    const cur = win0.querySelector('.tk.one'), it = items[LIVE.tkI % items.length];
    if (fresh >= 0) { LIVE.tkI = fresh; tkShow(true); }
    else if (!cur || LIVE.tkKey !== it.key + it.html) tkShow(false);
    return;
  }
  clearTimeout(LIVE.tkTimer);
  const html = `<div class="tkrun" style="--dur:${Math.max(25, items.reduce((q, x) => q + (x.board ? 22 : 7), 0))}s">${[0, 1].map(() => items.map(x => `<a class="tk${x.hot ? ' hot' : ''}${x.board ? ' board' : ''}" href="${x.href}"${x.board ? ' onclick="return tkBoard()"' : ''}>${x.html}</a>`).join('')).join('')}</div>`;
  const win = el.querySelector('.tkwin'); if (win.dataset.h === html) return;   // unchanged: keep scrolling where it is
  // new numbers: swap the text but carry on from the same point of the loop, so the end of the bar is reached too
  let at = 0; try { const o = win.querySelector('.tkrun'), an = o && o.getAnimations()[0], tm = an && an.effect.getComputedTiming(); if (tm && tm.progress != null) at = tm.progress; } catch (e) {}
  win.innerHTML = html; win.dataset.h = html;
  try { const an = win.querySelector('.tkrun').getAnimations()[0]; if (an && at) an.currentTime = at * an.effect.getComputedTiming().duration; } catch (e) {}
}
let _tkRz = 0; addEventListener('resize', () => { clearTimeout(_tkRz); _tkRz = setTimeout(() => updateTicker(render.key), 200); });

// ---- pieces
function lhead(p, size = 30) {
  if (p.pi != null) return headshot(p.pi, size);
  const ini = String(p.name).split(' ').map(w => w[0]).join('').slice(0, 2), src = p.id > 0 ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${p.id}.png&w=96&h=70&scale=crop&cb=1` : '';
  return `<span class="av ${p.id > 0 ? 'hs' : 'tl'}" style="--s:${size}px"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" src="${src}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
}
// short: for the narrow player-by-player cells on a phone (no team names, a compact clock)
const clockShort = d => String(d).replace(/^(\d+:\d+)\s*-\s*(\d)(st|nd|rd|th)$/, 'Q$2 $1').replace(/\s*-\s*/, ' ');
// small tags after a player's game: a house when his NFL team is at home, and the forecast when it could
// matter (rain, snow, wind; ESPN gives a forecast only before kickoff)
const wxKind = wx => /snow|flurr|sleet|ice|blizzard/i.test(wx || '') ? 'snow' : /rain|shower|storm|drizzle/i.test(wx || '') ? 'rain' : /wind|breez|gust/i.test(wx || '') ? 'wind' : '';
function gTags(g) {
  if (!g) return ''; const k = g.state === 'post' ? '' : wxKind(g.wx);
  return (g.home ? `<span class="gtag hm" title="Home game" role="img" aria-label="Home game">${ic('home')}</span>` : '') + (k ? `<span class="gtag wx" title="${esc(g.wx)}" role="img" aria-label="Weather: ${esc(g.wx)}">${ic(k)}</span>` : '');
}
// for the shared lineup table (duelOf): every player in this week's games -> game status, glow, fade
function liveInfo(s, wk) {
  if (s !== liveSeason() || !LIVE.games) return null;
  const by = {}; LIVE.games.filter(g => g.wk === wk).forEach(g => [g.H, g.A].forEach(t => t.ros.forEach(p => { by[p.pi != null ? p.pi : 'e' + p.id] = p; })));
  return k => { const p = by[k]; if (!p) return null; const st = pState(p);
    return {sub: st === 'none' ? '' : pStatus(p, true), cls: st === 'in' ? 'on' : st === 'post' ? 'done' : '', ...(p.pi == null ? {name: p.name, pos: p.pos, head: lhead(p, 30)} : {})}; };
}
function pStatus(p, short) { const r = pStatus0(p, short), g = pGame(p); return r && g && pState(p) !== 'bye' && pState(p) !== 'none' ? gTags(g) + r : r; }
function pStatus0(p, short) {
  const st = pState(p), g = pGame(p);
  if (st === 'none') return p.proj != null ? `proj. ${f2(p.proj)}` : '';
  if (st === 'bye') return 'No game';
  const vs = `${g.home ? 'vs' : '@'} ${esc(g.opp)}`;
  if (st === 'pre') return `${vs} · ${(short ? new Date(g.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}).replace(/\s?[AP]M$/, '') : new Date(g.at).toLocaleString('en-US', {weekday: 'short', hour: 'numeric', minute: '2-digit'}))}${g.wx && !short ? ' · ' + esc(g.wx) : ''}`;
  if (st === 'in') return short ? `<span class="lv">${esc(g.sc)}–${esc(g.osc)} · ${esc(clockShort(g.detail))}</span>` : `<span class="lv">${esc(g.ab)} ${esc(g.sc)}–${esc(g.osc)} · ${esc(g.detail)}</span>${g.poss ? ` · ball${g.rz ? ' (red zone)' : ''}` : ''}`;
  return short ? `Final ${esc(g.sc)}–${esc(g.osc)}` : `Final ${esc(g.sc)}–${esc(g.osc)} ${vs}`;
}
const liveTag = g => liveOver(g) ? 'Final' : liveStarted(g) ? '<span class="lv"><i class="ldot"></i>Live</span>' : 'Not started';
// a short "as of" for live numbers shown away from the Live page (Home, team pages, previews)
const liveStamp = () => LIVE.at && liveSeason() ? `${LIVE.err ? 'ESPN is not answering: live numbers' : 'Live from ESPN'} as of ${new Date(LIVE.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'})}. ` : '';
function liveUpdated() {
  if (!liveSeason()) return '';
  const every = pollEvery(), when = every < 60e3 ? Math.round(every / 1000) + ' seconds' : every === 60e3 ? 'minute' : Math.round(every / 60e3) + ' minutes';
  if (LIVE.at) return `${LIVE.err ? 'ESPN is not answering. Last update' : 'Updated'} ${new Date(LIVE.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit', second: '2-digit'})} from ESPN · refreshes every ${when}${saver() ? ' (data saver)' : ''}`;
  return `${LIVE.err ? LIVE.err + '. ' : ''}Showing the scores saved at the last site build${D.builtAt ? ' (' + new Date(D.builtAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) + ')' : ''}. Tap Sync for the newest.`;
}
// a team's starters as dots: done (dim), playing now (red), still to play (green)
const pdots = c => `<span class="pdots" role="img" aria-label="${c.post} done, ${c.in} playing, ${c.pre} to play">${'<i class="dn"></i>'.repeat(c.post)}${'<i class="on"></i>'.repeat(c.in)}${'<i></i>'.repeat(c.pre)}</span><span class="pdn">${c.pre + c.in} left</span>`;
// tags for the game cards: before kickoff the closest game on paper is the game of the week; once games
// are on, the tightest one still in play is the closest game, and one all but decided is a blowout
function liveTags(games) {
  const out = {}, open = games.filter(g => !liveOver(g));
  if (!open.length) return out;
  if (!games.some(liveStarted)) {
    const pre = open.map(g => [g, PRE[g.p + ':' + g.H.tid]]).filter(z => z[1] != null).sort((a, b) => Math.abs(a[1] - .5) - Math.abs(b[1] - .5))[0];
    if (pre && games.length > 1) out[pre[0].H.tid] = ['Game of the week', 'gold'];
    return out;
  }
  const on = open.filter(liveStarted).map(g => [g, liveChance(g)]).filter(z => z[1] != null);
  on.forEach(([g, wc]) => { if (wc >= 0.93 || wc <= 0.07) out[g.H.tid] = ['Blowout', '']; });
  const close = on.slice().sort((a, b) => Math.abs(a[1] - .5) - Math.abs(b[1] - .5))[0];
  if (close && Math.abs(close[1] - .5) <= 0.15 && on.length > 1) out[close[0].H.tid] = ['Closest game', 'hot'];
  return out;
}
// Down to the wire: games still open with only a few starters left, as plain arithmetic: who needs how
// much from whom. (The classic Monday-night question.)
function wireMath(s, games) {
  const left = t => starters(t).filter(p => ['pre', 'in'].includes(pState(p)));
  const names = ps => ps.map(p => `${esc(shortName(p.name))}${pState(p) === 'in' ? ' (playing)' : ''}`).join(', ');
  const rows = games.filter(g => liveStarted(g) && !liveOver(g)).map(g => { const lh = left(g.H), la = left(g.A), n = lh.length + la.length; if (!n || n > 4) return '';
    const [L, T, lL, lT] = g.H.pts >= g.A.pts ? [g.H, g.A, lh, la] : [g.A, g.H, la, lh], gap = L.pts - T.pts, nm = t => esc(mname(mgrOf(s, t.tid)));
    const text = !lT.length ? `<b>${nm(L)}</b> leads ${nm(T)} by ${f2(gap)}, and ${nm(T)} has nobody left. ${nm(L)} still has ${names(lL)}.`
      : `<b>${nm(T)}</b> needs ${f2(gap + 0.01)} more from ${names(lT)} to pass ${nm(L)}${lL.length ? `, who still has ${names(lL)}` : ', who is done'}.`;
    const proj = t => t.proj != null ? f2(t.proj) : '–';
    return `<a class="li gl" href="#/live/game/${g.H.tid}"><span>${text}<br><span class="sub">${nm(g.H)} ${f2(g.H.pts)} (proj. ${proj(g.H)}) · ${nm(g.A)} ${f2(g.A.pts)} (proj. ${proj(g.A)})</span></span></a>`; }).filter(Boolean);
  return rows.length ? sec('Down to the wire', `<div class="list">${rows.join('')}</div>`, 'Games still open with four or fewer starters left between the two teams.') : '';
}
function liveCard(s, g, big, tag) {
  const wc = liveChance(g), hp = wc == null ? null : Math.round(wc * 100), over = liveOver(g);
  const row = (t, pct) => { const c = counts(t), lead = (t === g.H ? g.H.pts > g.A.pts : g.A.pts > g.H.pts);
    return `<div class="lrow${lead ? ' lead' : ''}" style="--tc:${tcolor(s, t.tid)}">${tlogo(s, t.tid, big ? 52 : 34)}<span class="lname"><b>${esc(team(s, t.tid).name)}</b><span class="sub">${esc(mname(mgrOf(s, t.tid)))}${LIVE.nfl && !over ? ` · ${pdots(c)}` : ''}</span></span>
      <span class="lsc"><b>${f2(t.pts)}</b><span class="sub">${over ? '' : t.proj != null ? 'proj. ' + f2(t.proj) : ''}${pct != null && !over ? ` · <span class="${pct >= 50 ? 'pos' : ''}">${pct}%</span>` : ''}</span></span></div>`; };
  const onNow = big ? g.H.ros.concat(g.A.ros).filter(p => !isBench(p.slot) && pState(p) === 'in').sort((a, b) => b.pts - a.pts).slice(0, 4) : [];
  const bl = betLine(g.H.proj0, g.A.proj0);
  return `<a class="lcard${over ? ' over' : ''}" href="#/live/game/${g.H.tid}"><span class="tag lct"><span>${periodLabel(s, g.p, g.tier, {h: g.H.tid, a: g.A.tid})} · ${liveTag(g)}${tag ? ` <span class="ltag ${tag[1]}">${tag[0]}</span>` : ''}</span>${bl ? `<span class="chp bline" title="Line before kickoff">${lineText(s, bl, g.H.tid, g.A.tid)}</span>` : ''}</span>
    ${row(g.H, hp)}${row(g.A, hp == null ? null : 100 - hp)}
    ${hp != null ? `<div class="wp${big ? ' big' : ''}"${wpStyle(s, g.H.tid, g.A.tid)} role="img" aria-label="Win chance ${hp}% to ${100 - hp}%"><i style="width:${hp}%"></i></div>` : ''}
    ${onNow.length ? `<div class="onnow">${onNow.map(p => `<span>${esc(shortName(p.name))} <b>${f2(p.pts)}</b></span>`).join('')}</div>` : ''}</a>`;
}

// home page: a banner while games are on
function liveBanner() {
  const s = liveSeason(), games = s && LIVE.games ? LIVE.games.filter(g => liveStarted(g) && !liveOver(g)) : [];
  if (!games.length || !nflLive()) return '';
  return `<a class="award win livebn" href="#/live">${ic('live')}<div><div class="k"><i class="ldot"></i>Live now</div><b>${plural(games.length, 'game')} in play</b><div class="sub">Live scores, win chances and red zone alerts →</div></div></a>`;
}

// ---- pages
TITLES.live = 'Live';
PAGES.live = (view, a) => view === 'tv' ? liveTV() : view === 'game' ? liveGame(+a) : livePage();
function liveNone() {
  const last = latest.games.length ? Math.max(...latest.games.map(g => g.p)) : null;
  return `<div class="ph"><h1>Live</h1></div><p class="lede">No games are in play right now${latest.champ ? `: the ${latest.year} season is over` : ''}. Live scores show here from kickoff of the next week.</p>
  <div class="row">${last ? `<a class="btn" href="#/recap/${latest.year}/${last}">Latest recap →</a>` : ''}<a class="btn" href="#/games">Gamecenter →</a></div>`;
}
// Your sweat list (Live page, for the manager picked in Settings): your starters still to play, playing
// now and done, and what you need from them to catch the other side's live projection
function sweatList(s, games) {
  const m = render.me;
  if (!m) return `<div class="sweat none"><span>${ic('user')}</span><span><b>Your sweat list</b><span class="sub">Pick your name in <a href="#/settings">Settings</a> to see your players still to play and what you need from them.</span></span></div>`;
  const g = games.find(z => mgrOf(s, z.H.tid) === m || mgrOf(s, z.A.tid) === m);
  if (!g) return `<div class="sweat none"><span>${ic('user')}</span><span><b>Your sweat list</b><span class="sub">${esc(mname(m))} has no game this week.</span></span></div>`;
  const me = mgrOf(s, g.H.tid) === m ? g.H : g.A, op = me === g.H ? g.A : g.H, wc = liveChance(g), mine = wc == null ? null : me === g.H ? wc : 1 - wc;
  const st = starters(me), group = k => st.filter(p => (pState(p) === 'none' ? (p.pts ? 'in' : 'pre') : pState(p)) === k);
  const pre = group('pre').sort((a, b) => String((pGame(a) || {}).at).localeCompare(String((pGame(b) || {}).at))), now = group('in'), done = group('post').concat(group('bye'));
  const left = st.reduce((q, p) => q + pLeft(p), 0), opFinal = op.proj != null ? op.proj : op.pts, need = opFinal - me.pts, myFinal = me.proj != null ? me.proj : me.pts + left;
  const row = p => `<div class="sw-p"><span class="slot">${SLOTN[p.slot] || '?'}</span><span class="sw-n"><b>${esc(shortName(p.name))}</b><span class="sub">${pStatus(p, true) || esc(p.pos)}${pState(p) === 'pre' && pGame(p).wx ? ' · ' + esc(pGame(p).wx) : ''}</span></span><span class="sw-v"><b>${f2(p.pts)}</b>${p.proj != null ? `<small>proj. ${f2(p.proj)}</small>` : ''}</span></div>`;
  const col = (title, list) => list.length ? `<div class="sw-c"><h3>${title} <span class="sub">${list.length}</span></h3>${list.map(row).join('')}</div>` : '';
  const verdict = liveOver(g) ? (me.pts > op.pts ? 'You won.' : me.pts < op.pts ? 'You lost.' : 'A tie.')
    : myFinal >= opFinal ? `You are on pace to win by ${f2(myFinal - opFinal)}.` : `You need ${f2(need)} more to catch ${esc(mname(mgrOf(s, op.tid)))}'s projection; your players left are projected for ${f2(left)}.`;
  return `<div class="sweat"><div class="sw-h"><span><span class="k">Your sweat list</span><b>${esc(team(s, me.tid).name)} ${f2(me.pts)} – ${f2(op.pts)} ${esc(team(s, op.tid).name)}</b><span class="sub">${verdict}</span></span>${mine != null && !liveOver(g) ? `<span class="sw-pct${mine >= 0.5 ? ' pos' : ''}">${Math.round(mine * 100)}%<small>to win</small></span>` : ''}</div>
    <div class="sw-cols">${col('Playing now', now)}${col('Still to play', pre)}${col('Done', done)}</div>
    <a class="pvgo" href="#/live/game/${g.H.tid}">Full box score →</a></div>`;
}
function livePage() {
  const s = liveSeason(), games = liveGames(); if (!s || !games.length) return liveNone();
  const wkTitle = periodLabel(s, games[0].p, games[0].tier);
  const {keys, mean} = liveMean(s, games), top = liveTop(games, 8), plays = playsList(), tags = liveTags(games);
  // NFL strip: scores on the right in the scoreboard font, the leader in green; games with our starters stand out
  const ours = new Set(games.flatMap(g => [g.H, g.A].flatMap(t => starters(t).map(p => LIVE.nfl && LIVE.nfl[p.pro] && LIVE.nfl[p.pro].ab))).filter(Boolean));
  const ngRow = (ab, sc, osc, st, hm) => { const lead = st !== 'pre' && +sc > +osc; return `<span class="ngr${lead ? ' lead' : st !== 'pre' && +sc < +osc ? ' trail' : ''}"><span>${esc(ab)}${hm ? `<span class="gtag hm" title="Home team">${ic('home')}</span>` : ''}</span><b>${st === 'pre' ? '' : esc(sc)}</b></span>`; };
  // NFL games grouped: live now, up next (by kickoff), then finals, each group labeled
  const ngBox = e => `<span class="ng ${esc(e.state)}${ours.has(e.a) || ours.has(e.h) ? ' ours' : ''}">${ngRow(e.a, e.as, e.hs, e.state)}${ngRow(e.h, e.hs, e.as, e.state, 1)}<small>${e.state === 'pre' ? new Date(e.at).toLocaleString('en-US', {weekday: 'short', hour: 'numeric', minute: '2-digit'}) : e.state === 'post' ? 'Final' : esc(e.detail)}</small>${e.state === 'pre' && e.wx ? `<small class="wx">${esc(e.wx)}</small>` : ''}</span>`;
  const grp = (st, label) => { const ev = LIVE.events.filter(e => e.state === st).sort((a, b) => a.at.localeCompare(b.at)); return ev.length ? `<span class="ngh ${st}">${st === 'in' ? '<i class="ldot"></i>' : ''}${label}</span>` + ev.map(ngBox).join('') : ''; };
  const nflStrip = LIVE.events.length ? `<div class="nfl">${grp('in', 'Live now')}${grp('pre', 'Up next')}${grp('post', 'Final')}</div>` : '';
  return `<div class="ph"><h1>Live · ${esc(wkTitle)}</h1><div class="row"><button type="button" class="btn go" onclick="syncNow()">${ic('sync')} Sync now</button><a class="btn wide-only" href="#/live/tv">${ic('live')} TV mode</a><a class="btn wide-only" href="#/games">Gamecenter →</a><a class="btn" href="#/settings" aria-label="Settings">${ic('gear')}<span class="wide-only"> Settings</span></a></div></div>
  <p class="note" id="liveat">${liveUpdated()}</p>
  ${nflStrip}
  ${rzBanner()}
  <div class="lgames">${games.map(g => liveCard(s, g, false, tags[g.H.tid])).join('')}</div>
  ${wireMath(s, games)}
  ${plays ? sec('Latest scoring', plays, 'Points jumps for starters since the page opened, newest first.') : ''}
  <div class="two">
  ${mean.length ? sec('What it means', meanTable(s, keys, mean),
    `${keys.map(([, l]) => l).join(' and ')} chances as the scores stand, from our season simulation: every combination of this week's results, weighed by the live win chances (teams on a bye move too, since today decides who they meet next). ▲▼ = change in points since the last site build.`) : ''}
  ${top.length ? sec('Top performers right now', topList(s, top)) : ''}
  </div>
  ${leaderBoards(s)}
  <p class="note">Live points and projections are ESPN's. Win chance is ours: 4,000 simulations of the players still to play (no negative games for running backs and receivers), with the spread real scores show around ESPN's projection (±${Math.round((X.projSpread || {}).sd || 0)} points a team).</p>
  ${sweatList(s, games)}`;
}
// "What it means": the season simulation stored every team's odds for each combination of this
// week's results (oddsLive, analytics.py); each combination is weighed by the live win chances.
// Teams on a bye move too, since today's results decide who they meet next.
function liveMean(s, games) {
  const x = XS(s.year), O = x.odds || {}, L = x.oddsLive, MET = ['po', 'bye', 'final', 'title'];
  const keys = games.some(g => g.tier === 'WINNERS_BRACKET') ? [['final', 'Final'], ['title', 'Title']] : [['po', 'Playoffs'], ['bye', 'Bye']];
  if (!L || !games.length || L.p !== games[0].p) return {keys, mean: []};
  // chance that the first team named in each stored game wins it
  const pFirst = {}; L.games.forEach(k => { const [a, b] = k.split('-').map(Number), g = games.find(z => (z.H.tid === a && z.A.tid === b) || (z.H.tid === b && z.A.tid === a)), wc = g && liveChance(g);
    pFirst[k] = wc == null ? null : g.H.tid === a ? wc : 1 - wc; });
  // a stored game with no live chance (not in ESPN's answer): its share of the simulations instead
  const N = L.m.reduce((q, m) => q + m.n, 0); L.games.forEach(k => { if (pFirst[k] == null) pFirst[k] = L.m.reduce((q, m) => q + (m.r[k] ? m.n : 0), 0) / (N || 1); });
  let tot = 0; const sum = {};
  L.m.forEach(m => { const w = Object.entries(m.r).reduce((q, [k, v]) => q * (v ? pFirst[k] : 1 - pFirst[k]), 1); if (!w) return; tot += w;
    s.teams.forEach(t => { const o = m.o[t.id] || [0, 0, 0, 0]; sum[t.id] = (sum[t.id] || [0, 0, 0, 0]).map((v, i) => v + w * o[i]); }); });
  if (!tot) return {keys, mean: []};
  const playing = {}; games.forEach(g => { const wc = liveChance(g); playing[g.H.tid] = wc; playing[g.A.tid] = wc == null ? null : 1 - wc; });
  const mean = s.teams.filter(t => O[t.id] && keys.some(([k]) => O[t.id][k] > 0)).map(t => ({t: {tid: t.id}, p: playing[t.id], bye: !(t.id in playing),
    now: keys.map(([k]) => sum[t.id][MET.indexOf(k)] / tot), was: keys.map(([k]) => O[t.id][k])})).sort((a, b) => b.now[1] - a.now[1] || b.now[0] - a.now[0]);
  return {keys, mean};
}
function meanTable(s, keys, mean) {
  const moved = (LIVE.games || []).some(liveStarted);   // before kickoff the two numbers differ only by method, not by anything that happened
  const delta = (n, w) => { const d = n - w; return !moved || Math.abs(d) < 0.5 ? '<span class="sub">–</span>' : `<span class="${d > 0 ? 'pos' : 'negc'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}</span>`; };
  return table([{t: 'Team', l: 1}, {t: 'Win now'}, ...keys.map(([, l]) => ({t: l}))],
    mean.map(m => [tchip(s, m.t.tid), m.bye ? '<span class="sub">bye</span>' : m.p == null ? '–' : Math.round(m.p * 100) + '%', ...m.now.map((v, i) => `${pct0(v)} ${delta(v, m.was[i])}`)]), {sort: false});
}
const liveTop = (games, n) => games.flatMap(g => [g.H, g.A].flatMap(t => starters(t).map(p => ({p, t})))).filter(z => z.p.pts > 0).sort((a, b) => b.p.pts - a.p.pts).slice(0, n);
const topList = (s, top) => `<div class="list">${top.map(z => `<div class="li"><span class="chip">${lhead(z.p, 30)}<span class="ct"><span class="cn">${z.p.pi != null ? plink(z.p.pi) : esc(z.p.name)}</span><span class="sub">${esc(z.p.pos)} · ${esc(mname(mgrOf(s, z.t.tid)))}</span></span></span><b>${f2(z.p.pts)}</b></div>`).join('')}</div>`;
function liveGame(h) {
  const s = liveSeason(), g = liveGames().find(z => z.H.tid === h || z.A.tid === h); if (!s || !liveGames().length) return liveNone();
  if (!g) return `<div class="ph"><h1>Live</h1></div><p class="lede">${s.teams.some(t => t.id === h) ? `${esc(team(s, h).name)} has no game this week${team(s, h).seed && team(s, h).seed <= 2 ? ' (a first-round bye)' : ''}.` : 'That team is not playing this week.'}</p>${sec('Games this week', `<div class="lgames">${liveGames().map(z => liveCard(s, z)).join('')}</div>`)}`;
  const wc = liveChance(g), hp = wc == null ? null : Math.round(wc * 100), over = liveOver(g);
  const head = (t, pct) => `<a style="--tc:${tcolor(s, t.tid)}" class="mh${pct != null && pct >= 50 ? ' w' : ''}" href="#/team/${s.year}/${t.tid}">${tlogo(s, t.tid, 54)}<b>${esc(team(s, t.tid).name)}</b><span class="sub">${esc(mname(mgrOf(s, t.tid)))}</span><span class="big">${f2(t.pts)}</span></a>`;
  const cH = counts(g.H), cA = counts(g.A);
  const cmp = [g.H.proj != null && !over ? cmpRow('Live projection', f2(g.H.proj), f2(g.A.proj), 'hi') : '', hp != null && !over ? cmpRow('Win chance', hp + '%', (100 - hp) + '%', 'hi', hp, 100 - hp) : '',
    LIVE.nfl ? cmpRow('Yet to play', cH.pre, cA.pre) + cmpRow('Playing now', cH.in, cA.in) + cmpRow('Done', cH.post, cA.post) : ''].join('');
  // the same table as a played week's box score (duelOf, pages_b.js), with the live game status, a glow
  // for players on the field and a fade for players whose game is over
  const key = p => p.pi != null ? p.pi : 'e' + p.id;   // players added since the last site build: keyed by ESPN id
  const rowsOf = t => t.ros.map(p => [key(p), p.slot, p.pts, p.proj, p.line]);
  const liveOf = liveInfo(s, g.wk);
  const others = liveGames().filter(z => z.H.tid !== g.H.tid);
  const prev = (s.upcoming || []).some(u => u.p === g.p && u.h === g.H.tid);
  return `<div class="tagline">${s.year} · ${periodLabel(s, g.p, g.tier, {h: g.H.tid, a: g.A.tid})} · ${liveTag(g)}</div>
  <div class="mhead">${head(g.H, hp)}<span class="vs">vs</span>${head(g.A, hp == null ? null : 100 - hp)}</div>
  ${hp != null && !over ? `<div class="wp big"${wpStyle(s, g.H.tid, g.A.tid)} role="img" aria-label="Win chance ${hp}% to ${100 - hp}%"><i style="width:${hp}%"></i></div>` : ''}
  <p class="note">${liveUpdated()}</p>
  ${cmp ? `<div class="cmp">${cmp}</div>` : ''}
  ${sec('Lineups', duelOf(s, s.year, g.wk, g.H.tid, g.A.tid, rowsOf(g.H), rowsOf(g.A), liveOf))}
  <div class="row"><a class="btn" href="#/live">All live games →</a>${prev ? `<a class="btn" href="#/preview/${s.year}/${g.p}/${g.H.tid}">Matchup preview →</a>` : ''}<a class="btn" href="#/rivalry/${mgrOf(s, g.H.tid)}/${mgrOf(s, g.A.tid)}">Rivalry →</a></div>
  ${others.length ? sec('Other games', `<div class="lgames">${others.map(z => liveCard(s, z)).join('')}</div>`) : ''}`;
}
const slotRank = sl => [0, 2, 4, 6, 23, 16, 17].indexOf(sl) < 0 ? 9 : [0, 2, 4, 6, 23, 16, 17].indexOf(sl);
// TV mode: the whole week on one screen for a big monitor, nothing else on it, refreshing itself
function liveTV() {
  const s = liveSeason(), games = liveGames(); if (!s || !games.length) return liveNone();
  return `<div class="tvbar"><img src="logo.jpg" alt=""><div><b>BBL Live</b><span>${esc(periodLabel(s, games[0].p, games[0].tier))} · ${liveUpdated()}</span></div>
    <button type="button" class="btn" onclick="document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen()">Full screen</button><a class="btn" href="#/live">Exit TV mode</a></div>
  ${rzBanner()}
  <div class="tvgrid" style="--cols:${games.length <= 4 ? 2 : 3}">${(tg => games.map(g => liveCard(s, g, true, tg[g.H.tid])).join(''))(liveTags(games))}</div>
  <div class="tvlow">${liveTop(games, 1).length ? `<div class="sec"><h2>On fire</h2>${topList(s, liveTop(games, 6))}</div>` : ''}
    ${(m => m.mean.length ? `<div class="sec"><h2>What it means</h2>${meanTable(s, m.keys, m.mean)}</div>` : '')(liveMean(s, games))}
    ${LIVE.plays.length ? `<div class="sec"><h2>Latest scoring</h2>${playsList()}</div>` : ''}</div>
`;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && render.key === 'live' && document.body.classList.contains('tv') && !document.fullscreenElement) go('#/live'); });

// ================================================================ SETTINGS: this device's choices, in one place (all kept in localStorage)
TITLES.settings = 'Settings';
const swBtn = (on, fn, label) => `<button type="button" class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" onclick="${fn}"><i></i></button>`;
function toggleColors() { try { localStorage.setItem('bbl-colors', teamColorsOn() ? 'off' : 'on'); } catch (e) {} render.keep = true; render(); }
function resetSettings() { try { ['bbl-me', 'bbl-alerts', 'bbl-saver', 'bbl-colors', 'bbl-home'].forEach(k => localStorage.removeItem(k)); } catch (e) {} render.keep = true; render(); livePoll(); toast(`${ic('sync')}<span>Settings on this device are back to normal.</span>`); }
PAGES.settings = () => {
  const m = render.me;
  const row = (title, desc, ctl) => `<div class="li set"><span><b>${title}</b><span class="sub">${desc}</span></span>${ctl}</div>`;
  const mine = `<label class="sel"><select onchange="setMe(this.value)" aria-label="Your name"><option value="">Nobody picked</option>${mids.map(k => `<option value="${k}"${k === m ? ' selected' : ''}>${esc(mname(k))}</option>`).join('')}</select></label>`;
  const live = liveSeason();
  return `<div class="ph"><h1>Settings</h1></div>
  <p class="lede">These choices are saved on this device only.</p>
  ${sec('You', `<div class="list">${row('Your name', 'Shows your team and matchup at the top of the home page, and highlights you in tables.', mine)}</div>`)}
  ${sec('Live games', `<div class="list">
    ${row('Data saver', `Refreshes live scores every 3 minutes at most instead of every minute.${phoneSaver() ? ' Your phone\'s own data saver is on, so this starts on; the switch overrides it.' : ''}`, swBtn(saver(), 'toggleSaver()', 'Data saver'))}
    ${row('Team colors', 'Headers, matchups, Wrapped and share pictures in each team\'s logo color. Off: the league green everywhere.', swBtn(teamColorsOn(), 'toggleColors()', 'Team colors'))}
    ${row('Live alerts', 'Pop-ups while the site is open: red zone trips, lead changes, 30-point players, upsets brewing and final scores.', swBtn(alertsOn(), 'toggleAlerts()', 'Live alerts'))}
    ${row('Sync now', 'Newest scores and projections from ESPN, and the newest version of the site.', `<button type="button" class="btn go" onclick="syncNow()">${ic('sync')} Sync</button>`)}
  </div>`, live ? `About data: while NFL games are on, each refresh downloads about 25 KB, or about 110 KB when scores have changed. That is roughly 6 MB an hour with the Live page open, 2 MB on other pages, 1-2 MB with data saver on, and next to nothing when no games are on. ${liveUpdated()}` : 'No games are in play this season, so nothing is downloaded from ESPN.')}
  ${sec('Home page', `<div class="list">${HOME_SECS.map(([k, t]) => row(t, '', swBtn(!homeHidden().has(k), `toggleHome('${k}')`, t))).join('')}</div>`, 'Switch off the parts of Home you do not want to see on this device. The top card always shows. Some parts only appear at certain times (the bracket in the playoffs, lineup alerts before kickoff).')}
  ${sec('This device', `<div class="list">
    ${row('Reset settings', 'Back to normal: no name picked, alerts and team colors on, data saver off.', `<button type="button" class="btn" onclick="resetSettings()">Reset</button>`)}
    ${window.__LOCKED ? row('Lock this device', 'Forgets the password here. You will need it again to come back in.', `<button type="button" class="btn" onclick="lockSite()">Lock</button>`) : ''}
  </div>`)}
  ${sec('Updates', updateLog())}
  <p class="note">Built ${D.builtAt ? new Date(D.builtAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : esc(D.built)}. <a href="#/about">How stats work</a> · <a href="#/league">League info</a></p>`;
};
