// ================================================================ HOME (rebuilt 2026-12-31)
// Home follows the calendar. homePhase() says where the league is (pre-season, regular season, playoffs,
// finals week, offseason) and the page leads with the one thing that matters then (the hero), followed by
// your own strip, four shortcuts, lineup problems, and then short
// previews of each section with "Show all" instead of full tables. Every section except the hero can be
// hidden on this device (Settings > Home page; localStorage bbl-home).
TITLES.home = 'Home';
const HOME_SECS = [['my', 'Your week'], ['quick', 'Shortcuts'], ['alerts', 'Lineup alerts'], ['finals', 'Finals week'], ['bracket', 'Playoff bracket'],
  ['odds', 'Odds and playoff picture'], ['games', 'This week\'s games'], ['results', 'Latest results'], ['standings', 'Standings'], ['power', 'Power rankings'], ['activity', 'League activity'],
  ['miles', 'Milestone watch'], ['numbers', 'Season in numbers'], ['explore', 'Explore']];
const homeHidden = () => { try { return new Set(JSON.parse(localStorage.getItem('bbl-home') || '[]')); } catch (e) { return new Set(); } };
function toggleHome(k) { const h = homeHidden(); h.has(k) ? h.delete(k) : h.add(k); try { localStorage.setItem('bbl-home', JSON.stringify([...h])); } catch (e) {} render.keep = true; render(); }
const HOME_OPEN = new Set();   // previews opened with "Show all" during this visit
function homeMore(k) { HOME_OPEN.has(k) ? HOME_OPEN.delete(k) : HOME_OPEN.add(k); render.keep = true; render(); }
const homeMoreBtn = (k, n, word) => `<button type="button" class="hmore" aria-expanded="${HOME_OPEN.has(k)}" onclick="homeMore('${k}')">${HOME_OPEN.has(k) ? 'Show fewer' : `Show all ${n} ${word}`}</button>`;
// the first n of a list, the rest behind "Show all"
const homeCut = (k, list, n, word) => ({shown: HOME_OPEN.has(k) ? list : list.slice(0, n), btn: list.length > n ? homeMoreBtn(k, list.length, word) : ''});

