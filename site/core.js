// ---------------------------------------------------------------- data + helpers
const D = JSON.parse(document.getElementById('data').textContent);
const S = D.seasons, X = D.stats, M = D.managers, PL = D.players;
const $ = sel => document.querySelector(sel);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = v => v == null || v === '' || isNaN(v) ? null : +v;
const f0 = v => num(v) == null ? '–' : Math.round(v).toLocaleString();
const f1 = v => num(v) == null ? '–' : (+v).toFixed(1);
const f2 = v => num(v) == null ? '–' : (+v).toFixed(2);
const sgn = (v, d = 1) => num(v) == null ? '–' : (v > 0 ? '+' : '') + (+v).toFixed(d);
const p3 = v => num(v) == null ? '–' : (+v).toFixed(3).replace(/^0/, '');      // .625
const pc = v => num(v) == null ? '–' : (+v).toFixed(1) + '%';
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const rec = (w, l, t) => `${w}–${l}${t ? '–' + t : ''}`;
const SY = y => S.find(s => s.year == y);
const XS = y => X.seasons[String(y)];
const team = (s, tid) => s.teams.find(t => t.id == tid) || {name: '?', owner: 'm0'};
const mname = m => M[m] || '?';
const mgrOf = (s, tid) => team(s, tid).owner;
const latest = S[S.length - 1];
const done = S.filter(s => s.champ);
const pn = i => PL[i] ? PL[i][0] : '?', ppos = i => PL[i] ? PL[i][1] : '', pnfl = i => PL[i] ? PL[i][2] : '';
const SLOTN = {0: 'QB', 2: 'RB', 4: 'WR', 6: 'TE', 23: 'FLEX', 16: 'D/ST', 17: 'K', 20: 'BN', 21: 'IR'};
const isBench = sl => sl === 20 || sl === 21;
const go = h => { location.hash = h; };
const mids = Object.keys(X.managers).sort((a, b) => mname(a).localeCompare(mname(b)));
const COLORS = ['#39ff5a', '#4fc3f7', '#ff8a65', '#ffd54f', '#ba68c8', '#4db6ac', '#f06292', '#aed581', '#90a4ae', '#ffb74d', '#7986cb', '#e57373'];
const mcolor = m => COLORS[mids.indexOf(m) % COLORS.length];
const periodLabel = (s, p, tier) => {
  if (!tier || tier === 'NONE') return 'Week ' + p;
  if (tier === 'WINNERS_BRACKET') { const back = s.finalPeriod - p; return ['Championship', 'Semifinal', 'Quarterfinal'][back] || 'Playoffs'; }
  if (tier === 'WINNERS_CONSOLATION_LADDER') return p === s.finalPeriod ? 'Third-place game' : 'Placement game';
  return 'Consolation';
};
const weeksOf = (s, p) => s.periodWeeks[p] || [p];

