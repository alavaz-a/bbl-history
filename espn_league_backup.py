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
"""
import datetime
import getpass
import json
import os
import sys
import time
from pathlib import Path

import requests

LEAGUE_ID = int(sys.argv[1]) if len(sys.argv) > 1 else 1042925420
FIRST_SEASON = 2018          # seasons that don't exist are skipped
LAST_SEASON = datetime.date.today().year   # current season
MAX_WEEKS = 19
BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl"
OUT = Path(__file__).resolve().parent / "backups" / f"league_{LEAGUE_ID}_backup"

SEASON_VIEWS = [
    "mTeam", "mRoster", "mSettings", "mStandings", "mMatchupScore",
    "mDraftDetail", "mStatus", "mNav", "mTransactions2",
]
WEEK_VIEWS = ["mMatchup", "mMatchupScore", "mBoxscore", "mRoster", "mTransactions2"]


def endpoints(season):
    """Both places ESPN may keep a season, with the extra params each needs."""
    return [
        ("history", f"{BASE}/leagueHistory/{LEAGUE_ID}", [("seasonId", season)]),
        ("season", f"{BASE}/seasons/{season}/segments/0/leagues/{LEAGUE_ID}", []),
    ]


def get(session, url, params):
    """Return (data_or_None, status_text)."""
    status = "no response"
    for _ in range(3):
        try:
            r = session.get(url, params=params, timeout=30)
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


def fetch(session, season, views, need, week=None, quiet=False):
    """Try each endpoint; accept only a response that contains key `need`."""
    params = [("view", v) for v in views]
    if week is not None:
        params.append(("scoringPeriodId", week))
    for name, url, extra in endpoints(season):
        data, status = get(session, url, params + extra)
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


def main():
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

    found = []
    for season in range(FIRST_SEASON, LAST_SEASON + 1):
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
            for view in SEASON_VIEWS:
                part = fetch(session, season, [view], need="id", quiet=True)
                if part:
                    save(folder / f"view_{view}.json", part)
                    print(f"      saved {view}")
                else:
                    print(f"      {view} not available")
                time.sleep(0.4)

        weeks = 0
        for week in range(1, MAX_WEEKS + 1):
            wk = fetch(session, season, WEEK_VIEWS, need="schedule",
                       week=week, quiet=True)
            if wk:
                save(folder / f"week_{week:02d}.json", wk)
                weeks += 1
            time.sleep(0.4)          # be polite to ESPN
        print(f"    saved {weeks} weekly files")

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

    print(f"\nDone. Seasons saved: {found} -> {OUT}")


if __name__ == "__main__":
    main()
