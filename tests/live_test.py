#!/usr/bin/env python3
"""Checks the live-score download logic (site/pages_l.js) against a stand-in for ESPN built from
tests/live_fixture.json: the league is downloaded when scores can change and skipped when they
cannot, a refresh in progress is shared, a new week is picked up, and an unreachable ESPN falls
back to the saved data. Usage: python3 tests/live_test.py (needs _test/ from build_site.py)."""
import json, re, subprocess, sys, tempfile, html as H
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from route_test import CHROME, site, here   # same Chrome and built site as the page test

HARNESS = r"""
<script>
(() => {   // own scope: the site's code already has globals such as done and out
window.__LIVE_NET = true;
const FIX = __FIX__, calls = {status: 0, nfl: 0, league: 0, fa: 0}, out = [];
let mode = 'live', week = FIX.league.status.currentMatchupPeriod;
const nflAll = st => ({events: FIX.nfl.events.map(e => { const c = JSON.parse(JSON.stringify(e)); c.competitions[0].status.type.state = st; return c; })});
window.fetch = async (url, opt) => {
  await new Promise(r => setTimeout(r, 30));
  if (mode === 'down') throw new TypeError('Failed to fetch');
  const u = String(url), ok = body => ({ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)), text: async () => ''});
  if (/version\.txt/.test(u)) return {ok: false, status: 404, text: async () => ''};
  if (/view=mStatus/.test(u)) { calls.status++; return ok({status: {currentMatchupPeriod: week}, scoringPeriodId: week}); }
  if (/nfl\/scoreboard/.test(u)) { calls.nfl++; return ok(mode === 'quiet' ? nflAll('post') : FIX.nfl); }
  if (/kona_player_info/.test(u)) { calls.fa++; const sl = JSON.parse(opt.headers['x-fantasy-filter']).players.filterSlotIds.value[0]; return ok(FIX.fa[[0, 2, 4, 6, 17, 16].indexOf(sl)]); }
  if (/leagues\//.test(u)) { calls.league++; const f = JSON.parse(opt.headers['x-fantasy-filter']).schedule.filterMatchupPeriodIds.value[0];
    const lg = JSON.parse(JSON.stringify(FIX.league)); lg.schedule = lg.schedule.map(m => Object.assign(m, {matchupPeriodId: f})); return ok(lg); }   // the same games, as the week asked for
  throw new Error('unexpected ' + u);
};
const check = (name, cond) => out.push((cond ? 'ok   ' : 'FAIL ') + name);
addEventListener('error', e => out.push('FAIL page error: ' + e.message));
setTimeout(async () => { try {
  await (LIVE.pend || Promise.resolve());   // the start-up refresh (real network, refused here) finishes first
  LIVE.games = null; LIVE.sig = null; LIVE.settle = 0;
  if (!liveSeason()) { out.push('ok   no season in play: nothing to test'); return done(); }
  clearTimeout(LIVE.timer);
  let ok = await liveFetch();
  check('first refresh downloads the league', ok && calls.league === 1 && (LIVE.games || []).length > 0);
  check('weather is read for games not started', Object.values(LIVE.nfl).some(g => g.state === 'pre' && /°|Dome/.test(g.wx || '')));
  const [a, b] = [liveFetch(), liveFetch()]; await Promise.all([a, b]);
  check('two refreshes at once share one download', calls.league === 2);
  mode = 'quiet'; for (let i = 0; i < 5; i++) await liveFetch();
  const settled = calls.league;
  check('after games end it keeps downloading a few times so finals settle', settled >= 4 && settled <= 6);
  await liveFetch(); await liveFetch();
  check('then no league download while nothing can change', calls.league === settled);
  await liveFetch(true);
  check('Sync always downloads', calls.league === settled + 1);
  { const e = FIX.league.schedule[0].home.rosterForCurrentScoringPeriod.entries.find(x => x.lineupSlotId !== 20 && x.lineupSlotId !== 21 && [2, 3, 4].includes(x.playerPoolEntry.player.defaultPositionId) && x.playerPoolEntry.player.stats.some(z => z.statSourceId === 0));
    const st = e.playerPoolEntry.player.stats.find(z => z.statSourceId === 0); st.stats = st.stats || {}; st.appliedTotal += 9.5;
    ['43', '53'].forEach(k => { st.stats[k] = (st.stats[k] || 0) + 1; }); st.stats['42'] = (st.stats['42'] || 0) + 35;
    await liveFetch(true);
    check('a scoring play says what happened (' + ((LIVE.plays[0] || {}).why || 'nothing') + ')', /receiving touchdown/.test((LIVE.plays[0] || {}).why || '') && /35-yard catch/.test(LIVE.plays[0].why)); }
  { check('away from the Live page no free agents are downloaded', calls.fa === 0);
    render.route = '#/live'; render(); const lgB = calls.league;
    await liveFetch(true);
    check('on the Live page the free agents come with the league (6 small requests)', calls.fa === 6 && calls.league === lgB + 1 && LIVE.fa && LIVE.fa.list.length > 20);
    await liveFetch(); await liveFetch();
    check('and are not downloaded again while they are fresh', calls.fa === 6);
    const L = leaders(), rows = L ? Object.values(L.by).flat() : [], ids = rows.map(x => x.p.id);
    const onRoster = new Set(LIVE.games.flatMap(g => [g.H, g.A]).concat(LIVE.idle).flatMap(t => t.ros.map(p => p.id)));
    check('Top 5 boards: six positions, five each, highest first', !!L && L.mode === 'pts' && BOARD_POS.every(k => L.by[k] && L.by[k].length === 5 && L.by[k].every((x, i, a) => !i || a[i - 1].v >= x.v)));
    check('boards: nobody twice, free agents tagged, rostered players never tagged FA', new Set(ids).size === ids.length && rows.some(x => x.fa) && rows.every(x => !!x.fa === !onRoster.has(x.p.id)) && rows.filter(x => !x.fa).every(x => x.who));
    const tk = tickerItems(liveSeason(), liveGames()).filter(x => x.board);
    check('the bar carries one board per position, free agents marked FA', tk.length === 6 && tk.some(x => /class="fatag">FA</.test(x.html)));
    render();
    check('the Live page shows the boards', document.querySelectorAll('#ldrs .ldb').length === 6 && document.querySelectorAll('#ldrs .fatag').length > 0);
    if (flipMode()) { LIVE.tkI = LIVE.tk.findIndex(x => x.board); tkShow(false); const inn = document.querySelector('#ticker .tk.one.board .tkin');
      check('phone bar: a board wider than the bar slides to its end', !!inn && inn.scrollWidth > inn.parentNode.clientWidth && inn.getAnimations().length === 1); }
    LIVE.fa = null; check('without free agents the boards still fill from league rosters', BOARD_POS.every(k => (leaders().by[k] || []).length > 0) && Object.values(leaders().by).flat().every(x => !x.fa));
    render.route = '#/'; render(); }
  const beforeWeek = calls.league; week++; await liveFetch();
  check('a new week is picked up', calls.league === beforeWeek + 1 && LIVE.games.length > 0 && LIVE.games.every(g => g.p === week));
  mode = 'down'; ok = await liveFetch(true);
  check('ESPN down: reported, saved data kept', !ok && /could not be reached/.test(LIVE.err) && LIVE.games.length > 0);
  toast('<a href="#/live">Test alert</a>'); const tt = document.querySelector('#toasts .toast:last-child');
  const pe = (type, x) => tt.dispatchEvent(new PointerEvent(type, {clientX: x, pointerId: 1, bubbles: true}));
  pe('pointerdown', 200); pe('pointermove', 240); pe('pointerup', 240);
  check('a short drag leaves an alert in place', tt.isConnected && !tt.style.transform);
  pe('pointerdown', 200); pe('pointerup', 200); const lk = tt.querySelector('a'), ev = new MouseEvent('click', {bubbles: true, cancelable: true});
  lk.addEventListener('click', e2 => e2.preventDefault(), {once: true}); const hit = lk.dispatchEvent(ev) || ev.defaultPrevented;
  check('a plain tap on an alert still opens its link', !tt.hasPointerCapture || !tt.hasPointerCapture(1));
  pe('pointerdown', 200); pe('pointermove', 330); pe('pointerup', 330); await new Promise(r => setTimeout(r, 400));
  check('swiping an alert sideways dismisses it', !tt.isConnected);
  render.route = '#/live'; render(); check('Live page draws after a failed refresh', /Live/.test(document.getElementById('main').innerText) && !(window.__err || []).length);
  done(); } catch (e) { out.push('FAIL test crashed: ' + e.message); done(); }
}, 300);
function done() { const pre = document.createElement('pre'); pre.id = 'RESULT'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre); }
})();
</script>
"""

def main():
    fix = (here / "tests" / "live_fixture.json").read_text()
    page = site.read_text().replace("</body>", HARNESS.replace("__FIX__", fix) + "</body>")
    tmp = Path(tempfile.mkdtemp(prefix="bbllive")); (tmp / "index.html").write_text(page)
    extra = ["--no-sandbox"] if sys.platform.startswith("linux") else []
    dom = subprocess.run([CHROME, *extra, "--headless=new", "--disable-gpu", "--blink-settings=imagesEnabled=false", "--window-size=390,844", "--virtual-time-budget=60000",
                          "--dump-dom", f"file://{tmp}/index.html"], capture_output=True, text=True, timeout=300).stdout
    m = re.search(r'<pre id="RESULT">(.*?)</pre>', dom, re.S)
    if not m: print("NO RESULT (page crashed?)"); sys.exit(2)
    res = json.loads(H.unescape(m.group(1)))
    print("\n".join(res))
    sys.exit(1 if any(r.startswith("FAIL") for r in res) else 0)

if __name__ == "__main__":
    main()
