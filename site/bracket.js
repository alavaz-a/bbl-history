// ================================================================ PLAYOFF BRACKETS
// Seeds in bracket order for a bracket of B slots, mirrored so the top seeds sit at the outer
// edges: B = 4 -> 1,4,3,2; B = 8 -> 1,8,5,4,3,6,7,2.
const seedOrder = B => { let o = [1]; while (o.length < B) { const n = o.length * 2 + 1; o = o.flatMap((x, i) => i % 2 ? [n - x, x] : [x, n - x]); } return o; };
// finished and scheduled playoff games of a season, in one shape
function poEntries(s) {
  const fin = G.filter(g => g.s === s && !g.reg).map(g => ({p: g.p, tier: g.tier, h: g.h, a: g.a, hs: g.hs, as: g.as, win: g.win === 'HOME' ? g.h : g.win === 'AWAY' ? g.a : null, done: true, link: gameLink(g)}));
  return fin.concat((s.upcoming || []).filter(u => u.tier && u.tier !== 'NONE').map(u => ({p: u.p, tier: u.tier, h: u.h, a: u.a, done: false, live: u.hl != null || u.al != null, hs: u.hl, as: u.al, link: `#/preview/${s.year}/${u.p}/${u.h}`})));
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
function bGame(s, e, label, attrs = '', marks = {}) {
  const side = tid => bSide(s, tid, e.done || e.live ? (tid === e.h ? e.hs : e.as) : null, e.done ? (e.win === tid ? 'w' : 'l') : '', '', marks[tid] || '');
  const body = (label || e.live ? `<div class="bl">${[label, e.live ? '<span class="lv">Live</span>' : ''].filter(Boolean).join(' · ')}</div>` : '') + side(e.h) + side(e.a);
  return e.link ? `<a class="bm" href="${e.link}"${attrs}>${body}</a>` : `<div class="bm"${attrs}>${body}</div>`;
}
const placeLabel = (s, e) => { const r = [team(s, e.h).rank, team(s, e.a).rank]; return s.champ && r[0] && r[1] ? `${ord(Math.min(...r))} place` : ''; };

// a result card above a bracket: who won it (or "To be decided")
function bAward(s, label, t, sub, cls) {
  return `<${t ? `a href="#/team/${s.year}/${t.id}"` : 'div'} class="award ${cls}">${t ? tlogo(s, t.id, 38) : ic(cls === 'lose' ? 'skull' : cls === 'win' ? 'trophy' : 'medal')}<div><div class="k">${label}</div><b>${t ? esc(t.name) : 'To be decided'}</b><div class="sub">${t ? esc(mname(t.owner)) + (sub ? ' · ' : '') : ''}${sub}</div></div></${t ? 'a' : 'div'}>`;
}
function bracketHTML(s, cards = true) {   // cards: the champion / runner-up / third-place cards above the bracket
  const W = winnersBracket(s); if (!W) return '';
  const champ = s.champ, fin = W.rounds[W.R - 1][0];
  const head = W.rounds.map((_, r) => `<div class="bh" style="grid-column:${r + 1}">${periodLabel(s, W.first + r, 'WINNERS_BRACKET')}<span>${wkSpan(s, W.first + r)}</span></div>`).join('');
  const hint = from => { if (!from) return ''; const k = from.sides.map(x => x.tid).filter(t => t != null).map(t => team(s, t).seed); return k.length === 2 ? `Winner of ${k[0]} vs ${k[1]}` : 'To be decided'; };
  const boxes = W.rounds.map((round, r) => round.map(nd => {
    const span = 2 ** r, pos = `style="grid-column:${r + 1};grid-row:${nd.i * span + 2} / span ${span}" data-id="${r}-${nd.i}"${r ? ` data-from="${r - 1}-${nd.i * 2},${r - 1}-${nd.i * 2 + 1}"` : ''}`;
    if (nd.bye) return `<a class="bm bye" href="#/team/${s.year}/${nd.sides[0].tid}" ${pos}>${bSide(s, nd.sides[0].tid, null, '', '<span class="bt">Bye</span>')}</a>`;
    const e = nd.e, done = e && e.done, live = e && e.live;
    const body = (live ? '<div class="bl"><span class="lv">Live</span></div>' : '') + nd.sides.map(x => bSide(s, x.tid, done || live ? (x.tid === e.h ? e.hs : e.as) : null, done ? (nd.win === x.tid ? 'w' : 'l') : '', x.tid == null ? hint(x.from) : '', done && nd === fin && nd.win === x.tid ? medal(1) : '')).join('');
    return e && e.link ? `<a class="bm" href="${e.link}" ${pos}>${body}</a>` : `<div class="bm" ${pos}>${body}</div>`;
  }).join('')).join('');
  const place = poEntries(s).filter(e => e.tier === 'WINNERS_CONSOLATION_LADDER').sort((a, b) => b.p - a.p);
  const A = XS(s.year).awards, tm = id => id != null ? s.teams.find(t => t.id === id) : null, finE = fin.e && fin.e.done ? fin.e : null;
  const podium = `<div class="awards">${bAward(s, `${s.year} champion`, tm(A.champ), finE ? `won the final ${f2(Math.max(finE.hs, finE.as))}–${f2(Math.min(finE.hs, finE.as))}` : '', 'win')}${bAward(s, 'Runner-up', tm(A.second), '', '')}${bAward(s, 'Third place', tm(A.third), '', '')}</div>`;
  // the third-place game before ESPN has made it (it appears when the semifinals end): the two semifinal losers
  const semis = W.R >= 2 ? W.rounds[W.R - 2] : [], loserOf = nd => nd.win != null && !nd.bye ? (nd.sides.find(x => x.tid !== nd.win) || {}).tid : null;
  const third = !s.champ && semis.length === 2 && !place.some(e => e.p === s.finalPeriod) ? `<div class="bm"><div class="bl">Third-place game · ${wkSpan(s, s.finalPeriod)}</div>${semis.map(nd => { const l = loserOf(nd), k = nd.sides.map(x => x.tid).filter(t => t != null).map(t => team(s, t).seed);
    return bSide(s, l, null, '', l == null ? (k.length === 2 ? `Loser of ${k[0]} vs ${k[1]}` : 'To be decided') : ''); }).join('')}</div>` : '';
  return `${cards ? podium : ''}<div class="tw bkw"><div class="bkg" style="--n:${W.R}">${head}${boxes}</div>
    ${place.length || third ? `<div class="bpl">${third}${place.map(e => bGame(s, e, placeLabel(s, e) || periodLabel(s, e.p, e.tier, e))).join('')}</div>` : ''}</div>
    <p class="note">${champ != null ? `${esc(team(s, champ).name)} won the ${s.year} title.` : 'Updates as each round finishes. ESPN sets the last week\'s placement games (third place and below) when this round ends.'} Numbers are playoff seeds. Tap a game: a finished one opens its box score (every player, bench included), one still to be played opens its matchup preview.</p>`;
}
// The Toilet Bowl (ESPN's losers' consolation ladder) drawn as a bracket. Teams that missed the
// playoffs keep playing: winners move up (solid lines), losers move down (dashed lines). Whoever
// finishes on top wins the Toilet Bowl; whoever finishes last is the Fantasy Loser and does that
// season's punishment. PUNISHMENTS is league lore from the owner: [short name, what it is].
const PUNISHMENTS = {
  2024: ['Waffle House challenge', '24 hours in a Waffle House, 1 waffle = −1 hour'],
  2025: ['9/9/9', '9 beers, 9 hot dogs, 9 miles'],
  2026: ['9/9/9', '9 beers, 9 hot dogs, 9 innings'],
};
const punishment = y => PUNISHMENTS[y] ? PUNISHMENTS[y][1] : '';        // full text, '' when not set for that season
const punishShort = y => PUNISHMENTS[y] ? PUNISHMENTS[y][0] : '';
function toiletBowlHTML(s, cards = true) {
  const E = poEntries(s).filter(e => e.tier === 'LOSERS_CONSOLATION_LADDER');
  if (!E.length) return empty(s.regDone ? 'No Toilet Bowl games.' : 'Set when the regular season ends.');
  const ps = [...new Set(E.map(e => e.p))].sort((a, b) => a - b), last = s.finalPeriod, n = s.teams.length;
  const seedOf = e => Math.min(team(s, e.h).seed || 99, team(s, e.a).seed || 99), rankOf = e => Math.min(team(s, e.h).rank || 99, team(s, e.a).rank || 99);
  const rounds = ps.map(p => E.filter(e => e.p === p).sort((a, b) => p === last && s.champ ? rankOf(a) - rankOf(b) : seedOf(a) - seedOf(b)));
  // where each team came from: its game in the round before, and whether it won there
  const prevOf = (c, tid) => { if (!c || tid == null) return null; const i = rounds[c - 1].findIndex(e => e.h === tid || e.a === tid); return i < 0 ? null : {id: `${c - 1}-${i}`, won: rounds[c - 1][i].win === tid}; };
  // ESPN's ladder with two games a round (four teams): the two winners meet and the two losers meet,
  // every round (GmC1 - W to GmC3, L to GmC4; GmC3 - W to GmC5, L to GmC6). Played rounds put the
  // winners' game first; rounds ESPN has not made yet are drawn from that rule ("Winner of Game 3").
  const total = Math.max(ps.length, last - s.regPeriods), ladder = rounds.length && rounds.every(r => r.length === 2);
  if (ladder) {
    for (let c = 1; c < rounds.length; c++) rounds[c].sort((a, b) => [b.h, b.a].filter(t => (prevOf(c, t) || {}).won).length - [a.h, a.a].filter(t => (prevOf(c, t) || {}).won).length);
    while (rounds.length < total) {
      const c = rounds.length, prev = rounds[c - 1], p = ps[0] + c;
      const pick = (g, i, won) => ({tid: g.done && g.win != null ? (won ? g.win : g.win === g.h ? g.a : g.h) : null, from: {id: `${c - 1}-${i}`, won}});
      rounds.push([true, false].map(won => ({ph: true, p, sides: prev.map((g, i) => pick(g, i, won))})));
    }
  }
  const num = (c, i) => rounds.slice(0, c).reduce((q, r) => q + r.length, 0) + i + 1;   // ESPN's game numbers
  const winner = s.champ ? s.teams.find(t => t.rank === s.playoffTeams + 1) : null, loser = s.champ ? s.teams.find(t => t.id === XS(s.year).awards.last) || s.teams.find(t => t.rank === n) : null;   // the loser of the last-place game (analytics)
  const first = s.playoffTeams + 1;
  const cols = rounds.map((games, c) => `<div class="bh" style="grid-column:${c + 1}">Round ${c + 1}<span>${wkSpan(s, ps[0] + c)}</span></div>` + games.map((e, i) => {
    const fin = ps[0] + c === last, pos = ` style="grid-column:${c + 1};grid-row:${i + 2}" data-id="${c}-${i}"`;
    // final week of a four-team ladder: the top game is for the best place, the bottom one is the Toilet Bowl (last place)
    const lab = fin && ladder ? (i === 0 ? `<span class="pw">${ord(first)} / ${ord(first + 1)} place</span>` : `<span class="pl">${ord(n - 1)} / ${ord(n)} place · Toilet Bowl</span>`) : '';
    const gl = ladder ? `Game ${num(c, i)}` : '';
    if (e.ph) {
      const from = e.sides.map(x => x.from);
      const body = `<div class="bl">${[gl, lab].filter(Boolean).join(' · ')}</div>` + e.sides.map(x => bSide(s, x.tid, null, '', x.tid == null ? `${x.from.won ? 'Winner' : 'Loser'} of Game ${num(c - 1, +x.from.id.split('-')[1])}` : '')).join('');
      return `<div class="bm"${pos} data-from="${from.map(f => f.id + (f.won ? '' : ':l')).join(',')}">${body}</div>`;
    }
    const from = [e.h, e.a].map(t => prevOf(c, t)).filter(Boolean), allW = from.length === 2 && from.every(f => f.won), allL = from.length === 2 && from.every(f => !f.won);
    const top = fin && (winner ? [e.h, e.a].includes(winner.id) : ladder ? i === 0 : allW), bottom = fin && (loser ? [e.h, e.a].includes(loser.id) : ladder ? i === 1 : allL);
    const label = [gl, lab || (top ? 'Toilet Bowl final' : bottom ? 'Last-place game' : fin ? placeLabel(s, e) : '')].filter(Boolean).join(' · ');
    const marks = {}; if (e.done && top && e.win != null) marks[e.win] = medal(1); if (e.done && bottom && e.win != null) marks[e.win === e.h ? e.a : e.h] = skull();
    return bGame(s, e, label, pos + (from.length ? ` data-from="${from.map(f => f.id + (f.won ? '' : ':l')).join(',')}"` : ''), marks);
  }).join('')).join('');
  const aw = (label, t, sub, cls) => bAward(s, label, t, sub, cls);
  return `${cards ? `<div class="awards">${aw('Toilet Bowl winner', winner, winner ? `finished ${ord(winner.rank)}` : 'best finish outside the playoffs', 'win')}${aw('Fantasy loser', loser, punishment(s.year) || 'finishes last', 'lose')}</div>` : ''}
    <div class="tw bkw"><div class="bkg cons" style="--n:${rounds.length}">${cols}</div><div class="bkey"><span><i class="w"></i>Winner advances</span><span><i class="l"></i>Loser advances</span></div></div>
    <p class="note">The Toilet Bowl is for the teams that missed the playoffs (seeds ${s.playoffTeams + 1}–${n}). Tap a game for its box score, or its matchup preview if it has not been played. Solid lines follow the winners up, dashed lines follow the losers down${ps.length < last - s.regPeriods ? (ladder ? '; rounds still to come show who goes where, as ESPN routes them, and fill in as results come in' : '; later rounds are set as results come in') : ''}.${punishment(s.year) ? ` Last place earns the ${s.year} punishment: ${punishment(s.year)}.` : ''}</p>`;
}
// both brackets behind two tabs (hrefOf turns 'playoffs' / 'toiletbowl' into a link)
function bracketTabs(s, view, hrefOf, cards = true) {
  const v = view === 'toiletbowl' || view === 'consolation' ? 'toiletbowl' : 'playoffs';
  return tabs([['playoffs', 'Playoff bracket', hrefOf('playoffs')], ['toiletbowl', 'Toilet Bowl', hrefOf('toiletbowl')]], v) + (v === 'toiletbowl' ? toiletBowlHTML(s, cards) : bracketHTML(s, cards));
}
// connector lines, drawn after the page is laid out (and again when the window changes size)
function drawBrackets() {
  document.querySelectorAll('.bkg').forEach(g => {
    g.querySelectorAll('svg.bkl').forEach(x => x.remove());
    const z = zoomOf(), box = el => { const r = el.getBoundingClientRect(); return {left: r.left / z, right: r.right / z, top: r.top / z, height: r.height / z}; };   // in page pixels, also when zoomed
    const G0 = box(g), paths = [];
    g.querySelectorAll('[data-from]').forEach(n => {
      const b = box(n), x2 = b.left - G0.left, y2 = b.top - G0.top + b.height / 2;
      n.dataset.from.split(',').forEach(ref => { const [id, lost] = ref.split(':'), f = g.querySelector(`[data-id="${id}"]`); if (!f) return;
        const a = box(f), x1 = a.right - G0.left, dy = lost ? 7 : n.dataset.from.includes(':') ? -7 : 0, y1 = a.top - G0.top + a.height / 2 + dy, mx = x1 + (x2 - x1) * (lost ? 0.68 : n.dataset.from.includes(':') || g.classList.contains('cons') ? 0.32 : 0.5);
        paths.push(`<path${lost ? ' class="lo"' : ''} d="M${x1.toFixed(1)} ${y1.toFixed(1)}H${mx.toFixed(1)}V${(y2 + dy).toFixed(1)}H${x2.toFixed(1)}"/>`); });
    });
    if (paths.length) g.insertAdjacentHTML('afterbegin', `<svg class="bkl" width="${g.scrollWidth}" height="${g.scrollHeight}" aria-hidden="true">${paths.join('')}</svg>`);
  });
}
addEventListener('resize', drawBrackets);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawBrackets);
