// ================================================================ pages_j.js
// Roast card (a share picture for the week's worst performance) and power rankings with
// commentary. Same voice as the group-chat recap: crude, about fantasy results only.

// ---- canvas helper: centred text wrapped to a width; returns the y after the last line
function wrapText(c, text, x, y, maxW, lineH) {
  let line = ''; text.split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lineH; line = w; } else line = t; });
  if (line) { c.fillText(line, x, y); y += lineH; } return y;
}
const ROAST = [
  'That is a bye week with extra steps.',
  'Wash the sheets.',
  'That is not a fantasy team, that is a cry for help.',
  'Did you set that lineup from a porta-potty?',
  'My grandmother\'s bridge club scores more.',
  'Somebody take the phone away.',
  'An absolute dumpster fire. We could smell it from here.',
  'The tank is real and it smells.',
];
const GOAT = [
  'Absolute unit of a week.',
  'Everybody else was playing for second.',
  'Walking around like they invented football.',
  'Big dick energy. No notes.',
  'Somebody drug test this roster.',
  'Insufferable for the next seven days, and honestly, earned.',
  'Put some respect on the name.',
  'That is how you ruin somebody\'s week.',
];
// The week's lowest scorer (roast) or top scorer (goat), with a line to go with it.
function weekStar(y, p, goat, spin = 0) {
  const s = SY(y), wg = s ? G.filter(g => g.s === s && g.p === +p) : []; if (!wg.length) return null;
  const sc = wg.flatMap(g => [[g.h, g.hs, g], [g.a, g.as, g]]).sort((a, b) => goat ? b[1] - a[1] : a[1] - b[1]), it = sc[0], g = it[2];
  const L = weekLineups(s, +p), bank = goat ? GOAT : ROAST, rnd = chatRng(s.year * 1000 + p * 31 + (goat ? 3 : 7));
  const order = bank.map((t, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(z => bank[z[1]]);
  const opp = g.h === it[0] ? g.a : g.h, os = g.h === it[0] ? g.as : g.hs;
  const star = (L[it[0]] || []).filter(r => !isBench(r[1]) && r[2] != null).sort((a, b) => b[2] - a[2])[0];
  return {s, p: +p, tid: it[0], pts: it[1], g, opp, os, bm: goat ? null : benchMissOf(L, it[0]), star, line: order[spin % order.length], avg: sc.reduce((a, z) => a + z[1], 0) / sc.length};
}
async function weekCard(y, p, goat, spin = 0) {
  const R = weekStar(y, p, goat, spin); if (!R) return;
  const s = R.s, t = team(s, R.tid), label = `${s.year} · ${R.g.reg ? 'Week ' + R.p : periodLabel(s, R.p, R.g.tier, R.g)}`, hot = goat ? '#39ff5a' : '#ff7466';
  const vs = mname(mgrOf(s, R.opp)), d = Math.abs(R.pts - R.os);
  const extra = goat ? `${R.star ? `${pn(R.star[0])} led the way with ${f2(R.star[2])}. ` : ''}${R.pts > R.os ? `Beat ${vs} by ${f2(d)}.` : R.pts < R.os ? `Somehow still lost to ${vs}.` : `Tied ${vs}.`}`
    : R.bm ? `Benched ${pn(R.bm.b[0])} (${f2(R.bm.b[2])}) to start ${pn(R.bm.o[0])} (${f2(R.bm.o[2])}).` : R.os > R.pts ? `Lost to ${vs} by ${f2(d)}.` : `Somehow still beat ${vs}.`;
  const blob = await drawCard(async (c, W, useImgs) => {
    c.textAlign = 'center'; c.fillStyle = goat ? '#e6ff57' : hot; c.font = '700 44px "Barlow Condensed", Arial, sans-serif'; c.fillText(goat ? 'GOAT OF THE WEEK' : 'ROAST OF THE WEEK', W / 2, 250);
    c.fillStyle = '#86a08c'; c.font = '500 32px Barlow, Arial, sans-serif'; c.fillText(label, W / 2, 298);
    await badge(c, s, R.tid, W / 2, 410, 84, useImgs);
    c.textAlign = 'center'; c.fillStyle = '#e6f6e8'; fitText(c, mname(t.owner).toUpperCase(), W / 2, 566, 900, 84);
    c.fillStyle = '#86a08c'; c.font = '500 32px Barlow, Arial, sans-serif'; c.fillText(t.name, W / 2, 610);
    c.fillStyle = hot; fitText(c, f2(R.pts), W / 2, 760, 900, 170);
    c.fillStyle = '#86a08c'; c.font = '500 30px Barlow, Arial, sans-serif';
    c.fillText(`${goat ? 'highest' : 'lowest'} score of the week · ${f2(Math.abs(R.pts - R.avg))} ${goat ? 'over' : 'under'} the league average`, W / 2, 806);
    c.fillStyle = '#e6ff57'; c.font = '700 46px "Barlow Condensed", Arial, sans-serif'; const yy = wrapText(c, R.line.toUpperCase(), W / 2, 876, 900, 52);
    c.fillStyle = '#e6f6e8'; c.font = '500 28px Barlow, Arial, sans-serif'; wrapText(c, extra, W / 2, yy + 4, 900, 36);
  });
  showShare(blob, `bbl-${goat ? 'goat' : 'roast'}-${s.year}-${R.p}.png`, `BBL ${goat ? 'GOAT' : 'roast'} of the week: ${mname(t.owner)}`);
}
const shareRoast = (y, p, spin) => weekCard(y, p, false, spin), shareGoat = (y, p, spin) => weekCard(y, p, true, spin);

// ================================================================ POWER RANKINGS WITH COMMENTARY
const PWC = {
  top: ['{N} sits on the throne and is going to be unbearable about it. {R}.', 'Still the big swinging dick of the league. {R}, and everybody hates it.', '{N} is number one. Somebody please humble this team.', 'Top of the pile at {R}. Smug does not begin to cover it.'],
  rise: ['Up {D}. {N} found a pulse and is now legally a problem.', 'Climbing {D}. Do not look now, but {N} might not be a fraud.', '{N} jumps {D} and is already drafting a victory speech. Calm down.'],
  fall: ['Down {D}. {N} is falling faster than their will to set a lineup.', 'Dropped {D}. The wheels are off and the car is on fire.', '{N} slides {D}. Whatever that was last week, never do it again.'],
  hot: ['{K} straight wins. {N} is hotter than a gas-station burrito.', 'Winners of {K} in a row. Annoying, loud and currently correct.', '{K} in a row. {N} is feeling themselves, and the rest of us have to watch.'],
  cold: ['{K} straight losses. {N} is colder than a porta-potty seat in January.', 'Lost {K} in a row. The season is circling the drain and {N} is the drain.', '{K} straight Ls. Somebody check {N} for a pulse.'],
  last: ['Dead last. {N} is not in a slump, this is just who they are.', 'Bottom of the barrel. The punishment is calling and {N} should pick up.', 'Last place at {R}. Nowhere to go but up, and {N} will still find a way down.'],
  bottom: ['{R}. {N} is one bad week from the basement and playing like they want to live there.', 'Mediocre would be a promotion. {R}.', '{N} is hanging around the bottom like a fart in an elevator.'],
  mid: ['Perfectly mid. {N} is the plain bagel of this league. {R}.', '{R}. Not good, not bad, just kind of there, like a divorced uncle at a wedding.', '{N} is stuck in the middle with no plan and no shame.', 'Aggressively average. {N} could vanish for a week and nobody would notice.'],
  high: ['Right there. {N} smells blood, and possibly Fireball.', '{R} and knocking on the door. Somebody upstairs is getting nervous.', 'A real contender, which nobody wanted to say out loud.'],
};
function powerLines(s, w) {
  const x = XS(s.year), cur = x.power[w] || [], prev = x.power[w - 1], n = cur.length, used = {};
  return cur.map(([tid], i) => {
    const rk = i + 1, was = prev ? prev.findIndex(r => r[0] === tid) + 1 : 0, d = was ? was - rk : 0;
    const rows = (x.tw[tid] || []).filter(z => z.wk <= w), rec_ = rec(rows.filter(z => z.res === 'W').length, rows.filter(z => z.res === 'L').length, rows.filter(z => z.res === 'T').length);
    let k = 0; const lastRes = rows.length ? rows[rows.length - 1].res : ''; for (let j = rows.length - 1; j >= 0 && rows[j].res === lastRes; j--) k++;
    const kind = rk === n ? 'last' : rk === 1 ? 'top' : lastRes === 'L' && k >= 3 ? 'cold' : lastRes === 'W' && k >= 3 ? 'hot' : d <= -2 ? 'fall' : d >= 2 ? 'rise' : rk <= 3 ? 'high' : rk > n * 0.66 ? 'bottom' : 'mid';
    // a seeded pick that does not repeat a line inside one week
    const rnd = chatRng(s.year * 1000 + w * 53 + tid * 11), bank = PWC[kind]; let j = Math.floor(rnd() * bank.length); used[kind] = used[kind] || []; for (let q = 0; q < bank.length && used[kind].includes(j); q++) j = (j + 1) % bank.length; used[kind].push(j);
    const line = bank[j].replace(/\{(\w)\}/g, (_, c) => ({N: mname(mgrOf(s, tid)), R: rec_, K: k, D: plural(Math.abs(d), 'spot')})[c]);
    return {tid, rk, d, line};
  });
}
const _pwl = {};
function powerLine(s, w, tid) { const k = s.year + '/' + w; _pwl[k] = _pwl[k] || powerLines(s, w); const z = _pwl[k].find(q => q.tid === tid); return z ? z.line : ''; }
// A power-rankings team cell with a small "i" button. Tapping it opens that team's one-line
// commentary under its row; tapping again closes it. Kept behind the button so the table stays clean.
function pwChip(s, tid, w, tag) {
  const line = w ? powerLine(s, +w, tid) : '';
  return `<span class="pwt">${tchip(s, tid, tag ? ' · ' + hotcold(tag) : '')}${line ? `<button type="button" class="ibtn" aria-label="Commentary on ${esc(team(s, tid).name)}" aria-expanded="false" data-t="${esc(line)}" onclick="pwTip(this)">${ic('info')}</button>` : ''}</span>`;
}
// the open line is exactly as wide as the visible part of the table, also when the table scrolls sideways
function pwFit() { document.querySelectorAll('tr.pwx td > div').forEach(d => { const box = d.closest('.tw') || d.closest('table').parentElement; d.style.width = box.clientWidth + 'px';
  // and its text starts under the team name
  const prev = d.closest('tr').previousElementSibling, cn = prev && prev.querySelector('.cn'); if (cn) d.style.paddingLeft = Math.max(14, Math.round((cn.getBoundingClientRect().left - box.getBoundingClientRect().left) / zoomOf())) + 'px'; }); }
addEventListener('resize', pwFit);
function pwTip(b) {
  const tr = b.closest('tr'), nx = tr.nextElementSibling, open = !!nx && nx.classList.contains('pwx');
  if (open) nx.remove();
  else { const r = document.createElement('tr'), td = document.createElement('td'), d = document.createElement('div'); r.className = 'pwx'; td.colSpan = tr.cells.length; d.textContent = b.dataset.t; td.appendChild(d); r.appendChild(td); tr.after(r); pwFit(); }
  b.setAttribute('aria-expanded', String(!open)); b.classList.toggle('on', !open);
}
