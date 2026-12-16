#!/bin/sh
# Usage: tests/phone.sh '#/route' out.png [height] [scroll] — renders the site in a 375px-wide frame
# (iPhone width) at 2x. scroll = pixels to skip from the top of the page.
H=${3:-1600}; Y=${4:-0}
D="$(cd "$(dirname "$0")/.." && pwd)/_test"
F="_phone_$$.html"
printf '<html><body style="margin:0;background:#222;overflow:hidden"><iframe src="index.html%s" style="width:375px;height:%spx;border:0;display:block;margin-top:-%spx"></iframe></body></html>' "$1" "$((H+Y))" "$Y" > "$D/$F"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
  --virtual-time-budget=8000 --window-size=375,$H --screenshot="$2" "file://$D/$F" >/dev/null 2>&1
rm -f "$D/$F"
