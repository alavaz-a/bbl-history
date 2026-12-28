#!/usr/bin/env python3
"""Sanity checks on data.json: numbers that must agree with each other.
Usage: python3 tests/data_test.py [data.json]"""
import json, sys
from pathlib import Path

here = Path(__file__).resolve().parent.parent
D = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else here / "data.json").read_text())
X, bad = D["stats"], []
near = lambda a, b, tol=0.06: abs(a - b) <= tol


def check(ok, msg):
    if not ok:
        bad.append(msg)


for s in D["seasons"]:
    y, x = s["year"], X["seasons"][str(s["year"])]
    T = {t["id"]: t for t in s["teams"]}
    reg = [g for g in s["games"] if g["tier"] == "NONE"]
    # standings agree with the games
    for t in s["teams"]:
        w = sum(1 for g in reg if (g["h"] == t["id"] and g["win"] == "HOME") or (g["a"] == t["id"] and g["win"] == "AWAY"))
        l = sum(1 for g in reg if (g["h"] == t["id"] and g["win"] == "AWAY") or (g["a"] == t["id"] and g["win"] == "HOME"))
        pf = sum(g["hs"] for g in reg if g["h"] == t["id"]) + sum(g["as_"] for g in reg if g["a"] == t["id"])
        check(w == t["w"] and l == t["l"], f"{y} {t['name']}: record {t['w']}-{t['l']} but games say {w}-{l}")
        check(near(pf, t["pf"], 0.11), f"{y} {t['name']}: points for {t['pf']} but games add to {pf:.2f}")
    check(sum(t["w"] for t in s["teams"]) == sum(t["l"] for t in s["teams"]), f"{y}: wins and losses differ")
    check(near(sum(t["pf"] for t in s["teams"]), sum(t["pa"] for t in s["teams"]), 0.5), f"{y}: points for and against differ")
    tm = x["team"]
    check(sum(v["apW"] for v in tm.values()) == sum(v["apL"] for v in tm.values()), f"{y}: all-play wins and losses differ")
    check(abs(sum(v["luck"] for v in tm.values())) < 0.6, f"{y}: luck does not sum to zero ({sum(v['luck'] for v in tm.values()):.2f})")
    # starters add up to the team's score, week by week (single-week periods)
    for g in s["games"]:
        wks = s["periodWeeks"].get(str(g["p"]), [g["p"]])
        for tid, score in ((g["h"], g["hs"]), (g["a"], g["as_"])):
            rows = [r for w in wks for r in s["lineups"].get(str(w), {}).get(str(tid), [])]
            # no lineups for a played game = the backup lost its weekly rosters (ESPN's history address
            # returns end-of-season rosters): never publish that
            check(bool(rows) and s.get("realLineups"), f"{y} period {g['p']} {T[tid]['name']}: no weekly lineup for a played game")
            if rows:
                tot = sum(r[2] or 0 for r in rows if r[1] not in (20, 21))
                check(near(tot, score, 0.15), f"{y} period {g['p']} {T[tid]['name']}: starters {tot:.2f} vs score {score}")
    # schedule swap: your own schedule gives your real record
    for t in s["teams"]:
        m = x["mock"][str(t["id"])][str(t["id"])]
        check(m[0] == t["w"] and m[1] == t["l"], f"{y} {t['name']}: schedule swap with own schedule gives {m}")
    # odds
    for key in ("odds",):
        if key in x:
            o = x[key]
            check(near(sum(v["title"] for v in o.values()), 100, 1.0), f"{y}: title odds add to {sum(v['title'] for v in o.values()):.1f}")
            check(near(sum(v["final"] for v in o.values()), 200, 1.5), f"{y}: final odds add to {sum(v['final'] for v in o.values()):.1f}")
            check(near(sum(v["po"] for v in o.values()), 100 * s["playoffTeams"], 1.5), f"{y}: playoff odds add to {sum(v['po'] for v in o.values()):.1f}")
    if "oddsWeeks" in x:
        ow = x["oddsWeeks"]
        for i, w in enumerate(ow["weeks"]):
            tot = sum(v[i] for v in ow["po"].values())
            check(near(tot, 100 * s["playoffTeams"], 2.0), f"{y} week {w}: playoff odds add to {tot:.1f}")
    # champion is consistent
    if s["champ"]:
        check(T[s["champ"]]["rank"] == 1, f"{y}: champion is not ranked 1st")
        ranks = sorted(t["rank"] for t in s["teams"])
        check(ranks == list(range(1, len(ranks) + 1)), f"{y}: final ranks are not 1..n ({ranks})")
    # picks: every pick has a player, pick numbers are unique
    ns = [p["n"] for p in s["picks"]]
    check(len(ns) == len(set(ns)), f"{y}: duplicate pick numbers")

