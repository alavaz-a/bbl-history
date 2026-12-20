// ================================================================ pages_h.js
// Perfect-lineup standings, Season Wrapped and the group-chat recap.

// The lineups a matchup period really had, one list per team. A two-week playoff round merges
// both weeks: a player who started one week and sat the other gets two lines (started, bench).
function weekLineups(s, p) {
  const wks = weeksOf(s, p);
  if (wks.length === 1) return s.lineups[wks[0]] || {};
  const out = {};
  wks.forEach(w => Object.entries(s.lineups[w] || {}).forEach(([tid, rows]) => rows.forEach(r => {
    const t = out[tid] = out[tid] || {}, k = r[0] + (isBench(r[1]) ? 'b' : 's'); const q = t[k] = t[k] || [r[0], r[1], 0, null, ''];
    q[2] += r[2] || 0; })));
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Object.values(v)]));
}
// the worst start/sit call on a team that week: a bench player who outscored a starter at his position
function benchMissOf(L, tid) {
  const rows = L[tid] || []; let best = null;
  rows.filter(r => r[1] === 20 && r[2] != null).forEach(b => rows.filter(r => !isBench(r[1]) && ppos(r[0]) === ppos(b[0]) && r[2] != null)
    .forEach(o => { const d = b[2] - o[2]; if (d > 0 && (!best || d > best.d)) best = {b, o, d}; }));
  return best;
}

// ================================================================ PERFECT-LINEUP STANDINGS
// Regular season, one row per team: the real record, the record if every team had started its best
// possible lineup every week, and the losses that the best lineup would have turned into wins.
function perfectRows(s) {
  const x = XS(s.year), out = [];
  s.teams.forEach(t => {
    const rows = (x.tw[t.id] || []).filter(r => r.opt != null); if (!rows.length) return;
    const q = {tid: t.id, m: t.owner, w: 0, l: 0, t: 0, rw: 0, rl: 0, rt: 0, left: 0, thrown: []};
    rows.forEach(r => {
      const o = (x.tw[r.opp] || []).find(z => z.wk === r.wk), oo = o && o.opt != null ? o.opt : r.oppPts;
      if (r.opt > oo) q.w++; else if (r.opt < oo) q.l++; else q.t++;
      if (r.res === 'W') q.rw++; else if (r.res === 'L') q.rl++; else q.rt++;
      q.left += Math.max(0, r.opt - r.pts);
      if (r.res === 'L' && r.opt > r.oppPts) q.thrown.push(r.wk);
    });
    q.d = q.w + q.t / 2 - q.rw - q.rt / 2;
    out.push(q);
  });
  return out;
}
const winsDiff = d => !d ? '<span class="sub">even</span>' : `<span class="${d > 0 ? 'pos' : 'negc'}">${sgn(d, Number.isInteger(d) ? 0 : 1)}</span>`;
function lineupWhatIf(s) {
  const R = perfectRows(s); if (!R.length) return '';
  R.sort((a, b) => (b.w + b.t / 2) - (a.w + a.t / 2) || a.left - b.left);
  const nm = q => `<b>${esc(team(s, q.tid).name)}</b>`;
  const thr = R.slice().sort((a, b) => b.thrown.length - a.thrown.length || b.left - a.left)[0], up = R.slice().sort((a, b) => b.d - a.d)[0], dn = R.slice().sort((a, b) => a.d - b.d)[0];
  const sloppy = R.slice().sort((a, b) => b.left - a.left)[0];
  let lede = '';
  if (thr.thrown.length) lede += `${nm(thr)} threw away the most: ${plural(thr.thrown.length, 'loss', 'losses')} (${thr.thrown.map(w => gameA(gameAt(s.year, w, thr.tid), 'wk ' + w)).join(', ')}) that the best lineup would have won. `;
  if (up.d > 0) lede += `With perfect lineups all round, ${nm(up)} gains the most (${rec(up.rw, up.rl, up.rt)} becomes ${rec(up.w, up.l, up.t)})`;
  if (dn.d < 0) lede += `${up.d > 0 ? ' and ' : ''}${nm(dn)} ${up.d > 0 ? 'loses' : 'Loses'} the most (${rec(dn.rw, dn.rl, dn.rt)} becomes ${rec(dn.w, dn.l, dn.t)})`;
  if (up.d > 0 || dn.d < 0) lede += '. ';
  lede += `${nm(sloppy)} left the most points on the bench: ${f2(sloppy.left)}.`;
  return sec('What if: perfect lineups', `<p class="lede">${lede}</p>` + table([{t: '#'}, {t: 'Team', l: 1}, {t: 'Real'}, {t: 'Perfect'}, {t: 'Change'}, {t: 'Left on bench'}, {t: 'Thrown away'}],
    R.map((q, i) => [i + 1, tchip(s, q.tid), rec(q.rw, q.rl, q.rt), `<b>${rec(q.w, q.l, q.t)}</b>`, {h: winsDiff(q.d), v: q.d}, {h: f2(q.left), v: q.left}, q.thrown.length]), {sort: false}),
    'Perfect = the record if every team, yours and your opponent\'s, had started its best possible lineup every week. Thrown away = losses where your best lineup would have beaten what the opponent really scored. Regular season only.');
}
// the same, added up per manager (all time or one season), for the History page
function lineupWhatIfAll(y = 'all') {
  const by = {};
  S.filter(s => inYear(y, s.year) && hasGames(s)).forEach(s => perfectRows(s).forEach(q => { const a = by[q.m] = by[q.m] || {w: 0, l: 0, t: 0, rw: 0, rl: 0, rt: 0, left: 0, thrown: 0, d: 0};
    ['w', 'l', 't', 'rw', 'rl', 'rt', 'left', 'd'].forEach(k => a[k] += q[k]); a.thrown += q.thrown.length; }));
  const rows = Object.entries(by).sort((a, b) => b[1].thrown - a[1].thrown || b[1].left - a[1].left);
  if (!rows.length) return '';
  return sec(`Perfect lineups${y === 'all' ? '' : ' · ' + y}`, table([{t: 'Manager', l: 1}, {t: 'Real'}, {t: 'Perfect'}, {t: 'Change'}, {t: 'Left on bench'}, {t: 'Thrown away'}],
    rows.map(([m, q]) => [mchip(m), rec(q.rw, q.rl, q.rt), rec(q.w, q.l, q.t), {h: winsDiff(q.d), v: q.d}, {h: f2(q.left), v: q.left}, q.thrown])),
    'Regular season. Perfect = the record if every team had started its best possible lineup every week. Thrown away = losses the best lineup would have won. Each season page has the team-by-team version.');
}

