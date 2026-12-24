#!/usr/bin/env python3
"""
Back up every reachable season of an ESPN fantasy football league to JSON files.
Version 2: tries both ESPN addresses per season, falls back to one view at a
time, and prints what ESPN answered so problems can be diagnosed.

Usage (Mac):
    pip3 install requests
    python3 espn_league_backup.py              (old league, 1042925420)
    python3 espn_league_backup.py 642523760    (any other league ID)

It asks for your two ESPN login cookies (espn_s2 and SWID). They are typed
locally, used only to talk to ESPN, and never saved to disk. If the environment
variables ESPN_S2 and ESPN_SWID are set, those are used instead of asking.
A league set to "viewable to public" on ESPN needs no cookies: press Enter at
both prompts (or, when not run from a terminal, it just tries without them).

Output: a folder  backups/league_<ID>_backup/  next to this script

Options:
    --seasons 2024 2025     only these seasons
    --season-endpoint       skip ESPN's leagueHistory address. For past seasons that
                            address only returns end-of-season rosters; the regular
                            season address can return real week-by-week lineups.
    --out DIR               save somewhere else (never over an existing backup)
    --everything            also save every extra ESPN offers: box scores for every
                            matchup and week, the full transaction log, the league
                            activity feed and message board, league-scored stats for
                            all NFL players, and every other season view

Example, pulling everything ESPN still has for the old league into a new folder:
    python3 espn_league_backup.py 1042925420 --seasons 2024 2025 --season-endpoint \
        --everything --out backups/league_1042925420_full
"""
import argparse
import datetime
import getpass
import json
import os
import sys
import time
from pathlib import Path

import requests

_ap = argparse.ArgumentParser(description="Back up an ESPN fantasy football league.")
_ap.add_argument("league_id", nargs="?", type=int, default=1042925420)
_ap.add_argument("--seasons", nargs="+", type=int)
_ap.add_argument("--season-endpoint", action="store_true")
_ap.add_argument("--out")
_ap.add_argument("--everything", action="store_true")
_ap.add_argument("--strict", action="store_true")   # exit with an error if the season summary or a started week could not be read
ARGS = _ap.parse_args()

LEAGUE_ID = ARGS.league_id
FIRST_SEASON = 2018          # seasons that don't exist are skipped
LAST_SEASON = datetime.date.today().year   # current season
SEASONS = ARGS.seasons or list(range(FIRST_SEASON, LAST_SEASON + 1))
MAX_WEEKS = 19
BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl"
HERE = Path(__file__).resolve().parent
OUT = Path(ARGS.out).resolve() if ARGS.out else HERE / "backups" / f"league_{LEAGUE_ID}_backup"
# The old league's backup may be the only copy left: never write over it.
PROTECTED = [HERE / "backups" / "league_1042925420_backup", HERE / "backups" / "league_1042925420_full"]

SEASON_VIEWS = [
    "mTeam", "mRoster", "mSettings", "mStandings", "mMatchupScore",
    "mDraftDetail", "mStatus", "mNav", "mTransactions2",
]
WEEK_VIEWS = ["mMatchup", "mMatchupScore", "mBoxscore", "mRoster", "mTransactions2"]


def endpoints(season):
    """Both places ESPN may keep a season, with the extra params each needs."""
    both = [
        ("history", f"{BASE}/leagueHistory/{LEAGUE_ID}", [("seasonId", season)]),
        ("season", f"{BASE}/seasons/{season}/segments/0/leagues/{LEAGUE_ID}", []),
    ]
    return both[1:] if ARGS.season_endpoint else both


def get(session, url, params, filt=None):
    """Return (data_or_None, status_text). filt becomes ESPN's x-fantasy-filter header."""
    status = "no response"
    headers = {"x-fantasy-filter": json.dumps(filt)} if filt else None
    for _ in range(3):
        try:
            r = session.get(url, params=params, headers=headers, timeout=90)
        except requests.RequestException as e:
            status = f"network error: {e}"
            time.sleep(2)
            continue
        status = str(r.status_code)
        if r.status_code == 200:
            try:
                data = r.json()
            except ValueError:
                return None, "200 but not JSON"
            if isinstance(data, list):       # leagueHistory wraps in a list
                data = data[0] if data else None
            return data, status
        if r.status_code in (400, 401, 403, 404):
            return None, status
        time.sleep(2)
    return None, status


def fetch(session, season, views, need, week=None, quiet=False, filt=None):
    """Try each endpoint; accept only a response that contains key `need`."""
    params = [("view", v) for v in views]
    if week is not None:
        params.append(("scoringPeriodId", week))
    for name, url, extra in endpoints(season):
        data, status = get(session, url, params + extra, filt)
        ok = bool(data) and bool(data.get(need))
        if not quiet:
            print(f"    {name} endpoint: {status}"
                  f"{'' if ok else ' (no usable data)'}")
        if ok:
            return data
    return None


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1))


