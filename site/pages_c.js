// ================================================================ shared indexes
let _pw = null;
function playerWeeks() {   // pi -> [{s, wk, tid, slot, pts, proj, line}]
  if (_pw) return _pw;
  _pw = {};
  S.forEach(s => Object.entries(s.lineups).forEach(([wk, byT]) => Object.entries(byT).forEach(([tid, rows]) => rows.forEach(r => {
    (_pw[r[0]] = _pw[r[0]] || []).push({s, wk: +wk, tid: +tid, slot: r[1], pts: r[2], proj: r[3], line: r[4]});
  }))));
  Object.values(_pw).forEach(v => v.sort((a, b) => a.s.year - b.s.year || a.wk - b.wk));
  return _pw;
}
// the game a player's fantasy team played in a given week (null on a bye or before the game is final)
function playerGame(pi, y, wk) { const w = (playerWeeks()[pi] || []).find(z => z.s.year === y && z.wk === wk); return w ? gameAt(y, wk, w.tid) : null; }
const pickLabel = (s, p) => p.r + '.' + String(p.n - (p.r - 1) * s.teams.length).padStart(2, '0');
function allPicks() { return S.flatMap(s => s.picks.map((p, i) => ({s, p, v: XS(s.year).picks[i], m: mgrOf(s, p.team)}))); }
const vcls = v => num(v) == null ? '' : v >= 0 ? 'pos' : 'negc';
const vv = v => ({h: `<span class="${vcls(v)}">${sgn(v)}</span>`, v: v});

// ================================================================ SEASON: DRAFT
function seasonDraft(s, sub = 'stats', pos = 'ALL') {
  const y = s.year, x = XS(y), n = s.teams.length; pos = posOf(pos);
  if (!s.picks.length) return empty('No draft saved for this season.');
  if (!hasGames(s) && sub !== 'board') sub = 'board';   // nothing to grade until games are played
  const head = hasGames(s) ? tabs([['stats', 'Stats', `#/season/${y}/draft/stats`], ['board', 'Draft board', `#/season/${y}/draft/board`], ['grades', 'Grades', `#/season/${y}/draft/grades`]], sub)
    : '<p class="lede">The draft is in. Pick values and grades appear once games have been played.</p>';
  const P_ = s.picks.map((p, i) => ({p, v: x.picks[i]}));
  if (sub === 'board') {
    const order = s.picks.filter(p => p.r === 1).sort((a, b) => a.n - b.n).map(p => p.team);
    const rounds = Math.max(...s.picks.map(p => p.r));
    let html = `<div class="board" style="--cols:${order.length}"><div class="bh"></div>${order.map(t => `<div class="bh">${tlogo(s, t, 26)}<span>${esc(team(s, t).name)}</span></div>`).join('')}`;
    for (let r = 1; r <= rounds; r++) {
      html += `<div class="br">R${r}</div>` + order.map(t => { const q = P_.find(z => z.p.r === r && z.p.team === t); if (!q) return '<div class="bc"></div>';
        return `<a class="bc pos-${(ppos(q.p.pi) || '').replace('/', '')}" href="#/player/${q.p.pi}">${headshot(q.p.pi, 26)}<span class="bn">${esc(pn(q.p.pi))}</span><span class="sub">${ppos(q.p.pi)} · ${pickLabel(s, q.p)}${q.p.keeper ? ' · K' : ''}${q.p.auto ? ' · auto' : ''}</span><span class="${vcls(q.v.v)}">${sgn(q.v.v, 0)}</span></a>`; }).join('');
    }
    return head + `<div class="tw">${html}</div></div><p class="note">Value = season points over what that draft slot usually produces. K = keeper; auto = picked by ESPN autopick.</p>`;
  }
  if (sub === 'grades') {
    const g = x.grades;
    return head + table([{t: 'Team', l: 1}, {t: 'Grade'}, {t: 'Value'}, {t: 'Per pick'}, {t: 'Hits'}, {t: 'Auto picks'}, {t: 'Best pick', l: 1}, {t: 'Worst pick', l: 1}, {t: 'Steal vs rank', l: 1}, {t: 'Reach vs rank', l: 1}],
      s.teams.map(t => g[t.id]).map((v, i) => [tchip(s, s.teams[i].id), `<b class="grade">${v.grade}</b>`, vv(v.value), sgn(v.avg), pc(v.positive), s.picks.filter(p => p.team === s.teams[i].id && p.auto).length, v.best ? pchip(v.best[0], ' · ' + sgn(v.best[1], 0)) : '–', v.worst ? pchip(v.worst[0], ' · ' + sgn(v.worst[1], 0)) : '–', v.steal != null ? pchip(v.steal) : '–', v.reach != null ? pchip(v.reach) : '–'])
        .sort((a, b) => b[2].v - a[2].v)) + '<p class="note">Grades compare each team\'s total draft value with the league (A+ is about 1.5 standard deviations above average). Steal/reach compare the pick with ESPN\'s preseason PPR rank.</p>';
  }
  const vals = P_.map(q => q.v.v || 0);
  const rounds = [...new Set(s.picks.map(p => p.r))].sort((a, b) => a - b);
  const byRound = rounds.map(r => { const q = P_.filter(z => z.p.r === r); return q.reduce((a, z) => a + (z.v.v || 0), 0) / q.length; });
  const pickRow = q => [pchip(q.p.pi), pickLabel(s, q.p), tchip(s, q.p.team), f2(s.seasonPts[q.p.pi]), vv(q.v.v)];
  const pcols = [{t: 'Player', l: 1}, {t: 'Pick'}, {t: 'Team', l: 1}, {t: 'Season points'}, {t: 'Value'}];
  const sorted = P_.slice().sort((a, b) => (b.v.v || 0) - (a.v.v || 0)), shown = sorted.filter(q => isPos(q.p.pi, pos));
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const keep = P_.filter(q => q.p.keeper);
  return head + `<div class="row"><a class="btn" href="#/redraft/${y}">Redraft board: this draft with hindsight →</a></div>${stats([card('Avg pick value', sgn(vals.reduce((a, b) => a + b, 0) / vals.length)), card('Positive picks', pc(100 * vals.filter(v => v > 0).length / vals.length)), card('Best drafter', esc(team(s, x.awards.bestDraft).name), sgn(x.grades[x.awards.bestDraft].value)), card('Worst drafter', esc(team(s, x.awards.worstDraft).name), sgn(x.grades[x.awards.worstDraft].value))])}
  ${sec('Best and worst picks', posTabs(pp => `#/season/${y}/draft/stats/${pp}`, pos) + (shown.length ? `<div class="two"><div><h3>Best</h3>${table(pcols, shown.slice(0, 10).map(pickRow), {sort: false})}</div><div><h3>Worst</h3>${table(pcols, shown.slice(-10).reverse().map(pickRow), {sort: false})}</div></div>` : empty('No picks at this position.')))}
  ${sec('Average value by round', barChart(rounds.map(r => 'R' + r), [{label: 'Avg value', color: v => v >= 0 ? C_ACC : C_NEG, vals: byRound}], {xtitle: i => 'Round ' + rounds[i], tfmt: v => sgn(v)}), 'Points above or below what picks in that round usually produce.')}
  ${sec('Every pick', scatter(P_.map(q => ({x: q.p.n, y: q.v.v || 0, label: pn(q.p.pi), rows: [['Pick', pickLabel(s, q.p)], ['Team', team(s, q.p.team).name], ['Value', sgn(q.v.v)]], color: (q.v.v || 0) >= 0 ? C_ACC : C_NEG})), {xl: 'Overall pick', yl: 'Value (points vs expected)'}), 'Tap a dot for the pick. Green beat the usual return for that slot; red fell short.')}
  ${sec('Value by team and position', table([{t: 'Team', l: 1}].concat(POS.map(p => ({t: p}))).concat([{t: 'Total'}]), s.teams.map(t => [tchip(s, t.id)].concat(POS.map(p => vv(x.grades[t.id].pos[p] || 0))).concat([vv(x.grades[t.id].value)]))))}
  ${keep.length ? sec('Keepers', table(pcols, keep.map(pickRow))) : ''}`;
}

// ================================================================ SEASON: MOVES
function seasonMoves(s, sub = 'stats', tf) {
  const y = s.year, x = XS(y);
  const head = tabs([['stats', 'Stats', `#/season/${y}/moves/stats`], ['log', 'Transaction log', `#/season/${y}/moves/log`]], sub === 'log' ? 'log' : 'stats');
  const tx = s.tx.map((t, i) => ({t, v: x.tx[i]}));
  const moveCell = t => t.add.map(pi => `<div class="mv add">+ ${headshot(pi, 22)} ${plink(pi)} <span class="sub">${esc(ppos(pi))}</span></div>`).join('') + t.drop.map(pi => `<div class="mv drop">− ${headshot(pi, 22)} ${plink(pi)} <span class="sub">${esc(ppos(pi))}</span></div>`).join('');
  const day = ms => ms ? new Date(ms).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}) : '';
  if (sub === 'log') {
    const list = tx.filter(z => tf == null || z.t.team === +tf).slice().reverse();
    return head + select('Team', [[`#/season/${y}/moves/log`, 'All teams']].concat(s.teams.map(t => [`#/season/${y}/moves/log/${t.id}`, t.name])), tf == null ? `#/season/${y}/moves/log` : `#/season/${y}/moves/log/${tf}`) +
      `<div class="not-phone">` + table([{t: 'Week'}, {t: 'Date', l: 1}, {t: 'Type', l: 1}, {t: 'Team', l: 1}, {t: 'Move', l: 1}, {t: 'Value'}],
        list.map(z => [z.t.wk, day(z.t.d), z.t.k === 'W' ? 'Waiver' : 'Free agent', tchip(s, z.t.team), moveCell(z.t), vv(z.v.v)]), {sort: false, empty: 'No transactions.'}) + `</div>` +
      // phones: one card a move instead of a six-column table to slide sideways
      `<div class="only-phone">${list.slice(0, 120).map(z => `<div class="txc"><div class="txh">${tlogo(s, z.t.team, 30)}<span class="stt"><b>${esc(mname(mgrOf(s, z.t.team)))}</b><span class="sub">Week ${z.t.wk}${day(z.t.d) ? ' · ' + day(z.t.d) : ''}</span></span><span class="chp">${z.t.k === 'W' ? 'Waiver' : 'Free agent'}</span>${z.v.v ? `<b class="txv ${vcls(z.v.v)}">${sgn(z.v.v)}</b>` : ''}</div>${moveCell(z.t)}</div>`).join('') || empty('No transactions.')}${list.length > 120 ? `<p class="note">Showing the newest 120 of ${list.length}. Pick a team above to see the rest.</p>` : ''}</div>` +
      '<p class="note">From ESPN\'s transaction log. Value = points the added players scored in this team\'s lineup afterwards, minus points the dropped players scored for other teams\' lineups.</p>';
  }
  const T = x.team;
  const perWeek = {}; tx.forEach(z => perWeek[z.t.wk] = (perWeek[z.t.wk] || 0) + 1);
  const wks = Object.keys(perWeek).map(Number).sort((a, b) => a - b);
  const sorted = tx.slice().sort((a, b) => b.v.v - a.v.v);
  const mvRow = z => [tchip(s, z.t.team), 'wk ' + z.t.wk, moveCell(z.t), vv(z.v.v)];
  const mvCols = [{t: 'Team', l: 1}, {t: 'When'}, {t: 'Move', l: 1}, {t: 'Value'}];
  const off = s.offers || {};
  const trades = s.trades.map((t, i) => ({t, v: x.trades[i]}));
  return head + `${stats([card('Waiver/FA moves', tx.length), card('Trades', s.trades.length), card('Trade offers', Object.values(off).reduce((a, o) => a + o.sent, 0), Object.values(off).reduce((a, o) => a + o.declined, 0) + ' declined'), card('Failed claims', Object.values(off).reduce((a, o) => a + o.failed, 0))])}
  ${sec('Moves per week', barChart(wks.map(w => 'W' + w), [{label: 'Moves', color: C_BLUE, vals: wks.map(w => perWeek[w])}], {xtitle: i => 'Week ' + wks[i]}))}
  ${sec('By team', table([{t: 'Team', l: 1}, {t: 'Moves'}, {t: 'Trades'}, {t: 'Offers'}, {t: 'Waiver value'}, {t: 'Trade value'}, {t: 'Total value'}, {t: 'Rank'}],
    s.teams.map(t => [tchip(s, t.id), T[t.id].txCount, s.trades.filter(z => z.sides[t.id]).length, (off[t.id] || {}).sent || 0, vv(T[t.id].waiverValue), vv(T[t.id].tradeValue), vv(T[t.id].txValue), T[t.id].mgrRank]).sort((a, b) => a[7] - b[7])))}
  <div class="two">${sec('Best waiver moves', table(mvCols, sorted.slice(0, 8).map(mvRow), {sort: false}))}${sec('Worst waiver moves', table(mvCols, sorted.slice(-8).reverse().map(mvRow), {sort: false}))}</div>
  ${movesByPos(tx)}
  ${sec('Trades', trades.length ? trades.map(z => tradeCard(s, z.t, z.v)).join('') : empty('No trades this season.'))}`;
}
function tradeCard(s, t, v) {
  const day = t.date ? new Date(t.date).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}) + ' · ' : '';
  return `<div class="box trade"><div class="tagline">${s.year} · ${day}before week ${t.wk}</div><div class="tsides">${Object.entries(t.sides).map(([tid, got]) => `<div class="side"><div class="tsh">${tchip(s, +tid)}${v ? `<span class="tv ${vcls(v.v[tid])}">${sgn(v.v[tid])} pts</span>` : ''}</div><div class="k">Got</div><div class="tgot">${got.map(pi => `<div class="gpl">${headshot(pi, 28)}<span>${plink(pi)}</span><span class="slot">${esc(ppos(pi))}</span></div>`).join('') || '<span class="sub">Nothing</span>'}</div></div>`).join('')}</div></div>`;
}