function homePhase(s) {
  if (!hasGames(s)) return 'pre';
  if (s.champ) return 'off';
  if (s.regDone) return (s.upcoming || []).some(u => u.p === s.finalPeriod && u.tier === 'WINNERS_BRACKET') ? 'finals' : 'playoffs';
  return 'season';
}
// this week's games, the ones that matter most first: winners' bracket, then the closest on paper
function homeGames(s) {
  const ups = s.upcoming || []; if (!ups.length) return [];
  const p = Math.min(...ups.map(u => u.p)), tierRank = {WINNERS_BRACKET: 0, WINNERS_CONSOLATION_LADDER: 1, NONE: 1, LOSERS_CONSOLATION_LADDER: 2};
  const close = u => { const c = gameChance(s, u); return c == null ? 1 : Math.abs(c - 0.5); };
  return ups.filter(u => u.p === p).sort((a, b) => (tierRank[a.tier] ?? 1) - (tierRank[b.tier] ?? 1) || close(a) - close(b));
}
// time to the next NFL kickoff, when ESPN's schedule has been read (the element keeps itself current: homeTick)
function kickText(at) { const ms = new Date(at) - Date.now(); if (!(ms > 0)) return ''; const m = Math.floor(ms / 60e3), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return 'Kickoff in ' + (d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`); }
function nextKick() { const ev = (typeof LIVE !== 'undefined' && LIVE.events || []).filter(e => e.state === 'pre' && new Date(e.at) > Date.now()).sort((a, b) => String(a.at).localeCompare(String(b.at)))[0]; return ev ? ev.at : ''; }
setInterval(() => document.querySelectorAll('[data-kick]').forEach(e => { e.textContent = kickText(e.dataset.kick); }), 30e3);

// ---- the hero: the one thing that matters right now
function homeHero(s, phase) {
  if (phase === 'off') return champHero(s);
  if (phase === 'pre') return `<section class="hhero"><span class="k">${s.year} season</span><span class="hh-t">${s.picks.length ? 'The draft is in' : 'A new season'}</span><span class="sub">${plural(s.teams.length, 'team')} · ${s.playoffTeams} playoff spots · no games yet</span>
    <div class="row"><a class="btn go" href="#/season/${s.year}">${s.year} season →</a>${s.picks.length ? `<a class="btn" href="#/draft/all/${s.year}">Draft board →</a>` : ''}<a class="btn" href="#/champions">Hall of Champions →</a></div></section>`;
  const ups = homeGames(s), u = ups[0]; if (!u) return '';
  // finals week: the last-place game sits beside the title game. Its loser is the Fantasy Loser and does the punishment.
  const prev = phase === 'finals' && typeof finalsPrev === 'function' ? finalsPrev(s) : null, last = prev ? finalsStakes(s, prev).find(r => r.k === 'last') : null;
  const lu = last ? ups.find(z => (z.h === last.a && z.a === last.b) || (z.h === last.b && z.a === last.a)) : null;
  const label = phase === 'finals' && u.tier === 'WINNERS_BRACKET' ? `${ic('trophy')} ${s.year} Championship` : u.tier && u.tier !== 'NONE' ? periodLabel(s, u.p, u.tier, u) : `Game of the week · week ${u.p}`;
  return lu ? `<div class="hduo">${heroMatch(s, u, label)}${heroMatch(s, lu, `${ic('skull')} Last-place game`, 'bad', `The loser is the ${s.year} Fantasy Loser${punishment(s.year) ? ': ' + esc(punishment(s.year)) : ''}`)}</div>` : heroMatch(s, u, label);
}
function heroMatch(s, u, label, cls = '', stake = '') {
  const live = u.hl != null || u.al != null, wc = gameChance(s, u), hp = wc == null ? null : Math.round(wc * 100), kick = live ? '' : nextKick();
  const side = (tid, proj, sc, pct) => { const t = team(s, tid); return `<span class="hh-s">${tlogo(s, tid, cls ? 44 : 54)}<span class="hh-n"><b>${esc(t.name)}</b><span class="sub">${esc(mname(t.owner))} · ${s.regDone ? 'seed ' + (t.seed || '–') + ' · ' : ''}${rec(t.w, t.l, t.t)}</span></span>
    <span class="hh-v"><b>${live ? f2(sc || 0) : proj != null ? f2(proj) : '–'}</b><span class="sub">${live ? (proj != null ? 'proj. ' + f2(proj) : '') : proj != null ? 'projected' : ''}${pct != null ? ` · <span class="${pct >= 50 ? 'pos' : ''}">${pct}%</span>` : ''}</span></span></span>`; };
  const ma = mgrOf(s, u.h), mb = mgrOf(s, u.a), hh = X.h2h[ma] && X.h2h[ma][mb];
  const series = hh && hh.w + hh.l + hh.t ? `All time: ${hh.w === hh.l ? 'level' : esc(mname(hh.w > hh.l ? ma : mb)) + ' leads'} ${rec(Math.max(hh.w, hh.l), Math.min(hh.w, hh.l), hh.t)}` : 'First meeting';
  const href = live && typeof liveSeason === 'function' && liveSeason() ? `#/live/game/${u.h}` : `#/preview/${s.year}/${u.p}/${u.h}`;
  return `<a class="hhero match${cls ? ' ' + cls : ''}" href="${href}" style="--ta:${tcolor(s, u.h)};--tb:${tcolor(s, u.a)}"><span class="k">${label}${live ? ' · <span class="lv"><i class="ldot"></i>Live</span>' : kick ? ` · <span data-kick="${esc(kick)}">${kickText(kick)}</span>` : ''}</span>
    ${stake ? `<span class="hh-st">${stake}</span>` : ''}${side(u.h, u.hp, u.hl, hp)}${side(u.a, u.ap, u.al, hp == null ? null : 100 - hp)}
    ${hp != null ? `<span class="wp big"${wpStyle(s, u.h, u.a)} role="img" aria-label="Win chance ${hp}% to ${100 - hp}%"><i style="width:${hp}%"></i></span>` : ''}
    <span class="hh-f"><span class="sub">${series}</span><span class="hh-go">${live ? 'Follow it live' : 'Matchup preview'} →</span></span></a>`;
}

// what a game is called when it decides something: the stakes' own name in the last week (Last-place game, Toilet Bowl final)
function stakeName(s, u) { const prev = u.p === s.finalPeriod && typeof finalsPrev === 'function' ? finalsPrev(s) : null, r = prev ? finalsStakes(s, prev).find(z => (z.a === u.h && z.b === u.a) || (z.a === u.a && z.b === u.h)) : null;
  return r ? r.label : periodLabel(s, u.p, u.tier, u); }
// ---- your strip: your team, your game, one line that matters to you
function homeMine(s) {
  const m = render.me; if (!m) return myWeek(s);   // nobody picked on this device: the slim "Make it yours" line
  const t = s.teams.find(z => z.owner === m); if (!t) return myWeek(s);
  const lp = Math.max(0, ...G.filter(g => g.s === s).map(g => g.p)), recap = lp ? ` <a class="more" href="#/recap/${s.year}/${lp}">Weekly recap →</a>` : '';
  const next = (s.upcoming || []).filter(u => u.h === t.id || u.a === t.id).sort((a, b) => a.p - b.p)[0];
  const last = G.filter(g => g.s === s && (g.h === t.id || g.a === t.id)).sort((a, b) => b.p - a.p)[0];
  // the card is laid out in parts so nothing has to be read out of one long line: what the game is, the two
  // sides with their numbers on the right, the win chance as a pill, and the team's own record underneath
  const foot = `${rec(t.w, t.l, t.t)} · ${s.regDone ? 'seed' : 'currently'} ${t.seed || '–'} · streak ${teamStreak(s, t.id, lp + 1)}`;
  const go = next ? (next.hl != null || next.al != null) && liveSeason() ? `#/live/game/${next.h}` : `#/preview/${s.year}/${next.p}/${next.h}` : `#/team/${s.year}/${t.id}`;
  let body;
  if (next && !s.champ) { const me = next.h === t.id, opp = me ? next.a : next.h, live = next.hl != null || next.al != null, c = gameChance(s, next), pct = c == null ? null : Math.round((me ? c : 1 - c) * 100);
    const mine = me ? next.hl : next.al, theirs = me ? next.al : next.hl, mp = me ? next.hp : next.ap, op = me ? next.ap : next.hp, lead = live ? (mine || 0) >= (theirs || 0) : mp != null && op != null && mp >= op;
    const rowOf = (tid, who, v, pr, top) => `<span class="hm-r${top ? ' hm-up' : ''}">${tlogo(s, tid, 30)}<span class="hm-n"><b>${who}</b><span class="sub">${esc(team(s, tid).name)}</span></span><span class="hm-v"><b>${v != null ? f2(v) : '–'}</b>${live && pr != null ? `<span class="sub">proj. ${f2(pr)}</span>` : ''}</span></span>`;
    body = `<a class="hmine2" href="${go}"><span class="hm-h"><span class="k">${esc(stakeName(s, next))}${live ? ' · <span class="lv"><i class="ldot"></i>Live</span>' : mp != null ? ' · projected' : ''}</span>${pct != null ? `<span class="hm-p${pct >= 50 ? ' up' : ''}">${pct}% to win</span>` : ''}</span>
      ${rowOf(t.id, 'You', live ? mine || 0 : mp, mp, lead)}${rowOf(opp, esc(mname(mgrOf(s, opp))), live ? theirs || 0 : op, op, !lead)}
      <span class="hm-f sub">${foot}</span></a>`; }
  else { const head = s.champ ? `Finished ${ord(t.rank)}` : last ? 'No game this week' : esc(t.name), sub = s.champ ? `${rec(t.w, t.l, t.t)} · ${f2(t.pf)} points` : last ? `Last game: ${(last.hs > last.as) === (last.h === t.id) ? 'won' : 'lost'} ${f2(Math.max(last.hs, last.as))}–${f2(Math.min(last.hs, last.as))}` : foot;
    body = `<a class="award mine hmine" href="${go}">${tlogo(s, t.id, 44)}<div><div class="k">${esc(mname(m))} · ${esc(t.name)}</div><b>${head}</b><div class="sub">${sub}</div></div></a>`; }
  return sec('Your week' + recap, `${body}
    ${myLineupCheck(s, t.id)}
    <div class="row hrow"><a class="btn" href="#/team/${s.year}/${t.id}">${!s.champ && s.preview && Object.keys(s.preview).length ? 'My lineup' : 'My team'} →</a><a class="btn" href="#/report/${s.year}/${t.id}">Scouting report →</a><a class="btn" href="#/wrapped/${s.year}/${m}">My Wrapped →</a><a class="btn" href="#/manager/${m}">My history →</a><button type="button" class="linkbtn" onclick="setMe('')">Not ${esc(mname(m))}?</button></div>`);
}

// ---- four shortcuts that follow the week
function homeQuick(s, phase) {
  const y = s.year, lp = Math.max(0, ...G.filter(g => g.s === s).map(g => g.p)), liveNow = typeof nflLive === 'function' && nflLive() && !s.champ;
  const B = {live: ['#/live', 'live', liveNow ? 'Live now' : 'Live'], games: ['#/games', 'football', 'Gamecenter'], recap: [`#/recap/${y}/${lp}`, 'news', 'Recap'], power: [`#/power/${y}`, 'flame', 'Power rankings'],
    bracket: [`#/season/${y}/playoffs`, 'trophy', 'Bracket'], awards: [`#/awards/${y}${phase === 'off' ? '' : '/post'}`, 'award', 'Awards'], wrapped: [`#/wrapped/${y}`, 'star', 'Wrapped'], hall: ['#/champions', 'trophy', 'Champions'],
    records: ['#/records', 'chart', 'Record book'], draft: ['#/draft', 'list', 'Draft'], managers: ['#/managers', 'users', 'Managers'], history: ['#/history', 'clock', 'History']};
  const pick = phase === 'off' ? ['awards', 'wrapped', 'hall', 'records'] : phase === 'pre' ? ['draft', 'managers', 'history', 'records'] : phase === 'season' ? ['live', 'games', 'recap', 'power'] : ['live', 'games', 'awards', 'recap'];   // not the bracket: Home already shows it further down
  return `<nav class="hquick" aria-label="Shortcuts">${pick.filter(k => k !== 'recap' || lp).map(k => `<a class="hq${k === 'live' && liveNow ? ' hot' : ''}" href="${B[k][0]}">${ic(B[k][1])}<span>${B[k][2]}</span></a>`).join('')}</nav>`;
}

// ---- lineup alerts: starters this week who are out, doubtful, on a bye or projected for nothing.
// lineupIssues() is the list for every team ({tid, name, pi, why, soft}); soft = questionable, which only your
// own lineup shows (in "Your week"). null when there is no lineup to check.
function lineupIssues(s) {
  if (s.champ || !(s.upcoming || []).length) return null;
  const p = Math.min(...s.upcoming.map(u => u.p)), playing = new Set(s.upcoming.filter(u => u.p === p).flatMap(u => [u.h, u.a])), out = [];
  const liveOn = typeof LIVE !== 'undefined' && LIVE.games && LIVE.games.length && LIVE.games[0].p === p && s === liveSeason();
  const BAD = {OUT: 'out', INJURY_RESERVE: 'on injured reserve', DOUBTFUL: 'doubtful', SUSPENSION: 'suspended'};
  const judge = (inj, proj, noGame) => noGame ? ['has no game this week', 0] : BAD[inj] ? ['is ' + BAD[inj], 0] : proj != null && proj < 0.5 ? ['is projected for ' + f2(proj), 0] : inj === 'QUESTIONABLE' ? ['is questionable', 1] : null;
  if (liveOn) LIVE.games.forEach(g => [g.H, g.A].forEach(t => starters(t).forEach(pl => { const st = pState(pl); if (st === 'in' || st === 'post') return;
    const v = judge(pl.inj, st === 'pre' || st === 'bye' ? pl.proj : null, st === 'bye'); if (v) out.push({tid: t.tid, name: pl.name, pi: pl.pi, why: v[0], soft: v[1]}); })));
  else { const wk = weeksOf(s, p).find(w => s.preview && s.preview[w]); if (wk == null) return null;
    Object.entries(s.preview[wk]).forEach(([tid, rows]) => { if (!playing.has(+tid)) return; rows.forEach(r => { if (isBench(r[1]) || r[2]) return; const e = s.espn && s.espn[r[0]];
      const v = judge(e && e[0], r[3], false); if (v) out.push({tid: +tid, name: pn(r[0]), pi: r[0], why: v[0], soft: v[1]}); }); }); }
  return out;
}
function lineupAlerts(s) {
  const all = lineupIssues(s); if (!all) return '';
  // the owner's rule: once a name is picked on the device, Home checks that person's lineup only (in "Your week")
  // and says nothing about anyone else's. With nobody picked, this list covers the whole league.
  if (render.me && s.teams.some(t => t.owner === render.me)) return '';
  const myT = null, out = all.filter(z => !z.soft);
  if (!out.length) return '';
  const row = z => `<a class="li halert" href="#/team/${s.year}/${z.tid}">${ic('alert')}<span><b>${esc(z.name)}</b> ${z.why} <span class="sub">starting for ${esc(mname(mgrOf(s, z.tid)))}</span></span></a>`;
  const c = homeCut('alerts', out, 2, 'alerts');
  return sec(`Lineup alerts <span class="hcount">${out.length}</span>`, `<div class="list">${c.shown.map(row).join('')}</div>${c.btn}`, `${myT != null ? 'Other teams\' starters' : 'Starters'} who are out, doubtful, without a game or projected for nothing, from ESPN\'s latest numbers.`);
}
// your own lineup check, for "Your week": every problem, questionable players included, or an all-clear
function myLineupCheck(s, tid) {
  const all = lineupIssues(s); if (!all) return '';
  const mine = all.filter(z => z.tid === tid), hard = mine.filter(z => !z.soft);
  if (!mine.length) return `<a class="hlc ok" href="#/team/${s.year}/${tid}">${ic('shield')}<span><b>Your lineup is set.</b> Nobody starting is out, doubtful, questionable or without a game.</span></a>`;
  return `<a class="hlc${hard.length ? ' bad' : ''}" href="#/team/${s.year}/${tid}">${ic('alert')}<span><b>${hard.length ? 'Fix your lineup' : 'Check your lineup'}:</b> ${mine.map(z => `${esc(z.name)} ${z.why}`).join('; ')}.</span></a>`;
}

// ---- the offseason's "season in numbers": blocks that open the game behind them
function homeNumbers(s) {
  const gs = G.filter(g => g.s === s), one = gs.filter(g => weeksOf(s, g.p).length === 1); if (!one.length) return '';
  const sides = one.flatMap(g => [{g, tid: g.h, v: g.hs}, {g, tid: g.a, v: g.as}]), hi = sides.slice().sort((a, b) => b.v - a.v)[0], lo = sides.slice().sort((a, b) => a.v - b.v)[0];
  const blow = one.slice().sort((a, b) => b.margin - a.margin)[0], close = one.filter(g => g.margin > 0).sort((a, b) => a.margin - b.margin)[0], nm = z => `${esc(mname(mgrOf(s, z.tid)))} · ${esc(periodLabel(s, z.g.p, z.g.tier, z.g))}`;
  const w = g => `${esc(mname(mgrOf(s, g.hs >= g.as ? g.h : g.a)))} over ${esc(mname(mgrOf(s, g.hs >= g.as ? g.a : g.h)))}`;
  return sec(`${s.year} in numbers <a class="more" href="#/awards/${s.year}">All awards →</a>`, stats([card('Points scored', f0(gs.reduce((a, g) => a + g.comb, 0)), plural(gs.length, 'game')), card('Highest score', f2(hi.v), nm(hi), gameLink(hi.g)), card('Lowest score', f2(lo.v), nm(lo), gameLink(lo.g)),
    card('Biggest blowout', f2(blow.margin), w(blow), gameLink(blow)), close ? card('Closest game', f2(close.margin), w(close), gameLink(close)) : '', card('Moves made', f0((s.tx || []).length), plural((s.trades || []).length, 'trade'))]));
}

PAGES.home = view => {
  const s = latest, x = XS(s.year), phase = homePhase(s), hid = homeHidden(), on = k => !hid.has(k);
  const lastP = Math.max(0, ...s.games.map(g => g.p)), wk = G.filter(g => g.s === s && g.p === lastP);
  const ups = homeGames(s), nextP = ups.length ? ups[0].p : null, heroU = phase === 'off' || phase === 'pre' ? null : ups[0];
  const regWeeks = Object.keys(x.power || {}).map(Number).sort((a, b) => a - b), pw = regWeeks.length ? x.power[regWeeks[regWeeks.length - 1]] : [];
  const T = tid => (x.team || {})[tid] || {};
  // past champions as a slim strip (the season just finished has the hero instead)
  const champs = S.slice().reverse().filter(z => XS(z.year).awards.champ != null && !(z === s && s.champ)).map(z => { const A = XS(z.year).awards;
    return `<a class="champ" href="#/season/${z.year}">${tlogo(z, A.champ, 46)}<div><div class="yr">${z.year} champion</div><div class="cn">${esc(team(z, A.champ).name)}</div><div class="sub">${esc(mname(mgrOf(z, A.champ)))}</div></div></a>`; }).join('');
  // previews
  const games = ups.filter(u => u !== heroU), gc = homeCut('games', games, 2, 'games');
  const gamesSec = on('games') && games.length ? sec(`${ups.some(u => u.hl != null || u.al != null) ? 'In play' : 'Up next'}: ${periodLabel(s, nextP, tierOf(ups))} <a class="more" href="#/games/${s.year}">Gamecenter →</a>`,
    `<div class="games">${gc.shown.map(u => matchupPreview(s, u)).join('')}</div>${gc.btn}`, ups.some(u => u.hp != null) ? (typeof liveStamp === 'function' ? liveStamp() : '') + oddsNote() : '') : '';
  const rc = homeCut('results', wk, 2, 'results');
  const resultsSec = on('results') && wk.length ? sec(`${periodLabel(s, lastP, tierOf(wk))} results <a class="more" href="#/recap/${s.year}/${lastP}">Weekly recap →</a>`,
    `<div class="games">${rc.shown.map(g => gameCard(g, g.tier !== 'NONE' ? periodLabel(s, g.p, g.tier, g) : '')).join('')}</div><div class="row hrow">${rc.btn}<button type="button" class="btn" onclick="openChat(${s.year}, ${lastP})">Group chat recap</button></div>`) : '';
  const order = s.champ ? s.teams.slice().sort((a, b) => (a.rank || 99) - (b.rank || 99)) : s.teams.slice().sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const sc = homeCut('standings', order, Math.min(order.length, Math.max(4, s.playoffTeams || 4)), 'teams');
  const standSec = on('standings') && hasGames(s) ? sec(`${s.year} standings <a class="more" href="#/season/${s.year}">Season →</a>`, table(
    [{t: s.champ ? 'Finish' : 'Seed'}, {t: 'Team', l: 1}, {t: 'Record'}, {t: 'Streak', def: 'Wins or losses in a row in the regular season. Playoff and Toilet Bowl games are not counted here.'}, {t: 'Points for'}, {t: 'Points against'}, {t: 'All-play'}, {t: 'Score'}, {t: 'Luck'}, {t: 'Points by week', l: 1}],
    sc.shown.map(t => [(s.champ ? t.rank : t.seed) || '–', tchip(s, t.id), rec(t.w, t.l, t.t), {h: streakTag(teamStreak(s, t.id, Math.min(s.regPeriods, lastP) + 1))}, f2(t.pf), f2(t.pa),
      T(t.id).apW != null ? rec(T(t.id).apW, T(t.id).apL, T(t.id).apT) : '–', T(t.id).score != null ? T(t.id).score : '–', T(t.id).luck != null ? {h: `<span class="${T(t.id).luck > 0 ? 'pos' : 'negc'}">${sgn(T(t.id).luck)}</span>`, v: T(t.id).luck} : '–',
      {h: spark(((x.tw || {})[t.id] || []).map(z => z.pts), mcolor(t.owner))}]), {phoneHide: [9], sort: false}) + sc.btn,
    'Regular season. On a phone, slide the table sideways for the rest.') : '';
  const pc = homeCut('power', pw, 3, 'teams');
  const powerSec = on('power') && pw.length ? sec(`Power rankings · week ${regWeeks[regWeeks.length - 1]} <a class="more" href="#/power/${s.year}">All weeks →</a>`, table(
    [{t: '#'}, {t: 'Team', l: 1}, {t: 'Score', def: 'Power score: 45% all-play win %, 25% win %, 30% scoring over the last three weeks.'}],
    pc.shown.map(([tid, v, tag]) => [pw.findIndex(r => r[0] === tid) + 1, pwChip(s, tid, regWeeks[regWeeks.length - 1], tag), f1(v)]), {sort: false}) + pc.btn) : '';
  const act = X.feed.length ? X.feed.filter(f => f.y === X.feed[0].y && f.wk === X.feed[0].wk) : [], ac = homeCut('activity', act, 3, 'items');
  const actSec = on('activity') && act.length ? sec(`League activity <a class="more" href="#/activity/${X.feed[0].y}">All weeks →</a>`, feedList(ac.shown) + ac.btn) : '';
  const mc = homeCut('miles', X.milestones.watch.slice(0, 8), 3, 'milestones');
  const milesSec = on('miles') && mc.shown.length ? sec('Milestone watch', `<div class="list">${mc.shown.map(w => `<div class="li">${mchip(w.m)}<span>${f0(w.left)} ${X.milestones.labels[w.kind]} away from ${f0(w.next)}</span></div>`).join('')}</div>${mc.btn}`) : '';
  const bracketSec = on('bracket') && s.regDone && !s.champ ? sec(`${s.year} playoffs <a class="more" href="#/season/${s.year}/playoffs">All playoff games →</a>`, bracketTabs(s, view, v => '#/home/' + v, false)) : '';
  const oddsSec = on('odds') ? oddsSection(s) + scenSection(s) : '';
  const finalsSec = on('finals') ? finalsWeek(s, {home: phase === 'finals'}) : '';   // on Home in finals week: without the two games the hero shows
  return `
  ${typeof liveBanner === 'function' && heroU && !(heroU.hl != null || heroU.al != null) ? liveBanner() : ''}
  ${homeHero(s, phase)}
  ${on('my') ? homeMine(s) : ''}
  ${on('quick') ? homeQuick(s, phase) : ''}
  ${on('alerts') ? lineupAlerts(s) : ''}
  ${phase === 'finals' ? finalsSec : gamesSec}
  ${phase === 'playoffs' || phase === 'finals' ? `<div class="dk2">${bracketSec}${oddsSec}</div>` : ''}
  ${phase !== 'finals' ? finalsSec : ''}
  ${resultsSec}
  ${phase === 'season' ? oddsSec : ''}
  ${phase === 'off' && on('numbers') ? homeNumbers(s) : ''}
  ${standSec}
  <div class="two">${powerSec}${actSec}</div>
  ${milesSec}
  ${champs ? `<div class="champs">${champs}</div>` : ''}
  ${installHint()}
  ${on('explore') ? sec('Explore', `<div class="tiles">${navGroups((h, i, t) => `<a class="tile" href="${h}">${ic(i)}${t}</a>`, g => `<div class="navh">${g}</div>`)}</div>`) : ''}
  <p class="note hcust"><a href="#/settings">${ic('gear')} Choose what Home shows</a></p>`;
};

// ---- pull down to refresh, in the installed app only (a browser tab has its own)
(() => {
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let y0 = null, dy = 0, el = null;
  addEventListener('touchstart', e => { y0 = standalone() && scrollY <= 0 && e.touches.length === 1 && !document.body.matches('.menu,.searching,.sharing,.chatting,.ranking') ? e.touches[0].clientY : null; dy = 0; }, {passive: true});
  addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy < 12 || scrollY > 0) { if (el) el.style.opacity = '0'; return; }
    if (!el) { el = document.createElement('div'); el.id = 'ptr'; el.innerHTML = ic('sync'); document.body.appendChild(el); }
    el.style.opacity = String(Math.min(1, dy / 90)); el.style.transform = `translate(-50%, ${Math.min(70, dy * 0.5)}px) rotate(${dy * 2}deg)`; el.classList.toggle('go', dy > 90); }, {passive: true});
  addEventListener('touchend', () => { if (y0 == null) return; const fire = dy > 90 && scrollY <= 0; y0 = null; if (el) { el.style.opacity = '0'; el.style.transform = 'translate(-50%, 0)'; } if (fire && typeof syncNow === 'function') syncNow(); }, {passive: true});
})();
