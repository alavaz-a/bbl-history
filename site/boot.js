// ---------------------------------------------------------------- start-up (runs last, once the app code is loaded)
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic); });
$('#sheetgrid').innerHTML = SECTIONS.map(([h, i, t]) => `<a href="${h}">${ic(i)}${t}</a>`).join('');
$('#sitename').textContent = D.siteName || 'League history';
$('#foot').innerHTML = `Data from ESPN Fantasy Football · Seasons ${S[0].year}–${latest.year} · Updated ${esc(D.built)}<br><a href="#/league">League info</a> · <a href="#/about">How stats work</a>${window.__LOCKED ? ' · <a href="#" onclick="lockSite(); return false">Lock this device</a>' : ''}`;
render();
