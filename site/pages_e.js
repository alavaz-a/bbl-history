// ================================================================ LEAGUE INFO
TITLES.league = 'League info';
// League history that ESPN's data cannot tell us (dates are local calendar days).
const LEAGUE_EVENTS = [
  {date: 'Aug 17, 2026', y: 2026, order: 0, text: 'The original league is deleted on ESPN.'},
];
// ESPN scoring stat ids -> [group, label, per-yard?]. Groups are shown in this order.
const SCORE_GROUPS = ['Passing', 'Rushing', 'Receiving', 'Kicking', 'Defense and special teams', 'Points allowed (D/ST)', 'Yards allowed (D/ST)', 'Other'];
const SCORE_LIST = [
  [3, 0, 'Passing yards', 1], [4, 0, 'Passing touchdown'], [19, 0, '2-point conversion pass'], [20, 0, 'Interception thrown'],
  [24, 1, 'Rushing yards', 1], [25, 1, 'Rushing touchdown'], [26, 1, '2-point conversion run'],
  [53, 2, 'Reception'], [42, 2, 'Receiving yards', 1], [43, 2, 'Receiving touchdown'], [44, 2, '2-point conversion catch'],
  [86, 3, 'Extra point made'], [80, 3, 'Field goal, 0–39 yards'], [77, 3, 'Field goal, 40–49 yards'], [198, 3, 'Field goal, 50–59 yards'], [201, 3, 'Field goal, 60+ yards'], [85, 3, 'Field goal missed'],
  [99, 4, 'Sack'], [95, 4, 'Interception'], [96, 4, 'Fumble recovered'], [97, 4, 'Blocked kick'], [98, 4, 'Safety'],
  [103, 4, 'Interception return touchdown'], [104, 4, 'Fumble return touchdown'], [101, 4, 'Kickoff return touchdown'], [102, 4, 'Punt return touchdown'], [93, 4, 'Blocked kick return touchdown'], [206, 4, '2-point return'], [209, 4, '1-point safety'],
  [89, 5, '0 points allowed'], [90, 5, '1–6 points allowed'], [91, 5, '7–13 points allowed'], [92, 5, '14–17 points allowed'], [123, 5, '28–34 points allowed'], [124, 5, '35–45 points allowed'], [125, 5, '46+ points allowed'],
  [128, 6, 'Under 100 yards allowed'], [129, 6, '100–199 yards allowed'], [130, 6, '200–299 yards allowed'], [132, 6, '350–399 yards allowed'], [133, 6, '400–449 yards allowed'], [134, 6, '450–499 yards allowed'], [135, 6, '500–549 yards allowed'], [136, 6, '550+ yards allowed'],
  [63, 7, 'Fumble recovered for a touchdown'], [72, 7, 'Fumble lost'],
];   // shown in this order inside each group
const SCORE = Object.fromEntries(SCORE_LIST.map(([id, g, label, yd]) => [id, [g, label, yd]]));
const SCORE_ORDER = SCORE_LIST.map(x => x[0]);
const fmtDay = ms => ms ? new Date(ms).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : '–';
const ptsLabel = (id, v) => SCORE[id] && SCORE[id][2] ? `1 point per ${Math.round(1 / v)} yards` : `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
const fact = (k, v) => v == null || v === '' ? '' : `<div class="li"><span class="k">${k}</span><span class="fv">${v}</span></div>`;
const CLINCH = {TOP_SEED_BYE: 'Clinched top seed and a bye', PLAYOFFS_BYE: 'Clinched a bye', TOP_SEED: 'Clinched top seed', PLAYOFFS: 'Clinched a playoff spot', ELIMINATED: 'Eliminated'};

const clinchPill = t => { const c = t.x && t.x.clinch; const short = {TOP_SEED_BYE: 'Bye · top seed', PLAYOFFS_BYE: 'Bye', TOP_SEED: 'Top seed', PLAYOFFS: 'In', ELIMINATED: 'Out'}[c]; return short ? pill(short, c === 'ELIMINATED' ? 'bad' : 'good') : '–'; };
// note under a trade block: what it is, and whether trading is still open
function blockNote(s) {
  const dl = s.info.trade.deadline, past = dl && dl < Date.now();
  return `Players marked as available on ESPN who are still on the team.${past ? ` The trade deadline passed on ${fmtDay(dl)}, so they can no longer be traded this season.` : dl ? ` Trade deadline: ${fmtDay(dl)}.` : ''}`;
}
function tradeBlock(s) {
  const block = s.teams.filter(t => t.x && t.x.block.length);
  return block.length ? sec('On the trade block', `<div class="list">${block.map(t => `<div class="li blk">${tchip(s, t.id)}<span class="fv">${t.x.block.map(pi => plink(pi)).join(', ')}</span></div>`).join('')}</div>`, blockNote(s)) : '';
}
function leagueTimeline() {
  const ev = [];
  S.forEach((s, i) => {
    const I = s.info, prev = S[i - 1], A = XS(s.year).awards;
    const who = new Set(s.teams.map(t => t.owner)), was = new Set(prev ? prev.teams.map(t => t.owner) : []);
    const joined = [...who].filter(m => !was.has(m)), left = [...was].filter(m => !who.has(m));
    const names = l => { const n = l.map(m => esc(mname(m))).sort(); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]; };
    if (!prev) ev.push({d: I.created, y: s.year, order: 1, text: `The league is founded on ESPN with ${s.teams.length} teams${I.creator ? ` by ${esc(mname(I.creator))}` : ''}.`});
    else if (prev.info.creator !== I.creator) ev.push({d: I.created, y: s.year, order: 1, text: `A new league is set up on ESPN for ${s.year}${I.creator ? `, with ${esc(mname(I.creator))} as the new commissioner` : ' under a new commissioner'}.`});
    if (prev && s.teams.length !== prev.teams.length) ev.push({d: I.created, y: s.year, order: 2, text: `The league ${s.teams.length > prev.teams.length ? 'expands' : 'shrinks'} from ${prev.teams.length} to ${s.teams.length} teams.`});
    if (prev && joined.length) ev.push({d: I.created, y: s.year, order: 3, text: `${names(joined)} ${joined.length > 1 ? 'join' : 'joins'} the league${left.length ? `; ${names(left)} ${left.length > 1 ? 'do' : 'does'} not return` : ''}.`});
    if (prev && (prev.playoffTeams !== s.playoffTeams || prev.info.playoff.len !== I.playoff.len)) ev.push({d: I.created, y: s.year, order: 4, text: `Playoffs change to ${s.playoffTeams} teams with ${I.playoff.len > 1 ? 'two-week' : 'one-week'} rounds.`});
    if (I.draft.date) ev.push({d: I.draft.date, y: s.year, order: 5, text: `<a href="#/season/${s.year}/draft/board">${s.year} draft</a>: ${s.picks.length} picks over ${Math.max(0, ...s.picks.map(p => p.r))} rounds${I.draft.keepers ? `, ${plural(I.draft.keepers, 'keeper')} per team` : ''}.`});
    if (A.champ != null) ev.push({d: null, label: `${s.year} season`, y: s.year, order: 9, text: `${medal(1)} <a href="#/team/${s.year}/${A.champ}">${esc(team(s, A.champ).name)}</a> (${esc(mname(mgrOf(s, A.champ)))}) wins the championship.`});
    else ev.push({d: null, label: `${s.year} season`, y: s.year, order: 9, text: s.regDone ? 'Regular season complete; the playoffs are under way.' : 'Season in progress.'});
  });
  LEAGUE_EVENTS.forEach(e => ev.push({d: null, label: e.date, y: e.y, order: e.order, text: e.text}));
  ev.sort((a, b) => a.y - b.y || a.order - b.order);
  const rows = [];   // events on the same day share one entry
  ev.forEach(e => { const label = e.label || fmtDay(e.d), last = rows[rows.length - 1]; if (last && last[0] === label) last[1].push(e.text); else rows.push([label, [e.text]]); });
  return `<div class="timeline">${rows.map(([label, t]) => `<div class="tl"><span class="tld">${label}</span><span>${t.join(' ')}</span></div>`).join('')}</div>`;
}

PAGES.league = y => {
  const s = SY(y) || latest, I = s.info, first = S[0];
  const champs = done.map(z => `${z.year}: ${esc(team(z, XS(z.year).awards.champ).name)} (${esc(mname(mgrOf(z, XS(z.year).awards.champ)))})`);
  const sizes = [...new Set(S.map(z => z.teams.length))];
  const ppr = (I.scoring.find(x => x[0] === 53) || [0, 0])[1];
  const format = `Head-to-head points, ${ppr === 1 ? 'full PPR' : ppr === 0.5 ? 'half PPR' : ppr ? ppr + ' points per reception' : 'no points per reception'}`;
  const totalPts = G.reduce((a, g) => a + g.comb, 0);
  const nums = stats([card('Seasons', S.length, `${first.year}–${latest.year}`), card('Managers', mids.length, '<a href="#/managers">See everyone</a>'), card('Games played', f0(G.length)), card('Points scored', f0(totalPts)),
    card('Draft picks', f0(S.reduce((a, z) => a + z.picks.length, 0))), card('Waiver and free-agent moves', f0(S.reduce((a, z) => a + z.tx.length, 0))), card('Trades', S.reduce((a, z) => a + z.trades.length, 0)),
    card('Badges earned', f0(X.badges.reduce((a, b) => a + b.earned.length, 0))), card('Records tracked', X.records.length, '<a href="#/records">Record book</a>')]);
  // rules for the chosen season
  const regEnd = s.regPeriods, rounds = s.finalPeriod - s.regPeriods;
  const poWeeks = [].concat(...Array.from({length: rounds}, (_, i) => weeksOf(s, regEnd + 1 + i)));
  const finalWeeks = weeksOf(s, s.finalPeriod);
  const byes = s.playoffTeams > 2 && (s.playoffTeams & (s.playoffTeams - 1)) ? 2 ** Math.ceil(Math.log2(s.playoffTeams)) - s.playoffTeams : 0;
  const wkRange = w => w.length > 1 ? `Weeks ${w[0]}–${w[w.length - 1]}` : `Week ${w[0]}`;
  const slots = s.slots || {}, starters = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'D/ST', 'K'].filter(k => slots[k]).map(k => [k, slots[k]]);
  const order = (I.draft.order || []).length ? chips(I.draft.order.map((tid, i) => `<i>${i + 1}</i> ${esc(mname(mgrOf(s, tid)))}`)) : '';
  const auto = s.picks.filter(p => p.auto).length;
  const W = I.waiver || {};
  const rules = `<div class="list">
    ${fact('Format', format)}
    ${fact('Teams', s.teams.length)}
    ${fact('Commissioner', I.creator ? mlink(I.creator) : '')}
    ${fact('League name on ESPN', esc(s.league))}
    ${fact('League set up', fmtDay(I.created))}
    ${fact('Regular season', `Weeks ${I.firstWeek || 1}–${regEnd} (${regEnd} games each)`)}
    ${fact('Playoffs', chips([`<i>${s.playoffTeams}</i> teams`, I.playoff.len > 1 ? 'two-week rounds' : 'one-week rounds', wkRange(poWeeks), byes ? `top ${byes} seeds get a bye` : '']))}
    ${fact('Championship', wkRange(finalWeeks))}
    ${fact('Tied games', I.tie === 'NONE' ? 'Stand as ties' : I.tie ? 'Broken by a tiebreaker' : '')}
    ${fact('Seeding tiebreaker', {TOTAL_POINTS_SCORED: 'Total points scored', H2H_RECORD: 'Head-to-head record', INTRA_DIVISION_RECORD: 'Division record', TOTAL_POINTS_AGAINST: 'Points against'}[I.playoff.tie] || '')}
    ${fact('Starting lineup', starters.length ? chips(starters.map(([k, n]) => `<i>${n}</i> ${k}`)) : '')}
    ${fact('Bench and IR', `${slots.BE || 0} bench · ${slots.IR || 0} injured reserve`)}
    ${fact('Roster limits', I.roster && Object.keys(I.roster.limits).length ? chips(Object.entries(I.roster.limits).map(([k, v]) => `<i>${v}</i> ${k}`)) + ' <span class="sub">at most</span>' : '')}
    ${fact('Lineups lock', I.roster ? ({INDIVIDUAL_GAME: "When each player's game kicks off", FIRSTGAME_SCORINGPERIOD: 'At the first kickoff of the week'}[I.roster.lock] || '') : '')}
    ${fact('Last-place punishment', punishment(s.year))}
  </div>`;
  const moves = `<div class="list">
    ${fact('Draft', `${I.draft.type === 'SNAKE' ? 'Snake' : I.draft.type === 'AUCTION' ? 'Auction' : esc(I.draft.type || '')} · ${fmtDay(I.draft.date)}`)}
    ${fact('Rounds', `${Math.max(0, ...s.picks.map(p => p.r))} (${s.picks.length} picks)`)}
    ${fact('Time per pick', I.draft.clock ? (I.draft.clock >= 120 && I.draft.clock % 60 === 0 ? `${I.draft.clock / 60} minutes` : `${I.draft.clock} seconds`) : '')}
    ${fact('Keepers', I.draft.keepers ? `${I.draft.keepers} per team` : 'None')}
    ${fact('Auto-drafted picks', s.picks.length ? auto : '')}
    ${fact('Draft order', order)}
    ${fact('Trade deadline', fmtDay(I.trade.deadline))}
    ${fact('Trade review', I.trade.review ? `${I.trade.review} hours · ${I.trade.veto} votes to veto` : '')}
    ${fact('Waivers', `${W.faab ? `Bidding with a $${W.budget} budget` : 'Standard waiver order, no bidding'} · ${W.hours ? W.hours + '-hour' : 'no'} waiver period`)}
    ${fact('Waivers run', W.days && W.days.length ? (W.days.length >= 6 ? 'Every day except ' + ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].filter(d => !W.days.includes(d)).map(d => d[0] + d.slice(1).toLowerCase()).join(' and ') : W.days.map(d => d[0] + d.slice(1).toLowerCase()).join(', ')) : '')}
    ${fact('Pickup limit', W.limit > 0 ? `${W.limit} per season` : 'None')}
  </div>`;
  const groups = SCORE_GROUPS.map((gname, gi) => {
    const items = I.scoring.filter(x => SCORE[x[0]] && SCORE[x[0]][0] === gi && x[1]).sort((a, b) => SCORE_ORDER.indexOf(a[0]) - SCORE_ORDER.indexOf(b[0]));
    return items.length ? `<div><h3>${gname}</h3><div class="list">${items.map(([id, v]) => `<div class="li"><span>${SCORE[id][1]}</span><b class="${v > 0 ? 'pos' : 'negc'}">${ptsLabel(id, v)}</b></div>`).join('')}</div></div>` : '';
  }).join('');
  const unknown = I.scoring.filter(x => !SCORE[x[0]] && x[1]);
  const roster = `<div class="list">${mids.map(m => { const ys = S.filter(z => z.teams.some(t => t.owner === m)); const cm = S.filter(z => z.info.creator === m).map(z => z.year);
    return `<div class="li">${mchip(m, cm.length ? `Commissioner ${cm.length > 1 ? cm[0] + '–' + cm[cm.length - 1] : cm[0]}` : '')}<span class="k">${ys.map(z => z.year).join(', ')}</span></div>`; }).join('')}</div>`;
  return `<div class="ph lg"><img class="crest" src="logo.jpg" alt=""><div><h1>${esc(D.siteName)}</h1><div class="sub">Since ${first.year} · ${format} · ESPN</div></div></div>
  <p class="lede">${esc(D.siteName)} is an ESPN fantasy football league that kicked off in ${first.year} with ${first.teams.length} teams${sizes.length > 1 ? ` and now has ${latest.teams.length}` : ''}. It is a head-to-head points league with ${ppr === 1 ? 'full-PPR' : 'standard'} scoring, a ${s.regPeriods}-week regular season and playoffs for the title.${champs.length ? ` Champions so far: ${champs.join('; ')}.` : ''}</p>
  <p class="lede">The original league was deleted on ESPN on August 17, 2026. A new commissioner stepped up and the league was rebuilt for the 2026 season, which is why the history spans two ESPN leagues. This site keeps both chapters together: every game, lineup, draft pick and transaction since ${first.year}.</p>
  ${nums}
  ${sec('League timeline', leagueTimeline())}
  ${sec(`Rules and settings ${select('Season', S.slice().reverse().map(z => ['#/league/' + z.year, String(z.year)]), '#/league/' + s.year)}`, `<h3>Format and schedule</h3>${rules}<h3>Draft, trades and waivers</h3>${moves}`, 'Straight from the league settings on ESPN for that season.')}
  ${sec(`How points are scored · ${s.year}`, `<div class="two score">${groups}</div>${unknown.length ? `<p class="note">Plus ${unknown.length} other scoring ${unknown.length > 1 ? 'items' : 'item'} on ESPN.</p>` : ''}`,
    'Any range not listed (for example 18–27 points allowed) is worth 0.' + (S.every(z => JSON.stringify(z.info.scoring) === JSON.stringify(first.info.scoring)) ? ' Scoring has been the same every season.' : ''))}
  ${!s.champ ? tradeBlock(s) : ''}
  ${sec('Fantasy loser punishments', table([{t: 'Season'}, {t: 'Punishment', l: 1}, {t: 'Fantasy loser', l: 1}], S.slice().reverse().filter(z => punishment(z.year)).map(z => { const A = XS(z.year).awards; return [`<a href="#/season/${z.year}/playoffs/toiletbowl">${z.year}</a>`, `<b>${esc(punishShort(z.year))}</b><div class="sub wrap">${esc(punishment(z.year))}</div>`, A.last != null ? tchip(z, A.last) : '<span class="sub">To be decided</span>']; }), {sort: false, stack: false}), 'What last place has to do. The loser is whoever finishes at the bottom of the Toilet Bowl.')}
  ${sec('Managers', roster)}
  <div class="row"><a class="btn" href="#/about">How our stats work →</a><a class="btn" href="#/history">League history →</a><a class="btn" href="#/records">Record book →</a></div>`;
};
