// ================================================================ PLAYOFF AND TITLE ODDS
const pct0 = v => v >= 99.95 ? '100%' : v <= 0 ? '–' : v < 1 ? '<1%' : Math.round(v) + '%';
const oddsCell = v => ({h: `<span class="${v >= 50 ? 'pos' : ''}">${pct0(v)}</span>`, v});
function oddsSection(s) {
  let O = XS(s.year).odds; if (!O || s.champ) return '';
  // while games are on, the same live numbers as the Live page's "What it means" (pages_l.js)
  let live = false;
  if (s === liveSeason() && LIVE.games && LIVE.games.length) {
    const {keys, mean} = liveMean(s, LIVE.games);
    if (mean.length) { live = true; O = {...O}; mean.forEach(m => { O[m.t.tid] = {...O[m.t.tid]}; keys.forEach(([k], i) => { O[m.t.tid][k] = m.now[i]; }); }); }
  }
  const rows = s.teams.map(t => ({t, o: O[t.id]})).filter(z => z.o && (s.regDone ? z.o.po > 0 : true)).sort((a, b) => b.o.title - a.o.title || b.o.po - a.o.po);
  const byes = rows.some(z => z.o.bye > 0 && z.o.bye < 100) || (!s.regDone && rows.some(z => z.o.bye > 0));
  const cols = [{t: 'Team', l: 1}].concat(s.regDone ? [] : [{t: 'Playoffs'}].concat(byes ? [{t: 'Bye'}] : [])).concat([{t: 'Final'}, {t: 'Title'}]).concat(s.regDone ? [] : [{t: 'Projected wins'}]);
  return sec(s.regDone ? 'Title odds' : 'Playoff odds', table(cols, rows.map(z => [tchip(s, z.t.id)].concat(s.regDone ? [] : [oddsCell(z.o.po)].concat(byes ? [oddsCell(z.o.bye)] : [])).concat([oddsCell(z.o.final), oddsCell(z.o.title)]).concat(s.regDone ? [] : [f1(z.o.wins)]))),
    `${live ? '<span class="lv">Live</span>: updates with the scores. ' : ''}From 10,000 simulated finishes to the season. Each team scores around its season average, with the league's usual week-to-week swing${s.regDone ? '; games in play use ESPN\'s projection for what is left to play' : ''}. Our estimate, not ESPN's.`);
}
function oddsChart(s) {
  const W = XS(s.year).oddsWeeks; if (!W || W.weeks.length < 2) return '';
  const series = s.teams.map(t => ({label: team(s, t.id).name, short: mname(t.owner), color: mcolor(t.owner), pts: W.weeks.map((w, i) => [i, W.po[t.id][i]])}));
  return sec('Playoff odds by week', lineChart(series, W.weeks.map(w => 'W' + w), {yfmt: v => v + '%', tfmt: v => pct0(v), xtitle: i => 'After week ' + W.weeks[i]}),
    'Each team\'s chance of making the playoffs as the season went on, from simulating the rest of the schedule after every week. Tap a name to spotlight one team.');
}

