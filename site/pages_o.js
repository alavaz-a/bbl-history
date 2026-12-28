// ================================================================ AWARDS, DRAFT HABITS, PICKUPS, PLAYOFF PICTURE (added 2026-12-27)

// ---- Season awards (#/awards/year): the season's superlatives on one page, from numbers the site already has
TITLES.awards = 'Season awards';
PAGES.awards = y => {
  const withGames = S.filter(hasGames), s = (SY(y) && hasGames(SY(y)) ? SY(y) : null) || withGames[withGames.length - 1];
  const pick = select('Season', S.slice().reverse().map(z => [`#/awards/${z.year}`, String(z.year)]), `#/awards/${s ? s.year : y}`);
  if (!s) return `<div class="ph"><h1>Season awards</h1></div><p class="lede">No games have been played yet.</p>`;
  y = s.year;
  const x = XS(y), A = x.awards || {}, T = tid => x.team[tid] || {};
  const card = (label, logo, name, sub, href, cls = '') => `<${href ? 'a' : 'div'} class="award${cls ? ' ' + cls : ''}"${href ? ` href="${href}"` : ''}>${logo}<div><div class="k">${label}</div><b>${name}</b><div class="sub">${sub}</div></div></${href ? 'a' : 'div'}>`;
  const tm = (label, tid, sub, cls) => tid == null ? '' : card(label, tlogo(s, tid, 34), esc(team(s, tid).name), `${esc(mname(mgrOf(s, tid)))} · ${sub}`, `#/team/${y}/${tid}`, cls);
  const pl = (label, pi, sub, wk) => pi == null || !PL[pi] ? '' : card(label, headshot(pi, 34), esc(pn(pi)), sub, `#/player/${pi}/${y}${wk ? '/w' + wk : ''}`);
  const gm = (label, g, sub) => { if (!g) return ''; const w = g.hs >= g.as ? g.h : g.a; return card(label, tlogo(s, w, 34), `${f2(Math.max(g.hs, g.as))}–${f2(Math.min(g.hs, g.as))}`, sub(g, w, w === g.h ? g.a : g.h), gameLink(g)); };
  // team awards
  const teamAwards = [
    s.champ ? tm(`${medal(1)} Champion`, A.champ, 'won the title', 'win') : '',
    s.champ ? tm(`${medal(2)} Runner-up`, A.second, 'lost the final') : '',
    tm('Regular-season champ', A.regChamp, rec(T(A.regChamp).w, T(A.regChamp).l, T(A.regChamp).t)),
    tm('Points champ', A.pointsChamp, f2(T(A.pointsChamp).pf) + ' points'),
    tm('All-play champ', A.apChamp, `${rec(T(A.apChamp).apW, T(A.apChamp).apL, T(A.apChamp).apT)} against everyone, every week`),
    tm('Best draft', A.bestDraft, `grade ${(x.grades[A.bestDraft] || {}).grade || '–'}, ${sgn(T(A.bestDraft).draftValue)} value`),
    tm('Best on the waiver wire', A.bestWaiver, `${sgn(T(A.bestWaiver).waiverValue)} value from pickups`),
    T(A.bestTrader).tradeValue > 0 ? tm('Best trader', A.bestTrader, `${sgn(T(A.bestTrader).tradeValue)} value from trades`) : '',
    tm('Best lineup setter', A.bestCoach, `${f1(T(A.bestCoach).coach)}% of the best possible lineup`),
    tm('Luckiest', A.luckiest, `${sgn(T(A.luckiest).luck)} wins above expectation`),
    tm('Unluckiest', A.unluckiest, `${f1(Math.abs(T(A.unluckiest).luck))} wins below expectation`),
    tm('Hardest schedule', A.hardest, `opponents averaged ${f2(T(A.hardest).sos)}`),
    tm('Most points left on the bench', Object.keys(x.team).sort((a, b) => (T(b).optMissed || 0) - (T(a).optMissed || 0))[0], `${f2(T(Object.keys(x.team).sort((a, b) => (T(b).optMissed || 0) - (T(a).optMissed || 0))[0]).optMissed)} points short of perfect lineups`),
    s.champ && A.last != null ? tm(`${skull()} Fantasy Loser`, A.last, 'last place' + (punishment(y) ? ' · ' + esc(punishment(y)) : '')) : '',
  ].join('');
  // player awards: MVP (most points while started for one team), draft and waiver hits and misses
  const starts = Object.entries(x.players || {}).flatMap(([pi, by]) => Object.entries(by).map(([tid, v]) => ({pi: +pi, tid: +tid, ...v}))).filter(z => z.st);
  const mvp = starts.slice().sort((a, b) => b.pts - a.pts)[0];
  const bestWk = starts.filter(z => z.best).sort((a, b) => b.best[0] - a.best[0])[0];
  const picks = (s.picks || []).map((p, i) => ({p, v: (x.picks || [])[i] || {}})).filter(z => z.v.v != null && !z.p.keeper);
  const steal = picks.slice().sort((a, b) => b.v.v - a.v.v)[0], bust = picks.slice().sort((a, b) => a.v.v - b.v.v)[0];
  const moves = (s.tx || []).map((t, i) => ({t, v: (x.tx || [])[i] || {}})).filter(z => (z.t.add || []).length || (z.t.drop || []).length);
  const pickup = moves.filter(z => z.t.add.length === 1 && z.v.gain > 0).sort((a, b) => b.v.gain - a.v.gain)[0];
  const drop = moves.filter(z => z.t.drop.length === 1 && z.v.regret > 0).sort((a, b) => b.v.regret - a.v.regret)[0];
  const who = tid => esc(mname(mgrOf(s, tid)));
  const playerAwards = [
    mvp ? pl('Most valuable player', mvp.pi, `${f2(mvp.pts)} points in ${plural(mvp.st, 'start')} for ${who(mvp.tid)}`) : '',
    bestWk ? pl('Best single game', bestWk.pi, `${f2(bestWk.best[0])} in week ${bestWk.best[1]} for ${who(bestWk.tid)}`, bestWk.best[1]) : '',
    steal ? pl('Steal of the draft', steal.p.pi, `round ${steal.p.r}, pick ${steal.p.n} by ${who(steal.p.team)} · ${sgn(steal.v.v)} points over a usual pick there`) : '',
    bust && bust.v.v < 0 ? pl('Bust of the draft', bust.p.pi, `round ${bust.p.r}, pick ${bust.p.n} by ${who(bust.p.team)} · ${f1(Math.abs(bust.v.v))} points below a usual pick there`) : '',
    pickup ? pl('Pickup of the year', pickup.t.add[0], `added by ${who(pickup.t.team)} in week ${pickup.t.wk} · ${f2(pickup.v.gain)} points in the lineup since`) : '',
    drop ? pl('Costliest drop', drop.t.drop[0], `dropped by ${who(drop.t.team)} in week ${drop.t.wk} · ${f2(drop.v.regret)} points for others since`) : '',
  ].join('');
  // game awards
  const gs = G.filter(g => g.s === s), gs1 = gs.filter(g => weeksOf(s, g.p).length === 1), reg = gs.filter(g => g.reg), sides = gs.flatMap(g => [{g, tid: g.h, pts: g.hs}, {g, tid: g.a, pts: g.as}]).filter(z => weeksOf(s, z.g.p).length === 1);
  const hi = sides.slice().sort((a, b) => b.pts - a.pts)[0], lo = sides.slice().sort((a, b) => a.pts - b.pts)[0];
  const when = g => esc(periodLabel(s, g.p, g.tier, g));
  const one = (label, z, word) => !z ? '' : card(label, tlogo(s, z.tid, 34), f2(z.pts), `${esc(team(s, z.tid).name)} · ${when(z.g)} · ${word}`, gameLink(z.g));
  const vs = (g, w, l) => `${esc(mname(mgrOf(s, w)))} over ${esc(mname(mgrOf(s, l)))} · ${when(g)}`;
  const gameAwards = [
    one('Highest score', hi, 'the best week anyone had'), one('Lowest score', lo, 'the worst week anyone had'),
    gm('Biggest blowout', gs1.slice().sort((a, b) => b.margin - a.margin)[0], (g, w, l) => `${vs(g, w, l)} · by ${f2(g.margin)}`),
    gm('Closest game', gs1.filter(g => g.margin > 0).sort((a, b) => a.margin - b.margin)[0], (g, w, l) => `${vs(g, w, l)} · by ${f2(g.margin)}`),
    gm('Highest-scoring game', reg.slice().sort((a, b) => b.comb - a.comb)[0], (g, w, l) => `${vs(g, w, l)} · ${f2(g.comb)} combined`),
  ].join('');
  const AP = x.allPro && x.allPro.first;
  const allPro = AP && AP.length ? sec('All-league team', `<div class="myl">${AP.map(([slot, pi, pts, tid]) => `<a class="myr" href="#/player/${pi}/${y}"><span class="slot">${esc(slot)}</span>${headshot(pi, 34)}<span class="pcn"><b>${esc(pn(pi))}</b><span class="sub">${esc(team(s, tid).name)} · ${who(tid)}</span></span><span class="pts"><b>${f2(pts)}</b></span></a>`).join('')}</div>`,
    'The best lineup the season could field: the top scorers at each lineup slot, by points while on a league roster.') : '';
  return `<div class="ph"><h1>${y} awards</h1><div class="row">${pick}</div></div>
  <p class="lede">${s.champ ? `The ${y} season, summed up.` : `The ${y} season so far. The season is still being played, so these can change; the champion is added when the final is over.`}</p>
  ${sec('Teams', `<div class="awards">${teamAwards}</div>`)}
  ${playerAwards ? sec('Players', `<div class="awards">${playerAwards}</div>`, 'Draft value compares a pick with what picks at that spot usually score. A pickup counts the points scored in the new team\'s starting lineup; a drop counts the points scored for other teams afterwards.') : ''}
  ${gameAwards ? sec('Games', `<div class="awards">${gameAwards}</div>`) : ''}
  ${allPro}
  <div class="row"><a class="btn" href="#/season/${y}">${y} season →</a><a class="btn" href="#/wrapped/${y}">Season Wrapped →</a><a class="btn" href="#/champions">Hall of Champions →</a></div>`;
};