// ================================================================ SEASON WRAPPED
// One manager's season as a row of big swipeable cards: #/wrapped/year/manager
TITLES.wrapped = 'Season Wrapped';
function wrapGo(d) {   // counts cards, not pixels, so two quick taps move two cards
  const w = $('#wrap'); if (!w || w.children.length < 2) return;
  const step = w.children[1].offsetLeft - w.children[0].offsetLeft, now = Date.now();
  const from = w._t != null && now - w._at < 700 ? w._t : Math.round(w.scrollLeft / step);
  w._t = Math.max(0, Math.min(w.children.length - 1, from + d)); w._at = now;
  w.scrollTo({left: w._t * step, behavior: 'smooth'});
}
document.addEventListener('scroll', e => {
  const w = e.target; if (!w || w.id !== 'wrap') return;
  const i = Math.round(w.scrollLeft / Math.max(1, w.clientWidth));
  document.querySelectorAll('#wdots i').forEach((d, k) => d.classList.toggle('on', k === i));
  const c = $('#wcount'); if (c) c.textContent = `${i + 1} of ${w.children.length}`;
}, true);
PAGES.wrapped = (y, m) => {
  const seasons = S.slice().reverse().filter(hasGames);
  const s = seasons.find(z => z.year === +y) || seasons[0];
  if (!s) return `<div class="ph"><h1>Season Wrapped</h1></div>` + empty('Wrapped appears once a season has games.');
  y = s.year;
  const who = s.teams.map(t => t.owner).sort((a, b) => mname(a).localeCompare(mname(b)));
  if (!X.managers[m] && render.me && who.includes(render.me)) m = render.me;
  const pickS = select('Season', seasons.map(z => [`#/wrapped/${z.year}/${X.managers[m] ? m : 'all'}`, String(z.year)]), `#/wrapped/${y}/${X.managers[m] ? m : 'all'}`);
  const head = `<div class="ph"><h1>Season Wrapped</h1></div>`;
  const grid = `<div class="cards">${s.teams.slice().sort((a, b) => mname(a.owner).localeCompare(mname(b.owner))).map(t => `<a class="tcard" href="#/wrapped/${y}/${t.owner}">${tlogo(s, t.id, 48)}<div><b>${esc(mname(t.owner))}</b><div class="sub">${esc(t.name)} · ${rec(t.w, t.l, t.t)}</div></div></a>`).join('')}</div>`;
  if (!X.managers[m]) return head + `<div class="row">${pickS}</div><p class="lede">Each manager's ${y} season in a dozen swipeable cards: best week, worst week, MVP, luck, lineup crimes and more. Pick a manager.</p>${grid}`;
  const t = s.teams.find(q => q.owner === m);
  const pickM = select('Manager', who.map(k => [`#/wrapped/${y}/${k}`, mname(k)]).concat(t ? [] : [[`#/wrapped/${y}/${m}`, mname(m)]]), `#/wrapped/${y}/${m}`);
  if (!t) return head + `<div class="row">${pickS}${pickM}</div>` + empty(`${esc(mname(m))} did not have a team in ${y}.`) + grid;

  const x = XS(y), T = x.team[t.id] || {}, rows = x.tw[t.id] || [], n = s.teams.length, done = !!s.champ;
  const A = x.awards || {}, gr = x.grades[t.id] || {}, soFar = done ? '' : ' so far';
  const games = G.filter(g => g.s === s && (g.h === t.id || g.a === t.id));
  const slide = (k, big, d, cls = '') => `<section class="ws ${cls}"><div class="wk">${k}</div>${big}<div class="wd">${d}</div></section>`;
  const B = (v, c = '') => `<div class="wv ${c}">${v}</div>`, N = v => `<div class="wn">${v}</div>`;
  const out = [];

  // 1. cover
  out.push(slide(`${y} Season Wrapped`, `${tlogo(s, t.id, 96)}${N(esc(t.name))}`, `${esc(mname(m))}'s ${y}${done ? '' : ' so far'}. Swipe to relive it.`, 'cover'));
  // 2. record
  out.push(slide('The record', B(rec(t.w, t.l, t.t)), `${done ? `Finished <b>${ord(t.rank)}</b> of ${n}` : `Seed <b>${t.seed || '–'}</b> of ${n}`}. Against the whole league every week ${done ? 'it was' : 'it is'} <b>${rec(T.apW, T.apL, T.apT)}</b> (${ord(T.apRank)}-best all-play record).`));
  // 3. points
  const avgPf = s.teams.reduce((a, q) => a + q.pf, 0) / n, gp = t.w + t.l + t.t || 1;
  out.push(slide('Points scored' + soFar, B(f2(t.pf)), `${ord(T.pfRank)} most in the league, <b>${f2(t.pf / gp)}</b> a week. That is ${f2(Math.abs(t.pf - avgPf))} ${t.pf >= avgPf ? 'more' : 'fewer'} than the average team.`));
  // 4-5. best and worst week
  const byPts = rows.slice().sort((a, b) => b.pts - a.pts), wkLine = r => { const g = gameAt(y, r.wk, t.id);
    return `Week ${r.wk}: ${r.res === 'W' ? 'beat' : r.res === 'L' ? 'lost to' : 'tied'} ${esc(team(s, r.opp).name)}, ${f2(r.pts)}–${f2(r.oppPts)}. ${r.rank === 1 ? 'The top score' : r.rank === n ? 'The lowest score' : `The ${ord(r.rank)}-best score`} in the league that week.${g ? `<div class="row"><a class="btn" href="${gameLink(g)}">Box score →</a></div>` : ''}`; };
  if (byPts.length) out.push(slide('Best week', B(f2(byPts[0].pts), 'good'), wkLine(byPts[0])));
  if (byPts.length > 1) out.push(slide('Worst week', B(f2(byPts[byPts.length - 1].pts), 'bad'), wkLine(byPts[byPts.length - 1])));
  // 6. MVP
  const mine = Object.entries(x.players || {}).map(([pi, by]) => [+pi, by[t.id]]).filter(([, v]) => v);
  const mvp = mine.filter(([, v]) => v.st).sort((a, b) => b[1].pts - a[1].pts)[0];
  if (mvp) out.push(slide('Team MVP', `${headshot(mvp[0], 96)}${N(plink(mvp[0]))}`, `<b>${f2(mvp[1].pts)}</b> points in ${plural(mvp[1].st, 'start')}${mvp[1].best ? `. Best game: ${f2(mvp[1].best[0])} in week ${mvp[1].best[1]}` : ''}.`));
  // 7. draft
  if (gr.grade) out.push(slide('The draft', B(gr.grade), `Picks returned <b>${sgn(gr.value)}</b> points against what those draft slots usually give (${ord(gr.rank)} of ${n}).${gr.best ? ` Best pick: ${plink(gr.best[0])} (${sgn(gr.best[1], 0)}).` : ''}${gr.worst ? ` Worst: ${plink(gr.worst[0])} (${sgn(gr.worst[1], 0)}).` : ''}`));
  // 8. moves
  const tx = s.tx.map((z, i) => [z, x.tx[i] || {}]).filter(([z]) => z.team === t.id), pick = tx.filter(([z, v]) => z.add.length && v.gain > 0).sort((a, b) => b[1].gain - a[1].gain)[0];
  out.push(slide('Waivers and trades', B(T.txCount || 0), `${plural(T.txCount || 0, 'move')} worth <b>${sgn(T.txValue)}</b> points (${ord(T.mgrRank)} of ${n}).${pick ? ` Best pickup: ${plink(pick[0].add[0])} in week ${pick[0].wk}, good for ${f1(pick[1].gain)} points.` : (T.txCount ? ' No pickup really paid off.' : ' Never touched the waiver wire. Bold.')}`));
  // 9. luck
  out.push(slide('Luck', B(sgn(T.luck, 2), T.luck > 0 ? 'good' : T.luck < 0 ? 'bad' : ''), `Wins above what the scores earned. Those scores were worth about <b>${f1(T.expW)}</b> wins and the schedule gave ${t.w}. ${Math.abs(T.luck) < 0.75 ? 'About what was deserved.' : T.luck > 0 ? 'The schedule was kind.' : 'Robbed by the schedule.'} ${ord(T.luckRank)} of ${n} in luck; opponents averaged ${f2(T.sos)} (${ord(T.sosRank)}-toughest schedule).`));
  // 10. lineups
  const P = perfectRows(s).find(q => q.tid === t.id), benchKing = mine.filter(([, v]) => v.bench > 0).sort((a, b) => b[1].bench - a[1].bench)[0];
  out.push(slide('Setting lineups', B(pc(T.coach)), `of the best possible score made it into the lineup (${ord(T.coachRank)} of ${n}). <b>${f2(T.optMissed)}</b> points were left on the bench${P && P.thrown.length ? `, and ${plural(P.thrown.length, 'loss', 'losses')} would have been ${P.thrown.length === 1 ? 'a win' : 'wins'} with the right lineup` : ''}.${T.perfect ? ` ${plural(T.perfect, 'perfect week')}.` : ''}${benchKing ? ` Most points while benched: ${esc(pn(benchKing[0]))} (${f2(benchKing[1].bench)}).` : ''}`));
  // 11. biggest win, worst loss
  const res = games.map(g => { const me = g.h === t.id; return {g, d: (me ? g.hs - g.as : g.as - g.hs), opp: me ? g.a : g.h, ms: me ? g.hs : g.as, os: me ? g.as : g.hs}; });
  const bw = res.filter(r => r.d > 0).sort((a, b) => b.d - a.d)[0], bl = res.filter(r => r.d < 0).sort((a, b) => a.d - b.d)[0];
  const gl = (label, r) => r ? `<a class="li gl" href="${gameLink(r.g)}"><span class="k">${label}</span><span>${esc(mname(mgrOf(s, r.opp)))}, ${r.g.reg ? 'wk ' + r.g.p : periodLabel(s, r.g.p, r.g.tier, r.g)}: <b>${f2(r.ms)}–${f2(r.os)}</b></span></a>` : '';
  if (bw || bl) out.push(slide('Highs and lows', B(bw ? sgn(bw.d, 2) : sgn(bl.d, 2), bw ? 'good' : 'bad'), `${bw ? 'The biggest win of the season.' : 'The worst loss of the season.'}<div class="list">${gl('Biggest win', bw)}${gl('Worst loss', bl)}</div>`));
  // 12. badges
  const bs = X.badges.flatMap(b => b.earned.filter(e => e.y === y && e.m === m).map(() => b)), good = bs.filter(b => b.kind === 'good').length;
  if (bs.length) out.push(slide('Badges', B(bs.length), `${plural(good, 'achievement')} and ${plural(bs.length - good, 'blunder')}.<div class="pills">${[...new Set(bs)].slice(0, 8).map(b => `<span class="pill ${b.kind}">${bicon(b.kind)} ${esc(b.name)}</span>`).join('')}</div><div class="row"><a class="btn" href="#/badges/${m}/good/${y}">Trophy case →</a></div>`));
  // 13. the finish
  const place = done ? (A.champ === t.id ? ['Champion', medal(1)] : A.second === t.id ? ['Runner-up', medal(2)] : A.third === t.id ? ['Third place', medal(3)] : A.last === t.id ? ['Fantasy Loser', skull()] : [ord(t.rank) + ' place', '']) : null;
  const od = (x.odds || {})[t.id], last = done && A.last === t.id;
  const fin = done ? `${place[1]}${N(place[0])}` : N(`Seed ${t.seed || '–'}`);
  const finD = done ? (last ? `Last of ${n}.${punishment(y) ? ` The punishment: ${esc(punishment(y))}.` : ''}` : A.champ === t.id ? `${y} league champion. Nothing more to say.` : `${ord(t.rank)} of ${n} when it was all over.`)
    : `The season is still going.${od && od.title ? ` Title chance right now: <b>${Math.round(od.title)}%</b>.` : s.regDone && t.seed > s.playoffTeams ? ' Playing in the Toilet Bowl.' : ''}`;
  out.push(slide(done ? 'The finish' : 'Where it stands', fin, `${finD}<div class="row"><button type="button" class="btn go" onclick="shareManager('${m}', ${y})">Share as a picture</button><a class="btn" href="#/team/${y}/${t.id}">Team page →</a></div>`, last ? 'lose' : done && A.champ === t.id ? 'win' : ''));

  return head + `<div class="row">${pickS}${pickM}</div>
  <div class="wrap" id="wrap">${out.join('')}</div>
  <div class="wnav"><button type="button" class="btn" onclick="wrapGo(-1)" aria-label="Previous card">←</button><span><span class="wdots" id="wdots">${out.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</span><span class="sub" id="wcount">1 of ${out.length}</span></span><button type="button" class="btn" onclick="wrapGo(1)" aria-label="Next card">→</button></div>
  <p class="note">Swipe sideways or use the arrows (on a computer, the arrow keys work too). ${done ? '' : 'The season is not over, so these numbers will keep changing. '}Regular-season numbers unless a card says otherwise.</p>
  ${sec(`Everyone's ${y} Wrapped`, grid)}`;
};

