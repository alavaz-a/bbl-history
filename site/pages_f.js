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
  ${sec(`After week ${w}`, table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Score'}, {t: 'Move'}, {t: 'Record'}], cur.map(([tid, sc, tag], i) => [i + 1, tchip(s, tid, tag ? ' · ' + hotcold(tag) : ''), f1(sc), move(tid, i), thru(tid)]), {sort: false}),
    'Move = places gained or lost since the week before. Our formula: 45% all-play win %, 25% win %, 30% scoring over the last three weeks. Regular season only.')}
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