EXTRA_VIEWS = ["mTeam", "mRoster", "mSettings", "mStandings", "mMatchup", "mMatchupScore",
               "mScoreboard", "mSchedule", "mBoxscore", "mDraftDetail", "mStatus", "mNav",
               "mTransactions2", "mPendingTransactions", "mLiveScoring", "mPositionalRatings",
               "mTopPerformers", "kona_game_state", "proTeamSchedules_wl"]


def has_box_rosters(data):
    return any(k in (m.get(side) or {}) for m in data.get("schedule", [])
               for side in ("home", "away") for k in ("rosterForCurrentScoringPeriod", "rosterForMatchupPeriod"))


def everything(session, season, folder, settings):
    """Every extra ESPN offers for one season, each in its own file."""
    report = {}

    # 1. each season view on its own, in case some only answer alone
    got = 0
    for view in EXTRA_VIEWS:
        part = fetch(session, season, [view], need="id", quiet=True)
        if part:
            save(folder / "views" / f"{view}.json", part); got += 1
        time.sleep(0.3)
    report["season views"] = f"{got} of {len(EXTRA_VIEWS)}"

    # 2. box scores: every matchup period, every scoring week inside it
    periods = {int(k): v for k, v in (settings.get("scheduleSettings", {}).get("matchupPeriods") or {}).items()}
    boxes = with_rosters = 0
    for p, wks in sorted(periods.items()):
        for wk in wks:
            data = fetch(session, season, ["mBoxscore", "mMatchupScore", "mRoster", "mTeam"], need="schedule",
                         week=wk, quiet=True, filt={"schedule": {"filterMatchupPeriodIds": {"value": [p]}}})
            if data:
                save(folder / "boxscores" / f"period_{p:02d}_week_{wk:02d}.json", data)
                boxes += 1; with_rosters += has_box_rosters(data)
            time.sleep(0.4)
    report["box scores"] = f"{boxes} saved, {with_rosters} with player lineups"

    # 3. the transaction log: ESPN only gives it week by week, and only without a
    #    type filter (waivers, free agents, trade offers/declines/vetoes, lineup moves)
    seen = set()
    for wk in range(1, MAX_WEEKS + 1):
        data = fetch(session, season, ["mTransactions2"], need="id", week=wk, quiet=True)
        if data and data.get("transactions"):
            save(folder / "transactions" / f"week_{wk:02d}.json", data)
            seen.update(t.get("id") for t in data["transactions"])
        time.sleep(0.3)
    report["transactions"] = f"{len(seen)} in the log"

    # 4. league activity feed and message board (paged)
    topics, status = feed(session, season)
    if topics:
        save(folder / "communication.json", {"topics": topics})
    report["activity + message board"] = f"{len(topics)} topics" + ("" if topics else f" (ESPN said {status})")
    return report, players_league(session, season, folder)


def feed(session, season):
    """All topics in a league's activity feed / message board for one season's address."""
    url = f"{BASE}/seasons/{season}/segments/0/leagues/{LEAGUE_ID}/communication/"
    topics, offset, status = {}, 0, ""
    while offset < 20000:
        data, status = get(session, url, [("view", "kona_league_communication")],
                           {"topics": {"limit": 100, "offset": offset,
                                       "sortMessageDate": {"sortPriority": 1, "sortAsc": False}}})
        page = (data or {}).get("topics") or []
        for t in page:
            topics[t.get("id")] = t
        if len(page) < 100:
            break
        offset += 100
        time.sleep(0.4)
    return list(topics.values()), status


def players_league(session, season, folder):
    """Every NFL player with this league's scoring (season totals) and ownership."""
    data = fetch(session, season, ["kona_player_info", "players_wl"], need="players", quiet=True,
                 filt={"players": {"limit": 5000, "sortPercOwned": {"sortPriority": 1, "sortAsc": False}}})
    if data: save(folder / "players_league.json", data)
    return f"{len((data or {}).get('players', []))} players"


def weekly_check(folder):
    """Do the saved weeks hold real weekly lineups, or the same roster every week?"""
    sigs = set()
    for wf in sorted(folder.glob("week_*.json")):
        w = json.loads(wf.read_text())
        sigs.add(frozenset((t["id"], e["playerId"], e.get("lineupSlotId"))
                           for t in w.get("teams", []) for e in t.get("roster", {}).get("entries", [])))
    return len(sigs) > 1