# head-to-head is symmetric
H = X["h2h"]
for a in H:
    for b, r in H[a].items():
        o = H.get(b, {}).get(a)
        check(o is not None and o["w"] == r["l"] and o["l"] == r["w"] and near(o["pf"], r["pa"], 0.02), f"head-to-head {a} vs {b} does not mirror")
# all-time player totals equal the seasons added up
for pi, v in X["playersAll"].items():
    tot = sum(X["playersBy"][yy].get(pi, {}).get("total", 0) for yy in X["playersBy"])
    check(near(tot, v["total"], 0.06), f"player {pi}: all-time {v['total']} vs seasons {tot:.2f}")
# careers equal the seasons added up
for m, c in X["managers"].items():
    w = sum(t["w"] for s in D["seasons"] for t in s["teams"] if t["owner"] == m)
    pf = sum(t["pf"] for s in D["seasons"] for t in s["teams"] if t["owner"] == m)
    check(w == c["w"] and near(pf, c["pf"], 0.6), f"manager {m}: career {c['w']} wins / {c['pf']} pts vs seasons {w} / {pf:.2f}")
# records: sorted, and reigns run forward in time with rising marks
for r in X["records"]:
    vs = [e["v"] for e in r["top"]]
    check(vs == sorted(vs, reverse=True), f"record {r['id']}: top list is not sorted")
    rg = r.get("reign") or []
    ts = [(e["y"], e.get("wk") or 0) for e in rg]
    check(ts == sorted(ts), f"record {r['id']}: reign history is out of order")
    if rg and not r.get("lead"):
        check(all(rg[i]["v"] < rg[i + 1]["v"] for i in range(len(rg) - 1)), f"record {r['id']}: reign marks do not rise")
    if rg and r.get("lead") and r["top"]:
        check(rg[-1]["m"] == r["top"][0]["m"] or r["top"][0]["v"] == next((e["v"] for e in r["top"] if e["m"] == rg[-1]["m"]), None),
              f"record {r['id']}: current leader {rg[-1]['m']} is not the top of the list ({r['top'][0]['m']})")
# ranges: percentages and rates cannot leave their scale
for m, c in X["managers"].items():
    for k in ("winPct", "apPct"):
        check(c.get(k) is None or 0 <= c[k] <= 1, f"manager {m}: {k} {c.get(k)} outside 0-1")
    for k in ("playoffPct", "highPct", "top3Pct", "topHalfPct", "coach"):
        check(c.get(k) is None or 0 <= c[k] <= 100.01, f"manager {m}: {k} {c.get(k)} outside 0-100")
    check(c["playoffApps"] <= c["seasons"], f"manager {m}: more playoff trips than seasons")
    check(c["winningSeasons"] + c["losingSeasons"] <= c["seasons"], f"manager {m}: more winning+losing seasons than seasons")
    if c["w"] + c["l"] + c["t"]:
        check(abs(c["winPct"] - (c["w"] + c["t"] / 2) / (c["w"] + c["l"] + c["t"])) < 0.0001, f"manager {m}: win % does not match the record")
for s in D["seasons"]:
    x = X["seasons"][str(s["year"])]
    O = x.get("odds")
    if O:
        n_po = s["playoffTeams"]
        check(near(sum(v["title"] for v in O.values()), 100, 0.6), f"{s['year']}: title odds add to {sum(v['title'] for v in O.values()):.1f}, not 100")
        check(near(sum(v["final"] for v in O.values()), 200, 1.0), f"{s['year']}: final odds add to {sum(v['final'] for v in O.values()):.1f}, not 200")
        check(near(sum(v["po"] for v in O.values()), 100 * n_po, 1.0), f"{s['year']}: playoff odds do not add to {100 * n_po}")
        L = x.get("oddsLive")
        if L:   # each result combination weighted by how often it came up gives back the overall odds
            N = sum(m["n"] for m in L["m"])
            for tid, v in O.items():
                back = sum(m["n"] * (m["o"].get(tid, [0, 0, 0, 0])[3]) for m in L["m"]) / N
                check(near(back, v["title"], 0.3), f"{s['year']}: live odds for team {tid} give {back:.1f}% title, overall says {v['title']}")
    for tid, rows in x.get("tw", {}).items():
        for r in rows:
            check(r.get("opt") is None or r["pts"] <= r["opt"] + 0.01, f"{s['year']} team {tid} wk {r['wk']}: scored more than the best possible lineup")
print(f"data checks: {len(bad)} problems")
for b in bad[:40]:
    print("  ", b)
sys.exit(1 if bad else 0)