// ================================================================ SEASON: PLAYERS
function seasonPlayers(s, pos = 'ALL') {
  const y = s.year, x = XS(y); pos = posOf(pos);
  const rows = Object.entries(x.players).map(([pi, d]) => { const v = Object.values(d); const owners = Object.keys(d).map(Number);
    return {pi: +pi, owners, total: v.reduce((a, b) => a + b.total, 0), pts: v.reduce((a, b) => a + b.pts, 0), st: v.reduce((a, b) => a + b.st, 0), bench: v.reduce((a, b) => a + b.bench, 0), best: Math.max(...v.map(b => b.best ? b.best[0] : 0)), rank: x.playerRank[pi]}; });
  if (!rows.length) return empty('No weekly lineups saved for this season.');
  const top = (k, f = r => r[k]) => rows.slice().sort((a, b) => f(b) - f(a))[0];
  const ts = top('total'), avg = rows.filter(r => r.st >= 4).sort((a, b) => b.pts / b.st - a.pts / a.st)[0], bw = top('best'), bb = top('bench');
  // the game behind the best single week: [game, week]
  const bwG = Object.entries(x.players[bw.pi] || {}).filter(([, v]) => v.best && v.best[0] === bw.best).map(([tid, v]) => [gameAt(s.year, v.best[1], +tid), v.best[1]])[0];
  const ap = w => table([{t: 'Slot', l: 1}, {t: 'Player', l: 1}, {t: 'Owner', l: 1}, {t: 'Points'}], x.allPro[w].map(([sl, pi, pts, tid]) => [sl, pchip(pi), tid != null ? tchip(s, tid) : '–', f2(pts)]), {sort: false});
  const list = rows.filter(r => isPos(r.pi, pos)).sort((a, b) => b.total - a.total).slice(0, 150);
  return `${stats([card('Top scorer', f2(ts.total), plink(ts.pi)), avg ? card('Best average (started)', f2(avg.pts / avg.st), plink(avg.pi)) : '', card('Best single week', f2(bw.best), plink(bw.pi) + (bwG ? ` · week ${bwG[1]}` : ''), bwG && bwG[0] ? gameLink(bwG[0]) : ''), card('Most bench points', f2(bb.bench), plink(bb.pi))])}
  <div class="two">${sec('First-team All-Pro', ap('first'))}${sec('Second-team All-Pro', ap('second'))}</div>
  <p class="note">All-Pro = best full-season totals (league scoring) at each lineup slot among rostered players.</p>
  ${sec('Player rankings', posTabs(pp => `#/season/${y}/players/${pp}`, pos) +
    table([{t: 'Rank'}, {t: 'Player', l: 1}, {t: 'Owner', l: 1}, {t: 'Points'}, {t: 'Average (started)'}, {t: 'Best week'}, {t: 'Starts'}, {t: 'Bench points'}],
      list.map((r, i) => [i + 1, pchip(r.pi), r.owners.map(t => esc(team(s, t).name)).join(', '), f2(r.total), r.st ? f2(r.pts / r.st) : '–', f2(r.best), r.st, f2(r.bench)])),
    'Points scored while on a league roster (starters and bench).')}`;
}

// position breakdown of waiver and free-agent moves: [{t: move, v: value}]
function movesByPos(list) {
  const P = {};
  list.forEach(z => { z.t.add.forEach(pi => { const k = ppos(pi) || '?', g = (z.v.gain || 0) / z.t.add.length; const q = P[k] = P[k] || {add: 0, drop: 0, best: null}; q.add++; if (!q.best || g > q.best[1]) q.best = [pi, g]; });
    z.t.drop.forEach(pi => { const k = ppos(pi) || '?', rg = (z.v.regret || 0) / z.t.drop.length; const q = P[k] = P[k] || {add: 0, drop: 0, best: null}; q.drop++; if (!q.worst || rg > q.worst[1]) q.worst = [pi, rg]; }); });
  const rows = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].filter(k => P[k]).map(k => [k, P[k].add, P[k].drop, P[k].best && P[k].best[1] > 0 ? pchip(P[k].best[0], ' · ' + sgn(P[k].best[1]) + ' pts') : '–', P[k].worst && P[k].worst[1] > 0 ? pchip(P[k].worst[0], ' · ' + f2(P[k].worst[1]) + ' pts') : '–']);
  return rows.length ? sec('Moves by position', table([{t: 'Position', l: 1}, {t: 'Added'}, {t: 'Dropped'}, {t: 'Best pickup', l: 1}, {t: 'Costliest drop', l: 1}], rows, {sort: false, stack: false}), 'Best pickup = most points in the new team\'s starting lineup after the move. Costliest drop = most points the dropped player went on to score in other lineups.') : '';
}

// ================================================================ LEAGUE DRAFT
TITLES.draft = 'The draft';
PAGES.draft = (m = 'all', y = 'all', pos = 'ALL') => {
  y = yearOf(y); pos = posOf(pos);
  const link = (mm, yy, pp) => `#/draft/${mm}/${yy}/${pp}`;
  const all = allPicks().filter(q => inYear(y, q.s.year));
  const mine = m === 'all' ? all : all.filter(q => q.m === m);
  const head = `<div class="ph"><h1>The draft</h1><div class="row"><a class="btn" href="#/habits">Draft habits →</a></div></div><div class="row">${select('Manager', [[link('all', y, pos), 'All managers']].concat(mids.map(k => [link(k, y, pos), mname(k)])), link(m, y, pos))}${seasonSel(yy => link(m, yy, pos), y)}</div>`;
  if (!mine.length) return head + empty(y === 'all' ? 'No picks.' : `No picks in ${y}.`);
  const redraftBtn = `<div class="row"><a class="btn" href="#/redraft${y === 'all' ? '' : '/' + y}">Redraft board: the draft with hindsight →</a></div>`;
  const vals = mine.map(q => q.v.v || 0);
  const sorted = mine.slice().sort((a, b) => (b.v.v || 0) - (a.v.v || 0));
  const shown = sorted.filter(q => isPos(q.p.pi, pos));
  const row = q => [pchip(q.p.pi), q.s.year, pickLabel(q.s, q.p), tchip(q.s, q.p.team), f2(q.s.seasonPts[q.p.pi]), vv(q.v.v)];
  const cols = [{t: 'Player', l: 1}, {t: 'Season'}, {t: 'Pick'}, {t: 'Team', l: 1}, {t: 'Season points'}, {t: 'Value'}];
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const ts = S.filter(s => inYear(y, s.year)).flatMap(s => s.teams.map(t => ({s, t, g: XS(s.year).grades[t.id]}))).filter(z => z.g && (m === 'all' || z.t.owner === m));
  const cnt = {}; mine.forEach(q => { cnt[q.p.pi] = (cnt[q.p.pi] || 0) + 1; });
  const nfl = {}; mine.forEach(q => { const k = pnfl(q.p.pi); if (k && k !== 'FA') { nfl[k] = nfl[k] || {n: 0, v: 0}; nfl[k].n++; nfl[k].v += q.v.v || 0; } });
  const nflRows = Object.entries(nfl).sort((a, b) => b[1].n - a[1].n);
  const rounds = [...new Set(mine.map(q => q.p.r))].sort((a, b) => a - b);
  const keep = mine.filter(q => q.p.keeper);
  const dots = ts.filter(z => z.s.champ);
  const mgrTable = m === 'all' ? sec('Draft rankings', table([{t: 'Manager', l: 1}, {t: 'Picks'}, {t: 'Total value'}, {t: 'Per pick'}, {t: 'Hit rate'}].concat(POS.map(p => ({t: p}))),
    mids.filter(k => all.some(z => z.m === k)).map(k => { const q = all.filter(z => z.m === k); const tv = q.reduce((a, z) => a + (z.v.v || 0), 0);
      return [mchip(k), q.length, vv(tv), sgn(tv / (q.length || 1)), pc(100 * q.filter(z => z.v.v > 0).length / (q.length || 1))].concat(POS.map(p => { const pq = q.filter(z => ppos(z.p.pi) === p); return pq.length ? vv(pq.reduce((a, z) => a + (z.v.v || 0), 0) / pq.length) : '–'; })); })
      .sort((a, b) => b[2].v - a[2].v)), 'Value = season points over what each draft slot usually produces (fit across all our drafts). Position columns are average value per pick.') : '';
  // one manager: everything they drafted, season by season, in pick order
  const classes = m === 'all' ? '' : S.slice().reverse().filter(s => inYear(y, s.year)).map(s => { const q = mine.filter(z => z.s === s).sort((a, b) => a.p.n - b.p.n); if (!q.length) return '';
    const t = s.teams.find(z => z.owner === m), g = t ? XS(s.year).grades[t.id] : null, tv = q.reduce((a, z) => a + (z.v.v || 0), 0);
    return `<h3>${s.year}${t ? ' · ' + esc(t.name) : ''}${g && g.grade ? ` · grade ${g.grade}` : ''}</h3>` + table([{t: 'Pick'}, {t: 'Player', l: 1}, {t: 'Season points'}, {t: 'Value'}],
      q.map(z => [{h: pickLabel(s, z.p), v: z.p.n}, pchip(z.p.pi, (z.p.keeper ? ' · keeper' : '') + (z.p.auto ? ' · auto' : '')), {h: s.seasonPts[z.p.pi] != null ? f2(s.seasonPts[z.p.pi]) : '–', v: s.seasonPts[z.p.pi] || 0}, vv(z.v.v)]), {sort: false})
      + `<p class="note">${plural(q.length, 'pick')}, ${sgn(tv)} points of value in all.</p>`; }).join('');
  const classSec = classes ? sec(`${esc(mname(m))}'s draft${y === 'all' ? 's' : ' in ' + y}`, classes, 'Every pick in order. Value = season points over what that draft slot usually produces.') : '';
  return head + redraftBtn + `${stats([card('Picks', mine.length), card('Avg pick value', sgn(vals.reduce((a, b) => a + b, 0) / vals.length)), card('Hit rate', pc(100 * vals.filter(v => v > 0).length / vals.length), 'picks with positive value'), card('Best pick', sgn(sorted[0].v.v, 0), plink(sorted[0].p.pi)), card('Auto-drafted', mine.filter(q => q.p.auto).length, 'picks made by ESPN autopick'), pos !== 'ALL' && shown.length ? card(`${posName(pos)} picks`, shown.length, `average round ${f1(shown.reduce((a, q) => a + q.p.r, 0) / shown.length)} · value ${sgn(shown.reduce((a, q) => a + (q.v.v || 0), 0) / shown.length)} per pick`) : ''])}
  ${y !== 'all' ? `<div class="row"><a class="btn" href="#/season/${y}/draft/board">${y} draft board →</a><a class="btn" href="#/season/${y}/draft/grades">${y} grades →</a></div>` : ''}
  ${mgrTable}
  ${classSec}
  ${sec('Best and worst picks', posTabs(pp => link(m, y, pp), pos) + (shown.length ? `<div class="two"><div><h3>Best</h3>${table(cols, shown.slice(0, 10).map(row), {sort: false})}</div><div><h3>Worst</h3>${table(cols, shown.slice(-10).reverse().map(row), {sort: false})}</div></div>` : empty('No picks at this position.')))}
  ${sec(y === 'all' ? 'Drafts by season' : 'Draft grades', table([{t: 'Team', l: 1}, {t: 'Season'}, {t: 'Grade'}, {t: 'Value'}, {t: 'Rank'}, {t: 'Finish'}], ts.map(z => [tchip(z.s, z.t.id), z.s.year, `<b class="grade">${z.g.grade}</b>`, vv(z.g.value), z.g.rank, z.s.champ ? ord(z.t.rank) : '–']).sort((a, b) => b[3].v - a[3].v)))}
  ${dots.length > 2 ? sec('Draft value vs final finish', scatter(dots.map(z => ({x: z.g.value, y: z.t.rank, label: `${z.t.name} · ${z.s.year}`, rows: [['Draft value', sgn(z.g.value)], ['Finish', ord(z.t.rank)]], color: C_BLUE})), {xl: 'Draft value (points vs expected)', yl: 'Final finish', invertY: true}), 'One dot per team in a completed season. Tap a dot for the team.') : ''}
  ${sec('Value by round', barChart(rounds.map(r => 'R' + r), [{label: 'Avg value', color: v => v >= 0 ? C_ACC : C_NEG, vals: rounds.map(r => { const q = mine.filter(z => z.p.r === r); return q.reduce((a, z) => a + (z.v.v || 0), 0) / q.length; })}], {xtitle: i => 'Round ' + rounds[i], tfmt: v => sgn(v)}), 'Average points above or below expectation for picks in each round.')}
  <div class="two">${sec(y === 'all' ? 'Most drafted players' : 'First picks off the board', y === 'all' ? table([{t: 'Player', l: 1}, {t: 'Times'}], Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([pi, n]) => [pchip(+pi), n]), {sort: false})
    : table([{t: 'Pick'}, {t: 'Player', l: 1}, {t: 'Value'}], mine.slice().sort((a, b) => a.p.n - b.p.n).slice(0, 10).map(q => [pickLabel(q.s, q.p), pchip(q.p.pi, ' · ' + esc(mname(q.m))), vv(q.v.v)]), {sort: false}))}
  ${sec('NFL teams drafted', table([{t: 'NFL team', l: 1}, {t: 'Picks'}, {t: 'Value'}], nflRows.slice(0, 12).map(([k, v]) => [k, v.n, vv(v.v)])))}</div>
  ${keep.length ? sec('Keepers', table(cols, keep.sort((a, b) => b.v.v - a.v.v).map(row))) : ''}`;
};

