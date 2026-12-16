#!/usr/bin/env python3
"""Inject data.json into template.html -> index.html.  Usage: python3 build_site.py"""
from pathlib import Path
here = Path(__file__).parent
data = (here / "data.json").read_text().replace("</", "<\\/")
(here / "index.html").write_text((here / "template.html").read_text().replace("__DATA__", data))
print("wrote index.html", (here / "index.html").stat().st_size, "bytes")
