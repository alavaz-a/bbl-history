// ---------------------------------------------------------------- start-up (runs last, once the app code is loaded)
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); });
$('#sheetgrid').innerHTML = SECTIONS.map(([h, i, t]) => `<a href="${h}">${ic(i)}${t}</a>`).join('');
$('#sitename').textContent = D.siteName || 'League history';
$('#foot').innerHTML = `Data from ESPN Fantasy Football · Seasons ${S[0].year}–${latest.year} · Updated ${D.builtAt ? new Date(D.builtAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : esc(D.built)}<br><a href="#/league">League info</a> · <a href="#/about">How stats work</a>${window.__LOCKED ? ' · <a href="#" onclick="lockSite(); return false">Lock this device</a>' : ''}`;
$('#q').addEventListener('input', e => runSearch(e.target.value));
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = document.querySelector('#qres a'); if (a) a.click(); } else if (e.key === 'Escape') closeSearch(); });
// pinned tab rows sit just under the top bar, whatever its height on this phone
const setTop = () => document.documentElement.style.setProperty('--top', document.querySelector('.top').offsetHeight + 'px');
setTop(); addEventListener('resize', setTop);
// the visible height shrinks when the iPhone keyboard is up: keep search results inside it
const setVvh = () => document.documentElement.style.setProperty('--vvh', (window.visualViewport ? visualViewport.height : innerHeight) + 'px');
setVvh(); if (window.visualViewport) visualViewport.addEventListener('resize', setVvh);
render();
