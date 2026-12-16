// ================================================================ PLAYOFF BRACKETS
// Seeds in bracket order for a bracket of B slots, mirrored so the top seeds sit at the outer
// edges: B = 4 -> 1,4,3,2; B = 8 -> 1,8,5,4,3,6,7,2.
const seedOrder = B => { let o = [1]; while (o.length < B) { const n = o.length * 2 + 1; o = o.flatMap((x, i) => i % 2 ? [n - x, x] : [x, n - x]); } return o; };
// finished and scheduled playoff games of a season, in one shape
function poEntries(s) {
  const fin = G.filter(g => g.s === s && !g.reg).map(g => ({p: g.p, tier: g.tier, h: g.h, a: g.a, hs: g.hs, as: g.as, win: g.win === 'HOME' ? g.h : g.win === 'AWAY' ? g.a : null, done: true, link: gameLink(g)}));
  return fin.concat((s.upcoming || []).filter(u => u.tier && u.tier !== 'NONE').map(u => ({p: u.p, tier: u.tier, h: u.h, a: u.a, done: false})));
}
// The championship bracket as rounds of nodes. Seeds fix the layout (no reseeding); results come from the games.
function winnersBracket(s) {
  const n = s.playoffTeams, bySeed = Object.fromEntries(s.teams.filter(t => t.seed).map(t => [t.seed, t.id]));
  if (!s.regDone || !n || n < 2 || bySeed[1] == null) return null;
  const B = 2 ** Math.ceil(Math.log2(n)), R = Math.log2(B), first = s.finalPeriod - R + 1;
  const E = poEntries(s).filter(e => e.tier === 'WINNERS_BRACKET');
  const node = (r, i, sides) => {
    const known = sides.map(x => x.tid).filter(t => t != null);
    const e = known.length ? E.find(z => z.p === first + r && known.every(t => t === z.h || t === z.a)) : null;
    if (e) sides.forEach(x => { if (x.tid == null) x.tid = known[0] === e.h ? e.a : e.h; });
    return {r, i, sides, e, win: e && e.done ? e.win : null};
  };
  const so = seedOrder(B), rounds = [[]];
  for (let i = 0; i < B; i += 2) {
    const [x, y] = [so[i], so[i + 1]].sort((a, b) => a - b);
    rounds[0].push(y > n ? {r: 0, i: i / 2, bye: true, sides: [{tid: bySeed[x]}], win: bySeed[x]} : node(0, i / 2, [{tid: bySeed[x]}, {tid: bySeed[y]}]));
  }
  for (let r = 1; r < R; r++) {
    const prev = rounds[r - 1], cur = [];
    for (let i = 0; i < prev.length; i += 2) cur.push(node(r, i / 2, [{tid: prev[i].win, from: prev[i]}, {tid: prev[i + 1].win, from: prev[i + 1]}]));
    rounds.push(cur);
  }
  return {rounds, first, R};
}
const wkSpan = (s, p) => { const w = weeksOf(s, p); return w.length > 1 ? `wk ${w[0]}–${w[w.length - 1]}` : `wk ${w[0]}`; };
// one team line inside a game box
function bSide(s, tid, score, cls, extra = '', lead = '') {
  if (tid == null) return `<div class="bs tb"><span class="sd"></span><span class="bnm">${extra || 'To be decided'}</span></div>`;
  const t = team(s, tid);
  return `<div class="bs ${cls}" title="${esc(t.name)}"><span class="sd">${lead || t.seed || ''}</span>${tlogo(s, tid, 20)}<span class="bnm">${esc(mname(t.owner))}</span>${extra}${score != null ? `<b>${f2(score)}</b>` : ''}</div>`;
}
// a game box from a finished or scheduled game
function bGame(s, e, label, attrs = '') {
  const side = tid => bSide(s, tid, e.done ? (tid === e.h ? e.hs : e.as) : null, e.done ? (e.win === tid ? 'w' : 'l') : '');
  const body = (label ? `<div class="bl">${label}</div>` : '') + side(e.h) + side(e.a);
  return e.link ? `<a class="bm" href="${e.link}"${attrs}>${body}</a>` : `<div class="bm"${attrs}>${body}</div>`;
}
const placeLabel = (s, e) => { const r = [team(s, e.h).rank, team(s, e.a).rank]; return s.champ && r[0] && r[1] ? `${ord(Math.min(...r))} place` : ''; };

