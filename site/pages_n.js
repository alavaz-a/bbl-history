// ================================================================ HALL OF CHAMPIONS
// One banner per season: the champion (record, seed, path to the title, best player), runner-up and
// third place, and the Fantasy Loser with that season's punishment. A season in progress shows who is
// still alive.
TITLES.champions = 'Hall of Champions';
PAGES.champions = () => {
  const done = S.filter(s => XS(s.year).awards && XS(s.year).awards.champ != null).reverse();
  const head = `<div class="ph"><h1>Hall of Champions</h1></div>`;
  // rings by manager
  const rings = mids.map(m => ({m, t: X.managers[m].titles || 0, l: X.managers[m].lastPlace || 0})).filter(r => r.t || r.l).sort((a, b) => b.t - a.t || a.l - b.l);
  const ringRow = rings.length ? `<div class="hring">${rings.filter(r => r.t).map(r => `<a class="hr" href="#/manager/${r.m}">${mlogo(r.m, 40)}<span><b>${esc(mname(r.m))}</b><span class="sub">${medal(1).repeat(r.t)} ${plural(r.t, 'title')}</span></span></a>`).join('')}</div>` : '';
  const cur = !latest.champ && hasGames(latest) ? liveBanner2(latest) : '';
  return head + `<p class="lede">Every champion in league history, how they got there, and who finished dead last.</p>${ringRow}${cur}${done.map(hallBanner).join('') || empty('The first champion is crowned at the end of the first season.')}`;
};
// Home in the offseason: the season just finished opens with its champion
function champHero(s) {
  const A = XS(s.year).awards; if (!s.champ || A.champ == null) return '';
  const t = team(s, A.champ), y = s.year, fin = G.find(g => g.s === s && g.tier === 'WINNERS_BRACKET' && g.p === s.finalPeriod);
  const also = [[medal(2), A.second], [medal(3), A.third], [skull(), A.last]].filter(z => z[1] != null).map(([m, tid]) => `<a class="hpl" href="#/team/${y}/${tid}">${m}${tlogo(s, tid, 22)}<span>${esc(mname(mgrOf(s, tid)))}</span></a>`).join('');
  return `<section class="hall hero"><a class="hb" href="#/champions"><div class="hy">${y}</div>${tlogo(s, A.champ, 84)}<div class="hn"><div class="k">${medal(1)} ${y} champion</div><b>${esc(t.name)}</b><span class="sub">${esc(mname(t.owner))}</span>${kv([['Record', rec(t.w, t.l, t.t)], ['Seed', t.seed || '–'], ['Points', f2(t.pf)]], 'hkv')}
      ${fin ? `<span class="hf">Won the final ${f2(Math.max(fin.hs, fin.as))}–${f2(Math.min(fin.hs, fin.as))}</span>` : ''}</div></a>
    ${also ? `<div class="hpls">${also}</div>` : ''}
    <div class="row"><a class="btn" href="#/champions">Hall of Champions →</a><a class="btn" href="#/awards/${y}">${y} awards →</a><a class="btn" href="#/wrapped/${y}">Season Wrapped →</a></div></section>`;
}
// the champion's road as a path: a step per round down a line that ends at the trophy (a bye is a step too).
// Used by the Hall of Champions and by the Playoffs page's road-to-the-championship cards.
function titleRoad(s) {
  const A = XS(s.year).awards, t = team(s, A.champ), y = s.year;
  const path = G.filter(g => g.s === s && g.tier === 'WINNERS_BRACKET' && (g.h === A.champ || g.a === A.champ)).sort((a, b) => a.p - b.p);
  // the road as a path: a step per round down a line that ends at the trophy (a bye is a step too)
  const step = g => { const me = g.h === A.champ, opp = me ? g.a : g.h, ms = me ? g.hs : g.as, os = me ? g.as : g.hs;
    return `<a class="rstep" href="${gameLink(g)}"><i class="rdot"></i><span class="rmain"><span class="k">${periodLabel(s, g.p, g.tier, g)}${weeksOf(s, g.p).length > 1 ? ' · 2 weeks' : ''}</span><span class="ropp">${tlogo(s, opp, 22)}<span>beat <b>${esc(mname(mgrOf(s, opp)))}</b>${team(s, opp).seed ? ` <span class="sub">seed ${team(s, opp).seed}</span>` : ''}</span></span></span><span class="rsc"><b>${f2(ms)}</b><span class="sub">${f2(os)} · by ${f2(ms - os)}</span></span></a>`; };
  const nRounds = Math.ceil(Math.log2(Math.max(2, s.playoffTeams))), bye = path.length && path.length < nRounds ? `<div class="rstep bye"><i class="rdot"></i><span class="rmain"><span class="k">${periodLabel(s, s.finalPeriod - nRounds + 1, 'WINNERS_BRACKET')}</span><span class="ropp"><span>First-round bye <span class="sub">seed ${t.seed || '–'}</span></span></span></span></div>` : '';
  return path.length ? `<div class="troad">${bye}${path.map(step).join('')}<div class="rstep rend"><i class="rdot">${ic('trophy')}</i><span class="rmain"><span class="ropp"><b>${y} champion</b></span></span></div></div>` : '<div class="list"><div class="li"><span class="sub">No playoff games on record.</span></div></div>';
}
function hallBanner(s) {
  const x = XS(s.year), A = x.awards, t = team(s, A.champ), y = s.year;
  const road = titleRoad(s);
  const path = G.filter(g => g.s === s && g.tier === 'WINNERS_BRACKET' && (g.h === A.champ || g.a === A.champ)).sort((a, b) => a.p - b.p);
  const fin = path[path.length - 1];
  const mine = Object.entries(x.players || {}).map(([pi, by]) => [+pi, by[A.champ]]).filter(([, v]) => v && v.st).sort((a, b) => b[1].pts - a[1].pts);
  const mvp = mine[0];
  const chip = (label, tid, extra = '') => tid == null ? '' : `<div class="hp">${label}${tchip(s, tid, extra)}</div>`;
  const loser = A.last != null ? `<div class="hl">${skull()}<div><div class="k">Fantasy Loser</div>${tchip(s, A.last)}${punishment(y) ? `<div class="sub">Punishment: ${esc(punishment(y))}</div>` : ''}</div></div>` : '';
  return `<section class="hall">
    <div class="hb"><div class="hy">${y}</div>${tlogo(s, A.champ, 84)}<div class="hn"><div class="k">${medal(1)} ${y} champion</div><a href="#/team/${y}/${A.champ}"><b>${esc(t.name)}</b></a><span class="sub">${esc(mname(t.owner))}</span>${kv([['Record', rec(t.w, t.l, t.t)], ['Seed', t.seed || '–'], ['Points', f2(t.pf)]], 'hkv')}</div></div>
    <div class="hgrid">
      <div><h3>Road to the title</h3>${road}</div>
      <div>${mvp ? `<h3>Team MVP</h3><a class="hmvp" href="#/player/${mvp[0]}">${headshot(mvp[0], 56)}<span><b>${esc(pn(mvp[0]))}</b><span class="sub">${esc(ppos(mvp[0]))} · ${f2(mvp[1].pts)} points in ${plural(mvp[1].st, 'start')}${mvp[1].st > s.regPeriods ? ', playoffs included' : ''}</span></span></a>` : ''}
        <h3>Podium</h3><div class="hpod">${chip(medal(2), A.second)}${chip(medal(3), A.third)}</div>${loser}</div>
    </div>
    <div class="row"><a class="btn" href="#/season/${y}/playoffs">${y} playoffs →</a><a class="btn" href="#/wrapped/${y}/${t.owner}">${esc(mname(t.owner))}'s ${y} Wrapped →</a></div>
  </section>`;
}
// the season in progress: who can still win it
function liveBanner2(s) {
  const O = XS(s.year).odds || {}, alive = s.teams.filter(t => O[t.id] && O[t.id].title > 0).sort((a, b) => O[b.id].title - O[a.id].title);
  if (!alive.length) return '';
  return `<section class="hall now"><div class="hb"><div class="hy">${s.year}</div><div class="hn"><div class="k">Still to be decided</div><b>${plural(alive.length, 'team')} can still win it</b><span class="sub">Title chances from our season simulation.</span></div></div>
    <div class="hpod">${alive.map(t => `<div class="hp"><b class="pos">${pct0(O[t.id].title)}</b>${tchip(s, t.id)}</div>`).join('')}</div></section>`;
}