// ================================================================ WEEKLY AWARDS (recap page)
function weeklyAwards(s, p, L, wg) {
  const x = XS(s.year), wks = weeksOf(s, p), single = wks.length === 1, out = [];
  const starters = tid => (L[tid] || []).filter(r => !isBench(r[1]) && r[2] != null);
  const all = wg.flatMap(g => [g.h, g.a]).flatMap(t => starters(t).map(r => ({t, r})));
  const aw = (icn, cls, label, who, detail, href) => out.push(`<a class="award ${cls}" href="${href}">${who.img}<div><div class="k">${ic(icn)} ${label}</div><b>${esc(who.name)}</b><div class="sub">${detail}</div></div></a>`);
  const T = tid => ({img: tlogo(s, tid, 38), name: team(s, tid).name}), P = pi => ({img: headshot(pi, 38), name: pn(pi)});
  const sc = wg.flatMap(g => [[g.h, g.hs, g], [g.a, g.as, g]]).sort((a, b) => b[1] - a[1]);
  if (sc.length) aw('trophy', 'win', single ? 'Team of the week' : 'Team of the round', T(sc[0][0]), `${f2(sc[0][1])} points, the ${single ? 'week' : 'round'}'s best${single ? '' : ' (two weeks)'}`, `#/team/${s.year}/${sc[0][0]}`);
  if (single) {
    const withProj = all.filter(z => z.r[3] != null);
    const boom = withProj.slice().sort((a, b) => (b.r[2] - b.r[3]) - (a.r[2] - a.r[3]))[0];
    const bust = withProj.filter(z => z.r[3] >= 8).sort((a, b) => (a.r[2] - a.r[3]) - (b.r[2] - b.r[3]))[0];
    if (boom && boom.r[2] - boom.r[3] > 0) aw('flame', '', 'Boom of the week', P(boom.r[0]), `${f2(boom.r[2])} points, ${f2(boom.r[2] - boom.r[3])} over projection · ${esc(team(s, boom.t).name)}`, `#/player/${boom.r[0]}`);
    if (bust && bust.r[2] - bust.r[3] < 0) aw('snow', 'lose', 'Bust of the week', P(bust.r[0]), `${f2(bust.r[2])} points, ${f2(bust.r[3] - bust.r[2])} under projection · ${esc(team(s, bust.t).name)}`, `#/player/${bust.r[0]}`);
    // best pickup: added this week and started right away
    const adds = s.tx.filter(z => wks.includes(z.wk)).flatMap(z => z.add.map(pi => ({pi, t: z.team})));
    const pick = adds.map(a => ({...a, r: starters(a.t).find(r => r[0] === a.pi)})).filter(a => a.r).sort((a, b) => b.r[2] - a.r[2])[0];
    if (pick && pick.r[2] > 0) aw('swap', '', 'Pickup of the week', P(pick.pi), `${f2(pick.r[2])} points in the lineup the week ${esc(team(s, pick.t).name)} added him`.replace(' him', pick.pi != null && ppos(pick.pi) === 'D/ST' ? ' it' : ' him'), `#/player/${pick.pi}`);
  }
  // worst benching: biggest gap between a bench player and the starter he could have replaced
  let miss = null;
  wg.flatMap(g => [g.h, g.a]).forEach(t => { const rows = L[t] || []; rows.filter(r => r[1] === 20 && r[2] != null).forEach(b => rows.filter(r => !isBench(r[1]) && ppos(r[0]) === ppos(b[0]) && r[2] != null).forEach(o => { const d = b[2] - o[2]; if (d > 0 && (!miss || d > miss.d)) miss = {t, b, o, d}; })); });
  if (miss) aw('alert', 'lose', 'Benching of the week', P(miss.b[0]), `${f2(miss.b[2])} on ${esc(team(s, miss.t).name)}'s bench while ${esc(pn(miss.o[0]))} started for ${f2(miss.o[2])}`, `#/team/${s.year}/${miss.t}`);
  if (wg[0] && wg[0].reg) {
    const row = tid => (x.tw[tid] || []).find(z => z.wk === p), res = wg.filter(g => g.win !== 'TIE').map(g => ({w: g.win === 'HOME' ? g.h : g.a, l: g.win === 'HOME' ? g.a : g.h, g}));
    const lucky = res.map(z => ({...z, r: row(z.w)})).filter(z => z.r).sort((a, b) => a.r.apW - b.r.apW)[0];
    const robbed = res.map(z => ({...z, r: row(z.l)})).filter(z => z.r).sort((a, b) => b.r.apW - a.r.apW)[0];
    if (lucky && lucky.r.apL > lucky.r.apW) aw('star', '', 'Luckiest win', T(lucky.w), `Won with the ${ord(lucky.r.rank)}-best score; would have lost to ${plural(lucky.r.apL, 'other team')}`, gameLink(lucky.g));
    if (robbed && robbed.r.apW > robbed.r.apL) aw('versus', 'lose', 'Toughest loss', T(robbed.l), `Lost with the ${ord(robbed.r.rank)}-best score; would have beaten ${plural(robbed.r.apW, 'other team')}`, gameLink(robbed.g));
  }
  return out.length ? sec('Weekly awards', `<div class="awards wk">${out.join('')}</div>`) : '';
}