function bracketHTML(s) {
  const W = winnersBracket(s); if (!W) return '';
  const champ = s.champ, fin = W.rounds[W.R - 1][0];
  const head = W.rounds.map((_, r) => `<div class="bh" style="grid-column:${r + 1}">${periodLabel(s, W.first + r, 'WINNERS_BRACKET')}<span>${wkSpan(s, W.first + r)}</span></div>`).join('');
  const hint = from => { if (!from) return ''; const k = from.sides.map(x => x.tid).filter(t => t != null).map(t => team(s, t).seed); return k.length === 2 ? `Winner of ${k[0]} vs ${k[1]}` : 'To be decided'; };
  const boxes = W.rounds.map((round, r) => round.map(nd => {
    const span = 2 ** r, pos = `style="grid-column:${r + 1};grid-row:${nd.i * span + 2} / span ${span}" data-id="${r}-${nd.i}"${r ? ` data-from="${r - 1}-${nd.i * 2},${r - 1}-${nd.i * 2 + 1}"` : ''}`;
    if (nd.bye) return `<div class="bm bye" ${pos}>${bSide(s, nd.sides[0].tid, null, '', '<span class="bt">Bye</span>')}</div>`;
    const e = nd.e, done = e && e.done;
    const body = nd.sides.map(x => bSide(s, x.tid, done ? (x.tid === e.h ? e.hs : e.as) : null, done ? (nd.win === x.tid ? 'w' : 'l') : '', x.tid == null ? hint(x.from) : '', done && nd === fin && nd.win === x.tid ? medal(1) : '')).join('');
    return e && e.link ? `<a class="bm" href="${e.link}" ${pos}>${body}</a>` : `<div class="bm" ${pos}>${body}</div>`;
  }).join('')).join('');
  const place = poEntries(s).filter(e => e.tier === 'WINNERS_CONSOLATION_LADDER').sort((a, b) => b.p - a.p);
  return `<div class="tw bkw"><div class="bkg" style="--n:${W.R}">${head}${boxes}</div>
    ${place.length ? `<div class="bpl">${place.map(e => bGame(s, e, placeLabel(s, e) || periodLabel(s, e.p, e.tier))).join('')}</div>` : ''}</div>
    <p class="note">${champ != null ? `${esc(team(s, champ).name)} won the ${s.year} title.` : 'Updates as each round finishes.'} Numbers are playoff seeds. Tap a finished game for the box score.</p>`;
}
// the Toilet Bowl (ESPN's losers' consolation ladder): teams that missed the playoffs keep playing; winners move up each round
function toiletBowlHTML(s) {
  const E = poEntries(s).filter(e => e.tier === 'LOSERS_CONSOLATION_LADDER');
  if (!E.length) return empty(s.regDone ? 'No Toilet Bowl games.' : 'Set when the regular season ends.');
  const ps = [...new Set(E.map(e => e.p))].sort((a, b) => a - b), last = s.finalPeriod;
  const seedOf = e => Math.min(team(s, e.h).seed || 99, team(s, e.a).seed || 99), rankOf = e => Math.min(team(s, e.h).rank || 99, team(s, e.a).rank || 99);
  const cols = ps.map((p, c) => `<div class="bh" style="grid-column:${c + 1}">Round ${c + 1}<span>${wkSpan(s, p)}</span></div>` +
    E.filter(e => e.p === p).sort((a, b) => p === last && s.champ ? rankOf(a) - rankOf(b) : seedOf(a) - seedOf(b)).map((e, i) => bGame(s, e, p === last ? placeLabel(s, e) : '', ` style="grid-column:${c + 1};grid-row:${i + 2}"`)).join('')).join('');
  return `<div class="tw bkw"><div class="bkg cons" style="--n:${ps.length}">${cols}</div></div>
    <p class="note">The Toilet Bowl is for the teams that missed the playoffs (seeds ${s.playoffTeams + 1}–${s.teams.length}). Winners move up the ladder each round${ps.length < last - s.regPeriods ? '; later rounds are set as results come in' : ''}.</p>`;
}
// both brackets behind two tabs (hrefOf turns 'playoffs' / 'toiletbowl' into a link)
function bracketTabs(s, view, hrefOf) {
  const v = view === 'toiletbowl' || view === 'consolation' ? 'toiletbowl' : 'playoffs';
  return tabs([['playoffs', 'Playoff bracket', hrefOf('playoffs')], ['toiletbowl', 'Toilet Bowl', hrefOf('toiletbowl')]], v) + (v === 'toiletbowl' ? toiletBowlHTML(s) : bracketHTML(s));
}
// connector lines, drawn after the page is laid out (and again when the window changes size)
function drawBrackets() {
  document.querySelectorAll('.bkg').forEach(g => {
    g.querySelectorAll('svg.bkl').forEach(x => x.remove());
    const G0 = g.getBoundingClientRect(), paths = [];
    g.querySelectorAll('[data-from]').forEach(n => {
      const b = n.getBoundingClientRect(), x2 = b.left - G0.left, y2 = b.top - G0.top + b.height / 2;
      n.dataset.from.split(',').forEach(id => { const f = g.querySelector(`[data-id="${id}"]`); if (!f) return;
        const a = f.getBoundingClientRect(), x1 = a.right - G0.left, y1 = a.top - G0.top + a.height / 2, mx = (x1 + x2) / 2;
        paths.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}H${mx.toFixed(1)}V${y2.toFixed(1)}H${x2.toFixed(1)}"/>`); });
    });
    if (paths.length) g.insertAdjacentHTML('afterbegin', `<svg class="bkl" width="${g.scrollWidth}" height="${g.scrollHeight}" aria-hidden="true">${paths.join('')}</svg>`);
  });
}
addEventListener('resize', drawBrackets);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawBrackets);
