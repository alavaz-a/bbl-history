#!/usr/bin/env python3
"""Check navigation behaviour (headless Chrome): scrolling, pinned tabs, search, back button, my team.
A dropdown or a tab on the same page must keep your place, a link to another page must start
at the top, and the browser's back button must return to where you were.
Usage: python3 tests/scroll_test.py"""
import json, re, subprocess, sys, tempfile, html as H, os, shutil, platform
from pathlib import Path

here = Path(__file__).resolve().parent.parent
site = here / "_test" / "index.html"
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
  // let the fonts finish first: a font arriving mid-test shifts the page a few pixels and the browser adjusts the
  // scroll position to match, which once failed the first check by 5px on a busy machine
  try { await Promise.race([document.fonts.ready, wait(3000)]); } catch (e) {} await wait(200);
  try {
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
  sel.value = sel.options[sel.options.length - 1].value; sel.dispatchEvent(new Event('change', {bubbles: true})); await wait(80);   // the oldest season always has games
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
  // 8. pinned page tabs open the new tab from the top
  window.scrollTo(0, 900); await wait(50);
  [...document.querySelectorAll('#main .tabs.pin a')].find(a => a.textContent === 'Overview').click(); await wait(80);
  check('pinned tab opens at top', scrollY === 0 && location.hash.includes('/overview'), scrollY + ' ' + location.hash);
  // 9. search finds a player, opens the page and closes itself; the back button returns
  const from = location.hash;
  openSearch(); const q = document.getElementById('q'); q.value = pn(0).split(' ')[0]; q.dispatchEvent(new Event('input')); await wait(30);
  const hit = document.querySelector('#qres a');
  check('search finds results', !!hit && document.body.classList.contains('searching'), document.getElementById('qres').textContent.slice(0, 40));
  if (hit) { hit.click(); await wait(80); }
  check('search result opens and closes search', location.hash !== from && !document.body.classList.contains('searching'), location.hash);
  check('back button shown off the home page', getComputedStyle(document.getElementById('backbtn')).display !== 'none', '');
  document.getElementById('backbtn').click(); await wait(200);
  check('back button returns', location.hash === from, location.hash);
  // the logo is on every page and goes home
  await nav('#/players'); const lg = document.querySelector('.top a.home');
  check('logo shown off the home page', getComputedStyle(lg).display !== 'none', '');
  lg.click(); await wait(80);
  check('logo goes home', location.hash === '#/' && scrollY === 0, location.hash);
  await nav(from);
  // 10. picking "my team" shows the Your week card; home hides the back button
  await nav('#/'); setMe(mids.find(m => latest.teams.some(t => t.owner === m))); await wait(30);
  check('your-week card appears', [...document.querySelectorAll('#main h2')].some(h => h.textContent.trim().startsWith('Your week') && h.querySelector('a[href^="#/recap/"]')), '');   // the heading also carries the Weekly recap link
  check('back button hidden on home', getComputedStyle(document.getElementById('backbtn')).display === 'none', '');
  setMe('');
  // 12. a menu link to the page you are already on still closes the menu
  await nav('#/records'); document.body.classList.add('menu'); await wait(30);
  document.querySelector('#sheetgrid a[href="#/records"]').click(); await wait(120);
  check('menu closes on a link to the current page', !document.body.classList.contains('menu'), '');
  // 13. picking an opponent on Versus lands on the rivalry box, not the top of the page
  const vm = G[0].hm; await nav('#/versus/' + vm); await wait(50);
  document.querySelectorAll('#main td a[data-to="rivalry"]')[1].click(); await wait(200);
  const rb = document.getElementById('rivalry').getBoundingClientRect();
  check('opponent link lands on the rivalry', rb.top >= 0 && rb.top < innerHeight * 0.6, Math.round(rb.top));
  // 11. share card: an image is made and the share sheet opens
  // (a game whose logos are saved copies, so the test needs no network)
  const anyGame = G.slice().reverse().find(g => [g.h, g.a].every(t => /^logos\//.test(logoOf(g.s, team(g.s, t))))) || G[G.length - 1];
  await nav(gameLink(anyGame)); await Promise.race([shareGame(anyGame.y, anyGame.i).catch(e => { window.__shareErr = String(e); }), wait(8000)]); await wait(100);
  check('share card opens', document.body.classList.contains('sharing') && /^blob:/.test(document.getElementById('shareimg').src), (window.__shareErr || '') + ' ' + document.getElementById('shareimg').src.slice(0, 30));
  closeShare();
  await Promise.race([shareManager(anyGame.hm, 'all').catch(e => { window.__shareErr = String(e); }), wait(8000)]); await wait(100);
  check('manager share card opens', document.body.classList.contains('sharing'), window.__shareErr || '');
  closeShare();
  // 12. group-chat recap: every finished week writes a text with no blanks, and a spin changes it
  let chatBad = '';
  S.forEach(s => [...new Set(G.filter(g => g.s === s).map(g => g.p))].forEach(p => [0, 1, 5].forEach(k => { const t = chatText(s.year, p, k);
    if (!t || /undefined|NaN|null|\{\w+\}/.test(t) || !/bblflhistory\.com/.test(t)) chatBad = chatBad || `${s.year}/${p}/${k}: ${(t.match(/.{0,30}(undefined|NaN|null|\{\w+\}).{0,20}/) || [t.slice(0, 40)])[0]}`; })));
  check('chat recap text is clean for every week', !chatBad, chatBad);
  const cg = G[G.length - 1]; openChat(cg.y, cg.p); const c0 = document.getElementById('chattext').textContent; spinChat();
  check('chat recap opens and a spin changes it', document.body.classList.contains('chatting') && c0.length > 200 && document.getElementById('chattext').textContent !== c0, c0.slice(0, 40));
  closeChat();
  // 12b. roast card and power-rankings commentary
  await Promise.race([shareRoast(cg.y, cg.p).catch(e => { window.__shareErr = String(e); }), wait(8000)]); await wait(100);
  check('roast card opens', document.body.classList.contains('sharing'), window.__shareErr || '');
  closeShare();
  await Promise.race([shareGoat(cg.y, cg.p).catch(e => { window.__shareErr = String(e); }), wait(8000)]); await wait(100);
  check('goat card opens', document.body.classList.contains('sharing'), window.__shareErr || '');
  closeShare();
  let pwBad = ''; S.forEach(s => Object.keys(XS(s.year).power).forEach(w => powerLines(s, +w).forEach(z => { if (!z.line || /undefined|NaN|null|\{\w+\}/.test(z.line)) pwBad = pwBad || `${s.year}/${w}: ${z.line}`; })));
  check('power commentary is clean for every week', !pwBad, pwBad);
  await nav('#/power'); const ib = document.querySelector('#main .ibtn'); ib.click(); await wait(30);
  const px = ib.closest('tr').nextElementSibling, pOpen = px && px.classList.contains('pwx') && px.textContent.length > 15; ib.click(); await wait(30);
  check('the i opens and closes the commentary', pOpen && !document.querySelector('#main tr.pwx'), px ? px.textContent.slice(0, 40) : 'no row');
  // 13. Season Wrapped: the arrow moves to the next card
  await nav('#/wrapped/' + cg.y + '/' + cg.hm); const wr = document.getElementById('wrap');
  wr.scrollTo({left: wr.clientWidth, behavior: 'instant'}); await wait(300); wr.dispatchEvent(new Event('scroll')); await wait(50);   // headless Chrome draws no frames, so it sends no scroll event itself
  check('wrapped cards swipe', wr.children.length > 8 && wr.scrollLeft > 100 && document.querySelectorAll('#wdots i')[1].classList.contains('on'), wr.children.length + ' cards, at ' + Math.round(wr.scrollLeft));
  } catch (e) { check('test ran to the end', false, 'stopped after "' + (out.length ? out[out.length - 1].name : 'start') + '": ' + (e && e.message)); }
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
                          "--virtual-time-budget=25000", "--dump-dom", f"file://{tmpdir}/index.html"],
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