// ---------------------------------------------------------------- images
function headshot(pi, size = 36) {
  const p = PL[pi]; if (!p) return '';
  const id = p[3], ab = (p[2] || '').toLowerCase();
  const src = id > 0 ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=96&h=70&scale=crop&cb=1`
    : ab && ab !== 'fa' ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ab}.png&w=80&h=80` : '';
  const ini = p[0].split(' ').map(w => w[0]).join('').slice(0, 2);
  return `<span class="av ${id > 0 ? 'hs' : 'tl'}" style="--s:${size}px"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" src="${src}" onerror="this.remove()">` : ''}</span>`;
}
function tlogo(s, tid, size = 32) {
  const t = team(s, tid);
  const ini = (t.abbrev || t.name || '?').slice(0, 3);
  const src = t.logo && /^https:/.test(t.logo) ? t.logo : '';
  return `<span class="av tm" style="--s:${size}px;--c:${mcolor(t.owner)}"><b>${esc(ini)}</b>${src ? `<img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(src)}" onerror="this.remove()">` : ''}</span>`;
}
// latest team (logo + name) a manager used, for manager-level lists
function mteam(m) {
  for (let i = S.length - 1; i >= 0; i--) { const t = S[i].teams.find(t => t.owner === m); if (t) return [S[i], t.id]; }
  return [latest, null];
}
function mlogo(m, size = 28) { const [s, tid] = mteam(m); return tid == null ? '' : tlogo(s, tid, size); }

// ---------------------------------------------------------------- small components
const mlink = m => `<a class="ml" href="#/manager/${m}">${esc(mname(m))}</a>`;
const tlink = (s, tid) => `<a href="#/team/${s.year}/${tid}">${esc(team(s, tid).name)}</a>`;
const plink = pi => `<a href="#/player/${pi}">${esc(pn(pi))}</a>`;
function tchip(s, tid, extra = '') {
  return `<span class="chip">${tlogo(s, tid)}<span class="ct"><span class="cn">${tlink(s, tid)}</span><span class="sub">${mlink(mgrOf(s, tid))}${extra}</span></span></span>`;
}
function mchip(m, extra = '') {
  return `<span class="chip">${mlogo(m)}<span class="ct"><span class="cn">${mlink(m)}</span>${extra ? `<span class="sub">${extra}</span>` : ''}</span></span>`;
}
function pchip(pi, extra = '') {
  return `<span class="chip">${headshot(pi)}<span class="ct"><span class="cn">${plink(pi)}</span><span class="sub">${esc(ppos(pi))}${pnfl(pi) && pnfl(pi) !== 'FA' ? ' · ' + esc(pnfl(pi)) : ''}${extra}</span></span></span>`;
}
const card = (k, v, d = '') => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
const stats = items => `<div class="stats">${items.join('')}</div>`;
const sec = (title, body, note = '') => `<section class="sec"><h2>${title}</h2>${body}${note ? `<p class="note">${note}</p>` : ''}</section>`;
const box = body => `<div class="box">${body}</div>`;
const pill = (t, cls = '') => `<span class="pill ${cls}">${t}</span>`;
const empty = t => `<p class="empty">${t}</p>`;
// table: cols = [{t: header, l: left-align, s: sort key type}], rows = [[cells]]; first column sticks
function table(cols, rows, opts = {}) {
  if (!rows.length) return empty(opts.empty || 'Nothing here yet.');
  const th = cols.map((c, i) => `<th class="${c.l ? 'l' : ''}" data-i="${i}">${c.t}</th>`).join('');
  const tr = rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${r.map((c, i) => {
    const v = c && typeof c === 'object' && 'h' in c ? c : {h: c};
    return `<td class="${cols[i] && cols[i].l ? 'l' : ''}"${v.v != null ? ` data-v="${v.v}"` : ''}>${v.h == null ? '–' : v.h}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="tw"><table class="${opts.sort === false ? '' : 'sortable'}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}
