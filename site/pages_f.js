// ================================================================ WIN ODDS (upcoming games)
// Chance that a team projected for `a` points beats one projected for `b`. Real scores have
// landed X.projSpread.sd points (one standard deviation) from ESPN's projection, so the gap
// between two teams varies by that times the square root of 2.
function winChance(a, b) {
  const sd = (X.projSpread || {}).sd; if (!sd || a == null || b == null) return null;
  const x = (a - b) / (sd * 2), t = 1 / (1 + 0.3275911 * Math.abs(x));   // erf, Abramowitz–Stegun 7.1.26
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return Math.min(0.99, Math.max(0.01, 0.5 * (1 + (x < 0 ? -erf : erf))));
}
// An upcoming or in-progress game's chance for the home team: the live chance (pages_l.js) once
// ESPN's live data has it, so every page shows the same number as the Live page
function gameChance(s, u) {
  const g = s === liveSeason() && LIVE.games ? LIVE.games.find(z => z.p === u.p && z.H.tid === u.h && z.A.tid === u.a) : null, c = g && liveChance(g);
  if (c != null && g) return c;
  // saved data with the game under way (hl/al): only the projection still to play can vary
  const sd = (X.projSpread || {}).sd;
  if (sd && u.hp != null && u.ap != null && (u.hl != null || u.al != null)) {
    const rest = Math.max(0, u.hp - (u.hl || 0)) + Math.max(0, u.ap - (u.al || 0)), f = Math.min(1, rest / Math.max(1, u.hp + u.ap));
    if (f < 0.003) return u.hp > u.ap ? 0.99 : u.hp < u.ap ? 0.01 : 0.5;
    return Math.min(0.99, Math.max(0.01, normCdf((u.hp - u.ap) / (sd * Math.SQRT2 * Math.sqrt(f)))));
  }
  return winChance(u.hp, u.ap);
}
const oddsNote = () => X.projSpread ? `Projected points are ESPN's for the lineups set right now. Win chance is our estimate: across ${f0(X.projSpread.n)} past team-weeks, real scores landed about ±${Math.round(X.projSpread.sd)} points from ESPN's projection.` : '';

