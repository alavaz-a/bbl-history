// ================================================================ HOME
TITLES.home = 'Home';
PAGES.home = view => {
  const cur = latest, cx = XS(cur.year);
  const champs = S.slice().reverse().map(s => {
    const A = XS(s.year).awards;
    if (A.champ != null && s === cur && s.champ) return '';   // the season just finished has the big card above
    if (A.champ != null) return `<a class="champ" href="#/season/${s.year}">${tlogo(s, A.champ, 46)}<div><div class="yr">${s.year} champion</div><div class="cn">${esc(team(s, A.champ).name)}</div><div class="sub">${esc(mname(mgrOf(s, A.champ)))}</div></div></a>`;
    if (!hasGames(s)) return `<a class="champ live" href="#/season/${s.year}"><div><div class="yr">${s.year} · not started yet</div><div class="cn">${s.picks.length ? 'Draft is in' : 'New season'}</div><div class="sub">${plural(s.teams.length, 'team')} · ${s.playoffTeams} playoff spots</div></div></a>`;
    return `<a class="champ live" href="#/season/${s.year}">${A.regChamp != null ? tlogo(s, A.regChamp, 46) : ''}<div><div class="yr">${s.year} · ${s.regDone ? 'playoffs under way' : 'in progress'}</div><div class="cn">${A.regChamp != null ? esc(team(s, A.regChamp).name) : ''}</div><div class="sub">${s.regDone ? 'Top seed' : 'Leader'}</div></div></a>`;
  }).join('');
  const lastP = Math.max(0, ...cur.games.map(g => g.p));
  const wk = G.filter(g => g.s === cur && g.p === lastP);
  const regWeeks = Object.keys(cx.power).map(Number).sort((a, b) => a - b);
  const pw = regWeeks.length ? cx.power[regWeeks[regWeeks.length - 1]] : [];
  const standings = cur.teams.slice().sort((a, b) => (a.seed || 99) - (b.seed || 99));
  const nextP = Math.min(...(cur.upcoming || []).map(u => u.p)), ups = (cur.upcoming || []).filter(u => u.p === nextP);
  const act = X.feed.filter(f => f.y === X.feed[0].y && f.wk === X.feed[0].wk);   // newest week only
  return `
  ${typeof liveBanner === 'function' ? liveBanner() : ''}${render.me ? myWeek(cur) : ''}${cur.champ ? champHero(cur) : ''}<div class="champs">${champs}</div>
  ${render.me ? '' : myWeek(cur)}
  <div class="dk2">
  ${cur.regDone ? sec(`${cur.year} playoffs <a class="more" href="#/season/${cur.year}/playoffs">All playoff games →</a>`, bracketTabs(cur, view, v => '#/home/' + v, false)) : ''}
  ${oddsSection(cur)}
  ${scenSection(cur)}
  </div>
  ${finalsWeek(cur)}
  ${ups.length ? sec(`${ups.some(u => u.hl != null || u.al != null) ? 'In play' : 'Up next'}: ${periodLabel(cur, nextP, tierOf(ups))}`, `<div class="games">${ups.map(u => matchupPreview(cur, u)).join('')}</div>`, ups.some(u => u.hp != null) ? (typeof liveStamp === 'function' ? liveStamp() : '') + oddsNote() : '') : ''}
  ${wk.length ? sec(`${periodLabel(cur, lastP, tierOf(wk))} results <a class="more" href="#/recap/${cur.year}/${lastP}">Weekly recap →</a>`,
    `<div class="games">${wk.map(g => gameCard(g, g.tier !== 'NONE' ? periodLabel(cur, g.p, g.tier, g) : '')).join('')}</div><div class="row"><button type="button" class="btn" onclick="openChat(${cur.year}, ${lastP})">Group chat recap</button></div>`) : ''}
  ${sec(`${cur.year} standings <a class="more" href="#/season/${cur.year}">Season →</a>`, (TT => table(
    [{t: cur.champ ? 'Finish' : 'Seed'}, {t: 'Team', l: 1}, {t: 'Record'}, {t: 'Streak', def: 'Wins or losses in a row in the regular season. Playoff and Toilet Bowl games are not counted here.'}, {t: 'Points for'}, {t: 'Points against'}, {t: 'All-play'}, {t: 'Score'}, {t: 'Luck'}, {t: 'Points by week', l: 1}],
    (cur.champ ? cur.teams.slice().sort((a, b) => (a.rank || 99) - (b.rank || 99)) : standings).map(t => [(cur.champ ? t.rank : t.seed) || '–', tchip(cur, t.id), rec(t.w, t.l, t.t), {h: streakTag(teamStreak(cur, t.id, Math.min(cur.regPeriods, lastP) + 1))}, f2(t.pf), f2(t.pa),
      TT(t.id).apW != null ? rec(TT(t.id).apW, TT(t.id).apL, TT(t.id).apT) : '–', TT(t.id).score != null ? TT(t.id).score : '–', TT(t.id).luck != null ? {h: `<span class="${TT(t.id).luck > 0 ? 'pos' : 'negc'}">${sgn(TT(t.id).luck)}</span>`, v: TT(t.id).luck} : '–',
      {h: spark(((cx.tw || {})[t.id] || []).map(z => z.pts), mcolor(t.owner))}]), {phoneHide: [9]}))(tid => (cx.team || {})[tid] || {}),
    'Regular season. Press and hold (or hover) a column name with a dotted line for what it means. On a phone, slide the table sideways for the rest.')}
  <div class="two">
  ${sec(`Power rankings${regWeeks.length ? ' · week ' + regWeeks[regWeeks.length - 1] : ''} <a class="more" href="#/power/${cur.year}">All weeks →</a>`, table(
    [{t: '#'}, {t: 'Team', l: 1}, {t: 'Score', def: 'Power score: 45% all-play win %, 25% win %, 30% scoring over the last three weeks.'}],
    pw.map(([tid, sc, tag], i) => [i + 1, pwChip(cur, tid, regWeeks[regWeeks.length - 1], tag), f1(sc)]), {sort: false}),
    'Tap the i for commentary. Our formula: all-play record, win %, and the last three weeks of scoring.')}
  ${X.feed.length ? sec(`League activity <a class="more" href="#/activity/${X.feed[0].y}">All weeks →</a>`, feedList(act)) : ''}
  </div>
  <div class="dk2">
  ${sec('Milestone watch', `<div class="list">${X.milestones.watch.slice(0, 8).map(w => `<div class="li">${mchip(w.m)}<span>${f0(w.left)} ${X.milestones.labels[w.kind]} away from ${f0(w.next)}</span></div>`).join('')}</div>`)}
  </div>
  ${installHint()}
  ${sec('Explore', `<div class="tiles">${navGroups((h, i, t) => `<a class="tile" href="${h}">${ic(i)}${t}</a>`, g => `<div class="navh">${g}</div>`)}</div>`)}
  `;
};
function feedList(items) {
  if (!items.length) return empty('No activity yet.');
  let last = '', html = '';
  items.forEach(f => {
    const head = `${f.y} · week ${f.wk}`;
    if (head !== last) { html += `<div class="fh">${head}</div>`; last = head; }
    if (f.type === 'record') { const r = RECS[f.rec]; html += `<a class="fi" href="#/record/${f.rec}"><span class="fe">${ic('up')}</span><span><b>${esc(mname(f.m))}</b> ${f.lead ? 'took the all-time lead' : 'set a new record'}: ${esc(r.name)} <span class="sub">${fmtRec(r, f.v)} ${esc(unitOf(r, f.v))}</span></span></a>`; }
    else if (f.type === 'milestone') html += `<a class="fi" href="#/manager/${f.m}"><span class="fe">${ic('target')}</span><span><b>${esc(mname(f.m))}</b> reached ${f0(f.n)} ${esc(X.milestones.labels[f.kind])}</span></a>`;
    else if (f.type === 'badge') { const b = BADGES[f.badge]; html += `<a class="fi" href="#/badges/${f.m}"><span class="fe">${bicon(b.kind)}</span><span><b>${esc(mname(f.m))}</b> earned “${esc(b.name)}” <span class="sub">${esc(b.desc)}</span></span></a>`; }
  });
  return `<div class="feed">${html}</div>`;
}

