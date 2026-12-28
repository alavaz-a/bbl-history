#!/usr/bin/env python3
"""Lays one page of every kind out at phone width (390px) and computer widths (1440px and 2560px, where the
sidebar shows) and fails on:
- the sidebar missing, short of links, or covered by page content (a class name shared with the
  sidebar once pinned trade cards over it, and hid them on phones);
- anything inside the page that is position:fixed, or that sits over the sidebar or past the right edge
  outside a sideways scroller;
- trade cards without both sides showing, at computer width and at phone width;
- page errors.
Usage: python3 tests/desktop_test.py (needs _test/ from build_site.py)."""
import json, re, subprocess, sys, tempfile, html as H
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from route_test import CHROME, site   # same Chrome and built site as the page test

HARNESS = r"""
<script>
(() => {   // own scope: the site's code has globals such as done and out
window.__jsErr2 = [];
addEventListener('error', e => __jsErr2.push(String(e.message)));
setTimeout(() => {
  const R = ['#/', '#/home/toiletbowl', '#/live', '#/live/tv', '#/news', '#/history', '#/history/advanced', '#/season', '#/games', '#/recap', '#/wrapped', '#/playoffs',
    '#/draft', '#/moves', '#/players', '#/versus', '#/rivalry', '#/compare', '#/records', '#/records/reigns', '#/champions', '#/report', '#/badges', '#/managers',
    '#/power', '#/activity', '#/league', '#/about', '#/settings', '#/redraft'];
  S.forEach(s => { ['overview', 'teams', 'games', 'playoffs', 'draft', 'moves', 'players', 'badges', 'records'].forEach(t => R.push(`#/season/${s.year}/${t}`));
    R.push(`#/season/${s.year}/draft/board`, `#/season/${s.year}/moves/log`);
    s.teams.slice(0, 2).forEach(t => R.push(`#/team/${s.year}/${t.id}`)); if (s.games.length) R.push(`#/game/${s.year}/0`, `#/recap/${s.year}/${s.games[s.games.length - 1].p}`); });
  mids.slice(0, 3).forEach(m => R.push('#/manager/' + m, `#/moves/${m}`, `#/versus/${m}`)); if (mids.length > 1) R.push(`#/rivalry/${mids[0]}/${mids[1]}`, `#/compare/${mids[0]}/${mids[1]}`);
  Object.keys(X.playersAll).slice(0, 3).forEach(pi => R.push('#/player/' + pi)); if (X.records[0]) R.push('#/record/' + X.records[0].id);
  (latest.upcoming || []).slice(0, 2).forEach(u => R.push(`#/preview/${latest.year}/${u.p}/${u.h}`));
  const out = [], main = document.getElementById('main'), side = document.getElementById('side');
  const scroller = el => { for (let n = el.parentElement; n && n !== main; n = n.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(n).overflowX)) return true; return false; };
  for (const r of R) {
    window.__err = []; render.route = r; render();
    const bad = [];
    if (window.__err.length) bad.push('error: ' + window.__err[0].split('\n')[0]);
    if (innerWidth >= 1100 && !document.body.classList.contains('tv')) {   // phones: no sidebar; the trade check below still runs
      const sr = side.getBoundingClientRect();
      if (getComputedStyle(side).display === 'none' || sr.width < 200) bad.push('sidebar not shown');
      if (side.querySelectorAll('a').length < 20) bad.push('sidebar has ' + side.querySelectorAll('a').length + ' links');
      for (const y of [sr.top + 60, sr.top + 300, Math.min(innerHeight - 20, sr.top + 600)]) {
        const hit = document.elementFromPoint(sr.left + 60, y);
        if (hit && main.contains(hit)) { bad.push('page content over the sidebar: ' + (hit.className || hit.tagName) + ' "' + (hit.textContent || '').trim().slice(0, 30) + '"'); break; }
      }
      const left = main.getBoundingClientRect().left + parseFloat(getComputedStyle(main).paddingLeft) - 40;
      for (const el of main.querySelectorAll('*')) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed') { bad.push('fixed element in the page: ' + el.tagName.toLowerCase() + '.' + el.className); break; }
        if (cs.display === 'none' || !el.getClientRects().length) continue;
        const b = el.getBoundingClientRect();
        if ((b.left < left || b.right > innerWidth + 1) && b.width > 0 && !scroller(el)) { bad.push('outside the page area: ' + el.tagName.toLowerCase() + '.' + el.className + ' "' + (el.textContent || '').trim().slice(0, 30) + '"'); break; }
      }
    }
    main.querySelectorAll('.trade').forEach(t => { const sides = [...t.children].filter(c => /(^| )side( |$)/.test(c.className)); if (sides.some(c => getComputedStyle(c).display === 'none' || !c.getClientRects().length)) bad.push('a trade card is missing a side'); });
    if (bad.length) out.push(r + ' :: ' + [...new Set(bad)].join('; '));
  }
  out.unshift('routes ' + R.length);
  const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify({out, err: __jsErr2}); document.body.appendChild(pre);
}, 400);
})();
</script>
"""

def run(width):
    page = site.read_text().replace("</body>", HARNESS + "</body>")
    tmp = Path(tempfile.mkdtemp(prefix="bbldesk"))
    for f in site.parent.iterdir():
        if f.name != "index.html" and f.is_file():
            (tmp / f.name).write_bytes(f.read_bytes())
    (tmp / "index.html").write_text(page)
    extra = ["--no-sandbox"] if sys.platform.startswith("linux") else []
    dom = subprocess.run([CHROME, *extra, "--headless=new", "--disable-gpu", "--blink-settings=imagesEnabled=false", f"--window-size={width},900",
                          "--virtual-time-budget=120000", "--dump-dom", f"file://{tmp}/index.html"], capture_output=True, text=True, timeout=600).stdout
    m = re.search(r'<pre id="RESULT">(.*?)</pre>', dom, re.S)
    if not m:
        return ["NO RESULT", "the page crashed or never finished"], []   # two lines: counts as a failure in main()
    res = json.loads(H.unescape(m.group(1)))
    return res["out"], res["err"]

def main():
    failed = False
    for width in (390, 1440, 2560):
        out, err = run(width)
        print(f"{width}px: {out[0]}, problems {len(out) - 1}, js errors {len(err)}")
        for line in out[1:41]:
            print("  ", line)
        for e in err[:5]:
            print("   js:", e)
        failed = failed or len(out) > 1 or bool(err)
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