// ---- Draft habits (#/habits, #/habits/manager): how each manager drafts, across every draft on record
TITLES.habits = 'Draft habits';
const HAB_POS = ['QB', 'RB', 'WR', 'TE', 'K', 'D/ST'];
function habitData(m) {
  // one row per draft this manager made: the round of their first pick at each position, early-round mix, value
  return S.map(s => { const t = s.teams.find(z => z.owner === m), xs = XS(s.year); if (!t || !(s.picks || []).length) return null;
    const mine = s.picks.map((p, i) => ({p, v: (xs.picks || [])[i] || {}})).filter(z => z.p.team === t.id && !z.p.keeper); if (!mine.length) return null;
    const first = {}; mine.forEach(z => { const k = ppos(z.p.pi); if (k && first[k] == null) first[k] = z.p.r; });
    const early = mine.filter(z => z.p.r <= 3).map(z => ppos(z.p.pi));
    const vals = mine.filter(z => z.v.v != null), g = (xs.grades || {})[t.id] || {};
    return {s, t, mine, first, early, avg: vals.length ? vals.reduce((a, z) => a + z.v.v, 0) / vals.length : null, grade: g.grade || '', auto: mine.filter(z => z.p.auto).length};
  }).filter(Boolean);
}
const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
PAGES.habits = m => {
  if (m && !M[m]) return notFound('Manager');
  const all = mids.map(z => ({m: z, d: habitData(z)})).filter(z => z.d.length);
  if (!all.length) return `<div class="ph"><h1>Draft habits</h1></div><p class="lede">No drafts on record yet.</p>`;
  const rd = v => v == null ? '–' : f1(v);
  if (!m) {
    const rows = all.map(({m: z, d}) => { const fr = k => avgOf(d.map(x => x.first[k]).filter(v => v != null)), early = d.flatMap(x => x.early);
      return [mchip(z, plural(d.length, 'draft')), rd(fr('QB')), rd(fr('TE')), rd(fr('K')), rd(fr('D/ST')),
        early.length ? Math.round(100 * early.filter(k => k === 'RB').length / early.length) + '%' : '–', early.length ? Math.round(100 * early.filter(k => k === 'WR').length / early.length) + '%' : '–',
        sgn(avgOf(d.map(x => x.avg).filter(v => v != null))), `<a href="#/habits/${z}">Details →</a>`]; });
    return `<div class="ph"><h1>Draft habits</h1></div>
    <p class="lede">How everyone drafts, from every draft on record: when each manager usually takes a quarterback, tight end, kicker and defense, what they do with their first three picks, and whether their picks beat the usual return. Handy before the next draft.</p>
    ${sec('By manager', table([{t: 'Manager', l: 1}, {t: 'First QB', def: 'Average round of the first quarterback taken.'}, {t: 'First TE', def: 'Average round of the first tight end taken.'}, {t: 'First K', def: 'Average round of the first kicker taken.'}, {t: 'First D/ST', def: 'Average round of the first defense taken.'},
      {t: 'RB early', def: 'Share of picks in rounds 1 to 3 spent on running backs.'}, {t: 'WR early', def: 'Share of picks in rounds 1 to 3 spent on wide receivers.'}, {t: 'Value a pick', def: 'Average points a pick scored above or below the usual pick at that spot.'}, {t: '', l: 1}], rows),
      'Rounds are averages over the drafts a manager took part in. Keepers are left out.')}
    <div class="row"><a class="btn" href="#/draft">Draft boards →</a></div>`;
  }
  const d = habitData(m); if (!d.length) return `<div class="ph"><h1>${esc(mname(m))}: draft habits</h1></div><p class="lede">${esc(mname(m))} has no drafts on record.</p><div class="row"><a class="btn" href="#/habits">All managers →</a></div>`;
  const lg = all.flatMap(z => z.d), fr = (list, k) => avgOf(list.map(x => x.first[k]).filter(v => v != null));
  const byYear = d.map(x => [`<a href="#/draft/${m}/${x.s.year}">${x.s.year}</a>`].concat(HAB_POS.map(k => x.first[k] != null ? 'R' + x.first[k] : '–')).concat([x.early.join(' · ') || '–', x.grade || '–', sgn(x.avg)]));
  // players drafted in more than one season, and NFL teams drafted most
  const cnt = {}, nfl = {}; d.forEach(x => x.mine.forEach(z => { (cnt[z.p.pi] = cnt[z.p.pi] || []).push(x.s.year); const ab = pnfl(z.p.pi); if (ab && ab !== 'FA') nfl[ab] = (nfl[ab] || 0) + 1; }));
  const again = Object.entries(cnt).filter(([, ys]) => ys.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  const favNfl = Object.entries(nfl).sort((a, b) => b[1] - a[1]).slice(0, 5).filter(([, n]) => n > 1);
  const allMine = d.flatMap(x => x.mine.map(z => ({...z, y: x.s.year}))).filter(z => z.v.v != null);
  const best = allMine.slice().sort((a, b) => b.v.v - a.v.v).slice(0, 3), worst = allMine.slice().sort((a, b) => a.v.v - b.v.v).slice(0, 3);
  const pk = z => `<a class="li gl" href="#/player/${z.p.pi}/${z.y}"><span><b>${esc(pn(z.p.pi))}</b> <span class="sub">${z.y} · round ${z.p.r}, pick ${z.p.n}</span></span><b class="${z.v.v >= 0 ? 'pos' : 'negc'}">${sgn(z.v.v)}</b></a>`;
  const cmp = k => { const me = fr(d, k), l = fr(lg, k); return me == null || l == null ? '' : Math.abs(me - l) < 0.75 ? 'about when the league does' : me < l ? `${f1(l - me)} rounds earlier than the league` : `${f1(me - l)} rounds later than the league`; };
  const early = d.flatMap(x => x.early), top = HAB_POS.map(k => [k, early.filter(z => z === k).length]).sort((a, b) => b[1] - a[1])[0];
  return `<div class="ph"><h1>${esc(mname(m))}: draft habits</h1><div class="row">${select('Manager', all.map(z => [`#/habits/${z.m}`, mname(z.m)]), `#/habits/${m}`)}</div></div>
  <p class="lede">${plural(d.length, 'draft')} on record. ${early.length && top[1] ? `${Math.round(100 * top[1] / early.length)}% of ${esc(mname(m))}'s picks in the first three rounds were ${esc(top[0])}s.` : ''}</p>
  ${stats(HAB_POS.map(k => card('First ' + k, fr(d, k) == null ? '–' : 'Round ' + f1(fr(d, k)), cmp(k))))}
  ${sec('Draft by draft', table([{t: 'Season', l: 1}].concat(HAB_POS.map(k => ({t: k, def: `Round of the first ${k} taken.`}))).concat([{t: 'Rounds 1–3', l: 1}, {t: 'Grade'}, {t: 'Value a pick', def: 'Average points a pick scored above or below the usual pick at that spot.'}]), byYear, {sort: false}))}
  <div class="two">${best.length ? sec('Best picks', `<div class="list">${best.map(pk).join('')}</div>`) : ''}${worst.length ? sec('Worst picks', `<div class="list">${worst.map(pk).join('')}</div>`) : ''}</div>
  ${again.length ? sec('Drafted more than once', `<div class="list">${again.map(([pi, ys]) => `<a class="li gl" href="#/player/${pi}"><span><b>${esc(pn(+pi))}</b> <span class="sub">${esc(ppos(+pi))}</span></span><span class="sub">${ys.join(', ')}</span></a>`).join('')}</div>`) : ''}
  ${favNfl.length ? `<p class="note">NFL teams drafted most: ${favNfl.map(([ab, n]) => `${esc(ab)} (${n})`).join(', ')}.</p>` : ''}
  <div class="row"><a class="btn" href="#/habits">All managers →</a><a class="btn" href="#/manager/${m}">${esc(mname(m))} →</a><a class="btn" href="#/draft/${m}">Draft boards →</a></div>`;
};

// ---- Waiver wire recap (on the weekly recap): what the players added for a week scored in it
function pickupsOf(s, p) {
  const wks = weeksOf(s, p), out = [];
  (s.tx || []).forEach(t => { if (!wks.includes(t.wk) || !(t.add || []).length || t.team == null) return;
    t.add.forEach(pi => { let pts = 0, started = false, seen = false;
      wks.forEach(w => { const r = ((s.lineups[w] || {})[t.team] || []).find(z => z[0] === pi); if (r) { seen = true; pts += r[2] || 0; if (!isBench(r[1])) started = true; } });
      if (seen) out.push({pi, tid: t.team, k: t.k, pts, started, wk: wks[wks.length - 1]}); }); });
  const best = {}; out.forEach(z => { const k = z.pi + ':' + z.tid; if (!best[k]) best[k] = z; });   // added, dropped and added again: once
  return Object.values(best).sort((a, b) => b.pts - a.pts);
}
function pickupsSection(s, p) {
  const list = pickupsOf(s, p); if (!list.length) return '';
  const top = list.slice(0, 5), benched = list.filter(z => !z.started && z.pts >= 10).length;
  return sec('Fresh off the wire', `<div class="list">${top.map(z => `<a class="li gl" href="#/player/${z.pi}/${s.year}/w${z.wk}"><span>${headshot(z.pi, 28)} <b>${esc(pn(z.pi))}</b> <span class="sub">${esc(ppos(z.pi))} · ${z.k === 'W' ? 'claimed' : 'added'} by ${esc(mname(mgrOf(s, z.tid)))}${z.started ? '' : ' · left on the bench'}</span></span><b class="${z.started ? 'pos' : ''}">${f2(z.pts)}</b></a>`).join('')}</div>`,
    `What the players picked up for this week scored in it (${plural(list.length, 'pickup')}${benched ? `, ${benched} of them scoring 10 or more from the bench` : ''}). Green = in the starting lineup.`);
}

// ---- Playoff picture (Home, the last weeks of the regular season): what this week decides, from analytics' clinch_scenarios
function scenSection(s) {
  const sc = XS(s.year).scen; if (!sc || s.regDone) return '';
  const nm = tid => esc(mname(mgrOf(s, tid)));
  const cond = (c, verb) => `${verb}${c.me === 'W' ? ' with a win' : c.me === 'L' ? ' with a loss' : ''}${c.g ? `${c.me ? ' and' : ' if'} ${nm(c.g[0])} ${c.me ? 'beating' : 'beats'} ${nm(c.g[1])}` : ''}`;
  const order = s.teams.slice().sort((a, b) => (b.w + b.t / 2) - (a.w + a.t / 2) || b.pf - a.pf);
  const rows = order.map(t => { const v = sc.teams[t.id]; if (!v) return '';
    const pillOf = v.st === 'in' ? pill('Clinched', 'good') : v.st === 'out' ? pill('Eliminated', 'bad') : pill('Alive');
    const lines = v.st === 'in' ? ['Has a playoff spot whatever happens.'] : v.st === 'out' ? ['Cannot reach the playoffs.']
      : [v.c.length ? v.c.map(c => cond(c, 'In')).join(', or ') + '.' : v.own ? `Wins ${v.left > 1 ? 'the last ' + v.left : 'out'} and is in.` : 'Cannot clinch this week.',
        v.e.length ? v.e.map(c => cond(c, 'Out')).join(', or ') + '.' : ''].filter(Boolean);
    return `<a class="li" href="#/team/${s.year}/${t.id}"><span>${tlogo(s, t.id, 28)} <b>${esc(team(s, t.id).name)}</b> <span class="sub">${nm(t.id)} · ${rec(t.w, t.l, t.t)}</span><br><span class="sub">${lines.join(' ')}</span></span>${pillOf}</a>`; }).join('');
  return sec(`Playoff picture · ${periodLabel(s, sc.p)}`, `<div class="list scen">${rows}</div>`,
    `${s.playoffTeams} teams make the playoffs. Worked out from every possible result of the ${plural(sc.left, 'week')} left. Teams that end level on wins are split by points, which nobody can know ahead, so "in" means in however those ties fall, and "out" the same.`);
}

// ---- Head-to-head quick look: press and hold a manager's name (phones) or rest the mouse on it (computers)
function peekHtml(m) {
  const C = X.managers[m]; if (!C) return '';
  const me = render.me, hh = me && me !== m && X.h2h[me] && X.h2h[me][m];
  const last = hh && hh.g && hh.g.length ? hh.g[hh.g.length - 1] : null;
  return `<div class="pk-h">${mlogo(m, 40)}<span><b>${esc(mname(m))}</b><span class="sub">${plural(C.seasons, 'season')} · ${rec(C.w, C.l, C.t)} · ${f2(C.ppg)} a week</span></span><button type="button" class="pk-x" aria-label="Close" onclick="peekHide()">×</button></div>
    <div class="pk-s"><span><b>${C.titles || 0}</b>${C.titles === 1 ? 'title' : 'titles'}</span><span><b>${C.playoffApps || 0}</b>playoff trips</span><span><b>${rec(C.poW || 0, C.poL || 0)}</b>in the playoffs</span></div>
    ${hh ? `<div class="pk-v"><span class="k">Against you</span><b>${hh.w > hh.l ? 'You lead' : hh.w < hh.l ? `${esc(mname(m))} leads` : 'Level'} ${rec(Math.max(hh.w, hh.l), Math.min(hh.w, hh.l), hh.t)}</b>${last ? `<span class="sub">Last: ${last[0]}, you ${last[4] === 'W' ? 'won' : last[4] === 'L' ? 'lost' : 'tied'} ${f2(last[2])}–${f2(last[3])}</span>` : ''}</div>` : ''}
    <div class="row"><a class="btn" href="#/manager/${m}" onclick="peekHide()">Profile →</a>${hh ? `<a class="btn" href="#/rivalry/${me}/${m}" onclick="peekHide()">Rivalry →</a>` : ''}</div>`;
}
const PEEK = {t: 0, hideT: 0, el: null, from: null, swallow: false};
function peekHide() { clearTimeout(PEEK.t); clearTimeout(PEEK.hideT); if (PEEK.el) PEEK.el.hidden = true; PEEK.from = null; }
function peekShow(a, touch) {
  const m = (/#\/manager\/([\w.-]+)/.exec(a.getAttribute('href') || '') || [])[1], html = m ? peekHtml(m) : ''; if (!html) return;
  if (!PEEK.el) { PEEK.el = document.createElement('div'); PEEK.el.id = 'mpeek'; PEEK.el.setAttribute('role', 'dialog'); PEEK.el.setAttribute('aria-label', 'Manager quick look'); document.body.appendChild(PEEK.el);
    PEEK.el.addEventListener('mouseenter', () => clearTimeout(PEEK.hideT)); PEEK.el.addEventListener('mouseleave', () => { if (!PEEK.touch) peekHide(); }); }
  const el = PEEK.el; el.innerHTML = html; el.hidden = false; PEEK.from = a; PEEK.touch = touch;
  const narrow = innerWidth < 700; el.classList.toggle('sheetlike', narrow);
  if (narrow) { el.style.left = el.style.top = ''; return; }   // phones: a card above the bottom bar, no position math
  // wider screens: beside the name (to its right, or its left when there is no room), so the names above and
  // below stay free; rects are in screen pixels, the card in zoomed ones
  const z = zoomOf(), r = a.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, vw = innerWidth / z, vh = innerHeight / z;
  const right = r.right / z + 12, x = right + w <= vw - 8 ? right : r.left / z - w - 12 >= 8 ? r.left / z - w - 12 : Math.max(8, vw - w - 8);
  el.style.left = x + 'px'; el.style.top = Math.max(8, Math.min(vh - h - 8, r.top / z - 14)) + 'px';
}
(function peekInit() {
  const link = e => e.target && e.target.closest ? e.target.closest('a.ml') : null;
  let x0 = 0, y0 = 0;
  // touch: hold for half a second without moving; the tap that ends the hold does not open the link
  document.addEventListener('pointerdown', e => { PEEK.swallow = false; if (PEEK.el && !PEEK.el.hidden && !PEEK.el.contains(e.target)) peekHide();
    const a = e.pointerType === 'mouse' ? null : link(e); if (!a) return; x0 = e.clientX; y0 = e.clientY; clearTimeout(PEEK.t);
    PEEK.t = setTimeout(() => { PEEK.swallow = true; peekShow(a, true); }, 480); });   // the click that ends this hold, however long, must not open the link
  document.addEventListener('pointermove', e => { PEEK.mouse = e.pointerType === 'mouse'; if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(PEEK.t); });
  ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, e => { if (e.pointerType !== 'mouse') clearTimeout(PEEK.t); }));
  document.addEventListener('click', e => { if (PEEK.swallow && link(e)) { PEEK.swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', e => { if (link(e) && PEEK.swallow) e.preventDefault(); });   // the phone's own long-press menu
  document.addEventListener('pointerdown', e => { PEEK.mouse = e.pointerType === 'mouse'; }, true);
  // mouse: rest on the name for a moment
  document.addEventListener('mouseover', e => { const a = link(e); if (!a || !PEEK.mouse) return;   // only a real mouse (its last movement), not the mouse events a phone makes up after a tap clearTimeout(PEEK.hideT); if (PEEK.from === a) return;
    clearTimeout(PEEK.t); PEEK.t = setTimeout(() => peekShow(a, false), 550); });
  document.addEventListener('mouseout', e => { if (!link(e)) return; clearTimeout(PEEK.t); if (PEEK.el && !PEEK.el.hidden && !PEEK.touch) PEEK.hideT = setTimeout(peekHide, 250); });
  addEventListener('scroll', () => { if (PEEK.el && !PEEK.el.hidden) peekHide(); else clearTimeout(PEEK.t); }, {passive: true, capture: true});
  addEventListener('hashchange', peekHide);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') peekHide(); });
})();

// ---- "Add to Home Screen" hint: one slim line at the bottom of Home, from the third visit, on a phone browser
// that is not already the installed app. Dismissed once = gone for good on this device (localStorage bbl-a2hs).
let _a2hs = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); _a2hs = e; });   // Android Chrome offers its own install window
(() => { try { if (!sessionStorage.getItem('bbl-v')) { sessionStorage.setItem('bbl-v', '1'); localStorage.setItem('bbl-visits', String((+localStorage.getItem('bbl-visits') || 0) + 1)); } } catch (e) {} })();
function installHint() {
  try {
    if (localStorage.getItem('bbl-a2hs') || (+localStorage.getItem('bbl-visits') || 0) < 3) return '';
    const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; if (standalone) return '';
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
    if (!ios && !_a2hs) return '';
    return `<p class="a2hs">${ic('home')}<span>${ios ? 'Tip: this site works as an app. Tap Share in Safari, then <b>Add to Home Screen</b>.' : 'Tip: this site works as an app.'}</span>${_a2hs ? '<button type="button" class="a2go" onclick="installGo()">Install</button>' : ''}<button type="button" class="a2x" aria-label="Hide this tip" onclick="installDismiss()">×</button></p>`;
  } catch (e) { return ''; }
}
function installDismiss() { try { localStorage.setItem('bbl-a2hs', '1'); } catch (e) {} const el = document.querySelector('.a2hs'); if (el) el.remove(); }
function installGo() { if (_a2hs) { _a2hs.prompt(); _a2hs = null; } installDismiss(); }
