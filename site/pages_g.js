// ================================================================ PLAYOFF AND TITLE ODDS
const pct0 = v => v >= 99.95 ? '100%' : v <= 0 ? '–' : v < 1 ? '<1%' : Math.round(v) + '%';
const oddsCell = v => ({h: `<span class="${v >= 50 ? 'pos' : ''}">${pct0(v)}</span>`, v});
function oddsSection(s) {
  const O = XS(s.year).odds; if (!O || s.champ) return '';
  const rows = s.teams.map(t => ({t, o: O[t.id]})).filter(z => z.o && (s.regDone ? z.o.po > 0 : true)).sort((a, b) => b.o.title - a.o.title || b.o.po - a.o.po);
  const byes = rows.some(z => z.o.bye > 0 && z.o.bye < 100) || (!s.regDone && rows.some(z => z.o.bye > 0));
  const cols = [{t: 'Team', l: 1}].concat(s.regDone ? [] : [{t: 'Playoffs'}].concat(byes ? [{t: 'Bye'}] : [])).concat([{t: 'Final'}, {t: 'Title'}]).concat(s.regDone ? [] : [{t: 'Proj. wins'}]);
  return sec(s.regDone ? 'Title odds' : 'Playoff odds', table(cols, rows.map(z => [tchip(s, z.t.id)].concat(s.regDone ? [] : [oddsCell(z.o.po)].concat(byes ? [oddsCell(z.o.bye)] : [])).concat([oddsCell(z.o.final), oddsCell(z.o.title)]).concat(s.regDone ? [] : [f1(z.o.wins)]))),
    `From 10,000 simulated finishes to the season. Each team scores around its season average, with the league's usual week-to-week swing${s.regDone ? '; games in play use ESPN\'s projection' : ''}. Our estimate, not ESPN's.`);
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
  if (sc.length) aw('trophy', 'win', 'Team of the week', T(sc[0][0]), `${f2(sc[0][1])} points, the week's best`, `#/team/${s.year}/${sc[0][0]}`);
  if (single) {
    const withProj = all.filter(z => z.r[3] != null);
    const boom = withProj.slice().sort((a, b) => (b.r[2] - b.r[3]) - (a.r[2] - a.r[3]))[0];
    const bust = withProj.filter(z => z.r[3] >= 8).sort((a, b) => (a.r[2] - a.r[3]) - (b.r[2] - b.r[3]))[0];
    if (boom && boom.r[2] - boom.r[3] > 0) aw('flame', '', 'Boom of the week', P(boom.r[0]), `${f1(boom.r[2])} points, ${f1(boom.r[2] - boom.r[3])} over projection · ${esc(team(s, boom.t).name)}`, `#/player/${boom.r[0]}`);
    if (bust && bust.r[2] - bust.r[3] < 0) aw('snow', 'lose', 'Bust of the week', P(bust.r[0]), `${f1(bust.r[2])} points, ${f1(bust.r[3] - bust.r[2])} under projection · ${esc(team(s, bust.t).name)}`, `#/player/${bust.r[0]}`);
    // best pickup: added this week and started right away
    const adds = s.tx.filter(z => wks.includes(z.wk)).flatMap(z => z.add.map(pi => ({pi, t: z.team})));
    const pick = adds.map(a => ({...a, r: starters(a.t).find(r => r[0] === a.pi)})).filter(a => a.r).sort((a, b) => b.r[2] - a.r[2])[0];
    if (pick && pick.r[2] > 0) aw('swap', '', 'Pickup of the week', P(pick.pi), `${f1(pick.r[2])} points in the lineup the week ${esc(team(s, pick.t).name)} added him`.replace(' him', pick.pi != null && ppos(pick.pi) === 'D/ST' ? ' it' : ' him'), `#/player/${pick.pi}`);
  }
  // worst benching: biggest gap between a bench player and the starter he could have replaced
  let miss = null;
  wg.flatMap(g => [g.h, g.a]).forEach(t => { const rows = L[t] || []; rows.filter(r => r[1] === 20 && r[2] != null).forEach(b => rows.filter(r => !isBench(r[1]) && ppos(r[0]) === ppos(b[0]) && r[2] != null).forEach(o => { const d = b[2] - o[2]; if (d > 0 && (!miss || d > miss.d)) miss = {t, b, o, d}; })); });
  if (miss) aw('alert', 'lose', 'Benching of the week', P(miss.b[0]), `${f1(miss.b[2])} on ${esc(team(s, miss.t).name)}'s bench while ${esc(pn(miss.o[0]))} started for ${f1(miss.o[2])}`, `#/team/${s.year}/${miss.t}`);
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
PAGES.compare = (a, b) => {
  if (!X.managers[a]) a = render.me || mids[0];
  if (!X.managers[b] || b === a) b = (X.managers[a].rival || {}).arch && X.managers[a].rival.arch !== a ? X.managers[a].rival.arch : mids.find(m => m !== a);
  const A = X.managers[a], B = X.managers[b], link = (x, y) => `#/compare/${x}/${y}`;
  const held = m => X.records.filter(r => !dubious(r) && r.top[0] && r.top[0].m === m).length;
  const head = m => { const C = X.managers[m]; return `<a class="mh" href="#/manager/${m}">${mlogo(m, 54)}<b>${esc(mname(m))}</b><span class="sub">${C.years[0]}–${C.years[C.years.length - 1]} · ${plural(C.seasons, 'season')}</span><span class="big">${C.rating}</span><span class="sub">league rating</span></a>`; };
  const rows = [
    cmpRow('Record', rec(A.w, A.l, A.t), rec(B.w, B.l, B.t), 'hi', A.winPct, B.winPct), cmpRow('Win %', p3(A.winPct), p3(B.winPct), 'hi', A.winPct, B.winPct),
    cmpRow('All-play %', p3(A.apPct), p3(B.apPct), 'hi', A.apPct, B.apPct), cmpRow('Points per game', f1(A.ppg), f1(B.ppg), 'hi'),
    cmpRow('Titles', A.titles, B.titles, 'hi'), cmpRow('Medals', A.medals, B.medals, 'hi'), cmpRow('Playoff trips', A.playoffApps, B.playoffApps, 'hi'),
    cmpRow('Playoff record', rec(A.poW, A.poL), rec(B.poW, B.poL), 'hi', A.poW - A.poL, B.poW - B.poL),
    cmpRow('Weekly high scores', A.highs, B.highs, 'hi'), cmpRow('Luck', sgn(A.luck), sgn(B.luck), 'hi', A.luck, B.luck),
    cmpRow('Lineup efficiency', pc(A.coach), pc(B.coach), 'hi', A.coach, B.coach), cmpRow('Draft value', sgn(A.draftValue), sgn(B.draftValue), 'hi', A.draftValue, B.draftValue),
    cmpRow('Move value', sgn(A.txValue), sgn(B.txValue), 'hi', A.txValue, B.txValue), cmpRow('Records held', held(a), held(b), 'hi'),
    cmpRow('Achievements', badgeCount(a, 'good'), badgeCount(b, 'good'), 'hi'), cmpRow('Blunders', badgeCount(a, 'bad'), badgeCount(b, 'bad'), 'lo')].join('');
  const h = h2hFor(a, b);
  const seasons = S.slice().reverse().map(s => { const cell = m => { const t = s.teams.find(t => t.owner === m); return t ? `<a href="#/team/${s.year}/${t.id}">${esc(t.name)}</a><div class="sub">${rec(t.w, t.l, t.t)} · ${s.champ ? ord(t.rank) : 'seed ' + (t.seed || '–')}</div>` : '<span class="sub">–</span>'; }; return [s.year, cell(a), cell(b)]; });
  // rating over time on one shared week axis
  const keys = [...new Set([a, b].flatMap(m => (X.elo.history[m] || []).map(x => x[0] * 100 + x[1])))].sort((p, q) => p - q);
  const series = [a, b].map((m, i) => ({label: mname(m), color: i ? C_BLUE : C_ACC, pts: (X.elo.history[m] || []).map(x => [keys.indexOf(x[0] * 100 + x[1]), x[2]])}));
  return `<div class="ph"><h1>Compare managers</h1></div>
  <div class="row">${select('Manager', mids.filter(m => m !== b).map(m => [link(m, b), mname(m)]), link(a, b))}${select('Against', mids.filter(m => m !== a).map(m => [link(a, m), mname(m)]), link(a, b))}</div>
  <div class="mhead">${head(a)}<span class="vs">vs</span>${head(b)}</div>
  <div class="cmp">${rows}</div>
  <p class="note">The better number in each row is highlighted. Regular-season games unless it says playoffs.</p>
  ${sec('Head to head', h ? `${stats([card(`${esc(mname(a))} vs ${esc(mname(b))}`, rec(h.w, h.l, h.t), plural(h.w + h.l + h.t, 'game') + ', playoffs included'), card('Points', f1(h.pf) + '–' + f1(h.pa)), card('Streak', h.streak || '–', esc(mname(a)) + "'s view")])}<a class="btn" href="#/versus/${a}/${b}">Full rivalry →</a>` : empty('They have never played each other.'))}
  ${sec('Season by season', table([{t: 'Season'}, {t: esc(mname(a)), l: 1}, {t: esc(mname(b)), l: 1}], seasons, {sort: false, stack: false}))}
  ${sec('League rating over time', lineChart(series, keys.map(k => 'W' + (k % 100)), {ref: 1500, xgroup: keys.map(k => String(Math.floor(k / 100))), xtitle: i => `${Math.floor(keys[i] / 100)} · week ${keys[i] % 100}`}), 'Elo rating after every game. The dashed line is the 1500 everyone starts at.')}`;
};

// ================================================================ SHARE CARDS (an image of a result or a record)
const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
function fitText(c, text, x, y, maxW, size, weight = 700, font = 'Barlow Condensed') {
  do { c.font = `${weight} ${size}px "${font}", "Arial Narrow", Arial, sans-serif`; size -= 2; } while (c.measureText(text).width > maxW && size > 18);
  c.fillText(text, x, y);
}
async function drawCard(paint) {
  const W = 1080, logo = await loadImg('logo.jpg');
  const base = (c, useImgs) => {
    c.fillStyle = '#030604'; c.fillRect(0, 0, W, W);
    [[540, -60, 760, .34], [1080, 660, 520, .16], [0, 980, 520, .15]].forEach(([x, y, r, a]) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(57,255,90,${a})`); g.addColorStop(1, 'rgba(57,255,90,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); });
    c.strokeStyle = 'rgba(57,255,90,.45)'; c.lineWidth = 3; c.beginPath(); c.roundRect(24, 24, W - 48, W - 48, 44); c.stroke();
    if (useImgs && logo) { c.save(); c.beginPath(); c.roundRect(64, 60, 104, 104, 22); c.clip(); c.drawImage(logo, 64, 60, 104, 104); c.restore(); }
    c.fillStyle = '#39ff5a'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; fitText(c, (D.siteName || '').toUpperCase(), useImgs && logo ? 192 : 64, 112, 800, 54);
    c.fillStyle = '#86a08c'; c.font = '500 30px Barlow, Arial, sans-serif'; c.textAlign = 'center'; c.fillText(location.hostname || 'bblflhistory.com', W / 2, W - 62);
  };
  // a fresh canvas each try: once a blocked picture has been drawn on a canvas it can never be saved
  const run = async useImgs => { const cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d'); base(c, useImgs); await paint(c, W, useImgs); return new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error('no image')), 'image/png'); } catch (e) { rej(e); } }); };
  try { return await run(true); } catch (e) { return run(false); }   // a picture from another site can block saving: redo without pictures
}
// a round team badge: the logo when it can be drawn, otherwise initials
async function badge(c, s, tid, x, y, r, useImgs) {
  const t = team(s, tid), src = logoOf(s, t), im = useImgs ? await loadImg(src) : null;
  c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); c.fillStyle = '#132018'; c.fill(); c.strokeStyle = mcolor(t.owner); c.lineWidth = 5; c.stroke(); c.clip();
  let ok = false; if (im) { try { const pad = /\.svg$/.test(src) ? r * .25 : 0; c.drawImage(im, x - r + pad, y - r + pad, 2 * (r - pad), 2 * (r - pad)); ok = true; } catch (e) {} }
  if (!ok) { c.fillStyle = mcolor(t.owner); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${r * .7}px "Barlow Condensed", Arial, sans-serif`; c.fillText((t.abbrev || t.name).slice(0, 4), x, y + 4); }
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
  const label = `${y} · ${g.reg ? 'Week ' + g.p : periodLabel(s, g.p, g.tier)}`;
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