// ================================================================ GROUP-CHAT RECAP
// A week's results as trash talk to paste into the league's group chat. The owner asked for it
// loud, crude and funny (2026-12-17). Jokes are picked by a seeded shuffle, so "Spin again"
// gives new ones and the same spin always reads the same.
function chatRng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const CHAT = {
  intro: [
    'ALRIGHT LISTEN UP, DEGENERATES. {label} is in the books and several of you should be ashamed of yourselves.',
    'GOOD MORNING TO EVERYONE EXCEPT {low}. Here is your {label} recap.',
    'WHAT a week of football, and by that I mean a few of you got your shit pushed in. LET\'S GO.',
    '{label} HAPPENED. Some of you won. Most of you embarrassed your entire bloodline.',
    '{label} RECAP, brought to you by bad decisions, worse lineups and whatever the hell {low} was doing.',
    'WE ARE LIVE. {label} was beautiful, disgusting football and I have notes on ALL of you.',
  ],
  blowout: [
    '{W} took {L} behind the woodshed, {S}. That was not a game, that was a crime scene.',
    '{W} {S} {L}. Somebody check on {L}, that roster got folded like a lawn chair.',
    '{W} beat the brakes off {L}, {S}. A {M}-point ass-whooping. {L}, delete the app.',
    '{L} got absolutely railed by {W}, {S}. No lube, no mercy, no points.',
    '{W} hung {ws} on {L} and did not even say sorry. {S}. Disgusting. We love it.',
    '{S}. {W} rode {L} like a rented mule for four quarters.',
    '{L} showed up to a gunfight with a pool noodle. {W} wins {S}, and it was not that close.',
    '{W} just pantsed {L} in front of the whole league. {S}. A {M}-point public humiliation.',
  ],
  close: [
    '{W} squeaked past {L} by {M}. {S}. {L} is going to be sick about this until August.',
    '{W} {S} {L}. Decided by {M}. {L} lost by a kicker\'s fart.',
    '{L} lost by {M} fucking points. {S}. That one is going to sting in the shower.',
    '{W} survives {L} by {M}. Ugly as hell, counts the same. {S}.',
    '{S}. {W} wins by {M} and {L} is currently staring at a wall.',
    '{W} by {M} over {L}. {S}. One garbage-time catch from disaster and {W} will still talk shit all week.',
  ],
  normal: [
    '{W} handled {L}, {S}. Nothing fancy, just a clean professional ass-kicking.',
    '{W} over {L}, {S}. {L} had a plan and the plan was dogshit.',
    '{L} loses to {W}, {S}. Thoughts and prayers. Mostly laughing, though.',
    '{W} {S} {L}. {L} got worked like a part-time job.',
    '{W} put {L} in a headlock and never let go. {S}.',
    '{W} beats {L}, {S}. Somewhere {L}\'s draft board is crying into a beer.',
    '{S}, {W} over {L}. {L} brought a participation trophy to a knife fight.',
    '{W} smacked {L} around a little, {S}. Not a murder, just a firm spanking.',
  ],
  tie: ['{W} and {L} TIED at {ws}. A tie. Kissing your cousin, both of you. Get out of my sight.'],
  high: [
    'BIG DICK ENERGY AWARD: {N} with {P}. Absolute unit of a week.',
    'TOP DOG: {N} dropped {P} and is walking around like they invented football.',
    'KING SHIT OF THE WEEK: {N}, {P} points. Everybody else was playing for second.',
    'HIGH SCORE: {N} with {P}. Insufferable for the next seven days, and honestly, earned.',
  ],
  low: [
    'LIMP NOODLE AWARD: {N} with {P}. That is a bye week with extra steps.',
    'SHIT THE BED AWARD: {N}, {P} points. Wash the sheets.',
    'TRASH CAN OF THE WEEK: {N} put up {P}. Did you set that lineup from a porta-potty?',
    'LOW SCORE: {N} scored {P}. That is not a fantasy team, that is a cry for help.',
    'SOFTEST WEEK IN THE LEAGUE: {N}, {P}. My grandmother\'s bridge club scores more.',
  ],
  mvp: [
    'STUD OF THE WEEK: {PL} went off for {P} for {N}. Carried that roster like a drunk friend at closing time.',
    '{PL} hung {P} for {N}. Buy that man a steak.',
    'PLAYER OF THE WEEK: {PL}, {P} points. {N} did nothing to deserve it.',
  ],
  bench: [
    'GALAXY BRAIN: {N} left {B} ({bp}) on the bench to start {O} ({op}). Coaching malpractice. Fire yourself.',
    '{N} benched {B} ({bp}) for {O} ({op}). Buddy. BUDDY. What are we doing.',
    'START/SIT FELONY: {N} sat {B} ({bp}) and rolled with {O} ({op}). Straight to jail.',
    '{N} looked at {B} ({bp}), looked at {O} ({op}), and chose violence against their own team.',
  ],
  benchCost: [' AND LOST BY {M}. That one cost the damn game.', ' Lost by {M}, by the way. Sleep well.'],
  lstreak: [
    '{N} has now lost {K} straight. The tank is real and it smells.',
    '{K} losses in a row for {N}. At this point it is a lifestyle.',
    '{N}: {K} straight Ls. Somebody stage an intervention.',
  ],
  wstreak: [
    '{N} has won {K} in a row and will not shut the fuck up about it.',
    '{K} straight wins for {N}. Enjoy it, the football gods are petty.',
  ],
  next: ['ESPN has been wrong about everything since 2009, so who knows.', 'Vegas would not touch these lines with a ten-foot pole.', 'Bet accordingly, which is to say badly.', 'Lock it in, clowns.'],
  champ: ['👑 {N} IS YOUR {Y} CHAMPION. Bow down, peasants.', '👑 {N} WINS THE WHOLE DAMN THING. {Y} CHAMPION. Everybody else can kiss the ring.'],
  loser: ['💀 And {N} finishes DEAD LAST. {PUN} Pay up.', '💀 {N} is your {Y} Fantasy Loser. {PUN} No refunds, no excuses.'],
  punish: ['Reminder: last place gets the punishment ({PUN}). Somebody in this chat is already sweating.', 'And do not forget what last place owes: {PUN}. Clench up.'],
  beltChange: ['THE BELT HAS A NEW OWNER. {N} ripped it off {O} and is not giving it back.', 'AND NEW! {N} takes the championship belt from {O}. {O} can go cry in the car.'],
  beltDefend: ['{N} still has the belt. {O} had a title shot and shit the bed.', 'AND STILL! {N} keeps the belt. {O} got a shot and whiffed.'],
  outro: [
    'That is the show. Hydrate, set your lineups and stop starting injured guys, you animals.',
    'See you degenerates next week.',
    'Set your damn lineups.',
    'That is all. Go touch grass, then go touch the waiver wire.',
    'Class dismissed. Try to suck less.',
  ],
};
function chatText(y, p, spin = 0) {
  const s = SY(y), wg = s ? G.filter(g => g.s === s && g.p === +p) : []; if (!wg.length) return '';
  p = +p;
  const rnd = chatRng(s.year * 1000 + p * 17 + 1), bag = {};
  const pick = k => { if (!bag[k] || !bag[k].length) { const a = CHAT[k].slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    // each spin starts one further along the shuffled list, so every line changes until the jokes run out
    const r = spin % a.length; bag[k] = a.slice(r).concat(a.slice(0, r)); } return bag[k].pop(); };
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : '');
  const nm = tid => mname(mgrOf(s, tid)), L = weekLineups(s, p);
  const label = (wg[0].reg ? 'Week ' + p : periodLabel(s, p, 'WINNERS_BRACKET')).toUpperCase();
  const sc = wg.flatMap(g => [[g.h, g.hs, g], [g.a, g.as, g]]).sort((a, b) => b[1] - a[1]), hi = sc[0], lo = sc[sc.length - 1];
  const order = {WINNERS_BRACKET: 0, WINNERS_CONSOLATION_LADDER: 1, LOSERS_CONSOLATION_LADDER: 2, NONE: 0};
  const lines = [`🏈 BBL ${s.year} ${label} RECAP 🏈`, '', fill(pick('intro'), {label, low: nm(lo[0])}), ''];
  // crown the champion and name the Fantasy Loser once the season is over
  const A = XS(s.year).awards || {};
  if (s.champ && p === s.finalPeriod) {
    if (A.champ != null) lines.push(fill(pick('champ'), {N: nm(A.champ).toUpperCase(), Y: s.year}));
    if (A.last != null) lines.push(fill(pick('loser'), {N: nm(A.last).toUpperCase(), Y: s.year, PUN: punishment(s.year) ? `That means ${punishment(s.year)}.` : 'You know what you owe.'}));
    lines.push('');
  }
  wg.slice().sort((a, b) => (order[a.tier] || 0) - (order[b.tier] || 0) || b.margin - a.margin).forEach(g => {
    const tie = g.win === 'TIE', wT = g.win === 'AWAY' ? g.a : g.h, lT = wT === g.h ? g.a : g.h, ws = wT === g.h ? g.hs : g.as, ls = wT === g.h ? g.as : g.hs;
    const perWk = g.margin / weeksOf(s, g.p).length, kind = tie ? 'tie' : perWk >= 30 ? 'blowout' : perWk < 6 ? 'close' : 'normal';
    const tag = g.reg ? '' : `[${periodLabel(s, g.p, g.tier, g)}] `;
    lines.push('• ' + tag + fill(pick(kind), {W: nm(wT), L: nm(lT), S: `${f2(ws)}–${f2(ls)}`, M: f2(g.margin), ws: f2(ws), ls: f2(ls)}));
  });
  lines.push('');
  lines.push('🔥 ' + fill(pick('high'), {N: nm(hi[0]), P: f2(hi[1])}));
  if (lo[0] !== hi[0]) lines.push('💩 ' + fill(pick('low'), {N: nm(lo[0]), P: f2(lo[1])}));
  const st = wg.flatMap(g => [g.h, g.a]).flatMap(t => (L[t] || []).filter(r => !isBench(r[1]) && r[2] != null).map(r => [t, r])).sort((a, b) => b[1][2] - a[1][2])[0];
  if (st) lines.push('⭐ ' + fill(pick('mvp'), {PL: pn(st[1][0]), P: f2(st[1][2]), N: nm(st[0])}));
  const bm = wg.flatMap(g => [g.h, g.a]).map(t => [t, benchMissOf(L, t)]).filter(z => z[1]).sort((a, b) => b[1].d - a[1].d)[0];
  if (bm) { const g = wg.find(z => z.h === bm[0] || z.a === bm[0]), lost = g.win !== 'TIE' && (g.win === 'HOME') !== (g.h === bm[0]);
    lines.push('🧠 ' + fill(pick('bench'), {N: nm(bm[0]), B: pn(bm[1].b[0]), bp: f2(bm[1].b[2]), O: pn(bm[1].o[0]), op: f2(bm[1].o[2])}) + (lost && bm[1].d > g.margin ? fill(pick('benchCost'), {M: f2(g.margin)}) : '')); }
  const streaks = wg.flatMap(g => [g.h, g.a]).map(t => [t, teamStreak(s, t, p + 1)]).filter(z => +z[1].slice(1) >= 3).sort((a, b) => +b[1].slice(1) - +a[1].slice(1));
  const ls = streaks.find(z => z[1][0] === 'L'), wsk = streaks.find(z => z[1][0] === 'W');
  if (ls) lines.push('📉 ' + fill(pick('lstreak'), {N: nm(ls[0]), K: ls[1].slice(1)}));
  if (wsk) lines.push('📈 ' + fill(pick('wstreak'), {N: nm(wsk[0]), K: wsk[1].slice(1)}));
  const be = beltData().events.find(e => e.y === s.year && e.p === p);
  if (be && be.type !== 'start') lines.push('🥊 ' + fill(pick(be.type === 'change' ? 'beltChange' : 'beltDefend'), {N: mname(be.m), O: mname(be.opp)}));
  // what is next
  const ups = (s.upcoming || []).filter(u => u.p > p), nextP = ups.length ? Math.min(...ups.map(u => u.p)) : null, next = ups.filter(u => u.p === nextP);
  if (next.length) {
    lines.push('', `NEXT UP (${periodLabel(s, nextP, next[0].tier).toUpperCase()}):`);
    next.forEach(u => { const wc = winChance(u.hp, u.ap), fav = u.hp != null && u.ap != null ? (u.hp >= u.ap ? u.h : u.a) : null;
      lines.push(`• ${u.tier && u.tier !== 'NONE' ? `[${periodLabel(s, u.p, u.tier, u)}] ` : ''}${nm(u.h)} vs ${nm(u.a)}${fav != null ? `: ESPN likes ${nm(fav)} by ${f2(Math.abs(u.hp - u.ap))}${wc != null ? ` (${Math.round(100 * Math.max(wc, 1 - wc))}%)` : ''}` : ''}`); });
    lines.push(pick('next'));
    if (!s.champ && s.regDone && punishment(s.year)) lines.push(fill(pick('punish'), {PUN: punishment(s.year)}));
  }
  lines.push('', pick('outro'), 'Receipts: bblflhistory.com');
  return lines.join('\n');
}
let _chat = null;
function openChat(y, p, spin = 0) {
  const t = chatText(y, p, spin); if (!t) return;
  _chat = {y, p, spin};
  $('#chattext').textContent = t; $('#chattext').scrollTop = 0;
  const go = $('#chatsend'); go.hidden = !navigator.share;
  document.body.classList.add('chatting');
}
function closeChat() { document.body.classList.remove('chatting'); }
function spinChat() { if (_chat) openChat(_chat.y, _chat.p, _chat.spin + 1); }
function sendChat() { navigator.share({text: $('#chattext').textContent}).catch(() => {}); }
async function copyChat() {
  const t = $('#chattext').textContent, b = $('#chatcopy'); let ok = false;
  try { await navigator.clipboard.writeText(t); ok = true; }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); }
  b.textContent = ok ? 'Copied' : 'Press and hold the text to copy'; setTimeout(() => { b.textContent = 'Copy'; }, 2000);
}