def main():
    if OUT in PROTECTED and any(OUT.glob("*/season.json")):
        sys.exit(f"{OUT} already holds the old league's backup, which may be the only copy.\n"
                 "Use --out to save into a new folder instead.")
    s2 = os.environ.get("ESPN_S2", "").strip()
    swid = os.environ.get("ESPN_SWID", "").strip()
    if (not s2 or not swid) and sys.stdin.isatty():
        print("Paste your ESPN cookies (input is hidden). Press Enter twice if the league is public.")
        s2 = getpass.getpass("espn_s2: ").strip()
        swid = getpass.getpass("SWID (with braces): ").strip()
    if not s2 or not swid:
        s2 = swid = ""
        print("No cookies given: trying as a public league.")

    session = requests.Session()
    if s2:
        session.cookies.set("espn_s2", s2)
        session.cookies.set("SWID", swid)
    session.headers["User-Agent"] = "Mozilla/5.0"

    found, reports, missing = [], {}, []
    for season in SEASONS:
        print(f"Season {season} ...")
        folder = OUT / str(season)

        # Does this season exist at all? (plain request, no views)
        basic = fetch(session, season, [], need="teams")
        if not basic:
            print("    nothing found")
            continue
        found.append(season)
        save(folder / "basic.json", basic)

        # Everything in one request if ESPN allows it...
        full = fetch(session, season, SEASON_VIEWS, need="teams", quiet=True)
        if full:
            save(folder / "season.json", full)
            print("    saved full season summary")
        else:
            # ...otherwise one view at a time.
            print("    combined request failed; saving views one by one")
            missing.append(f"{season} season summary")
            for view in SEASON_VIEWS:
                part = fetch(session, season, [view], need="id", quiet=True)
                if part:
                    save(folder / f"view_{view}.json", part)
                    print(f"      saved {view}")
                else:
                    print(f"      {view} not available")
                time.sleep(0.4)

        # Only weeks that have started (ESPN returns copies of the current roster for
        # future weeks); completed seasons report 19 or so, which covers everything.
        latest = ((full or basic).get("status") or {}).get("latestScoringPeriod") or MAX_WEEKS
        weeks = 0
        for week in range(1, min(MAX_WEEKS, latest) + 1):
            wk = fetch(session, season, WEEK_VIEWS, need="schedule",
                       week=week, quiet=True)
            if wk:
                save(folder / f"week_{week:02d}.json", wk)
                weeks += 1
            else:
                missing.append(f"{season} week {week}")
            time.sleep(0.4)          # be polite to ESPN
        print(f"    saved {weeks} weekly files")
        if weeks > 1:
            print("    weekly lineups: " + ("YES, they change week to week" if weekly_check(folder)
                                         else "NO, every week has the same roster"))

        if ARGS.everything:
            print("    fetching everything else (this takes a few minutes) ...")
            settings = (full or {}).get("settings") or {}
            if not settings and (folder / "view_mSettings.json").exists():
                settings = json.loads((folder / "view_mSettings.json").read_text()).get("settings", {})
            rep, pl = everything(session, season, folder, settings)
            rep["league-scored player stats"] = pl
            reports[season] = rep
            for k, v in reports[season].items():
                print(f"      {k}: {v}")

        # Names of every NFL player that season (public, no cookies needed), so
        # draft picks dropped before season end still have a name.
        try:
            r = requests.get(f"{BASE}/seasons/{season}/players", params={"view": "players_wl"},
                             headers={"User-Agent": "Mozilla/5.0",
                                      "x-fantasy-filter": '{"filterActive":null}'}, timeout=60)
            if r.status_code == 200 and isinstance(r.json(), list):
                save(folder / "players.json", r.json())
                print("    saved player names")
        except (requests.RequestException, ValueError) as e:
            print(f"    player names not saved: {e}")

    if not found:
        sys.exit("No seasons could be downloaded. If the league is private, ESPN needs "
                 "your cookies (or they have expired).")

    if ARGS.everything:
        # A league's feed often lives only under its newest year (for a deleted
        # league, the year it was deleted), so also save that one.
        for year in range(LAST_SEASON, LAST_SEASON - 2, -1):
            topics, _ = feed(session, year)
            if topics:
                save(OUT / f"league_feed_{year}.json", {"topics": topics})
                print(f"League activity feed saved from {year}: {len(topics)} topics")
                break

    print(f"\nDone. Seasons saved: {found} -> {OUT}")
    if ARGS.strict and missing:
        # the site must not be rebuilt from a mix of fresh and old files
        sys.exit("Incomplete download, missing: " + ", ".join(missing))
    for season, rep in reports.items():
        print(f"  {season}: " + "; ".join(f"{k}: {v}" for k, v in rep.items()))


if __name__ == "__main__":
    main()
