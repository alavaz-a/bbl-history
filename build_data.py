#!/usr/bin/env python3
"""Turn ESPN backup folders into one compact data.json for the history site.
Usage: python3 build_data.py OUT.json BACKUP_DIR [BACKUP_DIR ...]
Each BACKUP_DIR holds <season>/season.json, <season>/week_NN.json and
optionally <season>/players.json (ESPN's public player list, for names).

Only first names of managers are published, and ESPN account IDs are replaced
by short ids (m1, m2...)."""
import datetime, hashlib, json, math, os, re, sys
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

# custom team logos saved by fetch_logos.py: {url: file name in backups/logos, "" = dead link}
_LOGOS_F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backups", "logos", "index.json")
LOGOS = json.load(open(_LOGOS_F)) if os.path.isfile(_LOGOS_F) else {}


def local_logo(url):
    if url in LOGOS:
        return "logos/" + LOGOS[url] if LOGOS[url] else None
    return url

# ---- each team's color, taken from its logo (team headers, matchups, charts)
_COLORS = {}
def _vivid(rgb):
    """Lift a color until it reads on the near-black pages: at least middling lightness, kept hue."""
    import colorsys
    h, l, sat = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    l = min(max(l, 0.55), 0.72); sat = max(sat, 0.45) if sat > 0.12 else sat
    return "#%02x%02x%02x" % tuple(round(c * 255) for c in colorsys.hls_to_rgb(h, l, sat))
def _score(rgb):
    """How much a color looks like 'the' color of a logo: saturated and not too dark or pale."""
    import colorsys
    h, l, sat = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    return sat * (1 - abs(l - 0.5) * 1.4)
def _weight(rgb):
    """Pixel weight for photo logos: strong colors count most; skin-like tones (faces fill most
    photo logos) count little, so a shirt, cap or crown sets the team color."""
    import colorsys
    h, l, sat = colorsys.rgb_to_hls(*(c / 255 for c in rgb))
    skin = 0.0 <= h <= 0.11 and 0.12 <= sat <= 0.62 and 0.25 <= l <= 0.8
    return (sat * (1 - abs(l - 0.5) * 0.9)) ** 2 * (0.12 if skin else 1.0)
