#!/usr/bin/env python3
"""Render every page of _site/index.html in headless Chrome and report problems.
Usage: python3 tests/route_test.py [--limit-players N] [--wide-font] [--quick]
--quick (deploys on push and game days): of the thousands of linked player-week pages, one in 12 is drawn
(they are one piece of code); every other page is still drawn. The daily run and local sweeps draw them all.
--wide-font lays the pages out in a wide fallback font, as when the web font fails to load."""
import json, re, subprocess, sys, tempfile, html as H
from pathlib import Path

here = Path(__file__).resolve().parent.parent
site = here / "_test" / "index.html"
import os, shutil, platform
CHROME = os.environ.get("CHROME") or next((c for c in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          shutil.which("google-chrome") or "", shutil.which("chromium") or "", shutil.which("chromium-browser") or ""] if c and os.path.exists(c)), "")

HARNESS = r"""
<script>
window.__jsErr = [];
addEventListener('error', e => __jsErr.push(String(e.message) + ' @' + e.lineno));
setTimeout(() => {
  const routes = ['#/', '#/league', '#/about', '#/playoffs', '#/managers', '#/records', '#/badges', '#/versus', '#/players', '#/draft', '#/moves', '#/recap', '#/games', '#/season'];
  ['alltime', 'playoff', 'advanced'].forEach(t => ['rating', 'score', 'share', 'finish', 'draftRank', 'mgrRank', 'coachRank', 'sos', 'luck'].forEach(m => routes.push(`#/history/${t}/${m}`)));
  const YS = ['all'].concat(S.map(s => String(s.year))), PS = ['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DST'];
  YS.forEach(y => { routes.push(`#/history/alltime/rating/${y}`, `#/versus/all/all/${y}`, `#/badges/all/good/${y}`, `#/badges/all/bad/${y}`, `#/games/${S[0].year}/latest/${y}`);
    PS.forEach(p => routes.push(`#/draft/all/${y}/${p}`));
    PLISTS.forEach(l => PS.forEach(p => routes.push(`#/players/${l[0]}/${p}/${y}`)));
    mids.forEach(m => routes.push(`#/versus/${m}/all/${y}`, `#/badges/${m}/good/${y}`, `#/draft/${m}/${y}/ALL`, `#/moves/${m}/${y}`)); routes.push(`#/moves/all/${y}`); });
  S.forEach(s => routes.push('#/league/' + s.year));
  routes.push('#/home/playoffs', '#/home/toiletbowl', '#/home/consolation');
  PLISTS.forEach(l => routes.push(`#/players/${l[0]}/ALL/all/all`, `#/players/${l[0]}/RB/${S[0].year}/all`));
  S.forEach(s => [1, s.regPeriods, s.regPeriods + 1].forEach(w => routes.push(`#/players/total/ALL/${s.year}/top/w${w}`, `#/players/total/WR/${s.year}/top/w${w}`))); routes.push('#/players/total/ALL/2026/top/w99', '#/players/total/ALL/all/top/w3');
  S.forEach(s => (s.upcoming || []).forEach(u => routes.push(`#/preview/${s.year}/${u.p}/${u.h}`))); routes.push('#/preview/2026/999/1', '#/preview/1999/1/1', `#/preview/${S[0].year}/1/${S[0].games[0].h}`);
  routes.push('#/history/alltime/%22%3E%3Cimg%20src%3Dx%20onerror%3Dwindow.__xss%3D1%3E', '#/player/100%', '#/versus/%3Cb%3E/all/all');
  routes.push('#/compare', '#/compare/zz/yy', '#/records/reigns/alltime', '#/records/reigns/season', '#/records/reigns/game');
  mids.forEach(a => mids.forEach(b => { if (a !== b) { routes.push(`#/compare/${a}/${b}`); S.forEach(s => routes.push(`#/compare/${a}/${b}/${s.year}`)); } }));
  routes.push('#/power', '#/activity', '#/activity/all/all/record', '#/activity/1999/3/zz');
  S.forEach(s => { routes.push('#/power/' + s.year, '#/activity/' + s.year); Object.keys(XS(s.year).power).forEach(w => routes.push(`#/power/${s.year}/${w}`));
    [...new Set(X.feed.filter(f => f.y === s.year).map(f => f.wk))].forEach(w => FEED_TYPES.forEach(t => routes.push(`#/activity/${s.year}/${w}/${t[0]}`))); }); S.forEach(s => routes.push(`#/season/${s.year}/playoffs/playoffs`, `#/season/${s.year}/playoffs/toiletbowl`));
  S.forEach(s => {
    ['overview', 'teams', 'games', 'playoffs', 'draft', 'moves', 'players', 'badges', 'records'].forEach(t => routes.push(`#/season/${s.year}/${t}`));
    ['stats', 'board', 'grades'].forEach(t => routes.push(`#/season/${s.year}/draft/${t}`));
    routes.push(`#/season/${s.year}/moves/log`);
    s.teams.forEach(t => { routes.push(`#/team/${s.year}/${t.id}`); routes.push(`#/season/${s.year}/overview/${t.id}`); routes.push(`#/season/${s.year}/moves/log/${t.id}`); });
    PS.forEach(p => { routes.push(`#/season/${s.year}/players/${p}`); routes.push(`#/season/${s.year}/draft/stats/${p}`); });
    [...new Set(s.games.map(g => g.p))].forEach(p => { routes.push(`#/games/${s.year}/${p}`); routes.push(`#/recap/${s.year}/${p}`); });
    s.games.forEach((g, i) => routes.push(`#/game/${s.year}/${i}`));
  });
  routes.push('#/report', '#/report/1999/zz'); S.forEach(s => { routes.push('#/report/' + s.year); s.teams.forEach(t => routes.push(`#/report/${s.year}/${t.id}`)); });
  routes.push('#/champions', '#/redraft', '#/redraft/1999/zz'); S.forEach(s => { routes.push('#/redraft/' + s.year, `#/redraft/${s.year}/${s.teams[0].id}`); [...new Set(G.filter(g => g.s === s).map(g => g.p))].slice(-3).forEach(p => routes.push(`#/recap/${s.year}/${p}/${s.teams[1].id}`)); });
  routes.push('#/wrapped', '#/wrapped/1999/zz', '#/wrapped/' + S[0].year + '/zz'); S.forEach(s => { routes.push('#/wrapped/' + s.year); mids.forEach(m => routes.push(`#/wrapped/${s.year}/${m}`)); });
  mids.forEach(m => { routes.push('#/manager/' + m, '#/versus/' + m, '#/badges/' + m, '#/draft/' + m, '#/moves/' + m);
    Object.keys(X.h2h[m] || {}).forEach(o => routes.push(`#/versus/${m}/${o}`)); });
  CATS.forEach(([c]) => routes.push('#/records/' + c));
  X.records.forEach(r => { routes.push('#/record/' + r.id); if (r.bottom) routes.push(`#/record/${r.id}/bottom`); S.forEach(s => routes.push(`#/record/${r.id}/top/${s.year}`)); });
  routes.push('#/badges//bad', '#/players/total/D/ST', '#/versus/zz/all/1999', '#/league/1999');
  Object.keys(X.playersAll).slice(0, __PLIMIT__).forEach(pi => { routes.push('#/player/' + pi); (X.playersAll[pi].seasons || []).forEach(y => routes.push(`#/player/${pi}/${y}`)); });
  // live page (saved data), rivalries; then the same live pages again with ESPN's live data from the fixture ('@live')
  const liveR = () => { const r = ['#/live', '#/live/tv', '#/live/game/9999', '#/']; (liveGames() || []).forEach(g => r.push('#/live/game/' + g.H.tid, '#/live/game/' + g.A.tid)); (latest.upcoming || []).forEach(u => r.push(`#/preview/${latest.year}/${u.p}/${u.h}`)); return r; };
  routes.push(...liveR(), '#/rivalry', '#/rivalry/zz/yy', '#/rivalry/' + mids[0] + '/' + mids[0]); mids.forEach(a => mids.forEach(b => { if (a !== b) routes.push(`#/rivalry/${a}/${b}`); }));
  routes.push('#/news', '#/news/league', '#/news/mine', '#/news/zz', '@news', '#/news', '#/news/league', '#/news/mine');
  routes.push('#/settings', '@live', '#/settings', '#/live', '#/live/tv', '#/live/game/9999', '#/');
  routes.push('#/nonexistent', '#/team/1999/1', '#/game/2025/9999', '#/player/999999', '#/record/nope', '#/manager/zz');
  if (__WIDE__) document.head.insertAdjacentHTML('beforeend', '<style>*{font-family:Verdana,"DejaVu Sans",sans-serif!important}</style>');   // --wide-font: as if the web font failed
  document.body.style.width = '375px';   // lay every page out at iPhone width
  const bad = [], sizes = {}, links = new Set(), issues0 = [];
  const t0 = performance.now();
  for (const r of routes) {
    if (r === '@news') {   // made-up stories about league players, to draw the News tab with items
      const ids = Object.keys(rosterOwners()).slice(0, 6);
      window.__NEWS_FIXTURE = {articles: [{headline: 'Test story one', description: 'About a league player.', published: new Date().toISOString(), links: {web: {href: 'https://www.espn.com/'}}, images: [], categories: ids.map(id => ({type: 'athlete', athleteId: +id}))},
        {headline: 'Test story two', description: '', published: new Date(Date.now() - 3 * 3600e3).toISOString(), links: {web: {href: 'javascript:alert(1)'}}, images: [{url: 'http://x/y.jpg'}], categories: []}]};
      NEWS.items = null; loadNews(true); continue; }
    if (r === '@live') { if (window.__LIVE_FIX) { liveApply(__LIVE_FIX.league, __LIVE_FIX.nfl); liveR().forEach(x => routes.push(x)); } continue; }
    window.__err = [];
    // Not history.replaceState: Chrome ignores those after ~200 in a row, which silently re-tests one page.
    render.route = r;
    const t = performance.now();
    render();
    if (document.getElementById('main').dataset.route !== r) issues0.push(r);
    const ms = performance.now() - t;
    const txt = document.getElementById('main').innerText;
    const html = document.getElementById('main').innerHTML;
    const issues = [];
    if (window.__err.length) issues.push('EXC ' + window.__err[0].split('\n').slice(0, 2).join(' | '));
    // (innerText reflects CSS upper-casing, so these ignore case)
    if (/\bNaN\b/i.test(txt)) issues.push('NaN');
    if (/\bundefined\b/i.test(txt)) issues.push('undefined');
    if (/\bnull\b/i.test(txt)) issues.push('null');
    if (/\[object Object\]/.test(txt)) issues.push('[object Object]');
    if (/Infinity/.test(txt)) issues.push('Infinity');
    if (/="[^"]*(NaN|undefined|Infinity)[^"]*"|>(NaN|undefined)</.test(html.replace(/href="[^"]*"/g, ''))) issues.push('NaN/undefined in markup (chart?)');
    if (document.querySelector('#main .chart[data-c]:empty')) issues.push('chart not drawn');
    if (document.querySelector('#main .bkg:not(.cons) [data-from]') && !document.querySelector('#main .bkg svg.bkl path')) issues.push('bracket lines not drawn');
    if (html.length < 200) issues.push('tiny page (' + html.length + ')');
    const tall = [...document.querySelectorAll('#main td .pill')].find(p => p.getBoundingClientRect().height > 30);
    if (tall) issues.push('pill in a table wraps onto several lines: ' + tall.textContent.trim().slice(0, 30));
    // phone width: nothing may stick out past the right edge unless it sits in a sideways scroller
    const lim = document.getElementById('main').getBoundingClientRect().right + 1;
    const walk = el => { for (const c of el.children) { const cs = getComputedStyle(c); if (cs.display === 'none') continue;
        if (c.getBoundingClientRect().right > lim) return c;
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) continue;   // scrolls sideways, or is cut off inside its own box
        const f = walk(c); if (f) return f; } return null; };
    const wide = walk(document.getElementById('main'));
    if (wide) issues.push('wider than a phone: <' + wide.tagName.toLowerCase() + ' class="' + (wide.getAttribute('class') || '') + '"> ' + (wide.textContent || '').trim().slice(0, 40));
    if (ms > 1500) issues.push('slow ' + Math.round(ms) + 'ms');
    if (/\(\)|\$\{|\bnull\b|,,| ,[^\d]|\.\.[^.]/.test(txt.replace(/\u2026/g, ''))) issues.push('odd text: ' + (txt.match(/.{0,25}(\(\)|\$\{|\bnull\b|,,| ,[^\d]|\.\.[^.]).{0,15}/) || [''])[0].replace(/\s+/g, ' '));
    document.querySelectorAll('#main a[href^="#/"]').forEach(a => links.add(a.getAttribute('href')));
    if (issues.length) bad.push(r + ' :: ' + issues.join('; '));
    sizes[r] = html.length;
  }
  // every link found on any page must lead somewhere real
  const seen = new Set(routes); let followed = 0;
  for (const r of links) {
    if (seen.has(r)) continue;
    if (__QUICK__) { const m = /^#\/player\/(\d+)\/\d+\/w(\d+)$/.exec(r); if (m && (+m[1] + +m[2]) % 12) continue; }
    followed++;
    window.__err = []; render.route = r; render();
    const txt = document.getElementById('main').innerText;
    if (window.__err.length) bad.push(r + ' :: linked page throws: ' + window.__err[0].split('\n')[0]);
    else if (/not found\.|Something went wrong|\bNaN\b|\bundefined\b/.test(txt)) bad.push(r + ' :: linked page is broken: ' + (txt.match(/.{0,30}(not found\.|Something went wrong|NaN|undefined).{0,10}/) || [''])[0].replace(/\s+/g, ' '));
  }
  if (window.__xss || document.querySelector('#main img[src=x]')) bad.push('markup from the address bar reached the page');
  if (window.__LIVE_FIX && !(LIVE.games || []).length && liveSeason() && latest.year === 2026) bad.push('TEST BROKEN: the live fixture did not load');
  if (issues0.length) bad.push('TEST BROKEN: ' + issues0.length + ' routes were not actually drawn, e.g. ' + issues0[0]);
  const out = {routes: routes.length + followed, bad, jsErr: __jsErr, totalMs: Math.round(performance.now() - t0),
    biggest: Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 5)};
  const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
}, 200);
</script>
"""

