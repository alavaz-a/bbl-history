#!/bin/sh
# Usage: tests/phone.sh '#/route' out.png [height] — renders the site in a 375px-wide frame (iPhone width)
H=${3:-1600}
D="$(cd "$(dirname "$0")/.." && pwd)/_site"
printf '<html><body style="margin:0;background:#222"><iframe src="index.html%s" style="width:375px;height:%spx;border:0;display:block"></iframe></body></html>' "$1" "$H" > "$D/_phone.html"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --virtual-time-budget=8000 --window-size=375,$H --screenshot="$2" "file://$D/_phone.html" >/dev/null 2>&1
rm -f "$D/_phone.html"
