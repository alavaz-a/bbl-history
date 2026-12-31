# BBL Fantasy Football history site

A static history site for an ESPN fantasy football league that spans two ESPN league IDs.

- Old league (deleted by its commissioner, data still readable): 1042925420, seasons 2024 and 2025
- New league: 642523760, season 2026 onward

## Repos

- Public `alavaz-a/bbl-history` (this folder): scripts, template, logo, workflow. Site at
  https://bblflhistory.com (custom domain bought at Namecheap on 2026-12-16; DNS: four A records to
  GitHub Pages and www as a CNAME to alavaz-a.github.io; set in the repo Pages settings, no CNAME
  file). The old https://alavaz-a.github.io/bbl-history/ address redirects there. Deployed by the
  Action, not committed.
- Private `alavaz-a/bbl-history-data`, cloned into `backups/` (gitignored here): the raw ESPN
  backups. They contain account IDs and full names, so they must never go in the public repo.

## How it works

1. `espn_league_backup.py [LEAGUE_ID] [--seasons ...] [--season-endpoint] [--everything] [--out DIR]`
   downloads a league from ESPN's unofficial v3 API into `backups/league_<ID>_backup/<season>/`
   (season.json, week_NN.json with lineups + the transaction log, players.json). Cookies come from
   env ESPN_S2 / ESPN_SWID or a hidden prompt; a public league needs none. Never write them to a file.
2. `build_data.py data.json DIR [DIR ...]` merges backups into `data.json` (base data: teams, games,
   lineups with projections and NFL stat lines, picks, ESPN transaction log, trades from roster diffs)
   and calls `analytics.py`, which computes every derived stat (all-play, luck, SOS, lineup efficiency,
   Elo, season score, power rankings, mock schedules, draft/transaction value, records, streaks,
   milestones, badges, feed). Managers get short ids hashed from their ESPN account id (stable when people join or
   leave); only first names are published.
