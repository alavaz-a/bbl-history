// ================================================================ AWARDS, DRAFT HABITS, PICKUPS, PLAYOFF PICTURE (added 2026-12-27)

// ---- Awards (#/awards/year, #/awards/year/playoffs). Every award is a ranked list: the card shows the winner,
// and a tap opens the whole ranking in a small window (openRank), where each row leads to its team, player or game.
let AWR = {};   // key -> {title, note, rows} for the awards on screen
const awRow = (logo, name, sub, val, href, tid) => ({logo, name, sub, val, href, tid});
function awCard(key, label, rows, o = {}) {   // rows: best first. o.note (under the ranking), o.cls, o.lead (team id that must be first), o.card (the card's own line)
  rows = (rows || []).filter(Boolean); if (!rows.length) return '';
  if (o.lead != null) { const i = rows.findIndex(r => r.tid === o.lead); if (i < 0) return ''; rows.unshift(rows.splice(i, 1)[0]); }
  AWR[key] = {title: o.title || String(label).replace(/<[^>]+>/g, '').trim(), note: o.note || '', rows: rows.slice(0, o.max || 12)};
  const w = rows[0];
  return `<button type="button" class="award${o.cls ? ' ' + o.cls : ''}" onclick="openRank('${key}')" aria-haspopup="dialog">${w.logo}<div><div class="k">${label}</div><b>${w.name}</b><div class="sub">${o.card ? o.card(w) : [w.val, w.tid != null ? String(w.sub || '').split(' · ')[0] : w.sub].filter(Boolean).join(' · ')}</div></div></button>`;   // a team award: the number and the manager; the rest is in the ranking
}
function openRank(key) {
  const a = AWR[key]; if (!a) return;
  let el = $('#ranksheet');
  if (!el) { el = document.createElement('div'); el.className = 'sheet'; el.id = 'ranksheet'; el.setAttribute('role', 'dialog'); el.innerHTML = '<div class="bg" onclick="closeRank()"></div><div class="pn"></div>'; document.body.appendChild(el); }
  el.setAttribute('aria-label', a.title + ': full ranking');
  // the window stays a plain list. Explanations are one tap away: the "i" beside the title says how the award
  // is worked out, and the "i" on a row (when it has one) gives that team's reasons
  const row = (r, i) => `<div class="rkr${i ? '' : ' rk1'}"><${r.href ? 'a' : 'div'} class="li rk"${r.href ? ` href="${r.href}" onclick="closeRank()"` : ''}><i>${i + 1}</i>${r.logo}<span class="rkn"><b>${r.name}</b>${r.sub ? `<span class="sub">${r.sub}</span>` : ''}</span><b class="rkv">${r.val || ''}</b></${r.href ? 'a' : 'div'}>${r.why ? `<button type="button" class="rkw" aria-expanded="false" aria-label="Why: ${r.name}" onclick="rankWhy(this)">${ic('info')}</button><p class="rkx" hidden>${r.why}</p>` : ''}</div>`;
  el.querySelector('.pn').innerHTML = `<div class="rkh"><h3>${esc(a.title)}</h3>${a.note ? `<button type="button" class="rkw" aria-expanded="false" aria-label="How this is worked out" onclick="rankWhy(this, 'rknote')">${ic('info')}</button>` : ''}<button type="button" class="pk-x" aria-label="Close" onclick="closeRank()">×</button></div>
    ${a.note ? `<p class="note rkx" id="rknote" hidden>${a.note}</p>` : ''}
    <div class="list rkl${a.rows.some(r => r.why) ? ' hasw' : ''}">${a.rows.map(row).join('')}</div>`;
  el.querySelector('.pn').scrollTop = 0;
  document.body.classList.add('ranking');
}
function rankWhy(b, id) { const x = id ? document.getElementById(id) : b.nextElementSibling; if (!x) return; x.hidden = !x.hidden; b.setAttribute('aria-expanded', String(!x.hidden)); b.classList.toggle('on', !x.hidden); }
function closeRank() { document.body.classList.remove('ranking'); }
addEventListener('hashchange', closeRank);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeRank(); });

