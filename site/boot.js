// ---------------------------------------------------------------- start-up (runs last, once the app code is loaded)
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); });
$('#sheetgrid').innerHTML = SECTIONS.map(([h, i, t]) => `<a href="${h}">${ic(i)}${t}</a>`).join('');
// computer screens: every section in a sidebar instead of the phone's bottom bar (shown by CSS from 1100px)
$('#side').innerHTML = [['#/', 'home', 'Home']].concat(SECTIONS).map(([h, i, t]) => `<a href="${h}" data-k="${h.slice(2) || 'home'}">${ic(i)}<span>${t}</span></a>`).join('');
$('#sitename').textContent = D.siteName || 'League history';
$('#foot').innerHTML = `Data from ESPN Fantasy Football · Seasons ${S[0].year}–${latest.year} · Updated ${D.builtAt ? new Date(D.builtAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : esc(D.built)}<br><a href="#/settings">Settings</a> · <a href="#/league">League info</a> · <a href="#/about">How stats work</a>${window.__LOCKED ? ' · <a href="#" onclick="lockSite(); return false">Lock this device</a>' : ''}`;
$('#q').addEventListener('input', e => runSearch(e.target.value));
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = document.querySelector('#qres a'); if (a) a.click(); } else if (e.key === 'Escape') closeSearch(); });
// pinned tab rows sit just under the top bar, whatever its height on this phone
const setTop = () => document.documentElement.style.setProperty('--top', document.querySelector('.top').offsetHeight + 'px');
setTop(); addEventListener('resize', setTop);
// the visible height shrinks when the iPhone keyboard is up: keep search results inside it
const setVvh = () => document.documentElement.style.setProperty('--vvh', (window.visualViewport ? visualViewport.height : innerHeight) + 'px');
setVvh(); if (window.visualViewport) visualViewport.addEventListener('resize', setVvh);
// keyboard on a computer: / opens search, the arrow keys page through Season Wrapped
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === '/') { e.preventDefault(); openSearch(); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.getElementById('wdots') && typeof wrapGo === 'function') wrapGo(e.key === 'ArrowLeft' ? -1 : 1);
});
render();
liveStart();   // live scores from ESPN while a season is in play (pages_l.js)
