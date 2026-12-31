#!/usr/bin/env python3
"""Assemble the site.

  _site/   what gets published: index.html (shell + password page; the data and the app code are
           encrypted with the site password), logo, icons, manifest, saved team logos.
  _test/   the same site with nothing encrypted, for the tests and local screenshots. Never published.

Usage: SITE_PASSWORD=... python3 build_site.py      (reads data.json and site/)
       python3 build_site.py --unlocked             (no password page; local work only)

The password is never written to a file: it comes from the SITE_PASSWORD environment variable
(a GitHub Actions secret on the deploy). Encryption: gzip, then AES-256-CBC with an HMAC-SHA256
tag; both keys come from PBKDF2-HMAC-SHA256 over the password (letters upper-cased)."""
import base64, gzip, hashlib, hmac, json, os, shutil, subprocess, sys
from pathlib import Path

here = Path(__file__).parent
src = here / "site"
JS = ["core.js", "pages_a.js", "pages_b.js", "pages_c.js", "pages_d.js", "pages_e.js", "pages_f.js", "pages_g.js", "pages_h.js", "pages_i.js", "pages_j.js", "pages_k.js", "pages_l.js", "pages_m.js", "pages_n.js", "pages_o.js", "pages_p.js", "updates.js", "bracket.js", "boot.js"]
SALT = hashlib.sha256(b"bbl-history site lock v1").digest()[:16]   # fixed, so a remembered device stays unlocked across rebuilds
ITER = 600_000


def encrypt(password, payload):
    """payload (bytes) -> dict for the page. Uses the openssl command for AES (no extra packages)."""
    key = hashlib.pbkdf2_hmac("sha256", password.strip().upper().encode(), SALT, ITER, dklen=64)
    iv = os.urandom(16)
    ct = subprocess.run(["openssl", "enc", "-aes-256-cbc", "-K", key[:32].hex(), "-iv", iv.hex()],
                        input=gzip.compress(payload, 9), capture_output=True, check=True).stdout
    b64 = lambda b: base64.b64encode(b).decode()
    return dict(salt=b64(SALT), iter=ITER, iv=b64(iv), ct=b64(ct),
                mac=b64(hmac.new(key[32:], iv + ct, hashlib.sha256).digest()))


def write(out, html):
    out.mkdir(exist_ok=True)
    (out / "index.html").write_text(html)
    for f in ["icon-180.png", "icon-512.png", "manifest.webmanifest"]:
        shutil.copy(src / f, out / f)
    shutil.copy(here / "logo.jpg", out / "logo.jpg")
    logos = here / "backups" / "logos"
    if logos.is_dir():
        (out / "logos").mkdir(exist_ok=True)
        for f in logos.iterdir():
            if f.suffix.lower() in (".jpg", ".png", ".gif", ".webp"):
                shutil.copy(f, out / "logos" / f.name)
    print("wrote", out / "index.html", (out / "index.html").stat().st_size, "bytes")


def main():
    password = os.environ.get("SITE_PASSWORD", "")
    unlocked = "--unlocked" in sys.argv
    if not password and not unlocked:
        sys.exit("SITE_PASSWORD is not set. Set it (GitHub secret SITE_PASSWORD on the deploy), or pass "
                 "--unlocked for a local build with no password page.")
    data = (here / "data.json").read_text()
    app = "\n".join((src / f).read_text() for f in JS)
    assert "</script" not in app.lower(), "app code must not contain a closing script tag"
    build = hashlib.sha1((data + app).encode()).hexdigest()[:12]   # changes whenever the data or the app does
    shell = (src / "index.html").read_text().replace("__THEME__", (src / "theme.css").read_text()).replace("__BUILD__", build)
    plain = shell.replace("__VAULT__", "").replace("__PLAIN__",
        '<script id="data" type="application/json">' + data.replace("</", "<\\/") + "</script>\n"
        '<script id="app" type="text/plain">' + app + "</script>")
    write(here / "_test", plain)
    (here / "_test" / "version.txt").write_text(build)
    if unlocked and not password:
        write(here / "_site", plain)
        print("NOTE: _site was built with NO password page (--unlocked).")
        return
    (here / "_site").mkdir(exist_ok=True)
    (here / "_site" / "version.txt").write_text(build)
    vault = encrypt(password, json.dumps(dict(data=data, app=app)).encode())
    write(here / "_site", shell.replace("__PLAIN__", "").replace("__VAULT__",
        '<script id="vault" type="application/json">' + json.dumps(vault) + "</script>"))


if __name__ == "__main__":
    main()