// ================================================================ COMPARE TWO MANAGERS
TITLES.compare = 'Compare managers';
function cmpRow(label, a, b, better, av, bv) {
  const an = num(av != null ? av : a), bn = num(bv != null ? bv : b), ok = better && an != null && bn != null && an !== bn;
  const aw = ok && (better === 'hi' ? an > bn : an < bn), bw = ok && !aw;
  return `<div class="cr"><span class="${aw ? 'best' : ''}">${a}</span><span class="k">${label}</span><span class="${bw ? 'best' : ''}">${b}</span></div>`;
}
PAGES.compare = (a, b, y = 'all') => {
  if (!X.managers[a]) a = render.me || mids[0];
  if (!X.managers[b] || b === a) b = (X.managers[a].rival || {}).arch && X.managers[a].rival.arch !== a ? X.managers[a].rival.arch : mids.find(m => m !== a);
  const yrs = S.filter(s => s.teams.some(t => t.owner === a || t.owner === b)).map(s => s.year).reverse();
  y = yrs.includes(+y) ? String(y) : 'all';
  const A = X.managers[a], B = X.managers[b], link = (p, q, yy = y) => `#/compare/${p}/${q}/${yy}`;
  const picks = `<div class="row">${select('Manager', mids.filter(m => m !== b).map(m => [link(m, b), mname(m)]), link(a, b))}${select('Against', mids.filter(m => m !== a).map(m => [link(a, m), mname(m)]), link(a, b))}${select('Season', [[link(a, b, 'all'), 'All time']].concat(yrs.map(z => [link(a, b, z), String(z)])), link(a, b))}</div>`;
  const h = h2hFor(a, b, y), span = y === 'all' ? '' : ` in ${y}`;
  const h2h = sec('Head to head' + span, h ? `${stats([card(`${esc(mname(a))} vs ${esc(mname(b))}`, rec(h.w, h.l, h.t), plural(h.w + h.l + h.t, 'game') + ', playoffs included'), card('Points', f2(h.pf) + '–' + f2(h.pa)), card('Streak', h.streak || '–', esc(mname(a)) + "'s view")])}<a class="btn" href="#/versus/${a}/${b}/${y}" data-to="rivalry">Full rivalry →</a>` : empty(y === 'all' ? 'They have never played each other.' : `They did not play each other in ${y}.`));
  // rating over time on one shared week axis
  const hist = m => (X.elo.history[m] || []).filter(q => inYear(y, q[0]));
  const keys = [...new Set([a, b].flatMap(m => hist(m).map(q => q[0] * 100 + q[1])))].sort((p, q) => p - q);
  const series = [a, b].map((m, i) => ({label: mname(m), color: i ? C_BLUE : C_ACC, pts: hist(m).map(q => [keys.indexOf(q[0] * 100 + q[1]), q[2]])}));
  const rating = keys.length > 1 ? sec('League rating' + (y === 'all' ? ' over time' : span), lineChart(series, keys.map(k => 'W' + (k % 100)), {ref: 1500, xgroup: keys.map(k => String(Math.floor(k / 100))), xtitle: i => `${Math.floor(keys[i] / 100)} · week ${keys[i] % 100}`}), 'Elo rating after every game. The dashed line is the 1500 everyone starts at.') : '';
  const seasons = sec('Season by season', table([{t: 'Season'}, {t: esc(mname(a)), l: 1}, {t: esc(mname(b)), l: 1}], S.slice().reverse().map(s => { const cell = m => { const t = s.teams.find(t => t.owner === m); return t ? `<a href="#/team/${s.year}/${t.id}">${esc(t.name)}</a><div class="sub">${rec(t.w, t.l, t.t)} · ${s.champ ? ord(t.rank) : 'seed ' + (t.seed || '–')}</div>` : '<span class="sub">–</span>'; }; return [`<a href="${link(a, b, s.year)}">${s.year}</a>`, cell(a), cell(b)]; }), {sort: false, stack: false}), 'Tap a year to compare just that season.');
  const title = `<div class="ph"><h1>Compare managers</h1></div>${picks}`;
  if (y !== 'all') {   // one season: their two teams side by side
    const s = SY(y), x = XS(y), tm = m => s.teams.find(t => t.owner === m), ta = tm(a), tb = tm(b);
    const T = t => t ? x.team[t.id] || {} : {}, Ta = T(ta), Tb = T(tb), no = '–';
    const v = (t, f) => t ? f(t, T(t)) : no, n = (t, f) => t ? f(t, T(t)) : null;
    const bd = (m, kind) => X.badges.reduce((q, z) => q + (z.kind === kind ? z.earned.filter(e => e.m === m && e.y === s.year).length : 0), 0);
    const head = (m, t) => t ? `<a class="mh" style="--tc:${tcolor(s, t.id)}" href="#/team/${y}/${t.id}">${tlogo(s, t.id, 54)}<b>${esc(t.name)}</b><span class="sub">${esc(mname(m))}</span><span class="big">${rec(t.w, t.l, t.t)}</span><span class="sub">${s.champ ? ord(t.rank) + ' place' : 'seed ' + (t.seed || '–')}</span></a>` : `<div class="mh">${mlogo(m, 54)}<b>${esc(mname(m))}</b><span class="sub">not in the league in ${y}</span></div>`;
    const row = (label, f, better, nf) => cmpRow(label, v(ta, f), v(tb, f), ta && tb ? better : null, n(ta, nf || f), n(tb, nf || f));
    const gr = t => (x.grades[t.id] || {});
    const rows = [
      row('Record', t => rec(t.w, t.l, t.t), 'hi', t => (t.w + t.t / 2) / ((t.w + t.l + t.t) || 1)), row(s.champ ? 'Final place' : 'Seed', t => (s.champ ? t.rank : t.seed) ? ord(s.champ ? t.rank : t.seed) : '–', 'lo', t => (s.champ ? t.rank : t.seed) || null),
      row('All-play record', (t, q) => rec(q.apW, q.apL, q.apT), 'hi', (t, q) => q.apPct), row('Points for', t => f2(t.pf), 'hi', t => t.pf), row('Points against', t => f2(t.pa), null, t => t.pa),
      row('Season score', (t, q) => q.score == null ? '–' : q.score, 'hi', (t, q) => q.score), row('Weekly high scores', (t, q) => q.highs, 'hi'), row('Luck', (t, q) => sgn(q.luck), 'hi', (t, q) => q.luck),
      row('Schedule (opp. per game)', (t, q) => f2(q.sos), null, (t, q) => q.sos), row('Lineup efficiency', (t, q) => pc(q.coach), 'hi', (t, q) => q.coach),
      row('Draft', t => s.picks.length && gr(t).grade ? `${gr(t).grade} (${sgn(gr(t).value)})` : '–', 'hi', t => s.picks.length ? gr(t).value : null), row('Move value', (t, q) => sgn(q.txValue), 'hi', (t, q) => q.txValue),
      cmpRow('Achievements', ta ? bd(a, 'good') : no, tb ? bd(b, 'good') : no, ta && tb ? 'hi' : null), cmpRow('Blunders', ta ? bd(a, 'bad') : no, tb ? bd(b, 'bad') : no, ta && tb ? 'lo' : null)].join('');
    return `${title}<div class="mhead">${head(a, ta)}<span class="vs">vs</span>${head(b, tb)}</div>
  <div class="cmp">${rows}</div>
  <p class="note">The ${y} season only; the better number in each row is highlighted. Regular-season figures.</p>
  ${h2h}${rating}${seasons}`;
  }
  const held = m => X.records.filter(r => !dubious(r) && r.top[0] && r.top[0].m === m).length;
  const head = m => { const C = X.managers[m]; return `<a class="mh" href="#/manager/${m}">${mlogo(m, 54)}<b>${esc(mname(m))}</b><span class="sub">${C.years[0]}–${C.years[C.years.length - 1]} · ${plural(C.seasons, 'season')}</span><span class="big">${C.rating}</span><span class="sub">league rating</span></a>`; };
  const rows = [
    cmpRow('Record', rec(A.w, A.l, A.t), rec(B.w, B.l, B.t), 'hi', A.winPct, B.winPct), cmpRow('Win %', p3(A.winPct), p3(B.winPct), 'hi', A.winPct, B.winPct),
    cmpRow('All-play %', p3(A.apPct), p3(B.apPct), 'hi', A.apPct, B.apPct), cmpRow('Points per game', f2(A.ppg), f2(B.ppg), 'hi'),
    cmpRow('Titles', A.titles, B.titles, 'hi'), cmpRow('Medals', A.medals, B.medals, 'hi'), cmpRow('Playoff trips', A.playoffApps, B.playoffApps, 'hi'),
    cmpRow('Playoff record', rec(A.poW, A.poL), rec(B.poW, B.poL), 'hi', A.poW + A.poL ? A.poW / (A.poW + A.poL) : null, B.poW + B.poL ? B.poW / (B.poW + B.poL) : null),
    cmpRow('Weekly high scores', A.highs, B.highs, 'hi'), cmpRow('Luck', sgn(A.luck), sgn(B.luck), 'hi', A.luck, B.luck),
    cmpRow('Lineup efficiency', pc(A.coach), pc(B.coach), 'hi', A.coach, B.coach), cmpRow('Draft value', sgn(A.draftValue), sgn(B.draftValue), 'hi', A.draftValue, B.draftValue),
    cmpRow('Move value', sgn(A.txValue), sgn(B.txValue), 'hi', A.txValue, B.txValue), cmpRow('Records held', held(a), held(b), 'hi'),
    cmpRow('Achievements', badgeCount(a, 'good'), badgeCount(b, 'good'), 'hi'), cmpRow('Blunders', badgeCount(a, 'bad'), badgeCount(b, 'bad'), 'lo')].join('');
  return `${title}<div class="mhead">${head(a)}<span class="vs">vs</span>${head(b)}</div>
  <div class="cmp">${rows}</div>
  <p class="note">All time; the better number in each row is highlighted. Regular-season games unless it says playoffs.</p>
  ${h2h}${seasons}${rating}`;
};

