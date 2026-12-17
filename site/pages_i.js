// ================================================================ pages_i.js
// Best possible lineups for a week, the championship belt and the redraft board.

// ================================================================ BEST POSSIBLE LINEUPS
// The best lineup a pool of players could have made: best at each slot, then the best leftover
// RB/WR/TE at FLEX (the same rule analytics.py uses for a team's "best possible" score).
// rows are lineup rows [player, slot, points, ...]; returns [[slot name, row], ...] in lineup order.
const LINEUP_ORDER = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'D/ST', 'K'];
function bestLineup(s, rows) {
  const by = {}; rows.filter(r => r[2] != null).forEach(r => (by[ppos(r[0])] = by[ppos(r[0])] || []).push(r));
  Object.values(by).forEach(a => a.sort((p, q) => q[2] - p[2]));
  const out = [], left = [];
  ['QB', 'RB', 'WR', 'TE', 'D/ST', 'K'].forEach(p => { const k = s.slots[p] || 0, a = by[p] || [];
    a.slice(0, k).forEach(r => out.push([p, r])); if (p === 'RB' || p === 'WR' || p === 'TE') left.push(...a.slice(k)); });
  left.sort((p, q) => q[2] - p[2]).slice(0, s.slots.FLEX || 0).forEach(r => out.push(['FLEX', r]));
  return out.sort((a, b) => LINEUP_ORDER.indexOf(a[0]) - LINEUP_ORDER.indexOf(b[0]));
}
// recap section: the perfect team of the week (any roster in the league) and one team's own best lineup
function bestOfWeek(s, p, tid) {
  const wks = weeksOf(s, p).filter(w => s.lineups[w] && Object.keys(s.lineups[w]).length); if (!wks.length || !s.realLineups) return '';
  const x = XS(s.year), playing = Object.keys(s.lineups[wks[0]]).map(Number);
  const mine = s.teams.find(t => t.owner === render.me);
  // default team: yours if you picked one, otherwise whoever left the most on the bench
  const gap = t => wks.reduce((a, w) => { const L = s.lineups[w][t] || []; return a + bestLineup(s, L).reduce((q, z) => q + z[1][2], 0) - L.filter(r => !isBench(r[1])).reduce((q, r) => q + (r[2] || 0), 0); }, 0);
  tid = playing.includes(+tid) ? +tid : mine && playing.includes(mine.id) ? mine.id : playing.slice().sort((a, b) => gap(b) - gap(a))[0];
  const slot = n => `<span class="slot">${n}</span>`;
  const one = w => {
    const all = Object.entries(s.lineups[w]).flatMap(([t, rows]) => rows.map(r => [r[0], r[1], r[2], r[3], r[4], +t]));
    const dream = bestLineup(s, all), total = dream.reduce((a, z) => a + z[1][2], 0), sat = dream.filter(z => isBench(z[1][1])).length;
    const top = Object.entries(s.lineups[w]).map(([t, rows]) => [+t, rows.filter(r => !isBench(r[1])).reduce((a, r) => a + (r[2] || 0), 0)]).sort((a, b) => b[1] - a[1])[0];
    const L = s.lineups[w][tid] || [], best = bestLineup(s, L), opt = best.reduce((a, z) => a + z[1][2], 0), real = L.filter(r => !isBench(r[1])).reduce((a, r) => a + (r[2] || 0), 0);
    const missed = best.filter(z => isBench(z[1][1]));
    return `${wks.length > 1 ? `<h3>Week ${w}</h3>` : ''}<div class="two">
    <div><h3>Perfect team of the week</h3>${table([{t: 'Slot'}, {t: 'Player', l: 1}, {t: 'Pts'}], dream.map(([n, r]) => [{h: slot(n)}, pchip(r[0], ` · ${esc(mname(mgrOf(s, r[5])))}${isBench(r[1]) ? ' · <span class="negc">on the bench</span>' : ''}`), {h: `<b>${f2(r[2])}</b>`, v: r[2]}]), {sort: false})}
    <p class="note">The best lineup anyone could have built from every roster in the league: <b>${f2(total)}</b> points${top ? `, ${f2(total - top[1])} more than the week's real top score (${esc(team(s, top[0]).name)}, ${f2(top[1])})` : ''}. ${sat ? `${sat === 1 ? 'One of these players was' : sat + ' of these players were'} left on a bench.` : 'Every one of them was started.'}</p></div>
    <div><h3>${esc(team(s, tid).name)}'s best lineup</h3>${table([{t: 'Slot'}, {t: 'Player', l: 1}, {t: 'Pts'}], best.map(([n, r]) => [{h: slot(n)}, pchip(r[0], isBench(r[1]) ? ' · <span class="negc">was on the bench</span>' : ''), {h: `<b>${f2(r[2])}</b>`, v: r[2]}]), {sort: false})}
    <p class="note">Best possible: <b>${f2(opt)}</b>. Really scored: <b>${f2(real)}</b>. ${opt - real < 0.005 ? 'A perfect lineup: nothing was left on the bench.' : `${f2(opt - real)} left on the bench${missed.length ? ` (${missed.map(z => esc(pn(z[1][0]))).join(', ')} should have started)` : ''}.`}</p></div></div>`;
  };
  const pickT = select('Team', playing.slice().sort((a, b) => team(s, a).name.localeCompare(team(s, b).name)).map(t => [`#/recap/${s.year}/${p}/${t}`, team(s, t).name]), `#/recap/${s.year}/${p}/${tid}`);
  return sec('Best possible lineups', `<div class="row">${pickT}</div>` + wks.map(one).join(''), 'With hindsight. FLEX is the best leftover running back, receiver or tight end.');
}

// ================================================================ CHAMPIONSHIP BELT
// A lineal title. It starts with the top scorer of the league's first week; after that whoever
// holds it puts it on the line in every game they play (regular season, playoffs, Toilet Bowl).
// Lose and the winner takes it; a tie or a bye keeps it. It travels with the manager between
// seasons; if the holder leaves the league it goes to the next season's first top scorer.
let _belt = null;
function beltData() {
  if (_belt) return _belt;
  const reigns = [], events = []; let cur = null;
  const end = (how, g, to) => { if (cur) { cur.end = {how, g, to}; cur = null; } };
  const start = (m, s, p, how, g, from) => { cur = {m, s, y: s.year, p, how, g, from, defs: [], ties: 0}; reigns.push(cur); };
  S.forEach(s => {
    const ps = [...new Set(G.filter(g => g.s === s).map(g => g.p))].sort((a, b) => a - b); if (!ps.length) return;
    if (cur && !s.teams.some(t => t.owner === cur.m)) end('left', null, null);
    ps.forEach(p => {
      const pg = G.filter(g => g.s === s && g.p === p);
      if (!cur) {   // vacant: the week's top scorer takes it
        const top = pg.flatMap(g => [[g.hm, g.hs, g], [g.am, g.as, g]]).sort((a, b) => b[1] - a[1])[0];
        start(top[0], s, p, reigns.length ? 'vacant' : 'first', top[2], null); events.push({y: s.year, p, type: 'start', m: top[0], g: top[2]}); return;
      }
      const g = pg.find(z => z.hm === cur.m || z.am === cur.m); if (!g) return;   // bye
      const me = g.hm === cur.m, opp = me ? g.am : g.hm;
      if (g.win === 'TIE') { cur.ties++; cur.defs.push(g); events.push({y: s.year, p, type: 'defend', m: cur.m, opp, g}); return; }
      if ((g.win === 'HOME') === me) { cur.defs.push(g); events.push({y: s.year, p, type: 'defend', m: cur.m, opp, g}); return; }
      const old = cur.m; end('lost', g, opp); start(opp, s, p, 'won', g, old); events.push({y: s.year, p, type: 'change', m: opp, opp: old, g});
    });
  });
  return _belt = {reigns, events, cur};
}
TITLES.belt = 'Championship belt';
PAGES.belt = () => {
  const B = beltData(), head = `<div class="ph"><h1>Championship belt</h1></div>`;
  if (!B.reigns.length) return head + empty('The belt is handed out after the first week of games.');
  const C = B.cur, when = (s, p, g) => `${s.year} ${g ? gameWhen(s, p, g.tier, g) : 'wk ' + p}`;
  const gscore = (g, m) => { const me = g.hm === m; return `${f2(me ? g.hs : g.as)}–${f2(me ? g.as : g.hs)}`; };
  // per manager
  const by = {}; const at = m => by[m] = by[m] || {reigns: 0, defs: 0, best: 0, shots: 0, won: 0};
  B.reigns.forEach(r => { const a = at(r.m); a.reigns++; a.defs += r.defs.length; a.best = Math.max(a.best, r.defs.length); });
  B.events.forEach(e => { if (e.type === 'defend') at(e.opp).shots++; if (e.type === 'change') { at(e.m).shots++; at(e.m).won++; } });
  const longest = B.reigns.slice().sort((a, b) => b.defs.length - a.defs.length)[0];
  const next = C ? S.slice().reverse().flatMap(s => (s.upcoming || []).map(u => [s, u])).filter(([s, u]) => mgrOf(s, u.h) === C.m || mgrOf(s, u.a) === C.m).sort((a, b) => a[1].p - b[1].p)[0] : null;
  const hold = C ? `<div class="bigrec"><div class="k">Current holder</div>${mlogo(C.m, 72)}<div class="v">${esc(mname(C.m))}</div><div class="sub">${C.how === 'first' ? 'The first holder' : C.how === 'vacant' ? 'Picked up the vacant belt' : `Took it from ${esc(mname(C.from))}`}, ${gameA(C.g, when(C.s, C.p, C.g))} · ${plural(C.defs.length, 'defense')} since</div>
    ${next ? `<a class="btn" href="#/preview/${next[0].year}/${next[1].p}/${next[1].h}">Next defense: vs ${esc(mname(mgrOf(next[0], mgrOf(next[0], next[1].h) === C.m ? next[1].a : next[1].h)))} →</a>` : ''}</div>`
    : `<div class="bigrec"><div class="v">Vacant</div><div class="sub">The last holder left the league. The next season's first top scorer takes it.</div></div>`;
  const row = (r, i) => { const n = B.reigns.length - i;
    const got = r.how === 'first' ? 'Top score in the first week ever' : r.how === 'vacant' ? 'Top score with the belt vacant' : `Beat ${esc(mname(r.from))} ${gscore(r.g, r.m)}`;
    const lost = !r.end ? '<span class="pill good">current</span>' : r.end.how === 'left' ? 'Left the league with it' : `Lost to ${esc(mname(r.end.to))}, ${gameA(r.end.g, when(r.end.g.s, r.end.g.p, r.end.g))}`;
    return [n, mchip(r.m), `${got}<div class="sub">${gameA(r.g, when(r.s, r.p, r.g))}</div>`, {h: String(r.defs.length), v: r.defs.length}, lost]; };
  return head + `<p class="lede">One belt. Whoever holds it defends it in every game they play, playoffs and Toilet Bowl included. Lose and it changes hands on the spot; a tie or a bye keeps it. It has changed hands <b>${plural(B.events.filter(e => e.type === 'change').length, 'time')}</b> since ${S.find(hasGames).year}.</p>
  ${hold}
  ${stats([card('Reigns', B.reigns.length), card('Longest reign', plural(longest.defs.length, 'defense'), esc(mname(longest.m)) + ' · from ' + when(longest.s, longest.p, longest.g)), card('Most reigns', Math.max(...Object.values(by).map(a => a.reigns)), Object.entries(by).filter(([, a]) => a.reigns === Math.max(...Object.values(by).map(q => q.reigns))).map(([m]) => esc(mname(m))).join(', ')), card('Never held it', mids.filter(m => !by[m] || !by[m].reigns).length, mids.filter(m => !by[m] || !by[m].reigns).map(m => esc(mname(m))).join(', ') || 'Everyone has')])}
  ${sec('By manager', table([{t: 'Manager', l: 1}, {t: 'Reigns'}, {t: 'Defenses'}, {t: 'Longest reign'}, {t: 'Title shots'}, {t: 'Shots won'}],
    mids.map(m => [m, at(m)]).sort((a, b) => b[1].reigns - a[1].reigns || b[1].defs - a[1].defs).map(([m, a]) => [mchip(m), a.reigns, a.defs, a.reigns ? a.best : '–', a.shots, a.won])),
    'Defenses = games won (or tied) while holding the belt. Title shots = games played against the holder.')}
  ${sec('Every reign', table([{t: '#'}, {t: 'Holder', l: 1}, {t: 'Won it', l: 1}, {t: 'Defenses'}, {t: 'Lost it', l: 1}], B.reigns.slice().reverse().map(row), {sort: false, stack: false}), 'Newest first. Tap a date for that game.')}`;
};

// ================================================================ REDRAFT BOARD
// Each season's draft done again with hindsight. Players are ranked by value over a replacement
// at their position (season points minus what the best freely available player at that position
// scored), so a QB's raw total does not swamp everyone else.
const _redraft = {};
function redraftData(s) {
  if (_redraft[s.year]) return _redraft[s.year];
  const n = s.teams.length, fx = s.slots.FLEX || 0;
  const need = {QB: s.slots.QB || 0, RB: (s.slots.RB || 0) + fx / 2, WR: (s.slots.WR || 0) + fx / 2, TE: s.slots.TE || 0, K: s.slots.K || 0, 'D/ST': s.slots['D/ST'] || 0};
  const pool = Object.entries(s.seasonPts).map(([pi, pts]) => ({pi: +pi, pts, pos: ppos(+pi)})).filter(q => need[q.pos] != null && q.pts != null);
  const repl = {};
  Object.keys(need).forEach(p => { const a = pool.filter(q => q.pos === p).sort((x, y) => y.pts - x.pts); repl[p] = a.length ? a[Math.min(a.length - 1, Math.round(n * need[p]))].pts : 0; });
  pool.forEach(q => { q.vor = q.pts - repl[q.pos]; });
  pool.sort((a, b) => b.vor - a.vor || b.pts - a.pts);
  const rank = {}; pool.forEach((q, i) => { rank[q.pi] = i + 1; });
  const picks = s.picks.slice().sort((a, b) => a.n - b.n), at = {}; picks.forEach((p, i) => { at[p.pi] = i + 1; });
  const board = picks.map((p, i) => ({no: i + 1, p, real: {pi: p.pi, pts: s.seasonPts[p.pi], rank: rank[p.pi] || pool.length + 1}, ideal: pool[i] || null, d: i + 1 - Math.min(picks.length + 1, rank[p.pi] || pool.length + 1)}));   // a pick worth no draft slot counts as one spot past the last pick
  return _redraft[s.year] = {pool, repl, rank, at, board, picks};
}
TITLES.redraft = 'Redraft board';
PAGES.redraft = (y, tid = 'all') => {
  const seasons = S.slice().reverse().filter(s => s.picks.length && hasGames(s));
  const head = `<div class="ph"><h1>Redraft board</h1></div>`;
  if (!seasons.length) return head + empty('A redraft needs a draft and at least one week of games.');
  const s = seasons.find(z => z.year === +y) || seasons[0]; y = s.year;
  const R = redraftData(s), N = R.board.length, link = (yy, t) => `#/redraft/${yy}/${t}`;
  tid = s.teams.some(t => t.id === +tid) ? +tid : 'all';
  const pick = `<div class="row">${select('Season', seasons.map(z => [link(z.year, 'all'), String(z.year)]), link(y, 'all'))}${select('Team', [[link(y, 'all'), 'All teams']].concat(s.teams.slice().sort((a, b) => a.name.localeCompare(b.name)).map(t => [link(y, t.id), t.name])), link(y, tid))}</div>`;
  const rows = R.board.filter(b => tid === 'all' || b.p.team === tid);
  const where = pi => R.at[pi] ? 'pick ' + pickLabel(s, R.picks[R.at[pi] - 1]) : 'undrafted';
  const diff = d => d == null ? '<span class="sub">–</span>' : d > 0 ? `<span class="pos">+${d}</span>` : d < 0 ? `<span class="negc">${d}</span>` : '<span class="sub">0</span>';
  const graded = rows.filter(b => b.d != null && !b.p.keeper);
  const steals = graded.slice().sort((a, b) => b.d - a.d).filter(b => b.d > 0).slice(0, 10), reaches = graded.slice().sort((a, b) => a.d - b.d).filter(b => b.d < 0).slice(0, 10);
  const srow = b => [pchip(b.real.pi, ` · ${esc(mname(mgrOf(s, b.p.team)))}`), pickLabel(s, b.p), b.real.rank > N ? `after pick ${N}` : `#${b.real.rank}`, {h: diff(b.d), v: b.d}];
  const gems = R.pool.slice(0, N).filter(q => !R.at[q.pi]);
  const byTeam = s.teams.map(t => { const mine = R.board.filter(b => b.p.team === t.id && b.d != null && !b.p.keeper), best = mine.slice().sort((a, b) => b.d - a.d)[0], worst = mine.slice().sort((a, b) => a.d - b.d)[0];
    const hit = mine.filter(b => b.d >= 0).length; return {t, best, worst, hit, n: mine.length, avg: mine.length ? mine.reduce((a, b) => a + b.d, 0) / mine.length : 0}; }).sort((a, b) => b.avg - a.avg);
  const first = R.board[0], top = R.pool[0];
  const lede = `With hindsight, the first pick of the ${y} draft would be <b>${esc(pn(top.pi))}</b> (${f2(top.pts)} points, really ${where(top.pi)}). ${first.real.pi === top.pi ? `${esc(mname(mgrOf(s, first.p.team)))} got it exactly right.` : `${esc(mname(mgrOf(s, first.p.team)))} took ${esc(pn(first.real.pi))}, who would now go ${first.real.rank ? (first.real.rank > N ? 'undrafted' : '#' + first.real.rank) : 'undrafted'}.`}`;
  return head + pick + `<p class="lede">${lede}</p>
  ${stats([steals[0] ? card('Biggest steal', esc(pn(steals[0].real.pi)), `${esc(mname(mgrOf(s, steals[0].p.team)))} · pick ${pickLabel(s, steals[0].p)}, worth #${steals[0].real.rank}`) : '', reaches[0] ? card('Biggest reach', esc(pn(reaches[0].real.pi)), `${esc(mname(mgrOf(s, reaches[0].p.team)))} · pick ${pickLabel(s, reaches[0].p)}, worth ${reaches[0].real.rank > N ? 'no pick' : '#' + reaches[0].real.rank}`) : '',
    tid === 'all' ? card('Best drafter in hindsight', esc(mname(byTeam[0].t.owner)), `${sgn(byTeam[0].avg)} spots per pick`) : '', tid === 'all' ? card('Undrafted gems', gems.length, `players worth a pick that nobody drafted`) : ''])}
  <div class="two">${sec('Steals', steals.length ? table([{t: 'Player', l: 1}, {t: 'Taken'}, {t: 'Worth'}, {t: 'Spots'}], steals.map(srow), {sort: false}) : empty('None.'))}
  ${sec('Reaches', reaches.length ? table([{t: 'Player', l: 1}, {t: 'Taken'}, {t: 'Worth'}, {t: 'Spots'}], reaches.map(srow), {sort: false}) : empty('None.'))}</div>
  ${tid === 'all' ? sec('By team', table([{t: 'Team', l: 1}, {t: 'Spots per pick'}, {t: 'Picks that held up'}, {t: 'Best steal', l: 1}, {t: 'Worst reach', l: 1}],
    byTeam.map(z => [tchip(s, z.t.id), {h: diff(Math.round(z.avg * 10) / 10), v: z.avg}, `${z.hit} of ${z.n}`, z.best && z.best.d > 0 ? pchip(z.best.real.pi, ` · +${z.best.d}`) : '–', z.worst && z.worst.d < 0 ? pchip(z.worst.real.pi, ` · ${z.worst.d}`) : '–']), {stack: false}),
    'Spots per pick: how many picks later (+) or earlier (−) the average pick went than it was worth. Picks that held up were worth their slot or better. Keepers are left out.') : ''}
  ${tid === 'all' && gems.length ? sec('Undrafted gems', table([{t: 'Player', l: 1}, {t: 'Worth'}, {t: 'Pts'}], gems.slice(0, 15).map(q => [pchip(q.pi), '#' + R.rank[q.pi], f2(q.pts)]), {sort: false}), `Players nobody drafted who finished among the ${N} most valuable.`) : ''}
  ${sec(tid === 'all' ? 'The board' : `${esc(team(s, tid).name)}'s picks`, table([{t: 'Pick'}, {t: 'Team', l: 1}, {t: 'Really took', l: 1}, {t: 'Spots'}, {t: 'Hindsight pick', l: 1}],
    rows.map(b => [{h: pickLabel(s, b.p), v: b.no}, `<a href="#/team/${y}/${b.p.team}">${esc(mname(mgrOf(s, b.p.team)))}</a>`, pchip(b.real.pi, ` · ${b.real.pts != null ? f2(b.real.pts) : '–'}${b.p.keeper ? ' · keeper' : ''}`), {h: diff(b.d), v: b.d == null ? -999 : b.d},
      b.ideal ? pchip(b.ideal.pi, ` · ${f2(b.ideal.pts)} · ${where(b.ideal.pi)}`) : '–']), {sort: false, stack: false}),
    `Hindsight pick = who should have gone in that slot. Spots = how much later (+) or earlier (−) the real pick went than he was worth. Value is ${s.champ ? '' : 'so far, and '}season points above a replacement at the same position (the best player a team could find on waivers), so positions compare fairly.`)}`;
};