// ================================================================ LINES: point spreads and over/unders
// The line for a game is set from ESPN's projections before kickoff (each side's starters, summed over
// the round's weeks), rounded to the half point like a sportsbook: spread = the gap, total = the sum.
// Played games say whether the favorite covered and whether the total went over.
const halfPt = v => Math.round(v * 2) / 2;
function betLine(hp, ap) {
  if (hp == null || ap == null || !(hp + ap)) return null;
  const sp = halfPt(Math.abs(hp - ap));
  return {fav: hp >= ap ? 'h' : 'a', spread: sp, total: halfPt(hp + ap)};
}
const lineText = (s, l, h, a) => !l ? '' : `${l.spread ? `${esc(mname(mgrOf(s, l.fav === 'h' ? h : a)))} −${l.spread.toFixed(1)}` : 'Pick\'em'} · O/U ${l.total.toFixed(1)}`;
// a played game's line, from the starters' projections in the saved lineups
const _gl = new Map();
function gameLine(g) {
  if (_gl.has(g)) return _gl.get(g);
  const s = g.s, proj = tid => { let t = 0, n = 0; weeksOf(s, g.p).forEach(w => ((s.lineups[w] || {})[tid] || []).forEach(r => { if (!isBench(r[1]) && r[3] != null) { t += r[3]; n++; } })); return n ? t : null; };
  const l = betLine(proj(g.h), proj(g.a));
  if (l) {
    const fs = l.fav === 'h' ? g.hs : g.as, ds = l.fav === 'h' ? g.as : g.hs, m = fs - ds;
    l.won = m > 0; l.cover = m > l.spread ? 'covered' : m < l.spread ? 'missed' : 'push'; l.ou = g.hs + g.as > l.total ? 'over' : g.hs + g.as < l.total ? 'under' : 'push';
  }
  _gl.set(g, l); return l;
}
function linesSummary(list) {
  const ls = list.map(g => [g, gameLine(g)]).filter(([, l]) => l && l.spread);
  if (!ls.length) return '';
  const n = ls.length, cov = ls.filter(([, l]) => l.cover === 'covered').length, won = ls.filter(([, l]) => l.won).length, over = ls.filter(([, l]) => l.ou === 'over').length;
  const upset = ls.filter(([, l]) => !l.won).sort((a, b) => b[1].spread - a[1].spread)[0];
  const blow = ls.filter(([, l]) => l.won).map(([g, l]) => [g, l, Math.abs(g.hs - g.as) - l.spread]).sort((a, b) => b[2] - a[2])[0];
  const who = (g, side) => esc(mname(side === 'h' ? g.hm : g.am));
  return stats([card('Favorites won', `${won}/${n}`, pc(100 * won / n)), card('Favorites covered', `${cov}/${n}`, pc(100 * cov / n)), card('Overs', `${over}/${n}`, pc(100 * over / n)),
    upset ? `<a class="stat" href="${gameLink(upset[0])}"><div class="k">Biggest upset</div><div class="v">+${upset[1].spread.toFixed(1)}</div><div class="d">${who(upset[0], upset[1].fav === 'h' ? 'a' : 'h')} won as the underdog · ${upset[0].y} ${gameWhen(upset[0].s, upset[0].p, upset[0].tier, upset[0])}</div></a>` : '',
    blow ? `<a class="stat" href="${gameLink(blow[0])}"><div class="k">Beat the line by most</div><div class="v">${f1(blow[2])}</div><div class="d">${who(blow[0], blow[1].fav)} · ${blow[0].y} ${gameWhen(blow[0].s, blow[0].p, blow[0].tier, blow[0])}</div></a>` : ''].filter(Boolean));
}

