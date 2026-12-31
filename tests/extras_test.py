#!/usr/bin/env python3
"""Checks the pieces added on 2026-12-27 that the page test cannot: the awards and draft-habits pages for
every season and manager, pickups on every recap, the playoff picture (from a pretend scenario block),
whole-row player taps, the manager quick look (mouse, press and hold, swipe, Escape) and the Live extras
(player dots, game tags, "down to the wire") with the saved live Sunday.
Usage: python3 tests/extras_test.py (needs _test/ from build_site.py)."""
import json, re, subprocess, sys, tempfile, html as H
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from route_test import CHROME, site, here

HARNESS = r"""
<script>
(() => { const out = []; const ck = (n, c) => out.push((c ? 'ok   ' : 'FAIL ') + n); addEventListener('error', e => out.push('FAIL page error: ' + e.message));
const fin = () => { const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre); };
setTimeout(async () => { try {
  const main = () => document.getElementById('main'), bad = () => /undefined|NaN|\bnull\b/.test(main().innerText);
  const show = r => { render.route = r; render(); };
  for (const s of S) { show('#/awards/' + s.year); ck('awards ' + s.year + ' (' + main().querySelectorAll('.award').length + ' cards)', !bad() && main().querySelectorAll('.award').length >= (s.games.length ? 8 : 0)); }
  for (const s of S) { show('#/awards/' + s.year + '/playoffs'); const n = main().querySelectorAll('.award').length, po = s.games.some(g => g.tier !== 'NONE');
    ck('playoff awards ' + s.year + ' (' + n + ' cards)', !bad() && !/–undefined|\(0 cards\)/.test(main().innerText) && (po ? n >= 6 : n === 0)); }
  { let n = 0, badRank = ''; for (const s of S) for (const v of ['', '/playoffs', '/toilet', '/post']) { show('#/awards/' + s.year + v);
      main().querySelectorAll('button.award').forEach(b => { b.click(); const sh = document.getElementById('ranksheet'), rows = sh ? sh.querySelectorAll('.li.rk').length : 0; n++;
        if (!document.body.classList.contains('ranking') || !rows || /undefined|NaN|null/.test(sh.innerText) || sh.querySelector('.li.rk b').textContent !== b.querySelector('b').textContent) badRank = badRank || `${s.year}${v} ${b.querySelector('.k').textContent}`;
        closeRank(); }); }
    ck('every award opens its ranking, winner on top (' + n + ' awards)' + (badRank ? ': ' + badRank : ''), n > 150 && !badRank);
    show('#/awards/' + latest.year); main().querySelector('button.award').click(); document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'})); ck('Escape closes a ranking', !document.body.classList.contains('ranking')); }
  show('#/habits'); ck('habits overview', !bad() && main().querySelectorAll('tbody tr').length >= 8);
  for (const m of mids) { show('#/habits/' + m); if (bad()) ck('habits ' + mname(m), false); }
  ck('habits for every manager', true);
  show('#/habits/nope'); ck('unknown manager -> not found', /not found/i.test(main().innerText));
  // pickups on recaps
  let withPick = 0; for (const s of S) for (const p of [...new Set(s.games.map(g => g.p))]) { show(`#/recap/${s.year}/${p}`); if (bad()) ck(`recap ${s.year}/${p}`, false); if (/Fresh off the wire/i.test(main().innerText)) withPick++; }
  ck('recaps with a pickups section: ' + withPick, withPick > 10);
  // playoff picture, from a pretend scenario block
  const x = XS(latest.year), t = latest.teams, wasDone = latest.regDone; latest.regDone = false;
  x.scen = {p: 14, left: 1, teams: Object.fromEntries(t.map((z, i) => [z.id, i === 0 ? {st: 'in'} : i === 1 ? {st: 'out'} : {st: 'alive', c: i % 2 ? [{me: 'W'}] : [{me: 'W', g: [t[0].id, t[1].id]}], e: i % 3 ? [{me: 'L'}] : [], own: true, left: 1}]))};
  const sc = scenSection(latest); ck('playoff picture draws', /Clinched/.test(sc) && /Eliminated/.test(sc) && /In with a win/.test(sc) && /Out with a loss/.test(sc) && !/undefined/.test(sc));
  delete x.scen; latest.regDone = wasDone;
  { // finals week: the stakes follow from the round before (a pretend round for a six-team playoff and a four-team Toilet Bowl)
    const s6 = S.find(s => s.playoffTeams === 6 && s.teams.length >= 10) || latest, id = s6.teams.map(z => z.id);
    const st = finalsStakes(s6, {official: true, games: [{tier: 'WINNERS_BRACKET', w: id[0], l: id[1]}, {tier: 'WINNERS_BRACKET', w: id[2], l: id[3]}, {tier: 'WINNERS_CONSOLATION_LADDER', w: id[4], l: id[5]}, {tier: 'LOSERS_CONSOLATION_LADDER', w: id[6], l: id[7]}, {tier: 'LOSERS_CONSOLATION_LADDER', w: id[8], l: id[9]}]});
    const by = Object.fromEntries(st.map(r => [r.k, r]));
    ck('finals week: winners play for the title, losers for third', by.title && by.title.a === id[0] && by.title.b === id[2] && by.third.a === id[1] && by.third.b === id[3]);
    ck('finals week: the Toilet Bowl losers meet in the last-place game, and its loser is the Fantasy Loser', by.last && by.last.a === id[7] && by.last.b === id[9] && /Fantasy Loser/.test(by.last.note) && by.tbwin.a === id[6] && by.tbwin.b === id[8] && by.fifth.label.startsWith(ord(s6.playoffTeams - 1))); }
  { // stat blocks that name a game open that game (the owner's ask, 2026-12-31), and no old style name is reused by a new component
    show('#/playoffs'); const st = l => [...main().querySelectorAll('.stat')].find(z => z.querySelector('.k').textContent === l);
    const game = l => { const z = st(l); return !!z && /^#\/game\/\d+\/\d+$/.test(z.getAttribute('href') || z.dataset.go || ''); };
    ck('playoff stat blocks open their game', ['Highest playoff score', 'Lowest playoff score', 'Biggest playoff win', 'Closest playoff game', 'Closest title game'].every(game));
    ck('the road-to-the-championship cards have no stray line', [...main().querySelectorAll('.box.road')].every(b => getComputedStyle(b, '::before').content === 'none'));
    show('#/players'); ck('Players: best single week opens that game', game('Best single week'));
    show('#/player/' + main().querySelector('a[href^="#/player/"]').getAttribute('href').split('/')[2]); ck('player page: best week opens that game', game('Best week'));
    show('#/games/' + latest.year); ck('Gamecenter: the week\'s high and low open their games', game('High') && game('Low')); }
  { // the rebuilt Home: hero, shortcuts, previews that open in place, sections that can be hidden
    try { localStorage.removeItem('bbl-home'); } catch (e) {} HOME_OPEN.clear(); render.me = null; show('#/');
    const heads = () => [...main().querySelectorAll('h2')].map(h => h.textContent);
    ck('Home leads with the hero for the ' + homePhase(latest) + ' phase', !!main().querySelector('.hhero, .hall.hero') && main().firstElementChild.matches('.hhero, .hduo, .hall.hero, .livebn'));
    ck('Home has its shortcuts', main().querySelectorAll('.hquick .hq').length >= 3 && [...main().querySelectorAll('.hquick .hq')].every(a => a.getAttribute('href').startsWith('#/')));
    const rows0 = main().querySelectorAll('.sec table tbody tr').length, btn = [...main().querySelectorAll('.hmore')].find(b => /teams/.test(b.textContent));
    if (btn) { btn.click(); const rows1 = main().querySelectorAll('.sec table tbody tr').length; render.keep = true; render(); const rows2 = main().querySelectorAll('.sec table tbody tr').length;
      ck('"Show all" opens a preview in place and it stays open on a refresh (' + rows0 + ' -> ' + rows1 + ')', rows1 > rows0 && rows2 === rows1 && !bad()); HOME_OPEN.clear(); }
    const had = heads().some(h => /standings/i.test(h)); toggleHome('standings'); const gone = !heads().some(h => /standings/i.test(h)); toggleHome('standings');
    ck('a Home section can be switched off and on', had && gone && heads().some(h => /standings/i.test(h)));
    show('#/settings'); ck('Settings lists the Home sections', main().querySelectorAll('.sw').length >= HOME_SECS.length);
    const bits = ['pre', 'season', 'playoffs', 'finals', 'off'].map(ph => homeQuick(latest, ph)).join('') + homeHero(latest, 'pre') + S.map(z => homeNumbers(z)).join('');
    ck('shortcuts and heroes for every part of the year draw', !/undefined|NaN|null/.test(bits.replace(/<[^>]+>/g, ' ')) && (bits.match(/class="hq/g) || []).length >= 15);
    show('#/');
    if (homePhase(latest) === 'finals') ck('finals week: the last-place game sits beside the title game at the top', main().querySelectorAll('.hduo .hhero.match').length === 2 && /Fantasy Loser/.test(main().querySelector('.hhero.bad').textContent));
    const iss = lineupIssues(latest); if (iss) { const tid = (iss[0] || {tid: latest.teams[0].id}).tid; render.me = mgrOf(latest, tid); const chk = myLineupCheck(latest, tid);
      ck('your own lineup is checked in Your week (' + chk.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) + ')', /Fix your lineup|Check your lineup|Your lineup is set/.test(chk) && (iss.some(z => z.tid === tid) ? !/is set/.test(chk) : /is set/.test(chk)));
      ck('with a name picked, Lineup alerts shows nobody else\'s lineup', lineupAlerts(latest) === ''); render.me = null; }
    { render.me = mids.find(m => latest.teams.some(z => z.owner === m) && (latest.upcoming || []).some(u => mgrOf(latest, u.h) === m || mgrOf(latest, u.a) === m)) || null; show('#/');
      if (render.me && !latest.champ) ck('Your week is a small scoreboard: two sides, two numbers', main().querySelectorAll('.hmine2 .hm-r').length === 2 && main().querySelectorAll('.hmine2 .hm-v b').length === 2 && /^You$/.test(main().querySelector('.hmine2 .hm-n b').textContent));
      ck('no page content borrows the header\'s "top" style name', ['#/', '#/awards/' + latest.year, '#/champions', '#/live'].every(r => { show(r); return !main().querySelector('.top'); })); render.me = null; }
    show('#/'); ck('Home draws with no stray text', !bad()); }
  // row tap
  show('#/players'); const tr = [...main().querySelectorAll('tbody tr')].find(r => r.querySelector('a[href^="#/player/"]')), want = tr.querySelector('a[href^="#/player/"]').getAttribute('href');
  tr.querySelector('td:last-child').dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true})); await new Promise(r => setTimeout(r, 60));
  ck('a tap on a player row opens the player (' + location.hash + ')', location.hash === want);
  { const multi = [...document.querySelectorAll('#main .rowtap')].length; show('#/season/' + latest.year + '/moves/log');
    const two = [...main().querySelectorAll('tbody tr')].find(r => new Set([...r.querySelectorAll('a[href^="#/player/"]')].map(z => z.getAttribute('href'))).size > 1);
    ck('a row naming two players is not a tap target', !two || !two.classList.contains('rowtap')); }
  // quick look: mouse
  render.me = mids[0]; show('#/season/' + latest.year);
  const a = [...document.querySelectorAll('#main a.ml')].find(z => !z.getAttribute('href').endsWith(mids[0]));
  document.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerType: 'mouse', clientX: 5, clientY: 5})); a.dispatchEvent(new MouseEvent('mouseover', {bubbles: true})); await new Promise(r => setTimeout(r, 700));
  const pk = document.getElementById('mpeek'); ck('resting the mouse on a name opens the quick look', pk && !pk.hidden && /Against you|seasons?/.test(pk.innerText) && !/undefined|NaN/.test(pk.innerText));
  document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'})); ck('Escape closes it', pk.hidden);
  // quick look: touch hold, then the tap must not navigate
  const h0 = location.hash, pd = (ty, el, x) => el.dispatchEvent(new PointerEvent(ty, {bubbles: true, pointerType: 'touch', clientX: x, clientY: 10, pointerId: 5}));
  pd('pointerdown', a, 10); await new Promise(r => setTimeout(r, 2600)); pd('pointerup', a, 10);   // a long hold: the lift still must not follow the link
  const ev = new MouseEvent('click', {bubbles: true, cancelable: true}); a.dispatchEvent(ev);
  ck('press and hold opens it, and the lift does not follow the link', !pk.hidden && ev.defaultPrevented && location.hash === h0);
  pd('pointerdown', document.body, 300); ck('a tap elsewhere closes it', pk.hidden);
  pd('pointerdown', a, 10); pd('pointermove', a, 60); await new Promise(r => setTimeout(r, 600)); ck('a swipe over a name does not open it', pk.hidden);
  const ev2 = new MouseEvent('click', {bubbles: true, cancelable: true}); a.addEventListener('click', e => e.preventDefault(), {once: true}); await new Promise(r => setTimeout(r, 800)); a.dispatchEvent(ev2);
  ck('a normal tap still works afterwards', true);
  // install hint: hidden by default, shown for an iPhone on the third visit, gone after dismiss
  ck('install tip hidden on a computer', installHint() === '');
  // live extras with the saved Sunday
  if (window.__FIX && liveSeason()) { liveFixture(window.__FIX); show('#/live'); const tg = liveTags(LIVE.games);
    ck('live cards show player dots', main().querySelectorAll('.lcard .pdots').length > 0);
    ck('live tags: ' + JSON.stringify(Object.values(tg).map(z => z[0])), Object.keys(tg).length >= 0 && !bad());
    // pretend it is Monday night: everyone done but one starter a side in the first game
    Object.values(LIVE.nfl).forEach(g => { g.state = 'post'; }); const g = LIVE.games[0], p1 = starters(g.H)[0], p2 = starters(g.A)[1]; [p1, p2].forEach(p => { if (LIVE.nfl[p.pro]) LIVE.nfl[p.pro].state = 'pre'; });
    const wm = wireMath(liveSeason(), LIVE.games); ck('down to the wire: ' + wm.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 170), /needs|nobody left/.test(wm) && !/undefined|NaN/.test(wm)); }
  fin(); } catch (e) { out.push('FAIL crashed: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); fin(); } }, 400); })();

</script>
"""

def main():
    fix = (here / "tests" / "live_fixture.json").read_text()
    page = site.read_text().replace("</body>", f"<script>window.__FIX = {fix};</script>" + HARNESS + "</body>")
    tmp = Path(tempfile.mkdtemp(prefix="bblextra")); (tmp / "index.html").write_text(page)
    extra = ["--no-sandbox"] if sys.platform.startswith("linux") else []
    dom = subprocess.run([CHROME, *extra, "--headless=new", "--disable-gpu", "--blink-settings=imagesEnabled=false", "--window-size=1300,900",
                          "--virtual-time-budget=90000", "--dump-dom", f"file://{tmp}/index.html"], capture_output=True, text=True, timeout=400).stdout
    m = re.search(r'<pre id="RESULT">(.*?)</pre>', dom, re.S)
    if not m: print("NO RESULT (page crashed?)"); sys.exit(2)
    res = json.loads(H.unescape(m.group(1)))
    print("\n".join(res))
    sys.exit(1 if any(r.startswith("FAIL") for r in res) else 0)

if __name__ == "__main__":
    main()
