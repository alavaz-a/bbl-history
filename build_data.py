#!/usr/bin/env python3
"""Turn ESPN backup folders into one compact data.json for the history site.
Usage: python3 build_data.py OUT.json BACKUP_DIR [BACKUP_DIR ...]
Each BACKUP_DIR holds <season>/season.json and <season>/week_NN.json."""
import json, sys
from pathlib import Path
from collections import defaultdict

SITE_NAME = "BBL Fantasy Football"   # shown as the site title
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
BENCH = {20, 21}

def first_name(m):
    fn = (m.get("firstName") or "").strip()
    return fn[:1].upper() + fn[1:] if fn else m.get("displayName", "?")

def team_name(t):
    return (t.get("name") or f"{t.get('location','')} {t.get('nickname','')}").strip()

def load_season(folder):
    d = json.loads((folder / "season.json").read_text())
    year = d["seasonId"]
    members = {m["id"]: first_name(m) for m in d.get("members", [])}
    teams = {}
    for t in d["teams"]:
        owner = (t.get("owners") or ["?"])[0]
        rec = t.get("record", {}).get("overall", {})
        teams[t["id"]] = dict(id=t["id"], name=team_name(t), abbrev=t.get("abbrev"), owner=owner,
            w=rec.get("wins", 0), l=rec.get("losses", 0), t=rec.get("ties", 0),
            pf=round(rec.get("pointsFor", 0), 2), pa=round(rec.get("pointsAgainst", 0), 2),
            rank=t.get("rankCalculatedFinal") or None, seed=t.get("playoffSeed"))
    ss = d["settings"]["scheduleSettings"]
    reg_periods = ss["matchupPeriodCount"]
    playoff_teams = ss.get("playoffTeamCount", 0)
    games = []
    for m in d.get("schedule", []):
        h, a = m.get("home"), m.get("away")
        if not h or not a:
            continue
        if m.get("winner") in (None, "UNDECIDED"):
            continue
        games.append(dict(p=m["matchupPeriodId"], tier=m.get("playoffTierType", "NONE"),
            h=h["teamId"], a=a["teamId"], hs=round(h.get("totalPoints", 0), 2),
            as_=round(a.get("totalPoints", 0), 2), win=m["winner"]))
    # players + weekly performances from week files
    players, perfs = {}, []
    for wf in sorted(folder.glob("week_*.json")):
        w = json.loads(wf.read_text())
        wk = w.get("scoringPeriodId") or int(wf.stem.split("_")[1])
        wk = int(wf.stem.split("_")[1])
        for t in w.get("teams", []):
            for e in t.get("roster", {}).get("entries", []):
                pl = e.get("playerPoolEntry", {}).get("player", {})
                pid = pl.get("id")
                if pid is None: continue
                players[pid] = (pl.get("fullName", "?"), POS.get(pl.get("defaultPositionId"), ""))
                if e.get("lineupSlotId") in BENCH: continue
                for s in pl.get("stats", []):
                    if s.get("scoringPeriodId") == wk and s.get("statSourceId") == 0 and s.get("statSplitTypeId") == 1:
                        perfs.append(dict(y=year, wk=wk, team=t["id"], player=pl.get("fullName"),
                                          pos=POS.get(pl.get("defaultPositionId"), ""), pts=round(s.get("appliedTotal", 0), 2)))
    picks = []
    for p in d.get("draftDetail", {}).get("picks", []):
        nm, pos = players.get(p["playerId"], ("Unknown player", ""))
        picks.append(dict(r=p["roundId"], n=p["overallPickNumber"], team=p["teamId"], player=nm, pos=pos,
                          keeper=bool(p.get("keeper"))))
    import math
    rounds = math.ceil(math.log2(playoff_teams)) if playoff_teams > 1 else 0
    final_period = reg_periods + rounds
    reg_played = {g["p"] for g in games if g["tier"] == "NONE"}
    reg_done = bool(reg_played) and max(reg_played) >= reg_periods and \
        sum(1 for g in games if g["tier"] == "NONE" and g["p"] == reg_periods) >= len(teams) // 2
    ranked1 = [t["id"] for t in teams.values() if t["rank"] == 1]
    title_played = any(g["tier"] == "WINNERS_BRACKET" and g["p"] == final_period for g in games)
    champ = ranked1[0] if ranked1 and title_played else None
    if not champ and title_played:
        g = [g for g in games if g["tier"] == "WINNERS_BRACKET" and g["p"] == final_period][0]
        champ = g["h"] if g["win"] == "HOME" else g["a"]
    return dict(year=year, league=d["settings"]["name"], leagueId=d["id"], members=members,
                teams=list(teams.values()), regPeriods=reg_periods, playoffTeams=playoff_teams,
                games=games, picks=picks, champ=champ, finalPeriod=final_period, regDone=reg_done,
                topPerfs=sorted(perfs, key=lambda x: -x["pts"])[:15])

def main():
    out, dirs = sys.argv[1], sys.argv[2:]
    seasons, managers = [], {}
    for d in dirs:
        for folder in sorted(p for p in Path(d).iterdir() if p.is_dir() and (p / "season.json").exists()):
            s = load_season(folder)
            for gid, nm in s.pop("members").items():
                managers[gid] = nm
            seasons.append(s)
    seasons.sort(key=lambda s: s["year"])
    used = {t["owner"] for s in seasons for t in s["teams"]}
    managers = {g: n for g, n in managers.items() if g in used}
    # short stable ids so account GUIDs are not published
    ids = {g: f"m{i+1}" for i, g in enumerate(sorted(managers, key=lambda g: managers[g].lower()))}
    for s in seasons:
        for t in s["teams"]:
            t["owner"] = ids.get(t["owner"], "m0")
    data = dict(siteName=SITE_NAME, managers={ids[g]: n for g, n in managers.items()}, seasons=seasons)
    Path(out).write_text(json.dumps(data, separators=(",", ":")))
    print("seasons:", [s["year"] for s in seasons], "| managers:", len(managers), "| bytes:", Path(out).stat().st_size)

if __name__ == "__main__":
    main()
