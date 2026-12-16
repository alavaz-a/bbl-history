#!/bin/sh
# Usage: tests/shot.sh '#/route' out.png [width] [height]  — phone-sized screenshot of the built site
W=${3:-390}; H=${4:-844}
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --virtual-time-budget=8000 --window-size=$W,$H --screenshot="$2" "file://$(cd "$(dirname "$0")/.." && pwd)/_site/index.html$1" >/dev/null 2>&1
