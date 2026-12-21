// ================================================================ UPDATE LOG (shown on the Settings page, collapsed)
// Newest first. Add an entry for each change people would notice, in plain words.
const UPDATES = [
  ['2026-12-20', [
    'Team pages open with a header in the team\'s color and big scoreboard numbers (record, points, power rank, streak). Standings show win-streak flames, losing-streak snowflakes, a points-by-week trend line, and places gained or lost during the regular season. Player pages open with a big photo header.',
    'Easier to read: brighter gray text and a softer glow on headings; table column titles stay at the top of the screen as you scroll; a dotted underline marks titles you can hover (or press and hold on a phone) to see what they mean; plus and minus numbers are green and red the same way everywhere; a back-to-top button on long pages; and clearer empty spots.',
    'Box scores show the starters\' projected total next to their actual total; matchup previews show points so far next to the projections once games start.',
    'Fixed: title odds during games. A game almost over was treated as if it had just started, so a team about to be knocked out still showed a real title chance. Now only the points still to play can change, and the odds table next to the bracket updates live with the scores.',
    'News: roundup stories list three league players (yours first) and then "+N more", instead of every name.',
    'News tab: ESPN\'s latest NFL stories, with league players tagged by manager and filters for league players or yours. Player pages show that player\'s own news.',
    'Game weather: the forecast (or Dome) for games not started yet, in the NFL scores strip, the live box score and your sweat list.',
    'Lines: a point spread and over/under for every matchup from ESPN\'s pre-game projections. Box scores say whether the favorite covered and if the total went over; Gamecenter tracks how the lines did all season.',
    'Hall of Champions: a banner for every champion with their record, road to the title and team MVP, plus the podium and the Fantasy Loser\'s punishment.',
    'The Championship belt is gone.',
    'Fixed: on a computer, the Transactions pages pinned a trade over the sidebar and hid the menu.',
    'Smoother: no more jump when changing pages (the slide is gone; new pages fade in quickly), and picking a season, week or tab, or a Live refresh, updates in place without flicker.',
    'Toilet Bowl bracket drawn the way ESPN runs it, all three weeks at once: game numbers, who goes where (winners of Games 1 and 2 meet in Game 3, the losers in Game 4; then Game 5 for 7th/8th and Game 6 for 9th/10th, the Toilet Bowl), with solid lines for winners and dashed for losers.',
    'Sharper live win chances: each player still to play is simulated on their own, and running backs and receivers can\'t score below zero, so a team ahead with one player left now shows 99%, not 95%.',
    'Bench players in matchup previews and live box scores show their points this week with the projection under them.',
    'NFL scores on the Live page read like a scoreboard: scores on the right, the team ahead in green, the team behind in gray, and games with our players outlined.',
    'Phone: the bottom tab bar and the header are frosted again (they had turned see-through and hard to read after the page slide change).',
    'The bottom bar on the Live tab is now about what just happened: red zone trips, scoring plays, lead changes, upset watch, 30-point games, finals and the NFL scores of games with our players. On a phone it shows one item at a time (new plays jump to the front); on a computer and in TV mode it scrolls. Tap an item to open its game.',
    'Your sweat list at the bottom of the Live page (pick your name in Settings): your score and win chance, what you need from your players left, and who is playing now, still to play and done.',
    'Live box scores show each player\'s stat line (yards, catches, touchdowns; field goals for kickers; sacks and takeaways for defenses).',
    'Charts are taller on a computer, with bigger labels and hover tooltips.',
    'Math check across the site: win and all-play percentages are exact (8-20 now shows .286, not .290), playoff trip rates can no longer pass 100%, career playoff points count two-week rounds per week, 2026 draft values use the right share of the season, and luck counts all-play ties.',
    'Two-week playoff rounds are called rounds on the weekly recap, the home page and previews show the same live win chance as the Live page, and the beef meter parts add up to the total.',
    'Red zone alerts like NFL RedZone: when a team with one of our starters is inside the 20, a red banner on the Live page and a pop-up on any page.',
    'A moving score bar along the bottom of the Live tab, like live TV: scores, red zone trips and scoring plays. Trash talk is gone from the Live page.',
    'Latest scoring on the Live page: every starter\'s points jump as it happens.',
    'Phone: the live box score fits (no numbers outside their boxes, shorter game clocks), and the Live page buttons fit on one row.',
    'Update log (this list) on the Settings page.',
    'Live scores now pick up a new week on their own, settle to the final numbers after games end, and follow the right NFL week.',
    'Live box scores line players up slot by slot. Sync no longer says ESPN is down while a refresh is running.',
    'Rivalry pages linked from Versus and every matchup preview. The computer sidebar fits every screen.',
    'Settings page: your name, data saver, live alerts, Sync and reset, in one place.',
    'Live page: every game this week with live scores, NFL game clocks, live win chance, what it means for the title race, and top performers. Tap a game for a live box score.',
    'TV mode for a big screen, a Sync button in the header, and pop-up alerts for lead changes, big games, upsets and finals.',
    'Rivalries: every pair of managers ranked by a beef meter, with a name, a series chart and every meeting.',
    'Computer layout: a sidebar with every section, wider pages, the home page in two columns, hover effects, and bigger text on big monitors.',
  ]],
  ['2026-12-17', [
    'Scouting report for every team, with a 1-99 rating per position and suggested moves.',
    'Draft classes per manager, and a league journey on every player page.',
    'GOAT and roast cards for the week, and power-rankings commentary behind an i button.',
    'Championship belt, redraft board, and best possible lineups on the weekly recap.',
    'Season Wrapped, the group-chat recap, and perfect-lineup standings.',
  ]],
  ['2026-12-16', [
    'Tap any game named anywhere to open its box score. Scores show two decimals, as in the ESPN app.',
    'Odds for the playoffs and the title, all-time record reigns, weekly awards, the Compare page and share cards.',
    'Matchup previews for upcoming games, with projections and win chances.',
    'Win odds for upcoming games, power rankings by week and the league activity page.',
    'Playoff and Toilet Bowl brackets, and the Fantasy Loser\'s punishment each season.',
    'Phone improvements: search, a back button, the Your week card and pinned tabs.',
    'The password page, and the move to bblflhistory.com.',
    'The neon glass design, and the League info page.',
    'The full site: standings, history, records, achievements, drafts, transactions, players and managers.',
  ]],
  ['2026-12-15', [
    'First version: every season saved from ESPN, with real weekly lineups and box scores for 2024 and 2025.',
  ]],
];
function updateLog() {
  const day = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});
  return `<details class="ulog"><summary><span><b>Update log</b><span class="sub">What changed on the site, newest first. Last update ${day(UPDATES[0][0])}.</span></span></summary>
    ${UPDATES.map(([d, items]) => `<div class="ud"><h3>${day(d)}</h3><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</details>`;
}