3. `build_site.py` assembles `_site/` (published) and `_test/` (same site, nothing encrypted, used
   by the tests and screenshot helpers; never published).
   Password page: the owner wants the whole site behind one shared password (set 2026-12-16). The
   published index.html holds only the shell, the password form and one encrypted blob (data + app
   code: gzip, AES-256-CBC + HMAC-SHA256, keys from PBKDF2 over the upper-cased password). The
   browser decrypts it after the password is typed and remembers the derived key on that device
   ("Lock this device" in the footer forgets it). The password is never written to the repo: it
   comes from env SITE_PASSWORD (GitHub secret of the same name); without it the build refuses to
   run unless `--unlocked` is passed for local work. `tests/gate_test.py` checks the locked build.
   The app is a single-page, hash-routed, mobile-first site (site/index.html = shell + CSS,
   site/core.js = helpers/router/charts, site/pages_[a-k].js = pages; pages_e.js is the League
   info page: story, timeline, rules and scoring from each season's ESPN settings, exported by
   build_data.py as `season.info`; the league-deleted date is a constant there).
   League-wide pages take a season in the route (`all` or a year) via `seasonSel()`; routes use
   `all` placeholders, never empty segments, and `DST` for D/ST. Dropdowns and tabs keep the scroll
   position, a new page starts at the top, back/forward restore it (see `render()`).
   Charts are drawn by `drawCharts()` after each render at the box's real pixel width (line, bar,
   scatter in core.js; tap for values). Icons are the inline SVG set `ICONS` in core.js: no emoji.
   Team logos: ESPN stock art is hot-linked; custom ones (ESPN uploads need a login, other hosts
   vanish) are saved by `fetch_logos.py` into `backups/logos/` (private repo) with an index.json,
   and build_data/build_site swap in and copy the local file. Re-run fetch_logos.py with the
   cookies in env when a team changes its logo. Dead links on other sites are recovered from the
   Wayback Machine; a team whose logo is gone for good shows its manager's nearest-season logo.
   Tables on phones: `table()` turns a table with several team columns into one card per row
   (`stack`), and `markScroll()` pins the name column of any table wider than the screen.
   Upcoming games show ESPN's projected points (`totalProjectedPointsLive`) and our win chance:
   a normal spread from `stats.projSpread` (how far real scores landed from projections), in
   `winChance()` in site/pages_f.js, which also holds the Power rankings (`#/power/year/week`) and
   League activity (`#/activity/year/week/type`) pages. The trade block lists only players still
   on the roster.
   Mobile extras (core.js, boot.js, pages_f.js): header back button and search sheet, pinned
   page tabs (`tabs(..., 'pin')`), a "Your week" card for the manager picked on the device
   (localStorage `bbl-me`), a loading screen, and a reload when `version.txt` shows a newer build.
   route_test.py also lays every page out at 375px and fails if anything sticks out.
   Computers (added 2026-12-20, for a friend's 42" monitor): end of theme.css. From 1100px a
   left sidebar (`#side`, filled in boot.js from SECTIONS, lit by `SIDE_KEY` in render()) replaces
   the bottom bar, content goes up to 1480px, the home page puts sections side by side (`.dk2`,
   from 1400px), sheets become centred windows, and a mouse gets hover states and visible
   sideways scrollbars. From 1900px the whole page is zoomed (`html{zoom}` 1.15 to 2): code that
   mixes getBoundingClientRect()/mouse positions with layout sizes must divide by `zoomOf()`.
   tests/desktop_test.py lays one page of each kind out at 390, 1440 and 2560px (sidebar intact and
   uncovered, nothing in the page fixed or outside it, trade cards whole). Class names must be unique to
   their component: the sidebar is `.sidenav` (`.side` is a trade card's side; it once pinned trades
   over the sidebar), the Wrapped strip is `.wcards` (`.wrap` is a text helper).
   Keys: `/` opens search, arrows page through Season Wrapped. `tests/shot.sh '#/' out.png 2560 1440`
   screenshots a desktop size.
   Odds: `simulate_odds()` in analytics.py (seeded Monte Carlo) gives playoff, bye, final and
   title chances for the season in progress and the odds-by-week history. All-time records get
   week-by-week reigns (`lead` records; Reigns tab in the record book, `reignsPage()`).
   site/pages_g.js: odds tables and chart, weekly awards on the recap, the Compare page
   (`#/compare/a/b/year`), share cards (canvas images: `shareGame`, `shareRecord`,
   `shareManager` for all time or one season) and the matchup preview page (`#/preview/year/period/homeTeamId`,
   an upcoming game player by player, from `season.preview` = lineups set for the week in play). The Toilet Bowl bracket marks its winner and the Fantasy Loser (last place;
   each season's punishment is in `PUNISHMENTS`, bracket.js, given by the owner: add a line
   for each new season).
   Numbers: fantasy points (scores, PF/PA, per-game averages, player points, projections) always
   show two decimals (`f2`), as in the ESPN app (owner's request, 2026-12-16). One decimal (`f1`)
   is only for things that are not points: power score, expected wins, value metrics, average rank.
   Tap-through: anything that names one game links to its box score (`gameAt(year, week, team or
   manager)` in core.js finds it; `entryGame` for record entries, `earnedGame` for badges and
   milestones). Bracket games not yet played link to the matchup preview.
   site/pages_h.js (added 2026-12-17): perfect-lineup standings (`lineupWhatIf(s)` on each season
   page, `lineupWhatIfAll()` on History > Advanced; from `tw[].opt`), Season Wrapped
   (`#/wrapped/year/manager`: one manager's season as swipeable cards) and the group-chat recap
   (`chatText(year, period, spin)`, opened by `openChat` from the recap and home pages: the week
   as trash talk to paste into iMessage). The owner asked for the recap to be crude and funny,
   "Pat McAfee style" with profanity; that tone is for the recap text only. Joke lines live in
   `CHAT`; keep them about fantasy results and free of he/she (managers' pronouns are unknown).
   site/pages_i.js (added 2026-12-17): best possible lineups on the recap (`bestOfWeek`: the
   perfect team from every roster that week, and one team's own best lineup, `#/recap/y/p/team`)
   and the Redraft board (`#/redraft/year/team`,
   `redraftData()`: each draft redone in hindsight by value over a replacement at the position).
   (The Championship belt was removed 2026-12-20 at the owner's request.)
   site/pages_j.js (added 2026-12-17): the roast and GOAT cards (`weekCard`: share pictures for the
   week's lowest and top scorer, buttons on the recap) and power-rankings commentary (`powerLines`: one
   line per team, same crude voice as the chat recap). The owner wants the commentary hidden
   behind a small "i" button beside each team (`pwChip`, `pwTip`), so the tables stay clean.
   site/pages_k.js (added 2026-12-17): the Scouting report (`#/report/year/team`, strip on the
   team page): a 1-99 rating per position from starters' points per week (`scoutData`, 50 =
   league average), strengths, weaknesses, and suggested moves for the season in progress
   (injured starters, bench players outscoring starters, bench players on other teams). It
   cannot suggest free agents: the data only holds players who were on a league roster.
   site/pages_l.js (added 2026-12-20): Live. The league is public and ESPN's API answers CORS
   for https://bblflhistory.com (and site.api.espn.com's NFL scoreboard allows any origin), so the
   browser reads ESPN itself: `liveFetch()` (mStatus, then mMatchupScore+mBoxscore+mScoreboard for
   the current matchup period via an x-fantasy-filter header, plus the NFL scoreboard for game
   clocks), `liveMerge()` writes the numbers into s.upcoming/s.preview so every page shows them.
   Pages: `#/live` (cards, NFL strip, red zone banner `rzBanner`/`redZone()`, latest scoring
   `logPlays` (points jumps between refreshes), "what it means" = odds blended by live
   win chance over every combination of this week's results, from analytics' `oddsLive`, so
   bye teams move too; top performers), `#/live/game/homeTeamId`
   (live box score), `#/live/tv` (TV mode: body.tv hides the chrome). Header Sync button
   `syncNow()` (reloads on a newer version.txt, else refetches). Alerts (`liveAlerts`, toasts:
   lead change, 30-point player, upset brewing, final; off switch in localStorage `bbl-alerts`).
   Data use: NFL scoreboard (~22 KB compressed) first; the league (~85 KB) only when a score can
   have changed (a game in progress, or one started/ended since). Pace while games are on: TV 30 s,
   Live 60 s, elsewhere 3 min; otherwise 5/15 min; data saver (`bbl-saver` or the phone's own)
   3 min at best. Opening Live refreshes at once if the data is over a minute old. Only over https.
   Alerts: at most 3 a refresh, one lead change per game per 10 min, plus red zone trips. The
   owner asked (2026-12-20) to drop trash talk from Live for RedZone-style alerts and a moving
   bottom bar (`updateTicker`, `#ticker`): only on the Live tab and TV mode. It shows what the
   cards do not (`tickerItems`: red zone, scoring plays, `LIVE.swings` from liveAlerts, NFL scores
   of games with our starters); phones flip one item every 5 s (`tkShow`), computers/TV scroll. Home shows a "Live now" banner (`liveBanner`) during games.
   While games are on, the phone bar's Games tab turns into Live with a red dot. Saved data is
   the fallback. tests/live_fixture.json (one trimmed live Sunday, no account ids) is loaded
   by route_test.py ('@live') to test the live state; tests/live_test.py runs the download logic
   (skip, settle, shared refresh, new week, ESPN down) against a stand-in for ESPN made from it.
   Settings (`#/settings`, end of pages_l.js; sidebar, menu and footer): this device's choices in
   localStorage: your name (`bbl-me`), data saver, live alerts, trash talk, Sync, reset, lock.
   site/updates.js: the update log shown (collapsed) on Settings. Add a plain-words entry, newest
   first, for every change people would notice.
   site/pages_m.js (added 2026-12-20): Rivalries (`#/rivalry`, `#/rivalry/a/b`): beef meter
   (weights in the comment there), a name per pair from `rivName`, series chart, every meeting.
   site/pages_n.js (added 2026-12-20): Hall of Champions (`#/champions`, `hallBanner`), lines
   (`betLine` from pre-game projections: spread and O/U to the half point; `gameLine(g)` for played
   games from the saved lineups; `linesSummary` on Gamecenter) and News (`#/news/all|league|mine`
   from ESPN's NFL news, `rosterOwners()` tags league players; `fillPlayerNews` adds a player's own
   news on player pages). Weather: `wx` in parseNfl (forecast or Dome, pre-game only).
   Team colors: build_data.py `logo_color()` reads each logo (SVG fills, or Pillow for saved photos;
   `LOGO_COLORS` holds by-eye picks for photo logos, keyed by saved file name; add one when a team
   uploads a new photo). The site uses `tcolor(s, tid)` (follows the logo shown) for team headers and
   matchups (`--tc` on .mh/.gs/.pv/.lrow, `wpStyle` win bars); charts keep `mcolor` (manager colors).
   Player links can carry a week: `PCTX` ('/year/wN', set by box scores; preview and live cells add it)
   and `#/player/pi/year/wN` opens with `weekPanel` on top. Columns take `def: '…'` or `def: false`.
   Design helpers (core.js): `spark()` trend lines, `streakTag()` (flame 3+ wins, snowflake 3+
   losses), `moveTag()`, `table(..., {phoneHide: [i]})` to drop a column on phones, `GLOSS` column
   meanings (dotted underline; press and hold on phones), `GOODCOLS` green/red signed numbers.
   One lineup table everywhere: `duelOf()` (pages_b.js) draws past box scores, the live box score (`liveInfo(s, wk)`
   adds clocks, glow, fade) and the matchup preview (`{pre: true}`: projection as the main number until kickoff).
   `gTags(g)` (pages_l.js): house icon for a home NFL game, rain/snow/wind icon from the forecast (`wxKind`).
   Player pages: `nflStats(pi)` from `season.nfl` (ESPN whole-season totals per rostered player; ids in NFL_STATS).
   Team pages: `teamWeek(s, tid)` (pages_a.js) = this week's lineup ESPN-app style, starters + bench, points and
   proj. (live from LIVE.games, else s.preview, which ESPN moves to next week on Tuesday; `myWeek` is the home card).
   Top 5 boards (2026-12-27, pages_l.js): `leaders()` = this week's five best at each position from every league
   roster (bench tagged BN, bye teams from `LIVE.idle`) plus free agents (tagged FA) from `faFetch()`: six small
   kona_player_info requests (~95 KB together), only on the Live tab/TV mode once a game has kicked off, every 5 min
   at most (15 with data saver), at once when an NFL game starts/ends or on Sync. Before the first kickoff: top
   projections on rosters. Shown as bar items (`board: 1`; on phones `tkShow` slides a wide item and times the
   next flip itself) and as `leaderBoards()` on the Live page (`#ldrs`). `liveFixture(F)` loads a saved answer
   ({league, nfl, fa}) for tests and screenshots.
   Finals week (pages_o.js, Home): `finalsWeek(s)` lists what each last-week game is for once the round before is
   decided (`finalsPrev`: finished games, or the live scores when every starter has played = "as it stands", since
   ESPN only finalizes on Tuesday; `finalsStakes` pairs them by rule). League rule from the owner (2026-12-28): the
   Fantasy Loser is the LOSER OF THE LAST-PLACE GAME (final-week Toilet Bowl game between the two teams that lost
   the round before); analytics.py sets `awards.last` from that game (ESPN's last rank is only the fallback).
   Home (site/pages_p.js, rebuilt 2026-12-31 at the owner's request, all ten ideas): `homePhase(s)` = pre | season |
   playoffs | finals | off decides the hero (`homeHero`: marquee game with projection, win bar, series, kickoff
   countdown `data-kick`; `champHero` in the offseason) and the four shortcuts (`homeQuick`). Then `homeMine` (one
   line about your game; keeps the "Your week" heading the scroll test looks for), (the owner dropped both a "since you were last here" list and a "what to watch" list: do not re-add),
   `lineupIssues` (out, doubtful, bye, projected ~0, and questionable as `soft`; live rosters or saved preview +
   `s.espn`): your own show in Your week (`myLineupCheck`); `lineupAlerts` (the league-wide list) shows ONLY when no name is
   picked: the owner does not want a manager to see other teams' lineup problems. In
   finals week the hero is two cards (`.hduo`): the title game and the last-place game, which the owner ranks
   almost as high, then previews cut by `homeCut(key, list, n)` with
   "Show all" (HOME_OPEN survives in-place redraws). In finals week the other four games are one-line rows
   (`finalsWeek(s, {home: true})`) and the Up next cards are left out. Sections can be hidden per device
   (`HOME_SECS`, `toggleHome`, localStorage `bbl-home`; Settings > Home page). Pull-to-sync only in the installed app.
   Legibility rule (owner, 2026-12-31): never cram several facts into one dotted line. Use `kv([[label, value], ...])`
   (labelled values in a small grid), `chips([...])` (short items as pills) and `stk(streak)` (W/L tag), all in
   core.js. Send the owner pictures of UI changes; small UI clean-ups may be published without asking first.
   Stat blocks: `card(k, v, d, href)` makes the whole block a link to the game/player behind the number; a block
   without href that holds exactly one link (or one `#/game/` link) is made tappable by `tagLook()` (`.stat.go`,
   green arrow). The owner wants every number that comes from one game to open that game. The hall's path is
   `.troad` (NOT `.road`: that is the Playoffs page's card; reusing it drew a line through those cards).
   Awards tabs: Season, Playoffs, Toilet Bowl, Postseason (`AW_VIEWS`; `playoffAwards(s, scope)` with `POST_SCOPE`:
   postseason = every game after the regular season together). Hall of Champions draws the road to the title as a
   path (`.road`, pages_n.js); `champHero(s)` puts the champion at the top of Home once a season is finished.
   The season standings' Streak column is regular season only (owner, 2026-12-27); team pages and Gamecenter show
   today's streak. The only install tip is `installHint()` (the older `a2hsTip` was removed: it showed twice).
   Awards (pages_o.js): `#/awards/year` and `#/awards/year/playoffs` (`seasonAwards`, `playoffAwards`). Every award
   is a ranked list (`awCard(key, label, rows, opts)`): the card shows only the winner (number + manager), a tap
   opens the whole ranking in a small window (`openRank`, `#ranksheet`), and explanations sit behind "i" buttons
   there (`rankWhy`: the title's for how the award works, a row's for that team's reasons), as the owner asked:
   no explanatory text on the cards. `fraudFile(s)` scores every playoff team 0-100 for "Biggest playoff fraud"
   and "Lucky to be here" (parts and caps in the comment above it); the champion is listed only for cheap wins.
   The owner did not want a verdict card, asterisk, roast line, share picture or a tag that follows the team.
   site/pages_o.js (added 2026-12-27): Season awards (`#/awards/year`), Draft habits (`#/habits`, `#/habits/manager`,
   `habitData`), pickups on the recap (`pickupsOf`: players added for a week and what they scored in it), the
   playoff picture on Home (`scenSection` from analytics' `clinch_scenarios`: every combination of the remaining
   regular-season games, 15 at most; ties on wins count as undecided, so "in" means in however they fall), the
   manager quick look (`#mpeek`: press and hold or hover any `a.ml`; the click after a hold is swallowed) and the
   install tip (`installHint`, localStorage `bbl-a2hs`, `bbl-visits`). Live extras in pages_l.js: `pdots`,
   `liveTags`, `wireMath`. A tap on a table or list row naming one player opens that player (boot.js).
   `tagLook()` (core.js, after each render) sets `data-p` for position colors and `.ptcol` on Points columns.
   A ladder game before the final week stays "Placement game" (ESPN names places only in the final week); the
   bracket draws the third-place game from the semifinal losers until ESPN creates it.
   tests/extras_test.py checks all of these. .github/workflows/keepalive.yml commits once a month so GitHub does
   not switch the schedules off after 60 quiet days (pull before pushing if it has run).
   Navigation groups (2026-12-23): `SECTIONS` rows are [link, icon, title, group]; `navGroups(one, head)` draws them
   with a `.navh` heading per group in the sidebar, the phone menu and Home's Explore.
   Free agents (2026-12-23): `fetch_free_agents.py` saves each week's 300 top scorers in the league's scoring to
   `free_agents/<season>/fa_NN.json` (public NFL numbers only, committed here; finished weeks are not read again,
   so commit new files now and then). build_data.py keeps the 150 best who were on no roster that week as
   `season.fa[wk]`; `playersWeek(..., who)` shows them (`#/players/total/ALL/2026/top/w12/free`). The old league
   cannot be read any more (ESPN answers 401 without its members' cookies), so 2024-2025 have none.
   Speed on computers (2026-12-23): no `backdrop-filter` on anything that stays on screen while the page scrolls
   (top bar, sidebar, pinned tabs, back-to-top, ticker) for a mouse or a window from 1100px: end of theme.css.
   A blur is redone on every scrolled frame; it made wheel scrolling sluggish on big zoomed monitors. Phones keep the glass.
   `render()` knows an in-place redraw (`inPlace`: same page, `render.keep`): it leaves sheets open and restores
   sideways scroll; `render.key` and `body.tv` are set before the page function runs.
   build_data.py reads week files only up to `status.latestScoringPeriod` (later files are stale copies).
   Team pages: `.thead2` header in the manager's color + `.bigrow` scoreboard numbers; player pages:
   `.phead` photo header.
   Naming: the owner calls the losers' bracket the "Toilet Bowl" (ESPN tier
   LOSERS_CONSOLATION_LADDER); never "consolation" in anything shown on the site.
   Brackets: `site/bracket.js` draws the playoff bracket from seeds and games (home page and each
   season's Playoffs tab) plus the consolation ladder; `drawBrackets()` adds the connector lines.
   Design: `site/theme.css` is the look the owner picked on 2026-12-16 ("option B": neon green
   glass cards, floating glass bottom bar), layered after the base CSS in index.html. Headless
   screenshots sometimes draw the bottom bar empty; real Chrome draws it fine.
4. `tests/route_test.py` draws every route in headless Chrome (via `render.route`, NOT
   history.replaceState: Chrome ignores those after ~200 in a row, which once made this test
   re-check one page thousands of times) and fails on exceptions, NaN/undefined/null text, anything
   wider than a 375px phone, undrawn charts, and any in-page link that leads to a broken page.
   `tests/data_test.py` checks that numbers in data.json agree with each other.
   Before a release also test the two states today's data cannot show: seasons all finished
   (build data from the old league folder only) and a new season with no games (a doctored copy
   of the newest season.json: winners UNDECIDED, no picks, empty rosters). `hasGames(s)` guards
   the pages for the second one. `tests/phone.sh '#/route' out.png [height] [scroll]` screenshots a page at iPhone width (375px frame);
   `tests/text.sh '#/route'` prints a page's visible text for proofreading.
   `tests/scroll_test.py` checks the scroll rules above (dropdown, tab, link, back button).

## GitHub Action (.github/workflows/rebuild.yml)

Runs daily 11:00 UTC, on push to main, and by hand; it runs tests/data_test.py, tests/route_test.py, tests/scroll_test.py, tests/live_test.py, tests/desktop_test.py, tests/extras_test.py and tests/gate_test.py before deploying. It checks out the private repo with a
read-only deploy key (secret BACKUP_DEPLOY_KEY) and downloads the new league from ESPN with no
cookies (the league is meant to be "viewable to public"), or with secrets ESPN_S2 / ESPN_SWID if
set. The download runs with `--strict --season-endpoint` (never ESPN's history address: for a past season it
returns end-of-season rosters in every week, and data_test.py fails a played game with no lineup); if it fails nothing is published (the saved copy is an old
snapshot and would roll the site back) and a "check" job fails the run so GitHub emails the owner
(daily, push and manual runs). A manual run with `use_saved` publishes from the saved copy anyway.
Pushes and game-day runs call route_test.py with `--quick` (one in 12 linked player-week pages);
the daily run and manual runs draw every page. It does not commit the fresh download back; snapshot the new league
into the private repo by hand (e.g. at season end).

Game days (September to January) it also runs every 30 minutes while NFL games are on, for live
scores, projections and odds; those runs publish only when the ESPN download worked, and never
raise the "check" failure.

## Rebuild locally

    python3 espn_league_backup.py 642523760 --seasons 2026
    python3 build_data.py data.json backups/league_1042925420_full backups/league_642523760_backup
    python3 build_site.py --unlocked && python3 tests/route_test.py && python3 tests/scroll_test.py

The old league's backup (in the private repo) is the only copy of that history if ESPN purges
it. Keep it safe and do not re-download over it.

## Site data notes

- Old league, two folders in the private repo:
  - `league_1042925420_backup/`: the first download (via ESPN's leagueHistory address). Every
    week holds the end-of-season roster, so it has no weekly lineups. Kept as the original copy.
  - `league_1042925420_full/`: pulled 2026-12-15 with `--season-endpoint --everything`. Real
    weekly lineups (verified: starters sum to every team's weekly score), box scores, the
    transaction log inside each week_NN.json (waivers, free agents, trade offers, declines,
    vetoes), league-scored stats for ~1,100 players, and the league activity feed
    (`league_feed_2026.json`: ESPN keeps a deleted league's feed under the year it was deleted).
    The site is built from this folder.
- ESPN's transaction log only comes week by week (scoringPeriodId) and only without a type
  filter. The communication (feed) endpoint 404s for past seasons.
- Adds/drops/trades on the site are worked out by diffing weekly rosters; ESPN fills
  acquisitionType/Date only in the newest files. Players who moved directly between two teams in
  the same week as a confirmed trade count as part of it.
- `players.json` per season is ESPN's public player list, used to name dropped draft picks.
- ESPN's player stats include the previous season too: always match `seasonId`.

## Notes

- 2024-2025: 4 playoff teams, two-week rounds. 2026: 6 playoff teams, one-week rounds.
- Games with an undecided winner are skipped, so an in-progress week does not appear.
