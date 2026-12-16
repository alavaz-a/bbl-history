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
const pickLabel = (s, p) => p.r + '.' + String(p.n - (p.r - 1) * s.teams.length).padStart(2, '0');
function allPicks() { return S.flatMap(s => s.picks.map((p, i) => ({s, p, v: XS(s.year).picks[i], m: mgrOf(s, p.team)}))); }
const vcls = v => num(v) == null ? '' : v >= 0 ? 'pos' : 'negc';
const vv = v => ({h: `<span class="${vcls(v)}">${sgn(v)}</span>`, v: v});

// ================================================================ SEASON: DRAFT
function seasonDraft(s, sub = 'stats') {
  const y = s.year, x = XS(y), n = s.teams.length;
  if (!s.picks.length) return empty('No draft saved for this season.');
  const head = tabs([['stats', 'Stats', `#/season/${y}/draft/stats`], ['board', 'Draft board', `#/season/${y}/draft/board`], ['grades', 'Grades', `#/season/${y}/draft/grades`]], sub);
  const P_ = s.picks.map((p, i) => ({p, v: x.picks[i]}));
  if (sub === 'board') {
    const order = s.picks.filter(p => p.r === 1).sort((a, b) => a.n - b.n).map(p => p.team);
    const rounds = Math.max(...s.picks.map(p => p.r));
    let html = `<div class="board" style="--cols:${order.length}"><div class="bh"></div>${order.map(t => `<div class="bh">${tlogo(s, t, 26)}<span>${esc(team(s, t).name)}</span></div>`).join('')}`;
    for (let r = 1; r <= rounds; r++) {
      html += `<div class="br">R${r}</div>` + order.map(t => { const q = P_.find(z => z.p.r === r && z.p.team === t); if (!q) return '<div class="bc"></div>';
        return `<a class="bc pos-${(ppos(q.p.pi) || '').replace('/', '')}" href="#/player/${q.p.pi}">${headshot(q.p.pi, 26)}<span class="bn">${esc(pn(q.p.pi))}</span><span class="sub">${ppos(q.p.pi)} · ${pickLabel(s, q.p)}${q.p.keeper ? ' · K' : ''}</span><span class="${vcls(q.v.v)}">${sgn(q.v.v, 0)}</span></a>`; }).join('');
    }
    return head + `<div class="tw">${html}</div></div><p class="note">Value = season points over what that draft slot usually produces. K = keeper.</p>`;
  }
  if (sub === 'grades') {
    const g = x.grades;
    return head + table([{t: 'Team', l: 1}, {t: 'Grade'}, {t: 'Value'}, {t: 'Per pick'}, {t: 'Hits'}, {t: 'Best pick', l: 1}, {t: 'Worst pick', l: 1}, {t: 'Steal vs rank', l: 1}, {t: 'Reach vs rank', l: 1}],
      s.teams.map(t => g[t.id]).map((v, i) => [tchip(s, s.teams[i].id), `<b class="grade">${v.grade}</b>`, vv(v.value), sgn(v.avg), pc(v.positive), v.best ? pchip(v.best[0], ' · ' + sgn(v.best[1], 0)) : '–', v.worst ? pchip(v.worst[0], ' · ' + sgn(v.worst[1], 0)) : '–', v.steal != null ? pchip(v.steal) : '–', v.reach != null ? pchip(v.reach) : '–'])
        .sort((a, b) => b[2].v - a[2].v)) + '<p class="note">Grades compare each team\'s total draft value with the league (A+ is about 1.5 standard deviations above average). Steal/reach compare the pick with ESPN\'s preseason PPR rank.</p>';
  }
  const vals = P_.map(q => q.v.v || 0);
  const rounds = [...new Set(s.picks.map(p => p.r))].sort((a, b) => a - b);
  const byRound = rounds.map(r => { const q = P_.filter(z => z.p.r === r); return q.reduce((a, z) => a + (z.v.v || 0), 0) / q.length; });
  const pickRow = q => [pchip(q.p.pi), pickLabel(s, q.p), tchip(s, q.p.team), f1(s.seasonPts[q.p.pi]), vv(q.v.v)];
  const pcols = [{t: 'Player', l: 1}, {t: 'Pick'}, {t: 'Team', l: 1}, {t: 'Season pts'}, {t: 'Value'}];
  const sorted = P_.slice().sort((a, b) => (b.v.v || 0) - (a.v.v || 0));
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const keep = P_.filter(q => q.p.keeper);
  return head + `${stats([card('Avg pick value', sgn(vals.reduce((a, b) => a + b, 0) / vals.length)), card('Positive picks', pc(100 * vals.filter(v => v > 0).length / vals.length)), card('Best drafter', esc(team(s, x.awards.bestDraft).name), sgn(x.grades[x.awards.bestDraft].value)), card('Worst drafter', esc(team(s, x.awards.worstDraft).name), sgn(x.grades[x.awards.worstDraft].value))])}
  <div class="two">${sec('Best picks', table(pcols, sorted.slice(0, 10).map(pickRow), {sort: false}))}${sec('Worst picks', table(pcols, sorted.slice(-10).reverse().map(pickRow), {sort: false}))}</div>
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
      table([{t: 'Wk'}, {t: 'Date', l: 1}, {t: 'Type', l: 1}, {t: 'Team', l: 1}, {t: 'Move', l: 1}, {t: 'Value'}],
        list.map(z => [z.t.wk, day(z.t.d), z.t.k === 'W' ? 'Waiver' : 'Free agent', tchip(s, z.t.team), moveCell(z.t), vv(z.v.v)]), {sort: false, empty: 'No transactions.'}) +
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
  ${sec('Trades', trades.length ? trades.map(z => tradeCard(s, z.t, z.v)).join('') : empty('No trades this season.'))}`;
}
function tradeCard(s, t, v) {
  const day = t.date ? new Date(t.date).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}) + ' · ' : '';
  return `<div class="box trade"><div class="tagline">${s.year} · ${day}before week ${t.wk}</div>${Object.entries(t.sides).map(([tid, got]) => `<div class="side">${tchip(s, +tid)}<div class="got">got ${got.map(pi => `${headshot(pi, 22)} ${plink(pi)} <span class="sub">${esc(ppos(pi))}</span>`).join(', ') || 'nothing'}</div><div class="tv ${vcls(v && v.v[tid])}">${v ? sgn(v.v[tid]) + ' pts' : ''}</div></div>`).join('')}</div>`;
}