// ================================================================ LEAGUE TRANSACTIONS
TITLES.moves = 'Transactions';
PAGES.moves = (m = 'all', y = 'all') => {
  y = yearOf(y);
  const link = (mm, yy) => `#/moves/${mm}/${yy}`;
  const head = `<div class="ph"><h1>Transactions</h1></div><div class="row">${select('Manager', [[link('all', y), 'All managers']].concat(mids.map(k => [link(k, y), mname(k)])), link(m, y))}${seasonSel(yy => link(m, yy), y)}</div>`;
  const SS = S.filter(s => inYear(y, s.year));
  const all = SS.flatMap(s => s.tx.map((t, i) => ({s, t, v: XS(s.year).tx[i], m: mgrOf(s, t.team)})));
  const mine = m === 'all' ? all : all.filter(z => z.m === m);
  const trades = SS.flatMap(s => s.trades.map((t, i) => ({s, t, v: XS(s.year).trades[i]}))).filter(z => m === 'all' || Object.keys(z.t.sides).some(tid => mgrOf(z.s, +tid) === m));
  const off = SS.flatMap(s => Object.entries(s.offers || {}).map(([tid, o]) => ({m: mgrOf(s, +tid), ...o}))).filter(o => m === 'all' || o.m === m);
  const C = X.managers;
  const sorted = mine.slice().sort((a, b) => b.v.v - a.v.v);
  const moveCell = t => t.add.map(pi => `<div class="mv add">+ ${headshot(pi, 22)} ${plink(pi)}</div>`).join('') + t.drop.map(pi => `<div class="mv drop">− ${headshot(pi, 22)} ${plink(pi)}</div>`).join('');
  const row = z => [tchip(z.s, z.t.team), `${z.s.year} · wk ${z.t.wk}`, moveCell(z.t), vv(z.v.v)];
  const cols = [{t: 'Team', l: 1}, {t: 'When'}, {t: 'Move', l: 1}, {t: 'Value'}];
  const addCnt = {}; mine.forEach(z => z.t.add.forEach(pi => addCnt[pi] = (addCnt[pi] || 0) + 1));
  const addVal = {}; mine.forEach(z => z.t.add.forEach(pi => addVal[pi] = (addVal[pi] || 0) + (z.v.gain || 0) / z.t.add.length));
  const posCnt = {}; mine.forEach(z => z.t.add.forEach(pi => posCnt[ppos(pi)] = (posCnt[ppos(pi)] || 0) + 1));
  const nflAdd = {}; mine.forEach(z => z.t.add.forEach(pi => { const k = pnfl(pi); if (k && k !== 'FA') { const q = nflAdd[k] = nflAdd[k] || {n: 0, v: 0}; q.n++; q.v += (z.v.gain || 0) / z.t.add.length; } }));
  const seasonsT = SS.flatMap(s => s.teams.filter(t => m === 'all' || t.owner === m).map(t => ({s, t, T: XS(s.year).team[t.id]}))).filter(z => z.T);
  const byM = {}; all.forEach(z => { byM[z.m] = (byM[z.m] || 0) + 1; });
  const busiest = Object.entries(byM).sort((a, b) => b[1] - a[1])[0];
  const sum = k => off.reduce((a, o) => a + (o[k] || 0), 0);
  if (!seasonsT.length) return head + empty(`No team in ${y}.`);
  return head + `${stats([card('Waiver and free-agent moves', mine.length), card('Trades', trades.length), m === 'all' ? (busiest ? card('Most moves', busiest[1], mlink(busiest[0])) : '') : card('Move value', sgn(seasonsT.reduce((a, z) => a + (z.T.txValue || 0), 0)), 'points gained'), card('Trade offers sent', sum('sent'), plural(sum('declined'), 'decline')), card('Failed waiver claims', sum('failed'))])}
  ${m === 'all' && y === 'all' ? sec('Manager rankings', table([{t: 'Manager', l: 1}, {t: 'Moves'}, {t: 'Trades'}, {t: 'Offers'}, {t: 'Declined'}, {t: 'Failed claims'}, {t: 'Waiver value'}, {t: 'Trade value'}, {t: 'Total value'}],
    mids.map(k => [mchip(k), C[k].txCount, C[k].trades, C[k].offers, C[k].declined, C[k].failedClaims, vv(C[k].waiverValue), vv(C[k].tradeValue), vv(C[k].txValue)]).sort((a, b) => b[8].v - a[8].v)), 'Value = starter points gained from added players minus points dropped players scored for rivals; trades compare what each side got.') : ''}
  ${sec(y === 'all' ? 'By season' : `${y} teams`, table([{t: 'Team', l: 1}, {t: 'Season'}, {t: 'Moves'}, {t: 'Waiver value'}, {t: 'Trade value'}, {t: 'Total'}, {t: 'Rank'}], seasonsT.map(z => [tchip(z.s, z.t.id), z.s.year, z.T.txCount, vv(z.T.waiverValue), vv(z.T.tradeValue), vv(z.T.txValue), z.T.mgrRank]).sort((a, b) => b[5].v - a[5].v)), 'Rank is within that season. Value = starter points gained from pickups and trades.')}
  ${mine.length ? `<div class="two">${sec('Best waiver moves', table(cols, sorted.slice(0, 10).map(row), {sort: false}))}${sec('Worst waiver moves', table(cols, sorted.slice(-10).reverse().map(row), {sort: false}))}</div>` : ''}
  ${sec('Trades', trades.length ? trades.sort((a, b) => b.s.year - a.s.year || b.t.wk - a.t.wk).map(z => tradeCard(z.s, z.t, z.v)).join('') : empty('No trades.'))}
  ${mine.length ? `<div class="two">${sec('Most added players', table([{t: 'Player', l: 1}, {t: 'Times'}, {t: 'Points gained'}], Object.entries(addCnt).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([pi, n]) => [pchip(+pi), n, f1(addVal[pi])])))}
  ${sec('Most valuable pickups', table([{t: 'Player', l: 1}, {t: 'Points gained'}], Object.entries(addVal).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([pi, v]) => [pchip(+pi), f1(v)])))}</div>
  <div class="two">${movesByPos(mine)}${sec('NFL teams added', table([{t: 'NFL team', l: 1}, {t: 'Adds'}, {t: 'Points gained'}], Object.entries(nflAdd).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => [k, v.n, f1(v.v)])), 'Which NFL teams the pickups came from.')}</div>
  ${sec('Adds by position', barChart(['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].filter(p => posCnt[p]), [{label: 'Adds', color: C_BLUE, vals: ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].filter(p => posCnt[p]).map(p => posCnt[p])}]))}` : ''}
  ${sec('Transaction log', SS.slice().reverse().map(s => `<a class="btn" href="#/season/${s.year}/moves/log">${s.year} log →</a>`).join(' '))}`;
};

// ================================================================ PLAYERS
TITLES.players = 'Players';
const PLISTS = [['total', 'Most points', 'Points', r => r.total, f2], ['avg', 'Best average (started)', 'Average', r => r.avgQ, f2], ['best', 'Best single week', 'Best week', r => r.best ? r.best[0] : null, f2], ['st', 'Most starts', 'Starts', r => r.st],
  ['bench', 'Most bench points', 'Bench points', r => r.bench, f2], ['drafted', 'Most drafted', 'Drafted', r => r.drafted], ['added', 'Most added', 'Added', r => r.added], ['dropped', 'Most dropped', 'Dropped', r => r.dropped], ['keepers', 'Most kept', 'Kept', r => r.keepers], ['rings', 'Championship rings', 'Rings', r => r.rings], ['allpro', 'Most All-Pro picks', 'All-Pro', r => r.allpro], ['value', 'Best draft value', 'Draft value', r => r.dv, v => sgn(v)]];
// one week of a season: every rostered player's points that week (saved lineups; the week in play from the preview)
// a free agent's chip: a known player links to their page; anyone else gets the photo and name from ESPN's list
function faChip(f) {
  const [name, pos, nfl, id, , , , pi] = f;
  if (pi != null && PL[pi] && X.playersAll[pi]) return pchip(pi);
  const ab = (nfl || '').toLowerCase(), src = id > 0 ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=96&h=70&scale=crop&cb=1` : ab && ab !== 'fa' ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ab}.png&w=80&h=80` : '';
  const ini = name.split(' ').map(w => w[0]).join('').slice(0, 2);
  return `<span class="chip"><span class="av ${id > 0 ? 'hs' : 'tl'}" style="--s:36px"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" src="${src}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span><span class="ct"><span class="cn">${esc(name)}</span><span class="sub">${esc(pos)}${nfl && nfl !== 'FA' ? ' · ' + esc(nfl) : ''}</span></span></span>`;
}
// one week: every rostered player, plus (who = 'all' or 'free') the best 150 free agents of that week
function playersWeek(s, wk, pos, link, who = 'all') {
  const src = (s.lineups && s.lineups[wk]) || (s.preview && s.preview[wk]) || {};
  const free = ((s.fa || {})[wk] || []).filter(f => pos === 'ALL' || f[1].replace('/', '') === pos).map(f => ({fa: f, pts: f[4], proj: f[5], line: f[6]}));
  const own = Object.entries(src).flatMap(([tid, rs]) => rs.map(r => ({pi: r[0], tid: +tid, slot: r[1], pts: r[2], proj: r[3], line: r[4]}))).filter(r => PL[r.pi] && isPos(r.pi, pos));
  const hasFa = !!((s.fa || {})[wk] || []).length; if (!hasFa) who = 'own';
  const rows = (who === 'free' ? [] : own).concat(who === 'own' ? [] : free);
  rows.sort((a, b) => (b.pts ?? -99) - (a.pts ?? -99) || (b.proj ?? 0) - (a.proj ?? 0));
  const whoTabs = hasFa ? tabs([['all', 'Everyone', link('total', pos, s.year, 'top', wk) + '/all'], ['own', 'On rosters', link('total', pos, s.year, 'top', wk) + '/own'], ['free', 'Free agents', link('total', pos, s.year, 'top', wk) + '/free']], who) : '';
  if (!own.length && !free.length) return empty(`No lineups saved for week ${wk}.`);
  const st = own.filter(r => !isBench(r.slot) && r.pts != null).sort((a, b) => b.pts - a.pts), top = st[0], beat = st.filter(r => r.proj != null).sort((a, b) => (b.pts - b.proj) - (a.pts - a.proj))[0], bench = own.filter(r => isBench(r.slot) && r.pts != null).sort((a, b) => b.pts - a.pts)[0];
  PCTX = `/${s.year}/w${wk}`;   // player links open on this week
  const wkGame = r => { const g = r && r.tid != null ? gameAt(s.year, wk, r.tid) : null; return g ? gameLink(g) : ''; };   // the box score a player's week was part of
  const cardsH = stats([top ? card('Top scorer', f2(top.pts), plink(top.pi) + ' · ' + esc(mname(mgrOf(s, top.tid))), wkGame(top)) : '', beat ? card('Beat the projection by most', sgn(beat.pts - beat.proj, 2), plink(beat.pi), wkGame(beat)) : '', bench && bench.pts > 0 ? card('Best on a bench', f2(bench.pts), plink(bench.pi) + ' · ' + esc(mname(mgrOf(s, bench.tid))), wkGame(bench)) : '', free[0] ? card('Best free agent', f2(free[0].pts), esc(free[0].fa[0])) : ''].filter(Boolean));
  const tbl = table([{t: '#'}, {t: 'Player', l: 1}, {t: 'Points'}, {t: 'Proj.'}, {t: 'vs proj.'}, {t: 'Team', l: 1}, {t: 'Slot'}, {t: 'Stats', l: 1}],
    rows.map((r, i) => [i + 1, r.fa ? faChip(r.fa) : pchip(r.pi), {h: r.pts != null ? `<b>${f2(r.pts)}</b>` : '–', v: r.pts ?? -99}, r.proj != null ? f2(r.proj) : '–',
      r.pts != null && r.proj != null ? {h: `<span class="${r.pts >= r.proj ? 'pos' : 'negc'}">${sgn(r.pts - r.proj, 2)}</span>`, v: r.pts - r.proj} : '–',
      r.fa ? '<span class="sub">Free agent</span>' : tchip(s, r.tid), r.fa ? '–' : isBench(r.slot) ? '<span class="sub">Bench</span>' : SLOTN[r.slot] || '–', {h: `<span class="sub">${esc(r.line || '')}</span>`}]), {phoneHide: [4, 7], empty: 'Nobody for this choice.'});
  PCTX = '';
  return whoTabs + cardsH + tbl;
}
PAGES.players = (list = 'total', pos = 'ALL', y = 'all', show = 'top', wk = '', who = 'all') => {
  who = ['all', 'own', 'free'].includes(who) ? who : 'all';
  y = yearOf(y); pos = posOf(pos);
  const sy = y === 'all' ? null : SY(y), weeks = sy ? Object.keys(sy.lineups || {}).concat(Object.keys(sy.preview || {})).map(Number).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b) : [];
  wk = /^w\d+$/.test(wk) && weeks.includes(+wk.slice(1)) ? +wk.slice(1) : null;   // a week, once a season is chosen
  const link = (l, p, yy, sh = 'top', w = wk) => `#/players/${l}/${p}/${yy}/${sh}${w && yy !== 'all' ? '/w' + w : ''}`;
  const A = y === 'all' ? X.playersAll : X.playersBy[y] || {};
  const minSt = y === 'all' ? 6 : 4;   // starts needed to qualify for the average list
  const apCount = {}; S.filter(z => inYear(y, z.year)).forEach(z => ['first', 'second'].forEach(k => XS(z.year).allPro[k].forEach(r => { apCount[r[1]] = (apCount[r[1]] || 0) + 1; })));
  const dv = {}; allPicks().filter(q => inYear(y, q.s.year)).forEach(q => { dv[q.p.pi] = (dv[q.p.pi] || 0) + (q.v.v || 0); });
  const rows = Object.entries(A).map(([pi, v]) => ({pi: +pi, ...v, avgQ: v.st >= minSt ? v.avg : null, allpro: apCount[pi] || 0, dv: dv[pi] != null ? Math.round(dv[pi] * 10) / 10 : null}));
  const L = PLISTS.find(l => l[0] === list) || PLISTS[0];
  const s = y === 'all' ? null : SY(y);
  const owners = pi => s ? Object.keys(XS(y).players[pi] || {}).map(t => esc(team(s, +t).name)).join(', ') : '';
  const ranked = rows.filter(r => L[3](r) != null && (L[0] === 'value' || L[3](r) > 0)).sort((a, b) => L[3](b) - L[3](a));
  const posRank = {}, seen = {}; ranked.forEach(r => { const p = ppos(r.pi); seen[p] = (seen[p] || 0) + 1; posRank[r.pi] = p + seen[p]; });   // rank within the position, e.g. RB3
  const all = ranked.filter(r => isPos(r.pi, pos)), filt = show === 'all' ? all : all.slice(0, 50);
  const top = f => rows.filter(r => f(r) != null).sort((a, b) => f(b) - f(a))[0];
  const ts = top(r => r.total), av = top(r => r.avgQ), bw = top(r => r.best && r.best[0]), md = top(r => r.drafted), ma = top(r => r.added), bb = top(r => r.bench);
  const names = Object.keys(X.playersAll).map(Number).sort((a, b) => pn(a).localeCompare(pn(b)));
  const when = b => y === 'all' ? `${b[1]} wk ${b[2]}` : `wk ${b[2]}`;
  const others = PLISTS.filter(l => l !== L && (l[0] !== 'keepers' || rows.some(r => r.keepers)));
  const fmt = (l, r) => { const v = l[3](r); return v == null ? '–' : {h: l[4] ? l[4](v) : v || (l[0] === 'rings' || l[0] === 'keepers' ? '–' : 0), v}; };
  const head = `<div class="ph"><h1>Players</h1><div class="row">${seasonSel(yy => link(list, pos, yy, 'top', null), y)}${sy && weeks.length ? select('Week', [[link(list, pos, y, show, null), 'Whole season']].concat(weeks.map(w => [link(list, pos, y, show, w), `Week ${w}${w > sy.regPeriods ? ' (playoffs)' : ''}`])), link(list, pos, y, show, wk)) : ''}</div></div>
  <div class="search"><input id="psearch" list="plist" placeholder="Find a player…" autocomplete="off" onchange="const i=[...document.querySelectorAll('#plist option')].find(o=>o.value===this.value); if(i) go('#/player/'+i.dataset.pi)"><datalist id="plist">${names.map(pi => `<option data-pi="${pi}" value="${esc(pn(pi))}">`).join('')}</datalist></div>`;
  if (wk) return head + sec(`Week ${wk} · ${y}`, posTabs(pp => link(list, pp, y) + (who !== 'all' ? '/' + who : ''), pos) + playersWeek(sy, wk, pos, link, who), (sy.fa || {})[wk] ? 'Every player on a league roster that week, plus the 150 best free agents (nobody had them that week), in this league\'s scoring. Tap a rostered player for their week.' : 'Every player on a league roster that week. Tap a player for their week.');
  if (!rows.length) return head + empty(`No lineups saved for ${y}.`);
  const apYears = S.slice().reverse().filter(z => inYear(y, z.year) && XS(z.year).allPro.first.length);
  return head + `${stats([card('Top scorer', f2(ts.total), plink(ts.pi)), av ? card('Best average (started)', f2(av.avg), plink(av.pi)) : '', bw ? card('Best single week', f2(bw.best[0]), plink(bw.pi) + ` · ${gameA(playerGame(bw.pi, bw.best[1], bw.best[2]), when(bw.best))}`) : '', card('Most bench points', f2(bb.bench), plink(bb.pi)), md && md.drafted > 1 ? card('Most drafted', md.drafted + '×', plink(md.pi)) : '', ma && ma.added ? card('Most added', ma.added + '×', plink(ma.pi)) : ''])}
  ${sec(`Leaders · ${y === 'all' ? 'all time' : y}`, select('List', PLISTS.map(l => [link(l[0], pos, y), l[1]]), link(L[0], pos, y)) + posTabs(pp => link(L[0], pp, y), pos) +
    table([{t: '#'}, {t: 'Player', l: 1}, {t: L[2]}].concat(others.map(l => ({t: l[2]}))).concat(s ? [{t: 'Team', l: 1}] : []),
      filt.map((r, i) => [i + 1, pchip(r.pi, pos === 'ALL' ? ` · <b class="prk">${esc(posRank[r.pi])}</b>` : ''), fmt(L, r)].concat(others.map(l => fmt(l, r))).concat(s ? [owners(r.pi)] : [])), {empty: 'No players for this list.'}),
    (all.length > filt.length ? `<a class="btn" href="${link(L[0], pos, y, 'all')}">Show all ${all.length} players</a> ` : show === 'all' && all.length > 50 ? `<a class="btn" href="${link(L[0], pos, y)}">Show the top 50</a> ` : '') + `Points while on a league roster${y === 'all' ? '' : ' in ' + y}. Average and best week count started weeks (the average list needs ${minSt} starts). Rings = started for the champion in the title game.`)}
  ${apYears.length ? sec('All-Pro teams', apYears.map(z => { const ap = XS(z.year).allPro; return `<h3>${z.year}</h3><div class="two">${['first', 'second'].map(w => `<div>${table([{t: w === 'first' ? '1st team' : '2nd team', l: 1}, {t: 'Player', l: 1}, {t: 'Points'}], ap[w].map(([sl, pi, pts, tid]) => [sl, pchip(pi, tid != null ? ' · ' + esc(team(z, tid).name) : ''), f2(pts)]), {sort: false})}</div>`).join('')}</div>`; }).join(''), 'Best full-season totals at each lineup slot among rostered players.') : ''}`;
};

TITLES.player = 'Player';
// the week the player page was opened for (from a matchup): points, projection, stat line, game
// points by scoring category (league scoring, from ESPN): category, points per, how many, points
function pointsTable(pb, total) {
  const order = id => { const i = SCORE_ORDER.indexOf(id); return i < 0 ? 999 : i; };
  const rows = pb.slice().sort((a, b) => order(a[0]) - order(b[0])).map(([id, n, pts]) => {
    const name = (SCORE[id] && SCORE[id][1]) || 'Other', per = n ? pts / n : null;
    const perTxt = per == null ? '–' : Math.abs(per - Math.round(per)) < 1e-9 ? String(Math.round(per)) : String(+per.toFixed(2));
    return [name, perTxt, Number.isInteger(n) ? n : +(+n).toFixed(1), {h: `<b class="${pts < 0 ? 'negc' : ''}">${f2(pts)}</b>`, v: pts}];
  });
  const sum = pb.reduce((q, x) => q + x[2], 0);
  return `<div class="ptbl">${table([{t: 'Scoring category', l: 1, def: false}, {t: 'Points per', def: false}, {t: 'Number', def: false}, {t: 'Score', def: false}], rows.concat([[{h: '<b>Total</b>'}, '', '', {h: `<b>${f2(total != null ? total : sum)}</b>`}]]), {sort: false, stack: false})}</div>`;
}
// NFL stats by season and in total (ESPN's season totals, s.nfl): attempts, targets, touchdowns, fumbles...
// Whole NFL seasons, whoever had the player; only seasons he was on a league roster are saved.
const NFL_COLS = {
  QB: [['Games', '210'], ['Completions', '1'], ['Pass attempts', '0'], ['Passing yards', '3'], ['Passing TD', '4'], ['Interceptions', '20'], ['Rush attempts', '23'], ['Rushing yards', '24'], ['Rushing TD', '25'], ['Fumbles', '68'], ['Fumbles lost', '72']],
  SK: [['Games', '210'], ['Rush attempts', '23'], ['Rushing yards', '24'], ['Rushing TD', '25'], ['Targets', '58'], ['Catches', '53'], ['Receiving yards', '42'], ['Receiving TD', '43'], ['Fumbles', '68'], ['Fumbles lost', '72']],
  K: [['Games', '210'], ['Field goals made', '83'], ['Field goal attempts', '84'], ['Extra points made', '86'], ['Extra point attempts', '87']],
  'D/ST': [['Games', '210'], ['Sacks', '99'], ['Interceptions', '95'], ['Fumbles recovered', '96'], ['Touchdowns', '105'], ['Points allowed', '120']],
};
function nflStats(pi) {
  const rows = S.filter(s => s.nfl && s.nfl[pi]).map(s => [s.year, s.nfl[pi]]); if (!rows.length) return '';
  const cols = NFL_COLS[ppos(pi)] || NFL_COLS.SK, n = v => v == null ? 0 : v, cell = v => ({h: v ? f0(v) : '<span class="sub">0</span>', v: n(v)});
  const tot = {}; rows.forEach(([, r]) => cols.forEach(([, k]) => { tot[k] = n(tot[k]) + n(r[k]); }));
  const body = rows.slice().reverse().map(([y, r]) => [{h: `<a href="#/player/${pi}/${y}">${y}</a>`, v: y}].concat(cols.map(([, k]) => cell(r[k]))));
  if (rows.length > 1) body.push(Object.assign([{h: '<b>All time</b>', v: 0}].concat(cols.map(([, k]) => ({h: `<b>${f0(tot[k])}</b>`, v: tot[k]}))), {cls: 'totr'}));
  const live = !latest.champ && rows.some(([y]) => y === latest.year);
  return sec('NFL stats', table([{t: 'Season', def: false}].concat(cols.map(([t]) => ({t, def: false}))), body, {sort: false, stack: false}),
    `ESPN's totals for each whole NFL season${rows.length > 1 ? ', and all of them added up' : ''}, whoever had the player in our league. Only seasons with the player on a league roster are saved${live ? `; ${latest.year} is the season so far` : ''}.`);
}
// the live week, when the player is on a roster in a game being played now
function liveWeekOf(pi) {
  const s = liveSeason(), id = PL[pi] && PL[pi][3]; if (!s || !LIVE.games) return null;
  const g = LIVE.games.find(z => [z.H, z.A].some(t => t.ros.some(p => p.pi === pi || (id && p.id === id)))); return g ? {s, wk: g.wk} : null;
}
// the week in play saved with the site (s.preview), when the player is on a roster in it
function previewWeekOf(pi) {
  const s = S[S.length - 1]; let wk = 0;
  Object.entries(s.preview || {}).forEach(([w, ts]) => { if (+w > wk && Object.values(ts).some(rows => rows.some(r => r[0] === pi))) wk = +w; });
  return wk ? {s, wk} : null;
}
function weekPanel(pi, yr, wk, label) {
  const s = SY(yr); wk = +String(wk || '').replace(/^w/, ''); if (!s || !wk) return '';
  const id = PL[pi][3]; let p = null, tid = null, lg = null, row = null;
  if (s === liveSeason() && LIVE.games) LIVE.games.filter(g => g.wk === wk).forEach(g => [g.H, g.A].forEach(t => { const q = t.ros.find(z => z.pi === pi || (id && z.id === id)); if (q) { p = q; tid = t.tid; lg = g; } }));
  if (!p) [s.lineups && s.lineups[wk], s.preview && s.preview[wk]].forEach(src => { if (!src || row) return; Object.entries(src).forEach(([t, rows]) => { const r = !row && rows.find(z => z[0] === pi); if (r) { row = r; tid = +t; } }); });
  const head = `<h2>${label ? label + ' · ' : ''}Week ${wk} · ${s.year}`;
  if (!p && !row) return sec(`Week ${wk} · ${s.year}`, empty(`${esc(pn(pi))} was not on a league roster in week ${wk}.`));
  const pts = p ? p.pts : row[2], proj = p ? p.proj : row[3], line = p ? p.line : row[4], slot = p ? p.slot : row[1], pb = p ? p.pb : row[5];
  const g = tid != null ? gameAt(s.year, wk, tid) : null, up = (s.upcoming || []).find(u => weeksOf(s, u.p).includes(wk) && (u.h === tid || u.a === tid));
  const href = lg ? `#/live/game/${lg.H.tid}` : g ? gameLink(g) : up ? `#/preview/${s.year}/${up.p}/${up.h}` : '';
  const diff = pts != null && proj != null && (pts || proj) ? pts - proj : null;   // 0 against 0 (a bench week off) is not a result
  const big = (v, k, d = '') => `<div class="bign"><div class="v">${v}</div><div class="k">${k}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
  const status = p && pState(p) !== 'none' ? pStatus(p) : '';
  return `<section class="sec wkp">${head}${href ? ` <a class="more" href="${href}">${lg ? 'Live matchup' : 'The matchup'} →</a>` : ''}</h2>
    <div class="bigrow">${big(pts != null ? f2(pts) : '–', 'Points', status)}${big(proj != null ? f2(proj) : '–', 'Proj.')}${diff != null ? big(`<span class="${diff >= 0 ? 'pos' : 'negc'}">${sgn(diff, 2)}</span>`, 'vs proj.') : ''}${big(isBench(slot) ? 'Bench' : SLOTN[slot] || '–', isBench(slot) ? 'Not started' : 'Started at')}</div>
    ${pb && pb.length ? pointsTable(pb, pts) : line ? `<p class="lede">${esc(line)}</p>` : ''}${tid != null ? `<div class="onteam"><span class="k">${isBench(slot) ? 'On the bench for' : 'Started for'}</span>${tchip(s, tid)}</div>` : ''}</section>`;
}
PAGES.player = (pi, y = 'all', wk) => {
  pi = +pi; if (!PL[pi]) return notFound('Player');
  const wy = y;   // the season asked for, kept for the week panel even when the season picker falls back to all time
  const AA = X.playersAll[pi] || {}, yrs = (AA.seasons || []).slice().sort((a, b) => b - a);
  y = yrs.includes(+y) ? String(y) : 'all';
  const A = y === 'all' ? AA : X.playersBy[y][pi] || {}, W = (playerWeeks()[pi] || []).filter(w => inYear(y, w.s.year));
  const rk = Object.entries(X.playersAll).sort((a, b) => b[1].total - a[1].total).findIndex(([k]) => +k === pi) + 1;
  const SS = S.filter(s => inYear(y, s.year));
  const picks = allPicks().filter(q => q.p.pi === pi && inYear(y, q.s.year));
  const txs = SS.flatMap(s => s.tx.map((t, i) => ({s, t, v: XS(s.year).tx[i]})).filter(z => z.t.add.includes(pi) || z.t.drop.includes(pi)));
  const trades = SS.flatMap(s => s.trades.map((t, i) => ({s, t, v: XS(s.year).trades[i]})).filter(z => Object.values(z.t.sides).some(g => g.includes(pi))));
  const seasons = S.filter(s => XS(s.year).players[pi]).map(s => { const d = XS(s.year).players[pi]; const v = Object.values(d);
    const ap = ['first', 'second'].find(w => XS(s.year).allPro[w].some(r => r[1] === pi));
    return [`<a href="#/player/${pi}/${s.year}">${s.year}</a>`, Object.keys(d).map(t => tchip(s, +t)).join(''), f2(v.reduce((a, b) => a + b.total, 0)), (() => { const st = v.reduce((a, b) => a + b.st, 0); return st ? f2(v.reduce((a, b) => a + b.pts, 0) / st) : '–'; })(), f2(Math.max(...v.map(b => b.best ? b.best[0] : 0))), v.reduce((a, b) => a + b.st, 0), f2(v.reduce((a, b) => a + b.bench, 0)), f2(s.seasonPts[pi]), (XS(s.year).playerRank[pi] || []).map((r, i) => i ? ppos(pi) + r : '#' + r).join(' · '), ap ? (ap === 'first' ? '1st team' : '2nd team') : '–']; });
  const fr = {}; W.forEach(w => { const m = mgrOf(w.s, w.tid); fr[m] = fr[m] || {st: 0, pts: 0, wk: 0, best: 0}; fr[m].wk++; if (!isBench(w.slot)) { fr[m].st++; fr[m].pts += w.pts || 0; fr[m].best = Math.max(fr[m].best, w.pts || 0); } });
  const sr = y === 'all' ? null : XS(y).playerRank[pi];
  // the player's path through the league: drafted, dropped, picked up, traded
  const ev = [];
  picks.forEach(q => ev.push({y: q.s.year, wk: 0, d: 0, when: `${q.s.year} draft`, what: `Drafted ${pickLabel(q.s, q.p)} <span class="sub">${ord(q.p.n)} overall${q.p.keeper ? ' · keeper' : ''}${q.p.auto ? ' · autopick' : ''}</span>`, team: tchip(q.s, q.p.team)}));
  txs.forEach(z => { const add = z.t.add.includes(pi); ev.push({y: z.s.year, wk: z.t.wk, d: z.t.d || 0, when: `${z.s.year} wk ${z.t.wk}`, what: add ? `<span class="pos">Picked up</span> <span class="sub">${z.t.k === 'W' ? 'waivers' : 'free agent'}</span>` : '<span class="negc">Dropped</span>', team: tchip(z.s, z.t.team)}); });
  trades.forEach(z => { const to = Object.keys(z.t.sides).find(k => z.t.sides[k].includes(pi)), from = Object.keys(z.t.sides).find(k => k !== to);
    ev.push({y: z.s.year, wk: z.t.wk, d: z.t.date || 0, when: `${z.s.year} wk ${z.t.wk}`, what: `Traded${from != null ? ` <span class="sub">from ${esc(team(z.s, +from).name)}</span>` : ''}`, team: tchip(z.s, +to)}); });
  ev.sort((a, b) => a.y - b.y || a.wk - b.wk || a.d - b.d);
  const nAdd = txs.filter(z => z.t.add.includes(pi)).length, nDrop = txs.filter(z => z.t.drop.includes(pi)).length, owners = new Set(W.map(w => mgrOf(w.s, w.tid)));
  const draftCard = !picks.length ? card('Drafted', 'No', y === 'all' ? 'never drafted in this league' : `undrafted in ${y}`)
    : picks.length === 1 ? card('Drafted', pickLabel(picks[0].s, picks[0].p), `${picks[0].s.year} · ${ord(picks[0].p.n)} overall · ${esc(mname(picks[0].m))}`)
    : card('Drafted', picks.length + '×', picks.slice().sort((a, b) => a.s.year - b.s.year).map(q => `${q.s.year}: ${pickLabel(q.s, q.p)}`).join(' · '));
  const journey = ev.length || W.length ? sec('League journey', stats([draftCard, card('Picked up', nAdd, nAdd ? 'off waivers or free agency' : ''), card('Dropped', nDrop), card('Traded', trades.length), card('Managers', owners.size, [...owners].map(k => esc(mname(k))).join(', '))])
    + (ev.length ? table([{t: 'When'}, {t: 'What', l: 1}, {t: 'Team', l: 1}], ev.map(e => [e.when, e.what, e.team]), {sort: false, stack: false}) : ''), ev.length ? 'Oldest first. For a trade, the team shown is the one the player went to.' : '') : '';
  const espnNow = y === 'all' || +y === latest.year ? (latest.espn || {})[pi] : null;
  // the team the player is on now (newest season's rosters)
  const nowTid = (() => { for (const [t, rows] of Object.entries(latest.rosters || {})) if (rows.some(r => r[0] === pi)) return +t; return null; })();
  const onTxt = nowTid != null ? `On <a href="#/team/${latest.year}/${nowTid}">${esc(team(latest, nowTid).name)}</a> · ${esc(mname(mgrOf(latest, nowTid)))}` : '';
  const rankTxt = y === 'all' ? (rk ? `#${rk} all-time in league points` : '') : sr ? `#${sr[0]} in ${y}${sr[1] ? ` (${esc(ppos(pi))}${sr[1]})` : ''}` : '';
  // photo header for players with an ESPN photo; teams' defenses keep the plain header
  const hdr = (PL[pi][3] > 0 ? `<div class="phead"><div class="phbg">${headshot(pi, 200)}</div><div class="phtx"><div class="k">${esc(ppos(pi))}${pnfl(pi) ? ' · ' + esc(pnfl(pi)) : ''}</div><h1>${esc(pn(pi))}</h1>${onTxt ? `<span class="onnow2">${onTxt}</span>` : ''}${rankTxt ? `<span class="sub">${rankTxt}</span>` : ''}</div></div>`
    : `<div class="ph player">${headshot(pi, 84)}<div><h1>${esc(pn(pi))}</h1><div class="sub">${esc(ppos(pi))}${pnfl(pi) ? ' · ' + esc(pnfl(pi)) : ''}${rankTxt ? ' · ' + rankTxt : ''}</div>${onTxt ? `<div class="onnow2">${onTxt}</div>` : ''}</div></div>`);
  return `${hdr}
  ${wk ? weekPanel(pi, wy, wk) : ((lw, now) => lw ? weekPanel(pi, String(lw.s.year), lw.wk, now ? 'Latest week' : 'Last week on a roster') : '')(liveWeekOf(pi) || previewWeekOf(pi) || (playerWeeks()[pi] || []).slice().sort((a, b) => a.s.year - b.s.year || a.wk - b.wk).pop(), !!(liveWeekOf(pi) || previewWeekOf(pi)))}
  ${yrs.length > 1 ? `<div class="row">${select('Season', [[`#/player/${pi}/all`, 'All time']].concat(yrs.map(z => [`#/player/${pi}/${z}`, String(z)])), `#/player/${pi}/${y}`)}</div>` : ''}
  ${stats([card('Points on rosters', f2(A.total)), card('Average started', f2(A.avg)), card('Best week', A.best ? f2(A.best[0]) : '–', A.best ? gameA(playerGame(pi, A.best[1], A.best[2]), `${A.best[1]} wk ${A.best[2]}`) : ''), card('Starts', A.st || 0), card('Bench points', f2(A.bench)), y === 'all' ? card('Seasons', (A.seasons || []).length) : card('Full-season points', f2(SY(y).seasonPts[pi]), 'on and off rosters'), card('Rings', A.rings || 0, 'title-game starts')])}
  ${journey}
  ${espnNow ? sec('On ESPN right now', `<div class="list">${fact('Status', espnNow[0] ? (INJ[espnNow[0]] || [0, espnNow[0][0] + espnNow[0].slice(1).toLowerCase()])[1] : '')}${fact('Rostered in ESPN leagues', espnNow[1] != null ? espnNow[1] + '%' : '')}${fact('Started in ESPN leagues', espnNow[2] != null ? espnNow[2] + '%' : '')}${fact("ESPN's season rank", espnNow[4] ? `${esc(ppos(pi))}${espnNow[4]}${espnNow[5] ? ' · #' + espnNow[5] + ' overall' : ''}` : '')}</div>`, `From ESPN when the site last updated. Only for players on a ${latest.year} roster.`) : ''}
  ${W.length ? sec('Fantasy points timeline', barChart(W.map(w => 'W' + w.wk), [{label: 'Points', color: (v, i) => isBench(W[i].slot) ? C_DIM : C_ACC, vals: W.map(w => w.pts)}], {legend: [[C_ACC, 'Started'], [C_DIM, 'On the bench']], xgroup: W.map(w => String(w.s.year)), xtitle: i => `${W[i].s.year} · week ${W[i].wk}`, rowLabel: (s_, i) => team(W[i].s, W[i].tid).name}), 'Every week this player was on a league roster.') : ''}
  ${nflStats(pi)}
  ${seasons.length ? sec('Season by season', table([{t: 'Season'}, {t: 'Team(s)', l: 1}, {t: 'Points'}, {t: 'Average started'}, {t: 'Best'}, {t: 'Starts'}, {t: 'Bench'}, {t: 'Full season'}, {t: 'Rank'}, {t: 'All-Pro'}], seasons, {stack: false})) : ''}
  ${W.length ? sec('Week by week', table([{t: 'Week'}, {t: 'Points'}, {t: 'Slot'}, {t: 'Proj.'}, {t: 'Team'}, {t: 'Stats'}],
    W.slice().reverse().map(w => [{h: gameA(gameAt(w.s.year, w.wk, w.tid), `${w.s.year} · ${w.wk}`), v: w.s.year * 100 + w.wk}, {h: `<b class="${w.proj != null && w.pts != null ? (w.pts >= w.proj ? 'up' : 'down') : ''}">${f2(w.pts)}</b>`, v: w.pts}, {h: `<span class="slot">${SLOTN[w.slot] || '?'}</span>`}, `<span class="sub">${f2(w.proj)}</span>`, `<a href="#/team/${w.s.year}/${w.tid}">${esc(team(w.s, w.tid).name)}</a>`, `<span class="line">${esc(w.line || '')}</span>`])), 'Green beat ESPN\'s projection, red fell short. BN = bench. Tap a week for that game\'s box score.') : ''}
  ${picks.length ? sec('Draft history', table([{t: 'Season'}, {t: 'Team', l: 1}, {t: 'Pick'}, {t: 'Preseason rank'}, {t: 'Value'}], picks.map(q => [q.s.year, tchip(q.s, q.p.team), pickLabel(q.s, q.p) + (q.p.keeper ? ' (keeper)' : '') + (q.p.auto ? ' (auto)' : ''), q.v.rk || '–', vv(q.v.v)]))) : ''}
  ${Object.keys(fr).length ? sec('By manager', table([{t: 'Manager', l: 1}, {t: 'Weeks'}, {t: 'Starts'}, {t: 'Points as a starter'}, {t: 'Best'}], Object.entries(fr).map(([m, v]) => [mchip(m), v.wk, v.st, f2(v.pts), f2(v.best)]).sort((a, b) => parseFloat(b[3]) - parseFloat(a[3])))) : ''}
  ${trades.length ? sec('Trades', trades.map(z => tradeCard(z.s, z.t, z.v)).join('')) : ''}
  ${PL[pi] && PL[pi][3] > 0 ? sec('News', `<div class="pnews" data-espn="${PL[pi][3]}"><div class="nart sk" role="status" aria-label="Loading news"><span></span><div><i></i><i></i><i></i></div></div></div>`) : ''}`;
};
