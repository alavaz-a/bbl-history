// ================================================================ RIVALRIES: every pair of managers, ranked by how much beef there is
// Beef meter (0-100), from the head-to-head games (playoffs included):
//   meetings 30 (8 or more = full), balance 25 (an even series = full), close games 15 (average margin
//   per week near 0 = full, 40+ = none), playoff meetings 15 (2+ = full), series lead changes 10 (3+ = full),
//   met this season 5.
const RIV_A = ['Grudge', 'Beef', 'Bad Blood', 'Petty', 'Spite', 'Salt', 'Smoke', 'Vendetta', 'Hate', 'Feud', 'Sour Grapes', 'Trash Talk'];
const RIV_B = ['Bowl', 'Cup', 'Classic', 'Showdown', 'Series', 'Derby', 'Brawl', 'Invitational', 'Throwdown', 'Rumble'];
const hashStr = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);   // a fixed number from a text, for the names
const rivKey = (a, b) => a < b ? [a, b] : [b, a];
// every pair gets its own name: the one its ids hash to, or the next free combination when another pair has it
let _rivN = null;
function rivName(a, b) {
  if (!_rivN) { _rivN = {}; const used = new Set(), ids = mids.slice().sort(), nA = RIV_A.length, nB = RIV_B.length;
    ids.forEach((x, i) => ids.slice(i + 1).forEach(y => { const h = hashStr(x + '|' + y); let nm = '';
      for (let k = 0; k < nA * nB; k++) { nm = `The ${RIV_A[(h + k) % nA]} ${RIV_B[((h >>> 5) + Math.floor(k / nA)) % nB]}`; if (!used.has(nm)) break; }
      used.add(nm); _rivN[x + '|' + y] = nm; })); }
  const [x, y] = rivKey(a, b), h = hashStr(x + '|' + y);
  return _rivN[x + '|' + y] || `The ${RIV_A[h % RIV_A.length]} ${RIV_B[(h >>> 5) % RIV_B.length]}`;
}
const BEEF = [[80, 'Blood feud'], [65, 'Heated'], [50, 'Simmering'], [35, 'Warm'], [0, 'Lukewarm']];
const beefWord = v => BEEF.find(([k]) => v >= k)[1];
function rivalry(a, b) {
  const r = h2hFor(a, b); if (!r || !r.g.length) return null;
  const g = r.g, n = g.length;   // each: [year, period, a's points, b's points, W/L/T for a, tier]
  const per = x => weeksOf(SY(x[0]), x[1]).length;
  const avgM = g.reduce((q, x) => q + Math.abs(x[2] - x[3]) / per(x), 0) / n;
  const po = g.filter(x => x[5] === 'WINNERS_BRACKET').length;
  let run = 0, flips = 0, lead = 0;
  const path = g.map(x => { run += x[4] === 'W' ? 1 : x[4] === 'L' ? -1 : 0; const s = Math.sign(run); if (s && lead && s !== lead) flips++; if (s) lead = s; return run; });
  const recent = g.some(x => x[0] === latest.year);
  const parts = {meet: 30 * Math.min(1, n / 8), bal: 25 * (1 - Math.abs(r.w - r.l) / n), close: 15 * Math.max(0, 1 - avgM / 40), po: 15 * Math.min(1, po / 2), flips: 10 * Math.min(1, flips / 3), now: recent ? 5 : 0};
  Object.keys(parts).forEach(k => { parts[k] = Math.round(parts[k]); });   // whole numbers, so the parts shown add up to the total
  const beef = Object.values(parts).reduce((q, v) => q + v, 0);
  return {a, b, r, n, avgM, po, flips, path, beef, parts, name: rivName(a, b)};
}
const rivGame = (a, b, x) => G.find(z => z.y === x[0] && z.p === x[1] && ((z.hm === a && z.am === b) || (z.hm === b && z.am === a)));
const beefBar = (v, big) => `<span class="beef${big ? ' big' : ''}" role="img" aria-label="Beef meter ${v} of 100"><i style="width:${v}%"></i></span>`;
function seriesText(v) {
  const {a, b, r} = v;
  return r.w === r.l ? `Tied ${rec(r.w, r.l, r.t)}` : r.w > r.l ? `${esc(mname(a))} leads ${rec(r.w, r.l, r.t)}` : `${esc(mname(b))} leads ${rec(r.l, r.w, r.t)}`;
}
TITLES.rivalry = 'Rivalries';
PAGES.rivalry = (a, b) => X.managers[a] && X.managers[b] && a !== b ? rivalryPage(a, b) : rivalryIndex();
function rivalryIndex() {
  const all = [];
  mids.forEach(a => mids.forEach(b => { if (a < b) { const v = rivalry(a, b); if (v) all.push(v); } }));
  all.sort((x, y) => y.beef - x.beef || y.n - x.n);
  if (!all.length) return `<div class="ph"><h1>Rivalries</h1></div>` + empty('No games yet.');
  const me = render.me, mine = me ? all.filter(v => v.a === me || v.b === me) : [];
  const top = all.slice(0, 3).map((v, i) => `<a class="award${i ? '' : ' win'}" href="#/rivalry/${v.a}/${v.b}">${ic('flame')}<div><div class="k">#${i + 1} · ${beefWord(v.beef)} · ${v.beef}</div><b>${esc(v.name)}</b><div class="sub">${esc(mname(v.a))} vs ${esc(mname(v.b))} · ${seriesText(v)}</div></div></a>`).join('');
  const row = (v, i) => [i + 1, {h: `<a href="#/rivalry/${v.a}/${v.b}"><b>${esc(v.name)}</b></a><div class="sub">${esc(mname(v.a))} vs ${esc(mname(v.b))}</div>`, v: v.name}, {h: seriesText(v), v: v.r.w - v.r.l}, v.n, v.po || '–', f2(v.avgM), {h: `${beefBar(v.beef)} <b>${v.beef}</b>`, v: v.beef}];
  const cols = [{t: '#'}, {t: 'Rivalry', l: 1}, {t: 'Series', l: 1}, {t: 'Games'}, {t: 'Playoff games'}, {t: 'Average margin'}, {t: 'Beef', l: 1}];
  return `<div class="ph"><h1>Rivalries</h1></div>
  <p class="lede">Every pair of managers who have played each other, ranked by the beef meter: lots of games, an even series, close scores, playoff meetings and a series lead that keeps changing hands.</p>
  <div class="awards">${top}</div>
  ${mine.length ? sec(`${esc(mname(me))}'s rivalries`, table(cols, mine.map(v => row(v, all.indexOf(v))), {sort: false})) : ''}
  ${sec('All rivalries', table(cols, all.map(row)), 'Beef meter (0-100): meetings 30, an even series 25, close games 15, playoff meetings 15, lead changes in the series 10, played this season 5. Playoffs included; margins are per week.')}`;
}
function rivalryPage(a, b) {
  const v = rivalry(a, b), head = `<div class="ph"><h1>${v ? esc(v.name) : 'Rivalry'}</h1></div>`;
  const pick = `<div class="row">${select('Manager', mids.map(k => [`#/rivalry/${k}/${k === b ? a : b}`, mname(k)]), `#/rivalry/${a}/${b}`)}${select('Against', mids.filter(k => k !== a).map(k => [`#/rivalry/${a}/${k}`, mname(k)]), `#/rivalry/${a}/${b}`)}</div>`;
  if (!v) return head + pick + empty(`${esc(mname(a))} and ${esc(mname(b))} have not played each other yet.`) + `<div class="row"><a class="btn" href="#/rivalry">All rivalries →</a></div>`;
  const {r} = v, g = r.g;
  const marg = x => (x[2] - x[3]) / weeksOf(SY(x[0]), x[1]).length;
  const best = (list, f) => list.slice().sort(f)[0];
  const aBig = best(g.filter(x => x[4] === 'W'), (x, y) => marg(y) - marg(x)), bBig = best(g.filter(x => x[4] === 'L'), (x, y) => marg(x) - marg(y)), close = best(g, (x, y) => Math.abs(marg(x)) - Math.abs(marg(y)));
  const line = (label, x) => { if (!x) return ''; const gm = rivGame(a, b, x), tag = gm ? 'a' : 'div';
    return `<${tag} class="li${gm ? ' gl' : ''}"${gm ? ` href="${gameLink(gm)}"` : ''}><span class="k">${label}</span><span>${x[0]} ${gameWhen(SY(x[0]), x[1], x[5])}: <b>${f2(Math.max(x[2], x[3]))}–${f2(Math.min(x[2], x[3]))}</b></span></${tag}>`; };   // winner's score first, as in Every meeting
  const s = latest, next = (s.upcoming || []).find(u => { const hm = mgrOf(s, u.h), am = mgrOf(s, u.a); return (hm === a && am === b) || (hm === b && am === a); });
  const nextP = next && Math.min(...s.upcoming.map(u => u.p)) === next.p;
  const P = v.parts, comp = [['Meetings', P.meet, 30], ['Even series', P.bal, 25], ['Close games', P.close, 15], ['Playoff meetings', P.po, 15], ['Lead changes', P.flips, 10], ['Played this season', P.now, 5]];
  const timeline = g.slice().reverse().map(x => { const gm = rivGame(a, b, x), w = x[4] === 'W' ? a : x[4] === 'L' ? b : null, tag = gm ? 'a' : 'div';
    return `<${tag} class="li${gm ? ' gl' : ''}"${gm ? ` href="${gameLink(gm)}"` : ''}><span>${x[0]} · ${gameWhen(SY(x[0]), x[1], x[5])}${x[5] === 'WINNERS_BRACKET' ? ' ' + pill('playoffs', 'good') : ''}</span><span>${w ? `<b>${esc(mname(w))}</b> ` : 'Tie '}${f2(Math.max(x[2], x[3]))}–${f2(Math.min(x[2], x[3]))}</span></${tag}>`; }).join('');
  const chart = g.length > 1 ? lineChart([{label: `${mname(a)} wins minus ${mname(b)} wins`, short: mname(a), color: mcolor(a), pts: v.path.map((d, i) => [i, d])}], g.map(x => `'${String(x[0]).slice(2)} ${x[5] === 'NONE' || !x[5] ? 'W' + x[1] : x[5] === 'LOSERS_CONSOLATION_LADDER' ? 'TB' : 'PO'}`), {xtitle: i => `${g[i][0]} · ${gameWhen(SY(g[i][0]), g[i][1], g[i][5])}`}) : '';
  return `<div class="tagline">${esc(mname(a))} vs ${esc(mname(b))}</div>${head}${pick}
  <div class="mhead"><a class="mh${r.w > r.l ? ' w' : ''}" href="#/manager/${a}">${mlogo(a, 54)}<b>${esc(mname(a))}</b><span class="big">${r.w}</span></a><span class="vs">vs</span><a class="mh${r.l > r.w ? ' w' : ''}" href="#/manager/${b}">${mlogo(b, 54)}<b>${esc(mname(b))}</b><span class="big">${r.l}</span></a></div>
  <div class="box beefbox"><div class="row"><b>Beef meter: ${v.beef} · ${beefWord(v.beef)}</b></div>${beefBar(v.beef, true)}
    <div class="beefparts">${comp.map(([k, val, max]) => `<span>${k} <b>${Math.round(val)}</b>/${max}</span>`).join('')}</div></div>
  ${next ? `<a class="award win" href="${nextP && liveSeason() ? '#/live/game/' + next.h : `#/preview/${s.year}/${next.p}/${next.h}`}">${ic('target')}<div><div class="k">Next meeting</div><b>${s.year} · ${periodLabel(s, next.p, next.tier, next)}</b><div class="sub">${nextP && liveSeason() ? 'Follow it live →' : 'Matchup preview →'}</div></div></a>` : ''}
  ${stats([card('Series', rec(r.w, r.l, r.t), seriesText(v)), card('Points', f2(r.pf) + '–' + f2(r.pa)), card('Average margin', f2(v.avgM), 'a week'), card('Streak', r.streak || '–', esc(mname(a)) + "'s view"), card('Playoff meetings', v.po), card('Lead changes', v.flips)])}
  ${chart ? sec('Series over time', chart, `Above zero: ${esc(mname(a))} leads the series. Below: ${esc(mname(b))} does.`) : ''}
  <div class="two">${sec('Defining games', `<div class="list">${line(`${esc(mname(a))}'s biggest win`, aBig)}${line(`${esc(mname(b))}'s biggest win`, bBig)}${line('Closest game', close)}</div>`)}
  ${sec('Every meeting', `<div class="list">${timeline}</div>`)}</div>
  <div class="row"><a class="btn" href="#/versus/${a}/${b}" data-to="rivalry">H2H in Versus →</a><a class="btn" href="#/compare/${a}/${b}">Compare the managers →</a><a class="btn" href="#/rivalry">All rivalries →</a></div>`;
}
