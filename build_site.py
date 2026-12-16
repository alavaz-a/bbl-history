#!/usr/bin/env python3
"""Assemble the site into _site/: index.html (app + data inlined), logo, icons, manifest,
saved team logos (backups/logos).
Usage: python3 build_site.py   (reads data.json and site/)"""
import shutil
from pathlib import Path

here = Path(__file__).parent
src, out = here / "site", here / "_site"
JS = ["core.js", "pages_a.js", "pages_b.js", "pages_c.js", "pages_d.js", "pages_e.js"]

data = (here / "data.json").read_text().replace("</", "<\\/")
app = "\n".join((src / f).read_text() for f in JS)
assert "</script" not in app.lower(), "app code must not contain a closing script tag"
html = (src / "index.html").read_text().replace("__THEME__", (src / "theme.css").read_text()).replace("__DATA__", data).replace("__APP__", app)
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