const tabs = (items, cur) => `<nav class="tabs">${items.map(([id, label, href]) => `<a href="${href}" class="${id === cur ? 'on' : ''}">${label}</a>`).join('')}</nav>`;
const select = (label, opts, cur) => `<label class="sel"><span>${label}</span><select onchange="go(this.value)">${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const yearOpts = (base, cur, withAll) => (withAll ? [[base + 'all', 'All seasons']] : []).concat(S.slice().reverse().map(s => [base + s.year, String(s.year)]));

// sortable tables (tap a header)
document.addEventListener('click', e => {
  const th = e.target.closest('table.sortable th'); if (!th) return;
  const tb = th.closest('table'), i = +th.dataset.i, body = tb.tBodies[0];
  const dir = th.dataset.dir === 'desc' ? 'asc' : 'desc';
  tb.querySelectorAll('th').forEach(x => delete x.dataset.dir); th.dataset.dir = dir;
  const val = td => { if (!td) return ''; const v = td.dataset.v ?? td.textContent.trim().replace(/[,%+]/g, ''); return isNaN(parseFloat(v)) ? v.toLowerCase() : parseFloat(v); };
  [...body.rows].sort((a, b) => { const x = val(a.cells[i]), y = val(b.cells[i]); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return dir === 'desc' ? -c : c; })
    .forEach(r => body.appendChild(r));
});

// ---------------------------------------------------------------- charts (inline SVG)
function lineChart(series, xs, o = {}) {
  const W = 640, H = o.h || 220, pl = 34, pr = 10, pt = 10, pb = 26;
  const all = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v != null);
  if (!all.length) return empty('No data yet.');
  let lo = o.min ?? Math.min(...all), hi = o.max ?? Math.max(...all);
  if (lo === hi) { lo -= 1; hi += 1; }
  const X_ = i => pl + (xs.length < 2 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (xs.length - 1));
  const Y_ = v => o.invert ? pt + (v - lo) * (H - pt - pb) / (hi - lo) : H - pb - (v - lo) * (H - pt - pb) / (hi - lo);
  const ticks = 4, grid = Array.from({length: ticks + 1}, (_, i) => lo + i * (hi - lo) / ticks);
  const g = grid.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y_(v)}" y2="${Y_(v)}" class="gl"/><text x="${pl - 4}" y="${Y_(v) + 3}" class="ax" text-anchor="end">${o.yfmt ? o.yfmt(v) : Math.round(v)}</text>`).join('');
  const step = Math.ceil(xs.length / 10);
  const xl = xs.map((x, i) => i % step === 0 || i === xs.length - 1 ? `<text x="${X_(i)}" y="${H - 8}" class="ax" text-anchor="middle">${esc(x)}</text>` : '').join('');
  const lines = series.map(s => {
    const pts = s.pts.filter(p => p[1] != null);
    const d = pts.map((p, j) => `${j ? 'L' : 'M'}${X_(p[0]).toFixed(1)},${Y_(p[1]).toFixed(1)}`).join('');
    return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2}" opacity="${s.op || 1}"/>` +
      pts.map(p => `<circle cx="${X_(p[0])}" cy="${Y_(p[1])}" r="${pts.length > 30 ? 1.5 : 3}" fill="${s.color}"><title>${esc(s.label)}: ${o.yfmt ? o.yfmt(p[1]) : p[1]}</title></circle>`).join('');
  }).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div>` : '';
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">${g}${xl}${lines}</svg>${legend}</div>`;
}
function barChart(labels, series, o = {}) {
  const W = 640, H = o.h || 200, pl = 34, pr = 6, pt = 8, pb = 26;
  const all = series.flatMap(s => s.vals).filter(v => v != null);
  if (!all.length) return empty('No data yet.');
  const hi = Math.max(0, ...all), lo = Math.min(0, ...all), span = hi - lo || 1;
  const Y_ = v => H - pb - (v - lo) * (H - pt - pb) / span;
  const gw = (W - pl - pr) / labels.length, bw = Math.max(2, gw * 0.8 / series.length);
  const grid = [lo, lo + span / 2, hi].map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y_(v)}" y2="${Y_(v)}" class="gl"/><text x="${pl - 4}" y="${Y_(v) + 3}" class="ax" text-anchor="end">${Math.round(v)}</text>`).join('');
  const step = Math.ceil(labels.length / 12);
  const bars = labels.map((lb, i) => series.map((s, j) => {
    const v = s.vals[i]; if (v == null) return '';
    const x = pl + i * gw + gw * 0.1 + j * bw, y = Math.min(Y_(v), Y_(0)), h = Math.abs(Y_(v) - Y_(0));
    const col = typeof s.color === 'function' ? s.color(v, i) : s.color;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${Math.max(h, 1).toFixed(1)}" fill="${col}"><title>${esc(lb)} · ${esc(s.label)}: ${f2(v)}</title></rect>`;
  }).join('') + (i % step === 0 ? `<text x="${pl + i * gw + gw / 2}" y="${H - 8}" class="ax" text-anchor="middle">${esc(lb)}</text>` : '')).join('');
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i style="background:${typeof s.color === 'string' ? s.color : '#888'}"></i>${esc(s.label)}</span>`).join('')}</div>` : '';
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${grid}${bars}</svg>${legend}</div>`;
}
function scatter(points, o = {}) {   // points: [{x, y, label, color}]
  const W = 640, H = o.h || 220, pl = 40, pr = 10, pt = 10, pb = 28;
  if (!points.length) return empty('No data yet.');
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X_ = v => pl + (v - x0) * (W - pl - pr) / ((x1 - x0) || 1), Y_ = v => o.invertY ? pt + (v - y0) * (H - pt - pb) / ((y1 - y0) || 1) : H - pb - (v - y0) * (H - pt - pb) / ((y1 - y0) || 1);
  const dots = points.map(p => `<circle cx="${X_(p.x)}" cy="${Y_(p.y)}" r="5" fill="${p.color || '#39ff5a'}" opacity=".85"><title>${esc(p.label)}</title></circle>`).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" class="gl"/><text x="${W / 2}" y="${H - 6}" class="ax" text-anchor="middle">${esc(o.xl || '')}</text><text x="12" y="${H / 2}" class="ax" transform="rotate(-90 12 ${H / 2})" text-anchor="middle">${esc(o.yl || '')}</text>${dots}</svg></div>`;
}
function hbars(rows, o = {}) {   // rows: [{label(html), v}]
  if (!rows.length) return empty('No data yet.');
  const mx = Math.max(...rows.map(r => Math.abs(r.v))) || 1;
  return `<div class="hbars">${rows.map(r => `<div class="hb"><div class="hl">${r.label}</div><div class="hbar"><i class="${r.v < 0 ? 'neg' : ''}" style="width:${(100 * Math.abs(r.v) / mx).toFixed(1)}%"></i></div><div class="hv">${o.fmt ? o.fmt(r.v) : f1(r.v)}</div></div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- shared data helpers
// every game with manager ids, from the base data
const G = [];
S.forEach(s => s.games.forEach((g, i) => G.push({s, y: s.year, i, p: g.p, tier: g.tier, reg: g.tier === 'NONE', h: g.h, a: g.a, hs: g.hs, as: g.as_, win: g.win,
  hm: mgrOf(s, g.h), am: mgrOf(s, g.a), comb: g.hs + g.as_, margin: Math.abs(g.hs - g.as_)})));
const gameLink = g => `#/game/${g.y}/${g.i}`;
function gameCard(g, tag) {
  const s = g.s, hw = g.win === 'HOME', aw = g.win === 'AWAY';
  const side = (tid, sc, w) => `<div class="gs ${w ? 'w' : ''}">${tlogo(s, tid, 26)}<span class="gn"><span>${esc(team(s, tid).name)}</span><span class="sub">${esc(mname(mgrOf(s, tid)))}</span></span><b>${f2(sc)}</b></div>`;
  return `<a class="game" href="${gameLink(g)}">${tag ? `<span class="tag">${tag}</span>` : ''}${side(g.h, g.hs, hw)}${side(g.a, g.as, aw)}</a>`;
}
// record entry -> description of who/when
function entryWho(e) {
  const s = e.y ? SY(e.y) : null;
  let who = e.tid != null && s ? tchip(s, e.tid) : mchip(e.m);
  if (e.pi != null) who = pchip(e.pi, ` · ${esc(mname(e.m))}`);
  return who;
}
function entryWhen(e) {
  const parts = [];
  if (e.y) parts.push(e.y);
  if (e.wk) parts.push('wk ' + e.wk);
  let t = parts.join(' · ');
  if (e.opp) t += ` vs ${esc(mname(e.opp))}`;
  if (e.score) t += ` (${f2(e.score[0])}–${f2(e.score[1])})`;
  if (e.pick) t += ` · pick ${e.pick[0]}.${e.pick[1]}`;
  return t;
}
const fmtRec = (r, v) => r.fmt === 'pct' ? p3(v) : r.fmt === 'neg' ? f2(-v) : (Math.abs(v) >= 100 && Number.isInteger(v) ? f0(v) : (Number.isInteger(v) ? v : f2(v)));
const RECS = Object.fromEntries(X.records.map(r => [r.id, r]));
const BADGES = Object.fromEntries(X.badges.map(b => [b.id, b]));
const CATS = [['career', 'All-time'], ['season', 'Season'], ['matchup', 'Matchup'], ['player', 'Players'], ['stats', 'NFL stats'], ['draft', 'Draft & moves'], ['streaks', 'Streaks & droughts'], ['milestones', 'Milestones']];

// ---------------------------------------------------------------- router
const PAGES = {};
const TITLES = {};
function render() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean).map(decodeURIComponent);
  const key = parts[0] || 'home';
  const fn = PAGES[key] || PAGES.home;
  let html;
  try { html = fn(...parts.slice(1)); }
  catch (err) { console.error(err); html = `<div class="sec"><h2>Something went wrong</h2><p class="note">${esc(err.message)}</p><p><a href="#/">Back to home</a></p></div>`; window.__err = (window.__err || []).concat(String(err && err.stack || err)); }
  $('#main').innerHTML = html;
  document.querySelectorAll('.bnav a').forEach(a => a.classList.toggle('on', (a.dataset.k || '').split(' ').includes(key)));
  $('#ptitle').textContent = TITLES[key] || '';
  document.title = (TITLES[key] ? TITLES[key] + ' · ' : '') + (D.siteName || 'League history');
  closeMenu();
  if (!render.keepScroll) window.scrollTo(0, 0);
  render.keepScroll = false;
}
function closeMenu() { document.body.classList.remove('menu'); }
addEventListener('hashchange', render);
