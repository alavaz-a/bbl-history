#!/usr/bin/env python3
"""Turn ESPN backup folders into one compact data.json for the history site.
Usage: python3 build_data.py OUT.json BACKUP_DIR [BACKUP_DIR ...]
Each BACKUP_DIR holds <season>/season.json, <season>/week_NN.json and
optionally <season>/players.json (ESPN's public player list, for names).

Only first names of managers are published, and ESPN account IDs are replaced
by short ids (m1, m2...)."""
import datetime, json, math, sys
from pathlib import Path
from collections import defaultdict

SITE_NAME = "BBL Fantasy Football"   # shown as the site title
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST"}
SLOT = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 16: "D/ST", 17: "K", 20: "BE", 21: "IR"}
SLOT_ORDER = [0, 2, 4, 6, 23, 16, 17, 20, 21]
BENCH = {20, 21}
NFL = {0: "FA", 1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET",
       9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LAR", 15: "MIA", 16: "MIN",
       17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC",
       25: "SF", 26: "SEA", 27: "TB", 28: "WSH", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU"}

# Global player table: every player is published once as [name, pos, nfl team]
# and referred to everywhere else by its index in this list.
PLAYERS, PIDX = [], {}

def pidx(pid, info):
    """Index of a player in PLAYERS; info is (name, pos, nfl). Later seasons win."""
    name, pos, nfl = info
    if pid not in PIDX:
        PIDX[pid] = len(PLAYERS)
        PLAYERS.append([name, pos, nfl])
    elif name and name != "Unknown player":
        PLAYERS[PIDX[pid]] = [name, pos or PLAYERS[PIDX[pid]][1], nfl or PLAYERS[PIDX[pid]][2]]
    return PIDX[pid]

def first_name(m):
    fn = (m.get("firstName") or "").strip()
    return fn[:1].upper() + fn[1:] if fn else m.get("displayName", "?")

def team_name(t):
    return (t.get("name") or f"{t.get('location','')} {t.get('nickname','')}").strip()

def pinfo(pl):
    return (pl.get("fullName") or "Unknown player", POS.get(pl.get("defaultPositionId"), ""),
            NFL.get(pl.get("proTeamId"), ""))

def stat(pl, period, split, year):
    """Actual fantasy points: split 1 = one scoring period, split 0 = season total.
    ESPN also sends last season's numbers, so match the season too."""
    for s in pl.get("stats", []):
        if s.get("scoringPeriodId") == period and s.get("statSourceId") == 0 and \
                s.get("statSplitTypeId") == split and s.get("seasonId", year) == year:
            return round(s.get("appliedTotal", 0), 2)
    return None

def slot_key(e):
    s = e[1]
    return (SLOT_ORDER.index(s) if s in SLOT_ORDER else 99, -(e[2] or 0))

def load_season(folder):
    d = json.loads((folder / "season.json").read_text())
    year = d["seasonId"]
    members = {m["id"]: first_name(m) for m in d.get("members", [])}

    # player names: public list first, then anything seen on a roster
    names = {}
    pf = folder / "players.json"
    if pf.exists():
        for pl in json.loads(pf.read_text()):
            names[pl["id"]] = pinfo(pl)

    teams = {}
    for t in d["teams"]:
        owner = (t.get("owners") or ["?"])[0]
        rec = t.get("record", {}).get("overall", {})
        tc = t.get("transactionCounter") or {}
        teams[t["id"]] = dict(id=t["id"], name=team_name(t), abbrev=t.get("abbrev"), owner=owner,
            w=rec.get("wins", 0), l=rec.get("losses", 0), t=rec.get("ties", 0),
            pf=round(rec.get("pointsFor", 0), 2), pa=round(rec.get("pointsAgainst", 0), 2),
            rank=t.get("rankCalculatedFinal") or None, seed=t.get("playoffSeed"),
            tc=dict(adds=tc.get("acquisitions", 0), drops=tc.get("drops", 0), trades=tc.get("trades", 0),
                    moves=tc.get("moveToActive", 0), ir=tc.get("moveToIR", 0)))

    ss = d["settings"]["scheduleSettings"]
    reg_periods = ss["matchupPeriodCount"]
    playoff_teams = ss.get("playoffTeamCount", 0)
    period_weeks = {int(k): sorted(v) for k, v in ss.get("matchupPeriods", {}).items()}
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

    # weekly rosters
    weeks = {}
    for wf in sorted(folder.glob("week_*.json")):
        weeks[int(wf.stem.split("_")[1])] = json.loads(wf.read_text())
    season_pts = {}
    for wk, w in weeks.items():
        for t in w.get("teams", []):
            for e in t.get("roster", {}).get("entries", []):
                pl = e.get("playerPoolEntry", {}).get("player", {})
                if pl.get("id") is None: continue
                names[pl["id"]] = pinfo(pl)
                sp = stat(pl, 0, 0, year)
                if sp is not None: season_pts[pl["id"]] = sp

    done_periods = {g["p"] for g in games}
    done_weeks = sorted({wk for p in done_periods for wk in period_weeks.get(p, [p])})
    latest = d.get("status", {}).get("latestScoringPeriod") or max(weeks or [0])

    def roster_at(wk):
        """{teamId: [(playerId, slot, points that week, entry)]} from a week file."""
        out = {}
        for t in weeks.get(wk, {}).get("teams", []):
            out[t["id"]] = [(e["playerId"], e.get("lineupSlotId"),
                             stat(e.get("playerPoolEntry", {}).get("player", {}), wk, 1, year), e)
                            for e in t.get("roster", {}).get("entries", [])]
        return out

    # ESPN only returns real week-by-week lineups for some seasons; for others every
    # week file holds the end-of-season roster. Detect that by comparing weeks.
    sigs = {frozenset((tid, pid, sl) for tid, es in roster_at(wk).items() for pid, sl, _, _ in es)
            for wk in done_weeks if wk in weeks}
    real = len(sigs) > 1

    P = lambda pid: pidx(pid, names.get(pid, ("Unknown player", "", "")))
    lineups, perfs = {}, []
    if real:
        for wk in done_weeks:
            if wk not in weeks: continue
            lineups[wk] = {}
            for tid, es in roster_at(wk).items():
                rows = sorted(([P(pid), sl, pts] for pid, sl, pts, _ in es), key=slot_key)
                lineups[wk][tid] = rows
                for pid, sl, pts, _ in es:
                    if sl not in BENCH and pts is not None:
                        perfs.append(dict(y=year, wk=wk, team=tid, pi=P(pid), pts=pts))

    # current (or end-of-season) roster from the season summary
    rosters = {}
    for t in d["teams"]:
        es = t.get("roster", {}).get("entries", [])
        rosters[t["id"]] = sorted(([P(e["playerId"]), e.get("lineupSlotId"),
                                    season_pts.get(e["playerId"])] for e in es), key=slot_key)

    picks = []
    for p in d.get("draftDetail", {}).get("picks", []):
        picks.append(dict(r=p["roundId"], n=p["overallPickNumber"], team=p["teamId"], pi=P(p["playerId"]),
                          keeper=bool(p.get("keeper")), sp=season_pts.get(p["playerId"])))

    # adds, drops and trades, worked out from week-to-week roster changes
    moves, trades = [], []
    if real:
        # ESPN fills in how/when a player was acquired only in the newest files,
        # so collect that once and look it up for every week.
        acq = {}
        for w in list(weeks.values()) + [d]:
            for t in w.get("teams", []):
                for e in t.get("roster", {}).get("entries", []):
                    if e.get("acquisitionType"):
                        acq[(t["id"], e["playerId"])] = (e["acquisitionType"], e.get("acquisitionDate"))
        owner_prev = {p["playerId"]: p["teamId"] for p in d.get("draftDetail", {}).get("picks", [])}
        for wk in range(1, latest + 1):
            if wk not in weeks: break
            cur = {}
            for tid, es in roster_at(wk).items():
                for pid, _, _, _ in es:
                    cur[pid] = tid
            mv, tr = defaultdict(lambda: dict(add=[], drop=[], date=0)), defaultdict(lambda: defaultdict(list))
            direct = []   # players who went straight from one team to another
            for pid in set(owner_prev) | set(cur):
                a, b = owner_prev.get(pid), cur.get(pid)
                if a == b: continue
                how, when = acq.get((b, pid), (None, None))
                if a and b and how == "TRADE":
                    tr[frozenset((a, b))][b].append((P(pid), when or 0))
                    continue
                if a and b:
                    direct.append((a, b, pid))
                if a: mv[a]["drop"].append(P(pid))
                if b:
                    mv[b]["add"].append(P(pid))
                    if how == "ADD": mv[b]["date"] = max(mv[b]["date"], when or 0)
            # ESPN marks a trade only on the player's current team, so a traded player
            # who later moved on looks like a drop + add. Same week, same two teams as
            # a confirmed trade: count him in the trade.
            for a, b, pid in direct:
                if frozenset((a, b)) in tr:
                    tr[frozenset((a, b))][b].append((P(pid), 0))
                    mv[a]["drop"].remove(P(pid)); mv[b]["add"].remove(P(pid))
            for tid, m in mv.items():
                if not m["add"] and not m["drop"]: continue
                moves.append(dict(wk=wk, team=tid, add=m["add"], drop=m["drop"], date=m["date"] or None))
            for pair, sides in tr.items():
                date = max(dt for got in sides.values() for _, dt in got) or None
                trades.append(dict(wk=wk, date=date, sides={str(t): [pi for pi, _ in sides.get(t, [])] for t in pair}))
            owner_prev = cur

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
    slots = {SLOT[int(k)]: v for k, v in d["settings"]["rosterSettings"]["lineupSlotCounts"].items()
             if v and int(k) in SLOT}
    return dict(year=year, league=d["settings"]["name"], leagueId=d["id"], members=members,
                teams=list(teams.values()), regPeriods=reg_periods, playoffTeams=playoff_teams,
                periodWeeks={str(k): v for k, v in period_weeks.items()},
                games=games, picks=picks, champ=champ, finalPeriod=final_period, regDone=reg_done,
                realLineups=real, lineups=lineups,
                seasonPts={str(PIDX[pid]): v for pid, v in season_pts.items() if pid in PIDX}, rosters=rosters, moves=moves, trades=trades,
                slots=slots, topPerfs=sorted(perfs, key=lambda x: -x["pts"])[:25])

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
    data = dict(siteName=SITE_NAME, built=datetime.date.today().strftime("%b %d, %Y").replace(" 0", " "),
                managers={ids[g]: n for g, n in managers.items()},
                players=PLAYERS, seasons=seasons)
    Path(out).write_text(json.dumps(data, separators=(",", ":")))
    print("seasons:", [s["year"] for s in seasons], "| managers:", len(managers),
          "| players:", len(PLAYERS), "| bytes:", Path(out).stat().st_size)
    for s in seasons:
        print(f"  {s['year']}: real weekly lineups={s['realLineups']} weeks={len(s['lineups'])} "
              f"moves={len(s['moves'])} trades={len(s['trades'])} unknown picks="
              f"{sum(PLAYERS[p['pi']][0] == 'Unknown player' for p in s['picks'])}")

if __name__ == "__main__":
    main()
