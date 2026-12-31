// ================================================================ pages_k.js
// Scouting report: a team's rating at every position, its strengths and weaknesses, and (while
// the season is being played) suggested moves. #/report/year/team
//
// Rating: starters' points per week at the position against the other teams that season, as a
// 1-99 number where 50 is the league average (50 + 20 for each standard deviation).
const RPOS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
const rateWord = r => r >= 70 ? ['Elite', 'good'] : r >= 58 ? ['Strong', 'good'] : r > 42 ? ['Average', ''] : r > 30 ? ['Weak', 'bad'] : ['Liability', 'bad'];
const _scout = {};
function scoutData(s) {
  if (_scout[s.year]) return _scout[s.year];
  const x = XS(s.year), out = {}, tids = s.teams.map(t => t.id).filter(t => x.posRoom && x.posRoom[t] && (x.tw[t] || []).length);
  const per = {}; tids.forEach(t => { const n = x.tw[t].length; per[t] = {}; RPOS.forEach(p => { per[t][p] = (x.posRoom[t][p] || 0) / n; }); per[t].ALL = x.tw[t].reduce((a, r) => a + r.pts, 0) / n; });
  RPOS.concat('ALL').forEach(p => {
    const v = tids.map(t => per[t][p]), mean = v.reduce((a, b) => a + b, 0) / (v.length || 1), sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length || 1)) || 1;
    const order = tids.slice().sort((a, b) => per[b][p] - per[a][p]);
    tids.forEach(t => { (out[t] = out[t] || {})[p] = {ppw: per[t][p], avg: mean, rank: order.indexOf(t) + 1, rating: Math.max(1, Math.min(99, Math.round(50 + 20 * (per[t][p] - mean) / sd)))}; });
  });
  // the last three regular-season weeks, per position
  tids.forEach(t => { const last = x.tw[t].slice(-3); RPOS.forEach(p => { out[t][p].recent = last.length ? last.reduce((a, r) => a + ((r.pos || {})[p] || 0), 0) / last.length : null; }); });
  return _scout[s.year] = {by: out, n: tids.length};
}
const ratePill = r => { const [w, c] = rateWord(r); return `<span class="pill ${c}">${w}</span>`; };
// a player's average over their last few weeks played that season (started or benched; weeks on IR, or with no stat line and no points, are not games)
function recentAvg(s, pi, n = 4) { const w = (playerWeeks()[pi] || []).filter(z => z.s === s && z.pts != null && z.slot !== 21 && (z.pts || z.line)).slice(-n); return w.length ? w.reduce((a, z) => a + z.pts, 0) / w.length : null; }
// short strip for the team page
function scoutStrip(s, tid) {
  const D = scoutData(s).by[tid]; if (!D) return '';
  return sec(`Scouting report <a class="more" href="#/report/${s.year}/${tid}">Full report →</a>`, `<div class="rts">${RPOS.map(p => { const z = D[p], [, c] = rateWord(z.rating); return `<a class="rt ${c}" href="#/report/${s.year}/${tid}"><span class="k">${p}</span><b>${z.rating}</b><span class="sub">${ord(z.rank)}</span></a>`; }).join('')}</div>`,
    'Rating at each position from starters\' points per week. 50 is the league average; the small number is the league rank.');
}
TITLES.report = 'Scouting report';
PAGES.report = (y, tid) => {
  const seasons = S.slice().reverse().filter(hasGames), s = seasons.find(z => z.year === +y) || seasons[0];
  const head0 = `<div class="ph"><h1>Scouting report</h1></div>`;
  if (!s) return head0 + empty('Scouting reports start after the first week of games.');
  y = s.year; const SD = scoutData(s), mineT = s.teams.find(t => t.owner === render.me);
  const pickS = select('Season', seasons.map(z => [`#/report/${z.year}`, String(z.year)]), `#/report/${y}`);
  const grid = `<div class="cards">${s.teams.slice().sort((a, b) => a.name.localeCompare(b.name)).map(t => `<a class="tcard" href="#/report/${y}/${t.id}">${tlogo(s, t.id, 48)}<div><b>${esc(t.name)}</b><div class="sub">${esc(mname(t.owner))} · ${rec(t.w, t.l, t.t)}</div></div></a>`).join('')}</div>`;
  if (!SD.by[+tid] && mineT && SD.by[mineT.id] && tid == null) tid = mineT.id;
  if (!SD.by[+tid]) return head0 + `<div class="row">${pickS}</div><p class="lede">Every team's rating at each position, where it is strong and weak, and what to do about it. Pick a team.</p>${grid}`;
  tid = +tid;
  const t = team(s, tid), x = XS(y), D = SD.by[tid], n = SD.n, live = !s.champ && s === latest;
  const pickT = select('Team', s.teams.slice().sort((a, b) => a.name.localeCompare(b.name)).map(z => [`#/report/${y}/${z.id}`, z.name]), `#/report/${y}/${tid}`);
  const sorted = RPOS.slice().sort((a, b) => D[b].rating - D[a].rating), strong = sorted.filter(p => D[p].rating >= 58).slice(0, 2), weak = sorted.slice().reverse().filter(p => D[p].rating <= 42).slice(0, 2);
  // who did the work at each position (regular-season starts for this team)
  const mine = Object.entries(x.players || {}).map(([pi, by]) => [+pi, by[tid]]).filter(([, v]) => v);
  // While the season is being played only players still on the roster are named (a kicker dropped in October is
  // not "carrying" anything), and a one-week fill-in is never named when a regular is there to name.
  const onNow = new Set((s.rosters[tid] || []).map(r => r[0]));
  const starters = p => { const all = mine.filter(([pi, v]) => ppos(pi) === p && v.st && (!live || onNow.has(pi))).sort((a, b) => b[1].pts - a[1].pts), reg = all.filter(([, v]) => v.st >= 3); return reg.length ? reg : all; };
  const who = (p, good) => { const a = starters(p), fmt = z => z.slice(0, 2).map(([pi, v]) => `${plink(pi)} (${f2(v.pts / v.st)} a start)`).join(', ');
    const tot = mine.filter(([pi, v]) => ppos(pi) === p && v.st).reduce((n, [, v]) => n + v.pts, 0), cur = a.reduce((n, [, v]) => n + v.pts, 0);
    if (live && tot > 0 && cur < tot / 2) return `Most of those points came from players who have since left the team.${a.length ? ` On the roster now: ${fmt(a)}.` : ''}`;
    return `${good ? 'Carried by' : 'Mostly'} ${a.length ? fmt(a) : 'nobody in particular'}.`; };
  const list = (ps, good) => ps.length ? `<div class="list">${ps.map(p => `<div class="li blk"><span><b>${p === 'D/ST' ? 'Defense' : p === 'K' ? 'Kicker' : posName(p)}</b> ${ratePill(D[p].rating)} <span class="sub">${ord(D[p].rank)} of ${n} · ${f2(D[p].ppw)} a week, league average ${f2(D[p].avg)}</span></span><span class="fv">${who(p, good)}</span></div>`).join('')}</div>` : empty(good ? 'No position clearly above the league average.' : 'No position clearly below the league average.');
  const lede = `${esc(t.name)} ${s.champ ? 'was' : 'is'} ${strong.length ? `strongest at <b>${strong.join(' and ')}</b>` : 'about average everywhere'}${weak.length ? `${strong.length ? ' and' : ','} weakest at <b>${weak.join(' and ')}</b>` : ''}. As a whole lineup: <b>${D.ALL.rating}</b> (${ord(D.ALL.rank)} of ${n} in points per week).`;
  const trend = z => z.recent == null ? '–' : `${f2(z.recent)} ${z.recent - z.ppw > 1.5 ? '<span class="pos">▲</span>' : z.recent - z.ppw < -1.5 ? '<span class="negc">▼</span>' : ''}`;
  const ratings = table([{t: 'Position', l: 1}, {t: 'Rating', def: 'Scouting rating 1–99 from starters\' points per week; 50 = league average.'}, {t: '', l: 1}, {t: 'Rank'}, {t: 'Points a week'}, {t: 'League avg'}, {t: 'Last 3 weeks'}],
    RPOS.map(p => { const z = D[p]; return [`<b>${p}</b>`, {h: `<b class="rtn">${z.rating}</b>`, v: z.rating}, ratePill(z.rating), {h: ord(z.rank), v: z.rank}, f2(z.ppw), f2(z.avg), {h: trend(z), v: z.recent || 0}]; }), {stack: false});

  // ---- suggested moves: only while the season is being played, from the current roster
  let moves = '';
  if (live) {
    const roster = (s.rosters[tid] || []).map(r => ({pi: r[0], slot: r[1], pos: ppos(r[0]), ra: recentAvg(s, r[0]), inj: ((s.espn || {})[r[0]] || [])[0]})), items = [];
    const st = roster.filter(r => !isBench(r.slot)), bn = roster.filter(r => r.slot === 20), ok = r => !INJ[r.inj];   // only ESPN's real injury tags count; ACTIVE, NORMAL and blanks are healthy
    const fits = (b, a) => b.pos === a.pos || (a.slot === 23 && ['RB', 'WR', 'TE'].includes(b.pos));
    // 1. starters who are hurt
    st.filter(r => !ok(r)).forEach(r => { const sub = bn.filter(b => fits(b, r) && ok(b) && b.ra != null).sort((a, b) => b.ra - a.ra)[0];
      items.push(['alert', 'bad', `${plink(r.pi)} is listed ${esc((INJ[r.inj] || [0, r.inj.toLowerCase()])[1].toLowerCase())}`, sub ? `Have ${plink(sub.pi)} ready (${f2(sub.ra)} a week lately).` : `Nobody healthy on the bench plays ${esc(r.pos)}: find cover.`]); });
    // 2. bench players outscoring a starter lately
    const swaps = []; bn.filter(b => ok(b) && b.ra != null).forEach(b => st.filter(a => fits(b, a) && a.ra != null && b.ra - a.ra >= 2).forEach(a => swaps.push({b, a, d: b.ra - a.ra})));
    const usedB = new Set(), usedA = new Set();
    swaps.sort((p, q) => q.d - p.d).forEach(z => { if (usedB.has(z.b.pi) || usedA.has(z.a.pi) || usedB.size >= 3) return; usedB.add(z.b.pi); usedA.add(z.a.pi);
      items.push(['swap', 'good', `Start ${plink(z.b.pi)} over ${plink(z.a.pi)}`, `Over their last four games ${esc(pn(z.b.pi))} has averaged ${f2(z.b.ra)} and ${esc(pn(z.a.pi))} ${f2(z.a.ra)}.`]); });
    // 3. the weakest regular at each weak position, and who on other teams' benches would fix it
    const dl = s.info && s.info.trade && s.info.trade.deadline, past = dl && dl < Date.now();
    weak.slice(0, 2).forEach(p => {
      const cur = st.filter(r => r.pos === p && r.ra != null).sort((a, b) => a.ra - b.ra)[0];
      const targets = s.teams.filter(o => o.id !== tid && SD.by[o.id]).flatMap(o => (s.rosters[o.id] || []).filter(r => r[1] === 20 && ppos(r[0]) === p).map(r => ({o, pi: r[0], ra: recentAvg(s, r[0]), inj: ((s.espn || {})[r[0]] || [])[0]})))
        .filter(z => { const u = ((x.players || {})[z.pi] || {})[z.o.id]; return !u || u.st < u.wk / 2; })   // real bench players only, not a regular who is sitting this week
        .filter(z => z.ra != null && !INJ[z.inj] && (!cur || z.ra > cur.ra + 1)).sort((a, b) => b.ra - a.ra).slice(0, 3);
      const give = strong.length ? bn.filter(b => b.pos === strong[0] && b.ra != null && ok(b)).sort((a, b) => b.ra - a.ra)[0] : null;
      // the season's weak spot may already be fixed: the current starter is beating the league's usual starter there
      const usual = D[p].avg / (s.slots[p] || 1);
      if (cur && cur.ra >= usual) { items.push(['award', '', `${esc(p)} looks fixed`, `It has been a weak spot over the season, but ${plink(cur.pi)} has averaged ${f2(cur.ra)} lately against a league average of ${f2(usual)} per starter. No move needed.`]); return; }
      if (cur || targets.length) items.push(['target', '', `Upgrade at ${esc(p)}${cur ? `: replace ${plink(cur.pi)}` : ''}`,
        `${cur ? `${esc(pn(cur.pi))} is the weakest regular there (${f2(cur.ra)} a week lately). ` : ''}${targets.length ? `Sitting on other benches: ${targets.map(z => `${plink(z.pi)} (${f2(z.ra)}, ${esc(mname(z.o.owner))})`).join(', ')}.` : 'Nobody on another bench is clearly better right now, so look at the waiver wire on ESPN.'}${give && targets.length ? ` ${esc(pn(give.pi))} (${f2(give.ra)}) is spare depth at ${esc(give.pos)} to offer.` : ''}${targets.length && past ? ` The trade deadline has passed, so this is one for next season.` : ''}`]);
    });
    // 4. dead weight on the bench
    const dead = bn.filter(b => !mine.some(([pi, v]) => pi === b.pi && v.st) && (b.ra == null || b.ra < 4)).sort((a, b) => (a.ra || 0) - (b.ra || 0)).slice(0, 2);
    if (dead.length) items.push(['list', '', 'Roster spots to free up', `${dead.map(b => `${plink(b.pi)} (${b.ra == null ? 'no points' : f2(b.ra) + ' a week'}, never started)`).join(' and ')} ${dead.length === 1 ? 'is' : 'are'} not helping.`]);
    moves = sec('Suggested moves', items.length ? `<div class="awards">${items.map(([icn, cls, k, d]) => `<div class="award ${cls === 'bad' ? 'lose' : ''}">${ic(icn)}<div><b>${k}</b><div class="sub">${d}</div></div></div>`).join('')}</div>` : empty('Nothing obvious: the best players are in the lineup and nobody is hurt.'),
      'From the roster at the last update. "Lately" is a player\'s last four games. Free agents are not included: the site only knows players who have been on a league roster, so check the waiver wire on ESPN.');
  }
  return head0 + `<div class="row">${pickS}${pickT}</div>
  <a class="award mine" href="#/team/${y}/${tid}">${tlogo(s, tid, 44)}<div><div class="k">${esc(mname(t.owner))} · ${y}</div><b>${esc(t.name)}</b><div class="sub">${rec(t.w, t.l, t.t)} · ${s.champ ? ord(t.rank) + ' place' : 'seed ' + (t.seed || '–')}</div></div></a>
  <p class="lede">${lede}</p>
  ${sec('Position ratings', ratings, 'Rating: starters\' points per week at the position against the rest of the league. 50 is average, 70 or more is elite, 30 or less is a liability. Regular season.')}
  <div class="two">${sec('Strengths', list(strong, true))}${sec('Weaknesses', list(weak, false))}</div>
  ${moves}
  ${sec(`Other ${y} teams`, grid)}`;
};