// ================================================================ SEASON: PLAYERS
function seasonPlayers(s, pos = 'ALL') {
  const y = s.year, x = XS(y);
  const rows = Object.entries(x.players).map(([pi, d]) => { const v = Object.values(d); const owners = Object.keys(d).map(Number);
    return {pi: +pi, owners, total: v.reduce((a, b) => a + b.total, 0), pts: v.reduce((a, b) => a + b.pts, 0), st: v.reduce((a, b) => a + b.st, 0), bench: v.reduce((a, b) => a + b.bench, 0), best: Math.max(...v.map(b => b.best ? b.best[0] : 0)), rank: x.playerRank[pi]}; });
  if (!rows.length) return empty('No weekly lineups saved for this season.');
  const top = (k, f = r => r[k]) => rows.slice().sort((a, b) => f(b) - f(a))[0];
  const ts = top('total'), avg = rows.filter(r => r.st >= 4).sort((a, b) => b.pts / b.st - a.pts / a.st)[0], bw = top('best'), bb = top('bench');
  const ap = w => table([{t: 'Slot', l: 1}, {t: 'Player', l: 1}, {t: 'Owner', l: 1}, {t: 'Pts'}], x.allPro[w].map(([sl, pi, pts, tid]) => [sl, pchip(pi), tid != null ? tchip(s, tid) : '–', f1(pts)]), {sort: false});
  const POS = ['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const list = rows.filter(r => pos === 'ALL' || ppos(r.pi) === pos).sort((a, b) => b.total - a.total).slice(0, 150);
  return `${stats([card('Top scorer', f1(ts.total), plink(ts.pi)), avg ? card('Best average (started)', f1(avg.pts / avg.st), plink(avg.pi)) : '', card('Best single week', f1(bw.best), plink(bw.pi)), card('Most bench points', f1(bb.bench), plink(bb.pi))])}
  <div class="two">${sec('First-team All-Pro', ap('first'))}${sec('Second-team All-Pro', ap('second'))}</div>
  <p class="note">All-Pro = best full-season totals (league scoring) at each lineup slot among rostered players.</p>
  ${sec('Player rankings', tabs(POS.map(p => [p, p === 'ALL' ? 'All' : p, `#/season/${y}/players/${p}`]), pos) +
    table([{t: 'Rank'}, {t: 'Player', l: 1}, {t: 'Owner', l: 1}, {t: 'Pts'}, {t: 'Avg (started)'}, {t: 'Best wk'}, {t: 'Starts'}, {t: 'Bench pts'}],
      list.map((r, i) => [i + 1, pchip(r.pi), r.owners.map(t => esc(team(s, t).name)).join(', '), f1(r.total), r.st ? f1(r.pts / r.st) : '–', f1(r.best), r.st, f1(r.bench)])),
    'Points scored while on a league roster (starters and bench).')}`;
}

// ================================================================ LEAGUE DRAFT
TITLES.draft = 'The draft';
PAGES.draft = (m = 'all') => {
  const all = allPicks().filter(q => q.s.champ || true);
  const mine = m === 'all' ? all : all.filter(q => q.m === m);
  const head = `<div class="ph"><h1>The draft</h1>${select('Manager', [['#/draft/all', 'All managers']].concat(mids.map(k => ['#/draft/' + k, mname(k)])), '#/draft/' + m)}</div>`;
  if (!mine.length) return head + empty('No picks.');
  const vals = mine.map(q => q.v.v || 0);
  const sorted = mine.slice().sort((a, b) => (b.v.v || 0) - (a.v.v || 0));
  const row = q => [pchip(q.p.pi), q.s.year, pickLabel(q.s, q.p), tchip(q.s, q.p.team), f1(q.s.seasonPts[q.p.pi]), vv(q.v.v)];
  const cols = [{t: 'Player', l: 1}, {t: 'Season'}, {t: 'Pick'}, {t: 'Team', l: 1}, {t: 'Season pts'}, {t: 'Value'}];
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const ts = S.flatMap(s => s.teams.map(t => ({s, t, g: XS(s.year).grades[t.id]}))).filter(z => z.g && (m === 'all' || z.t.owner === m));
  const cnt = {}; mine.forEach(q => { cnt[q.p.pi] = (cnt[q.p.pi] || 0) + 1; });
  const nfl = {}; mine.forEach(q => { const k = pnfl(q.p.pi); if (k && k !== 'FA') { nfl[k] = nfl[k] || {n: 0, v: 0}; nfl[k].n++; nfl[k].v += q.v.v || 0; } });
  const nflRows = Object.entries(nfl).sort((a, b) => b[1].n - a[1].n);
  const rounds = [...new Set(mine.map(q => q.p.r))].sort((a, b) => a - b);
  const keep = mine.filter(q => q.p.keeper);
  const mgrTable = m === 'all' ? sec('Draft rankings', table([{t: 'Manager', l: 1}, {t: 'Picks'}, {t: 'Total value'}, {t: 'Per pick'}, {t: 'Hit rate'}].concat(POS.map(p => ({t: p}))),
    mids.map(k => { const q = all.filter(z => z.m === k); const tv = q.reduce((a, z) => a + (z.v.v || 0), 0);
      return [mchip(k), q.length, vv(tv), sgn(tv / (q.length || 1)), pc(100 * q.filter(z => z.v.v > 0).length / (q.length || 1))].concat(POS.map(p => { const pq = q.filter(z => ppos(z.p.pi) === p); return pq.length ? vv(pq.reduce((a, z) => a + (z.v.v || 0), 0) / pq.length) : '–'; })); })
      .sort((a, b) => b[2].v - a[2].v)), 'Value = season points over what each draft slot usually produces (fit across all our drafts). Position columns are average value per pick.') : '';
  return head + `${stats([card('Picks', mine.length), card('Avg pick value', sgn(vals.reduce((a, b) => a + b, 0) / vals.length)), card('Hit rate', pc(100 * vals.filter(v => v > 0).length / vals.length), 'picks with positive value'), card('Best pick', f0(sorted[0].v.v), plink(sorted[0].p.pi))])}
  ${mgrTable}
  <div class="two">${sec('Best picks', table(cols, sorted.slice(0, 10).map(row), {sort: false}))}${sec('Worst picks', table(cols, sorted.slice(-10).reverse().map(row), {sort: false}))}</div>
  ${sec('Drafts by season', table([{t: 'Team', l: 1}, {t: 'Season'}, {t: 'Grade'}, {t: 'Value'}, {t: 'Rank'}, {t: 'Finish'}], ts.map(z => [tchip(z.s, z.t.id), z.s.year, `<b class="grade">${z.g.grade}</b>`, vv(z.g.value), z.g.rank, z.s.champ ? ord(z.t.rank) : '–']).sort((a, b) => b[3].v - a[3].v)))}
  ${sec('Draft value vs final finish', scatter(ts.filter(z => z.s.champ).map(z => ({x: z.g.value, y: z.t.rank, label: `${z.t.name} · ${z.s.year}`, rows: [['Draft value', sgn(z.g.value)], ['Finish', ord(z.t.rank)]], color: C_BLUE})), {xl: 'Draft value (points vs expected)', yl: 'Final finish', invertY: true}), 'One dot per team in a completed season. Tap a dot for the team.')}
  ${sec('Value by round', barChart(rounds.map(r => 'R' + r), [{label: 'Avg value', color: v => v >= 0 ? C_ACC : C_NEG, vals: rounds.map(r => { const q = mine.filter(z => z.p.r === r); return q.reduce((a, z) => a + (z.v.v || 0), 0) / q.length; })}], {xtitle: i => 'Round ' + rounds[i], tfmt: v => sgn(v)}), 'Average points above or below expectation for picks in each round.')}
  <div class="two">${sec('Most drafted players', table([{t: 'Player', l: 1}, {t: 'Times'}], Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([pi, n]) => [pchip(+pi), n]), {sort: false}))}
  ${sec('NFL teams drafted', table([{t: 'NFL team', l: 1}, {t: 'Picks'}, {t: 'Value'}], nflRows.slice(0, 12).map(([k, v]) => [k, v.n, vv(v.v)])))}</div>
  ${keep.length ? sec('Keepers', table(cols, keep.sort((a, b) => b.v.v - a.v.v).map(row))) : ''}`;
};

// ================================================================ LEAGUE TRANSACTIONS
TITLES.moves = 'Transactions';
PAGES.moves = (m = 'all') => {
  const head = `<div class="ph"><h1>Transactions</h1>${select('Manager', [['#/moves/all', 'All managers']].concat(mids.map(k => ['#/moves/' + k, mname(k)])), '#/moves/' + m)}</div>`;
  const all = S.flatMap(s => s.tx.map((t, i) => ({s, t, v: XS(s.year).tx[i], m: mgrOf(s, t.team)})));
  const mine = m === 'all' ? all : all.filter(z => z.m === m);
  const trades = S.flatMap(s => s.trades.map((t, i) => ({s, t, v: XS(s.year).trades[i]}))).filter(z => m === 'all' || Object.keys(z.t.sides).some(tid => mgrOf(z.s, +tid) === m));
  const C = X.managers;
  const sorted = mine.slice().sort((a, b) => b.v.v - a.v.v);
  const moveCell = t => t.add.map(pi => `<div class="mv add">+ ${headshot(pi, 22)} ${plink(pi)}</div>`).join('') + t.drop.map(pi => `<div class="mv drop">− ${headshot(pi, 22)} ${plink(pi)}</div>`).join('');
  const row = z => [tchip(z.s, z.t.team), `${z.s.year} · wk ${z.t.wk}`, moveCell(z.t), vv(z.v.v)];
  const cols = [{t: 'Team', l: 1}, {t: 'When'}, {t: 'Move', l: 1}, {t: 'Value'}];
  const addCnt = {}; mine.forEach(z => z.t.add.forEach(pi => addCnt[pi] = (addCnt[pi] || 0) + 1));
  const addVal = {}; mine.forEach(z => z.t.add.forEach(pi => addVal[pi] = (addVal[pi] || 0) + (z.v.gain || 0) / z.t.add.length));
  const posCnt = {}; mine.forEach(z => z.t.add.forEach(pi => posCnt[ppos(pi)] = (posCnt[ppos(pi)] || 0) + 1));
  const seasonsT = S.flatMap(s => s.teams.filter(t => m === 'all' || t.owner === m).map(t => ({s, t, T: XS(s.year).team[t.id]}))).filter(z => z.T);
  return head + `${stats([card('Waiver/FA moves', mine.length), card('Trades', trades.length), card('Most moves', m === 'all' ? esc(mname(mids.slice().sort((a, b) => C[b].txCount - C[a].txCount)[0])) : C[m].txCount), card('Trade offers sent', m === 'all' ? mids.reduce((a, k) => a + C[k].offers, 0) : C[m].offers, m === 'all' ? '' : C[m].declined + ' declined by them')])}
  ${m === 'all' ? sec('Manager rankings', table([{t: 'Manager', l: 1}, {t: 'Moves'}, {t: 'Trades'}, {t: 'Offers'}, {t: 'Declined'}, {t: 'Failed claims'}, {t: 'Waiver value'}, {t: 'Trade value'}, {t: 'Total value'}],
    mids.map(k => [mchip(k), C[k].txCount, C[k].trades, C[k].offers, C[k].declined, C[k].failedClaims, vv(C[k].waiverValue), vv(C[k].tradeValue), vv(C[k].txValue)]).sort((a, b) => b[8].v - a[8].v)), 'Value = starter points gained from added players minus points dropped players scored for rivals; trades compare what each side got.') : ''}
  ${sec('Seasons', table([{t: 'Team', l: 1}, {t: 'Season'}, {t: 'Moves'}, {t: 'Waiver value'}, {t: 'Trade value'}, {t: 'Total'}, {t: 'Rank'}], seasonsT.map(z => [tchip(z.s, z.t.id), z.s.year, z.T.txCount, vv(z.T.waiverValue), vv(z.T.tradeValue), vv(z.T.txValue), z.T.mgrRank]).sort((a, b) => b[5].v - a[5].v)))}
  <div class="two">${sec('Best waiver moves', table(cols, sorted.slice(0, 10).map(row), {sort: false}))}${sec('Worst waiver moves', table(cols, sorted.slice(-10).reverse().map(row), {sort: false}))}</div>
  ${sec('Trades', trades.length ? trades.sort((a, b) => b.s.year - a.s.year || b.t.wk - a.t.wk).map(z => tradeCard(z.s, z.t, z.v)).join('') : empty('No trades.'))}
  <div class="two">${sec('Most added players', table([{t: 'Player', l: 1}, {t: 'Times'}, {t: 'Pts gained'}], Object.entries(addCnt).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([pi, n]) => [pchip(+pi), n, f1(addVal[pi])])))}
  ${sec('Most valuable pickups', table([{t: 'Player', l: 1}, {t: 'Pts gained'}], Object.entries(addVal).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([pi, v]) => [pchip(+pi), f1(v)])))}</div>
  ${sec('Adds by position', barChart(['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].filter(p => posCnt[p]), [{label: 'Adds', color: C_BLUE, vals: ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].filter(p => posCnt[p]).map(p => posCnt[p])}]))}
  ${sec('Transaction log', S.slice().reverse().map(s => `<a class="btn" href="#/season/${s.year}/moves/log">${s.year} log →</a>`).join(' '))}`;
};

// ================================================================ PLAYERS
TITLES.players = 'Players';
PAGES.players = (list = 'total', pos = 'ALL') => {
  const A = X.playersAll;
  const rows = Object.entries(A).map(([pi, v]) => ({pi: +pi, ...v}));
  const POS = ['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
  const LISTS = [['total', 'Most points', r => r.total], ['avg', 'Best average (started)', r => r.st >= 6 ? r.avg : null], ['best', 'Best single week', r => r.best ? r.best[0] : null], ['st', 'Most starts', r => r.st], ['drafted', 'Most drafted', r => r.drafted], ['added', 'Most added', r => r.added], ['dropped', 'Most dropped', r => r.dropped], ['keepers', 'Most kept', r => r.keepers], ['rings', 'Championship rings', r => r.rings]];
  const L = LISTS.find(l => l[0] === list) || LISTS[0];
  const filt = rows.filter(r => (pos === 'ALL' || ppos(r.pi) === pos) && L[2](r) != null && L[2](r) > 0).sort((a, b) => L[2](b) - L[2](a)).slice(0, 100);
  const top = f => rows.filter(r => f(r) != null).sort((a, b) => f(b) - f(a))[0];
  const ts = top(r => r.total), av = top(r => r.st >= 6 ? r.avg : null), bw = top(r => r.best && r.best[0]), md = top(r => r.drafted), ma = top(r => r.added);
  const names = rows.map(r => r.pi).sort((a, b) => pn(a).localeCompare(pn(b)));
  return `<div class="ph"><h1>Players</h1></div>
  <div class="search"><input id="psearch" list="plist" placeholder="Find a player…" autocomplete="off" onchange="const i=[...document.querySelectorAll('#plist option')].find(o=>o.value===this.value); if(i) go('#/player/'+i.dataset.pi)"><datalist id="plist">${names.map(pi => `<option data-pi="${pi}" value="${esc(pn(pi))}">`).join('')}</datalist></div>
  ${stats([card('Top scorer', f1(ts.total), plink(ts.pi)), av ? card('Best average', f1(av.avg), plink(av.pi)) : '', card('Best week', f1(bw.best[0]), plink(bw.pi) + ` · ${bw.best[1]} wk ${bw.best[2]}`), card('Most drafted', md.drafted + '×', plink(md.pi)), card('Most added', ma.added + '×', plink(ma.pi))])}
  ${sec('Leaders', select('List', LISTS.map(l => [`#/players/${l[0]}/${pos}`, l[1]]), `#/players/${list}/${pos}`) + tabs(POS.map(p => [p, p === 'ALL' ? 'All' : p, `#/players/${list}/${p}`]), pos) +
    table([{t: '#'}, {t: 'Player', l: 1}, {t: L[1]}, {t: 'Total pts'}, {t: 'Avg'}, {t: 'Best'}, {t: 'Starts'}, {t: 'Drafted'}, {t: 'Added'}, {t: 'Rings'}],
      filt.map((r, i) => [i + 1, pchip(r.pi), {h: list === 'avg' || list === 'best' || list === 'total' ? f1(L[2](r)) : L[2](r), v: L[2](r)}, f1(r.total), f1(r.avg), r.best ? f1(r.best[0]) : '–', r.st, r.drafted, r.added, r.rings || '–'])),
    'Points while on a league roster. Average and best week count started weeks; rings = started for a champion in the title game.')}
  ${sec('All-Pro teams', S.slice().reverse().map(s => { const ap = XS(s.year).allPro; return ap.first.length ? `<h3>${s.year}</h3><div class="two">${['first', 'second'].map(w => `<div>${table([{t: w === 'first' ? '1st team' : '2nd team', l: 1}, {t: 'Player', l: 1}, {t: 'Pts'}], ap[w].map(([sl, pi, pts]) => [sl, pchip(pi), f1(pts)]), {sort: false})}</div>`).join('')}</div>` : ''; }).join(''))}`;
};

TITLES.player = 'Player';
PAGES.player = pi => {
  pi = +pi; if (!PL[pi]) return empty('Player not found.');
  const A = X.playersAll[pi] || {}, W = playerWeeks()[pi] || [];
  const rk = Object.entries(X.playersAll).sort((a, b) => b[1].total - a[1].total).findIndex(([k]) => +k === pi) + 1;
  const picks = allPicks().filter(q => q.p.pi === pi);
  const txs = S.flatMap(s => s.tx.map((t, i) => ({s, t, v: XS(s.year).tx[i]})).filter(z => z.t.add.includes(pi) || z.t.drop.includes(pi)));
  const trades = S.flatMap(s => s.trades.map((t, i) => ({s, t, v: XS(s.year).trades[i]})).filter(z => Object.values(z.t.sides).some(g => g.includes(pi))));
  const seasons = S.filter(s => XS(s.year).players[pi]).map(s => { const d = XS(s.year).players[pi]; const v = Object.values(d);
    const ap = ['first', 'second'].find(w => XS(s.year).allPro[w].some(r => r[1] === pi));
    return [s.year, Object.keys(d).map(t => tchip(s, +t)).join(''), f1(v.reduce((a, b) => a + b.total, 0)), (() => { const st = v.reduce((a, b) => a + b.st, 0); return st ? f1(v.reduce((a, b) => a + b.pts, 0) / st) : '–'; })(), f1(Math.max(...v.map(b => b.best ? b.best[0] : 0))), v.reduce((a, b) => a + b.st, 0), f1(v.reduce((a, b) => a + b.bench, 0)), f1(s.seasonPts[pi]), (XS(s.year).playerRank[pi] || []).map((r, i) => i ? ppos(pi) + r : '#' + r).join(' · '), ap ? (ap === 'first' ? '1st team' : '2nd team') : '–']; });
  const fr = {}; W.forEach(w => { const m = mgrOf(w.s, w.tid); fr[m] = fr[m] || {st: 0, pts: 0, wk: 0, best: 0}; fr[m].wk++; if (!isBench(w.slot)) { fr[m].st++; fr[m].pts += w.pts || 0; fr[m].best = Math.max(fr[m].best, w.pts || 0); } });
  return `<div class="ph player">${headshot(pi, 84)}<div><h1>${esc(pn(pi))}</h1><div class="sub">${esc(ppos(pi))}${pnfl(pi) ? ' · ' + esc(pnfl(pi)) : ''}${rk ? ` · #${rk} all-time in league points` : ''}</div></div></div>
  ${stats([card('Points on rosters', f1(A.total)), card('Avg started', f1(A.avg)), card('Best week', A.best ? f1(A.best[0]) : '–', A.best ? `${A.best[1]} wk ${A.best[2]}` : ''), card('Starts', A.st || 0), card('Bench points', f1(A.bench)), card('Seasons', (A.seasons || []).length), card('Times drafted', A.drafted || 0), card('Rings', A.rings || 0, 'title-game starts')])}
  ${W.length ? sec('Fantasy points timeline', barChart(W.map(w => 'W' + w.wk), [{label: 'Points', color: (v, i) => isBench(W[i].slot) ? C_DIM : C_ACC, vals: W.map(w => w.pts)}], {legend: [[C_ACC, 'Started'], [C_DIM, 'On the bench']], xgroup: W.map(w => String(w.s.year)), xtitle: i => `${W[i].s.year} · week ${W[i].wk}`, rowLabel: (s_, i) => team(W[i].s, W[i].tid).name}), 'Every week this player was on a league roster.') : ''}
  ${seasons.length ? sec('Season by season', table([{t: 'Season'}, {t: 'Team(s)', l: 1}, {t: 'Pts'}, {t: 'Avg started'}, {t: 'Best'}, {t: 'Starts'}, {t: 'Bench'}, {t: 'Full season'}, {t: 'Rank'}, {t: 'All-Pro'}], seasons)) : ''}
  ${W.length ? sec('Week by week', table([{t: 'Week'}, {t: 'Pts'}, {t: 'Slot'}, {t: 'Proj'}, {t: 'Team'}, {t: 'Stats'}],
    W.slice().reverse().map(w => [{h: `${w.s.year} · ${w.wk}`, v: w.s.year * 100 + w.wk}, {h: `<b class="${w.proj != null && w.pts != null ? (w.pts >= w.proj ? 'up' : 'down') : ''}">${f2(w.pts)}</b>`, v: w.pts}, {h: `<span class="slot">${SLOTN[w.slot] || '?'}</span>`}, `<span class="sub">${f1(w.proj)}</span>`, `<a href="#/team/${w.s.year}/${w.tid}">${esc(team(w.s, w.tid).name)}</a>`, `<span class="line">${esc(w.line || '')}</span>`])), 'Green beat ESPN\'s projection, red fell short. BN = bench.') : ''}
  ${picks.length ? sec('Draft history', table([{t: 'Season'}, {t: 'Team', l: 1}, {t: 'Pick'}, {t: 'Preseason rank'}, {t: 'Value'}], picks.map(q => [q.s.year, tchip(q.s, q.p.team), pickLabel(q.s, q.p) + (q.p.keeper ? ' (keeper)' : ''), q.v.rk || '–', vv(q.v.v)]))) : ''}
  ${Object.keys(fr).length ? sec('By manager', table([{t: 'Manager', l: 1}, {t: 'Weeks'}, {t: 'Starts'}, {t: 'Pts started'}, {t: 'Best'}], Object.entries(fr).map(([m, v]) => [mchip(m), v.wk, v.st, f1(v.pts), f1(v.best)]).sort((a, b) => parseFloat(b[3]) - parseFloat(a[3])))) : ''}
  ${txs.length ? sec('Transactions', table([{t: 'When'}, {t: 'Team', l: 1}, {t: 'Move', l: 1}], txs.map(z => [`${z.s.year} wk ${z.t.wk}`, tchip(z.s, z.t.team), z.t.add.includes(pi) ? `<span class="pos">Added (${z.t.k === 'W' ? 'waivers' : 'free agent'})</span>` : '<span class="negc">Dropped</span>']), {sort: false})) : ''}
  ${trades.length ? sec('Trades', trades.map(z => tradeCard(z.s, z.t, z.v)).join('')) : ''}`;
};