SILVER = "#c3cbc6"   # logos with no real color (black and white art)
# Photo logos are ambiguous to measure (faces, backgrounds), so these were picked by eye from each
# picture, 2026-12-20. Keys are the saved file names in backups/logos; new logos are measured.
LOGO_COLORS = {
    "ed94468adc42.jpg": "#f2742b",   # SkCTEbo: orange hoodie
    "a426cf9627e0.jpg": "#e3c25a",   # Tel Aviv Shylocks: gold crown
    "799c88b66cd0.jpg": "#f0603a",   # Bustin Cider: orange-red shirt
    "0f97a8805d31.jpg": "#5b82d8",   # G's spot: navy shirt, lifted
    "4c9eee595b0b.jpg": "#d6b77a",   # Chimpin' ain't easy: tan cowboy hat
    "9b97bc72f9fa.jpg": "#e0383b",   # FREAKO NICO: Texans red
    "c9190af9b197.jpg": "#e0383b",   # Strouds Angels: Texans red
    "a3cee0468198.jpg": "#4f63dc",   # Vice President Trump: blue suit and tie
    "aebdd41f858c.jpg": SILVER,      # Najeesaki Hiroshimas / Jahmyroshima: black-and-white cloud
    # ESPN stock art the owner wanted in a different color than its strongest one
    "https://g.espncdn.com/lm-static/logo-packs/ffl/CreepShow-ToddDetwiler/CreepShow-07b.svg": "#4cc95e",   # Illegal Aliens: green (owner: "aliens"; the logo alien is too yellow)
}
def logo_color(logo):
    """The main color of a team logo (hex), or None. SVG stock art: its most colorful fill.
    Image files: the most common colorful shade among the pixels (white, black and grays ignored)."""
    if not logo:
        return None
    if logo in _COLORS:
        return _COLORS[logo]
    if logo in LOGO_COLORS:
        return LOGO_COLORS[logo]
    if logo.startswith("logos/") and logo[6:] in LOGO_COLORS:
        return LOGO_COLORS[logo[6:]]
    col = None
    try:
        if logo.endswith(".svg"):
            import requests
            svg = requests.get(logo, timeout=20).text
            fills = re.findall(r'(?:fill|stop-color)[:=]"?\s*#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b', svg)
            hex6 = lambda f: "".join(ch * 2 for ch in f) if len(f) == 3 else f
            rgbs = [tuple(int(hex6(f)[i:i + 2], 16) for i in (0, 2, 4)) for f in fills]
            rgbs = [c for c in rgbs if _score(c) > 0.12]
            if rgbs:
                col = _vivid(max(rgbs, key=_score))
        else:
            from PIL import Image
            path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backups", logo) if logo.startswith("logos/") else None
            if path and os.path.exists(path):
                im = Image.open(path).convert("RGB").resize((64, 64))
                buckets = {}
                for c in im.getdata():
                    if _weight(c) < 0.01:
                        continue   # whites, blacks and grays say little about a logo's color
                    k = tuple(v // 24 for v in c)
                    b = buckets.setdefault(k, [0, 0, 0, 0]); b[0] += 1; b[1] += c[0]; b[2] += c[1]; b[3] += c[2]
                if buckets:
                    k, b = max(buckets.items(), key=lambda kv: kv[1][0] * _weight(tuple(v * 24 + 12 for v in kv[0])))
                    if b[0] >= 16:   # at least ~0.4% of the picture
                        col = _vivid((b[1] // b[0], b[2] // b[0], b[3] // b[0]))
    except Exception as e:
        print("  logo color: could not read", logo[:60], e)
    if col is None and logo.startswith("logos/"):
        col = SILVER   # a picture with no strong color: neutral silver
    _COLORS[logo] = col
    return col

def pidx(pid, info):
    """Index of a player in PLAYERS; info is (name, pos, nfl). Later seasons win."""
    name, pos, nfl = info
    if pid not in PIDX:
        PIDX[pid] = len(PLAYERS)
        PLAYERS.append([name, pos, nfl, pid])
    elif name and name != "Unknown player":
        PLAYERS[PIDX[pid]] = [name, pos or PLAYERS[PIDX[pid]][1], nfl or PLAYERS[PIDX[pid]][2], pid]
    return PIDX[pid]

def first_name(m):
    fn = (m.get("firstName") or "").strip()
    return fn[:1].upper() + fn[1:] if fn else "Manager"   # never the ESPN username (displayName): only first names are published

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

# Real NFL stats shown in box scores (ESPN stat ids; checked against fantasy points)
# stat id, label for 1, label for more (written out, not abbreviated: the owner's request)
LINE = [("3", "passing yard", "passing yards"), ("4", "passing touchdown", "passing touchdowns"), ("20", "interception", "interceptions"),
        ("24", "rushing yard", "rushing yards"), ("25", "rushing touchdown", "rushing touchdowns"), ("53", "catch", "catches"),
        ("42", "receiving yard", "receiving yards"), ("43", "receiving touchdown", "receiving touchdowns"), ("72", "fumble lost", "fumbles lost")]
def _lab(v, one, many):
    v = int(v) if float(v).is_integer() else round(v, 1)
    return f"{v} {one if v == 1 else many}"
STARTER_STATS = {}   # (year, week, teamId, player index) -> {stat id: value}, for records

def week_stat(pl, period, year, source):
    """ESPN's stat entry for one scoring period: source 0 = actual, 1 = projected."""
    for s in pl.get("stats", []):
        if s.get("scoringPeriodId") == period and s.get("statSourceId") == source and \
                s.get("statSplitTypeId") == 1 and s.get("seasonId", year) == year:
            return s
    return None

def line_of(st, pos=""):
    """Short ESPN-style box-score line for lineups: "257 YDS, 2 TD, INT", "7 REC, 84 YDS, TD",
    "1/1 FG, 1/1 XP", "2 SACK, INT, 32 PA". A count of 1 shows just the label (owner's request:
    short lines in lineups; the full names are in the player page's points breakdown)."""
    st = st or {}
    n = lambda k: float(st.get(k) or 0)
    c = lambda v, lab: "" if not round(v) else (lab if round(v) == 1 else f"{int(round(v))} {lab}")
    if pos == "K" and (st.get("84") or st.get("87")):
        return f"{int(n('83'))}/{int(n('84'))} FG, {int(n('86'))}/{int(n('87'))} XP"
    if pos == "D/ST" and st:
        parts = [c(n("99"), "SACK"), c(n("95"), "INT"), c(n("96"), "FR"), c(n("105"), "TD")]
        if "120" in st:
            parts.append(f"{int(n('120'))} PA")
        return ", ".join(p.replace(" ", "\u00a0") for p in parts if p)
    if pos == "QB":
        parts = [f"{int(n('3'))} YDS" if n("3") else "", c(n("4"), "TD"), c(n("20"), "INT"),
                 f"{int(n('24'))} RUSH YDS" if abs(n("24")) >= 10 else "", c(n("25"), "RUSH TD"), c(n("72"), "FUM")]
    else:
        yds = n("24") + n("42")
        parts = [f"{int(n('53'))} REC" if n("53") else "", f"{int(yds)} YDS" if yds else "", c(n("25") + n("43"), "TD"), c(n("72"), "FUM")]
    return ", ".join(p.replace(" ", "\u00a0") for p in parts if p)   # a number never splits from its label

def breakdown(act):
    """Points by scoring category for one player-week: [[stat id, how many, points], ...]
    (ESPN's appliedStats; categories worth 0 points left out). Shown on player pages."""
    if not act or not act.get("appliedStats"):
        return None
    st = act.get("stats") or {}
    out = [[int(k), round(st.get(k, 0), 2), round(v, 2)] for k, v in act["appliedStats"].items() if round(v, 2)]
    return out or None

# ESPN stat ids kept for player pages (season totals): games, passing, rushing, receiving, fumbles, kicking, D/ST
NFL_STATS = ["210", "0", "1", "3", "4", "20", "23", "24", "25", "58", "53", "42", "43", "68", "72", "19", "26", "44",
             "83", "84", "86", "87", "99", "95", "96", "105", "120"]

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
            rank=t.get("rankCalculatedFinal") or None, seed=t.get("playoffSeed"), logo=local_logo(t.get("logo")), color=logo_color(local_logo(t.get("logo"))),
            tc=dict(adds=tc.get("acquisitions", 0), drops=tc.get("drops", 0), trades=tc.get("trades", 0),
                    moves=tc.get("moveToActive", 0), ir=tc.get("moveToIR", 0)))

    ss = d["settings"]["scheduleSettings"]
    reg_periods = ss["matchupPeriodCount"]
    playoff_teams = ss.get("playoffTeamCount", 0)
    period_weeks = {int(k): sorted(v) for k, v in ss.get("matchupPeriods", {}).items()}
    games, upcoming = [], []
    for m in d.get("schedule", []):
        h, a = m.get("home"), m.get("away")
        if not h or not a:
            continue
        if m.get("winner") in (None, "UNDECIDED"):
            # ESPN's projected score for each side's current lineup (present for the week in play)
            proj = lambda x: round(x["totalProjectedPointsLive"], 2) if x.get("totalProjectedPointsLive") else None
            # points so far while the games are being played (0 before kickoff)
            live = lambda x: round(x["totalPointsLive"], 2) if x.get("totalPointsLive") else None
            upcoming.append(dict(p=m["matchupPeriodId"], tier=m.get("playoffTierType", "NONE"),
                                 h=h["teamId"], a=a["teamId"], hp=proj(h), ap=proj(a), hl=live(h), al=live(a)))
            continue
        games.append(dict(p=m["matchupPeriodId"], tier=m.get("playoffTierType", "NONE"),
            h=h["teamId"], a=a["teamId"], hs=round(h.get("totalPoints", 0), 2),
            as_=round(a.get("totalPoints", 0), 2), win=m["winner"]))

    # weekly rosters
    # A season in progress: files for weeks that have not started are left over from an earlier download
    # (ESPN answers a future week with a copy of the roster of the day it was asked) and are never
    # refreshed, so their season totals would overwrite today's. Read only the weeks that have begun.
    last_wk = d.get("status", {}).get("latestScoringPeriod")
    weeks = {}
    for wf in sorted(folder.glob("week_*.json")):
        n = int(wf.stem.split("_")[1])
        if last_wk and n > last_wk: continue
        weeks[n] = json.loads(wf.read_text())
    season_pts = {}
    for wk, w in weeks.items():
        for t in w.get("teams", []):
            for e in t.get("roster", {}).get("entries", []):
                pl = e.get("playerPoolEntry", {}).get("player", {})
                if pl.get("id") is None: continue
                names[pl["id"]] = pinfo(pl)
                sp = stat(pl, 0, 0, year)
                if sp is not None: season_pts[pl["id"]] = sp

    # season totals for players never on a roster file (dropped before week 1, etc.)
    plf = folder / "players_league.json"
    if plf.exists():
        for e in json.loads(plf.read_text()).get("players", []):
            pl = e.get("player", {})
            if pl.get("id") is not None and pl["id"] not in season_pts:
                sp = stat(pl, 0, 0, year)
                if sp is not None:
                    season_pts[pl["id"]] = sp
                names.setdefault(pl["id"], pinfo(pl))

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
    real = len(sigs) > 1 or len([wk for wk in done_weeks if wk in weeks]) <= 1   # 0 or 1 finished week: nothing to compare yet

    P = lambda pid: pidx(pid, names.get(pid, ("Unknown player", "", "")))
    lineups, perfs = {}, []
    if real:
        wk_period = {wk: p for p, wks in period_weeks.items() for wk in wks}
        playing = defaultdict(set)
        for g in games:
            playing[g["p"]].update((g["h"], g["a"]))
        for wk in done_weeks:
            if wk not in weeks: continue
            lineups[wk] = {}
            for tid, es in roster_at(wk).items():
                if tid not in playing[wk_period.get(wk, wk)]:
                    continue   # playoff bye: the team had no game, so nobody "started"
                rows = []
                for pid, sl, pts, e in es:
                    pl = e.get("playerPoolEntry", {}).get("player", {})
                    act, proj = week_stat(pl, wk, year, 0), week_stat(pl, wk, year, 1)
                    rows.append([P(pid), sl, pts, round(proj["appliedTotal"], 2) if proj else None,
                                 line_of(act and act.get("stats"), names.get(pid, ("", "", ""))[1]), breakdown(act)])
                    if sl not in BENCH and act:
                        # also kept for records: 83 = field goals made, 105 = D/ST touchdowns
                        STARTER_STATS[(year, wk, tid, P(pid))] = {k: v for k, v in act.get("stats", {}).items()
                                                                  if k in {x[0] for x in LINE} or k in ("83", "105")}
                rows.sort(key=slot_key)
                lineups[wk][tid] = rows
                for pid, sl, pts, _ in es:
                    if sl not in BENCH and pts is not None:
                        perfs.append(dict(y=year, wk=wk, team=tid, pi=P(pid), pts=pts))

    # lineups as set for the next games (the week in play), with ESPN's projection per player
    preview = {}
    if upcoming and real:
        next_p = min(u["p"] for u in upcoming)
        for wk in period_weeks.get(next_p, [next_p]):
            if wk not in weeks:
                continue
            preview[wk] = {}
            for tid, es in roster_at(wk).items():
                rows = []
                for pid, sl, pts, e in es:
                    pl = e.get("playerPoolEntry", {}).get("player", {})
                    act, proj = week_stat(pl, wk, year, 0), week_stat(pl, wk, year, 1)
                    rows.append([P(pid), sl, pts, round(proj["appliedTotal"], 2) if proj else None,
                                 line_of(act and act.get("stats"), names.get(pid, ("", "", ""))[1]), breakdown(act)])
                rows.sort(key=slot_key)
                preview[wk][tid] = rows

    # current (or end-of-season) roster from the season summary
    rosters = {}
    for t in d["teams"]:
        es = t.get("roster", {}).get("entries", [])
        rosters[t["id"]] = sorted(([P(e["playerId"]), e.get("lineupSlotId"),
                                    season_pts.get(e["playerId"])] for e in es), key=slot_key)

    picks = []
    for p in d.get("draftDetail", {}).get("picks", []):
        picks.append(dict(r=p["roundId"], n=p["overallPickNumber"], team=p["teamId"], pi=P(p["playerId"]),
                          keeper=bool(p.get("keeper")), sp=season_pts.get(p["playerId"]),
                          auto=bool(p.get("autoDraftTypeId"))))
    # ESPN extras per team: home/away record, streak, waiver order, ESPN's projected ranks,
    # playoff clinch status, trade block and stat totals of started players
    for t in d["teams"]:
        r = t.get("record", {})
        side = lambda k: [r.get(k, {}).get("wins", 0), r.get(k, {}).get("losses", 0), r.get(k, {}).get("ties", 0)]
        ov = r.get("overall", {})
        teams[t["id"]]["x"] = dict(
            home=side("home"), away=side("away"),
            streak=[ov.get("streakType"), ov.get("streakLength", 0)],
            waiver=t.get("waiverRank"), proj0=t.get("draftDayProjectedRank") or None,
            proj=t.get("currentProjectedRank") or None, clinch=t.get("playoffClinchType"),
            # ESPN's own simulation: chance of making the playoffs and most likely final record
            sim=(lambda c: dict(po=round(100 * c["playoffPct"], 1), w=(c.get("modeRecord") or {}).get("wins"),
                                l=(c.get("modeRecord") or {}).get("losses")) if c and c.get("playoffPct") is not None else None)(t.get("currentSimulationResults")),
            # trade block: only players still on this team's roster
            block=[P(int(pid)) for pid, v in ((t.get("tradeBlock") or {}).get("players") or {}).items()
                   if v == "ON_THE_BLOCK" and int(pid) in
                   {e["playerId"] for e in t.get("roster", {}).get("entries", [])}],
            stats={k: round(v, 1) for k, v in (t.get("valuesByStat") or {}).items() if v})

    # ESPN's snapshot of each rostered player at the time of the download: injury status,
    # % of ESPN leagues that roster and start him, average draft position, ESPN's season rank
    espn = {}
    for t in d["teams"]:
        for e in t.get("roster", {}).get("entries", []):
            ppe = e.get("playerPoolEntry", {}); pl = ppe.get("player", {}); own = pl.get("ownership") or {}
            rt = (ppe.get("ratings") or {}).get("0") or {}
            espn[str(P(e["playerId"]))] = [pl.get("injuryStatus") or e.get("injuryStatus"),
                                           round(own["percentOwned"], 1) if own.get("percentOwned") is not None else None,
                                           round(own["percentStarted"], 1) if own.get("percentStarted") is not None else None,
                                           round(own["averageDraftPosition"], 1) if own.get("averageDraftPosition") else None,
                                           rt.get("positionalRanking") or None, rt.get("totalRanking") or None]

    # ESPN's NFL season totals for every player who was on a league roster that season (the whole NFL
    # season, not only his weeks in the league): attempts, targets, touchdowns, fumbles... Player pages.
    nfl = {}
    for wk in sorted(weeks):
        for t in weeks[wk].get("teams", []):
            for e in t.get("roster", {}).get("entries", []):
                pl = e.get("playerPoolEntry", {}).get("player", {})
                tot = next((x for x in pl.get("stats", []) if x.get("seasonId") == year and x.get("statSourceId") == 0
                            and x.get("statSplitTypeId") == 0 and x.get("scoringPeriodId") == 0), None)
                if tot and tot.get("stats"):
                    row = {k: round(tot["stats"][k], 1) for k in NFL_STATS if tot["stats"].get(k)}
                    if row:
                        nfl[str(P(e["playerId"]))] = row

    # Free agents (fetch_free_agents.py): each week's top scorers in this league's scoring who were on no
    # roster that week, best 150. [name, pos, NFL team, ESPN id, points, projection, stat line, player index or None]
    fa = {}
    fdir = Path(__file__).resolve().parent / "free_agents" / str(year)
    for wk in sorted(weeks):
        ff = fdir / f"fa_{wk:02d}.json"
        if not ff.exists(): continue
        taken = {r[0] for rows in roster_at(wk).values() for r in rows}
        free = [r for r in json.loads(ff.read_text()) if r[0] not in taken and r[4] > 0]
        free.sort(key=lambda r: -r[4])
        fa[wk] = [[r[1], POS.get(r[2], ""), NFL.get(r[3], ""), r[0], r[4], r[5], line_of(r[6], POS.get(r[2], "")), PIDX.get(r[0])] for r in free[:150]]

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

    # ESPN's own transaction log (inside each week file): exact dates, waiver vs free agent,
    # trade offers, declines and veto votes, failed waiver claims
    log = {}
    for w in weeks.values():
        for t in w.get("transactions") or []:
            log[t["id"]] = t
    tx, offers = [], defaultdict(lambda: dict(sent=0, declined=0, vetoes=0, failed=0))
    for t in sorted(log.values(), key=lambda t: t.get("processDate") or t.get("proposedDate") or 0):
        typ, st = t.get("type"), t.get("status")
        if typ in ("FREEAGENT", "WAIVER") and st == "EXECUTED":
            items = t.get("items") or []
            tx.append(dict(d=t.get("processDate") or t.get("proposedDate"), wk=t.get("scoringPeriodId"),
                           k="W" if typ == "WAIVER" else "F", team=t.get("teamId"),
                           add=[P(i["playerId"]) for i in items if i.get("type") == "ADD"],
                           drop=[P(i["playerId"]) for i in items if i.get("type") == "DROP"]))
        elif typ == "WAIVER" and str(st).startswith("FAILED"):
            offers[t.get("teamId")]["failed"] += 1
        elif typ == "TRADE_PROPOSAL":
            offers[t.get("teamId")]["sent"] += 1
        elif typ == "TRADE_DECLINE":
            offers[t.get("teamId")]["declined"] += 1
        elif typ == "TRADE_VETO":
            offers[t.get("teamId")]["vetoes"] += 1
    pre_rank = {}
    for w in [weeks.get(1, {}), d]:
        for t in w.get("teams", []):
            for e in t.get("roster", {}).get("entries", []):
                r = ((e.get("playerPoolEntry", {}).get("player", {}).get("draftRanksByRankType") or {})
                     .get("PPR") or {}).get("rank")
                if r and e["playerId"] not in pre_rank:
                    pre_rank[e["playerId"]] = r
    plf = folder / "players_league.json"
    if plf.exists():
        for e in json.loads(plf.read_text()).get("players", []):
            r = ((e.get("player", {}).get("draftRanksByRankType") or {}).get("PPR") or {}).get("rank")
            if r: pre_rank.setdefault(e["id"], r)

    rounds = math.ceil(math.log2(playoff_teams)) if playoff_teams > 1 else 0
    final_period = reg_periods + rounds
    reg_played = {g["p"] for g in games if g["tier"] == "NONE"}
    reg_done = bool(reg_played) and max(reg_played) >= reg_periods and \
        sum(1 for g in games if g["tier"] == "NONE" and g["p"] == reg_periods) >= len(teams) // 2
    ranked1 = [t["id"] for t in teams.values() if t["rank"] == 1]
    title_played = any(g["tier"] == "WINNERS_BRACKET" and g["p"] == final_period for g in games)
    # A season counts as finished only once ESPN has filled in the final ranks: every page that
    # shows places (2nd, 3rd, last) needs them. Until then the bracket still shows the final's result.
    champ = ranked1[0] if ranked1 and title_played and all(t["rank"] for t in teams.values()) else None
    slots = {SLOT[int(k)]: v for k, v in d["settings"]["rosterSettings"]["lineupSlotCounts"].items()
             if v and int(k) in SLOT}
    st_ = d["settings"]; sc_ = st_["scoringSettings"]; aq = st_["acquisitionSettings"]
    dr = st_["draftSettings"]; tr_ = st_["tradeSettings"]; stat_ = d.get("status") or {}
    # league rules as ESPN has them. Scoring: [stat id, points]; D/ST-only items carry their
    # points in an override for slot 16.
    info = dict(
        scoring=[[it["statId"], it.get("points") or (it.get("pointsOverrides") or {}).get("16") or 0]
                 for it in sc_["scoringItems"]],
        scoringType=sc_.get("scoringType"), rankType=sc_.get("playerRankType"),
        waiver=dict(type=aq.get("acquisitionType"), faab=bool(aq.get("isUsingAcquisitionBudget")),
                    budget=aq.get("acquisitionBudget"), hours=aq.get("waiverHours"),
                    limit=aq.get("acquisitionLimit"), days=aq.get("waiverProcessDays") or []),
        roster=dict(limits={POS[int(k)]: v for k, v in (st_["rosterSettings"].get("positionLimits") or {}).items()
                            if int(k) in POS and v and v > 0},
                    lock=st_["rosterSettings"].get("lineupLocktimeType")),
        tie=sc_.get("matchupTieRule"),
        draft=dict(type=dr.get("type"), date=dr.get("date"), keepers=dr.get("keeperCount"),
                   clock=dr.get("timePerSelection"), order=dr.get("pickOrder") or []),
        trade=dict(deadline=tr_.get("deadlineDate"), review=tr_.get("revisionHours"),
                   veto=tr_.get("vetoVotesRequired")),
        playoff=dict(len=ss.get("playoffMatchupPeriodLength", 1), tie=ss.get("playoffSeedingRule"),
                     reseed=bool(ss.get("playoffReseed"))),
        created=stat_.get("activatedDate"), firstWeek=stat_.get("firstScoringPeriod"),
        finalWeek=stat_.get("finalScoringPeriod"),
        creator=next((m["id"] for m in d.get("members", []) if m.get("isLeagueCreator")), None))
    for rows in fa.values():   # players first seen later in this function (the transaction log) have a page too
        for r in rows:
            if r[7] is None: r[7] = PIDX.get(r[3])
    return dict(year=year, league=d["settings"]["name"], leagueId=d.get("id"), info=info, members=members,
                teams=list(teams.values()), regPeriods=reg_periods, playoffTeams=playoff_teams,
                periodWeeks={str(k): v for k, v in period_weeks.items()},
                games=games, picks=picks, champ=champ, finalPeriod=final_period, regDone=reg_done,
                realLineups=real, lineups=lineups, preview=preview, espn=espn, nfl=nfl, fa=fa,
                seasonPts={str(PIDX[pid]): v for pid, v in season_pts.items() if pid in PIDX}, rosters=rosters, moves=moves, trades=trades,
                slots=slots, topPerfs=sorted(perfs, key=lambda x: -x["pts"])[:25],
                upcoming=upcoming, tx=tx, offers={str(k): v for k, v in offers.items()},
                preRank={str(P(p["playerId"])): pre_rank[p["playerId"]]
                         for p in d.get("draftDetail", {}).get("picks", []) if p["playerId"] in pre_rank},
                latestWeek=latest, status=dict(
                    current=(d.get("status") or {}).get("currentMatchupPeriod"),
                    final=(d.get("status") or {}).get("finalScoringPeriod")))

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
    # Short ids so account GUIDs are not published. Each id comes from a hash of the manager's own
    # GUID, so it never changes when someone joins, leaves or renames (saved links and the
    # "my team" choice on a phone keep pointing at the same person).
    ids = {g: "m" + hashlib.sha256(g.encode()).hexdigest()[:6] for g in managers}
    assert len(set(ids.values())) == len(ids), "two managers got the same short id"
    for s in seasons:
        for t in s["teams"]:
            t["owner"] = ids.get(t["owner"], "m0")
        s["info"]["creator"] = ids.get(s["info"]["creator"])
    data = dict(siteName=SITE_NAME, built=datetime.date.today().strftime("%b %d, %Y").replace(" 0", " "),
                builtAt=int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000),
                managers={ids[g]: n for g, n in managers.items()},
                players=PLAYERS, seasons=seasons)
    import analytics
    data["stats"] = analytics.compute(data, STARTER_STATS)
    Path(out).write_text(json.dumps(data, separators=(",", ":")))
    print("seasons:", [s["year"] for s in seasons], "| managers:", len(managers),
          "| players:", len(PLAYERS), "| bytes:", Path(out).stat().st_size)
    for s in seasons:
        print(f"  {s['year']}: real weekly lineups={s['realLineups']} weeks={len(s['lineups'])} "
              f"moves={len(s['moves'])} trades={len(s['trades'])} unknown picks="
              f"{sum(PLAYERS[p['pi']][0] == 'Unknown player' for p in s['picks'])}")

if __name__ == "__main__":
    main()