// ================================================================ POWER RANKINGS
TITLES.power = 'Power rankings';
PAGES.power = (y, w) => {
  const s = SY(y) || latest, x = XS(s.year), weeks = Object.keys(x.power).map(Number).sort((a, b) => a - b);
  const head = `<div class="ph"><h1>Power rankings</h1></div>`;
  const pick = select('Season', S.slice().reverse().map(z => ['#/power/' + z.year, String(z.year)]), '#/power/' + s.year);
  if (!weeks.length) return head + `<div class="row">${pick}</div>` + empty('Power rankings start after week 1.');
  w = weeks.includes(+w) ? +w : weeks[weeks.length - 1];
  const cur = x.power[w], prev = x.power[w - 1], rankIn = (list, tid) => list.findIndex(r => r[0] === tid) + 1;
  const thru = tid => { const r = (x.tw[tid] || []).filter(z => z.wk <= w); return rec(r.filter(z => z.res === 'W').length, r.filter(z => z.res === 'L').length, r.filter(z => z.res === 'T').length); };
  const move = (tid, i) => { if (!prev) return {h: '–', v: 0}; const d = rankIn(prev, tid) - (i + 1); return {h: d > 0 ? `<span class="pos">▲ ${d}</span>` : d < 0 ? `<span class="negc">▼ ${-d}</span>` : '<span class="sub">–</span>', v: d}; };
  const tids = s.teams.map(t => t.id);
  const hist = tids.map(t => { const rs = weeks.map(k => rankIn(x.power[k], t)).filter(Boolean); return {t, now: rankIn(x.power[weeks[weeks.length - 1]], t), best: Math.min(...rs), worst: Math.max(...rs), avg: rs.reduce((a, b) => a + b, 0) / rs.length, top: rs.filter(r => r === 1).length}; }).sort((a, b) => a.now - b.now);
  const chart = lineChart(tids.map(t => ({label: team(s, t).name, short: mname(mgrOf(s, t)), color: mcolor(mgrOf(s, t)), pts: weeks.map((k, i) => [i, rankIn(x.power[k], t)])})), weeks.map(k => 'W' + k), {rank: true, max: tids.length, xtitle: i => 'After week ' + weeks[i]});
  return head + `<div class="row">${pick}${select('Week', weeks.slice().reverse().map(k => [`#/power/${s.year}/${k}`, 'After week ' + k]), `#/power/${s.year}/${w}`)}</div>
  ${sec(`After week ${w}`, table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Score', def: 'Power score: 45% all-play win %, 25% win %, 30% scoring over the last three weeks.'}, {t: 'Move'}, {t: 'Record'}], cur.map(([tid, sc, tag], i) => [i + 1, pwChip(s, tid, w, tag), f1(sc), move(tid, i), thru(tid)]), {sort: false}),
    'Tap the i beside a team for commentary (not safe for work). Move = places gained or lost since the week before. Our formula: 45% all-play win %, 25% win %, 30% scoring over the last three weeks. Regular season only.')}
  ${weeks.length > 1 ? sec('Rank by week', chart, 'Tap the chart for a week; tap a name to spotlight one team.') : ''}
  ${sec(`${s.year} at a glance`, table([{t: 'Team', l: 1}, {t: 'Latest'}, {t: 'Best'}, {t: 'Worst'}, {t: 'Average'}, {t: 'Weeks at #1'}], hist.map(h => [tchip(s, h.t), h.now, h.best, h.worst, f1(h.avg), h.top])))}`;
};

// ================================================================ LEAGUE ACTIVITY
TITLES.activity = 'League activity';
const FEED_TYPES = [['all', 'Everything'], ['record', 'Records'], ['badge', 'Badges'], ['milestone', 'Milestones']];
PAGES.activity = (y = 'all', w = 'all', type = 'all') => {
  const years = [...new Set(X.feed.map(f => f.y))].sort((a, b) => b - a);
  y = years.includes(+y) ? String(y) : 'all'; if (!FEED_TYPES.some(t => t[0] === type)) type = 'all';
  const inY = X.feed.filter(f => inYear(y, f.y)), weeks = y === 'all' ? [] : [...new Set(inY.map(f => f.wk))].sort((a, b) => b - a);
  w = weeks.includes(+w) ? String(w) : 'all';
  const link = (yy, ww, tt) => `#/activity/${yy}/${ww}/${tt}`;
  const items = inY.filter(f => (w === 'all' || f.wk === +w) && (type === 'all' || f.type === type));
  return `<div class="ph"><h1>League activity</h1></div>
  <div class="row">${select('Season', [[link('all', 'all', type), 'All time']].concat(years.map(z => [link(z, 'all', type), String(z)])), link(y, 'all', type))}${weeks.length ? select('Week', [[link(y, 'all', type), 'All weeks']].concat(weeks.map(k => [link(y, k, type), 'Week ' + k])), link(y, w, type)) : ''}</div>
  ${tabs(FEED_TYPES.map(([k, t]) => [k, t, link(y, w, k)]), type)}
  ${items.length ? feedList(items) : empty('Nothing for this choice.')}
  <p class="note">Records set, badges earned and milestones reached, newest first. Pick a season to choose a single week.</p>`;
};

