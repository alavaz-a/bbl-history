#!/bin/sh
# Usage: tests/text.sh '#/route' — prints the visible text of a page (for proofreading)
D="$(cd "$(dirname "$0")/.." && pwd)/_site"
F="_text_$$.html"
sed 's#</body>#<script>setTimeout(()=>{document.body.innerHTML="<pre id=T></pre>";},0);const __t=document.getElementById("main").innerText;setTimeout(()=>{document.getElementById("T").textContent=__t;},1)</script></body>#' "$D/index.html" > "$D/$F"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --virtual-time-budget=5000 --dump-dom "file://$D/$F$1" 2>/dev/null | sed -n '/<pre id="T">/,/<\/pre>/p' | sed 's/<[^>]*>//g; s/&amp;/\&/g'
rm -f "$D/$F"
