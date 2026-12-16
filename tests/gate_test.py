#!/usr/bin/env python3
"""Check the password page on the published build (_site/).

1. Nothing readable: the page must hold no league data or app code in plain text.
2. In headless Chrome: the page starts locked, a wrong password is refused, the right one
   (from the SITE_PASSWORD environment variable) opens the site, and the device is remembered.

Usage: SITE_PASSWORD=... python3 tests/gate_test.py"""
import json, os, platform, shutil, subprocess, sys, tempfile, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

here = Path(__file__).resolve().parent.parent
site = here / "_site"
CHROME = os.environ.get("CHROME") or next((c for c in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          shutil.which("google-chrome") or "", shutil.which("chromium") or "", shutil.which("chromium-browser") or ""] if c and os.path.exists(c)), "")

HARNESS = r"""
<script>
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms = 20000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await wait(100); return !!f(); };
  const out = [], check = (name, ok, got) => out.push({name, ok: !!ok, got: String(got)});
  const shown = sel => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none'; };
  const submit = pw => { document.getElementById('gatepw').value = pw; document.getElementById('gateform').requestSubmit(); };
  try {
    await until(() => shown('#gate'));
    check('starts locked', shown('#gate') && !shown('#main') && !shown('.bnav') && !shown('.top'), document.body.className);
    check('no app before the password', typeof window.render === 'undefined' && !window.__DATA, typeof window.render);
    submit('LETMEIN!');
    await until(() => /Wrong/.test(document.getElementById('gatemsg').textContent));
    check('wrong password refused', /Wrong/.test(document.getElementById('gatemsg').textContent) && !shown('#main') && !localStorage.getItem('bbl-key-v1'), document.getElementById('gatemsg').textContent);
    submit(__PW__.toLowerCase() + ' ');
    await until(() => !document.getElementById('gate'));
    await wait(300);
    check('right password opens the site', !document.getElementById('gate') && shown('#main') && shown('.bnav') && document.getElementById('main').innerHTML.length > 500, document.getElementById('main').innerHTML.length);
    check('device is remembered', !!localStorage.getItem('bbl-key-v1'), '');
    check('no errors', !(window.__err || []).length, (window.__err || [])[0]);
  } catch (e) { check('test ran', false, e && e.stack || e); }
  fetch('/__result', {method: 'POST', body: JSON.stringify(out)});
})();
</script>
"""


def main():
    password = os.environ.get("SITE_PASSWORD", "")
    if not password:
        sys.exit("SITE_PASSWORD is not set.")
    html = (site / "index.html").read_text()
    data = json.loads((here / "data.json").read_text())
    names = [t["name"] for t in data["seasons"][-1]["teams"]] + list(data["managers"].values())
    leaks = [n for n in names if len(n) > 3 and n in html] + [m for m in ('"managers"', "PAGES.home", "function render(") if m in html]
    ok = True
    print("ok  " if 'id="vault"' in html and not leaks else "FAIL", "nothing readable in the page", "" if not leaks else f"(found {leaks[:5]})")
    ok &= 'id="vault"' in html and not leaks
    if password in html:
        print("FAIL the password itself is in the page"); ok = False

    tmp = Path(tempfile.mkdtemp(prefix="bblgate"))
    shutil.copytree(site, tmp / "s")
    (tmp / "s" / "index.html").write_text(html.replace("</body>", HARNESS.replace("__PW__", json.dumps(password)) + "</body>"))
    result = {}

    class H(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=str(tmp / "s"), **k)
        def log_message(self, *a): pass
        def do_POST(self):
            result["out"] = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.send_response(204); self.end_headers()

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    extra = ["--no-sandbox"] if platform.system() == "Linux" else []
    chrome = subprocess.Popen([CHROME, *extra, "--headless=new", "--disable-gpu", "--remote-debugging-port=0",
                               f"--user-data-dir={tmp / 'profile'}", f"http://127.0.0.1:{srv.server_address[1]}/index.html"],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    t0 = time.time()
    while "out" not in result and time.time() - t0 < 90:
        time.sleep(0.2)
    chrome.terminate(); srv.shutdown()
    if "out" not in result:
        print("FAIL no result from the browser"); sys.exit(2)
    for c in result["out"]:
        print("ok  " if c["ok"] else "FAIL", c["name"], "" if c["ok"] else f"(got {c['got']})")
        ok &= c["ok"]
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
