#!/usr/bin/env python3
"""Render every page of _site/index.html in headless Chrome and report problems.
Usage: python3 tests/route_test.py [--limit-players N]"""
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
  S.forEach(s => (s.upcoming || []).forEach((u, k) => routes.push(`#/preview/${s.year}/${k}`))); routes.push('#/preview/2026/999', '#/preview/1999/0');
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
  mids.forEach(m => { routes.push('#/manager/' + m, '#/versus/' + m, '#/badges/' + m, '#/draft/' + m, '#/moves/' + m);
    Object.keys(X.h2h[m] || {}).forEach(o => routes.push(`#/versus/${m}/${o}`)); });
  CATS.forEach(([c]) => routes.push('#/records/' + c));
  X.records.forEach(r => { routes.push('#/record/' + r.id); if (r.bottom) routes.push(`#/record/${r.id}/bottom`); S.forEach(s => routes.push(`#/record/${r.id}/top/${s.year}`)); });
  routes.push('#/badges//bad', '#/players/total/D/ST', '#/versus/zz/all/1999', '#/league/1999');
  Object.keys(X.playersAll).slice(0, __PLIMIT__).forEach(pi => { routes.push('#/player/' + pi); (X.playersAll[pi].seasons || []).forEach(y => routes.push(`#/player/${pi}/${y}`)); });
  routes.push('#/nonexistent', '#/team/1999/1', '#/game/2025/9999', '#/player/999999', '#/record/nope', '#/manager/zz');
  document.body.style.width = '375px';   // lay every page out at iPhone width
  const bad = [], sizes = {};
  const t0 = performance.now();
  for (const r of routes) {
    window.__err = [];
    history.replaceState(null, '', r);
    const t = performance.now();
    render();
    const ms = performance.now() - t;
    const txt = document.getElementById('main').innerText;
    const html = document.getElementById('main').innerHTML;
    const issues = [];
    if (window.__err.length) issues.push('EXC ' + window.__err[0].split('\n').slice(0, 2).join(' | '));
    if (/\bNaN\b/.test(txt)) issues.push('NaN');
    if (/\bundefined\b/.test(txt)) issues.push('undefined');
    if (/\[object Object\]/.test(txt)) issues.push('[object Object]');
    if (/Infinity/.test(txt)) issues.push('Infinity');
    if (/="[^"]*(NaN|undefined|Infinity)[^"]*"|>(NaN|undefined)</.test(html.replace(/href="[^"]*"/g, ''))) issues.push('NaN/undefined in markup (chart?)');
    if (document.querySelector('#main .chart[data-c]:empty')) issues.push('chart not drawn');
    if (document.querySelector('#main .bkg:not(.cons) [data-from]') && !document.querySelector('#main .bkg svg.bkl path')) issues.push('bracket lines not drawn');
    if (html.length < 200) issues.push('tiny page (' + html.length + ')');
    // phone width: nothing may stick out past the right edge unless it sits in a sideways scroller
    const lim = document.getElementById('main').getBoundingClientRect().right + 1;
    const walk = el => { for (const c of el.children) { const cs = getComputedStyle(c); if (cs.display === 'none') continue;
        if (c.getBoundingClientRect().right > lim) return c;
        if (/(auto|scroll)/.test(cs.overflowX)) continue;
        const f = walk(c); if (f) return f; } return null; };
    const wide = walk(document.getElementById('main'));
    if (wide) issues.push('wider than a phone: <' + wide.tagName.toLowerCase() + ' class="' + (wide.getAttribute('class') || '') + '"> ' + (wide.textContent || '').trim().slice(0, 40));
    if (ms > 1500) issues.push('slow ' + Math.round(ms) + 'ms');
    if (issues.length) bad.push(r + ' :: ' + issues.join('; '));
    sizes[r] = html.length;
  }
  const out = {routes: routes.length, bad, jsErr: __jsErr, totalMs: Math.round(performance.now() - t0),
    biggest: Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 5)};
  const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
}, 200);
</script>
"""

def main():
    limit = 100000
    if "--limit-players" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit-players") + 1])
    page = site.read_text().replace("</body>", HARNESS.replace("__PLIMIT__", str(limit)) + "</body>")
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
    for b in res["bad"][:80]:
        print("  ", b)
    for e in res["jsErr"][:10]:
        print("  JS", e)
    print("biggest pages:", res["biggest"])
    sys.exit(1 if res["bad"] or res["jsErr"] else 0)

if __name__ == "__main__":
    main()
