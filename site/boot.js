// ---------------------------------------------------------------- start-up (runs last, once the app code is loaded)
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); });
$('#sheetgrid').innerHTML = navGroups((h, i, t) => `<a href="${h}">${ic(i)}${t}</a>`, g => `<div class="navh">${g}</div>`);
// computer screens: every section in a sidebar instead of the phone's bottom bar (shown by CSS from 1100px)
{ const one = (h, i, t) => `<a href="${h}" data-k="${h.slice(2) || 'home'}">${ic(i)}<span>${t}</span></a>`; $('#side').innerHTML = one('#/', 'home', 'Home') + navGroups(one, g => `<div class="navh">${g}</div>`); }
$('#sitename').textContent = D.siteName || 'League history';
$('#foot').innerHTML = `Data from ESPN Fantasy Football · Seasons ${S[0].year}–${latest.year} · Updated ${D.builtAt ? new Date(D.builtAt).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : esc(D.built)}<br><a href="#/settings">Settings</a> · <a href="#/league">League info</a> · <a href="#/about">How stats work</a>${window.__LOCKED ? ' · <a href="#" onclick="lockSite(); return false">Lock this device</a>' : ''}`;
$('#q').addEventListener('input', e => runSearch(e.target.value));
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = document.querySelector('#qres a'); if (a) a.click(); } else if (e.key === 'Escape') closeSearch(); });
// Easier player taps: a tap anywhere on a table row or list row that names exactly one player opens that player
// (the name itself was a small target). Links, buttons and form controls in the row keep their own job.
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !e.target.closest) return;
  if (e.target.closest('a, button, select, input, label, th, summary, .tip, [onclick]')) return;
  const row = e.target.closest('#main .rowtap'); if (!row || !row.dataset.go || String(getSelection()).length) return;
  render.nav = true; location.hash = row.dataset.go;   // a new page, from the top (not go(): that keeps the scroll position)
});
// Escape closes whatever sheet is open (search, menu, share card, chat recap)
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const b = document.body.classList;
  if (b.contains('searching')) closeSearch(); else if (b.contains('sharing')) closeShare(); else if (b.contains('ranking')) closeRank(); else if (b.contains('chatting')) closeChat(); else if (b.contains('menu')) closeMenu(); });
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
// back to top: a round button once you are a screen and a half down a page
const toTop = document.createElement('button');
toTop.id = 'totop'; toTop.type = 'button'; toTop.setAttribute('aria-label', 'Back to top'); toTop.innerHTML = ic('back');
toTop.onclick = () => window.scrollTo({top: 0, behavior: 'smooth'});
document.body.appendChild(toTop);
addEventListener('scroll', () => toTop.classList.toggle('show', scrollY > innerHeight * 1.5), {passive: true});
// phones: press and hold a column title to see what it means (a hold does not sort the table)
let _lp = 0;
document.addEventListener('pointerdown', e => { _lp = 0; const th = e.target.closest && e.target.closest('th.hasdef'); if (!th || e.pointerType === 'mouse') return;
  clearTimeout(_lp); _lp = setTimeout(() => { _lp = -1; toast(`${ic('info')}<span><b>${esc(th.textContent.trim())}</b>: ${esc(th.dataset.def)}</span>`); }, 450); });
['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => { if (_lp !== -1) clearTimeout(_lp); else setTimeout(() => { _lp = 0; }, 600); }));
addEventListener('scroll', () => { if (_lp !== -1) clearTimeout(_lp); }, {passive: true});
document.addEventListener('click', e => { if (_lp === -1 && e.target.closest && e.target.closest('th.hasdef')) { e.preventDefault(); e.stopPropagation(); } _lp = 0; }, true);
render();
liveStart();   // live scores from ESPN while a season is in play (pages_l.js)
