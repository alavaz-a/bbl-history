#!/usr/bin/env python3
"""Check where the page scrolls to after navigating (headless Chrome, phone-sized window).
A dropdown or a tab on the same page must keep your place, a link to another page must start
at the top, and the browser's back button must return to where you were.
Usage: python3 tests/scroll_test.py"""
import json, re, subprocess, sys, tempfile, html as H, os, shutil, platform
from pathlib import Path

here = Path(__file__).resolve().parent.parent
site = here / "_site" / "index.html"
CHROME = os.environ.get("CHROME") or next((c for c in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          shutil.which("google-chrome") or "", shutil.which("chromium") or "", shutil.which("chromium-browser") or ""] if c and os.path.exists(c)), "")

HARNESS = r"""
<script>
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const out = [];
  const check = (name, ok, got) => out.push({name, ok: !!ok, got});
  const nav = async h => { location.hash = h; await wait(80); };
  await wait(300);
  // 1. dropdown far down the page keeps the scroll position
  await nav('#/players'); window.scrollTo(0, 700); await wait(50);
  let sel = [...document.querySelectorAll('#main select')].find(s => [...s.options].some(o => o.value.includes('/avg/')));
  sel.value = [...sel.options].find(o => o.value.includes('/avg/')).value; sel.dispatchEvent(new Event('change', {bubbles: true})); await wait(80);
  check('dropdown keeps place', Math.abs(scrollY - 700) < 5 && location.hash.includes('/avg/'), scrollY);
  // 2. tab on the same page keeps the scroll position
  window.scrollTo(0, 650); await wait(50);
  [...document.querySelectorAll('#main .tabs a')].find(a => a.textContent === 'RB').click(); await wait(80);
  check('tab keeps place', Math.abs(scrollY - 650) < 5 && location.hash.includes('/RB/'), scrollY);
  // 3. season picker keeps the scroll position
  window.scrollTo(0, 300); await wait(50);
  sel = [...document.querySelectorAll('#main select')].find(s => [...s.options].some(o => o.textContent === 'All time'));
  sel.value = sel.options[1].value; sel.dispatchEvent(new Event('change', {bubbles: true})); await wait(80);
  check('season picker keeps place', Math.abs(scrollY - 300) < 5, scrollY);
  // 4. a link to another page starts at the top
  window.scrollTo(0, 500); await wait(50);
  const before = location.hash;
  document.querySelector('#main td a[href^="#/player/"]').click(); await wait(80);
  check('new page starts at top', scrollY === 0 && location.hash.startsWith('#/player/'), scrollY);
  // 5. back returns to where you were
  history.back(); await wait(200);
  check('back restores place', location.hash === before && Math.abs(scrollY - 500) < 5, scrollY + ' ' + location.hash);
  // 6. bottom nav goes to the top
  window.scrollTo(0, 400); await wait(50);
  document.querySelector('.bnav a[href="#/season"]').click(); await wait(80);
  check('bottom nav starts at top', scrollY === 0, scrollY);
  // 7. the chosen tab is scrolled into view in a wide tab row
  await nav('#/season/' + latest.year + '/records'); await wait(50);
  const on = document.querySelector('#main .tabs a.on'), r = on.getBoundingClientRect();
  check('chosen tab is visible', r.left >= 0 && r.right <= innerWidth + 1, Math.round(r.left) + '..' + Math.round(r.right));
  const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify({out, err: window.__err || []}); document.body.appendChild(pre);
})();
</script>
"""

def main():
    tmpdir = Path(tempfile.mkdtemp(prefix="bblscroll"))
    for f in site.parent.iterdir():
        if f.name != "index.html" and f.is_file():
            (tmpdir / f.name).write_bytes(f.read_bytes())
    (tmpdir / "index.html").write_text(site.read_text().replace("</body>", HARNESS + "</body>"))
    extra = ["--no-sandbox"] if platform.system() == "Linux" else []
    dom = subprocess.run([CHROME, *extra, "--headless=new", "--disable-gpu", "--window-size=390,800",
                          "--virtual-time-budget=20000", "--dump-dom", f"file://{tmpdir}/index.html"],
                         capture_output=True, text=True, timeout=120).stdout
    m = re.search(r'<pre id="RESULT">(.*?)</pre>', dom, re.S)
    if not m:
        print("NO RESULT"); print(dom[-1500:]); sys.exit(2)
    res = json.loads(H.unescape(m.group(1)))
    for c in res["out"]:
        print("ok  " if c["ok"] else "FAIL", c["name"], "" if c["ok"] else f"(got {c['got']})")
    sys.exit(0 if all(c["ok"] for c in res["out"]) and not res["err"] else 1)

if __name__ == "__main__":
    main()