// ================================================================ SHARE CARDS (an image of a result or a record)
const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
function fitText(c, text, x, y, maxW, size, weight = 700, font = 'Barlow Condensed') {
  do { c.font = `${weight} ${size}px "${font}", "Arial Narrow", Arial, sans-serif`; size -= 2; } while (c.measureText(text).width > maxW && size > 18);
  c.fillText(text, x, y);
}
async function drawCard(paint, tc) {   // tc: a team's color for the glow and border (league green when none)
  const W = 1080, logo = await loadImg('logo.jpg'), rgb = /^#[0-9a-f]{6}$/i.test(tc || '') ? [1, 3, 5].map(i => parseInt(tc.slice(i, i + 2), 16)).join(',') : '57,255,90';
  const base = (c, useImgs) => {
    c.fillStyle = '#030604'; c.fillRect(0, 0, W, W);
    [[540, -60, 760, .34], [1080, 660, 520, .16], [0, 980, 520, .15]].forEach(([x, y, r, a]) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(0, 0, W, W); });
    c.strokeStyle = `rgba(${rgb},.55)`; c.lineWidth = 3; c.beginPath(); c.roundRect(24, 24, W - 48, W - 48, 44); c.stroke();
    if (useImgs && logo) { c.save(); c.beginPath(); c.roundRect(64, 60, 104, 104, 22); c.clip(); c.drawImage(logo, 64, 60, 104, 104); c.restore(); }
    c.fillStyle = '#39ff5a'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; fitText(c, (D.siteName || '').toUpperCase(), useImgs && logo ? 192 : 64, 112, 800, 54);
  };
  // a fresh canvas each try: once a blocked picture has been drawn on a canvas it can never be saved
  const run = async useImgs => { const cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d'); base(c, useImgs); await paint(c, W, useImgs); return new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error('no image')), 'image/png'); } catch (e) { rej(e); } }); };
  try { return await run(true); } catch (e) { return run(false); }   // a picture from another site can block saving: redo without pictures
}
// a round team badge: the logo when it can be drawn, otherwise initials
async function badge(c, s, tid, x, y, r, useImgs) {
  const t = team(s, tid), src = logoOf(s, t), im = useImgs ? await loadImg(src) : null;
  c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); c.fillStyle = '#132018'; c.fill(); c.strokeStyle = tcolor(s, tid); c.lineWidth = 5; c.stroke(); c.clip();
  let ok = false; if (im) { try { const pad = /\.svg$/.test(src) ? r * .25 : 0; c.drawImage(im, x - r + pad, y - r + pad, 2 * (r - pad), 2 * (r - pad)); ok = true; } catch (e) {} }
  if (!ok) { c.fillStyle = tcolor(s, tid); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${r * .7}px "Barlow Condensed", Arial, sans-serif`; c.fillText((t.abbrev || t.name).slice(0, 4), x, y + 4); }
  c.restore(); c.textBaseline = 'alphabetic';
}
function showShare(blob, name, title) {
  const url = URL.createObjectURL(blob), file = new File([blob], name, {type: 'image/png'});
  $('#shareimg').src = url; const dl = $('#sharedl'); dl.href = url; dl.download = name;
  const go = $('#sharego'), can = navigator.canShare && navigator.canShare({files: [file]});
  go.hidden = !can; go.onclick = () => navigator.share({files: [file], title}).catch(() => {});
  document.body.classList.add('sharing');
}
function closeShare() { document.body.classList.remove('sharing'); }
async function shareGame(y, i) {
  const s = SY(y), g = G.find(z => z.s === s && z.i === +i); if (!g) return;
  const label = `${y} · ${g.reg ? 'Week ' + g.p : periodLabel(s, g.p, g.tier, g)}`;
  const blob = await drawCard(async (c, W, useImgs) => {
    c.fillStyle = '#e6f6e8'; c.textAlign = 'center'; fitText(c, label.toUpperCase(), W / 2, 272, 900, 64);
    const sides = [[g.h, g.hs, g.win === 'HOME'], [g.a, g.as, g.win === 'AWAY']];
    for (let k = 0; k < 2; k++) {
      const [tid, sc, won] = sides[k], yy = 420 + k * 270, t = team(s, tid);
      c.fillStyle = won ? 'rgba(57,255,90,.13)' : 'rgba(255,255,255,.05)'; c.strokeStyle = won ? 'rgba(57,255,90,.6)' : 'rgba(255,255,255,.14)'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(64, yy - 96, W - 128, 224, 36); c.fill(); c.stroke();
      await badge(c, s, tid, 170, yy + 16, 76, useImgs);
      c.textAlign = 'left'; c.fillStyle = won ? '#e6f6e8' : '#a9b9ad'; fitText(c, t.name.toUpperCase(), 276, yy + 8, 430, 62);
      c.fillStyle = '#86a08c'; c.font = '500 34px Barlow, Arial, sans-serif'; c.fillText(`${mname(t.owner)} · ${rec(t.w, t.l, t.t)}`, 278, yy + 62);
      c.textAlign = 'right'; c.fillStyle = won ? '#39ff5a' : '#a9b9ad'; fitText(c, f2(sc), W - 100, yy + 46, 280, 104);
    }
    c.textAlign = 'center'; c.fillStyle = '#86a08c'; c.font = '500 34px Barlow, Arial, sans-serif';
    c.fillText(g.win === 'TIE' ? 'Tie game' : `Decided by ${f2(g.margin)} points`, W / 2, 962);
  });
  showShare(blob, `bbl-${y}-${g.reg ? 'week-' + g.p : 'playoffs'}.png`, label);
}
async function shareRecord(id) {
  const r = RECS[id], e = r && r.top[0]; if (!e) return;
  const s = e.y ? SY(e.y) : null, who = e.pi != null ? pn(e.pi) : e.tid != null && s ? team(s, e.tid).name : mname(e.m);
  const blob = await drawCard(async (c, W, useImgs) => {
    c.textAlign = 'center'; c.fillStyle = '#e6ff57'; c.font = '600 34px Barlow, Arial, sans-serif'; c.fillText('LEAGUE RECORD', W / 2, 262);
    c.fillStyle = '#e6f6e8'; fitText(c, r.name.toUpperCase(), W / 2, 344, 940, 78);
    c.fillStyle = '#39ff5a'; fitText(c, String(fmtRec(r, e.v)), W / 2, 560, 900, 220);
    c.fillStyle = '#86a08c'; c.font = '500 40px Barlow, Arial, sans-serif'; c.fillText(unitOf(r, e.v), W / 2, 618);
    if (e.tid != null && s) await badge(c, s, e.tid, W / 2, 730, 66, useImgs);
    c.textAlign = 'center'; c.fillStyle = '#e6f6e8'; fitText(c, who.toUpperCase(), W / 2, 866, 900, 60);
    c.fillStyle = '#86a08c'; c.font = '500 34px Barlow, Arial, sans-serif';
    c.fillText([e.pi != null || (e.tid != null && s) ? mname(e.m) : '', e.y, e.wk ? 'week ' + e.wk : ''].filter(Boolean).join(' · '), W / 2, 920);
  });
  showShare(blob, `bbl-record-${id}.png`, r.name);
}

// ================================================================ MATCHUP PREVIEW (an upcoming game, player by player)
TITLES.preview = 'Matchup preview';
// a bench player's points this week with ESPN's projection under them (matchup preview and live box score)
const benchVal = (pts, proj) => `<span class="bnv"><b>${pts != null ? f2(pts) : '–'}</b>${proj != null ? `<small>projected ${f2(proj)}</small>` : ''}</span>`;
const shortName = n => { const p = String(n).split(' '); return p.length > 1 && !/D\/ST$/.test(n) ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
PAGES.preview = (y, p, h) => {
  const s = SY(y), u = s && (s.upcoming || []).find(z => z.p === +p && z.h === +h), i = u ? s.upcoming.indexOf(u) : -1;
  const played = s && !u ? G.find(z => z.s === s && z.p === +p && z.h === +h) : null;
  if (played) return `<div class="ph"><h1>Matchup preview</h1></div><p class="lede">This game has been played. Here is how it ended:</p><div class="games">${gameCard(played, `${played.y} · ${gameWhen(s, played.p, played.tier, played)}`)}</div><div class="row"><a class="btn" href="${gameLink(played)}">Full box score →</a></div>`;
  if (!u) return `<div class="ph"><h1>Matchup preview</h1></div><p class="lede">That game is not on the upcoming schedule any more. It has probably been played: look for it in Gamecenter.</p><div class="row"><a class="btn" href="#/games${s ? '/' + s.year : ''}">Gamecenter →</a><a class="btn" href="#/">Home →</a></div><p class="note">Previews only exist for games that have not finished.</p>`;
  const wks = weeksOf(s, u.p), wk = wks.find(w => s.preview && s.preview[w]), L = wk != null ? s.preview[wk] : null;
  const rowsOf = tid => L && L[tid] ? L[tid] : (s.rosters[tid] || []).map(r => [r[0], r[1], null, null, '']);   // no projections yet: current roster
  const H = rowsOf(u.h), A = rowsOf(u.a), st = rows => rows.filter(r => !isBench(r[1])), bn = rows => rows.filter(r => isBench(r[1]));
  const live = u.hl != null || u.al != null, wc = gameChance(s, u), hPct = wc == null ? null : Math.round(wc * 100);
  const x = XS(s.year), pwW = Object.keys(x.power).map(Number).sort((a, b) => a - b), pw = tid => pwW.length ? x.power[pwW[pwW.length - 1]].findIndex(r => r[0] === tid) + 1 : null;
  const ppg = tid => { const r = x.tw[tid] || []; return r.length ? r.reduce((q, z) => q + z.pts, 0) / r.length : null; };
  const head = (tid, proj, lv, pct) => { const t = team(s, tid); return `<a style="--tc:${tcolor(s, tid)}" class="mh${pct != null && pct >= 50 ? ' w' : ''}" href="#/team/${s.year}/${tid}">${tlogo(s, tid, 54)}<b>${esc(t.name)}</b><span class="sub">${esc(mname(t.owner))} · ${rec(t.w, t.l, t.t)}</span><span class="big">${lv != null ? f2(lv) : proj != null ? f2(proj) : '–'}</span><span class="sub">${lv != null ? `live · projected ${f2(proj)}` : proj != null ? 'projected' : 'no projection yet'}${pct != null ? ` · ${pct}% to win` : ''}</span></a>`; };
  const O = x.odds || {}, hh = h2hFor(mgrOf(s, u.h), mgrOf(s, u.a)), hm = mgrOf(s, u.h), am = mgrOf(s, u.a);
  const cmp = [
    u.hp != null ? cmpRow('Projected points', f2(u.hp), f2(u.ap), 'hi') : '', (l => l && !live ? cmpRow('Line · O/U ' + l.total.toFixed(1), !l.spread ? 'PK' : l.fav === 'h' ? '−' + l.spread.toFixed(1) : '+' + l.spread.toFixed(1), !l.spread ? 'PK' : l.fav === 'a' ? '−' + l.spread.toFixed(1) : '+' + l.spread.toFixed(1)) : '')(betLine(u.hp, u.ap)), hPct != null ? cmpRow('Win chance', hPct + '%', (100 - hPct) + '%', 'hi', hPct, 100 - hPct) : '',
    team(s, u.h).seed && team(s, u.a).seed ? cmpRow('Seed', team(s, u.h).seed, team(s, u.a).seed, 'lo') : '', cmpRow('Streak', teamStreak(s, u.h, u.p), teamStreak(s, u.a, u.p)),
    ppg(u.h) != null && ppg(u.a) != null ? cmpRow('Points per game', f2(ppg(u.h)), f2(ppg(u.a)), 'hi') : '', pw(u.h) ? cmpRow('Power rank', pw(u.h), pw(u.a), 'lo') : '',
    O[u.h] && O[u.a] && (O[u.h].title || O[u.a].title) ? cmpRow('Title odds', pct0(O[u.h].title), pct0(O[u.a].title), 'hi', O[u.h].title, O[u.a].title) : ''].join('');
  // starters side by side, slot by slot
  const cell = (r, other, side) => { if (!r) return `<div class="pc ${side}"></div>`; const [pi, , pts, proj] = r, val = pts != null ? pts : proj, ov = other ? (other[2] != null ? other[2] : other[3]) : null;
    return `<a class="pc ${side}${val != null && ov != null && val > ov ? ' up' : ''}" href="#/player/${pi}/${s.year}/w${wk || weeksOf(s, u.p)[0]}">${headshot(pi, 30)}<span class="pcn"><b>${esc(shortName(pn(pi)))}${injTag(pi)}</b><span class="sub">${esc([ppos(pi), pnfl(pi)].filter(Boolean).join(' · '))}</span></span><span class="pcv">${val != null ? f2(val) : '–'}${pts != null && proj != null ? `<small>projected ${f2(proj)}</small>` : ''}</span></a>`; };
  const sh = st(H), sa = st(A), n = Math.max(sh.length, sa.length);
  const duel = Array.from({length: n}, (_, k) => `<div class="pr">${cell(sh[k], sa[k], 'l')}<span class="slot">${SLOTN[(sh[k] || sa[k])[1]] || '?'}</span>${cell(sa[k], sh[k], 'r')}</div>`).join('');
  const sum = rows => rows.some(r => r[3] != null) ? rows.reduce((q, r) => q + (r[3] || 0), 0) : null;
  const act = rows => rows.some(r => r[2] != null) ? rows.reduce((q, r) => q + (r[2] || 0), 0) : null;   // points so far, once games start
  const benchList = (tid, rows) => `<div><h3>${esc(team(s, tid).name)} bench</h3><div class="list">${bn(rows).map(r => `<a class="li bnp" href="#/player/${r[0]}/${s.year}/w${wk || weeksOf(s, u.p)[0]}">${headshot(r[0], 26)}<span class="bnn">${esc(pn(r[0]))}${injTag(r[0])} <span class="sub">${esc(ppos(r[0]))}${r[1] === 21 ? ' · IR' : ''}</span></span>${benchVal(r[2], r[3])}</a>`).join('') || '<div class="li"><span class="sub">Empty</span></div>'}</div></div>`;
  const others = (s.upcoming || []).map((o, k) => [o, k]).filter(([o, k]) => o.p === u.p && k !== +i);
  return `<div class="tagline">${s.year} · ${periodLabel(s, u.p, u.tier, u)} · ${wkSpan(s, u.p)}${live ? ' · <span class="lv">live</span>' : ' · preview'}</div>
  <div class="mhead">${head(u.h, u.hp, live ? u.hl || 0 : null, hPct)}<span class="vs">vs</span>${head(u.a, u.ap, live ? u.al || 0 : null, hPct == null ? null : 100 - hPct)}</div>
  ${hPct != null ? `<div class="wp big"${wpStyle(s, u.h, u.a)} role="img" aria-label="Win chance ${hPct}% to ${100 - hPct}%"><i style="width:${hPct}%"></i></div>` : ''}
  <div class="cmp">${cmp}</div>
  ${sec('Player by player', `<div class="duel">${duel}</div>${sum(sh) != null ? `<div class="tot">${act(sh) != null ? `Starters so far: <b>${f2(act(sh))}</b> vs <b>${f2(act(sa))}</b> · ` : ''}Projected: <b>${f2(sum(sh))}</b> vs <b>${f2(sum(sa))}</b></div>` : ''}`,
    L ? `The lineups as set right now for week ${wk}, with ESPN's projection for each player${live ? ' (points so far once a player\'s game starts)' : ''}. The higher number in each slot is in green.` : 'Projections appear once ESPN opens the week. These are the current rosters.')}
  <div class="two">${benchList(u.h, H)}${benchList(u.a, A)}</div>
  ${sec('Rivalry', hh ? `${stats([card(`${esc(mname(hm))} vs ${esc(mname(am))}`, rec(hh.w, hh.l, hh.t), 'all-time'), card('Points', f2(hh.pf) + '–' + f2(hh.pa)), card('Streak', hh.streak || '–', esc(mname(hm)) + "'s view")])}` : empty('First meeting.'))}
  <div class="row"><a class="btn" href="#/rivalry/${hm}/${am}">Rivalry page →</a><a class="btn" href="#/versus/${hm}/${am}" data-to="rivalry">Head to head →</a><a class="btn" href="#/compare/${hm}/${am}/${s.year}">Compare the managers →</a></div>
  ${others.length ? sec('Other games this round', `<div class="games">${others.map(([o]) => matchupPreview(s, o)).join('')}</div>`) : ''}
  ${u.hp != null ? `<p class="note">${oddsNote()}</p>` : ''}`;
};

// ---- share card for one manager: all time (y = 'all') or one season
async function shareManager(m, y = 'all') {
  const C = X.managers[m]; if (!C) return;
  const s = y === 'all' ? null : SY(y), t = s ? s.teams.find(q => q.owner === m) : null; if (s && !t) return;
  const [ls, ltid] = mteam(m), T = t ? XS(s.year).team[t.id] || {} : null, gr = t ? XS(s.year).grades[t.id] || {} : null;
  const tiles = t ? [['Record', rec(t.w, t.l, t.t)], [s.champ ? 'Finish' : 'Seed', ord(s.champ ? t.rank : t.seed)], ['Points for', f2(t.pf)], ['All-play', rec(T.apW, T.apL, T.apT)],
      ['Season score', T.score], ['Weekly highs', T.highs], ['Draft grade', gr.grade || '–'], ['Luck', sgn(T.luck)]]
    : [['Record', rec(C.w, C.l, C.t)], ['Win %', p3(C.winPct)], ['Titles', C.titles], ['Medals', C.medals], ['Playoff trips', C.playoffApps], ['Points per game', f2(C.ppg)], ['Weekly highs', C.highs], ['League rating', C.rating]];
  const title = t ? t.name : mname(m), sub = t ? `${mname(m)} · ${s.year} season` : `${plural(C.seasons, 'season')} · ${C.years[0]}–${C.years[C.years.length - 1]} · all time`;
  const medalLine = t ? (XS(s.year).awards.champ === t.id ? 'LEAGUE CHAMPION' : XS(s.year).awards.second === t.id ? 'RUNNER-UP' : XS(s.year).awards.third === t.id ? 'THIRD PLACE' : '') : C.titles ? plural(C.titles, 'championship').toUpperCase() : '';
  const tc = t ? tcolor(s, t.id) : ltid != null ? tcolor(ls, ltid) : '#39ff5a', trgb = [1, 3, 5].map(i => parseInt(tc.slice(i, i + 2), 16)).join(',');
  const blob = await drawCard(async (c, W, useImgs) => {
    if (t || ltid != null) await badge(c, t ? s : ls, t ? t.id : ltid, 170, 300, 92, useImgs);
    c.textAlign = 'left'; c.fillStyle = '#e6f6e8'; fitText(c, title.toUpperCase(), 290, 300, 730, 84);
    c.fillStyle = '#86a08c'; c.font = '500 36px Barlow, Arial, sans-serif'; c.fillText(sub, 292, 352);
    if (medalLine) { c.fillStyle = '#e6ff57'; c.font = '600 32px Barlow, Arial, sans-serif'; c.fillText(medalLine, 292, 400); }
    tiles.forEach(([k, v], i) => {
      const col = i % 2, row = Math.floor(i / 2), x = 64 + col * 488, yy = 448 + row * 132;
      c.fillStyle = `rgba(${trgb},.10)`; c.strokeStyle = `rgba(${trgb},.38)`; c.lineWidth = 2; c.beginPath(); c.roundRect(x, yy, 464, 112, 26); c.fill(); c.stroke();
      c.textAlign = 'left'; c.fillStyle = '#86a08c'; c.font = '600 28px Barlow, Arial, sans-serif'; c.fillText(String(k).toUpperCase(), x + 28, yy + 68);
      c.textAlign = 'right'; c.fillStyle = /^-\d/.test(String(v)) ? '#ff7466' : '#39ff5a'; fitText(c, String(v == null ? '–' : v), x + 436, yy + 78, 220, 64);   // league green; minus numbers red
    });
  }, tc);
  showShare(blob, `bbl-${mname(m).toLowerCase()}-${y}.png`, title);
}