// ---- Season awards: the season's superlatives, from numbers the site already has
TITLES.awards = 'Season awards';
function seasonAwards(s) {
  const y = s.year, x = XS(y), A = x.awards || {}, T = tid => x.team[tid] || {}, who = tid => esc(mname(mgrOf(s, tid)));
  const tRow = (tid, val, sub) => awRow(tlogo(s, tid, 34), esc(team(s, tid).name), [who(tid), sub].filter(Boolean).join(' · '), val, `#/team/${y}/${tid}`, tid);
  const pRow = (pi, val, sub, wk) => !PL[pi] ? null : awRow(headshot(pi, 34), esc(pn(pi)), sub, val, `#/player/${pi}/${y}${wk ? '/w' + wk : ''}`);
  const ids = s.teams.map(t => t.id).filter(id => x.team[id]);
  const byT = (f, val, sub, asc) => ids.slice().sort((a, b) => asc ? f(a) - f(b) : f(b) - f(a)).map(id => tRow(id, val(id), sub ? sub(id) : ''));
  const final = s.champ ? s.teams.filter(t => t.rank).sort((a, b) => a.rank - b.rank).map(t => tRow(t.id, ord(t.rank), rec(t.w, t.l, t.t))) : [];
  const teamAwards = [
    s.champ ? awCard('champ', `${medal(1)} Champion`, final, {cls: 'win', title: 'Final standings', lead: A.champ, card: w => w.sub}) : '',
    s.champ ? awCard('second', `${medal(2)} Runner-up`, final, {title: 'Final standings', lead: A.second, card: w => w.sub}) : '',
    awCard('reg', 'Regular-season champ', byT(id => T(id).w + T(id).t / 2 + T(id).pf / 1e5, id => rec(T(id).w, T(id).l, T(id).t), id => f2(T(id).pf) + ' points'), {lead: A.regChamp, title: 'Regular-season records'}),
    awCard('pts', 'Points champ', byT(id => T(id).pf, id => f2(T(id).pf), id => f2(T(id).pf / (T(id).games || 1)) + ' a week'), {title: 'Points scored', lead: A.pointsChamp}),
    awCard('ap', 'All-play champ', byT(id => T(id).apPct, id => rec(T(id).apW, T(id).apL, T(id).apT), () => 'against everyone, every week'), {title: 'All-play records', lead: A.apChamp, note: 'A team\'s record if it had played every other team every week.'}),
    awCard('draft', 'Best draft', byT(id => T(id).draftValue || 0, id => sgn(T(id).draftValue) + ' value', id => 'grade ' + ((x.grades[id] || {}).grade || '–')), {title: 'Draft value', note: 'Points the picks scored above or below the usual pick at each spot.'}),
    awCard('waiver', 'Best on the waiver wire', byT(id => T(id).waiverValue || 0, id => sgn(T(id).waiverValue) + ' value', id => plural(T(id).txCount || 0, 'move')), {title: 'Value from pickups', note: 'Points pickups scored in the starting lineup, less the points dropped players scored elsewhere.'}),
    ids.some(id => T(id).tradeValue) ? awCard('trade', 'Best trader', byT(id => T(id).tradeValue || 0, id => sgn(T(id).tradeValue) + ' value'), {title: 'Value from trades'}) : '',
    awCard('coach', 'Best lineup setter', byT(id => T(id).coach || 0, id => f1(T(id).coach) + '%', () => 'of the best possible lineup'), {title: 'Lineup efficiency'}),
    awCard('lucky', 'Luckiest', byT(id => T(id).luck, id => sgn(T(id).luck) + ' wins', id => `${rec(T(id).w, T(id).l, T(id).t)}, expected ${f1(T(id).expW)} wins`), {title: 'Luck: wins above expectation', note: 'Real wins less the wins a team\'s scores earned on average against every schedule.'}),
    awCard('unlucky', 'Unluckiest', byT(id => T(id).luck, id => sgn(T(id).luck) + ' wins', id => `${rec(T(id).w, T(id).l, T(id).t)}, expected ${f1(T(id).expW)} wins`, true), {title: 'Luck: wins below expectation'}),
    awCard('sos', 'Hardest schedule', byT(id => T(id).sos, id => f2(T(id).sos), () => 'opponents\' average score'), {title: 'Strength of schedule'}),
    awCard('bench', 'Most points left on the bench', byT(id => T(id).optMissed || 0, id => f2(T(id).optMissed), () => 'short of perfect lineups'), {title: 'Points left on the bench'}),
    awCard('reglast', 'Regular-season loser', byT(id => T(id).w + T(id).t / 2 + T(id).pf / 1e5, id => rec(T(id).w, T(id).l, T(id).t), id => f2(T(id).pf) + ' points', true), {lead: A.regLast, title: 'Regular-season records, from the bottom', note: 'Last place when the regular season ended, before the Toilet Bowl.'}),
    s.champ && A.last != null ? awCard('loser', `${skull()} Fantasy Loser`, final.slice().reverse().map((r, i) => i ? r : {...r, sub: r.sub + (punishment(y) ? ' · ' + esc(punishment(y)) : '')}), {title: 'Final standings, from the bottom', lead: A.last, card: w => w.sub}) : '',
  ].join('');
  // players
  const starts = Object.entries(x.players || {}).flatMap(([pi, by]) => Object.entries(by).map(([tid, v]) => ({pi: +pi, tid: +tid, ...v}))).filter(z => z.st);
  const picks = (s.picks || []).map((p, i) => ({p, v: (x.picks || [])[i] || {}})).filter(z => z.v.v != null && !z.p.keeper);
  const moves = (s.tx || []).map((t, i) => ({t, v: (x.tx || [])[i] || {}}));
  const pickRow = z => pRow(z.p.pi, sgn(z.v.v), `round ${z.p.r}, pick ${z.p.n} by ${who(z.p.team)}`);
  const playerAwards = [
    awCard('mvp', 'Most valuable player', starts.slice().sort((a, b) => b.pts - a.pts).map(z => pRow(z.pi, f2(z.pts), `${plural(z.st, 'start')} for ${who(z.tid)}`)), {note: 'Points scored while in one team\'s starting lineup.'}),
    awCard('game', 'Best single game', starts.filter(z => z.best).sort((a, b) => b.best[0] - a.best[0]).map(z => pRow(z.pi, f2(z.best[0]), `week ${z.best[1]} for ${who(z.tid)}`, z.best[1])), {title: 'Best single games', note: 'Each player\'s best game as a starter for one team.'}),
    awCard('steal', 'Steal of the draft', picks.slice().sort((a, b) => b.v.v - a.v.v).map(pickRow), {title: 'Best draft picks', note: 'Points above the usual pick at that spot. Keepers are left out.'}),
    picks.some(z => z.v.v < 0) ? awCard('bust', 'Bust of the draft', picks.slice().sort((a, b) => a.v.v - b.v.v).map(pickRow), {title: 'Worst draft picks', note: 'Points below the usual pick at that spot.'}) : '',
    awCard('pickup', 'Pickup of the year', moves.filter(z => (z.t.add || []).length === 1 && z.v.gain > 0).sort((a, b) => b.v.gain - a.v.gain).map(z => pRow(z.t.add[0], f2(z.v.gain), `added by ${who(z.t.team)} in week ${z.t.wk}`)), {title: 'Best pickups', note: 'Points scored in the new team\'s starting lineup after the move.'}),
    awCard('drop', 'Costliest drop', moves.filter(z => (z.t.drop || []).length === 1 && z.v.regret > 0).sort((a, b) => b.v.regret - a.v.regret).map(z => pRow(z.t.drop[0], f2(z.v.regret), `dropped by ${who(z.t.team)} in week ${z.t.wk}`)), {title: 'Costliest drops', note: 'Points the dropped player scored for other teams afterwards.'}),
  ].join('');
  // games
  const gs = G.filter(g => g.s === s), gs1 = gs.filter(g => weeksOf(s, g.p).length === 1), reg = gs.filter(g => g.reg);
  const when = g => esc(periodLabel(s, g.p, g.tier, g)), wOf = g => g.hs >= g.as ? g.h : g.a, lOf = g => g.hs >= g.as ? g.a : g.h;
  const sides = gs1.flatMap(g => [{g, tid: g.h, pts: g.hs}, {g, tid: g.a, pts: g.as}]);
  const sRow = z => awRow(tlogo(s, z.tid, 34), esc(team(s, z.tid).name), `${who(z.tid)} · ${when(z.g)}`, f2(z.pts), gameLink(z.g));
  const gRow = (g, val) => awRow(tlogo(s, wOf(g), 34), `${f2(Math.max(g.hs, g.as))}–${f2(Math.min(g.hs, g.as))}`, `${who(wOf(g))} over ${who(lOf(g))} · ${when(g)}`, val, gameLink(g));
  const gameAwards = [
    awCard('hi', 'Highest score', sides.slice().sort((a, b) => b.pts - a.pts).map(sRow), {title: 'Highest scores'}),
    awCard('lo', 'Lowest score', sides.slice().sort((a, b) => a.pts - b.pts).map(sRow), {title: 'Lowest scores'}),
    awCard('blow', 'Biggest blowout', gs1.slice().sort((a, b) => b.margin - a.margin).map(g => gRow(g, 'by ' + f2(g.margin))), {title: 'Biggest blowouts'}),
    awCard('close', 'Closest game', gs1.filter(g => g.margin > 0).sort((a, b) => a.margin - b.margin).map(g => gRow(g, 'by ' + f2(g.margin))), {title: 'Closest games'}),
    awCard('comb', 'Highest-scoring game', reg.slice().sort((a, b) => b.comb - a.comb).map(g => gRow(g, f2(g.comb) + ' combined')), {title: 'Highest-scoring games'}),
  ].join('');
  const AP = x.allPro && x.allPro.first;
  const allPro = AP && AP.length ? sec('All-league team', `<div class="myl">${AP.map(([slot, pi, pts, tid]) => `<a class="myr" href="#/player/${pi}/${y}"><span class="slot">${esc(slot)}</span>${headshot(pi, 34)}<span class="pcn"><b>${esc(pn(pi))}</b><span class="sub">${esc(team(s, tid).name)} · ${who(tid)}</span></span><span class="pts"><b>${f2(pts)}</b></span></a>`).join('')}</div>`,
    'The best lineup the season could field: the top scorers at each lineup slot, by points while on a league roster.') : '';
  return `<p class="lede">${s.champ ? `The ${y} season, summed up.` : `The ${y} season so far. The season is still being played, so these can change; the champion is added when the final is over.`} Tap an award for the full ranking.</p>
  ${sec('Teams', `<div class="awards">${teamAwards}</div>`)}
  ${playerAwards ? sec('Players', `<div class="awards">${playerAwards}</div>`) : ''}
  ${gameAwards ? sec('Games', `<div class="awards">${gameAwards}</div>`) : ''}
  ${allPro}
  <div class="row"><a class="btn" href="#/season/${y}">${y} season →</a><a class="btn" href="#/wrapped/${y}">Season Wrapped →</a><a class="btn" href="#/champions">Hall of Champions →</a></div>`;
}