// ================================================================ HISTORY
TITLES.history = 'League history';
function recordsHeld(m) { return X.records.filter(r => ['career', 'season', 'matchup', 'player'].includes(r.cat) && !dubious(r) && r.top[0] && r.top[0].m === m).length; }
function badgeCount(m, kind) { return X.badges.filter(b => !kind || b.kind === kind).reduce((a, b) => a + b.earned.filter(e => e.m === m).length, 0); }
PAGES.history = (tab = 'alltime', metric = 'rating', y = 'all') => {
  y = yearOf(y);
  const link = (t, k, yy) => `#/history/${t}/${k}/${yy}`;
  const HS = S.slice().reverse().filter(s => inYear(y, s.year) && hasGames(s));   // no honours before a season's first game
  const C = X.managers;
  const ms = mids.slice().sort((a, b) => (C[b].rating || 0) - (C[a].rating || 0));
  const trophies = m => medals(C[m].titles, C[m].second, C[m].third, C[m].lastPlace) || '–';
  let body;
  if (tab === 'playoff') body = table([{t: 'Manager', l: 1}, {t: 'Appearances'}, {t: 'Playoff record'}, {t: 'Win %'}, {t: 'Medals'}, {t: 'Medal score'}, {t: 'Titles'}, {t: 'Trophies', l: 1}],
    ms.map(m => [mchip(m), C[m].playoffApps, rec(C[m].poW, C[m].poL), p3((C[m].poW) / ((C[m].poW + C[m].poL) || 1)), C[m].medals, C[m].medalScore, C[m].titles, trophies(m)]));
  else if (tab === 'advanced') body = table([{t: 'Manager', l: 1}, {t: 'Draft value'}, {t: 'Move value'}, {t: 'Lineup efficiency'}, {t: 'Opponents\' points per game'}, {t: 'Luck'}, {t: 'Top-half %'}, {t: 'Records'}, {t: 'Badges'}, {t: 'Points share'}, {t: 'Average season score'}],
    ms.map(m => [mchip(m), sgn(C[m].draftValue), sgn(C[m].txValue), pc(C[m].coach), f2(C[m].sos), sgn(C[m].luck, 2), pc(C[m].topHalfPct), recordsHeld(m), badgeCount(m, 'good') + ' / ' + badgeCount(m, 'bad'), pc(C[m].share), f1(C[m].avgScore)]));
  else body = table([{t: 'Manager', l: 1}, {t: 'Rating'}, {t: 'Record'}, {t: 'Win %'}, {t: 'PPG'}, {t: 'All-play'}, {t: 'All-play %'}, {t: 'Seasons'}, {t: 'Best'}, {t: 'Trophies', l: 1}],
    ms.map(m => [mchip(m, C[m].years.join(', ')), C[m].rating, rec(C[m].w, C[m].l, C[m].t), p3(C[m].winPct), f2(C[m].ppg), rec(C[m].apW, C[m].apL, C[m].apT), p3(C[m].apPct), C[m].seasons, C[m].best ? ord(C[m].best) : '–', trophies(m)]));
  const tlnk = (s, tid) => tid == null ? '–' : tchip(s, tid);
  const champRows = HS.map(s => { const A = XS(s.year).awards; return [`<a href="#/season/${s.year}">${s.year}</a>`, tlnk(s, A.champ), tlnk(s, A.second), tlnk(s, A.third), tlnk(s, A.regChamp), tlnk(s, A.pointsChamp), tlnk(s, A.apChamp)]; });
  const chumpRows = HS.map(s => { const A = XS(s.year).awards; return [`<a href="#/season/${s.year}">${s.year}</a>`, tlnk(s, A.last), tlnk(s, A.regLast), tlnk(s, A.lowScorer), tlnk(s, A.worstAll)]; });
  const topRows = HS.map(s => { const A = XS(s.year).awards; return [`<a href="#/season/${s.year}">${s.year}</a>`, tlnk(s, A.bestDraft), tlnk(s, A.bestMgr), tlnk(s, A.bestCoach), tlnk(s, A.hardest), tlnk(s, A.luckiest)]; });
  const worstRows = HS.map(s => { const A = XS(s.year).awards; return [`<a href="#/season/${s.year}">${s.year}</a>`, tlnk(s, A.worstDraft), tlnk(s, A.worstMgr), tlnk(s, A.worstCoach), tlnk(s, A.easiest), tlnk(s, A.unluckiest)]; });
  const METRICS = [['rating', 'League rating'], ['score', 'Season score'], ['share', 'Points share'], ['finish', 'Final rank'], ['draftRank', 'Draft rank'], ['mgrRank', 'Moves rank'], ['coachRank', 'Lineup rank'], ['sos', 'Strength of schedule'], ['luck', 'Luck']];
  const val = (s, m, key) => {
    const t = s.teams.find(t => t.owner === m); if (!t) return null;
    if (key === 'rating') return (X.elo.seasonEnd[s.year] || {})[m];
    if (key === 'finish') return s.champ ? t.rank : t.seed;
    return XS(s.year).team[t.id][key];
  };
  if (!METRICS.some(k => k[0] === metric)) metric = 'rating';
  if (!['alltime', 'playoff', 'advanced'].includes(tab)) tab = 'alltime';
  const inv = ['finish', 'draftRank', 'mgrRank', 'coachRank'].includes(metric);
  const series = mids.map(m => ({label: mname(m), color: mcolor(m), pts: S.map((s, i) => [i, val(s, m, metric)])})).filter(x => x.pts.some(p => p[1] != null));
  return `
  ${sec('Standings', tabs([['alltime', 'All-time', link('alltime', metric, y)], ['playoff', 'Playoffs', link('playoff', metric, y)], ['advanced', 'Advanced', link('advanced', metric, y)]], tab) + body,
    tab === 'advanced' ? 'Draft and move value are points gained over expectation. Lineup efficiency = points scored ÷ best possible lineup. Luck = wins above what your weekly scores earned. <a href="#/about">How stats work</a>.' : 'Ordered by league rating (Elo from every game); tap a column to re-sort. Regular-season games. All-play = your record if you played every team every week.')}
  ${sec(`Season honors ${seasonSel(yy => link(tab, metric, yy), y)}`, `
    <h3>Champions</h3>${table([{t: 'Season'}, {t: 'Champion', l: 1}, {t: '2nd', l: 1}, {t: '3rd', l: 1}, {t: 'Regular season', l: 1}, {t: 'Points', l: 1}, {t: 'All-play', l: 1}], champRows, {sort: false})}
    <h3>Chumpions</h3>${table([{t: 'Season'}, {t: 'Fantasy loser', l: 1}, {t: 'Last in the regular season', l: 1}, {t: 'Lowest scorer', l: 1}, {t: 'Worst all-around', l: 1}], chumpRows, {sort: false})}
    <h3>Top ranks</h3>${table([{t: 'Season'}, {t: 'Best drafter', l: 1}, {t: 'Best moves', l: 1}, {t: 'Best lineups', l: 1}, {t: 'Hardest schedule', l: 1}, {t: 'Luckiest', l: 1}], topRows, {sort: false})}
    <h3>Worst ranks</h3>${table([{t: 'Season'}, {t: 'Worst drafter', l: 1}, {t: 'Worst moves', l: 1}, {t: 'Worst lineups', l: 1}, {t: 'Easiest schedule', l: 1}, {t: 'Unluckiest', l: 1}], worstRows, {sort: false})}`,
    'Pick a season to see just that year.')}
  ${tab === 'advanced' ? lineupWhatIfAll(y) : ''}
  ${sec('Trends by season', select('Metric', METRICS.map(([k, t]) => [link(tab, k, y), t]), link(tab, metric, y)) +
    lineChart(series, S.map(s => String(s.year)), inv ? {rank: true, max: Math.max(...S.map(s => s.teams.length))} : {}), (inv ? '1 = best. ' : '') + 'Tap the chart for values; tap a name to spotlight one manager.')}
  `;
};

