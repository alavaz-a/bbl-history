#!/usr/bin/env python3
"""Each week's top scorers in a league's own scoring, so the site can list free agents too.

    python3 fetch_free_agents.py [LEAGUE_ID] [--season YEAR] [--all]

Writes free_agents/<season>/fa_NN.json: the 300 highest scorers of NFL week NN as
[espn player id, name, position id, pro team id, points, projection, {stat id: value}].
Only public NFL numbers, no league members, so these files live in this (public) repo.
build_data.py drops the players who were on a league roster that week and keeps the top 150.

A finished week never changes, so weeks already saved are skipped; the week in play and the one
before it (stat corrections) are always read again. --all reads every week again.
The league must be viewable to the public, or cookies in env ESPN_S2 / ESPN_SWID (never in a file).
ESPN only answers for a league that still exists: the old league (2024-2025) cannot be read.
"""
import argparse, datetime, json, os, sys, time
from pathlib import Path
import requests

BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl"
HERE = Path(__file__).resolve().parent
KEEP = ["3", "4", "20", "24", "25", "53", "42", "43", "72", "83", "84", "86", "87", "99", "95", "96", "105", "120"]   # what the stat line shows
LIMIT = 300


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("league_id", nargs="?", type=int, default=642523760)
    ap.add_argument("--season", type=int)
    ap.add_argument("--all", action="store_true")
    a = ap.parse_args()
    today = datetime.date.today()
    season = a.season or (today.year if today.month >= 8 else today.year - 1)   # a season runs September to January
    s = requests.Session()
    s.headers["User-Agent"] = "Mozilla/5.0"
    s2, swid = os.environ.get("ESPN_S2", "").strip(), os.environ.get("ESPN_SWID", "").strip()
    if s2 and swid:
        s.cookies.update({"espn_s2": s2, "SWID": swid})
    url = f"{BASE}/seasons/{season}/segments/0/leagues/{a.league_id}"
    r = s.get(url, params={"view": "mStatus"}, timeout=60)
    if r.status_code != 200:
        sys.exit(f"ESPN answered {r.status_code} for season {season}: nothing saved.")
    st = r.json().get("status", {})
    latest = min(st.get("latestScoringPeriod") or 0, st.get("finalScoringPeriod") or 18)
    out = HERE / "free_agents" / str(season)
    out.mkdir(parents=True, exist_ok=True)
    saved = 0
    for wk in range(1, latest + 1):
        f = out / f"fa_{wk:02d}.json"
        if f.exists() and wk < latest - 1 and not a.all:
            continue
        filt = {"players": {"limit": LIMIT, "sortAppliedStatTotalForScoringPeriodId": {"sortAsc": False, "sortPriority": 1, "value": wk},
                            "filterStatsForCurrentSeasonScoringPeriodId": {"value": [wk]}}}
        r = s.get(url, params={"view": "kona_player_info", "scoringPeriodId": wk}, headers={"x-fantasy-filter": json.dumps(filt)}, timeout=90)
        if r.status_code != 200:
            print(f"  week {wk}: ESPN answered {r.status_code}, kept what was saved")
            continue
        rows = []
        for e in r.json().get("players", []):
            pl = e.get("player") or {}
            ent = {x.get("statSourceId"): x for x in pl.get("stats", [])
                   if x.get("scoringPeriodId") == wk and x.get("statSplitTypeId") == 1 and x.get("seasonId") == season}
            act, proj = ent.get(0), ent.get(1)
            if not act or pl.get("id") is None:
                continue
            stats = {k: round(v, 1) for k, v in (act.get("stats") or {}).items() if k in KEEP and v}
            rows.append([pl["id"], pl.get("fullName") or "", pl.get("defaultPositionId"), pl.get("proTeamId"),
                         round(act.get("appliedTotal") or 0, 2), round(proj["appliedTotal"], 2) if proj and proj.get("appliedTotal") is not None else None, stats])
        if rows:
            f.write_text(json.dumps(rows, separators=(",", ":")))
            saved += 1
        time.sleep(0.4)   # be polite to ESPN
    print(f"free agents: season {season}, weeks read {saved}, through week {latest} -> {out}")


if __name__ == "__main__":
    main()
