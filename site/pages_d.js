// ================================================================ VERSUS
TITLES.versus = 'Versus';
PAGES.versus = (m = 'all', o = 'all', y = 'all') => {
  y = yearOf(y); if (!X.managers[m]) m = 'all';
  const link = (mm, oo, yy) => `#/versus/${mm}/${oo}/${yy}`;
  const H2 = (a, b) => h2hFor(a, b, y);
  const head = `<div class="ph"><h1>Versus</h1></div><div class="row">${select('Manager', [[link('all', 'all', y), 'Whole league']].concat(mids.map(k => [link(k, 'all', y), mname(k)])), link(m, 'all', y))}${seasonSel(yy => link(m, o, yy), y)}</div>`;
  const scope = y === 'all' ? 'all games' : `${y} games`;
  if (m === 'all') {
    const pairs = [];
    mids.forEach(a => mids.forEach(b => { const r = a < b && H2(a, b); if (r) pairs.push({a, b, r}); }));
    if (!pairs.length) return head + empty('No games.');
    const n = p => p.r.w + p.r.l + p.r.t, min = y === 'all' ? 3 : 2;
    const close = pairs.filter(p => n(p) >= min).sort((x, z) => Math.abs(x.r.w - x.r.l) - Math.abs(z.r.w - z.r.l) || n(z) - n(x))[0];
    const most = pairs.slice().sort((x, z) => n(z) - n(x))[0];
    const lop = pairs.filter(p => n(p) >= min).sort((x, z) => Math.abs(z.r.w - z.r.l) / n(z) - Math.abs(x.r.w - x.r.l) / n(x))[0];
    const streak = mids.flatMap(a => mids.map(b => ({a, b, r: a !== b && H2(a, b)})).filter(q => q.r && q.r.streak[0] === 'W').map(q => ({a: q.a, b: q.b, s: q.r.streak}))).sort((x, z) => (+z.s.slice(1) || 0) - (+x.s.slice(1) || 0))[0];
    const GA = G.filter(g => inYear(y, g.y));
    const perWk = g => g.comb / weeksOf(g.s, g.p).length;   // two-week playoff rounds would always win otherwise
    const hiG = GA.slice().sort((x, z) => perWk(z) - perWk(x))[0], blG = GA.filter(g => g.reg).sort((x, z) => z.margin - x.margin)[0], clG = GA.slice().sort((x, z) => x.margin - z.margin)[0];
    const pr = p => `${esc(mname(p.a))} vs ${esc(mname(p.b))}`, gl = (k, g, v) => g ? `<a class="stat" href="${gameLink(g)}"><div class="k">${k}</div><div class="v">${f2(v)}</div><div class="d">${esc(mname(g.hm))} vs ${esc(mname(g.am))} · ${g.y} ${g.reg ? 'wk ' + g.p : periodLabel(g.s, g.p, g.tier, g)}</div></a>` : '';
    const cards = [close && card('Closest rivalry', rec(close.r.w, close.r.l, close.r.t), pr(close)), most && card('Most meetings', n(most), pr(most)),
      lop && card('Most lopsided', rec(lop.r.w, lop.r.l, lop.r.t), pr(lop)), streak && card('Longest active streak', streak.s, `${esc(mname(streak.a))} over ${esc(mname(streak.b))}`),
      gl('Highest-scoring game', hiG, hiG && perWk(hiG)), gl('Biggest blowout', blG, blG && blG.margin), gl('Closest game', clG, clG && clG.margin)];
    const ms = mids.filter(a => mids.some(b => a !== b && H2(a, b)));
    const grid = `<div class="tw"><table class="grid"><thead><tr><th class="l">vs →</th>${ms.map(b => `<th>${esc(mname(b))}</th>`).join('')}</tr></thead><tbody>${ms.map(a => `<tr><td class="l">${mlink(a)}</td>${ms.map(b => { if (a === b) return '<td class="self">—</td>'; const r = H2(a, b); if (!r) return '<td class="sub">·</td>';
      const d = (r.w - r.l) / Math.max(1, r.w + r.l + r.t); return `<td style="background:${d > 0 ? `rgba(57,255,90,${0.12 + 0.4 * d})` : d < 0 ? `rgba(255,116,102,${0.12 - 0.4 * d})` : 'transparent'}"><a href="${link(a, b, y)}" data-to="rivalry">${rec(r.w, r.l, r.t)}</a></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    return head + stats(cards.filter(Boolean)) + sec('Head-to-head grid', grid, `Each row is that manager's record against each column (${scope}, playoffs included). Tap a cell for the rivalry.`);
  }
  const C = X.managers[m];
  const mine = Object.fromEntries(mids.filter(k => k !== m).map(k => [k, H2(m, k)]).filter(([, r]) => r));
  if (!Object.keys(mine).length) return head + empty(`${esc(mname(m))} did not play in ${y}.`);
  const tot = Object.values(mine).reduce((a, r) => [a[0] + r.w, a[1] + r.l, a[2] + r.t], [0, 0, 0]);
  const rv = y === 'all' ? C.rival || {} : {};
  const list = Object.entries(mine).sort((a, b) => (b[1].w + b[1].l + b[1].t) - (a[1].w + a[1].l + a[1].t));
  if (!mine[o]) o = list[0][0];
  const r = mine[o];
  const gs = r.g.slice().reverse();
  const ws = r.g.filter(x => x[4] === 'W'), ls = r.g.filter(x => x[4] === 'L');
  const gm = x => G.find(z => z.y === x[0] && z.p === x[1] && ((z.hm === m && z.am === o) || (z.hm === o && z.am === m)));
  const note = (label, x) => { if (!x) return ''; const g = gm(x), tag = g ? 'a' : 'div';
    return `<${tag} class="li${g ? ' gl' : ''}"${g ? ` href="${gameLink(g)}"` : ''}><span class="k">${label}</span><span>${x[0]} ${gameWhen(SY(x[0]), x[1], x[5])}: <b>${f2(x[2])}–${f2(x[3])}</b></span></${tag}>`; };
  const CO = X.managers[o];
  const detail = `<div class="box" id="rivalry"><h3>${esc(mname(m))} vs ${esc(mname(o))}${y === 'all' ? '' : ' · ' + y}</h3>
    ${stats([card('Record', rec(r.w, r.l, r.t), pc(100 * (r.w + r.t / 2) / (r.w + r.l + r.t))), card('Average margin', sgn((r.pf - r.pa) / (r.w + r.l + r.t), 2)), card('Points', f2(r.pf) + '–' + f2(r.pa)), card('Streak', r.streak || '–')])}
    ${table([{t: 'All-time', l: 1}, {t: esc(mname(m))}, {t: esc(mname(o))}], [['Titles', C.titles, CO.titles], ['Medals', C.medals, CO.medals], ['Career record', rec(C.w, C.l, C.t), rec(CO.w, CO.l, CO.t)], ['All-play %', p3(C.apPct), p3(CO.apPct)], ['Rating', C.rating, CO.rating]], {sort: false})}
    <div class="list">${note('Biggest win', ws.slice().sort((a, b) => (b[2] - b[3]) - (a[2] - a[3]))[0])}${note('Closest win', ws.slice().sort((a, b) => (a[2] - a[3]) - (b[2] - b[3]))[0])}${note('Biggest loss', ls.slice().sort((a, b) => (a[2] - a[3]) - (b[2] - b[3]))[0])}${note('Closest loss', ls.slice().sort((a, b) => (b[2] - b[3]) - (a[2] - a[3]))[0])}${note('Highest scoring', r.g.slice().sort((a, b) => (b[2] + b[3]) - (a[2] + a[3]))[0])}</div>
    <p class="note">Tap any game for the box score: every player's points, bench included.</p>
    <div class="row"><a class="btn" href="#/rivalry/${m}/${o}">${esc(rivName(m, o))}: rivalry page →</a></div>
    ${table([{t: 'Result'}, {t: 'When', l: 1}, {t: 'Score', def: false}, {t: 'Margin'}], gs.map(x => { const g = gm(x);
      return [`<span class="${x[4] === 'W' ? 'pos' : x[4] === 'L' ? 'negc' : ''}">${x[4]}</span>`, g ? `<a href="${gameLink(g)}">${x[0]} · ${g.reg ? 'wk ' + x[1] : periodLabel(g.s, g.p, g.tier, g)}</a>` : `${x[0]} wk ${x[1]}`, g ? `<a href="${gameLink(g)}">${f2(x[2])}–${f2(x[3])}</a>` : f2(x[2]) + '–' + f2(x[3]), sgn(x[2] - x[3], 2)]; }), {sort: false})}</div>`;
  const rc = (label, k, icn) => rv[k] && mine[rv[k]] ? `<a class="award" href="${link(m, rv[k], y)}">${ic(icn)}<div><div class="k">${label}</div><b>${esc(mname(rv[k]))}</b><div class="sub">${rec(mine[rv[k]].w, mine[rv[k]].l, mine[rv[k]].t)}</div></div></a>` : '';
  return head + `<p class="lede">${mlink(m)} ${y === 'all' ? 'all-time' : 'in ' + y}: <b>${rec(...tot)}</b> in ${plural(tot[0] + tot[1] + tot[2], 'game')}, playoffs included.</p>
  ${y === 'all' ? `<div class="awards">${rc('Arch rival', 'arch', 'versus')}${rc('Nemesis', 'nemesis', 'alert')}${rc('Prey', 'prey', 'target')}</div>` : ''}
  ${sec('Opponents', table([{t: 'Opponent', l: 1}, {t: 'Record'}, {t: 'Win %'}, {t: 'Points for'}, {t: 'Points against'}, {t: 'Streak'}],
    list.map(([k, q]) => [`<a href="${link(m, k, y)}" data-to="rivalry"${k === o ? ' class="cur"' : ''}>${esc(mname(k))}</a>`, rec(q.w, q.l, q.t), p3((q.w + q.t / 2) / (q.w + q.l + q.t)), f2(q.pf), f2(q.pa), q.streak])), 'Tap an opponent for the rivalry below.')}
  ${detail}`;
};

// ================================================================ RECORD BOOK
TITLES.records = 'Record book';
TITLES.record = 'Record';
PAGES.records = (cat = 'overview', scope = 'alltime') => {
  const head = `<div class="ph"><h1>Record book</h1></div>` + tabs([['overview', 'Overview', '#/records']].concat(CATS.map(([k, l]) => [k, l, '#/records/' + k])), cat, 'pin');
  if (cat === 'reigns') return head + reignsPage(scope);
  if (cat === 'milestones') {
    const ms = X.milestones;
    return head + sec('Milestone watch', table([{t: 'Manager', l: 1}, {t: 'Milestone', l: 1}, {t: 'Has'}, {t: 'To go'}], ms.watch.map(w => [mchip(w.m), `${f0(w.next)} ${ms.labels[w.kind]}`, f0(w.have), f0(w.left)])))
      + sec('Milestones reached', table([{t: 'When'}, {t: 'Manager', l: 1}, {t: 'Milestone', l: 1}], ms.hit.slice().reverse().map(h => [gameA(earnedGame(h), `${h.y} wk ${h.wk}`), mchip(h.m), `${f0(h.n)} ${ms.labels[h.kind]}`]), {sort: false}));
  }
  if (cat === 'overview') {
    const holders = {};
    X.records.forEach(r => { r.top.forEach((e, i) => { const k = e.m; holders[k] = holders[k] || {held: 0, top: 0, bad: 0}; if (i === 0) holders[k][dubious(r) ? 'bad' : 'held']++; if (!dubious(r)) holders[k].top++; });
      (r.bottom || []).slice(0, 1).forEach(e => { holders[e.m] = holders[e.m] || {held: 0, top: 0, bad: 0}; holders[e.m].bad++; }); });
    const recent = X.feed.filter(f => f.type === 'record').slice(0, 15);
    return head + sec('Record holders', table([{t: 'Manager', l: 1}, {t: 'Records held'}, {t: 'Top-25 entries'}, {t: 'Unwanted records'}], mids.filter(k => holders[k]).map(k => [mchip(k), holders[k].held, holders[k].top, holders[k].bad]).sort((a, b) => b[1] - a[1])), 'Unwanted records = the top spot of a record nobody wants (most losses, longest drought…) or the bottom spot of a “worst” list.')
      + sec('Recently broken', recent.length ? feedList(recent) : empty('None yet.'))
      + sec('Milestone watch', `<div class="list">${X.milestones.watch.slice(0, 10).map(w => `<div class="li">${mchip(w.m)}<span>${f0(w.left)} ${X.milestones.labels[w.kind]} away from ${f0(w.next)}</span></div>`).join('')}</div>`);
  }
  const recs = X.records.filter(r => r.cat === cat);
  const groups = [...new Set(recs.map(r => r.group))];
  return head + groups.map(gname => sec(gname, `<div class="recs">${recs.filter(r => r.group === gname).map(r => { const e = r.top[0]; if (!e) return '';
    return `<a class="recc" href="#/record/${r.id}"><div class="k">${esc(r.name)}</div><div class="v">${fmtRec(r, e.v)} <span class="sub">${esc(unitOf(r, e.v))}</span></div><div class="d">${esc(e.pi != null ? pn(e.pi) + ' · ' : '')}${esc(mname(e.m))}${e.y ? ' · ' + e.y : ''}${esc(wkTxt(e))}</div></a>`; }).join('')}</div>`)).join('');
};
// How long each holder kept a record. Entries with a week are measured in league weeks (playoff
// weeks included, offseason not), season-long records in seasons. The last reign runs to now.
function reignInfo(r) {
  const reign = r.reign || [], byWeek = reign.some(x => x.wk);
  const len = y => Math.max(1, ...Object.keys((SY(y) || {lineups: {}}).lineups).map(Number), ...G.filter(g => g.y === y).map(g => g.p));
  const at = x => byWeek ? S.filter(z => z.year < x.y).reduce((a, z) => a + len(z.year), 0) + (x.wk || 1) : S.findIndex(z => z.year === x.y);
  const nowAt = byWeek ? S.slice(0, -1).reduce((a, z) => a + len(z.year), 0) + len(latest.year) : S.length - 1;
  const spans = reign.map((x, i) => Math.max(1, (i + 1 < reign.length ? at(reign[i + 1]) : nowAt + 1) - at(x)));
  const onTop = {}; reign.forEach((x, i) => { onTop[x.m] = (onTop[x.m] || 0) + spans[i]; });
  return {reign, spans, byWeek, unit: n => plural(n, byWeek ? 'week' : 'season'), longest: spans.length ? spans.indexOf(Math.max(...spans)) : -1, onTop, topM: Object.entries(onTop).sort((a, b) => b[1] - a[1])[0]};
}
// records with a reign history, by kind: all-time totals, single-season marks, single-game marks
const REIGN_SCOPES = [['alltime', 'All-time records', r => r.lead], ['season', 'Single-season records', r => !r.lead && r.cat === 'season'], ['game', 'Single-game records', r => !r.lead && r.cat !== 'season']];
function reignsPage(scope) {
  const SC = REIGN_SCOPES.find(x => x[0] === scope) || REIGN_SCOPES[0];
  const list = X.records.filter(r => (r.reign || []).length && SC[2](r)).map(r => ({r, I: reignInfo(r)}));
  const head = tabs(REIGN_SCOPES.map(([k, t]) => [k, t, '#/records/reigns/' + k]), SC[0]);
  if (!list.length) return head + empty('No reigns tracked here yet.');
  const unit = list[0].I.unit;
  const now = list.map(({r, I}) => { const c = I.reign[I.reign.length - 1], n = I.spans[I.spans.length - 1]; return [`<a href="#/record/${r.id}">${esc(r.name)}</a>`, mlink(c.m), {h: `${fmtRec(r, c.v)} <span class="sub">${esc(unitOf(r, c.v))}</span>`, v: c.v}, {h: unit(n), v: n}, {h: `${c.y}${esc(wkTxt(c))}`, v: c.y * 100 + (c.wk || 0)}]; });
  const per = {}; list.forEach(({I}) => { I.reign.forEach((x, i) => { const p = per[x.m] = per[x.m] || {time: 0, n: 0, held: 0, best: 0}; p.time += I.spans[i]; p.n++; p.best = Math.max(p.best, I.spans[i]); if (i === I.reign.length - 1) p.held++; }); });
  const all = list.flatMap(({r, I}) => I.reign.map((x, i) => ({r, x, n: I.spans[i], cur: i === I.reign.length - 1}))).sort((a, b) => b.n - a.n);
  const changes = list.reduce((a, {I}) => a + I.reign.length - 1, 0), king = Object.entries(per).sort((a, b) => b[1].time - a[1].time)[0];
  return head + `${stats([card('Records tracked', list.length), card('Times a record changed hands', f0(changes)), card('Most time on top', unit(king[1].time), mlink(king[0]) + ' · all records added up'), card('Longest single reign', unit(all[0].n), `${mlink(all[0].x.m)} · ${esc(all[0].r.name)}`)])}
  ${sec('Who holds what', table([{t: 'Record', l: 1}, {t: 'Holder', l: 1}, {t: 'Mark'}, {t: 'Held for'}, {t: 'Since'}], now, {stack: false}), SC[0] === 'alltime' ? 'All-time totals from regular-season games. The holder is whoever leads the running total; rate records need 14 games.' : 'The current record and how long it has stood.')}
  ${sec('Time on top by manager', table([{t: 'Manager', l: 1}, {t: 'Held now'}, {t: 'Total time on top'}, {t: 'Reigns'}, {t: 'Longest reign'}], Object.entries(per).sort((a, b) => b[1].time - a[1].time).map(([m, p]) => [mchip(m), p.held, {h: unit(p.time), v: p.time}, p.n, {h: unit(p.best), v: p.best}])), 'Every record in this group added together, so holding three records for ten weeks counts as thirty.')}
  ${sec('Longest reigns', table([{t: '#'}, {t: 'Record', l: 1}, {t: 'Holder', l: 1}, {t: 'Length'}, {t: 'From'}], all.slice(0, 15).map((z, i) => [i + 1, `<a href="#/record/${z.r.id}">${esc(z.r.name)}</a>`, mchip(z.x.m), {h: unit(z.n) + (z.cur ? ' <span class="pill good">current</span>' : ''), v: z.n}, `${z.x.y}${esc(wkTxt(z.x))}`]), {sort: false, stack: false}))}`;
}
PAGES.record = (id, which = 'top', y = 'all') => {
  const r = RECS[id]; if (!r) return notFound('Record');
  if (which !== 'bottom' || !r.bottom) which = 'top';
  const full = which === 'bottom' ? r.bottom : r.top;
  const yrs = [...new Set(full.map(x => x.y).filter(Boolean))].sort((a, b) => b - a);
  y = yrs.includes(+y) ? String(y) : 'all';
  const list = full.filter(x => inYear(y, x.y));
  const e = full[0];
  const reign = r.reign || [];
  const cur = reign[reign.length - 1];
  const holders = [...new Set(reign.map(x => x.m))];
  const byM = {}; list.forEach(x => { if (!byM[x.m]) byM[x.m] = x; });
  const {spans, unit, longest, topM} = reignInfo(r);
  return `<div class="tagline"><a href="#/records/${r.cat}">← ${esc((CATS.find(c => c[0] === r.cat) || [0, 'Records'])[1])}</a> · ${esc(r.group)}</div>
  <div class="ph"><h1>${esc(which === 'bottom' ? r.lowName : r.name)}</h1></div>
  <p class="lede">${esc(r.desc)}</p>
  ${r.bottom ? tabs([['top', r.name, `#/record/${id}/top/${y}`], ['bottom', r.lowName, `#/record/${id}/bottom/${y}`]], which) : ''}
  ${e ? `<div class="bigrec"><div class="v">${fmtRec(r, e.v)} <span class="sub">${esc(unitOf(r, e.v))}</span></div>${entryWho(e)}<div class="sub">${gameA(entryGame(e), entryWhen(e))}</div></div>` : ''}
  ${e && (which === 'top' || entryGame(e)) ? `<div class="row">${which === 'top' ? `<button type="button" class="btn" onclick="shareRecord('${id}')">Share this record</button>` : ''}${entryGame(e) ? `<a class="btn" href="${gameLink(entryGame(e))}">Box score →</a>` : ''}</div>` : ''}
  ${which === 'top' && reign.length ? stats([card(r.lead ? 'Current leader for' : 'Current reign', unit(spans[spans.length - 1]), `${esc(mname(cur.m))} · since ${cur.y}${cur.wk ? ' ' + wkTxt(cur) : ''}`), card('Changed hands', reign.length > 1 ? plural(reign.length - 1, 'time') : 'Never', `${plural(holders.length, 'holder')} · ${Math.round(100 * holders.length / mids.length)}% of managers`), card('Longest reign', unit(spans[longest]), esc(mname(reign[longest].m))), topM ? card('Most time on top', unit(topM[1]), esc(mname(topM[0]))) : '']) : ''}
  ${sec(`${y === 'all' ? 'Top ' + Math.max(list.length, 1) : 'Best of ' + y}${yrs.length > 1 ? ' ' + select('Season', [[`#/record/${id}/${which}/all`, 'All time']].concat(yrs.map(z => [`#/record/${id}/${which}/${z}`, String(z)])), `#/record/${id}/${which}/${y}`) : ''}`, table([{t: '#'}, {t: 'Who', l: 1}, {t: 'Value'}, {t: 'When', l: 1}], list.map((x, i) => [i + 1, entryWho(x), {h: `<b>${fmtRec(r, x.v)}</b>`, v: x.v}, gameA(entryGame(x), entryWhen(x))]), {sort: false}), list.some(entryGame) ? 'Tap a date for that game\'s box score.' : '')}
  ${sec('Best by manager', table([{t: 'Manager', l: 1}, {t: 'Best'}, {t: 'When', l: 1}], Object.values(byM).map(x => [mchip(x.m), fmtRec(r, x.v), gameA(entryGame(x), entryWhen(x))]), {sort: false}))}
  ${which === 'top' && reign.length > 1 ? sec('Record history', `<div class="timeline">${reign.map((x, i) => `<div class="tl"><b>${fmtRec(r, x.v)}</b> ${entryWho(x)}<span class="sub">${gameA(entryGame(x), x.y + esc(wkTxt(x)))} · held ${unit(spans[i])}${i === reign.length - 1 ? ' so far' : ''}</span></div>`).reverse().join('')}</div>`, r.lead ? 'Every time the all-time lead changed hands, newest first. The number is where each leader stood when they were passed (or stands now).' : 'Every time this record was set or broken, newest first.') : ''}`;
};

// ================================================================ ACHIEVEMENTS
TITLES.badges = 'Achievements';
PAGES.badges = (m = 'all', kind = 'good', y = 'all') => {
  y = yearOf(y); if (!X.managers[m]) m = 'all'; if (kind !== 'bad') kind = 'good';
  const link = (mm, kk, yy) => `#/badges/${mm}/${kk}/${yy}`;
  const head = `<div class="ph"><h1>Achievements</h1></div><div class="row">${select('Manager', [[link('all', kind, y), 'Whole league']].concat(mids.map(k => [link(k, kind, y), mname(k)])), link(m, kind, y))}${seasonSel(yy => link(m, kind, yy), y)}</div>`;
  const B = X.badges.map(b => ({...b, earned: b.earned.filter(e => inYear(y, e.y))}));
  const cats = [...new Set(B.map(b => b.cat))];
  const span = y === 'all' ? '' : ` in ${y}`;
  if (m === 'all') {
    const tot = mids.filter(k => S.some(z => inYear(y, z.year) && z.teams.some(t => t.owner === k))).map(k => { const g = B.filter(b => b.kind === 'good'), bd = B.filter(b => b.kind === 'bad');
      const cnt = list => list.reduce((a, b) => a + b.earned.filter(e => e.m === k).length, 0), uniq = list => list.filter(b => b.earned.some(e => e.m === k)).length;
      return [mchip(k), uniq(g), cnt(g), uniq(bd), cnt(bd), cnt(g) + cnt(bd)]; }).sort((a, b) => b[2] - a[2]);
    const recent = X.feed.filter(f => f.type === 'badge' && inYear(y, f.y)).slice(0, 15);
    const bySeason = table([{t: 'Manager', l: 1}].concat(S.map(z => ({t: String(z.year)}))).concat([{t: 'Total'}]), mids.map(k => { const per = S.map(z => X.badges.reduce((a, b) => a + (b.kind === 'good' ? b.earned.filter(e => e.m === k && e.y === z.year).length : 0), 0)); return [mchip(k)].concat(per.map((v, i) => S[i].teams.some(t => t.owner === k) ? v : '–')).concat([per.reduce((a, v) => a + v, 0)]); }).sort((a, b) => b[b.length - 1] - a[a.length - 1]));
    return head + sec(`Badge totals${span}`, table([{t: 'Manager', l: 1}, {t: 'Achievements (unique)'}, {t: 'Achievements'}, {t: 'Blunders (unique)'}, {t: 'Blunders'}, {t: 'Total'}], tot))
      + sec('Recent badges', recent.length ? feedList(recent) : empty('None yet.'))
      + (y === 'all' ? sec('Achievements by season', bySeason) : '')
      + sec(`All badges${span}`, tabs([['good', 'Achievements', link('all', 'good', y)], ['bad', 'Blunders', link('all', 'bad', y)]], kind) + cats.map(c => { const bs = B.filter(b => b.cat === c && b.kind === kind && (y === 'all' || b.earned.length)); if (!bs.length) return '';
        return `<h3>${esc(c)}</h3><div class="badges">${bs.map(b => `<div class="badge ${b.kind}"><div class="bn">${bicon(b.kind)} ${esc(b.name)} ${b.earned.length ? pill('×' + b.earned.length) : ''}</div><div class="sub">${esc(b.desc)}</div><div class="be">${b.earned.length ? chips(b.earned.slice(-6).reverse().map(e => `${esc(mname(e.m))} <span class="sub">${gameA(earnedGame(e), e.y + (e.wk ? ' wk ' + e.wk : ''))}</span>`)) : '<span class="sub">Not earned yet</span>'}</div></div>`).join('')}</div>`; }).join('') || empty('None' + span + '.'));
  }
  const C = X.managers[m];
  const mine = B.map(b => [b, b.earned.filter(e => e.m === m)]).filter(([, e]) => e.length);
  const medals = S.filter(s => inYear(y, s.year)).map(s => { const A = XS(s.year).awards; const t = s.teams.find(t => t.owner === m); if (!t) return ''; const pl = A.champ === t.id ? 1 : A.second === t.id ? 2 : A.third === t.id ? 3 : 0; return pl ? `<div class="medal">${medal(pl)}${s.year}<span class="sub">${esc(t.name)}</span></div>` : A.last === t.id ? `<div class="medal lost">${skull()}${s.year}<span class="sub">${esc(t.name)}</span></div>` : ''; }).join('');
  const timeline = mine.flatMap(([b, es]) => es.map(e => ({b, e}))).sort((a, b) => b.e.y - a.e.y || (b.e.wk || 99) - (a.e.wk || 99));
  return head + `<div class="ph">${mlogo(m, 56)}<div><h1>${esc(mname(m))}'s trophy case</h1><div class="sub">${plural(C.medals, 'medal')} · ${plural(C.titles, 'title')} · medal score ${C.medalScore} (all-time)</div></div></div>
  ${medals ? `<div class="medals">${medals}</div>` : ''}
  ${['good', 'bad'].map(k => sec((k === 'good' ? 'Achievements' : 'Blunders') + span, `<div class="badges">${mine.filter(([b]) => b.kind === k).map(([b, e]) => `<div class="badge ${k}"><div class="bn">${bicon(k)} ${esc(b.name)} ${e.length > 1 ? pill('×' + e.length) : ''}</div><div class="sub">${esc(b.desc)}</div><div class="be">${chips(e.map(x => gameA(earnedGame(x), x.y + esc(wkTxt(x)))))}</div></div>`).join('') || empty('None.')}</div>`)).join('')}
  ${timeline.length ? sec('Timeline', `<div class="timeline">${timeline.map(({b, e}) => `<div class="tl"><span>${bicon(b.kind)} <b>${esc(b.name)}</b></span><span class="sub">${gameA(earnedGame(e), e.y + (e.wk ? ' wk ' + e.wk : ''))}</span></div>`).join('')}</div>`) : ''}`;
};

// ================================================================ MANAGERS
TITLES.managers = 'Managers';
TITLES.manager = 'Manager';
PAGES.managers = () => `<div class="ph"><h1>Managers</h1><div class="row"><a class="btn" href="#/habits">Draft habits →</a></div></div><div class="cards">${mids.map(m => { const C = X.managers[m];
  return `<a class="tcard" href="#/manager/${m}">${mlogo(m, 48)}<div><b>${esc(mname(m))}</b><div class="sub">${C.years.length > 1 ? `${C.years[0]}–${C.years[C.years.length - 1]}` : C.years[0]} ${medals(C.titles, C.second, C.third, C.lastPlace)}</div>${kv([['Record', rec(C.w, C.l, C.t)], ['Rating', C.rating], ['Playoffs', C.playoffApps]])}</div></a>`; }).join('')}</div>`;
PAGES.manager = m => {
  const C = X.managers[m]; if (!C) return notFound('Manager');
  const teams = S.map(s => [s, s.teams.find(t => t.owner === m)]).filter(([, t]) => t);
  const rows = teams.map(([s, t]) => { const T = XS(s.year).team[t.id]; return [s.year, tchip(s, t.id), rec(t.w, t.l, t.t), f2(t.pf), rec(T.apW, T.apL, T.apT), T.score, sgn(T.luck), pc(T.coach), (XS(s.year).grades[t.id] || {}).grade || '–', s.champ ? ord(t.rank) : 'seed ' + (t.seed || '–')]; });
  const hist = X.elo.history[m] || [];
  const held = X.records.filter(r => r.top[0] && r.top[0].m === m);
  const fav = Object.entries(X.playersAll).map(([pi]) => { const W = (playerWeeks()[pi] || []).filter(w => mgrOf(w.s, w.tid) === m && !isBench(w.slot)); return [+pi, W.reduce((a, w) => a + (w.pts || 0), 0), W.length]; }).filter(x => x[2]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const rv = C.rival || {};
  const st = C.streaks;
  return `<div class="ph">${mlogo(m, 64)}<div><h1>${esc(mname(m))}</h1><div class="sub">${plural(C.seasons, 'season')} (${C.years.join(', ')}) · league rating ${C.rating}</div></div></div>
  <div class="row"><span class="sub">Share a picture:</span><button type="button" class="btn" onclick="shareManager('${m}')">All time</button>${teams.slice().reverse().map(([s]) => `<button type="button" class="btn" onclick="shareManager('${m}', ${s.year})">${s.year}</button>`).join('')}</div>
  ${stats([card('Record', rec(C.w, C.l, C.t), p3(C.winPct)), card('All-play', rec(C.apW, C.apL, C.apT), p3(C.apPct)), card('Points', f2(C.pf), f2(C.ppg) + ' per game'), card('Titles', C.titles, medals(C.titles, C.second, C.third, C.lastPlace) || 'no medals yet'), card('Playoffs', C.playoffApps, rec(C.poW, C.poL) + ' in playoff games'), card('Luck', sgn(C.luck), 'wins vs expected'), card('Lineup efficiency', pc(C.coach), plural(C.perfect, 'perfect week')), card('Draft value', sgn(C.draftValue)), card('Move value', sgn(C.txValue), plural(C.txCount, 'move') + ' · ' + plural(C.trades, 'trade')), card('Weekly high scores', C.highs, plural(C.topHalf, 'top-half week'))])}
  ${sec('Seasons', table([{t: 'Year'}, {t: 'Team', l: 1}, {t: 'Record'}, {t: 'Points for'}, {t: 'All-play'}, {t: 'Score'}, {t: 'Luck'}, {t: 'Lineups'}, {t: 'Draft'}, {t: 'Finish'}], rows))}
  ${hist.length ? sec('League rating', lineChart([{label: 'Rating', color: C_ACC, pts: hist.map((h, i) => [i, h[2]])}], hist.map(h => 'W' + h[1]), {ref: 1500, xgroup: hist.map(h => String(h[0])), xtitle: i => `${hist[i][0]} · ${eloWhen(hist[i][0], hist[i][1], m)}`}), 'Elo rating after every game. The dashed line is the 1500 everyone starts at.') : ''}
  <div class="two">
  ${sec('Streaks', table([{t: '', l: 1}, {t: 'Longest'}, {t: 'Current'}], [['Wins', st.best.win || 0, st.current.win], ['Losses', st.best.loss || 0, st.current.loss], ['Weekly high scores', st.best.high || 0, st.current.high], ['Top-half weeks', st.best.topHalf || 0, st.current.topHalf], ['Playoff seasons', st.best.playoffs || 0, '–']], {sort: false}) + `<p class="note">Droughts: ${C.titles ? plural(st.drought.title, 'completed season') + ' since a title' : 'no title yet in ' + plural(st.drought.title, 'completed season')}, ${st.drought.playoffs} since a playoff trip, ${plural(st.drought.high, 'week')} since a weekly high score.</p>`)}
  ${sec('Rivals', `<div class="awards">${[['Arch rival', 'arch', 'versus'], ['Nemesis', 'nemesis', 'alert'], ['Prey', 'prey', 'target']].map(([l, k, icn]) => rv[k] ? `<a class="award" href="#/versus/${m}/${rv[k]}">${ic(icn)}<div><div class="k">${l}</div><b>${esc(mname(rv[k]))}</b><div class="sub">${(r => rec(r.w, r.l, r.t))(X.h2h[m][rv[k]])}</div></div></a>` : '').join('')}</div><a class="btn" href="#/versus/${m}">All opponents →</a>`)}
  </div>
  ${sec('Favorite players', table([{t: 'Player', l: 1}, {t: 'Starts'}, {t: 'Points as a starter'}], fav.map(([pi, pts, n]) => [pchip(pi), n, f2(pts)])), 'Most points scored in this manager\'s starting lineups.')}
  ${[['Records held', held.filter(r => !dubious(r))], ['Unwanted records', held.filter(dubious)]].map(([title, held]) => title === 'Unwanted records' && !held.length ? '' : sec(title, held.length ? `<div class="recs">${held.map(r => `<a class="recc" href="#/record/${r.id}"><div class="k">${esc(r.name)}</div><div class="v">${fmtRec(r, r.top[0].v)} <span class="sub">${esc(unitOf(r, r.top[0].v))}</span></div><div class="d">${entryWhen(r.top[0])}</div></a>`).join('')}</div>` : empty('None yet.'))).join('')}
  <div class="row"><a class="btn" href="#/badges/${m}">Trophy case →</a>${teams.filter(([s]) => hasGames(s)).slice(-1).map(([s]) => `<a class="btn" href="#/wrapped/${s.year}/${m}">${s.year} Wrapped →</a>`).join('')}<a class="btn" href="#/compare/${m}">Compare →</a><a class="btn" href="#/draft/${m}">Drafts →</a><a class="btn" href="#/moves/${m}">Transactions →</a></div>`;
};

// ================================================================ ABOUT
TITLES.about = 'How stats work';
PAGES.about = () => `<div class="ph"><h1>How stats work</h1></div>
<div class="prose">
<p>Everything here is built from ESPN's own data for our league, from the first season to the current one. The site updates itself from ESPN every day. For the league's rules, scoring and story, see <a href="#/league">League info</a>.</p>
<h3>Results</h3>
<p><b>All-play record</b>: your record if you had played every team every week. Each week you get a win for every team you outscored.</p>
<p><b>Luck</b>: your actual wins minus your expected wins, where expected wins each week = the share of the league you outscored. +2 means you won two more games than your scores deserved.</p>
<p><b>Strength of schedule</b>: the average score of the opponents you faced. Rank 1 = the hardest schedule.</p>
<p><b>Season score (0–100)</b>: 50% all-play win %, 30% win %, 20% points (compared with the season's top scorer). Badges: 70+ gold, 60–69 silver, 50–59 bronze, under 40 a rough year.</p>
<p><b>League rating</b>: an Elo rating (starts at 1500, K = 24) updated after every game, regular season and playoffs, carried across seasons by manager.</p>
<p><b>Power rankings</b>: 45% all-play win %, 25% win %, 30% average score over the last three weeks (compared with the hottest team).</p>
<p><b>Medals</b>: ${medal(1)} champion, ${medal(2)} runner-up, ${medal(3)} third. Medal score = 3 / 2 / 1. ${skull()} marks the Fantasy Loser: last place, the bottom of the Toilet Bowl. It scores nothing and earns that season's punishment.</p>
<h3>Lineups</h3>
<p><b>Lineup efficiency</b>: points scored ÷ points from the best possible lineup you could have started that week (best players at QB, RB, WR, TE, K and D/ST, then the best remaining RB/WR/TE at FLEX; injured-reserve players excluded). A <b>perfect lineup</b> is 100%.</p>
<p><b>Colors</b>: in a box score, green marks the higher score in each lineup slot. On a player's page, the week-by-week table shows points against ESPN's projection for that week: green beat it, red fell short.</p>
<h3>Draft and moves</h3>
<p><b>Draft value</b>: a player's full-season points minus what that draft slot usually produces. The “usual” curve is fitted across all our completed drafts (expected points = ${X.draftCurve[0]} ${X.draftCurve[1] < 0 ? '−' : '+'} ${Math.abs(X.draftCurve[1])} × ln(pick number)). Grades compare each team's total draft value with the rest of the league that year.</p>
<p><b>Waiver/free-agent value</b>: points the added players scored in your starting lineup from that week until they left your team, minus points the players you dropped went on to score in other teams' lineups.</p>
<p><b>Trade value</b>: starter points you got from the players you received, minus the starter points your old players gave the other team. Both sides add up to zero.</p>
<h3>Games</h3>
<p>Blowout = won by ${40}+ points. Narrow = decided by under 5. A weekly high score is the league's top score that week; top half = above the middle of the league.</p>
<p>2024–2025: 4 playoff teams and two-week playoff rounds (scores are two-week totals). 2026 on: 6 playoff teams, one-week rounds.</p>
<h3>Privacy</h3>
<p>Only first names and team names are shown. ESPN account IDs are never published.</p>
</div>`;