// ================================================================ SEASON
TITLES.season = 'Season';
PAGES.season = (y = latest.year, tab = 'overview', sub, extra) => {
  const s = SY(y) || latest; y = s.year;
  const T = [['overview', 'Overview'], ['teams', 'Teams'], ['games', 'Matchups'], ['playoffs', 'Playoffs'], ['draft', 'Draft'], ['moves', 'Moves'], ['players', 'Players'], ['badges', 'Badges'], ['records', 'Records']];
  const head = `<div class="ph"><h1>${y} season</h1>${select('Season', S.slice().reverse().map(x => [`#/season/${x.year}/${tab}`, String(x.year)]), `#/season/${y}/${tab}`)}</div>` +
    tabs(T.map(([id, l]) => [id, l, `#/season/${y}/${id}`]), tab, 'pin');
  const fn = {overview: seasonOverview, teams: seasonTeams, games: seasonGames, playoffs: seasonPlayoffs, draft: seasonDraft, moves: seasonMoves, players: seasonPlayers, badges: seasonBadges, records: seasonRecords}[tab] || seasonOverview;
  return head + fn(s, sub, extra);
};
function seasonSummary(s) {
  const x = XS(s.year), A = x.awards, n = s.teams.length;
  const nm = tid => `<b>${esc(team(s, tid).name)}</b> (${esc(mname(mgrOf(s, tid)))})`;
  const T = tid => x.team[tid];
  if (!hasGames(s)) return `<p class="lede">The ${s.year} season has not started yet: ${n} teams, ${s.regPeriods} regular-season weeks and ${s.playoffTeams} playoff spots. Standings, stats and charts fill in after the first week.</p>`;
  let t = `${s.year} ${s.champ ? 'had' : 'has'} ${n} teams and ${s.playoffTeams} playoff spots, with ${s.regPeriods} regular-season weeks${s.year <= 2025 ? ' and two-week playoff rounds' : ''}. `;
  if (A.regChamp != null) t += `${nm(A.regChamp)} ${s.regDone ? 'finished the regular season on top' : 'leads the standings'} at ${rec(T(A.regChamp).w, T(A.regChamp).l, T(A.regChamp).t)}. `;
  if (A.pointsChamp != null) t += `${nm(A.pointsChamp)} ${s.regDone ? 'scored' : 'has scored'} the most points (${f2(T(A.pointsChamp).pf)}), and ${nm(A.apChamp)} owns the best all-play record (${rec(T(A.apChamp).apW, T(A.apChamp).apL, T(A.apChamp).apT)}). `;
  if (A.champ != null) {
    const fin = G.find(g => g.s === s && g.tier === 'WINNERS_BRACKET' && g.p === s.finalPeriod && (g.h === A.champ || g.a === A.champ));
    if (fin) { const me = fin.h === A.champ, ms = me ? fin.hs : fin.as, os = me ? fin.as : fin.hs; t += `In the final, ${nm(A.champ)} beat ${nm(me ? fin.a : fin.h)} ${f2(ms)}–${f2(os)} to win the title. `; }
    if (A.last != null) t += `${nm(A.last)} finished last.`;
  }
  if (A.luckiest != null && x.team[A.luckiest].luck > 0.5) t += ` Luckiest team: ${nm(A.luckiest)} (${sgn(x.team[A.luckiest].luck)} wins above expectation).`;
  return `<p class="lede">${t}</p>`;
}
function seasonOverview(s, mockTid) {
  const y = s.year, x = XS(y), A = x.awards, tids = s.teams.map(t => t.id);
  if (!hasGames(s)) {   // before week 1: who is in, and the first games
    const first = Math.min(...(s.upcoming || []).map(u => u.p)), ups = (s.upcoming || []).filter(u => u.p === first);
    return `${seasonSummary(s)}${ups.length ? sec(`First up: ${periodLabel(s, first, ups[0].tier)}`, `<div class="games">${ups.map(u => matchupPreview(s, u)).join('')}</div>`) : ''}${sec('Teams', seasonTeams(s))}`;
  }
  const podium = A.champ != null ? `<div class="podium">${[[A.second, 2], [A.champ, 1], [A.third, 3]].map(([tid, p]) => tid == null ? '' : `<a class="pod p${p}" href="#/team/${y}/${tid}">${medal(p)}${tlogo(s, tid, 54)}<b>${esc(team(s, tid).name)}</b><span class="sub">${esc(mname(mgrOf(s, tid)))}</span></a>`).join('')}</div>` : '';
  const aw = (label, tid, v) => tid == null ? '' : `<a class="award" href="#/team/${y}/${tid}">${tlogo(s, tid, 34)}<div><div class="k">${label}</div><b>${esc(team(s, tid).name)}</b><div class="sub">${v}</div></div></a>`;
  const T = tid => x.team[tid];
  const awards = `<div class="awards">${aw('Regular-season champ', A.regChamp, rec(T(A.regChamp).w, T(A.regChamp).l))}${aw('Points champ', A.pointsChamp, f2(T(A.pointsChamp).pf) + ' pts')}${aw('All-play champ', A.apChamp, rec(T(A.apChamp).apW, T(A.apChamp).apL))}${A.last != null ? aw(skull() + ' Fantasy loser', A.last, ordFinish(s, A.last) + (punishShort(s.year) ? ' · ' + punishShort(s.year) : '')) : ''}${aw('Lowest scorer', A.lowScorer, f2(T(A.lowScorer).pf) + ' pts')}${aw('Worst all-around', A.worstAll, 'record + points + all-play')}</div>`;
  const clinched = !s.champ && s.teams.some(t => t.x && CLINCH[t.x.clinch]);
  const ord_ = s.teams.slice().sort((a, b) => s.champ ? (a.rank || 99) - (b.rank || 99) : (a.seed || 99) - (b.seed || 99));
  // standings place after a given regular-season week (wins, then points), for the Move column while the season is on
  const placeAt = wk => s.teams.map(t => { const r = (x.tw[t.id] || []).filter(z => z.wk <= wk); return {id: t.id, w: r.filter(z => z.res === 'W').length + r.filter(z => z.res === 'T').length / 2, pf: r.reduce((q, z) => q + z.pts, 0)}; })
    .sort((a, b) => b.w - a.w || b.pf - a.pf).map(z => z.id);
  const lastWk = Math.max(0, ...Object.values(x.tw).flat().map(z => z.wk)), showMove = !s.regDone && lastWk >= 2;
  // places from the weekly standings ranks (the same order the bump chart uses); wins-then-points if missing
  const rankAt = (tid, k) => { const r = (x.standings || {})[tid]; return r && r[k - 1] != null ? r[k - 1] : null; };
  const viaRanks = showMove && s.teams.every(t => rankAt(t.id, lastWk) != null && rankAt(t.id, lastWk - 1) != null);
  const nowP = !showMove ? [] : viaRanks ? s.teams.slice().sort((a, b) => rankAt(a.id, lastWk) - rankAt(b.id, lastWk)).map(t => t.id) : placeAt(lastWk);
  const prevP = !showMove ? [] : viaRanks ? s.teams.slice().sort((a, b) => rankAt(a.id, lastWk - 1) - rankAt(b.id, lastWk - 1)).map(t => t.id) : placeAt(lastWk - 1);
  // the standings are a regular-season table (record, points, all-play), so the streak stops there too:
  // the owner found a Toilet Bowl win showing as W1 beside a 5–9 record confusing. Team pages and Gamecenter show today's streak.
  const lastP = Math.min(s.regPeriods, Math.max(0, ...G.filter(g => g.s === s).map(g => g.p))) + 1;
  const cols = [{t: s.champ ? 'Finish' : 'Seed'}].concat(showMove ? [{t: 'Move'}] : []).concat([{t: 'Team', l: 1}, {t: 'Record'}, {t: 'Streak', def: 'Wins or losses in a row in the regular season. Playoff and Toilet Bowl games are not counted here.'}, {t: 'Points for'}, {t: 'Points against'}, {t: 'All-play'}, {t: 'Score'}, {t: 'Luck'}, {t: 'Points by week', l: 1}]).concat(s.champ ? [{t: 'Seed'}] : clinched ? [{t: 'Playoffs', l: 1, def: false}] : []);
  const standings = table(cols,
    ord_.map(t => [(s.champ ? t.rank : t.seed) || '–'].concat(showMove ? [{h: moveTag(prevP.indexOf(t.id) - nowP.indexOf(t.id)), v: prevP.indexOf(t.id) - nowP.indexOf(t.id)}] : []).concat([tchip(s, t.id), rec(t.w, t.l, t.t), {h: streakTag(teamStreak(s, t.id, lastP))}, f2(t.pf), f2(t.pa), rec(T(t.id).apW, T(t.id).apL, T(t.id).apT), T(t.id).score, {h: `<span class="${T(t.id).luck > 0 ? 'pos' : 'negc'}">${sgn(T(t.id).luck)}</span>`, v: T(t.id).luck},
      {h: spark((x.tw[t.id] || []).map(z => z.pts), mcolor(t.owner))}]).concat(s.champ ? [t.seed || '–'] : clinched ? [clinchPill(t)] : [])), {phoneHide: [cols.findIndex(c => c.t === 'Points by week')]});
  const weeks = (x.standings[tids[0]] || []).map((_, i) => 'W' + (i + 1));
  const bump = lineChart(tids.map(t => ({label: team(s, t).name, short: mname(mgrOf(s, t)), color: mcolor(mgrOf(s, t)), pts: (x.standings[t] || []).map((r, i) => [i, r])})), weeks, {rank: true, max: tids.length, xtitle: i => 'After week ' + (i + 1)});
  const ap = tids.slice().sort((a, b) => T(b).apPct - T(a).apPct);
  const sos = tids.slice().sort((a, b) => T(a).sosRank - T(b).sosRank);
  const mt = mockTid != null && tids.includes(+mockTid) ? +mockTid : (A.regChamp ?? tids[0]);
  const mock = x.mock[mt] || {};
  const real = mock[mt] || [0, 0, 0], swaps = tids.filter(b => b !== mt && mock[b]).map(b => ({b, r: mock[b], d: mock[b][0] - real[0]})).sort((p, q) => q.r[0] - p.r[0] || p.r[1] - q.r[1]);
  const avgW = swaps.length ? swaps.reduce((a_, z) => a_ + z.r[0], 0) / swaps.length : real[0], gap = real[0] - avgW;
  const swapLede = swaps.length ? `<p class="lede"><b>${esc(team(s, mt).name)}</b> really went <b>${rec(...real)}</b>. With another team's schedule they would have won between ${swaps[swaps.length - 1].r[0]} and ${swaps[0].r[0]} games, ${f1(avgW)} on average. ${Math.abs(gap) < 0.5 ? 'Their real schedule made little difference.' : `Their real schedule ${gap > 0 ? 'helped' : 'cost'} them about ${plural(Math.round(Math.abs(gap)), 'win')}.`}</p>` : '';
  const pwWeeks = Object.keys(x.power).map(Number).sort((a, b) => a - b);
  const pw = pwWeeks.length ? x.power[pwWeeks[pwWeeks.length - 1]] : [];
  const pwHist = lineChart(tids.map(t => ({label: team(s, t).name, short: mname(mgrOf(s, t)), color: mcolor(mgrOf(s, t)), pts: pwWeeks.map((w, i) => [i, x.power[w].findIndex(r => r[0] === t) + 1])})), pwWeeks.map(w => 'W' + w), {rank: true, max: tids.length, xtitle: i => 'After week ' + pwWeeks[i]});
  return `${seasonSummary(s)}${podium}${awards}
  ${sec('Standings', standings, 'Score = our 0–100 season grade (all-play, record, points). Luck = wins above what your scores earned.')}
  ${oddsSection(s)}
  ${oddsChart(s)}
  ${sec('Standings by week', bump, 'Rank after each regular-season week. Tap the chart for a week; tap a name to spotlight one team.')}
  <div class="two">
  ${sec('All-play standings', table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Record'}, {t: '%'}], ap.map((t, i) => [i + 1, tchip(s, t), rec(T(t).apW, T(t).apL, T(t).apT), p3(T(t).apPct)])), 'Your record if you played every team every week.')}
  ${sec('Strength of schedule', table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Opponents\' points per game'}, {t: 'Luck'}], sos.map(t => [T(t).sosRank, tchip(s, t), f2(T(t).sos), sgn(T(t).luck)])), '1 = faced the highest-scoring opponents.')}
  </div>
  ${sec(`Power rankings <a class="more" href="#/power/${y}">Other weeks →</a>`, table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Score', def: 'Power score: 45% all-play win %, 25% win %, 30% scoring over the last three weeks.'}], pw.map(([t, sc, tag], i) => [i + 1, pwChip(s, t, pwWeeks[pwWeeks.length - 1], tag), f1(sc)]), {sort: false}),
    pwWeeks.length ? `After week ${pwWeeks[pwWeeks.length - 1]}. Tap the i for commentary.` : '')}
  ${pwWeeks.length > 1 ? sec('Power rank by week', pwHist) : ''}
  ${!s.champ ? tradeBlock(s) : ''}
  ${sec('What if: schedule swap', select('Team', tids.map(t => [`#/season/${y}/overview/${t}`, team(s, t).name]), `#/season/${y}/overview/${mt}`) + swapLede +
    table([{t: 'If they had played the schedule of', l: 1}, {t: 'Record'}, {t: 'Against their real record'}], swaps.map(z => [tchip(s, z.b), rec(...z.r), {h: z.d > 0 ? `<span class="pos">${plural(z.d, 'more win')}</span>` : z.d < 0 ? `<span class="negc">${plural(-z.d, 'fewer win')}</span>` : '<span class="sub">same</span>', v: z.d}]), {sort: false}),
    'Same team, same weekly scores, different opponents: each row replays the season against the opponents that team faced. It shows how much the schedule alone helped or hurt.')}
  ${lineupWhatIf(s)}
  `;
}
function ordFinish(s, tid) { const t = team(s, tid); return t.rank ? ord(t.rank) + ' place' : ''; }
function seasonTeams(s) {
  const x = XS(s.year);
  return `<div class="cards">${s.teams.slice().sort((a, b) => (a.rank || a.seed || 99) - (b.rank || b.seed || 99)).map(t => `<a class="tcard" href="#/team/${s.year}/${t.id}">${tlogo(s, t.id, 48)}<div><b>${esc(t.name)}</b><div class="sub">${esc(mname(t.owner))} · ${rec(t.w, t.l, t.t)} · ${f2(t.pf)} pts</div><div class="sub">${s.champ ? ord(t.rank) + ' place' : 'Seed ' + (t.seed || '–')}${hasGames(s) ? ' · score ' + x.team[t.id].score : ''}${s.picks.length && x.grades[t.id] ? ' · draft ' + x.grades[t.id].grade : ''}</div></div></a>`).join('')}</div>`;
}
function seasonGames(s) {
  const gs = G.filter(g => g.s === s && g.reg);
  if (!gs.length) return empty('No games yet.');
  const hi = gs.reduce((a, b) => b.comb > a.comb ? b : a), lo = gs.reduce((a, b) => b.comb < a.comb ? b : a);
  const cl = gs.reduce((a, b) => b.margin < a.margin ? b : a), bl = gs.reduce((a, b) => b.margin > a.margin ? b : a);
  const c = (k, g, v) => `<a class="stat" href="${gameLink(g)}"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${esc(team(s, g.h).name)} vs ${esc(team(s, g.a).name)} · wk ${g.p}</div></a>`;
  const ps = [...new Set(G.filter(g => g.s === s).map(g => g.p))].sort((a, b) => b - a);
  return `<div class="stats">${c('Highest shootout', hi, f2(hi.comb))}${c('Lowest combined', lo, f2(lo.comb))}${c('Closest game', cl, f2(cl.margin))}${c('Biggest blowout', bl, f2(bl.margin))}</div>
  ${ps.map(p => { const wg = G.filter(g => g.s === s && g.p === p); const avg = wg.reduce((a, g) => a + g.hs + g.as, 0) / (2 * wg.length);
    return sec(`${periodLabel(s, p, wg[0].tier === 'NONE' ? 'NONE' : 'WINNERS_BRACKET')}${wg[0].tier === 'NONE' ? '' : ' · ' + weeksOf(s, p).map(w => 'wk ' + w).join(' + ')} <span class="sub">avg ${f2(avg)}</span> <a class="more" href="#/recap/${s.year}/${p}">Recap →</a>`,
      `<div class="games">${wg.map(g => gameCard(g, g.tier !== 'NONE' ? periodLabel(s, g.p, g.tier, g) : '')).join('')}</div>`); }).join('')}`;
}
function seasonPlayoffs(s, view) {
  const po = G.filter(g => g.s === s && !g.reg);
  if (!s.regDone) return empty('The regular season is still being played.');
  const brackets = sec('Brackets', bracketTabs(s, view, v => `#/season/${s.year}/playoffs/${v}`));
  if (!po.length) return brackets + `<p class="note">${s.playoffTeams} teams make the playoffs. Results appear here as rounds finish.</p>`;
  const wb = po.filter(g => g.tier === 'WINNERS_BRACKET');
  const top = (wb.length ? wb : po).reduce((a, b) => Math.max(b.hs, b.as) > Math.max(a.hs, a.as) ? b : a);
  const cl = wb.length ? wb.reduce((a, b) => b.margin < a.margin ? b : a) : null, bl = wb.length ? wb.reduce((a, b) => b.margin > a.margin ? b : a) : null;
  const fin = wb.find(g => g.p === s.finalPeriod);
  const rounds = [...new Set(po.map(g => g.p))].sort((a, b) => a - b);
  return `${brackets}<div class="stats">${card('Top score', f2(Math.max(top.hs, top.as)), esc(team(s, top.hs > top.as ? top.h : top.a).name), gameLink(top))}${cl ? card('Closest playoff game', f2(cl.margin), esc(team(s, cl.h).name) + ' vs ' + esc(team(s, cl.a).name), gameLink(cl)) : ''}${bl ? card('Biggest playoff win', f2(bl.margin), esc(team(s, bl.hs > bl.as ? bl.h : bl.a).name), gameLink(bl)) : ''}${fin ? card('Title margin', f2(fin.margin), esc(team(s, fin.win === 'HOME' ? fin.h : fin.a).name), gameLink(fin)) : ''}</div>
  ${rounds.map(p => sec(`${periodLabel(s, p, 'WINNERS_BRACKET')} <span class="sub">${weeksOf(s, p).map(w => 'wk ' + w).join(' + ')}</span>`, `<div class="games">${po.filter(g => g.p === p).sort((a, b) => (a.tier === 'WINNERS_BRACKET' ? 0 : 1) - (b.tier === 'WINNERS_BRACKET' ? 0 : 1)).map(g => gameCard(g, periodLabel(s, g.p, g.tier, g))).join('')}</div>`)).join('')}
  <p class="note">${s.playoffTeams} teams make the playoffs.${s.year <= 2025 ? ' Rounds were two weeks long, so scores are two-week totals.' : ''}</p>`;
}
function seasonBadges(s) {
  const list = X.badges.map(b => [b, b.earned.filter(e => e.y === s.year)]).filter(([, e]) => e.length);
  if (!list.length) return empty('No badges yet this season.');
  return ['good', 'bad'].map(kind => sec(kind === 'good' ? 'Achievements' : 'Blunders', `<div class="badges">${list.filter(([b]) => b.kind === kind).map(([b, e]) => `<div class="badge ${kind}"><div class="bn">${bicon(kind)} ${esc(b.name)}</div><div class="sub">${esc(b.desc)}</div><div class="be">${e.map(x => `<a href="#/team/${s.year}/${x.tid}">${esc(team(s, x.tid).name)}</a>${x.wk ? ` <span class="sub">${gameA(earnedGame(x), 'wk ' + x.wk)}</span>` : ''}`).join(', ')}</div></div>`).join('')}</div>`)).join('');
}
function seasonRecords(s) {
  const rows = [];
  X.records.forEach(r => {
    if (!['season', 'matchup', 'player', 'stats', 'draft'].includes(r.cat)) return;
    const i = r.top.findIndex(e => e.y === s.year);
    if (i >= 0 && i < 10) rows.push([r, r.top[i], i + 1]);
  });
  rows.sort((a, b) => a[2] - b[2]);
  return sec(`Record-book marks set in ${s.year}`, table([{t: 'Rank'}, {t: 'Record', l: 1}, {t: 'Who', l: 1}, {t: 'Value'}, {t: 'When', l: 1}],
    rows.map(([r, e, i]) => [i, `<a href="#/record/${r.id}">${esc(r.name)}</a>`, entryWho(e), fmtRec(r, e.v), entryWhen(e)])), 'Entries from this season in the all-time top 10 of each record.');
}