// ---- Playoff awards: the same for the playoff games only
// The fraud score (0 to 100) for every team in the winners' bracket: how far short of its billing a team fell,
// and how little its wins were earned. Each part is capped, so no single thing decides it:
//   collapse 25   scoring per week against its own regular season, measured against the playoff field
//   seeding 20    lost to a lower seed (more for a bigger gap), and lost its first game after a bye
//   cheap wins 20 won with a score most of the round's other playoff scores would have beaten
//   gift 10       won while the opponent scored well below its own regular-season average
//   favored 10    lost a game ESPN's projections had it winning
//   résumé 10     a lucky regular season (wins above expectation), seeded above its all-play rank
//   bench 10      lost with the winning points on its bench
//   ending 5      went out in a blowout
// "Lucky to be here" uses only the unearned-success parts (cheap wins 50, gift 25, résumé 25) for teams with a win.
function fraudFile(s) {
  const x = XS(s.year), wb = G.filter(g => g.s === s && g.tier === 'WINNERS_BRACKET'); if (!wb.length) return [];
  const seed = tid => team(s, tid).seed || 99, wk = g => weeksOf(s, g.p).length, regPpg = tid => { const t = x.team[tid] || {}; return t.games ? t.pf / t.games : null; };
  const n = s.playoffTeams, byes = 2 ** Math.ceil(Math.log2(Math.max(2, n))) - n, firstP = Math.min(...wb.map(g => g.p));
  const sides = wb.flatMap(g => [{g, tid: g.h, pts: g.hs, opp: g.as, otid: g.a}, {g, tid: g.a, pts: g.as, opp: g.hs, otid: g.h}]);
  const proj = (g, tid) => { let t = 0, k = 0; weeksOf(s, g.p).forEach(w => ((s.lineups[w] || {})[tid] || []).forEach(r => { if (!isBench(r[1]) && r[3] != null) { t += r[3]; k++; } })); return k ? t : null; };
  const T = {}; sides.forEach(z => { const q = T[z.tid] = T[z.tid] || {tid: z.tid, pts: 0, wks: 0, n: 0, wins: 0, apW: 0, apN: 0, games: []}; q.pts += z.pts; q.wks += wk(z.g); q.n++; q.games.push(z); if (z.pts > z.opp) q.wins++; });
  const field = Object.values(T).filter(q => regPpg(q.tid) != null), mean = f => field.reduce((a, q) => a + f(q), 0) / (field.length || 1), perWk = q => q.pts / q.wks, mReg = mean(q => regPpg(q.tid)), mPo = mean(perWk);
  const cap = (v, m) => Math.max(0, Math.min(m, v));
  return field.map(q => {
    const why = [], luckWhy = []; let cheap = 0, gift = 0, seedPts = 0, fav = 0, bench = 0, end = 0;
    const drop = (regPpg(q.tid) - mReg) - (perWk(q) - mPo), collapse = cap(drop, 25);
    if (collapse >= 5) why.push([collapse, perWk(q) < regPpg(q.tid) ? `scoring fell from ${f2(regPpg(q.tid))} a week to ${f2(perWk(q))}` : `scored ${sgn(regPpg(q.tid) - mReg, 2)} a week against the playoff field in the regular season, ${sgn(perWk(q) - mPo, 2)} in the playoffs`]);
    q.games.forEach((z, i) => { const others = sides.filter(o => o.g.p === z.g.p && o.tid !== z.tid), won = z.pts > z.opp, w = wk(z.g), round = esc(periodLabel(s, z.g.p, z.g.tier, z.g)).toLowerCase(), on = esc(mname(mgrOf(s, z.otid)));
      q.apN += others.length; q.apW += others.filter(o => z.pts > o.pts).length;
      if (won) {
        const beat = others.filter(o => o.pts > z.pts).length; if (others.length && beat) { const c = 20 * beat / others.length; cheap += c; const t = `won the ${round} with a score ${beat} of the ${others.length} other playoff scores beat`; why.push([c, t]); luckWhy.push([c, t]); }
        const od = regPpg(z.otid) == null ? 0 : regPpg(z.otid) - z.opp / w; if (od > 8) { const c = cap(od * 0.4, 10); gift += c; const t = `${on} scored ${f2(od)} a week below average in the ${round}`; why.push([c, t]); luckWhy.push([c, t]); }
      } else {
        if (seed(z.tid) < seed(z.otid)) { const c = cap(5 + 2.5 * (seed(z.otid) - seed(z.tid)), 15); seedPts += c; why.push([c, `lost the ${round} to the ${ord(seed(z.otid))} seed as the ${ord(seed(z.tid))}`]); }
        if (i === 0 && seed(z.tid) <= byes && z.g.p > firstP) { seedPts += 10; why.push([10, 'lost its first game after a bye']); }
        const mp = proj(z.g, z.tid), op = proj(z.g, z.otid); if (mp != null && op != null && mp - op > 2) { const c = cap((mp - op) * 0.5, 10); fav += c; why.push([c, `was projected to win the ${round} by ${f2(mp - op)}`]); }
        const o = (x.games[z.g.i] || {}).opt, mine = o ? (z.tid === z.g.h ? o[0] : o[1]) : null; if (mine != null) { const c = mine > z.opp ? 10 : cap((mine - z.pts) / w / 10, 5); bench += c; if (mine > z.opp) why.push([c, `lost the ${round} with the winning points on the bench`]); }
        const c = cap((z.opp - z.pts) / w / 6, 5); end += c; if (c >= 4) why.push([c, `went out by ${f2(z.opp - z.pts)}`]);
      } });
    const t = x.team[q.tid] || {}, soft = cap((t.luck || 0) * 3, 6) + cap((t.apRank || 0) - seed(q.tid), 4);
    if (soft >= 3) { const txt = `got in on ${sgn(t.luck)} wins of luck${(t.apRank || 0) > seed(q.tid) ? `, ${ord(t.apRank)} in all-play` : ''}`; why.push([soft, txt]); luckWhy.push([soft * 2.5, txt]); }
    const score = Math.round(cap(collapse + cap(seedPts, 20) + cap(cheap, 20) + cap(gift, 10) + cap(fav, 10) + soft + cap(bench, 10) + cap(end, 5), 100));
    const luck = q.wins ? Math.round(cap(cap(cheap, 20) * 2.5 + cap(gift, 10) * 2.5 + soft * 2.5, 100)) : 0;
    const top = list => list.sort((a, b) => b[0] - a[0]).slice(0, 3).map(z => z[1]).join('; ');
    return {q, tid: q.tid, score, luck, earned: cap(cheap, 20) + cap(gift, 10), why: top(why), luckWhy: top(luckWhy), why1: top(why).split('; ')[0] || '', luck1: top(luckWhy).split('; ')[0] || ''};
  });
}
// The three post-season views share one builder. scope: 'playoffs' = winners' bracket games, 'toilet' = the
// Toilet Bowl (teams that missed the playoffs), 'post' = every game after the regular season (both, and the
// placement games), so "most points in the postseason" can go to a Toilet Bowl team.
const POST_SCOPE = {
  playoffs: {word: 'playoff', Word: 'Playoff', games: 'winners\' bracket games', pick: g => g.tier === 'WINNERS_BRACKET'},
  toilet: {word: 'Toilet Bowl', Word: 'Toilet Bowl', games: 'Toilet Bowl games', pick: g => g.tier === 'LOSERS_CONSOLATION_LADDER'},
  post: {word: 'postseason', Word: 'Postseason', games: 'every game after the regular season: playoffs, placement games and the Toilet Bowl', pick: () => true},
};
function playoffAwards(s, scope = 'playoffs') {
  const SC = POST_SCOPE[scope], wd = SC.word, Wd = SC.Word, isPO = scope === 'playoffs', isTB = scope === 'toilet';
  const y = s.year, x = XS(y), A = x.awards || {}, who = tid => esc(mname(mgrOf(s, tid))), n = s.teams.length;
  const all = G.filter(g => g.s === s && !g.reg), wb = all.filter(SC.pick);
  // games in play this week count in the points awards with their scores so far (so a Toilet Bowl team that is
  // piling up points shows at once); awards about results (wins, margins, upsets, fraud) wait for finished games
  const inPlay = (s.upcoming || []).filter(u => u.tier && u.tier !== 'NONE' && (u.hl != null || u.al != null)).map(u => ({s, y, p: u.p, tier: u.tier, h: u.h, a: u.a, hs: u.hl || 0, as: u.al || 0, live: true})).filter(SC.pick);
  const pg = wb.concat(inPlay), glink = g => g.live ? `#/live/game/${g.h}` : gameLink(g);
  if (!pg.length) return `<p class="lede">${!s.regDone ? `The ${y} postseason has not started.` : `No ${y} ${wd} game has finished yet. Awards show here as the games are played.`}</p>`;
  const tRow = (tid, val, sub) => awRow(tlogo(s, tid, 34), esc(team(s, tid).name), [who(tid), sub].filter(Boolean).join(' · '), val, `#/team/${y}/${tid}`, tid);
  const when = g => esc(periodLabel(s, g.p, g.tier, g)) + (g.live ? ' (in play)' : ''), seed = tid => team(s, tid).seed, wOf = g => g.hs >= g.as ? g.h : g.a, lOf = g => g.hs >= g.as ? g.a : g.h;
  const sides = gs => gs.flatMap(g => [{g, tid: g.h, pts: g.hs, opp: g.as}, {g, tid: g.a, pts: g.as, opp: g.hs}]);
  // every starter's points in these games (a two-week round counts each week's lineup)
  const W = pg.flatMap(g => [g.h, g.a].flatMap(tid => weeksOf(s, g.p).flatMap(w => ((s.lineups[w] || {})[tid] || (g.live && s.preview && s.preview[w] || {})[tid] || []).filter(r => !isBench(r[1])).map(r => ({pi: r[0], tid, pts: r[2] || 0, g, wk: w})))));
  const byP = {}; W.forEach(z => { const k = z.pi + ':' + z.tid, q = byP[k] = byP[k] || {pi: z.pi, tid: z.tid, pts: 0, n: 0}; q.pts += z.pts; q.n++; });
  const pRow = (z, val, sub, wk) => !PL[z.pi] ? null : awRow(headshot(z.pi, 34), esc(pn(z.pi)), sub, val, `#/player/${z.pi}/${y}${wk ? '/w' + wk : ''}`);
  const ws = sides(wb), wsAll = sides(pg), sRow = z => awRow(tlogo(s, z.tid, 34), esc(team(s, z.tid).name), `${who(z.tid)} · ${when(z.g)}`, f2(z.pts), glink(z.g));
  const gRow = (g, val, sub) => awRow(tlogo(s, wOf(g), 34), `${f2(Math.max(g.hs, g.as))}–${f2(Math.min(g.hs, g.as))}`, sub || `${who(wOf(g))} over ${who(lOf(g))} · ${when(g)}`, val, gameLink(g));
  // totals per team over these games
  const TT = {}; wsAll.forEach(z => { const q = TT[z.tid] = TT[z.tid] || {tid: z.tid, pts: 0, wks: 0, n: 0, wins: 0}; q.pts += z.pts; q.wks += weeksOf(s, z.g.p).length; q.n++; if (!z.g.live && z.pts > z.opp) q.wins++; });
  const tot = Object.values(TT);
  // "fewest" from finished games only: a team whose players have yet to play is not the lowest scorer
  const TF = {}; ws.forEach(z => { const q = TF[z.tid] = TF[z.tid] || {tid: z.tid, pts: 0, wks: 0, n: 0}; q.pts += z.pts; q.wks += weeksOf(s, z.g.p).length; q.n++; }); const totF = Object.values(TF);
  const final = s.champ ? s.teams.filter(t => t.rank && t.seed && t.seed <= s.playoffTeams).sort((a, b) => a.rank - b.rank).map(t => tRow(t.id, ord(t.rank), 'seed ' + t.seed)) : [];
  const tbFinal = s.champ ? s.teams.filter(t => t.rank && t.rank > s.playoffTeams).sort((a, b) => a.rank - b.rank).map(t => tRow(t.id, ord(t.rank), rec(t.w, t.l, t.t))) : [];
  const loserCard = key => s.champ && A.last != null ? awCard(key, `${skull()} Fantasy Loser`, tbFinal.slice().reverse().map((r, i) => i ? r : {...r, sub: r.sub + (punishment(y) ? ' · ' + esc(punishment(y)) : '')}), {title: 'Toilet Bowl finish, from the bottom', lead: A.last, card: w => w.sub}) : '';
  const champCard = key => s.champ ? awCard(key, `${medal(1)} Champion`, final, {cls: 'win', title: 'How the playoff teams finished', lead: A.champ, card: w => w.sub}) : '';
  // playoffs only: seeds mean something there
  const F = isPO ? fraudFile(s) : [];
  const frauds = F.filter(z => z.tid !== A.champ || z.earned >= 12).sort((a, b) => b.score - a.score), fraud = frauds[0] && frauds[0].score >= 20 ? frauds[0] : null;
  const luckies = F.filter(z => z.q.wins && z.luck > 0 && !(fraud && fraud.tid === z.tid) && (z.tid !== A.champ || z.luck >= 50)).sort((a, b) => b.luck - a.luck), lucky = luckies[0] && luckies[0].luck >= 25 ? luckies[0] : null;
  const cind = isPO ? [...new Set(wb.map(wOf))].filter(t => seed(t)).sort((a, b) => seed(b) - seed(a)) : [];
  const upsets = isPO ? wb.filter(g => seed(wOf(g)) && seed(lOf(g)) && seed(wOf(g)) > seed(lOf(g))).sort((a, b) => (seed(wOf(b)) - seed(lOf(b))) - (seed(wOf(a)) - seed(lOf(a))) || b.margin - a.margin) : [];
  const regret = wb.map(g => { const o = (x.games[g.i] || {}).opt; if (!o) return null; const l = lOf(g), lh = l === g.h, opt = lh ? o[0] : o[1], got = lh ? g.hs : g.as, need = lh ? g.as : g.hs;
    return opt > need ? {g, tid: l, left: opt - got, opt} : null; }).filter(Boolean).sort((a, b) => b.left - a.left);
  const why = z => z ? z.split('; ').map(t => t.charAt(0).toUpperCase() + t.slice(1)).join('. ') + '.' : '';
  const tbWinner = s.champ ? s.teams.find(t => t.rank === s.playoffTeams + 1) : null;
  const teams = [
    isPO || scope === 'post' ? champCard('pchamp') : '',
    isPO && s.champ ? awCard('psecond', `${medal(2)} Runner-up`, final, {title: 'How the playoff teams finished', lead: A.second, card: w => w.sub}) : '',
    isPO && s.champ && A.third != null ? awCard('pthird', `${medal(3)} Third place`, final, {title: 'How the playoff teams finished', lead: A.third, card: w => w.sub}) : '',
    isTB && tbWinner ? awCard('tbwin', 'Toilet Bowl winner', tbFinal, {title: 'Toilet Bowl finish', lead: tbWinner.id, card: w => w.sub, note: `Best of the teams that missed the playoffs: ${ord(s.playoffTeams + 1)} place overall.`}) : '',
    awCard('pmost', `Most ${wd} points`, tot.slice().sort((a, b) => b.pts - a.pts).map(q => tRow(q.tid, f2(q.pts), `${plural(q.n, 'game')}, ${f2(q.pts / q.wks)} a week`)), {title: `${Wd} points`}),
    tot.length > 1 ? awCard('pavg', `Best ${wd} average`, tot.slice().sort((a, b) => b.pts / b.wks - a.pts / a.wks).map(q => tRow(q.tid, f2(q.pts / q.wks) + ' a week', plural(q.n, 'game'))), {title: `${Wd} points a week`, note: 'Points a week, so a team that played fewer games (a bye, an early exit) is on level terms.'}) : '',
    totF.length > 1 ? awCard('pleast', `Fewest ${wd} points`, totF.slice().sort((a, b) => a.pts / a.wks - b.pts / b.wks).map(q => tRow(q.tid, f2(q.pts / q.wks) + ' a week', plural(q.n, 'game'))), {title: `${Wd} points a week, lowest first`}) : '',
    fraud ? awCard('fraud', 'Biggest playoff fraud', frauds.map(z => ({...tRow(z.tid, String(z.score), `seed ${seed(z.tid) || '–'}`), why: why(z.why)})), {title: 'Fraud score, every playoff team', card: () => `${who(fraud.tid)} · fraud score ${fraud.score} of 100`,
      note: 'Out of 100. It adds up: scoring that fell against the other playoff teams (25), losing to a lower seed or straight after a bye (20), wins that most of the round would have beaten (20), wins handed over by an opponent\'s bad week (10), losing as ESPN\'s favorite (10), a lucky regular season (10), losing with the winning points on the bench (10) and going out in a blowout (5). A champion is only listed if its wins were cheap.'}) : '',
    lucky ? awCard('plucky', 'Lucky to be here', luckies.map(z => ({...tRow(z.tid, String(z.luck), plural(z.q.wins, 'playoff win')), why: why(z.luckWhy)})), {title: 'Luck score, teams that won a playoff game', card: () => `${who(lucky.tid)} · luck score ${lucky.luck} of 100`,
      note: 'Out of 100, for teams with a playoff win: wins that most of the round\'s other scores would have beaten (50), wins handed over by an opponent\'s bad week (25) and a lucky regular season (25). The biggest playoff fraud is left out, and a champion is listed only from 50 up.'}) : '',
    cind.length && seed(cind[0]) > 2 ? awCard('cind', 'Cinderella', cind.map(t => tRow(t, 'seed ' + seed(t), plural(wb.filter(g => wOf(g) === t).length, 'playoff win'))), {title: 'Playoff winners, lowest seed first'}) : '',
    isTB || scope === 'post' ? loserCard('ploser') : '',
  ].join('');
  const skill = W.filter(z => !z.g.live && ['QB', 'RB', 'WR', 'TE'].includes(ppos(z.pi)));   // finished games only: a starter yet to play is not a no-show
  const players = [
    awCard('pmvp', `${Wd} MVP`, Object.values(byP).sort((a, b) => b.pts - a.pts).map(z => pRow(z, f2(z.pts), `${plural(z.n, 'start')} for ${who(z.tid)}`)), {title: `${Wd} points by player`, note: `Starters in ${SC.games}.`}),
    awCard('pgame', `Best ${wd} game`, W.slice().sort((a, b) => b.pts - a.pts).map(z => pRow(z, f2(z.pts), `${who(z.tid)} · ${when(z.g)}`, z.wk)), {title: `Best ${wd} games`}),
    awCard('pdud', `${Wd} no-show`, skill.slice().sort((a, b) => a.pts - b.pts).map(z => pRow(z, f2(z.pts), `started for ${who(z.tid)} · ${when(z.g)}`, z.wk)), {title: `Worst ${wd} games by a starter`, note: 'Starting quarterbacks, running backs, receivers and tight ends.'}),
  ].join('');
  const games = [
    awCard('phi', `Highest ${wd} score`, wsAll.slice().sort((a, b) => b.pts - a.pts).map(sRow), {title: `${Wd} scores, highest first`}),
    awCard('plo', `Lowest ${wd} score`, wsAll.filter(z => !z.g.live).slice().sort((a, b) => a.pts - b.pts).map(sRow), {title: `${Wd} scores, lowest first`}),
    awCard('pblow', `Biggest ${wd} blowout`, wb.slice().sort((a, b) => b.margin - a.margin).map(g => gRow(g, 'by ' + f2(g.margin))), {title: `${Wd} games, biggest margin first`}),
    wb.length > 1 ? awCard('pclose', `Closest ${wd} game`, wb.slice().sort((a, b) => a.margin - b.margin).map(g => gRow(g, 'by ' + f2(g.margin))), {title: `${Wd} games, closest first`}) : '',
    awCard('pupset', 'Biggest upset', upsets.map(g => gRow(g, `${seed(wOf(g))} over ${seed(lOf(g))}`, `seed ${seed(wOf(g))} ${who(wOf(g))} over seed ${seed(lOf(g))} ${who(lOf(g))} · ${when(g)}`)), {title: 'Upsets', note: 'A lower seed beating a higher one, biggest gap in seeds first.'}),
    awCard('philoss', 'Best score in a loss', ws.filter(z => z.pts < z.opp).sort((a, b) => b.pts - a.pts).map(sRow), {title: 'Losing scores, highest first'}),
    ws.filter(z => z.pts > z.opp).length > 1 ? awCard('plowin', 'Lowest score in a win', ws.filter(z => z.pts > z.opp).sort((a, b) => a.pts - b.pts).map(sRow), {title: 'Winning scores, lowest first'}) : '',
    awCard('pbench', 'Lost it on the bench', regret.map(z => awRow(tlogo(s, z.tid, 34), esc(team(s, z.tid).name), `${who(z.tid)} · ${when(z.g)} · best lineup ${f2(z.opt)}, enough to win`, f2(z.left) + ' on the bench', gameLink(z.g))), {title: 'Losses a perfect lineup would have won'}),
  ].join('');
  // the all-league team of these games: the best starters at each lineup slot by total points
  const pool = Object.values(byP).sort((a, b) => b.pts - a.pts), used = new Set(), take = (label, ok) => { const z = pool.find(q => !used.has(q) && ok(ppos(q.pi))); if (z) used.add(z); return z ? [label, z] : null; };
  const lineup = [['QB', 1], ['RB', 2], ['WR', 2], ['TE', 1]].flatMap(([k, m]) => Array.from({length: m}, () => take(k, q => q === k))).concat([take('FLEX', q => ['RB', 'WR', 'TE'].includes(q)), take('D/ST', q => q === 'D/ST'), take('K', q => q === 'K')]).filter(Boolean);
  const intro = isTB ? `The Toilet Bowl is for the teams that missed the playoffs (seeds ${s.playoffTeams + 1}–${n}).` : scope === 'post' ? 'Everything after the regular season in one place: the playoffs, the placement games and the Toilet Bowl.' : '';
  return `<p class="lede">${intro ? intro + ' ' : ''}${s.champ ? `The ${y} ${isTB ? 'Toilet Bowl' : wd === 'playoff' ? 'playoffs' : 'postseason'}, summed up.` : `${plural(wb.length, 'game')} finished so far${inPlay.length ? `, and ${plural(inPlay.length, 'game')} in play: their scores so far count in the points awards (most points, MVP, best game, the all-league team), and the awards about results wait for the final whistle` : ''}. These change as the games are played.`}${weeksOf(s, s.finalPeriod).length > 1 ? ' Rounds lasted two weeks, so scores are two-week totals.' : ''} Tap an award for the full ranking.</p>
  ${teams ? sec('Teams', `<div class="awards">${teams}</div>`) : ''}
  ${players ? sec('Players', `<div class="awards">${players}</div>`) : ''}
  ${games ? sec('Games', `<div class="awards">${games}</div>`) : ''}
  ${lineup.length > 4 ? sec(`${Wd} all-league team`, `<div class="myl">${lineup.map(([slot, z]) => `<a class="myr" href="#/player/${z.pi}/${y}"><span class="slot">${esc(slot)}</span>${headshot(z.pi, 34)}<span class="pcn"><b>${esc(pn(z.pi))}</b><span class="sub">${who(z.tid)} · ${plural(z.n, 'start')}</span></span><span class="pts"><b>${f2(z.pts)}</b></span></a>`).join('')}</div>`,
    `The best starters at each lineup slot by total points in ${SC.games}. Players on teams that played more games have more to count.`) : ''}
  <div class="row"><a class="btn" href="#/season/${y}/playoffs">${y} brackets →</a><a class="btn" href="#/playoffs">Playoff history →</a><a class="btn" href="#/champions">Hall of Champions →</a></div>`;
}
const AW_VIEWS = [['season', 'Season', ''], ['post', 'Postseason', '/post'], ['playoffs', 'Playoffs', '/playoffs'], ['toilet', 'Toilet Bowl', '/toilet']];
PAGES.awards = (y, view) => {
  const withGames = S.filter(hasGames), s = (SY(y) && hasGames(SY(y)) ? SY(y) : null) || withGames[withGames.length - 1];
  const V = AW_VIEWS.find(v => v[0] === view) || AW_VIEWS[0]; view = V[0];
  if (!s) return `<div class="ph"><h1>Season awards</h1></div><p class="lede">No games have been played yet.</p>`;
  y = s.year; AWR = {};
  const pick = select('Season', S.slice().reverse().map(z => [`#/awards/${z.year}${V[2]}`, String(z.year)]), `#/awards/${y}${V[2]}`);
  const tb = tabs(AW_VIEWS.map(v => [v[0], v[1], `#/awards/${y}${v[2]}`]), view);
  const title = {season: 'awards', playoffs: 'playoff awards', toilet: 'Toilet Bowl awards', post: 'postseason awards'}[view];
  return `<div class="ph"><h1>${y} ${title}</h1><div class="row">${pick}</div></div>${tb}${view === 'season' ? seasonAwards(s) : playoffAwards(s, view)}`;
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
  return sec('Fresh off the wire', `<div class="list">${top.map(z => `<a class="li gl" href="#/player/${z.pi}/${s.year}/w${z.wk}">${headshot(z.pi, 30)}<span class="pkn"><b>${esc(pn(z.pi))} <span class="slot">${esc(ppos(z.pi))}</span></b><span class="sub">${z.k === 'W' ? 'Claimed' : 'Added'} by ${esc(mname(mgrOf(s, z.tid)))}${z.started ? '' : ' <span class="bntag">BN</span>'}</span></span><b class="pkv${z.started ? ' pos' : ''}">${f2(z.pts)}</b></a>`).join('')}</div>`,
    `What the players picked up for this week scored in it (${plural(list.length, 'pickup')}${benched ? `, ${benched} of them scoring 10 or more from the bench` : ''}). Green = in the starting lineup; BN = left on the bench.`);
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

// ---- Finals week (Home): what each game of the last week is for, as soon as the round before is decided.
// The pairings follow from that round's results: its winners' bracket winners play for the title and its
// losers for third; the Toilet Bowl winners play for the top of the Toilet Bowl and its losers meet in the
// last-place game, whose loser is the Fantasy Loser and does the punishment. Before ESPN has finished the
// week (it does on Tuesday) the results come from the live scores once every starter has played: "as it stands".
function finalsPrev(s) {
  const p = s.finalPeriod - 1, done = G.filter(g => g.s === s && g.p === p && !g.reg);
  if (done.length) return {official: true, games: done.map(g => ({tier: g.tier, w: g.hs >= g.as ? g.h : g.a, l: g.hs >= g.as ? g.a : g.h}))};
  if (s === liveSeason() && LIVE.games && LIVE.games.length && LIVE.games.every(g => g.p === p && g.tier !== 'NONE' && liveOver(g) && g.H.pts !== g.A.pts))
    return {official: false, games: LIVE.games.map(g => ({tier: g.tier, w: g.H.pts > g.A.pts ? g.H.tid : g.A.tid, l: g.H.pts > g.A.pts ? g.A.tid : g.H.tid}))};
  return null;
}
function finalsStakes(s, prev) {   // -> [{k, label, a, b, note, cls}] in order of importance
  const of = tier => prev.games.filter(g => g.tier === tier), wb = of('WINNERS_BRACKET'), wc = of('WINNERS_CONSOLATION_LADDER'), tb = of('LOSERS_CONSOLATION_LADDER'), out = [], n = s.teams.length;
  if (wb.length === 2) { out.push({k: 'title', label: 'Championship', a: wb[0].w, b: wb[1].w, cls: 'win'}); out.push({k: 'third', label: 'Third-place game', a: wb[0].l, b: wb[1].l}); }
  if (wc.length === 1) out.push({k: 'fifth', label: `${ord(s.playoffTeams - 1)}-place game`, a: wc[0].w, b: wc[0].l});
  if (tb.length === 2) { out.push({k: 'tbwin', label: 'Toilet Bowl final', a: tb[0].w, b: tb[1].w, note: `for ${ord(s.playoffTeams + 1)} place, best of the teams that missed the playoffs`});
    out.push({k: 'last', label: 'Last-place game', a: tb[0].l, b: tb[1].l, cls: 'bad', note: `the loser is the ${s.year} Fantasy Loser${punishment(s.year) ? ': ' + esc(punishment(s.year)) : ''}`}); }
  return out;
}
function finalsWeek(s, o = {}) {   // o.home: Home's short version (the title game is the hero there, the rest are one-line rows)
  if (s.champ || !s.regDone || G.some(g => g.s === s && g.p === s.finalPeriod)) return '';
  const prev = finalsPrev(s); if (!prev) return '';
  const rows = finalsStakes(s, prev).filter(r => !(o.home && (r.k === 'title' || r.k === 'last'))); if (!rows.length) return '';
  const up = (a, b) => (s.upcoming || []).find(u => u.p === s.finalPeriod && ((u.h === a && u.a === b) || (u.h === b && u.a === a)));
  const side = tid => { const t = team(s, tid); return `<span class="fwt">${tlogo(s, tid, 30)}<span><b>${esc(t.name)}</b><span class="sub">${esc(mname(t.owner))} · seed ${t.seed || '–'} · ${rec(t.w, t.l, t.t)}</span></span></span>`; };
  const series = (a, b) => { const ma = mgrOf(s, a), mb = mgrOf(s, b), h = X.h2h[ma] && X.h2h[ma][mb]; if (!h || !(h.w + h.l + h.t)) return [['Series', 'First meeting']];
    const yr = h.g.filter(z => z[0] === s.year), yw = yr.filter(z => z[4] === 'W').length, yl = yr.filter(z => z[4] === 'L').length;
    return [['All time', `${h.w === h.l ? 'Level' : esc(mname(h.w > h.l ? ma : mb))} ${rec(Math.max(h.w, h.l), Math.min(h.w, h.l), h.t)}`], yr.length ? ['This season', `${yw === yl ? 'Split' : esc(mname(yw > yl ? ma : mb))} ${rec(Math.max(yw, yl), Math.min(yw, yl))}`] : null]; };
  const card = r => { const u = up(r.a, r.b), href = u ? `#/preview/${s.year}/${u.p}/${u.h}` : `#/rivalry/${mgrOf(s, r.a)}/${mgrOf(s, r.b)}`;
    return `<a class="fwk${r.cls ? ' ' + r.cls : ''}" href="${href}"><span class="k">${r.k === 'title' ? ic('trophy') + ' ' : r.k === 'last' ? ic('skull') + ' ' : ''}${r.label}${r.note ? ` <span class="fwn">${r.note}</span>` : ''}</span>
      <span class="fwm">${side(r.a)}<i>vs</i>${side(r.b)}</span>${kv(series(r.a, r.b).concat(u && u.hp != null && u.ap != null ? [['Projected', `${f2(u.h === r.a ? u.hp : u.ap)}–${f2(u.h === r.a ? u.ap : u.hp)}`]] : []))}</a>`; };
  // Home's short version: each game is a label, then a row a team with its number on the right, so the numbers
  // line up the same way in every row and say what they are (projected, or live once the game has started)
  const line = r => { const u = up(r.a, r.b), href = u ? `#/preview/${s.year}/${u.p}/${u.h}` : `#/rivalry/${mgrOf(s, r.a)}/${mgrOf(s, r.b)}`, nm = tid => esc(mname(mgrOf(s, tid)));
    const live = u && (u.hl != null || u.al != null), val = tid => !u ? null : live ? (u.h === tid ? u.hl : u.al) || 0 : u.h === tid ? u.hp : u.ap, va = val(r.a), vb = val(r.b), has = va != null && vb != null;
    const row = (tid, v, top) => `<span class="fwt2${has && top ? ' up' : ''}">${tlogo(s, tid, 24)}<b>${nm(tid)}</b>${has ? `<span class="fwv">${f2(v)}</span>` : ''}</span>`;
    return `<a class="li fwr${r.cls ? ' ' + r.cls : ''}" href="${live && liveSeason() ? '#/live/game/' + u.h : href}"><span class="fwh"><span class="k">${r.k === 'last' ? ic('skull') + ' ' : ''}${r.label}</span>${has ? `<span class="k fwl">${live ? '<span class="lv"><i class="ldot"></i>Live</span>' : 'Projected'}</span>` : ''}</span>
      ${r.note ? `<span class="sub fwno">${r.note.charAt(0).toUpperCase() + r.note.slice(1)}</span>` : ''}${row(r.a, va, has && va >= vb)}${row(r.b, vb, has && vb > va)}</a>`; };
  if (o.home) return sec(`Also on the line · ${wkSpan(s, s.finalPeriod)}${prev.official ? '' : ' <span class="fwp">as it stands</span>'}`, `<div class="list">${rows.map(line).join('')}</div>`, prev.official ? 'Projected = ESPN\'s projected points for the lineups set right now. Tap a game for its preview.' : 'From this week\'s scores now that every starter has played. ESPN makes it official on Tuesday.');
  return sec(`Finals week · ${wkSpan(s, s.finalPeriod)}${prev.official ? '' : ' <span class="fwp">as it stands</span>'}`, `<div class="fwl">${rows.map(card).join('')}</div>`,
    prev.official ? 'What every game of the last week is for. Tap a game for its preview.' : 'From this week\'s scores now that every starter has played. ESPN makes the results official on Tuesday; projections and previews follow then. Tap a game for the rivalry.');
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
