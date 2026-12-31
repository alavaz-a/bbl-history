// ================================================================ GAMECENTER
TITLES.games = 'Gamecenter';
function h2hBefore(g) {   // manager-level head-to-head before this game
  let w = 0, l = 0, t = 0, last = null, streak = '';
  G.forEach(o => {
    if (o.y > g.y || (o.y === g.y && o.p >= g.p)) return;
    const mine = o.hm === g.hm && o.am === g.am ? 'h' : o.hm === g.am && o.am === g.hm ? 'a' : null; if (!mine) return;
    const won = o.win === 'TIE' ? 'T' : (o.win === 'HOME') === (mine === 'h') ? 'W' : 'L';
    if (won === 'W') w++; else if (won === 'L') l++; else t++;
    last = {o, ms: mine === 'h' ? o.hs : o.as, os: mine === 'h' ? o.as : o.hs};
    streak = streak && streak[0] === won ? won + (+streak.slice(1) + 1) : won + 1;
  });
  return {w, l, t, last, streak};
}
function teamStreak(s, tid, p) {   // team's W/L streak going into period p
  const rs = G.filter(g => g.s === s && g.p < p && (g.h === tid || g.a === tid)).sort((a, b) => a.p - b.p).map(g => g.win === 'TIE' ? 'T' : (g.win === 'HOME') === (g.h === tid) ? 'W' : 'L');
  if (!rs.length) return '–'; const last = rs[rs.length - 1]; let n = 0; for (let i = rs.length - 1; i >= 0 && rs[i] === last; i--) n++; return last + n;
}
function recordBefore(s, tid, p) {
  let w = 0, l = 0, t = 0; G.forEach(g => { if (g.s !== s || g.p >= p || !g.reg || (g.h !== tid && g.a !== tid)) return; const r = g.win === 'TIE' ? 'T' : (g.win === 'HOME') === (g.h === tid) ? 'W' : 'L'; r === 'W' ? w++ : r === 'L' ? l++ : t++; });
  return rec(w, l, t);
}
function matchupPreview(s, g) {   // g may be an upcoming game {p, h, a, tier, hp, ap}; hp/ap = ESPN's projected points
  const gm = {y: s.year, p: g.p, hm: mgrOf(s, g.h), am: mgrOf(s, g.a)};
  const hh = h2hBefore(gm);
  const wc = gameChance(s, g), hPct = wc == null ? null : Math.round(wc * 100);
  const isLive = g.hl != null || g.al != null;
  const side = (tid, proj, pct, live) => `<div class="pv" style="--tc:${tcolor(s, tid)}">${tlogo(s, tid, 30)}<div class="pvn"><b>${esc(team(s, tid).name)}</b><div class="sub">${esc(mname(mgrOf(s, tid)))} · ${recordBefore(s, tid, g.p)} ${stk(teamStreak(s, tid, g.p))}</div></div>${proj != null ? `<div class="pj${pct != null && pct >= 50 ? ' fav' : ''}"><b>${f2(live != null ? live : proj)}</b><span>${pct != null ? pct + '% to win' : 'projected'}</span>${live != null ? `<span>proj. ${f2(proj)}</span>` : ''}</div>` : ''}</div>`;
  // the history between the two as labelled facts, not one dotted line
  const lead = hh.w === hh.l ? 'Level' : esc(mname(hh.w > hh.l ? gm.hm : gm.am)), bl0 = !isLive && betLine(g.hp, g.ap);
  const facts = kv([hh.w + hh.l + hh.t ? ['Series', `${lead} ${rec(Math.max(hh.w, hh.l), Math.min(hh.w, hh.l), hh.t)}`] : ['Series', 'First meeting'], hh.streak ? ['Streak', `${esc(mname(gm.hm))} ${hh.streak}`] : null,
    hh.last ? ['Last met', `${f2(hh.last.ms)}–${f2(hh.last.os)} <small>${hh.last.o.y} ${gameWhen(hh.last.o.s, hh.last.o.p, hh.last.o.tier, hh.last.o)}</small>`] : null, bl0 ? ['Line', lineText(s, bl0, g.h, g.a)] : null], 'pvf');
  // an upcoming game opens its preview; a finished one opens its box score
  const ui = (s.upcoming || []).indexOf(g), dg = ui < 0 ? G.find(z => z.s === s && z.p === g.p && z.h === g.h && z.a === g.a) : null;
  const href = ui >= 0 ? `#/preview/${s.year}/${g.p}/${g.h}` : dg ? gameLink(dg) : '', tag = href ? 'a' : 'div';
  return `<${tag} class="preview"${href ? ` href="${href}"` : ''}>${g.tier && g.tier !== 'NONE' ? `<span class="tag">${periodLabel(s, g.p, g.tier, g)}${isLive ? ' · <span class="lv">live</span>' : g.hp != null ? ' · projected points' : ''}</span>` : ''}${side(g.h, g.hp, hPct, isLive ? g.hl || 0 : null)}${hPct != null ? `<div class="wp"${wpStyle(s, g.h, g.a)} role="img" aria-label="Win chance ${hPct}% to ${100 - hPct}%"><i style="width:${hPct}%"></i></div>` : ''}${side(g.a, g.ap, hPct == null ? null : 100 - hPct, isLive ? g.al || 0 : null)}${facts}${ui >= 0 ? '<span class="pvgo">Lineups and projections →</span>' : ''}</${tag}>`;
}
PAGES.games = (y, p, scope = 'all') => {
  const s = SY(y) || latest; y = s.year; scope = yearOf(scope);
  const ps = [...new Set(G.filter(g => g.s === s).map(g => g.p))].sort((a, b) => b - a);
  p = ps.includes(+p) ? +p : ps[0];
  const wg = G.filter(g => g.s === s && g.p === p);
  const SG = S.filter(z => G.some(g => g.s === z && g.reg));   // seasons with regular-season games
  const avgBy = SG.map(z => { const gs = G.filter(g => g.s === z && g.reg); const sc = gs.flatMap(g => [g.hs, g.as]); return sc.length ? [sc.reduce((a, b) => a + b, 0) / sc.length, Math.max(...sc), Math.min(...sc)] : [null, null, null]; });
  const cat = (title, list, note) => list.length ? `<h3>${title}</h3><div class="games">${list.slice(0, 6).map(g => gameCard(g, `${g.y} · ${g.reg ? 'wk ' + g.p : periodLabel(g.s, g.p, g.tier, g)}`)).join('')}</div>${note ? `<p class="note">${note}</p>` : ''}` : '';
  const GA = G.filter(g => inYear(scope, g.y)), reg = GA.filter(g => g.reg);
  const wk1 = g => weeksOf(g.s, g.p).length;   // two-week playoff rounds are judged per week
  const imp = g => g.comb / wk1(g) / 10 - g.margin / wk1(g) + (g.tier === 'WINNERS_BRACKET' ? 40 + (g.p === g.s.finalPeriod ? 40 : 0) : 0);
  const sc = wg.flatMap(g => [g.hs, g.as]);
  const gHi = wg.slice().sort((x, z) => Math.max(z.hs, z.as) - Math.max(x.hs, x.as))[0], gLo = wg.slice().sort((x, z) => Math.min(x.hs, x.as) - Math.min(z.hs, z.as))[0];   // the games behind the week's high and low
  const scorer = (g, hi) => g ? esc(team(g.s, (g.hs >= g.as) === hi ? g.h : g.a).name) : '';
  return `<div class="ph"><h1>Gamecenter</h1></div>
  <div class="row">${select('Season', S.slice().reverse().map(z => [`#/games/${z.year}/latest/${scope}`, String(z.year)]), `#/games/${y}/latest/${scope}`)}${!ps.length ? '' : select('Week', ps.map(q => [`#/games/${y}/${q}/${scope}`, periodLabel(s, q, tierOf(G.filter(g => g.s === s && g.p === q)))]), `#/games/${y}/${p}/${scope}`)}</div>
  ${sc.length ? stats([card('Average score', f2(sc.reduce((a, b) => a + b, 0) / sc.length)), card('High', f2(Math.max(...sc)), scorer(gHi, true), gHi ? gameLink(gHi) : ''), card('Low', f2(Math.min(...sc)), scorer(gLo, false), gLo ? gameLink(gLo) : ''), card('Total points', f2(sc.reduce((a, b) => a + b, 0)))]) : ''}
  ${!ps.length ? `<p class="lede">No ${y} games have been played yet.</p>` : sec(`${periodLabel(s, p, tierOf(wg))} matchups <a class="more" href="#/recap/${y}/${p}">Recap →</a>`, `<div class="games">${wg.map(g => { const hh = h2hBefore(g); return gameCard(g, `${g.tier !== 'NONE' ? periodLabel(s, g.p, g.tier, g) + ' · ' : ''}H2H before: ${esc(mname(g.hm))} ${rec(hh.w, hh.l, hh.t)}`); }).join('')}</div>`)}
  ${(s.upcoming || []).length ? sec(s.upcoming.some(u => u.hl != null || u.al != null) ? 'In play' : 'Up next', `<div class="games">${s.upcoming.filter(u => u.p === Math.min(...s.upcoming.map(x => x.p))).map(u => matchupPreview(s, u)).join('')}</div>`, s.upcoming.some(u => u.hp != null) ? oddsNote() : '') : ''}
  ${(h => h ? sec(`Against the line ${seasonSel(yy => `#/games/${y}/${p || 'latest'}/${yy}`, scope, 'From')}`, h, 'Each game\'s line comes from ESPN\'s projections before kickoff: spread = the projected gap, O/U = the projected total, rounded to the half point. Covered = the favorite won by more than the spread.') : '')(linesSummary(GA))}
  ${sec('Average matchup score by season', barChart(SG.map(z => String(z.year)), [{label: 'Low', color: C_DIM, vals: avgBy.map(a => a[2])}, {label: 'Average', color: C_ACC, vals: avgBy.map(a => a[0])}, {label: 'High', color: C_BLUE, vals: avgBy.map(a => a[1])}]), 'Lowest, average and highest team score in a regular-season week.')}
  ${sec(`Games to remember ${seasonSel(yy => `#/games/${y}/${p || 'latest'}/${yy}`, scope, 'From')}`,
    cat('Top matchups', GA.slice().sort((a, b) => imp(b) - imp(a)), 'Ranked by stakes, scoring and closeness.') +
    cat('Shootouts', reg.slice().sort((a, b) => b.comb - a.comb), 'Highest combined scores (regular season).') +
    cat('Blowouts', reg.slice().sort((a, b) => b.margin - a.margin)) +
    cat('Nailbiters', GA.slice().sort((a, b) => a.margin - b.margin)) +
    cat('Snoozers', reg.slice().sort((a, b) => a.comb - b.comb), 'Lowest combined scores.') +
    cat('Championships', GA.filter(g => g.tier === 'WINNERS_BRACKET' && g.p === g.s.finalPeriod).sort((a, b) => b.y - a.y)))}
  `;
};

// ================================================================ MATCHUP DETAIL
TITLES.game = 'Matchup';
// a played week player by player, like the live box score: starters slot against slot, then both benches
// live (optional): pi -> {sub: game status html, cls: 'on' (playing now) or 'done'}; the live box score uses the same table
// opt.pre (matchup preview): injury tags, a dash until a player has points, green by projection until then
function duelOf(s, y, w, h, a, H, A, live, opt = {}) {
  const st = rows => rows.filter(r => !isBench(r[1])), bn = rows => rows.filter(r => isBench(r[1])).sort((x, z) => (z[2] || 0) - (x[2] || 0));
  const rank = sl => [0, 2, 4, 6, 23, 16, 17].indexOf(sl) < 0 ? 9 : [0, 2, 4, 6, 23, 16, 17].indexOf(sl);
  const href = pi => `#/player/${pi}/${y}/w${w}`;
  const cell = (r, o, side) => { if (!r) return `<div class="pc ${side}"></div>`; const [pi, , pts, proj, line] = r;
    const lv = live && live(pi) || {}, known = typeof pi === 'number', tag = known ? 'a' : 'div', pos = lv.pos || ppos(pi);   // live: a player not in the site's list yet comes with his own name and photo
    const has = r_ => r_ && (r_[2] || r_[4]), val = r_ => !r_ ? 0 : opt.pre && !has(r) && !has(o) ? r_[3] || 0 : r_[2] || 0, show = pts != null && (!opt.pre || has(r) || lv.cls);
    return `<${tag} class="pc ${side}${o && val(r) > val(o) ? ' up' : ''}${lv.cls ? ' ' + lv.cls : ''}"${known ? ` href="${href(pi)}"` : ''}>${lv.head || headshot(pi, 30)}<span class="pcn"><b>${esc(shortName(lv.name || pn(pi)))}${opt.pre && known ? injTag(pi) : ''}</b><span class="sub">${lv.sub ? esc(pos) + ' · ' + lv.sub : esc([pos, pnfl(pi)].filter(Boolean).join(' · '))}</span>${line ? `<span class="pcl">${esc(line)}</span>` : ''}</span><span class="pcv${!show && opt.pre && proj != null ? ' pj' : ''}">${show ? f2(pts) : opt.pre && proj != null ? f2(proj) : '–'}${proj != null ? `<small>${!show && opt.pre ? 'proj.' : f2(proj)}</small>` : ''}</span></${tag}>`; };
  const slots = [...new Set(st(H).concat(st(A)).map(r => r[1]))].sort((x, z) => rank(x) - rank(z));
  const duel = slots.flatMap(sl => { const hs = st(H).filter(r => r[1] === sl), as = st(A).filter(r => r[1] === sl);
    return Array.from({length: Math.max(hs.length, as.length)}, (_, k) => `<div class="pr">${cell(hs[k], as[k], 'l')}<span class="slot">${SLOTN[sl] || '?'}</span>${cell(as[k], hs[k], 'r')}</div>`); }).join('');
  const sum = (rows, i) => st(rows).reduce((q, r) => q + (r[i] || 0), 0), hasP = st(H).concat(st(A)).some(r => r[3] != null);
  // the benches in the same table, below a Bench divider, best bench scorer beside best bench scorer
  // (injured reserve gets its own rows after the bench, so a BN label never sits beside an IR player)
  const side2 = (hs, as, lab) => Array.from({length: Math.max(hs.length, as.length)}, (_, k) => `<div class="pr bnr">${cell(hs[k], null, 'l')}<span class="slot">${lab}</span>${cell(as[k], null, 'r')}</div>`).join('');
  const ir = r => r[1] === 21, bench = side2(bn(H).filter(r => !ir(r)), bn(A).filter(r => !ir(r)), 'BN') + side2(bn(H).filter(ir), bn(A).filter(ir), 'IR');
  if (!H.length && !A.length) return empty('No lineups saved for this week.');
  return `<div class="duel">${duel}${bench ? `<div class="prsep">Bench</div>${bench}` : ''}</div><div class="tot">${kv([opt.pre && !st(H).concat(st(A)).some(r => r[2] || r[4]) ? null : ['Starters', `${f2(sum(H, 2))} – ${f2(sum(A, 2))}`], hasP ? ['Projected', `${f2(sum(H, 3))} – ${f2(sum(A, 3))}`] : null])}</div>
    <p class="note">${opt.note || "Points, with ESPN's projection under them. Green = the higher score in that slot. Tap a player for their week."}</p>`;
}
PAGES.game = (y, i) => {
  const s = SY(y), g = s && G.find(z => z.s === s && z.i === +i); if (!g) return notFound('Game');
  const x = XS(y), gs = x.games[g.i] || {}, wks = weeksOf(s, g.p);
  const won = g.win === 'HOME' ? 'h' : g.win === 'AWAY' ? 'a' : '';
  const teamAvg = tid => { const r = x.tw[tid] || []; return r.length ? r.reduce((a, b) => a + b.pts, 0) / r.length : null; };
  const wkAvg = (() => { const sc = G.filter(z => z.s === s && z.p === g.p).flatMap(z => [z.hs, z.as]); return sc.reduce((a, b) => a + b, 0) / sc.length; })();
  const apW = tid => { const r = (x.tw[tid] || []).find(z => z.wk === g.p); return r && g.reg ? rec(r.apW, r.apL, r.apT) : '–'; };
  const head = side => { const tid = side === 'h' ? g.h : g.a, sc = side === 'h' ? g.hs : g.as, t = team(s, tid);
    return `<a class="mh ${won === side ? 'w' : ''}" style="--tc:${tcolor(s, tid)}" href="#/team/${y}/${tid}">${tlogo(s, tid, 54)}<b>${esc(t.name)}</b><span class="sub">${esc(mname(t.owner))} · ${rec(t.w, t.l, t.t)}</span><span class="big">${f2(sc)}</span></a>`; };
  const cmp = (label, a, b, better) => { const an = num(a), bn = num(b); const hw = better && an != null && bn != null ? (better === 'hi' ? an > bn : an < bn) : false, aw = better && an != null && bn != null ? (better === 'hi' ? bn > an : bn < an) : false;
    return `<div class="cr"><span class="${hw ? 'best' : ''}">${a}</span><span class="k">${label}</span><span class="${aw ? 'best' : ''}">${b}</span></div>`; };
  const hA = teamAvg(g.h), aA = teamAvg(g.a);
  const comp = `<div class="cmp">${[
    cmp('Points', f2(g.hs), f2(g.as), 'hi'),
    (l => l ? `<div class="cr bl2"><span>${!l.spread ? 'PK' : l.fav === 'h' ? `−${l.spread.toFixed(1)}` : `+${l.spread.toFixed(1)}`}</span><span class="k">Line · O/U ${l.total.toFixed(1)}</span><span>${!l.spread ? 'PK' : l.fav === 'a' ? `−${l.spread.toFixed(1)}` : `+${l.spread.toFixed(1)}`}</span></div><div class="cr"><span></span><span class="k">${l.spread ? `Favorite ${l.cover === 'covered' ? 'covered' : l.cover === 'push' ? 'pushed' : l.won ? 'won, did not cover' : 'lost'}` : 'Pick\'em'} · ${l.ou === 'over' ? 'went over' : l.ou === 'under' ? 'stayed under' : 'push on the total'}</span><span></span></div>` : '')(gameLine(g)),
    cmp('Matchup share', pc(gs.share && gs.share[0]), pc(gs.share && gs.share[1]), 'hi'),
    gs.rank && gs.rank[0] ? cmp('Week rank', '#' + gs.rank[0], '#' + gs.rank[1], 'lo') : '',
    hA ? cmp('vs own average', sgn(100 * (g.hs - hA * wks.length) / (hA * wks.length)) + '%', sgn(100 * (g.as - aA * wks.length) / (aA * wks.length)) + '%', 'hi') : '',
    cmp('vs league average', sgn(100 * (g.hs - wkAvg) / wkAvg) + '%', sgn(100 * (g.as - wkAvg) / wkAvg) + '%', 'hi'),
    cmp('Lineup efficiency', pc(gs.coach && gs.coach[0]), pc(gs.coach && gs.coach[1]), 'hi'),
    cmp('Best possible', f2(gs.opt && gs.opt[0]), f2(gs.opt && gs.opt[1])),
    g.reg ? cmp('All-play this week', apW(g.h), apW(g.a)) : ''].join('')}</div>`;
  const lineups = wks.map(w => { const L = s.lineups[w] || {};
    PCTX = `/${y}/w${w}`;   // player links open on this week
    return `${wks.length > 1 ? `<h3>Week ${w}</h3>` : ''}${duelOf(s, y, w, g.h, g.a, L[g.h] || [], L[g.a] || [])}`; }).join('');
  PCTX = '';
  const posRows = gs.pos ? ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'].map(p => [p, f2(gs.pos[0][p] || 0), f2(gs.pos[1][p] || 0)]) : [];
  // rivalry (manager level, all-time)
  const pairs = G.filter(z => (z.hm === g.hm && z.am === g.am) || (z.hm === g.am && z.am === g.hm)).sort((a, b) => a.y - b.y || a.p - b.p);
  const hh = X.h2h[g.hm] && X.h2h[g.hm][g.am];
  const idx = pairs.indexOf(g), prev = pairs[idx - 1], next = pairs[idx + 1];
  const others = G.filter(z => z.s === s && z.p === g.p && z !== g);
  return `<div class="tagline">${y} · ${g.reg ? 'Week ' + g.p : periodLabel(s, g.p, g.tier, g) + ' · ' + wks.map(w => 'wk ' + w).join(' + ')}</div>
  <div class="mhead">${head('h')}<span class="vs">vs</span>${head('a')}</div>
  ${comp}
  <div class="row"><button type="button" class="btn" onclick="shareGame(${y}, ${g.i})">Share this result</button><a class="btn" href="#/compare/${g.hm}/${g.am}">Compare the managers →</a></div>
  ${sec('Lineups', lineups, 'BN = bench.')}
  ${posRows.length ? sec('By position', table([{t: 'Position', l: 1}, {t: esc(team(s, g.h).name)}, {t: esc(team(s, g.a).name)}], posRows, {sort: false})) : ''}
  ${sec('Rivalry', hh ? `${stats([card(esc(mname(g.hm)) + ' vs ' + esc(mname(g.am)), rec(hh.w, hh.l, hh.t), 'all-time'), card('Points', f2(hh.pf) + '–' + f2(hh.pa)), card('Current streak', hh.streak || '–', esc(mname(g.hm)) + "'s view")])}
    <div class="row">${prev ? `<a class="btn" href="${gameLink(prev)}">← Previous meeting (${prev.y} ${gameWhen(prev.s, prev.p, prev.tier, prev)})</a>` : ''}${next ? `<a class="btn" href="${gameLink(next)}">Next meeting (${next.y} ${gameWhen(next.s, next.p, next.tier, next)}) →</a>` : ''}<a class="btn" href="#/versus/${g.hm}/${g.am}" data-to="rivalry">Full rivalry →</a></div>` : empty('First meeting.'))}
  ${sec('Other games this week', `<div class="games">${others.map(z => gameCard(z)).join('')}</div>`)}
  `;
};

// ================================================================ PLAYOFFS (league)
TITLES.playoffs = 'Playoffs';
PAGES.playoffs = () => {
  const C = X.managers;
  const wb = G.filter(g => g.tier === 'WINNERS_BRACKET');
  if (!done.length && !wb.length) return empty('No playoff history yet.');
  const wkN = g => weeksOf(g.s, g.p).length, pm = g => g.margin / wkN(g);   // weeks in the round; margin per week
  const sides = wb.flatMap(g => [{g, tid: g.h, m: g.hm, v: g.hs / wkN(g), o: g.as / wkN(g), raw: g.hs, n: wkN(g)}, {g, tid: g.a, m: g.am, v: g.as / wkN(g), o: g.hs / wkN(g), raw: g.as, n: wkN(g)}]);
  const hi = sides.reduce((a, b) => b.v > a.v ? b : a, sides[0]), lo = sides.reduce((a, b) => b.v < a.v ? b : a, sides[0]);
  const bl = wb.reduce((a, b) => pm(b) > pm(a) ? b : a, wb[0]), cl = wb.reduce((a, b) => pm(b) < pm(a) ? b : a, wb[0]);
  const most = mids.slice().sort((a, b) => C[b].playoffApps - C[a].playoffApps)[0];
  const finals = wb.filter(g => g.p === g.s.finalPeriod), fs = sides.filter(x => x.g.p === x.g.s.finalPeriod);
  const fHi = fs.reduce((a, b) => !a || b.v > a.v ? b : a, null), fCl = finals.reduce((a, b) => !a || pm(b) < pm(a) ? b : a, null);
  const fLo = fs.reduce((a, b) => !a || b.v < a.v ? b : a, null), fBl = finals.reduce((a, b) => !a || pm(b) > pm(a) ? b : a, null);
  // schedule strength in the playoffs: opponents' points per week against that season's playoff average
  const poAvg = {}; done.forEach(s => { const x = sides.filter(z => z.g.s === s); poAvg[s.year] = x.reduce((a, z) => a + z.v, 0) / (x.length || 1); });
  const poSos = mids.map(m => { const my = sides.filter(x => x.m === m && poAvg[x.g.y] != null); return {m, n: new Set(my.map(x => x.g.y)).size, v: my.length ? my.reduce((a, x) => a + x.o - poAvg[x.g.y], 0) / my.length : null}; }).filter(x => x.v != null).sort((a, b) => b.v - a.v);
  const fApp = {}; fs.forEach(x => { fApp[x.m] = (fApp[x.m] || 0) + 1; }); const fMost = Object.entries(fApp).sort((a, b) => b[1] - a[1])[0];
  const back = done.map(s => { const prev = S[S.indexOf(s) - 1]; if (!prev) return null; const was = prev.teams.filter(t => t.seed <= prev.playoffTeams).map(t => t.owner), now = was.filter(m => s.teams.some(t => t.owner === m && t.seed <= s.playoffTeams)); return {was: was.length, now: now.length, champ: was.includes(mgrOf(s, XS(s.year).awards.champ))}; });
  const backRow = ['Last year\'s playoff teams'].concat(back.map(b => b ? `${b.now} of ${b.was} back` : '–')).concat([back.some(Boolean) ? back.filter(Boolean).reduce((a, b) => a + b.now, 0) + '/' + back.filter(Boolean).reduce((a, b) => a + b.was, 0) : '–', back.some(Boolean) ? back.filter(b => b && b.champ).length + '/' + back.filter(Boolean).length : '–']);
  const grid = table([{t: 'Manager', l: 1}].concat(S.map(s => ({t: String(s.year)}))),
    mids.map(m => [mchip(m)].concat(S.map(s => { const t = s.teams.find(t => t.owner === m); if (!t) return ''; const A = XS(s.year).awards;
      if (!s.champ) return s.regDone && t.seed <= s.playoffTeams ? pill('in') : '<span class="sub">–</span>';
      if (A.champ === t.id) return medal(1); if (A.second === t.id) return medal(2); if (A.third === t.id) return medal(3); if (A.last === t.id) return skull();
      return t.seed <= s.playoffTeams ? pill(ord(t.rank), 'good') : `<span class="sub">${ord(t.rank)}</span>`; }))), {sort: false});
  const exp = mids.map(m => { const my = sides.filter(x => x.m === m); return {m, w: my.filter(x => x.v > x.o).length, e: my.reduce((a, x) => a + x.v / (x.v + x.o), 0), pts: my.reduce((a, x) => a + x.raw, 0), wk: my.reduce((a, x) => a + x.n, 0), n: my.length}; }).filter(x => x.n);
  const road = done.slice().reverse().map(s => { const A = XS(s.year).awards, c = A.champ, T = XS(s.year).team[c];
    const games = G.filter(g => g.s === s && g.tier === 'WINNERS_BRACKET' && (g.h === c || g.a === c)).sort((a, b) => b.p - a.p);
    const run = games.map(g => g.h === c ? [g.hs, g.as] : [g.as, g.hs]), wkN = games.reduce((a, g) => a + weeksOf(s, g.p).length, 0), reg = (XS(s.year).tw[c] || []);
    const runKv = [['Points', f2(run.reduce((a, x) => a + x[0], 0))], ['Per week', f2(run.reduce((a, x) => a + x[0], 0) / (wkN || 1))], ['Average margin', sgn(run.reduce((a, x) => a + x[0] - x[1], 0) / (run.length || 1), 2)]];
    const regKv = [['Record', rec(T.w, T.l, T.t)], ['Seed', team(s, c).seed || '–'], ['All-play', rec(T.apW, T.apL, T.apT)], ['Average', f2(reg.reduce((a, z) => a + z.pts, 0) / (reg.length || 1))], ['Draft rank', T.draftRank || '–'], ['Moves rank', T.mgrRank || '–'], ['Lineup rank', T.coachRank || '–']];
    return `<div class="box road"><div class="rh">${tlogo(s, c, 48)}<div><div class="rhy">${s.year} champion</div><b>${esc(team(s, c).name)}</b><div class="sub">${esc(mname(mgrOf(s, c)))}</div></div></div>
    ${titleRoad(s)}
    <div class="rgrp"><h4>Playoff run</h4>${kv(runKv)}</div><div class="rgrp"><h4>Regular season</h4>${kv(regKv)}</div></div>`; }).join('');
  return `<div class="ph"><h1>Playoffs</h1></div>
  <div class="row">${S.slice().reverse().filter(s => s.regDone).map(s => `<a class="btn" href="#/season/${s.year}/playoffs">${s.year} bracket →</a>`).join('')}</div>
  ${stats([card('Most appearances', C[most].playoffApps, mlink(most)), hi ? card('Highest playoff score', f2(hi.v), `${esc(team(hi.g.s, hi.tid).name)} · ${hi.g.y}`, gameLink(hi.g)) : '', lo ? card('Lowest playoff score', f2(lo.v), `${esc(team(lo.g.s, lo.tid).name)} · ${lo.g.y}`, gameLink(lo.g)) : '', bl ? card('Biggest playoff win', f2(pm(bl)), `${bl.y} ${periodLabel(bl.s, bl.p, bl.tier, bl)}`, gameLink(bl)) : '', cl ? card('Closest playoff game', f2(pm(cl)), `${cl.y} ${periodLabel(cl.s, cl.p, cl.tier, cl)}`, gameLink(cl)) : '', fHi ? card('Highest title-game score', f2(fHi.v), `${esc(team(fHi.g.s, fHi.tid).name)} · ${fHi.g.y}`, gameLink(fHi.g)) : '', fCl ? card('Closest title game', f2(pm(fCl)), String(fCl.y), gameLink(fCl)) : '', fLo ? card('Lowest title-game score', f2(fLo.v), `${esc(team(fLo.g.s, fLo.tid).name)} · ${fLo.g.y}`, gameLink(fLo.g)) : '', fBl ? card('Biggest title-game margin', f2(pm(fBl)), String(fBl.y), gameLink(fBl)) : '', fMost ? card('Most title games', fMost[1], mlink(fMost[0])) : ''])}
  <p class="note">Scores and margins above are per week: playoff rounds lasted two weeks in 2024 and 2025 and one week since.</p>
  ${sec('Playoff participation', grid, `${medal(1)} champion · ${medal(2)} runner-up · ${medal(3)} third · ${skull()} fantasy loser · green = made the playoffs.`)}
  ${sec('Playoff predictors', table([{t: 'Who', l: 1}].concat(done.map(s => ({t: String(s.year)}))).concat([{t: 'Made playoffs'}, {t: 'Won title'}]),
    [['Regular-season #1', 'regChamp'], ['Points leader', 'pointsChamp'], ['All-play leader', 'apChamp'], ['Best drafter', 'bestDraft'], ['Best moves', 'bestMgr'], ['Best lineups', 'bestCoach'], ['Luckiest', 'luckiest'], ['Toughest schedule', 'hardest'], ['Defending champ', 'defending']].map(([label, key]) => {
      let made = 0, won = 0, n = 0;
      const cells = done.map(s => { const A = XS(s.year).awards; let tid = A[key];
        if (key === 'defending') { const prev = S[S.indexOf(s) - 1]; const pm = prev && XS(prev.year).awards.champ != null ? mgrOf(prev, XS(prev.year).awards.champ) : null; const t = pm && s.teams.find(t => t.owner === pm); tid = t ? t.id : null; }
        if (tid == null) return '–'; n++; const t = team(s, tid); const mp = t.seed <= s.playoffTeams, w = A.champ === tid; made += mp; won += w;
        return `${esc(t.name)} ${w ? medal(1) : mp ? pill(ord(t.rank), 'good') : '<span class="sub">' + ord(t.rank) + '</span>'}`; });
      return [label].concat(cells).concat([n ? made + '/' + n : '–', n ? won + '/' + n : '–']); }).concat([backRow]), {sort: false}),
    'Did the season\'s best regular-season team, top scorer, best drafter and so on go on to make the playoffs or win it all?')}
  ${sec('Road to the championship', road || empty('No completed seasons yet.'))}
  ${sec('Title games', `<div class="games">${G.filter(g => g.tier === 'WINNERS_BRACKET' && g.p === g.s.finalPeriod).sort((a, b) => b.y - a.y).map(g => gameCard(g, g.y + ' championship')).join('')}</div>`)}
  <div class="two">
  ${sec('Playoff scoring', table([{t: 'Manager', l: 1}, {t: 'Games'}, {t: 'Points'}, {t: 'Per week'}], exp.sort((a, b) => b.pts / b.wk - a.pts / a.wk).map(x => [mchip(x.m), x.n, f2(x.pts), f2(x.pts / x.wk)])), 'Per week, because playoff rounds were two weeks long in 2024 and 2025.')}
  ${sec('Toughest playoff schedules', table([{t: 'Manager', l: 1}, {t: 'Opponents vs average'}, {t: 'Playoff seasons'}], poSos.map(x => [mchip(x.m), {h: sgn(x.v, 2), v: x.v}, x.n])), 'Points per week scored by playoff opponents, compared with the average playoff team that season. Positive = tougher draws.')}
  ${sec('Playoff expected wins', table([{t: 'Manager', l: 1}, {t: 'Wins'}, {t: 'Expected'}, {t: '+/–'}], exp.sort((a, b) => (b.w - b.e) - (a.w - a.e)).map(x => [mchip(x.m), x.w, f1(x.e), sgn(x.w - x.e)])), 'Expected = share of combined points in each playoff game.')}
  </div>
  <div class="two">
  ${sec('Playoff streaks', table([{t: 'Manager', l: 1}, {t: 'Best streak'}, {t: 'Seasons since'}], mids.map(m => [mchip(m), C[m].streaks.best.playoffs || 0, C[m].streaks.drought.playoffs])), 'Consecutive completed seasons making the playoffs; seasons since the last trip.')}
  ${sec('Championship droughts', table([{t: 'Manager', l: 1}, {t: 'Titles'}, {t: 'Seasons since'}], mids.map(m => [mchip(m), C[m].titles, C[m].titles ? C[m].streaks.drought.title : 'never (' + C[m].streaks.drought.title + ')'])))}
  </div>`;
};

// ================================================================ WEEKLY RECAP
TITLES.recap = 'Weekly recap';
PAGES.recap = (y, p, bt) => {
  const s = SY(y) || S.slice().reverse().find(z => hasGames(z)) || latest; y = s.year;
  const ps = [...new Set(G.filter(g => g.s === s).map(g => g.p))].sort((a, b) => b - a);
  if (!ps.length) return `<div class="ph"><h1>Weekly recap</h1></div><div class="row">${select('Season', S.slice().reverse().map(z => [`#/recap/${z.year}`, String(z.year)]), `#/recap/${y}`)}</div>` + empty(`No ${y} games have been played yet. The first recap appears after week 1.`);
  p = ps.includes(+p) ? +p : ps[0];
  const wg = G.filter(g => g.s === s && g.p === p), x = XS(y), wks = weeksOf(s, p);
  const L = weekLineups(s, p);   // one lineup per team; two-week playoff rounds merge both weeks
  const sc = wg.flatMap(g => [[g.h, g.hs, g], [g.a, g.as, g]]).sort((a, b) => b[1] - a[1]);
  const hiT = sc[0], loT = sc[sc.length - 1];
  const close = wg.reduce((a, b) => b.margin < a.margin ? b : a), blow = wg.reduce((a, b) => b.margin > a.margin ? b : a);
  const starters = tid => (L[tid] || []).filter(r => !isBench(r[1]) && r[2] != null).sort((a, b) => b[2] - a[2]);
  const benchMiss = tid => benchMissOf(L, tid);
  const allSt = wg.flatMap(g => [g.h, g.a].flatMap(t => starters(t).map(r => [t, r])));
  const mvp = allSt.sort((a, b) => b[1][2] - a[1][2])[0];
  const nm = tid => `<b>${esc(team(s, tid).name)}</b>`;
  const story = g => {
    const wT = g.win === 'HOME' ? g.h : g.a, lT = wT === g.h ? g.a : g.h, ws = wT === g.h ? g.hs : g.as, ls = wT === g.h ? g.as : g.hs;
    const sw = starters(wT), sl = starters(lT), bm = benchMiss(lT);
    let t = g.win === 'TIE' ? `${nm(g.h)} and ${nm(g.a)} tied at ${f2(g.hs)}. ` : `${nm(wT)} ${g.margin >= 40 ? 'crushed' : g.margin < 5 ? 'edged' : 'beat'} ${nm(lT)} ${f2(ws)}–${f2(ls)}. `;
    const tie = g.win === 'TIE';
    if (tie) [g.h, g.a].forEach(tid => { const top = starters(tid)[0]; if (top) t += `${esc(team(s, tid).name)}'s top scorer was ${esc(pn(top[0]))} with ${f2(top[2])}. `; });
    if (!tie && sw[0]) t += `${esc(pn(sw[0][0]))} led the winners with ${f2(sw[0][2])}${sw[1] ? `, backed by ${esc(pn(sw[1][0]))} (${f2(sw[1][2])})` : ''}. `;
    if (!tie && sl[0]) t += `${esc(team(s, lT).name)}'s top scorer was ${esc(pn(sl[0][0]))} with ${f2(sl[0][2])}. `;
    if (!tie && bm) t += `Ouch: ${esc(pn(bm.b[0]))} scored ${f2(bm.b[2])} on ${esc(team(s, lT).name)}'s bench while ${esc(pn(bm.o[0]))} started and scored ${f2(bm.o[2])}. `;
    const callouts = [];
    if (hiT && (hiT[0] === g.h || hiT[0] === g.a)) callouts.push(`${esc(team(s, hiT[0]).name)} had the week's top score`);
    if (loT && (loT[0] === g.h || loT[0] === g.a)) callouts.push(`${esc(team(s, loT[0]).name)} had the week's lowest score`);
    [g.h, g.a].forEach(tid => { const rk = sc.findIndex(z => z[0] === tid) + 1; if (rk > 1 && rk < sc.length && sc.length > 3) callouts.push(rk <= sc.length / 2 ? `${esc(team(s, tid).name)}: ${ord(rk)}-highest score of the week` : `${esc(team(s, tid).name)}: ${ord(sc.length - rk + 1)}-lowest score of the week`);
      const stk = teamStreak(s, tid, g.p + 1); if (+stk.slice(1) >= 3) callouts.push(`${esc(team(s, tid).name)} ${stk[0] === 'W' ? 'has won' : 'has lost'} ${stk.slice(1)} in a row`); });
    if (g === close) callouts.push('Closest game of the week'); if (g === blow) callouts.push('Biggest blowout of the week');
    return `<div class="story">${gameCard(g, g.tier !== 'NONE' ? periodLabel(s, g.p, g.tier, g) : '')}<p>${t}</p>${callouts.length ? `<div class="pills">${callouts.map(c => pill(c)).join('')}</div>` : ''}</div>`;
  };
  // standings through this week (regular season)
  const tids = s.teams.map(t => t.id);
  const thru = tid => { const r = (x.tw[tid] || []).filter(z => z.wk <= p); return {w: r.filter(z => z.res === 'W').length, l: r.filter(z => z.res === 'L').length, t: r.filter(z => z.res === 'T').length, pf: r.reduce((a, z) => a + z.pts, 0), apW: r.reduce((a, z) => a + z.apW, 0), apL: r.reduce((a, z) => a + z.apL, 0)}; };
  const st = tids.map(t => [t, thru(t)]).sort((a, b) => (b[1].w + b[1].t / 2) - (a[1].w + a[1].t / 2) || b[1].pf - a[1].pf);
  const pw = x.power[p] || null;
  const nextP = Math.min(...(s.upcoming || []).map(u => u.p).concat(G.filter(g => g.s === s && g.p > p).map(g => g.p)));
  const nextGames = isFinite(nextP) ? (G.filter(g => g.s === s && g.p === nextP).map(g => ({p: g.p, h: g.h, a: g.a, tier: g.tier})).concat((s.upcoming || []).filter(u => u.p === nextP))) : [];
  const head = `${y} · ${periodLabel(s, p, tierOf(wg))}`, unit = weeksOf(s, p).length > 1 ? 'round' : 'week';   // two-week playoff rounds: totals for both weeks
  return `<div class="ph"><h1>Weekly recap</h1></div>
  <div class="row">${select('Season', S.slice().reverse().map(z => [`#/recap/${z.year}`, String(z.year)]), `#/recap/${y}`)}${select('Week', ps.map(q => [`#/recap/${y}/${q}`, periodLabel(s, q, tierOf(G.filter(g => g.s === s && g.p === q)))]), `#/recap/${y}/${p}`)}</div>
  <div class="row"><button type="button" class="btn go" onclick="openChat(${y}, ${p})">Group chat recap</button><button type="button" class="btn" onclick="shareGoat(${y}, ${p})">GOAT card</button><button type="button" class="btn" onclick="shareRoast(${y}, ${p})">Roast card</button></div>
  <div class="issue"><div class="tagline">${head}</div>
  <p class="lede">${hiT ? `${nm(hiT[0])} put up the ${unit}'s best score (${f2(hiT[1])}), ` : ''}${loT ? `while ${nm(loT[0])} brought up the rear (${f2(loT[1])}). ` : ''}${wg.length > 1 ? `The closest game was ${nm(close.h)} vs ${nm(close.a)}, decided by ${f2(close.margin)}${blow !== close ? `; the biggest blowout was a ${f2(blow.margin)}-point win for ${nm(blow.win === 'HOME' ? blow.h : blow.a)}${unit === 'round' ? ' (scores in this round cover both weeks)' : ''}` : ''}. ` : ''}${mvp ? `Player of the week: ${esc(pn(mvp[1][0]))} (${f2(mvp[1][2])} for ${esc(team(s, mvp[0]).name)}).` : ''}</p>
  ${mvp ? `<div class="mvp">${headshot(mvp[1][0], 64)}<div class="mvpn"><div class="k">Player of the ${unit}</div><b>${plink(mvp[1][0])}</b><div class="sub">${esc(team(s, mvp[0]).name)}</div>${mvp[1][4] ? `<div class="sub">${esc(mvp[1][4])}</div>` : ''}</div><span class="mvpv"><b>${f2(mvp[1][2])}</b><small>points</small></span></div>` : ''}
  ${weeklyAwards(s, p, L, wg)}
  ${sec('Matchup recaps', wg.map(story).join(''))}
  ${bestOfWeek(s, p, bt)}
  ${pickupsSection(s, p)}
  ${wg[0].reg ? `<div class="two">${sec(`Standings after week ${p}`, table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Record'}, {t: 'Points for'}], st.map(([t, r], i) => [i + 1, tchip(s, t), rec(r.w, r.l, r.t), f2(r.pf)]), {sort: false}))}
  ${pw ? sec('Power rankings', table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Score', def: 'Power score: 45% all-play win %, 25% win %, 30% scoring over the last three weeks.'}], pw.map(([t, v, tag], i) => [i + 1, pwChip(s, t, p, tag), f1(v)]), {sort: false}), 'Tap the i for commentary.') : ''}</div>
  ${sec('All-play standings', table([{t: '#'}, {t: 'Team', l: 1}, {t: 'All-play'}], st.slice().sort((a, b) => b[1].apW - a[1].apW).map(([t, r], i) => [i + 1, tchip(s, t), rec(r.apW, r.apL)]), {sort: false}))}` : ''}
  ${nextGames.length ? sec(`Next up: ${periodLabel(s, nextP, nextGames[0].tier)}`, `<div class="games">${nextGames.map(u => matchupPreview(s, u)).join('')}</div>`) : ''}
  </div>`;
};