// ================================================================ TEAM SEASON PAGE
TITLES.team = 'Team';
PAGES.team = (y, tid) => {
  const s = SY(y); if (!s || !s.teams.some(t => t.id === +tid)) return notFound('Team');
  tid = +tid; const t = team(s, tid), x = XS(y), T = x.team[tid] || {}, rows = x.tw[tid] || [];
  const gr = x.grades[tid] || {};
  const allGames = G.filter(g => g.s === s && (g.h === tid || g.a === tid)).sort((a, b) => a.p - b.p);
  const list = allGames.map(g => { const me = g.h === tid, ms = me ? g.hs : g.as, os = me ? g.as : g.hs, opp = me ? g.a : g.h; const r = g.win === 'TIE' ? 'T' : (g.win === 'HOME') === me ? 'W' : 'L';
    return [`<a href="${gameLink(g)}">${g.reg ? 'Wk ' + g.p : periodLabel(s, g.p, g.tier, g)}</a>`, tchip(s, opp), `<span class="${r === 'W' ? 'pos' : 'negc'}">${r}</span> ${f2(ms)}–${f2(os)}`, sgn(ms - os, 2)]; });
  const roster = (s.rosters[tid] || []);
  const badges = X.badges.flatMap(b => b.earned.filter(e => e.y === s.year && e.tid === tid).map(e => { const g = earnedGame(e), tag = g ? 'a' : 'span'; return `<${tag} class="pill ${b.kind}"${g ? ` href="${gameLink(g)}"` : ''}>${bicon(b.kind)} ${esc(b.name)}${e.wk ? ' · wk ' + e.wk : ''}</${tag}>`; })).join(' ');
  const played = Object.entries(x.players).map(([pi, d]) => [+pi, d[tid]]).filter(([, v]) => v).sort((a, b) => b[1].pts - a[1].pts);
  const how = pi => { const pk = s.picks.find(p => p.pi === pi && p.team === tid); if (pk) return (pk.keeper ? 'Keeper ' : 'Drafted ') + pk.r + '.' + String(pk.n - (pk.r - 1) * s.teams.length).padStart(2, '0');
    const tr = s.trades.find(z => (z.sides[tid] || []).includes(pi)); if (tr) return 'Trade, wk ' + tr.wk;
    const mv = s.tx.find(z => z.team === tid && z.add.includes(pi)); return mv ? (mv.k === 'W' ? 'Waivers' : 'Free agent') + ', wk ' + mv.wk : ''; };
  const pos = x.posRoom[tid] || {};
  const E = t.x || {}, ES = E.stats || {}, sum = ids => ids.reduce((a, k) => a + (ES[k] || 0), 0);
  const streak = E.streak && E.streak[1] ? `${E.streak[0] === 'WIN' ? 'Won' : E.streak[0] === 'LOSS' ? 'Lost' : 'Tied'} ${E.streak[1]}` : '';
  const espn = `<div class="list">${fact('Home / away record', E.home ? `${rec(...E.home)} home · ${rec(...E.away)} away` : '')}${fact(s.regDone ? 'Streak to end the regular season' : 'Current streak', streak)}${!s.champ ? fact('Playoff status', CLINCH[E.clinch] || '') : ''}
    ${fact("ESPN's draft-day projection", E.proj0 ? ord(E.proj0) + ' place' : '')}${!s.champ ? fact("ESPN's projection now", E.proj ? ord(E.proj) + ' place' : '') + fact('Waiver order', E.waiver ? ord(E.waiver) : '') : ''}
    ${!s.champ && E.sim ? fact("ESPN's playoff chance", pct0(E.sim.po)) + (E.sim.w != null ? fact("ESPN's projected record", rec(E.sim.w, E.sim.l)) : '') : ''}
    ${fact('Pickups / drops', `${t.tc.adds} / ${t.tc.drops}`)}${fact('Trades', t.tc.trades)}${fact('Lineup changes', t.tc.moves)}${fact('Moves to injured reserve', t.tc.ir)}</div>`;
  const totals = [['Passing yards', sum([3])], ['Passing touchdowns', sum([4])], ['Interceptions thrown', sum([20])], ['Rushing yards', sum([24])], ['Rushing touchdowns', sum([25])], ['Receptions', sum([53])], ['Receiving yards', sum([42])], ['Receiving touchdowns', sum([43])],
    ['Fumbles lost', sum([72])], ['Field goals made', sum([80, 77, 198, 201])], ['Extra points', sum([86])], ['Sacks (D/ST)', sum([99])], ['Takeaways (D/ST)', sum([95, 96])], ['Return and defensive touchdowns', sum([93, 101, 102, 103, 104])]];
  // header in the team's color (the manager's chart color; light ones fall back to the league green) and scoreboard numbers
  const tc = tcolor(s, tid);
  const pwW = Object.keys(x.power).map(Number).sort((a, b) => a - b), pwR = pwW.length ? x.power[pwW[pwW.length - 1]].findIndex(r => r[0] === tid) + 1 : 0;
  const big = (v, k, d = '') => `<div class="bign"><div class="v">${v}</div><div class="k">${k}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
  const games = rows.length, stk = teamStreak(s, tid, Math.max(0, ...allGames.map(g => g.p)) + 1);
  return `<div class="thead2" style="--tc:${tc}">${tlogo(s, tid, 84)}<div><div class="k">${y} · ${s.champ ? ord(t.rank) + ' place' : 'seed ' + (t.seed || '–')}</div><h1>${esc(t.name)}</h1><div class="sub">${mlink(t.owner)}</div></div></div>
  ${hasGames(s) ? `<div class="bigrow">${big(rec(t.w, t.l, t.t), 'Record', 'Regular season')}${big(f2(t.pf), 'Points for', games ? f2(t.pf / games) + ' a week' : '')}${pwR ? big('#' + pwR, s.champ ? 'Final power rank' : 'Power rank') : ''}${big(streakTag(stk), s.champ ? 'Last streak' : 'Streak')}</div>` : ''}
  <div class="row">${hasGames(s) ? `<button type="button" class="btn" onclick="shareManager('${t.owner}', ${y})">Share this season as a picture</button><a class="btn" href="#/wrapped/${y}/${t.owner}">Season Wrapped →</a>` : ''}</div>
  ${select('Season team', S.flatMap(z => z.teams.filter(q => q.owner === t.owner).map(q => [`#/team/${z.year}/${q.id}`, `${z.year} · ${q.name}`])), `#/team/${y}/${tid}`)}
  ${teamWeek(s, tid)}
  ${!hasGames(s) ? `<p class="lede">The ${y} season has not started yet, so there are no results or rankings for this team. The page fills in after week 1.</p>` : stats([!s.champ && x.odds && x.odds[tid] ? (s.regDone && !(x.odds[tid].final > 0 || x.odds[tid].title > 0) ? (x.odds[tid].po > 0 ? card('Title odds', 'Out', 'knocked out of the playoffs') : '') : card(s.regDone ? 'Title odds' : 'Playoff odds', pct0(s.regDone ? x.odds[tid].title : x.odds[tid].po), s.regDone ? `final ${pct0(x.odds[tid].final)}` : `title ${pct0(x.odds[tid].title)}`)) : '', card('All-play', rec(T.apW, T.apL, T.apT), p3(T.apPct)), card('Points for rank', '#' + T.pfRank), card('Points against', f2(t.pa)), card('Season score', T.score, 'rank ' + T.scoreRank), card('Luck', sgn(T.luck), 'rank ' + T.luckRank), card('Schedule', f2(T.sos), 'rank ' + T.sosRank + ' (1 = hardest)'), card('Lineup efficiency', pc(T.coach), 'rank ' + T.coachRank), card('Draft', gr.grade || '–', sgn(gr.value) + ' pts · rank ' + (gr.rank || '–')), card('Moves value', sgn(T.txValue), 'rank ' + T.mgrRank)])}
  ${hasGames(s) ? scoutStrip(s, tid) : ''}
  ${badges ? sec('Badges', `<div class="pills">${badges}</div>`) : ''}
  ${!hasGames(s) ? '' : sec('Weekly points', barChart(rows.map(r => 'W' + r.wk), [{label: 'Points', color: (v, i) => rows[i].res === 'W' ? C_ACC : rows[i].res === 'L' ? C_NEG : C_DIM, vals: rows.map(r => r.pts)}],
    {legend: [[C_ACC, 'Win'], [C_NEG, 'Loss']], marks: {label: 'Opponent', vals: rows.map(r => r.oppPts)}, xtitle: i => 'Week ' + rows[i].wk, rowLabel: (s_, i) => rows[i].res === 'W' ? 'Won with' : rows[i].res === 'L' ? 'Lost with' : 'Tied with'}), 'Regular season. The white line is what the opponent scored.')}
  ${!hasGames(s) ? '' : sec('Results', table([{t: 'Week', l: 1}, {t: 'Opponent', l: 1}, {t: 'Score', l: 1, def: false}, {t: 'Margin'}], list, {sort: false}))}
  ${!hasGames(s) ? '' : sec('Position rooms', table([{t: 'Position', l: 1}, {t: 'Starter points'}], Object.entries(pos).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, f2(v)])), 'Regular-season points from started players at each position.')}
  ${Object.keys(ES).length ? sec('Team stat totals', table([{t: 'Stat', l: 1}, {t: 'Total'}], totals.map(([k, v]) => [k, f0(v)]), {sort: false}), "ESPN's season totals for this team's starting lineups, playoffs included.") : ''}
  ${sec('More from ESPN', espn)}
  ${E.block && E.block.length && !s.champ ? sec('On the trade block', `<div class="list">${E.block.map(pi => `<div class="li">${pchip(pi)}</div>`).join('')}</div>`, blockNote(s)) : ''}
  ${sec(s.champ ? 'Final roster' : 'Current roster', lineupTable(s, roster, 'Season pts', false))}
  ${!hasGames(s) ? '' : sec('Everyone who played for this team', table([{t: 'Player', l: 1}, {t: 'How', l: 1}, {t: 'Weeks'}, {t: 'Starts'}, {t: 'Points as a starter'}, {t: 'Bench points'}, {t: 'Best'}],
    played.map(([pi, v]) => [pchip(pi), how(pi), v.wk, v.st, f2(v.pts), f2(v.bench), v.best ? f2(v.best[0]) : '–'])))}
  `;
};
function lineupTable(s, rows, ptsLabel, total) {
  let sum = 0, psum = 0, np = 0;
  const hasProj = rows.some(r => r.length > 3);
  const body = rows.map(r => { const [pi, sl, pts, proj, line] = r; if (!isBench(sl)) { sum += pts || 0; if (proj != null) { psum += proj; np++; } }
    const beat = proj != null && pts != null ? (pts >= proj ? 'up' : 'down') : '';
    const r_ = [{h: `<span class="slot">${SLOTN[sl] || '?'}</span>`}, pchip(pi, (s === latest && r.length <= 3 ? injTag(pi) : '') + (line ? ` · <span class="line">${esc(line)}</span>` : '')), {h: `<b class="${beat}">${f2(pts)}</b>`, v: pts}];
    if (hasProj) r_.push(proj != null ? `<span class="sub">${f2(proj)}</span>` : '');
    return r_;
  });
  const cols = [{t: 'Slot', l: 1}, {t: 'Player', l: 1}, {t: ptsLabel}].concat(hasProj ? [{t: 'Proj.'}] : []);
  const html = table(cols, body.map((r, i) => Object.assign(r, {cls: isBench(rows[i][1]) ? 'bn' : ''})), {sort: false});
  return html + (total ? `<div class="tot">Starters: <b>${f2(sum)}</b>${np ? ` · proj. <b>${f2(psum)}</b>` : ''}</div>` : '');
}
// The team's lineup for the week in play, ESPN-app style (team page, newest season): starters then bench,
// each with the points so far (big) and ESPN's projection (under). Live numbers when games are on; between
// weeks (ESPN closes a week on Tuesday) s.preview already holds the next week, so it shows projections.
function teamWeek(s, tid) {
  if (s !== latest || s.champ) return '';
  let rows = null, wk = null, g = null;
  if (typeof liveGames === 'function' && s === liveSeason() && LIVE.games) {
    g = LIVE.games.find(z => z.H.tid === tid || z.A.tid === tid);
    if (g) { wk = g.wk; rows = (g.H.tid === tid ? g.H : g.A).ros.map(p => ({p, pi: p.pi, slot: p.slot, pts: p.pts, proj: p.proj, line: p.line, st: pState(p)})); }
  }
  if (!rows) {
    const wks = Object.keys(s.preview || {}).map(Number).filter(w => s.preview[w][tid]).sort((a, b) => a - b);
    if (!wks.length) return '';
    wk = wks.slice().reverse().find(w => s.preview[w][tid].some(r => r[2])) || wks[0];
    rows = s.preview[wk][tid].map(r => ({pi: r[0], slot: r[1], pts: r[2], proj: r[3], line: r[4], st: 'none'}));
  }
  const started = rows.some(r => r.pts || r.line);
  const up = (s.upcoming || []).find(u => weeksOf(s, u.p).includes(wk) && (u.h === tid || u.a === tid));
  const href = g ? `#/live/game/${g.H.tid}` : up ? (started ? null : `#/preview/${s.year}/${up.p}/${up.h}`) : null;
  const one = r => {
    const known = r.pi != null, tag = known ? 'a' : 'div', played = r.pts || r.line || ['in', 'post'].includes(r.st);
    const status = r.p && r.st !== 'none' ? pStatus(r.p, true) : '';
    const name = known ? shortName(pn(r.pi)) : shortName(r.p.name), pos = known ? ppos(r.pi) : r.p.pos;
    return `<${tag} class="myr${isBench(r.slot) ? ' bn' : ''}${r.st === 'in' ? ' on' : ''}"${known ? ` href="#/player/${r.pi}/${s.year}/w${wk}"` : ''}>
      <span class="slot">${SLOTN[r.slot] || '?'}</span>${known ? headshot(r.pi, 40) : lhead(r.p, 40)}
      <span class="pcn"><b>${esc(name)}</b><span class="sub">${esc([pos, known ? pnfl(r.pi) : ''].filter(Boolean).join(' · '))}${known && s === latest ? injTag(r.pi) : ''}</span>
      ${status ? `<span class="sub">${status}</span>` : ''}${r.line ? `<span class="sub line">${esc(r.line)}</span>` : ''}</span>
      <span class="pts${played ? '' : ' pj'}">${played ? `<b>${f2(r.pts || 0)}</b>${r.proj != null ? `<small>${f2(r.proj)}</small>` : ''}` : r.proj != null ? `<b>${f2(r.proj)}</b><small>proj.</small>` : '<b>–</b>'}</span></${tag}>`;   // not played yet: the projection is the number, as on the matchup preview
  };
  const st = rows.filter(r => !isBench(r.slot)).sort((a, b) => slotRank(a.slot) - slotRank(b.slot)), bn = rows.filter(r => isBench(r.slot)).sort((a, b) => (a.slot === 21) - (b.slot === 21) || (b.pts || 0) - (a.pts || 0) || (b.proj || 0) - (a.proj || 0));
  const sum = k => st.reduce((q, r) => q + (r[k] || 0), 0);
  const title = `${g ? 'Live' : started ? 'This week' : 'Next up'} · Week ${wk}`;
  return sec(title + (href ? ` <a class="more" href="${href}">The matchup →</a>` : ''),
    `<div class="myl2"><div class="myl"><div class="myh"><span>Starters</span><span>${started ? 'Score' : 'Proj.'}</span></div>${st.map(one).join('')}</div>${bn.length ? `<div class="myl"><div class="myh"><span>Bench</span><span>${started ? 'Score' : 'Proj.'}</span></div>${bn.map(one).join('')}</div>` : ''}</div>
    <div class="tot">Starters: <b>${started ? f2(sum('pts')) : '–'}</b> · proj. <b>${f2(sum('proj'))}</b></div>`,
    (typeof liveStamp === 'function' ? liveStamp() : '') + (started ? "Points, with ESPN's projection under them (the projection alone, in gray, for players yet to play). Tap a player for their week." : "ESPN's projections for the lineup as it is set now. Points fill in once games start."));
}