// ================================================================ "YOUR WEEK" (home page, for the manager picked on this device)
function myWeek(s) {
  const m = render.me, lp = Math.max(0, ...G.filter(g => g.s === s).map(g => g.p)), recapBtn = lp ? ` <a class="more" href="#/recap/${s.year}/${lp}">Weekly recap →</a>` : '';   // sits on the heading line
  // nobody picked on this device: one slim line (the page is the league's until someone says who they are)
  if (!m) return `<div class="mep">${ic('user')}<span><b>Make it yours.</b> Pick your name and Home opens with your team, lineup and matchup. Saved on this device only.</span><label class="sel"><select onchange="setMe(this.value)" aria-label="Your name"><option value="">I am…</option>${mids.filter(k => s.teams.some(t => t.owner === k)).map(k => `<option value="${k}">${esc(mname(k))}</option>`).join('')}</select></label></div>`;
  const t = s.teams.find(t => t.owner === m), C = X.managers[m];
  const change = `<button type="button" class="linkbtn" onclick="setMe('')">Not ${esc(mname(m))}? Change</button>`;
  const links = `<div class="row">${t ? `<a class="btn" href="#/team/${s.year}/${t.id}">My team →</a>` : ''}${t && hasGames(s) ? `<a class="btn" href="#/report/${s.year}/${t.id}">Scouting report →</a>` : ''}${t && hasGames(s) ? `<a class="btn" href="#/wrapped/${s.year}/${m}">My ${s.year} Wrapped →</a>` : ''}<a class="btn" href="#/manager/${m}">My history →</a><a class="btn" href="#/versus/${m}">My rivals →</a><a class="btn" href="#/badges/${m}">Trophy case →</a></div>`;
  if (!t) return sec(`${esc(mname(m))}'s corner` + recapBtn, `<div class="box">${mchip(m, `${rec(C.w, C.l, C.t)} all-time · rating ${C.rating}`)}<p class="note">No team in ${s.year}.</p></div>${links}${change}`);
  const x = XS(s.year), wks = Object.keys(x.power).map(Number).sort((a, b) => a - b), pw = wks.length ? x.power[wks[wks.length - 1]].findIndex(r => r[0] === t.id) + 1 : 0;
  const last = G.filter(g => g.s === s && (g.h === t.id || g.a === t.id)).sort((a, b) => b.p - a.p)[0];
  const next = (s.upcoming || []).filter(u => u.h === t.id || u.a === t.id).sort((a, b) => a.p - b.p)[0];
  const lostPO = G.some(g => g.s === s && g.tier === 'WINNERS_BRACKET' && (g.h === t.id || g.a === t.id) && g.win !== 'TIE' && (g.win === 'HOME') !== (g.h === t.id));
  const inPlayoffs = s.regDone && t.seed <= s.playoffTeams, alive = !lostPO && !(t.x && t.x.clinch === 'ELIMINATED');
  const status = s.champ ? `Finished ${ord(t.rank)}` : !next && inPlayoffs && alive && s.upcoming.length ? 'Bye this week' : '';
  const head = `<a class="award mine" href="#/team/${s.year}/${t.id}">${tlogo(s, t.id, 44)}<div><div class="k">${esc(mname(m))} · ${s.year}</div><b>${esc(t.name)}</b><div class="sub">${rec(t.w, t.l, t.t)} · ${s.regDone ? 'seed' : 'currently'} ${t.seed || '–'}${pw ? ' · power rank ' + pw : ''}${status ? ' · ' + status : ''}</div></div></a>`;
  const lineupBtn = !s.champ && s.preview && Object.keys(s.preview).length ? `<div class="row"><a class="btn" href="#/team/${s.year}/${t.id}">Your lineup this week →</a></div>` : '';
  return sec('Your week' + recapBtn, `${head}${lineupBtn}<div class="games">${next ? matchupPreview(s, next) : ''}${last ? gameCard(last, `Your last game · ${last.reg ? 'week ' + last.p : periodLabel(s, last.p, last.tier, last)}`) : ''}</div>${links}${change}`);
}

// ================================================================ "ADD TO HOME SCREEN" TIP
// iPhone Safari only, and not when already opened from the home screen. Dismissed for good with the X.
function a2hsTip() {
  let off = false; try { off = localStorage.getItem('bbl-a2hs') === 'off'; } catch (e) {}
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  if (off || !ios || navigator.standalone) return '';
  return `<div class="a2hs"><span><b>Use it like an app:</b> tap the Share button in Safari, then “Add to Home Screen”.</span><button type="button" aria-label="Dismiss" onclick="try { localStorage.setItem('bbl-a2hs', 'off'); } catch (e) {} this.parentNode.remove()">×</button></div>`;
}