// ================================================================ NEWS (ESPN's NFL news, read in the browser)
// The tab shows ESPN's latest 50 NFL stories; stories that mention players on a league roster carry
// their names and managers, and can be filtered to league players or your own. Player pages show that
// player's own fantasy news. Loaded when opened, kept 10 minutes; only on the real site (https).
const NEWS = {at: 0, items: null, err: '', busy: false, player: {}};
// who has each player now: the newest season's rosters (ESPN id -> manager)
function rosterOwners() {
  const s = latest, out = {};
  Object.entries(s.rosters || {}).forEach(([tid, rows]) => rows.forEach(r => { const id = PL[r[0]] && PL[r[0]][3]; if (id) out[id] = {pi: r[0], m: mgrOf(s, +tid)}; }));
  return out;
}
const ago = t => { const d = new Date(t); if (!t || isNaN(d)) return ''; const m = Math.round((Date.now() - d) / 60e3); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}); };
async function loadNews(force) {
  if (NEWS.busy || (!force && NEWS.items && Date.now() - NEWS.at < 10 * 60e3)) return;
  if (location.protocol !== 'https:' && !window.__NEWS_FIXTURE) { NEWS.err = 'News loads on the live site.'; if (render.key === 'news') { render.keep = true; render(); } return; }
  NEWS.busy = true; NEWS.tried = Date.now();
  try {
    const d = window.__NEWS_FIXTURE || await getJSON('https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=50');
    NEWS.items = (d.articles || []).map(a => ({h: a.headline || '', d: a.description || '', at: a.published, url: (a.links && a.links.web && a.links.web.href) || '',
      img: (a.images || []).map(i => i.url).find(Boolean) || '', ath: (a.categories || []).filter(c => c.type === 'athlete').map(c => c.athleteId || (c.athlete || {}).id).filter(Boolean)}));
    NEWS.at = Date.now(); NEWS.err = '';
  } catch (e) { NEWS.err = 'ESPN news could not be reached.'; }
  finally { NEWS.busy = false; }
  if (render.key === 'news') { render.keep = true; render(); }
}
// league players named in a story: yours first, then the first few, then "+N more" (all of them on hover)
function tagList(ours, me, cap = 3) {
  const list = ours.slice().sort((a, b) => (b.m === me) - (a.m === me)), tag = o => `${esc(pn(o.pi))} (${esc(mname(o.m))})`;
  const shown = list.slice(0, Math.max(cap, list.filter(o => o.m === me).length)), rest = list.length - shown.length;
  return shown.map(o => `<span class="nown${o.m === me ? ' me' : ''}">${tag(o)}</span>`).join(' ') + (rest > 0 ? ` <span class="nmore" title="${list.slice(shown.length).map(tag).join(', ')}">+${rest} more</span>` : '');
}
const safeUrl = u => /^https:\/\//.test(u) ? u : '';
TITLES.news = 'News';
// ESPN's story photos are 1296px wide (~120 KB each); its resizer serves the small picture the list shows
const newsThumb = u => { const m = /^https:\/\/a\d?\.espncdn\.com(\/photo\/[\w\/.-]+\.(?:jpe?g|png))$/i.exec(u); return m ? `https://a.espncdn.com/combiner/i?img=${m[1]}&w=192&h=144&scale=crop` : u; };
PAGES.news = (f = 'all') => {
  f = ['all', 'league', 'mine'].includes(f) ? f : 'all';
  if ((!NEWS.err || Date.now() - (NEWS.tried || 0) > 60e3) && (!NEWS.items || Date.now() - NEWS.at > 10 * 60e3)) setTimeout(() => loadNews(), 0);   // first visit, or stories over 10 minutes old
  const own = rosterOwners(), me = render.me;
  const head = `<div class="ph"><h1>News</h1><div class="row"><button type="button" class="btn" onclick="loadNews(true)">${ic('sync')} Refresh</button></div></div>`;
  const tb = tabs([['all', 'All NFL', '#/news/all'], ['league', 'League players', '#/news/league'], ['mine', me ? `${mname(me)}'s players` : 'My players', '#/news/mine']], f);
  if (!NEWS.items) return head + tb + (NEWS.err ? empty(NEWS.err) : `<div class="nload">${[0, 1, 2, 3].map(() => '<div class="nart sk"><span></span><div><i></i><i></i><i></i></div></div>').join('')}</div>`);
  if (f === 'mine' && !me) return head + tb + empty('Pick your name in <a href="#/settings">Settings</a> to see news about your players.');
  const items = NEWS.items.map(a => ({...a, ours: a.ath.map(id => own[id] && {...own[id], id}).filter(Boolean)}))
    .filter(a => f === 'all' || (f === 'league' ? a.ours.length : a.ours.some(o => o.m === me)));
  const card = a => { const u = safeUrl(a.url), tag = u ? 'a' : 'div';
    return `<${tag} class="nart"${u ? ` href="${esc(u)}" target="_blank" rel="noopener"` : ''}>${safeUrl(a.img) && !(typeof saver === 'function' && saver()) ? `<img loading="lazy" alt="" src="${esc(newsThumb(a.img))}">` : '<span></span>'}<div><b>${esc(a.h)}</b>${a.d && a.d !== a.h ? `<p>${esc(a.d)}</p>` : ''}
      <div class="sub">${esc(ago(a.at))}${a.ours.length ? ' · ' + tagList(a.ours, me) : ''}</div></div></${tag}>`; };
  return head + tb + (items.length ? `<div class="news">${items.map(card).join('')}</div>` : empty(f === 'mine' ? 'No stories about your players right now.' : 'No stories about league players right now.'))
    + `<p class="note">From ESPN's NFL news. Stories open on ESPN. League players are the players on ${latest.year} rosters.</p>`;
};
// player pages: that player's fantasy news, filled in after the page is drawn
async function fillPlayerNews() {
  const box = document.querySelector('#main .pnews'); if (!box || box.dataset.done) return;
  const id = box.dataset.espn; box.dataset.done = 1;
  if (location.protocol !== 'https:') { box.innerHTML = '<p class="note">Player news loads on the live site.</p>'; return; }
  try {
    const d = NEWS.player[id] || (NEWS.player[id] = await getJSON(`https://site.api.espn.com/apis/fantasy/v2/games/ffl/news/players?limit=6&playerId=${encodeURIComponent(id)}`));
    const f = (d.feed || []).filter(a => a.headline);
    box.innerHTML = f.length ? `<div class="list">${f.map(a => { const u = safeUrl(a.links && a.links.web && a.links.web.href || ''), tag = u ? 'a' : 'div';
      return `<${tag} class="li blk"${u ? ` href="${esc(u)}" target="_blank" rel="noopener"` : ''}><b>${esc(a.headline)}</b><span class="sub">${esc(ago(a.published))}${a.description && a.description !== a.headline ? ' · ' + esc(a.description) : ''}</span></${tag}>`; }).join('')}</div>`
      : '<p class="note">No recent news.</p>';
  } catch (e) { box.innerHTML = '<p class="note">ESPN news could not be reached.</p>'; }
}