def main():
    limit = 100000
    if "--limit-players" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit-players") + 1])
    fix = here / "tests" / "live_fixture.json"   # ESPN's live data for one Sunday (2026 week 15), trimmed: no account ids
    page = site.read_text().replace("</body>", (f"<script>window.__LIVE_FIX = {fix.read_text()};</script>" if fix.exists() else "") + HARNESS.replace("__PLIMIT__", str(limit)).replace("__WIDE__", "true" if "--wide-font" in sys.argv else "false").replace("__QUICK__", "true" if "--quick" in sys.argv else "false") + "</body>")
    tmpdir = Path(tempfile.mkdtemp(prefix="bbltest"))
    for f in site.parent.iterdir():
        if f.name != "index.html" and f.is_file():
            (tmpdir / f.name).write_bytes(f.read_bytes())
    (tmpdir / "index.html").write_text(page)
    extra = ["--no-sandbox"] if platform.system() == "Linux" else []
    dom = subprocess.run([CHROME, *extra, "--headless=new", "--disable-gpu", "--blink-settings=imagesEnabled=false",
                          "--virtual-time-budget=600000", "--run-all-compositor-stages-before-draw",
                          "--dump-dom", f"file://{tmpdir}/index.html"], capture_output=True, text=True, timeout=900).stdout
    m = re.search(r'<pre id="RESULT">(.*?)</pre>', dom, re.S)
    if not m:
        print("NO RESULT (page crashed?)"); print(dom[-2000:]); sys.exit(2)
    res = json.loads(H.unescape(m.group(1)))
    print(f"routes: {res['routes']}  problems: {len(res['bad'])}  js errors: {len(res['jsErr'])}  total {res['totalMs']} ms")
    # a summary by page type first (long lists repeat one cause), then the first 60 in full
    kinds = {}
    for b in res["bad"]:
        route, _, what = b.partition(" :: ")
        key = (route.split("/")[1] if "/" in route else route) + ": " + re.sub(r"\(\d+\)|odd text: .*", "", what).strip("; ")
        kinds[key] = kinds.get(key, 0) + 1
    for k, n in sorted(kinds.items(), key=lambda kv: -kv[1]):
        print(f"  {n:5d} x {k}")
    for b in res["bad"][:60]:
        print("  ", b)
    for e in res["jsErr"][:10]:
        print("  JS", e)
    print("biggest pages:", res["biggest"])
    sys.exit(1 if res["bad"] or res["jsErr"] else 0)

if __name__ == "__main__":
    main()
