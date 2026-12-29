"""League analytics for the BBL history site.

compute(data, starter_stats) takes the base data built by build_data.py (Python objects,
lineup/roster keys are ints) and returns a JSON-ready dict of everything the site shows
beyond raw results: all-play, luck, strength of schedule, lineup efficiency ("coach
score"), Elo league rating, season score, power rankings, mock schedules, draft and
transaction value, player aggregates, records, streaks, milestones and badges.

All formulas are our own and are explained on the site's "How stats work" page.
"""
import math
import random
from collections import defaultdict
from itertools import groupby

BENCH = {20, 21}
STARTER_SLOTS = [("QB", 0), ("RB", 2), ("WR", 4), ("TE", 6), ("D/ST", 16), ("K", 17)]
FLEX_POS = ("RB", "WR", "TE")
BLOWOUT = 40.0      # margin that makes a blowout
NARROW = 5.0        # margin under which a game is "narrow"
TOP_N = 25
ELO_START, ELO_K = 1500.0, 24.0
MILESTONES = {"wins": [10, 25, 50, 75, 100, 150], "points": [1000, 2500, 5000, 7500, 10000, 15000, 20000],
              "apWins": [50, 100, 200, 300, 500, 750], "highs": [3, 5, 10, 20, 30],
              "topHalf": [10, 25, 50, 75, 100],
              "losses": [10, 25, 50, 75, 100, 150], "oppPoints": [1000, 2500, 5000, 7500, 10000, 15000, 20000],
              "apLosses": [50, 100, 200, 300, 500, 750], "lows": [3, 5, 10, 20, 30],
              "bottomHalf": [10, 25, 50, 75, 100]}
MILESTONE_LABEL = {"wins": "wins", "points": "points", "apWins": "all-play wins", "highs": "weekly high scores",
                   "topHalf": "top-half weeks", "losses": "losses", "oppPoints": "opponent points",
                   "apLosses": "all-play losses", "lows": "weekly low scores", "bottomHalf": "bottom-half weeks"}
MILESTONE_WATCH = ("wins", "points", "apWins", "highs", "topHalf")   # the ones worth counting down to
STAT_NAMES = {"3": "passing yards", "4": "passing TDs", "20": "interceptions thrown", "24": "rushing yards",
              "25": "rushing TDs", "53": "receptions", "42": "receiving yards", "43": "receiving TDs",
              "72": "fumbles lost", "83": "field goals", "105": "D/ST touchdowns"}


def r2(x):
    return None if x is None else round(x, 2)


def pct(w, l, t=0):
    g = w + l + t
    return (w + t / 2) / g if g else 0.0


def rank_desc(values):
    """{key: value} -> {key: rank} (1 = highest), ties share the better rank."""
    order = sorted(values.items(), key=lambda kv: -kv[1])
    out, prev, prev_rank = {}, None, 0
    for i, (k, v) in enumerate(order, 1):
        if v != prev:
            prev_rank, prev = i, v
        out[k] = prev_rank
    return out


def compute(D, starter_stats):
    P = D["players"]
    pos_of = lambda pi: P[pi][1]
    S = D["seasons"]
    out = {"seasons": {}, "managers": {}, "h2h": {}, "elo": {}, "records": [], "badges": [], "milestones": {},
           "feed": [], "playersAll": {}, "draftCurve": None}

    # ------------------------------------------------------------------ per season
    owner_of = {}          # (year, tid) -> manager id
    for s in S:
        for t in s["teams"]:
            owner_of[(s["year"], t["id"])] = t["owner"]

    # draft curve across all seasons: expected season points by overall pick (log fit)
    xs, ys = [], []
    for s in S:
        for p in s["picks"]:
            sp = s["seasonPts"].get(str(p["pi"]))
            if sp is not None and s["champ"]:            # completed seasons only
                xs.append(math.log(p["n"])); ys.append(sp)
    if len(xs) > 10:
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
        b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
        a = my - b * mx
    else:
        a, b = 250.0, -40.0
    expected = lambda n: max(0.0, a + b * math.log(n))
    out["draftCurve"] = [r2(a), r2(b)]

    season_team = {}       # (year, tid) -> dict of season metrics
    all_sides = []         # every game side for matchup records
    player_weeks = []      # (pts, year, wk, tid, pi, starter)
    for s in S:
        y = s["year"]
        teams = {t["id"]: t for t in s["teams"]}
        tids = list(teams)
        n = len(tids)
        slots = s.get("slots", {})
        L = s["lineups"]                                   # {wk: {tid: rows}}
        pw = {int(k): v for k, v in s["periodWeeks"].items()}

        # weekly team scores, optimal lineups and position points
        wscore, wopt, wpos, wbench = defaultdict(dict), defaultdict(dict), defaultdict(dict), defaultdict(dict)
        for wk, byteam in L.items():
            for tid, rows in byteam.items():
                st = [r for r in rows if r[1] not in BENCH]
                wscore[wk][tid] = round(sum(r[2] or 0 for r in st), 2)
                wbench[wk][tid] = round(sum(r[2] or 0 for r in rows if r[1] == 20), 2)
                pp = defaultdict(float)
                for r in st:
                    pp[pos_of(r[0])] += r[2] or 0
                wpos[wk][tid] = {k: round(v, 2) for k, v in pp.items()}
                # optimal: best players at each slot, then best remaining RB/WR/TE at FLEX
                pool = defaultdict(list)
                for r in rows:
                    if r[1] != 21:
                        pool[pos_of(r[0])].append(r[2] or 0)
                for v in pool.values():
                    v.sort(reverse=True)
                opt, left = 0.0, []
                for pos, _ in STARTER_SLOTS:
                    k = slots.get(pos, 0)
                    opt += sum(pool[pos][:k])
                    if pos in FLEX_POS:
                        left += pool[pos][k:]
                left.sort(reverse=True)
                opt += sum(left[:slots.get("FLEX", 0)])
                wopt[wk][tid] = round(max(opt, wscore[wk][tid]), 2)
                for r in rows:
                    if r[2] is not None:
                        player_weeks.append((r[2], y, wk, tid, r[0], r[1] not in BENCH))

        reg_games = [g for g in s["games"] if g["tier"] == "NONE"]
        reg_weeks = sorted({g["p"] for g in reg_games})
        # week scores for regular-season weeks (from games, which always exist)
        week_scores = defaultdict(dict)
        for g in reg_games:
            week_scores[g["p"]][g["h"]] = g["hs"]
            week_scores[g["p"]][g["a"]] = g["as_"]

        tw = {tid: [] for tid in tids}                      # per-team weekly rows (regular season)
        for g in reg_games:
            wk = g["p"]
            ws = week_scores[wk]
            ordered = sorted(ws.values(), reverse=True)
            tot = sum(ws.values())
            for me, opp, ms, os_ in ((g["h"], g["a"], g["hs"], g["as_"]), (g["a"], g["h"], g["as_"], g["hs"])):
                res = "T" if g["win"] == "TIE" else ("W" if (g["win"] == "HOME") == (me == g["h"]) else "L")
                apw = sum(1 for t2, v in ws.items() if t2 != me and v < ms)
                apl = sum(1 for t2, v in ws.items() if t2 != me and v > ms)
                rank = 1 + sum(1 for v in ordered if v > ms)
                opt = wopt.get(wk, {}).get(me)
                tw[me].append(dict(wk=wk, pts=ms, opp=opp, oppPts=os_, res=res, apW=apw, apL=apl,
                                   apT=len(ws) - 1 - apw - apl, rank=rank, share=r2(100 * ms / tot) if tot else 0,
                                   opt=opt, coach=r2(100 * ms / opt) if opt else None,
                                   bench=wbench.get(wk, {}).get(me), pos=wpos.get(wk, {}).get(me, {}),
                                   high=rank == 1, low=rank == len(ws), top3=rank <= 3, topHalf=rank <= len(ws) / 2))
        for v in tw.values():
            v.sort(key=lambda r: r["wk"])

        # season aggregates
        ST = {}
        maxpf = max((sum(r["pts"] for r in tw[t]) for t in tids), default=1) or 1
        for tid in tids:
            rows = tw[tid]
            w = sum(r["res"] == "W" for r in rows); l = sum(r["res"] == "L" for r in rows); t_ = sum(r["res"] == "T" for r in rows)
            apw = sum(r["apW"] for r in rows); apl = sum(r["apL"] for r in rows); apt = sum(r["apT"] for r in rows)
            exp_w = sum((r["apW"] + r["apT"] / 2) / (n - 1) for r in rows) if n > 1 else 0
            pf = sum(r["pts"] for r in rows); pa = sum(r["oppPts"] for r in rows)
            opt_sum = sum(r["opt"] or r["pts"] for r in rows)
            margins = [r["pts"] - r["oppPts"] for r in rows]
            ST[tid] = dict(
                w=w, l=l, t=t_, pf=r2(pf), pa=r2(pa), apW=apw, apL=apl, apT=apt, apPct=round(pct(apw, apl, apt), 4),
                luck=r2(w + t_ / 2 - exp_w), expW=r2(exp_w), sos=r2(pa / len(rows)) if rows else None,
                share=r2(sum(r["share"] for r in rows) / len(rows)) if rows else None,
                oppShare=None, coach=r2(100 * pf / opt_sum) if opt_sum else None, optMissed=r2(opt_sum - pf),
                perfect=sum(1 for r in rows if r["coach"] is not None and r["coach"] >= 99.999),
                highs=sum(r["high"] for r in rows), lows=sum(r["low"] for r in rows), top3=sum(r["top3"] for r in rows),
                topHalf=sum(r["topHalf"] for r in rows), games=len(rows),
                blowW=sum(m >= BLOWOUT for m in margins), blowL=sum(m <= -BLOWOUT for m in margins),
                narW=sum(0 < m < NARROW for m in margins), narL=sum(-NARROW < m < 0 for m in margins),
                bench=r2(sum(r["bench"] or 0 for r in rows)),
                score=round(100 * (0.5 * pct(apw, apl, apt) + 0.3 * pct(w, l, t_) + 0.2 * pf / maxpf)) if rows else None)
        # opponents' share
        for tid in tids:
            rows = tw[tid]
            opp_sh = [next((o["share"] for o in tw[r["opp"]] if o["wk"] == r["wk"]), 0) for r in rows]
            ST[tid]["oppShare"] = r2(sum(opp_sh) / len(opp_sh)) if opp_sh else None
        for key, rk in (("sos", "sosRank"), ("luck", "luckRank"), ("coach", "coachRank"), ("score", "scoreRank"),
                        ("apPct", "apRank"), ("pf", "pfRank")):
            ranks = rank_desc({t: ST[t][key] or 0 for t in tids})
            for t in tids:
                ST[t][rk] = ranks[t]

        # standings after each regular-season week
        standings = {t: [] for t in tids}
        for wk in reg_weeks:
            rec = {}
            for t in tids:
                rows = [r for r in tw[t] if r["wk"] <= wk]
                rec[t] = (sum(r["res"] == "W" for r in rows) + 0.5 * sum(r["res"] == "T" for r in rows),
                          sum(r["pts"] for r in rows))
            order = sorted(tids, key=lambda t: (-rec[t][0], -rec[t][1]))
            for i, t in enumerate(order, 1):
                standings[t].append(i)

        # power rankings after each regular-season week (our formula, see docs)
        power = {}
        for wk in reg_weeks:
            sc = {}
            for t in tids:
                rows = [r for r in tw[t] if r["wk"] <= wk]
                recent = rows[-3:]
                ap = pct(sum(r["apW"] for r in rows), sum(r["apL"] for r in rows), sum(r["apT"] for r in rows))
                wp = pct(sum(r["res"] == "W" for r in rows), sum(r["res"] == "L" for r in rows), sum(r["res"] == "T" for r in rows))
                rec_avg = sum(r["pts"] for r in recent) / len(recent) if recent else 0
                sc[t] = (ap, wp, rec_avg, [r["res"] for r in recent])
            top_recent = max(v[2] for v in sc.values()) or 1
            scores = {t: 100 * (0.45 * v[0] + 0.25 * v[1] + 0.30 * v[2] / top_recent) for t, v in sc.items()}
            order = sorted(tids, key=lambda t: -scores[t])
            power[wk] = [[t, round(scores[t], 1), "hot" if sc[t][3] == ["W"] * 3 else "cold" if sc[t][3] == ["L"] * 3 else ""]
                         for t in order]

        # mock schedule: A's record if A had played B's schedule
        opp_by = {t: {r["wk"]: r["opp"] for r in tw[t]} for t in tids}
        mock = {}
        for A in tids:
            mock[A] = {}
            for B in tids:
                w = l = t_ = 0
                for wk, o in opp_by[B].items():
                    o = B if o == A else o
                    if A not in week_scores[wk] or o not in week_scores[wk]:
                        continue
                    d = week_scores[wk][A] - week_scores[wk][o]
                    w += d > 0; l += d < 0; t_ += d == 0
                mock[A][B] = [w, l, t_]

        # draft value and grades (an unfinished season compares against the share of the
        # season played so far)
        # the draft curve comes from full NFL seasons (18 weeks of points), so a season with fewer
        # weeks in the data expects that share of them (no weeks played: nothing expected yet)
        # a finished season is whole whatever its last week was (2026 ends in week 17; the player totals still hold all 18)
        frac = 1.0 if s.get("champ") else min(1.0, (max(L) if L else 0) / 18)
        picks_v = []
        pos_value = defaultdict(lambda: defaultdict(float))
        team_dv = defaultdict(float)
        for p in s["picks"]:
            sp = s["seasonPts"].get(str(p["pi"]))
            e = expected(p["n"]) * frac
            v = r2((sp or 0) - e)
            rk = s.get("preRank", {}).get(str(p["pi"]))
            picks_v.append(dict(v=v, exp=r2(e), rk=rk, reach=(p["n"] - rk) if rk else None))
            team_dv[p["team"]] += v or 0
            pos_value[p["team"]][pos_of(p["pi"])] += v or 0
        dv_vals = list(team_dv.values()) or [0]
        mean = sum(dv_vals) / len(dv_vals)
        sd = (sum((x - mean) ** 2 for x in dv_vals) / len(dv_vals)) ** 0.5 or 1
        grades = {}
        for tid in tids:
            mine = [(p, pv) for p, pv in zip(s["picks"], picks_v) if p["team"] == tid]
            z = (team_dv[tid] - mean) / sd
            grade = "A+" if z >= 1.5 else "A" if z >= 1 else "B+" if z >= 0.5 else "B" if z >= 0 else \
                "C+" if z >= -0.5 else "C" if z >= -1 else "D" if z >= -1.5 else "F"
            best = max(mine, key=lambda x: x[1]["v"] or 0, default=None)
            worst = min(mine, key=lambda x: x[1]["v"] or 0, default=None)
            steals = [x for x in mine if x[1]["reach"] is not None]
            grades[tid] = dict(grade=grade, value=r2(team_dv[tid]), avg=r2(team_dv[tid] / len(mine)) if mine else None,
                               pos={k: r2(v) for k, v in pos_value[tid].items()},
                               positive=r2(100 * sum((x[1]["v"] or 0) > 0 for x in mine) / len(mine)) if mine else None,
                               best=best and [best[0]["pi"], best[1]["v"]], worst=worst and [worst[0]["pi"], worst[1]["v"]],
                               steal=max(steals, key=lambda x: x[1]["reach"])[0]["pi"] if steals else None,
                               reach=min(steals, key=lambda x: x[1]["reach"])[0]["pi"] if steals else None)
        dranks = rank_desc({t: team_dv[t] for t in tids})
        for t in tids:
            grades[t]["rank"] = dranks[t]

        # who owned each player each week; starter points per (week, team, player)
        own, stp = defaultdict(dict), defaultdict(float)
        weeks_sorted = sorted(L)
        for wk in weeks_sorted:
            for tid, rows in L[wk].items():
                for r in rows:
                    own[wk][r[0]] = tid
                    if r[1] not in BENCH:
                        stp[(wk, tid, r[0])] += r[2] or 0

        def gain(team, pi, start_wk, end_wk=None):
            """Starter points a player gave `team` from start_wk until he left it (or until end_wk, the
            team's next pick-up of the same player, so two adds never count the same weeks). A week the
            team has no lineup (a playoff bye) does not end the stay."""
            tot, joined = 0.0, False
            for wk in weeks_sorted:
                if wk < start_wk or team not in L[wk]:
                    continue
                if end_wk is not None and wk >= end_wk:
                    break
                if own[wk].get(pi) == team:
                    joined = True
                    tot += stp.get((wk, team, pi), 0)
                elif joined:
                    break
            return tot

        def regret(team, pi, start_wk):
            """Starter points a dropped player went on to score for other teams."""
            return sum(v for (wk, t, p), v in stp.items() if p == pi and wk >= start_wk and t != team)

        tx_v = []
        team_wv = defaultdict(float)
        add_wks = defaultdict(set)
        for x in s.get("tx", []):
            for pi in x["add"]:
                add_wks[(x["team"], pi)].add(x.get("wk") or 1)
        for x in s.get("tx", []):
            wk = x.get("wk") or 1
            g_ = sum(gain(x["team"], pi, wk, min((w for w in add_wks[(x["team"], pi)] if w > wk), default=None)) for pi in x["add"])
            rg = sum(regret(x["team"], pi, wk) for pi in x["drop"])
            tx_v.append(dict(gain=r2(g_), regret=r2(rg), v=r2(g_ - rg)))
            team_wv[x["team"]] += g_ - rg
        trade_v = []
        team_tv = defaultdict(float)
        for x in s.get("trades", []):
            sides = {int(k): v for k, v in x["sides"].items()}
            gains = {t: sum(gain(t, pi, x["wk"]) for pi in got) for t, got in sides.items()}
            vals = {}
            for t in sides:
                others = [o for o in sides if o != t]
                vals[str(t)] = r2(gains[t] - sum(gains[o] for o in others))
                team_tv[t] += vals[str(t)]
            trade_v.append(dict(gain={str(t): r2(v) for t, v in gains.items()}, v=vals))
        mranks = rank_desc({t: team_wv[t] + team_tv[t] for t in tids})
        wranks = rank_desc({t: team_wv[t] for t in tids})
        tranks = rank_desc({t: team_tv[t] for t in tids})
        for t in tids:
            ST[t].update(draftValue=grades[t]["value"], draftRank=grades[t]["rank"],
                         waiverValue=r2(team_wv[t]), tradeValue=r2(team_tv[t]), txValue=r2(team_wv[t] + team_tv[t]),
                         mgrRank=mranks[t], waiverRank=wranks[t], tradeRank=tranks[t],
                         txCount=sum(1 for x in s.get("tx", []) if x["team"] == t))

        # players this season: per team aggregates from lineups
        pl = defaultdict(lambda: defaultdict(lambda: dict(wk=0, st=0, pts=0.0, bench=0.0, total=0.0, best=None)))
        for wk, byteam in L.items():
            for tid, rows in byteam.items():
                for r in rows:
                    a_ = pl[r[0]][tid]
                    a_["wk"] += 1
                    v = r[2] or 0
                    a_["total"] += v
                    if r[1] in BENCH:
                        a_["bench"] += v
                    else:
                        a_["st"] += 1; a_["pts"] += v
                    if r[2] is not None and (a_["best"] is None or v > a_["best"][0]):
                        a_["best"] = [r2(v), wk]
        players = {}
        for pi, byteam in pl.items():
            players[str(pi)] = {str(t): dict(wk=a_["wk"], st=a_["st"], pts=r2(a_["pts"]), bench=r2(a_["bench"]),
                                             total=r2(a_["total"]), best=a_["best"]) for t, a_ in byteam.items()}
        # season ranks by total points while rostered (whole season total when known)
        tot_by = {pi: sum(v["total"] for v in d.values()) for pi, d in players.items()}
        franks = rank_desc(tot_by)
        pos_tot = defaultdict(dict)
        for pi, v in tot_by.items():
            pos_tot[pos_of(int(pi))][pi] = v
        pranks = {}
        for pos, d in pos_tot.items():
            pranks.update(rank_desc(d))
        # All-Pro teams by season total points (league scoring) among rostered players
        cands = defaultdict(list)
        for pi in players:
            sp = s["seasonPts"].get(pi)
            if sp is not None:
                cands[pos_of(int(pi))].append((sp, int(pi)))
        for v in cands.values():
            v.sort(reverse=True)
        allpro = {"first": [], "second": []}
        used = set()   # the first team takes the best at each spot, FLEX included; the second team the best of the rest
        for which in ("first", "second"):
            for pos, _ in STARTER_SLOTS:
                for sp, pi in [x for x in cands[pos] if x[1] not in used][:slots.get(pos, 0)]:
                    allpro[which].append([pos, pi, r2(sp)]); used.add(pi)
            flex = sorted([x for p_ in FLEX_POS for x in cands[p_] if x[1] not in used], reverse=True)
            for sp, pi in flex[:slots.get("FLEX", 0)]:
                allpro[which].append(["FLEX", pi, r2(sp)]); used.add(pi)
        # owner = team that had the player the most weeks
        def main_team(pi):
            d = players.get(str(pi), {})
            return int(max(d, key=lambda t: d[t]["wk"])) if d else None
        for which in allpro:
            for row in allpro[which]:
                row.append(main_team(row[1]))

        # per game extras (aligned with s["games"])
        gstats = []
        for g in s["games"]:
            wks = pw.get(g["p"], [g["p"]])
            def team_val(tid):
                act = sum(wscore.get(w, {}).get(tid, 0) for w in wks)
                opt = sum(wopt.get(w, {}).get(tid, 0) for w in wks)
                return act, opt
            ha, ho = team_val(g["h"]); aa, ao = team_val(g["a"])
            rk = [None, None]
            if len(wks) == 1 and wks[0] in wscore:
                vals = sorted(wscore[wks[0]].values(), reverse=True)
                rk = [1 + sum(v > g["hs"] for v in vals), 1 + sum(v > g["as_"] for v in vals)]
            tot = g["hs"] + g["as_"]
            gstats.append(dict(coach=[r2(100 * ha / ho) if ho else None, r2(100 * aa / ao) if ao else None],
                               opt=[r2(ho), r2(ao)], rank=rk,
                               share=[r2(100 * g["hs"] / tot) if tot else None, r2(100 * g["as_"] / tot) if tot else None],
                               pos=[{k: v for k, v in wpos.get(wks[0], {}).get(g["h"], {}).items()},
                                    {k: v for k, v in wpos.get(wks[0], {}).get(g["a"], {}).items()}] if len(wks) == 1 else None))
            for me, opp, ms, os_, ci in ((g["h"], g["a"], g["hs"], g["as_"], 0), (g["a"], g["h"], g["as_"], g["hs"], 1)):
                all_sides.append(dict(y=y, p=g["p"], tier=g["tier"], tid=me, opp=opp, m=owner_of[(y, me)],
                                      om=owner_of[(y, opp)], v=ms, ov=os_, coach=gstats[-1]["coach"][ci],
                                      share=gstats[-1]["share"][ci], bench=sum(wbench.get(w, {}).get(me, 0) for w in wks),
                                      opt=gstats[-1]["opt"][ci], weeks=len(wks)))

        # position-room totals per team (starters), for roster badges
        pos_room = defaultdict(lambda: defaultdict(float))
        for wk in reg_weeks:
            for tid in tids:
                for k, v in wpos.get(wk, {}).get(tid, {}).items():
                    pos_room[tid][k] += v

        out["seasons"][str(y)] = dict(
            tw={str(t): v for t, v in tw.items()}, team={str(t): v for t, v in ST.items()},
            standings={str(t): v for t, v in standings.items()},
            power={str(k): v for k, v in power.items()},
            mock={str(a_): {str(b_): v for b_, v in d.items()} for a_, d in mock.items()},
            picks=picks_v, grades={str(t): v for t, v in grades.items()}, tx=tx_v, trades=trade_v,
            players=players, playerRank={pi: [franks[pi], pranks.get(pi)] for pi in players},
            allPro=allpro, games=gstats,
            posRoom={str(t): {k: r2(v) for k, v in d.items()} for t, d in pos_room.items()})
        for t in tids:
            season_team[(y, t)] = ST[t]

    # ------------------------------------------------------------------ awards per season
    awards = {}
    for s in S:
        y, ST = s["year"], out["seasons"][str(s["year"])]["team"]
        tids = [t["id"] for t in s["teams"]]
        tm = {t["id"]: t for t in s["teams"]}
        n = len(tids)
        A = {}
        finished = bool(s["champ"])
        if finished:
            by_rank = {tm[t]["rank"]: t for t in tids if tm[t]["rank"]}
            A.update(champ=by_rank.get(1), second=by_rank.get(2), third=by_rank.get(3), last=by_rank.get(n))
            # League rule (owner, 2026-12-28): the Fantasy Loser is whoever loses the last-place game, the
            # final-week Toilet Bowl game between the two teams that lost the round before. ESPN's final
            # rank normally says the same; the game decides if they ever differ.
            lad = [g for g in s["games"] if g["tier"] == "LOSERS_CONSOLATION_LADDER"]
            fin_g = [g for g in lad if g["p"] == s["finalPeriod"]]
            prev_p = max((g["p"] for g in lad if g["p"] < s["finalPeriod"]), default=None)
            lost_before = {(g["a"] if g["win"] == "HOME" else g["h"]) for g in lad if g["p"] == prev_p and g["win"] in ("HOME", "AWAY")}
            cand = [g for g in fin_g if g["h"] in lost_before and g["a"] in lost_before] or (fin_g if len(fin_g) == 1 else [])
            if len(cand) == 1 and cand[0]["win"] in ("HOME", "AWAY"):
                A["last"] = cand[0]["a"] if cand[0]["win"] == "HOME" else cand[0]["h"]
        if ST and any(v["games"] for v in ST.values()):   # no honours for a season with no games
            seeds = {t: tm[t]["seed"] or 99 for t in tids}
            A["regChamp"] = min(tids, key=lambda t: seeds[t])
            A["regLast"] = max(tids, key=lambda t: seeds[t])
            A["pointsChamp"] = max(tids, key=lambda t: ST[str(t)]["pf"] or 0)
            A["lowScorer"] = min(tids, key=lambda t: ST[str(t)]["pf"] or 0)
            A["apChamp"] = max(tids, key=lambda t: ST[str(t)]["apPct"] or 0)
            apr = rank_desc({t: ST[str(t)]["apPct"] for t in tids}); pfr = rank_desc({t: ST[str(t)]["pf"] for t in tids})
            A["worstAll"] = max(tids, key=lambda t: seeds[t] + apr[t] + pfr[t])
            for key, metric, hi in (("bestDraft", "draftValue", True), ("worstDraft", "draftValue", False),
                                    ("bestMgr", "txValue", True), ("worstMgr", "txValue", False),
                                    ("bestCoach", "coach", True), ("worstCoach", "coach", False),
                                    ("hardest", "sos", True), ("easiest", "sos", False),
                                    ("luckiest", "luck", True), ("unluckiest", "luck", False),
                                    ("bestWaiver", "waiverValue", True), ("bestTrader", "tradeValue", True),
                                    ("worstTrader", "tradeValue", False)):
                f = max if hi else min
                A[key] = f(tids, key=lambda t: ST[str(t)][metric] or 0)
        awards[str(y)] = A
        out["seasons"][str(y)]["awards"] = A

    # ------------------------------------------------------------------ Elo league rating
    rating = defaultdict(lambda: ELO_START)
    hist = defaultdict(list)
    season_end = {}
    for s in S:
        y = s["year"]
        for g in sorted(s["games"], key=lambda g: g["p"]):
            hm, am = owner_of[(y, g["h"])], owner_of[(y, g["a"])]
            ra, rb = rating[hm], rating[am]
            ea = 1 / (1 + 10 ** ((rb - ra) / 400))
            sa = 0.5 if g["win"] == "TIE" else (1.0 if g["win"] == "HOME" else 0.0)
            rating[hm] = ra + ELO_K * (sa - ea)
            rating[am] = rb + ELO_K * ((1 - sa) - (1 - ea))
            hist[hm].append([y, g["p"], round(rating[hm])]); hist[am].append([y, g["p"], round(rating[am])])
        season_end[str(y)] = {m: round(rating[m]) for m in {owner_of[(y, t["id"])] for t in s["teams"]}}
    out["elo"] = dict(history=dict(hist), seasonEnd=season_end, current={m: round(v) for m, v in rating.items()})

    # ------------------------------------------------------------------ manager careers, h2h, streaks
    M = D["managers"]
    wk_n = {(s_["year"], int(p_)): len(w_) for s_ in S for p_, w_ in s_["periodWeeks"].items()}   # weeks in each matchup period
    games_by_m = defaultdict(list)       # chronological (y, p, tier, mine, theirs, res, opp, tid)
    for s in S:
        y = s["year"]
        for g in sorted(s["games"], key=lambda g: g["p"]):
            for me, opp, ms, os_ in ((g["h"], g["a"], g["hs"], g["as_"]), (g["a"], g["h"], g["as_"], g["hs"])):
                res = "T" if g["win"] == "TIE" else ("W" if (g["win"] == "HOME") == (me == g["h"]) else "L")
                games_by_m[owner_of[(y, me)]].append((y, g["p"], g["tier"], ms, os_, res, owner_of[(y, opp)], me))
    h2h = {}
    for m, gl in games_by_m.items():
        d = defaultdict(lambda: dict(w=0, l=0, t=0, pf=0.0, pa=0.0, g=[]))
        for y, p, tier, ms, os_, res, om, tid in gl:
            r = d[om]
            r["w" if res == "W" else "l" if res == "L" else "t"] += 1
            r["pf"] += ms; r["pa"] += os_
            r["g"].append([y, p, ms, os_, res, tier])
        for r in d.values():
            r["pf"], r["pa"] = r2(r["pf"]), r2(r["pa"])
            r["streak"] = streak_str([x[4] for x in r["g"]])
        h2h[m] = dict(d)
    out["h2h"] = h2h

    careers = {}
    for m in M:
        seasons_played = [(s, t) for s in S for t in s["teams"] if t["owner"] == m]
        if not seasons_played:
            continue
        c = defaultdict(float)
        c["seasons"] = len(seasons_played)
        c["years"] = [s["year"] for s, _ in seasons_played]
        for s, t in seasons_played:
            ST = out["seasons"][str(s["year"])]["team"][str(t["id"])]
            A = awards[str(s["year"])]
            for k in ("w", "l", "t", "pf", "pa", "apW", "apL", "apT", "luck", "highs", "lows", "top3", "topHalf",
                      "blowW", "blowL", "narW", "narL", "games", "optMissed", "perfect", "bench", "draftValue",
                      "txValue", "waiverValue", "tradeValue", "txCount"):
                c[k] += ST[k] or 0
            c["sosSum"] += (ST["sos"] or 0) * ST["games"]
            c["shareSum"] += (ST["share"] or 0) * ST["games"]
            c["oppShareSum"] += (ST["oppShare"] or 0) * ST["games"]
            c["coachSum"] += (ST["coach"] or 0) * ST["games"]
            c["scoreSum"] += ST["score"] or 0
            c["scored"] += ST["score"] is not None
            fin = t["rank"] if s["champ"] else None
            c["titles"] += A.get("champ") == t["id"]
            c["second"] += A.get("second") == t["id"]
            c["third"] += A.get("third") == t["id"]
            c["lastPlace"] += A.get("last") == t["id"]
            c["regTitles"] += s["regDone"] and A.get("regChamp") == t["id"]
            c["ptsTitles"] += bool(s["champ"]) and A.get("pointsChamp") == t["id"]
            c["apTitles"] += bool(s["champ"]) and A.get("apChamp") == t["id"]
            c["playoffApps"] += bool(s["regDone"] and t["seed"] and t["seed"] <= s["playoffTeams"])
            c["completed"] += bool(s["champ"])
            c["fields"] += bool(s["regDone"])   # seasons whose playoff field is set
            if ST["games"] and s["regDone"]:   # a hot start is not a winning season yet
                c["winningSeasons"] += ST["w"] > ST["l"]
                c["losingSeasons"] += ST["w"] < ST["l"]
            c["best"] = min(c["best"] or 99, fin or 99)
            trades = sum(1 for x in s.get("trades", []) if str(t["id"]) in x["sides"])
            c["trades"] += trades
            off = s.get("offers", {}).get(str(t["id"]), {})
            c["offers"] += off.get("sent", 0); c["declined"] += off.get("declined", 0); c["failedClaims"] += off.get("failed", 0)
        # playoff games
        for y, p, tier, ms, os_, res, om, tid in games_by_m[m]:
            if tier == "WINNERS_BRACKET":
                k_ = wk_n.get((y, p), 1)   # two-week rounds: points per week, like the playoff game records
                c["poW"] += res == "W"; c["poL"] += res == "L"; c["poPF"] += ms / k_; c["poPA"] += os_ / k_
        g_ = c["games"] or 1
        careers[m] = dict(
            seasons=int(c["seasons"]), years=c["years"], w=int(c["w"]), l=int(c["l"]), t=int(c["t"]),
            winPct=round(pct(c["w"], c["l"], c["t"]), 4), pf=r2(c["pf"]), pa=r2(c["pa"]), ppg=r2(c["pf"] / g_),
            apW=int(c["apW"]), apL=int(c["apL"]), apT=int(c["apT"]), apPct=round(pct(c["apW"], c["apL"], c["apT"]), 4),
            luck=r2(c["luck"]), sos=r2(c["sosSum"] / g_), share=r2(c["shareSum"] / g_), oppShare=r2(c["oppShareSum"] / g_),
            coach=r2(c["coachSum"] / g_), avgScore=r2(c["scoreSum"] / c["scored"]) if c["scored"] else None,
            highs=int(c["highs"]), lows=int(c["lows"]), top3=int(c["top3"]), topHalf=int(c["topHalf"]),
            highPct=r2(100 * c["highs"] / g_), top3Pct=r2(100 * c["top3"] / g_), topHalfPct=r2(100 * c["topHalf"] / g_),
            blowW=int(c["blowW"]), blowL=int(c["blowL"]), narW=int(c["narW"]), narL=int(c["narL"]),
            titles=int(c["titles"]), second=int(c["second"]), third=int(c["third"]), lastPlace=int(c["lastPlace"]),
            medals=int(c["titles"] + c["second"] + c["third"]), medalScore=int(3 * c["titles"] + 2 * c["second"] + c["third"]),
            regTitles=int(c["regTitles"]), ptsTitles=int(c["ptsTitles"]), apTitles=int(c["apTitles"]),
            playoffApps=int(c["playoffApps"]), playoffPct=r2(100 * c["playoffApps"] / c["fields"]) if c["fields"] else None,
            poW=int(c["poW"]), poL=int(c["poL"]), poPF=r2(c["poPF"]), poPA=r2(c["poPA"]),
            winningSeasons=int(c["winningSeasons"]), losingSeasons=int(c["losingSeasons"]),
            best=int(c["best"]) if c["best"] and c["best"] < 99 else None, optMissed=r2(c["optMissed"]),
            perfect=int(c["perfect"]), bench=r2(c["bench"]), draftValue=r2(c["draftValue"]), txValue=r2(c["txValue"]),
            waiverValue=r2(c["waiverValue"]), tradeValue=r2(c["tradeValue"]), txCount=int(c["txCount"]),
            trades=int(c["trades"]), offers=int(c["offers"]), declined=int(c["declined"]),
            failedClaims=int(c["failedClaims"]), rating=out["elo"]["current"].get(m),
            streaks=streaks_for(games_by_m[m], S, m, awards, {
                (s["year"], r["wk"]): r["coach"] is not None and r["coach"] >= 99.999
                for s in S for t in s["teams"] if t["owner"] == m
                for r in out["seasons"][str(s["year"])]["tw"].get(str(t["id"]), [])}))
        careers[m]["rival"] = rivals(h2h.get(m, {}))
    out["managers"] = careers

    # ------------------------------------------------------------------ players: all-time and by season
    def players_agg(years):
        pa = defaultdict(lambda: dict(total=0.0, st=0, pts=0.0, bench=0.0, wk=0, best=None, drafted=0, keepers=0,
                                      added=0, dropped=0, rings=0, seasons=[]))
        for pts, y, wk, tid, pi, starter in player_weeks:
            if y not in years:
                continue
            a_ = pa[pi]
            a_["total"] += pts; a_["wk"] += 1
            if starter:
                a_["st"] += 1; a_["pts"] += pts
            else:
                a_["bench"] += pts
            if y not in a_["seasons"]:
                a_["seasons"].append(y)
            if a_["best"] is None or pts > a_["best"][0]:
                a_["best"] = [r2(pts), y, wk, tid]
        for s in S:
            if s["year"] not in years:
                continue
            for p in s["picks"]:
                pa[p["pi"]]["drafted"] += 1; pa[p["pi"]]["keepers"] += p["keeper"]
            for x in s.get("tx", []):
                for pi in x["add"]:
                    pa[pi]["added"] += 1
                for pi in x["drop"]:
                    pa[pi]["dropped"] += 1
            A = awards[str(s["year"])]
            if A.get("champ"):
                fin = [g for g in s["games"] if g["tier"] == "WINNERS_BRACKET" and g["p"] == s["finalPeriod"]]
                ring = set()
                for g in fin:
                    for wk in {int(k): v for k, v in s["periodWeeks"].items()}.get(g["p"], [g["p"]]):
                        for r in s["lineups"].get(wk, {}).get(A["champ"], []):
                            if r[1] not in BENCH:
                                ring.add(r[0])
                for pi in ring:
                    pa[pi]["rings"] += 1
        return {str(pi): dict(total=r2(v["total"]), st=v["st"], pts=r2(v["pts"]), bench=r2(v["bench"]),
                              wk=v["wk"], avg=r2(v["pts"] / v["st"]) if v["st"] else None, best=v["best"],
                              drafted=v["drafted"], keepers=v["keepers"], added=v["added"],
                              dropped=v["dropped"], rings=v["rings"], seasons=v["seasons"])
                for pi, v in pa.items()}
    # how far real team scores land from ESPN's projection of the starting lineup (one week,
    # one team): the spread behind the win odds shown for upcoming games
    resid = []
    for s in S:
        for by in s["lineups"].values():
            for rows in by.values():
                st = [r for r in rows if r[1] not in BENCH]
                if st and all(r[3] is not None for r in st) and sum(r[3] for r in st) > 40:
                    resid.append(sum(r[2] or 0 for r in st) - sum(r[3] for r in st))
    if len(resid) > 30:
        mean = sum(resid) / len(resid)
        out["projSpread"] = dict(sd=r2((sum((x - mean) ** 2 for x in resid) / len(resid)) ** 0.5), n=len(resid))
    out["playersAll"] = players_agg({s["year"] for s in S})
    out["playersBy"] = {str(s["year"]): players_agg({s["year"]}) for s in S}

    # ------------------------------------------------------------------ records
    recs = []

    def add(rid, cat, group, name, desc, entries, unit="", low_name=None, reign=False, fmt="num"):
        entries = [e for e in entries if e.get("v") is not None]
        top = sorted(entries, key=lambda e: (-e["v"], e.get("y", 0), e.get("wk", 0)))[:TOP_N]
        rec = dict(id=rid, cat=cat, group=group, name=name, desc=desc, unit=unit, fmt=fmt, top=top)
        if low_name:
            rec["lowName"] = low_name
            rec["bottom"] = sorted(entries, key=lambda e: (e["v"], e.get("y", 0), e.get("wk", 0)))[:TOP_N]
        if reign:
            rec["reign"] = reign_history(entries)
        recs.append(rec)

    car = careers
    C = lambda key: [dict(m=m, v=car[m][key]) for m in car]
    add("c-wins", "career", "Results", "Total wins", "Most regular-season wins all-time.", C("w"), "wins")
    add("c-losses", "career", "Results", "Total losses", "Most regular-season losses all-time.", C("l"), "losses")
    add("c-winpct", "career", "Results", "Win percentage", "Best regular-season win percentage.", C("winPct"), "", "Worst win percentage", fmt="pct")
    add("c-apw", "career", "Results", "All-play wins", "Wins if you played every team every week.", C("apW"), "wins")
    add("c-apl", "career", "Results", "All-play losses", "Losses if you played every team every week.", C("apL"), "losses")
    add("c-appct", "career", "Results", "All-play win %", "Best all-play winning percentage.", C("apPct"), "", "Worst all-play win %", fmt="pct")
    add("c-pf", "career", "Scoring", "Total points", "Most regular-season points scored.", C("pf"), "pts")
    add("c-pa", "career", "Scoring", "Total opponent points", "Most points scored against.", C("pa"), "pts")
    add("c-ppg", "career", "Scoring", "Points per game", "Best regular-season scoring average.", C("ppg"), "pts", "Lowest points per game")
    add("c-share", "career", "Scoring", "Points share", "Average share of the league's weekly points.", C("share"), "%", "Lowest points share")
    add("c-luck", "career", "Luck & schedule", "Luckiest", "Wins above what your scores earned (all-play expectation).", C("luck"), "wins", "Least lucky")
    add("c-sos", "career", "Luck & schedule", "Toughest schedule", "Highest average opponent score.", C("sos"), "pts", "Easiest schedule")
    add("c-highs", "career", "Weekly finishes", "Weekly high scores", "Weeks with the league's top score.", C("highs"), "weeks")
    add("c-highpct", "career", "Weekly finishes", "High score rate", "Share of weeks with the top score.", C("highPct"), "%")
    add("c-lows", "career", "Weekly finishes", "Weekly low scores", "Weeks with the league's lowest score.", C("lows"), "weeks")
    add("c-top3", "career", "Weekly finishes", "Top-3 weeks", "Weeks finishing top 3 in scoring.", C("top3"), "weeks")
    add("c-tophalf", "career", "Weekly finishes", "Top-half weeks", "Weeks in the top half of scoring.", C("topHalf"), "weeks")
    add("c-tophalfpct", "career", "Weekly finishes", "Top-half rate", "Share of weeks in the top half.", C("topHalfPct"), "%", "Bottom-half rate")
    add("c-blowW", "career", "Margins", "Blowout wins", f"Wins by {BLOWOUT:.0f}+ points.", C("blowW"), "wins")
    add("c-blowL", "career", "Margins", "Blowout losses", f"Losses by {BLOWOUT:.0f}+ points.", C("blowL"), "losses")
    add("c-narW", "career", "Margins", "Narrow wins", f"Wins by under {NARROW:.0f} points.", C("narW"), "wins")
    add("c-narL", "career", "Margins", "Narrow losses", f"Losses by under {NARROW:.0f} points.", C("narL"), "losses")
    add("c-titles", "career", "Hardware", "Championships", "League titles won.", C("titles"), "titles")
    add("c-medals", "career", "Hardware", "Medals", "Top-3 finishes.", C("medals"), "medals")
    add("c-medalscore", "career", "Hardware", "Medal score", "3 per title, 2 per runner-up, 1 per third place.", C("medalScore"), "pts")
    add("c-reg", "career", "Hardware", "Regular-season titles", "Finished the regular season #1.", C("regTitles"), "titles")
    add("c-ptst", "career", "Hardware", "Points titles", "Led the league in points.", C("ptsTitles"), "titles")
    add("c-apt", "career", "Hardware", "All-play titles", "Best all-play record of a season.", C("apTitles"), "titles")
    add("c-winning", "career", "Hardware", "Winning seasons", "Seasons over .500.", C("winningSeasons"), "seasons")
    add("c-losing", "career", "Hardware", "Losing seasons", "Seasons under .500.", C("losingSeasons"), "seasons")
    add("c-poapps", "career", "Playoffs", "Playoff appearances", "Times making the playoffs.", C("playoffApps"), "")
    add("c-poW", "career", "Playoffs", "Playoff wins", "Winners-bracket wins.", C("poW"), "wins")
    add("c-poL", "career", "Playoffs", "Playoff losses", "Winners-bracket losses.", C("poL"), "losses")
    add("c-poPF", "career", "Playoffs", "Playoff points", "Points scored in winners-bracket games.", C("poPF"), "pts")
    add("c-coach", "career", "Lineups", "Lineup efficiency", "Points scored as a share of the best possible lineup.", C("coach"), "%", "Worst lineup efficiency")
    add("c-perfect", "career", "Lineups", "Perfect lineups", "Weeks starting the best possible lineup.", C("perfect"), "weeks")
    add("c-missed", "career", "Lineups", "Points left on bench", "Points lost to lineup decisions.", C("optMissed"), "pts")
    add("c-draft", "career", "Draft & moves", "Draft value", "Total draft points over expected.", C("draftValue"), "pts", "Worst draft value")
    add("c-txv", "career", "Draft & moves", "Transaction value", "Points gained from waivers and trades.", C("txValue"), "pts", "Worst transaction value")
    add("c-txc", "career", "Draft & moves", "Most transactions", "Waiver and free-agent moves.", C("txCount"), "moves")
    add("c-trades", "career", "Draft & moves", "Most trades", "Trades completed.", C("trades"), "trades")
    add("c-offers", "career", "Draft & moves", "Most trade offers", "Trade proposals sent.", C("offers"), "offers")
    add("c-rating", "career", "Results", "League rating", "Elo rating from every game played.", C("rating"), "", "Lowest league rating")
    add("c-oppshare", "career", "Scoring", "Opponent points share", "Average share of the league's weekly points scored by your opponents.", C("oppShare"), "%", "Lowest opponent points share")
    add("c-top3pct", "career", "Weekly finishes", "Top-3 rate", "Share of weeks finishing top 3 in scoring.", C("top3Pct"), "%")
    add("c-lastplace", "career", "Hardware", "Last-place finishes", "Seasons finishing dead last.", C("lastPlace"), "seasons")
    add("c-popct", "career", "Playoffs", "Playoff appearance rate", "Share of seasons making the playoffs (a season counts once its playoff field is set).", C("playoffPct"), "%")
    add("c-poPA", "career", "Playoffs", "Opponent playoff points", "Points scored against in winners-bracket games.", C("poPA"), "pts")
    add("c-waiverv", "career", "Draft & moves", "Waiver value", "Points gained from waiver and free-agent moves.", C("waiverValue"), "pts", "Worst waiver value")
    add("c-tradev", "career", "Draft & moves", "Trade value", "Points gained from trades.", C("tradeValue"), "pts", "Worst trade value")
    # position rooms: starter points per regular-season game at each position
    pos_tot = defaultdict(lambda: defaultdict(float)); pos_n = defaultdict(int)
    for s in S:
        for t in s["teams"]:
            for r in out["seasons"][str(s["year"])]["tw"].get(str(t["id"]), []):
                pos_n[t["owner"]] += 1
                for k, v in (r.get("pos") or {}).items():
                    pos_tot[t["owner"]][k] += v
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        add(f"c-pos-{pos.lower().replace('/', '')}", "career", "Position rooms", f"{pos} points per game",
            f"Average points from starting {pos}s in a regular-season game.",
            [dict(m=m, v=r2(pos_tot[m][pos] / pos_n[m])) for m in pos_n if pos_n[m]], "pts", f"Lowest {pos} points per game")

    SE = [dict(m=owner_of[(y, t)], y=y, tid=t, **out["seasons"][str(y)]["team"][str(t)]) for (y, t) in season_team]

    def SV(key):
        return [dict(m=e["m"], y=e["y"], tid=e["tid"], v=e[key]) for e in SE if e["games"]]
    add("s-score", "season", "Results", "Season score", "Our 0–100 grade of a regular season.", SV("score"), "", "Lowest season score", reign=True)
    add("s-wins", "season", "Results", "Most wins", "Regular-season wins.", SV("w"), "wins", reign=True)
    add("s-losses", "season", "Results", "Most losses", "Regular-season losses.", SV("l"), "losses")
    add("s-apw", "season", "Results", "Most all-play wins", "All-play wins in a season.", SV("apW"), "wins", reign=True)
    add("s-appct", "season", "Results", "Best all-play %", "All-play win % in a season.", SV("apPct"), "", "Worst all-play %", fmt="pct")
    add("s-pf", "season", "Scoring", "Most points", "Regular-season points.", SV("pf"), "pts", "Fewest points", reign=True)
    add("s-pa", "season", "Scoring", "Most opponent points", "Points scored against.", SV("pa"), "pts", "Fewest opponent points")
    add("s-share", "season", "Scoring", "Highest points share", "Average weekly share of league points.", SV("share"), "%", "Lowest points share")
    add("s-luck", "season", "Luck & schedule", "Luckiest season", "Wins above all-play expectation.", SV("luck"), "wins", "Unluckiest season")
    add("s-sos", "season", "Luck & schedule", "Toughest schedule", "Average opponent score.", SV("sos"), "pts", "Easiest schedule")
    add("s-highs", "season", "Weekly finishes", "Most weekly high scores", "Weeks with the top score.", SV("highs"), "weeks")
    add("s-lows", "season", "Weekly finishes", "Most weekly low scores", "Weeks with the lowest score.", SV("lows"), "weeks")
    add("s-tophalf", "season", "Weekly finishes", "Most top-half weeks", "Weeks in the top half.", SV("topHalf"), "weeks", "Fewest top-half weeks")
    add("s-blowW", "season", "Margins", "Most blowout wins", f"Wins by {BLOWOUT:.0f}+.", SV("blowW"), "wins")
    add("s-blowL", "season", "Margins", "Most blowout losses", f"Losses by {BLOWOUT:.0f}+.", SV("blowL"), "losses")
    add("s-narW", "season", "Margins", "Most narrow wins", f"Wins by under {NARROW:.0f}.", SV("narW"), "wins")
    add("s-narL", "season", "Margins", "Most narrow losses", f"Losses by under {NARROW:.0f}.", SV("narL"), "losses")
    add("s-coach", "season", "Lineups", "Best lineup efficiency", "Season points / best possible.", SV("coach"), "%", "Worst lineup efficiency")
    add("s-missed", "season", "Lineups", "Most points left on bench", "Season points lost to lineup choices.", SV("optMissed"), "pts", "Fewest points left on bench")
    add("s-perfect", "season", "Lineups", "Most perfect lineups", "Weeks starting the best possible lineup.", SV("perfect"), "weeks")
    add("s-draft", "season", "Draft & moves", "Best draft", "Draft points over expected.", SV("draftValue"), "pts", "Worst draft")
    add("s-txv", "season", "Draft & moves", "Best transaction season", "Points gained from moves.", SV("txValue"), "pts", "Worst transaction season")
    add("s-waiver", "season", "Draft & moves", "Best waiver season", "Points gained from waiver/free-agent moves.", SV("waiverValue"), "pts", "Worst waiver season")
    add("s-txc", "season", "Draft & moves", "Most transactions", "Waiver and free-agent moves in a season.", SV("txCount"), "moves", "Fewest transactions")
    add("s-apl", "season", "Results", "Most all-play losses", "All-play losses in a season.", SV("apL"), "losses")
    add("s-top3", "season", "Weekly finishes", "Most top-3 weeks", "Weeks finishing top 3 in scoring.", SV("top3"), "weeks")
    add("s-oppshare", "season", "Scoring", "Highest opponent points share", "Average weekly share of league points scored by your opponents.", SV("oppShare"), "%", "Lowest opponent points share")
    add("s-trade", "season", "Draft & moves", "Best trade season", "Points gained from trades in a season.", SV("tradeValue"), "pts", "Worst trade season")
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        pk = pos.lower().replace("/", "")
        add(f"s-pos-{pk}", "season", "Position rooms", f"Most {pos} points in a season", f"Regular-season points from a team's starting {pos}s.",
            [dict(m=owner_of[(y, t)], y=y, tid=t, v=out["seasons"][str(y)]["posRoom"].get(str(t), {}).get(pos))
             for (y, t) in season_team if out["seasons"][str(y)]["team"][str(t)]["games"]], "pts", f"Fewest {pos} points in a season")

    def MV(sides, key, playoff):
        return [dict(m=x["m"], y=x["y"], wk=x["p"], tid=x["tid"], opp=x["om"], otid=x["opp"], v=key(x),
                     score=[x["v"], x["ov"]]) for x in sides if (x["tier"] == "WINNERS_BRACKET") == playoff
                and (playoff or x["tier"] == "NONE")]
    reg_sides = [x for x in all_sides if x["tier"] == "NONE"]
    po_sides = [x for x in all_sides if x["tier"] == "WINNERS_BRACKET"]
    add("m-pts", "matchup", "Regular season", "Most points in a game", "Highest single-game score.", MV(all_sides, lambda x: x["v"], False), "pts", "Fewest points in a game", reign=True)
    add("m-comb", "matchup", "Regular season", "Highest combined score", "Both teams' points together.",
        [e for e in MV(all_sides, lambda x: round(x["v"] + x["ov"], 2), False) if e["score"][0] >= e["score"][1]], "pts", "Lowest combined score", reign=True)
    add("m-blow", "matchup", "Regular season", "Biggest blowout", "Largest margin of victory.",
        [e for e in MV(all_sides, lambda x: round(x["v"] - x["ov"], 2), False) if e["v"] > 0], "pts", reign=True)
    add("m-narrow", "matchup", "Regular season", "Narrowest win", "Smallest margin of victory.",
        [dict(e, v=-e["v"]) for e in MV(all_sides, lambda x: round(x["v"] - x["ov"], 2), False) if e["v"] > 0], "pts", fmt="neg")
    add("m-share", "matchup", "Regular season", "Highest matchup share", "Share of the game's combined points.", MV(all_sides, lambda x: x["share"], False), "%", "Lowest matchup share")
    add("m-bench", "matchup", "Regular season", "Most bench points", "Points scored by the bench in a week.", MV(all_sides, lambda x: round(x["bench"], 2), False), "pts")
    add("m-missed", "matchup", "Regular season", "Most points left on bench", "Best possible lineup minus actual.",
        MV(all_sides, lambda x: round((x["opt"] or x["v"]) - x["v"], 2), False), "pts")
    # Playoff rounds lasted two weeks in some seasons and one week in others, so playoff game
    # records are per week: a two-week total is divided by two (scores shown the same way).
    wk_in = {(s_["year"], int(p)): len(w) for s_ in S for p, w in s_["periodWeeks"].items()}
    per_wk = [dict(x, v=round(x["v"] / wk_in.get((x["y"], x["p"]), 1), 2), ov=round(x["ov"] / wk_in.get((x["y"], x["p"]), 1), 2))
              for x in all_sides if x["tier"] == "WINNERS_BRACKET"]
    PER = " Per week: two-week rounds (2024 and 2025) are halved so they compare fairly with one-week rounds."
    add("p-pts", "matchup", "Playoffs", "Most playoff points", "Highest score in a playoff game." + PER, MV(per_wk, lambda x: x["v"], True), "pts a week", "Fewest playoff points")
    add("p-comb", "matchup", "Playoffs", "Highest playoff combined", "Both teams' points in a playoff game." + PER,
        [e for e in MV(per_wk, lambda x: round(x["v"] + x["ov"], 2), True) if e["score"][0] >= e["score"][1]], "pts a week", "Lowest playoff combined")
    add("p-blow", "matchup", "Playoffs", "Biggest playoff win", "Largest playoff margin." + PER,
        [e for e in MV(per_wk, lambda x: round(x["v"] - x["ov"], 2), True) if e["v"] > 0], "pts a week")
    add("p-narrow", "matchup", "Playoffs", "Narrowest playoff win", "Smallest playoff margin." + PER,
        [dict(e, v=-e["v"]) for e in MV(per_wk, lambda x: round(x["v"] - x["ov"], 2), True) if e["v"] > 0], "pts a week", fmt="neg")

    # player records
    pw_entries = [dict(m=owner_of[(y, tid)], y=y, wk=wk, tid=tid, pi=pi, v=pts) for pts, y, wk, tid, pi, st in player_weeks if st]
    add("pl-week", "player", "Player weeks", "Best player week", "Most points by a started player in one week.", pw_entries, "pts", reign=True)
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        add(f"pl-week-{pos.lower().replace('/', '')}", "player", "Player weeks", f"Best {pos} week", f"Most points by a started {pos}.",
            [e for e in pw_entries if pos_of(e["pi"]) == pos], "pts")
    ps_entries = []
    for s in S:
        for pi, d in out["seasons"][str(s["year"])]["players"].items():
            for tid, a_ in d.items():
                ps_entries.append(dict(m=owner_of[(s["year"], int(tid))], y=s["year"], tid=int(tid), pi=int(pi), v=a_["pts"]))
    add("pl-season", "player", "Player seasons", "Best player season for a team", "Most started points one player gave one team in a season (playoff and Toilet Bowl weeks included).", ps_entries, "pts")
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        add(f"pl-season-{pos.lower().replace('/', '')}", "player", "Player seasons", f"Best {pos} season for a team",
            f"Most started points one {pos} gave one team in a season (playoff and Toilet Bowl weeks included).", [e for e in ps_entries if pos_of(e["pi"]) == pos], "pts")
    bench_weeks = [dict(m=owner_of[(y, tid)], y=y, wk=wk, tid=tid, pi=pi, v=pts) for pts, y, wk, tid, pi, st in player_weeks if not st]
    add("pl-benchweek", "player", "Player weeks", "Biggest bench week", "Most points scored by a benched player.", bench_weeks, "pts")
    # real NFL stats from started players
    team_week_stat = defaultdict(lambda: defaultdict(float))
    team_season_stat = defaultdict(lambda: defaultdict(float))
    career_stat = defaultdict(lambda: defaultdict(float))
    player_week_stat = defaultdict(list)
    player_season_stat = defaultdict(lambda: defaultdict(float))
    for (y, wk, tid, pi), st in starter_stats.items():
        m = owner_of[(y, tid)]
        for k, v in st.items():
            if k == "105" and pos_of(pi) != "D/ST":
                continue
            team_week_stat[(y, wk, tid)][k] += v
            team_season_stat[(y, tid)][k] += v
            career_stat[m][k] += v
            player_week_stat[k].append(dict(m=m, y=y, wk=wk, tid=tid, pi=pi, v=v))
            player_season_stat[k][(y, tid, pi)] += v
    for k, label in STAT_NAMES.items():
        add(f"st-c-{k}", "stats", "All-time (starters)", f"Most {label}", f"Total {label} by a manager's starters, all-time.",
            [dict(m=m, v=round(d.get(k, 0), 1)) for m, d in career_stat.items()], "")
        add(f"st-s-{k}", "stats", "Season (starters)", f"Most {label} in a season", f"{label.capitalize()} by a team's starters in one season.",
            [dict(m=owner_of[(y, t)], y=y, tid=t, v=round(d.get(k, 0), 1)) for (y, t), d in team_season_stat.items()], "")
        add(f"st-w-{k}", "stats", "Single week (team)", f"Most {label} in a week", f"{label.capitalize()} by a team's starters in one week.",
            [dict(m=owner_of[(y, t)], y=y, wk=wk, tid=t, v=round(d.get(k, 0), 1)) for (y, wk, t), d in team_week_stat.items()], "")
        add(f"st-p-{k}", "stats", "Single week (player)", f"Most {label} by a player", f"{label.capitalize()} by one started player in a week.",
            player_week_stat[k], "")
        add(f"st-ps-{k}", "stats", "Season (player)", f"Most {label} by a player in a season", f"{label.capitalize()} one player gave one team's lineup in a season.",
            [dict(m=owner_of[(y, t)], y=y, tid=t, pi=pi, v=round(v, 1)) for (y, t, pi), v in player_season_stat[k].items()], "")

    # draft and transaction records
    pick_entries, tx_entries, trade_entries = [], [], []
    for s in S:
        y = s["year"]
        if not s["champ"]:
            pass
        for p, pv in zip(s["picks"], out["seasons"][str(y)]["picks"]):
            pick_entries.append(dict(m=owner_of[(y, p["team"])], y=y, tid=p["team"], pi=p["pi"], v=pv["v"],
                                     pick=[p["r"], p["n"]]))
        for x, xv in zip(s.get("tx", []), out["seasons"][str(y)]["tx"]):
            tx_entries.append(dict(m=owner_of[(y, x["team"])], y=y, wk=x["wk"], tid=x["team"], v=xv["v"],
                                   add=x["add"], drop=x["drop"]))
        for x, xv in zip(s.get("trades", []), out["seasons"][str(y)]["trades"]):
            for t, v in xv["v"].items():
                trade_entries.append(dict(m=owner_of[(y, int(t))], y=y, wk=x["wk"], tid=int(t), v=v,
                                          got=x["sides"][t], gave=[pi for o, got in x["sides"].items() if o != t for pi in got]))
    add("d-pick", "draft", "Draft", "Best draft pick", "Season points over what that pick usually produces.", pick_entries, "pts", "Worst draft pick")
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        add(f"d-pick-{pos.lower().replace('/', '')}", "draft", "Draft", f"Best {pos} pick", f"Best {pos} draft value.",
            [e for e in pick_entries if pos_of(e["pi"]) == pos], "pts", f"Worst {pos} pick")
    add("d-keeper", "draft", "Draft", "Best keeper", "Keeper picks by draft value.", [e for e, p in zip(pick_entries, [p for s in S for p in s["picks"]]) if p["keeper"]], "pts", "Worst keeper")
    for pos in ("QB", "RB", "WR", "TE", "K", "D/ST"):
        pk = pos.lower().replace("/", "")
        add(f"d-season-{pk}", "draft", "Draft by position", f"Best {pos} draft", f"A team's total draft value at {pos} in one season.",
            [dict(m=owner_of[(y, t)], y=y, tid=t, v=(out["seasons"][str(y)]["grades"].get(str(t), {}).get("pos") or {}).get(pos))
             for (y, t) in season_team], "pts", f"Worst {pos} draft")
        by_m = defaultdict(list)
        for e in pick_entries:
            if pos_of(e["pi"]) == pos and e["v"] is not None:
                by_m[e["m"]].append(e["v"])
        add(f"d-career-{pk}", "draft", "Draft by position", f"Best {pos} drafter", f"Average draft value per {pos} picked, all-time.",
            [dict(m=m, v=r2(sum(v) / len(v))) for m, v in by_m.items()], "pts", f"Worst {pos} drafter")
    add("t-waiver", "draft", "Transactions", "Best waiver move", "Starter points gained minus points the dropped player scored for rivals.", tx_entries, "pts", "Worst waiver move")
    add("t-trade", "draft", "Transactions", "Best trade", "Starter points gained minus points given up.", trade_entries, "pts", "Worst trade")

    # streak records (career)
    for key, name, desc in (("win", "Longest win streak", "Consecutive wins (all games)."),
                            ("loss", "Longest losing streak", "Consecutive losses (all games)."),
                            ("high", "Longest high-score streak", "Consecutive weeks with the top score."),
                            ("topHalf", "Longest top-half streak", "Consecutive top-half weeks."),
                            ("bottomHalf", "Longest bottom-half streak", "Consecutive bottom-half weeks."),
                            ("playoffs", "Playoff appearance streak", "Consecutive seasons making the playoffs."),
                            ("winningSeasons", "Winning-season streak", "Consecutive seasons over .500."),
                            ("top3", "Longest top-3 streak", "Consecutive weeks finishing top 3 in scoring."),
                            ("perfect", "Perfect-lineup streak", "Consecutive weeks starting the best possible lineup."),
                            ("titles", "Championship streak", "Consecutive titles."),
                            ("titleGames", "Title-game streak", "Consecutive seasons reaching the championship game."),
                            ("medals", "Medal streak", "Consecutive top-3 finishes.")):
        add(f"k-{key}", "streaks", "Streaks", name, desc,
            [dict(m=m, v=c["streaks"]["best"].get(key, 0), y=c["streaks"]["bestAt"].get(key, [None])[0],
                  wk=c["streaks"]["bestAt"].get(key, [None, None])[1]) for m, c in careers.items()], "")
    for key, name, desc in (("title", "Title drought", "Completed seasons since the last championship (or ever)."),
                            ("playoffs", "Playoff drought", "Completed seasons since the last playoff trip."),
                            ("high", "High-score drought", "Weeks since the last weekly high score."),
                            ("topHalf", "Top-half drought", "Weeks since the last top-half score."),
                            ("perfect", "Perfect-lineup drought", "Weeks since the last perfect lineup."),
                            ("winningSeasons", "Winning-season drought", "Completed seasons since the last winning record."),
                            ("titleGames", "Title-game drought", "Completed seasons since the last championship game."),
                            ("medals", "Medal drought", "Completed seasons since the last top-3 finish.")):
        add(f"k-dry-{key}", "streaks", "Droughts", name, desc,
            [dict(m=m, v=c["streaks"]["drought"].get(key, 0)) for m, c in careers.items()], "")
    # ---- reigns for all-time records that build up week by week (regular season): who led after
    # each week. A reign starts when someone passes the leader; "v0" is the mark when they took over
    # and "v" the mark when they lost it (or now).
    timeline = sorted(((s["year"], r["wk"], t["owner"], r) for s in S for t in s["teams"]
                       for r in out["seasons"][str(s["year"])]["tw"].get(str(t["id"]), [])), key=lambda x: (x[0], x[1]))
    tot = defaultdict(lambda: defaultdict(float))
    won, lost = (lambda r: r["res"] == "W"), (lambda r: r["res"] == "L")
    CUM = {"c-wins": won, "c-losses": lost, "c-apw": lambda r: r["apW"], "c-apl": lambda r: r["apL"],
           "c-pf": lambda r: r["pts"], "c-pa": lambda r: r["oppPts"], "c-highs": lambda r: r["high"], "c-lows": lambda r: r["low"],
           "c-top3": lambda r: r["top3"], "c-tophalf": lambda r: r["topHalf"],
           "c-blowW": lambda r: won(r) and r["pts"] - r["oppPts"] >= BLOWOUT, "c-blowL": lambda r: lost(r) and r["oppPts"] - r["pts"] >= BLOWOUT,
           "c-narW": lambda r: won(r) and r["pts"] - r["oppPts"] < NARROW, "c-narL": lambda r: lost(r) and r["oppPts"] - r["pts"] < NARROW}
    MIN_GAMES = 14   # rate records need a season's worth of games
    RATE = {"c-winpct": lambda t: (t["c-wins"] + t["ties"] / 2) / t["games"],
            "c-appct": lambda t: (t["c-apw"] + t["apT"] / 2) / max(1, t["c-apw"] + t["c-apl"] + t["apT"]),
            "c-ppg": lambda t: t["c-pf"] / t["games"]}
    DIGITS = {"c-winpct": 4, "c-appct": 4}
    holder, career_reigns = {}, defaultdict(list)
    for (y, wk), grp in groupby(timeline, key=lambda x: (x[0], x[1])):
        for _, _, m, r in grp:
            t = tot[m]
            t["games"] += 1; t["ties"] += r["res"] == "T"; t["apT"] += r.get("apT", 0)
            for rid, f in CUM.items():
                t[rid] += f(r)
        for rid in list(CUM) + list(RATE):
            vals = {m: (RATE[rid](t) if rid in RATE else t[rid]) for m, t in tot.items()
                    if rid not in RATE or t["games"] >= MIN_GAMES}
            if not vals or max(vals.values()) <= 0:
                continue
            cur = holder.get(rid)
            top = max(vals, key=lambda m: (vals[m], cur is not None and m == cur["m"], tot[m]["c-pf"]))
            if cur is None or (top != cur["m"] and vals[top] > vals.get(cur["m"], float("-inf"))):
                cur = holder[rid] = dict(m=top, y=y, wk=wk, v0=round(vals[top], DIGITS.get(rid, 2)))
                career_reigns[rid].append(cur)
            cur["v"] = round(vals[cur["m"]], DIGITS.get(rid, 2))
    for rec in recs:
        if rec["id"] in career_reigns:
            rec["reign"] = career_reigns[rec["id"]]
            rec["lead"] = True   # a running total: the "record" is whoever leads
    out["records"] = recs

    # ------------------------------------------------------------------ milestones
    ms_hit, watch = [], []
    for m, gl in games_by_m.items():
        tot = defaultdict(float)
        idx = defaultdict(int)
        week_rows = []
        for s in S:
            y = s["year"]
            t = next((t for t in s["teams"] if t["owner"] == m), None)
            if not t:
                continue
            for r in out["seasons"][str(y)]["tw"][str(t["id"])]:
                week_rows.append((y, r))
        for y, r in week_rows:
            inc = dict(wins=1 if r["res"] == "W" else 0, points=r["pts"], apWins=r["apW"], highs=1 if r["high"] else 0,
                       topHalf=1 if r["topHalf"] else 0, losses=1 if r["res"] == "L" else 0, oppPoints=r["oppPts"],
                       apLosses=r["apL"], lows=1 if r["low"] else 0, bottomHalf=0 if r["topHalf"] else 1)
            for k, v in inc.items():
                tot[k] += v
                th = MILESTONES[k]
                while idx[k] < len(th) and tot[k] >= th[idx[k]]:
                    ms_hit.append(dict(m=m, kind=k, n=th[idx[k]], y=y, wk=r["wk"]))
                    idx[k] += 1
        for k, th in MILESTONES.items():
            if idx[k] < len(th) and k in MILESTONE_WATCH:
                watch.append(dict(m=m, kind=k, next=th[idx[k]], left=r2(th[idx[k]] - tot[k]), have=r2(tot[k])))
    watch.sort(key=lambda w: w["left"] / w["next"])
    out["milestones"] = dict(hit=ms_hit, watch=watch, labels=MILESTONE_LABEL)

    # ------------------------------------------------------------------ badges
    out["badges"] = badges(S, out, awards, owner_of, all_sides)

    # ------------------------------------------------------------------ league activity feed
    feed = []
    for rec in recs:
        for r in rec.get("reign", [])[1:]:
            if r.get("y") and r.get("wk"):
                feed.append(dict(y=r["y"], wk=r["wk"], type="record", rec=rec["id"], m=r["m"], v=r.get("v0", r["v"]),
                                 **({"lead": True} if rec.get("lead") else {})))
    for h in ms_hit:
        feed.append(dict(y=h["y"], wk=h["wk"], type="milestone", m=h["m"], kind=h["kind"], n=h["n"]))
    for b in out["badges"]:
        for e in b["earned"]:
            if e.get("wk"):
                feed.append(dict(y=e["y"], wk=e["wk"], type="badge", badge=b["id"], m=e["m"]))
    feed.sort(key=lambda f: (-f["y"], -f["wk"]))
    out["feed"] = feed[:400]

    # ------------------------------------------------------------------ playoff and title odds
    for s in S:
        x = out["seasons"][str(s["year"])]
        weeks = sorted({g["p"] for g in s["games"] if g["tier"] == "NONE"})
        if not weeks:
            continue
        if not s["champ"]:
            x["odds"] = simulate_odds(s, None, 10000)
            if "_live" in x["odds"]: x["oddsLive"] = x["odds"].pop("_live")   # odds for each combination of this week's results
            sc = clinch_scenarios(s)
            if sc: x["scen"] = sc
        hist = {w: simulate_odds(s, w, 1500) for w in weeks}
        x["oddsWeeks"] = dict(weeks=weeks, po={str(t["id"]): [hist[w][str(t["id"])]["po"] for w in weeks] for t in s["teams"]},
                              title={str(t["id"]): [hist[w][str(t["id"])]["title"] for w in weeks] for t in s["teams"]})
    return out


def seed_order(B):
    """Seeds in bracket order for B slots: 1 plays B, and 1 and 2 can only meet in the final."""
    o = [1]
    while len(o) < B:
        n = len(o) * 2 + 1
        o = [v for i, x in enumerate(o) for v in ((n - x, x) if i % 2 else (x, n - x))]
    return o


def clinch_scenarios(s, upto=None):
    """The playoff picture for the last weeks of a regular season: who is in, who is out, and what this
    week's results decide for everyone else ("in with a win", "out with a loss and a Rob win").
    Every combination of the remaining regular-season games is played out (15 games at most, so the
    last three weeks of a 10-team league); future ties are not considered. Teams level on wins are
    separated by a tiebreak we cannot know ahead (points), so a team is "in" in an outcome only if it
    is in whoever wins the tiebreaks, and "out" only if it is out whoever wins them.
    upto = w: as things stood after week w (for the tests). Returns None when there is nothing to say."""
    reg = [g for g in s["games"] if g["tier"] == "NONE"]
    if upto is None:
        if s.get("regDone") or s.get("champ"): return None
        played = reg
        rest = [(u["p"], u["h"], u["a"]) for u in s.get("upcoming", []) if u.get("tier", "NONE") == "NONE"]
    else:
        played = [g for g in reg if g["p"] <= upto]
        rest = [(g["p"], g["h"], g["a"]) for g in reg if g["p"] > upto]
    rest.sort()
    n = len(rest)
    if not n or n > 15: return None
    tids = [t["id"] for t in s["teams"]]
    n_po = s["playoffTeams"]
    w0 = {t: 0.0 for t in tids}
    for g in played:
        if g["win"] == "HOME": w0[g["h"]] += 1
        elif g["win"] == "AWAY": w0[g["a"]] += 1
        else: w0[g["h"]] += .5; w0[g["a"]] += .5
    P = rest[0][0]
    IN = {t: bytearray(1 << n) for t in tids}
    OUT = {t: bytearray(1 << n) for t in tids}
    for mask in range(1 << n):            # bit i set: the home team of game i wins
        w = dict(w0)
        for i, (_, h, a) in enumerate(rest):
            w[h if mask >> i & 1 else a] += 1
        for t in tids:
            ge = sum(1 for o in tids if o != t and w[o] >= w[t])
            gt = sum(1 for o in tids if o != t and w[o] > w[t])
            IN[t][mask] = ge <= n_po - 1
            OUT[t][mask] = gt >= n_po
    week = [i for i, g in enumerate(rest) if g[0] == P]
    every = range(1 << n)
    out = {}
    for t in tids:
        mine = [i for i, g in enumerate(rest) if t in (g[1], g[2])]
        won = lambda m, i: bool(m >> i & 1) == (rest[i][1] == t)         # t won game i in outcome m
        if all(IN[t][m] for m in every): out[str(t)] = dict(st="in"); continue
        if all(OUT[t][m] for m in every): out[str(t)] = dict(st="out"); continue
        gi = next((i for i in mine if i in week), None)
        res = lambda j, home: [rest[j][1], rest[j][2]] if home else [rest[j][2], rest[j][1]]   # [winner, loser]
        others = [(j, home) for j in week if j != gi for home in (True, False)]
        def conds(arr, me):   # the simplest results this week that settle it: own result alone, or with one other game
            ms = [m for m in every if gi is None or won(m, gi) == (me == "W")] if me else list(every)
            if me and gi is None: return []
            if ms and all(arr[m] for m in ms): return [dict(me=me)] if me else []
            got = []
            for j, home in others:
                sub = [m for m in ms if bool(m >> j & 1) == home]
                if sub and all(arr[m] for m in sub): got.append(dict(me=me, g=res(j, home)))
            return got
        c = conds(IN[t], "W") or conds(IN[t], None)
        e = conds(OUT[t], "L") or conds(OUT[t], None)
        own = bool(mine) and all(IN[t][m] for m in every if all(won(m, i) for i in mine))
        out[str(t)] = dict(st="alive", c=c[:3], e=e[:3], own=own, left=len(mine))
    return dict(p=P, left=len({g[0] for g in rest}), teams=out)


def simulate_odds(s, upto, n_sims):
    """Chance (%) of making the playoffs, getting a bye, reaching the final and winning the title.

    upto = None: from where the season stands now (finished games are fixed, ESPN's projection is
    used for winners-bracket games in play; other games use the team's average). upto = w: as things stood after regular-season week w, for the
    odds-by-week chart. Each remaining score is drawn from a normal curve around the team's scoring
    average (pulled a little toward the league average) with the league's week-to-week spread.
    The same data always gives the same numbers (the random seed is fixed)."""
    rng = random.Random(s["year"] * 1000 + (upto or 0))
    tids = [t["id"] for t in s["teams"]]
    reg = [g for g in s["games"] if g["tier"] == "NONE"]
    later = [(u["p"], u["h"], u["a"]) for u in s.get("upcoming", []) if u.get("tier", "NONE") == "NONE"]
    played = [g for g in reg if upto is None or g["p"] <= upto]
    rest = [(g["p"], g["h"], g["a"]) for g in reg if upto is not None and g["p"] > upto] + later
    pts = defaultdict(list)
    w0, pf0 = defaultdict(float), defaultdict(float)
    for g in played:
        pts[g["h"]].append(g["hs"]); pts[g["a"]].append(g["as_"])
        pf0[g["h"]] += g["hs"]; pf0[g["a"]] += g["as_"]
        if g["win"] == "HOME": w0[g["h"]] += 1
        elif g["win"] == "AWAY": w0[g["a"]] += 1
        else: w0[g["h"]] += .5; w0[g["a"]] += .5
    allp = [v for l in pts.values() for v in l]
    lg = sum(allp) / len(allp) if allp else 115.0
    dev = [v - sum(l) / len(l) for l in pts.values() for v in l if len(l) > 2]
    sd = max(15.0, (sum(d * d for d in dev) / len(dev)) ** .5) if len(dev) > 10 else 24.0
    mu = {t: (sum(pts[t]) + 4 * lg) / (len(pts[t]) + 4) for t in tids}
    n_po = s["playoffTeams"]
    B = 2 ** max(1, math.ceil(math.log2(max(2, n_po))))
    R = int(math.log2(B)); first = s["finalPeriod"] - R + 1
    order = seed_order(B)
    wks = lambda p: len(s["periodWeeks"].get(str(p), [p]))
    fixed_seeds = upto is None and s["regDone"] and all(t.get("seed") for t in s["teams"])
    actual, proj = {}, {}
    if upto is None:
        for g in s["games"]:
            if g["tier"] == "WINNERS_BRACKET":
                actual[(g["p"], frozenset((g["h"], g["a"])))] = g["h"] if g["win"] == "HOME" else g["a"]
        for u in s.get("upcoming", []):
            if u.get("tier") == "WINNERS_BRACKET" and u.get("hp") and u.get("ap"):
                # projected final, points already scored, and the share of the projection still to play:
                # only that share can still vary (a team that is done keeps its score)
                pr = {}
                for t_, pj, lv in ((u["h"], u["hp"], u.get("hl")), (u["a"], u["ap"], u.get("al"))):
                    lv = lv or 0.0
                    pr[t_] = (pj, lv, max(0.0, min(1.0, (pj - lv) / pj)) if pj else 1.0)
                proj[(u["p"], frozenset((u["h"], u["a"])))] = pr
    cnt = {t: dict(po=0, bye=0, final=0, title=0, wins=0.0) for t in tids}
    # The week in play: odds are also counted for every combination of its results ("what it means"
    # on the live page weighs each combination by the live win chances, so every team's odds move).
    cur_p = min((u["p"] for u in s.get("upcoming", [])), default=None) if upto is None else None
    joint = defaultdict(lambda: dict(n=0, o=defaultdict(lambda: [0, 0, 0, 0])))
    MET = ("po", "bye", "final", "title")
    for _ in range(n_sims):
        w, pf = dict(w0), dict(pf0)
        res = {}
        for p_, h, a in rest:
            hs, as_ = rng.gauss(mu[h], sd), rng.gauss(mu[a], sd)
            pf[h] = pf.get(h, 0) + hs; pf[a] = pf.get(a, 0) + as_
            if hs > as_: w[h] = w.get(h, 0) + 1
            else: w[a] = w.get(a, 0) + 1
            if p_ == cur_p:
                res[f"{h}-{a}"] = 1 if hs > as_ else 0
        got = {t: set() for t in tids}
        if fixed_seeds:
            by_seed = {t["seed"]: t["id"] for t in s["teams"]}
        else:
            ranked = sorted(tids, key=lambda t: (-w.get(t, 0), -pf.get(t, 0)))
            by_seed = {i + 1: t for i, t in enumerate(ranked)}
        for t in tids:
            cnt[t]["wins"] += w.get(t, 0)
        slots = [by_seed.get(sd_) if sd_ <= n_po else None for sd_ in order]
        for sd_ in range(1, n_po + 1):
            cnt[by_seed[sd_]]["po"] += 1; got[by_seed[sd_]].add("po")
        for i in range(0, B, 2):
            if (slots[i] is None) != (slots[i + 1] is None):
                t_ = slots[i] if slots[i] is not None else slots[i + 1]
                cnt[t_]["bye"] += 1; got[t_].add("bye")
        for r in range(R):
            p, nxt = first + r, []
            if len(slots) == 2:
                for t in slots:
                    if t is not None: cnt[t]["final"] += 1; got[t].add("final")
            for i in range(0, len(slots), 2):
                a, b = slots[i], slots[i + 1]
                if a is None or b is None:
                    nxt.append(a if b is None else b); continue
                key = (p, frozenset((a, b)))
                if key in actual:
                    nxt.append(actual[key]); continue
                k = wks(p)
                if key in proj:   # in play: vary only what is left, and never below the points already in
                    (pa_, la, fa), (pb_, lb, fb) = proj[key][a], proj[key][b]
                    sa_ = max(la, rng.gauss(pa_, sd * (k * fa) ** .5)); sb_ = max(lb, rng.gauss(pb_, sd * (k * fb) ** .5))
                else:
                    sa_, sb_ = rng.gauss(mu[a] * k, sd * k ** .5), rng.gauss(mu[b] * k, sd * k ** .5)
                win_ = a if sa_ > sb_ else b
                nxt.append(win_)
                if p == cur_p:
                    res[f"{a}-{b}"] = 1 if win_ == a else 0   # a = the upper slot; the page matches either order
            slots = nxt
        if slots and slots[0] is not None:
            cnt[slots[0]]["title"] += 1; got[slots[0]].add("title")
        if res:
            c = joint[tuple(sorted(res.items()))]; c["n"] += 1
            for t in tids:
                for k_ in got[t]: c["o"][t][MET.index(k_)] += 1
    out = {str(t): dict(po=round(100 * c["po"] / n_sims, 1), bye=round(100 * c["bye"] / n_sims, 1),
                        final=round(100 * c["final"] / n_sims, 1), title=round(100 * c["title"] / n_sims, 1),
                        wins=round(c["wins"] / n_sims, 1)) for t, c in cnt.items()}
    if joint:
        games = sorted({g for key in joint for g, _ in key})
        out["_live"] = dict(p=cur_p, games=games, m=[dict(r={g: v for g, v in key}, n=c["n"],
            o={str(t): [round(100 * v / c["n"], 1) for v in c["o"][t]] for t in tids if any(c["o"][t])}) for key, c in joint.items()])
    return out


# ---------------------------------------------------------------------------- helpers
def streak_str(results):
    if not results:
        return ""
    last, n = results[-1], 0
    for r in reversed(results):
        if r != last:
            break
        n += 1
    return f"{last}{n}"


def reign_history(entries):
    """Chronological progression of a record: each time the best value was beaten."""
    timed = sorted([e for e in entries if e.get("y")], key=lambda e: (e["y"], e.get("wk") or 99))
    best, out = None, []
    for e in timed:
        if best is None or e["v"] > best:
            best = e["v"]
            out.append(dict(m=e["m"], v=e["v"], y=e["y"], wk=e.get("wk"), tid=e.get("tid"), opp=e.get("opp")))
    return out


def rivals(d):
    if not d:
        return {}
    most = max(d.items(), key=lambda kv: (kv[1]["w"] + kv[1]["l"] + kv[1]["t"], -abs(kv[1]["w"] - kv[1]["l"])))
    # nemesis and prey need at least two meetings when there are any (one 1-0 game says little)
    two = {k: v for k, v in d.items() if v["w"] + v["l"] + v["t"] >= 2}
    d = two or d
    nem = min(d.items(), key=lambda kv: (pct(kv[1]["w"], kv[1]["l"], kv[1]["t"]), -(kv[1]["l"])))
    prey = max(d.items(), key=lambda kv: (pct(kv[1]["w"], kv[1]["l"], kv[1]["t"]), kv[1]["w"]))
    return dict(arch=most[0], nemesis=nem[0], prey=prey[0])


def streaks_for(gl, S, m, awards, perfect_weeks=None):
    """Longest and current streaks for one manager."""
    best, cur, at = defaultdict(int), defaultdict(int), {}

    def step(key, hit, y, wk):
        cur[key] = cur[key] + 1 if hit else 0
        if cur[key] > best[key]:
            best[key] = cur[key]; at[key] = [y, wk]
    for y, p, tier, ms, os_, res, om, tid in gl:
        step("win", res == "W", y, p)
        step("loss", res == "L", y, p)
    cur_games = dict(win=cur["win"], loss=cur["loss"])
    # weekly finish streaks (regular season) need week ranks: recompute quickly from games
    week_rank = {}
    for s in S:
        y = s["year"]
        ws = defaultdict(dict)
        for g in s["games"]:
            if g["tier"] == "NONE":
                ws[g["p"]][g["h"]] = g["hs"]; ws[g["p"]][g["a"]] = g["as_"]
        t = next((t for t in s["teams"] if t["owner"] == m), None)
        if not t:
            continue
        for wk in sorted(ws):
            if t["id"] not in ws[wk]:
                continue
            v = ws[wk][t["id"]]
            rank = 1 + sum(1 for x in ws[wk].values() if x > v)
            n = len(ws[wk])
            week_rank[(y, wk)] = (rank, n)
    since_high = since_top = since_perfect = 0
    perfect_weeks = perfect_weeks or {}
    for (y, wk), (rank, n) in sorted(week_rank.items()):
        step("high", rank == 1, y, wk)
        step("top3", rank <= 3, y, wk)
        step("topHalf", rank <= n / 2, y, wk)
        step("bottomHalf", rank > n / 2, y, wk)
        since_high = 0 if rank == 1 else since_high + 1
        since_top = 0 if rank <= n / 2 else since_top + 1
        if (y, wk) in perfect_weeks:
            step("perfect", perfect_weeks[(y, wk)], y, wk)
            since_perfect = 0 if perfect_weeks[(y, wk)] else since_perfect + 1
    cur_weeks = dict(high=cur["high"], topHalf=cur["topHalf"], bottomHalf=cur["bottomHalf"])
    # season streaks and droughts (completed seasons)
    since_title = since_po = since_win = since_final = since_medal = 0
    for s in S:
        t = next((t for t in s["teams"] if t["owner"] == m), None)
        if not t or not s["champ"]:
            continue
        A = awards[str(s["year"])]
        made = bool(t["seed"] and t["seed"] <= s["playoffTeams"])
        champ, final = A.get("champ") == t["id"], t["id"] in (A.get("champ"), A.get("second"))
        medal = t["id"] in (A.get("champ"), A.get("second"), A.get("third"))
        step("playoffs", made, s["year"], None)
        step("winningSeasons", t["w"] > t["l"], s["year"], None)
        step("titles", champ, s["year"], None)
        step("titleGames", final, s["year"], None)
        step("medals", medal, s["year"], None)
        since_title = 0 if champ else since_title + 1
        since_po = 0 if made else since_po + 1
        since_win = 0 if t["w"] > t["l"] else since_win + 1
        since_final = 0 if final else since_final + 1
        since_medal = 0 if medal else since_medal + 1
    return dict(best=dict(best), bestAt=at, current=dict(**cur_games, **cur_weeks),
                drought=dict(title=since_title, playoffs=since_po, high=since_high, topHalf=since_top,
                             perfect=since_perfect, winningSeasons=since_win, titleGames=since_final, medals=since_medal))


BADGES = [
    # id, name, kind, category, description
    ("champion", "Champion", "good", "Hardware", "Won the league championship."),
    ("runnerup", "Runner-up", "good", "Hardware", "Finished second."),
    ("third", "Third place", "good", "Hardware", "Finished third."),
    ("regtitle", "Regular-season title", "good", "Hardware", "Finished the regular season in first."),
    ("ptstitle", "Points title", "good", "Hardware", "Scored the most points in the regular season."),
    ("aptitle", "All-play title", "good", "Hardware", "Best all-play record of the season."),
    ("draftring", "Draft to ring", "good", "Hardware", "Best draft of the season and won the title."),
    ("bridesmaid", "Always the bridesmaid", "bad", "Hardware", "Runner-up in back-to-back seasons."),
    ("lastplace", "Last place", "bad", "Hardware", "Finished dead last."),
    ("rockbottom", "Rock bottom", "bad", "Hardware", "Last in record, points and all-play in the same season."),
    ("gold", "Gold season", "good", "Season", "Season score of 70 or higher."),
    ("silver", "Silver season", "good", "Season", "Season score of 60–69."),
    ("bronze", "Bronze season", "good", "Season", "Season score of 50–59."),
    ("rough", "Rough year", "bad", "Season", "Season score under 40."),
    ("gauntlet", "The gauntlet", "good", "Season", "Toughest schedule of the season."),
    ("cupcake", "Cupcake schedule", "bad", "Season", "Easiest schedule of the season."),
    ("horseshoe", "Horseshoe", "good", "Season", "Luckiest team of the season."),
    ("blackcat", "Black cat", "bad", "Season", "Unluckiest team of the season."),
    ("tophalf75", "Steady scorer", "good", "Season", "Top-half score in 75%+ of weeks."),
    ("bottomhalf75", "Bottom feeder", "bad", "Season", "Bottom-half score in 75%+ of weeks."),
    ("seasonhigh", "Season high", "good", "Matchup", "Highest single-game score of the season."),
    ("seasonlow", "Season low", "bad", "Matchup", "Lowest single-game score of the season."),
    ("shootout", "Shootout of the year", "good", "Matchup", "Played in the season's highest-scoring game."),
    ("snoozer", "Snooze fest", "bad", "Matchup", "Played in the season's lowest-scoring game."),
    ("demolition", "Demolition", "good", "Matchup", "Won the season's biggest blowout."),
    ("flattened", "Flattened", "bad", "Matchup", "Lost the season's biggest blowout."),
    ("photofinish", "Photo finish", "good", "Matchup", "Won the season's closest game."),
    ("heartbreak", "Heartbreak", "bad", "Matchup", "Lost the season's closest game."),
    ("doubleup", "Double up", "good", "Matchup", "Scored at least twice the opponent's points."),
    ("doubledup", "Doubled up", "bad", "Matchup", "Scored half or less of the opponent's points."),
    ("wrongweek", "Wrong week", "bad", "Matchup", "Lost with the week's second-best score, to the top scorer."),
    ("owner", "Owns you", "good", "Matchup", "Beat the same team three times in a season."),
    ("owned", "Owned", "bad", "Matchup", "Lost to the same team three times in a season."),
    ("perfect", "Perfect lineup", "good", "Roster", "Started the best possible lineup."),
    ("genius", "Lineup genius", "good", "Roster", "Best lineup efficiency of the season."),
    ("lapses", "Lineup lapses", "bad", "Roster", "Worst lineup efficiency of the season."),
    ("draftday", "Draft day hero", "good", "Draft & moves", "Best draft value of the season."),
    ("draftdisaster", "Draft day disaster", "bad", "Draft & moves", "Worst draft value of the season."),
    ("bestpick", "Pick of the draft", "good", "Draft & moves", "Made the season's most valuable pick."),
    ("worstpick", "Bust of the draft", "bad", "Draft & moves", "Made the season's least valuable pick."),
    ("waiverhawk", "Waiver hawk", "good", "Draft & moves", "Best waiver/free-agent value of the season."),
    ("dealmaker", "Deal maker", "good", "Draft & moves", "Best trade value of the season."),
    ("fleeced", "Fleeced", "bad", "Draft & moves", "Worst trade value of the season."),
    ("busyphone", "Busy phone lines", "good", "Draft & moves", "50+ transactions in a season."),
    ("bestqb", "Best QB room", "good", "Roster", "Most points from starting QBs in a season."),
    ("bestrb", "Best RB room", "good", "Roster", "Most points from starting RBs in a season."),
    ("bestwr", "Best WR room", "good", "Roster", "Most points from starting WRs in a season."),
    ("bestte", "Best TE room", "good", "Roster", "Most points from starting TEs in a season."),
    ("worstqb", "Worst QB room", "bad", "Roster", "Fewest points from starting QBs in a season."),
    ("worstrb", "Worst RB room", "bad", "Roster", "Fewest points from starting RBs in a season."),
    ("worstwr", "Worst WR room", "bad", "Roster", "Fewest points from starting WRs in a season."),
    ("worstte", "Worst TE room", "bad", "Roster", "Fewest points from starting TEs in a season."),
]


def badges(S, out, awards, owner_of, all_sides):
    earned = defaultdict(list)

    def give(bid, y, tid, wk=None):
        earned[bid].append(dict(m=owner_of[(y, tid)], y=y, tid=tid, wk=wk))
    prev_second = None
    for s in S:
        y = s["year"]
        A = awards[str(y)]
        Sy = out["seasons"][str(y)]
        ST = Sy["team"]
        tids = [t["id"] for t in s["teams"]]
        done = bool(s["champ"])
        if done:
            for key, bid in (("champ", "champion"), ("second", "runnerup"), ("third", "third"), ("last", "lastplace")):
                if A.get(key):
                    give(bid, y, A[key])
            if A.get("champ") and A.get("champ") == A.get("bestDraft"):
                give("draftring", y, A["champ"])
            sec_m = owner_of[(y, A["second"])] if A.get("second") else None
            if sec_m and sec_m == prev_second:
                give("bridesmaid", y, A["second"])
            prev_second = sec_m
        if s["regDone"]:
            give("regtitle", y, A["regChamp"]); give("ptstitle", y, A["pointsChamp"]); give("aptitle", y, A["apChamp"])
            last = A["regLast"]
            if last == A["lowScorer"] and ST[str(last)]["apRank"] == len(tids):
                give("rockbottom", y, last)
            for key, bid in (("hardest", "gauntlet"), ("easiest", "cupcake"), ("luckiest", "horseshoe"),
                             ("unluckiest", "blackcat"), ("bestCoach", "genius"), ("worstCoach", "lapses"),
                             ("bestDraft", "draftday"), ("worstDraft", "draftdisaster"), ("bestWaiver", "waiverhawk"),
                             ("bestTrader", "dealmaker"), ("worstTrader", "fleeced")):
                if A.get(key) is not None:
                    if key in ("bestTrader", "worstTrader") and not s.get("trades"):
                        continue
                    give(bid, y, A[key])
            for tid in tids:
                st = ST[str(tid)]
                sc = st["score"] or 0
                give("gold" if sc >= 70 else "silver" if sc >= 60 else "bronze" if sc >= 50 else "rough", y, tid) \
                    if (sc >= 50 or sc < 40) else None
                if st["games"] and st["topHalf"] / st["games"] >= 0.75:
                    give("tophalf75", y, tid)
                if st["games"] and (st["games"] - st["topHalf"]) / st["games"] >= 0.75:
                    give("bottomhalf75", y, tid)
                if st["txCount"] >= 50:
                    give("busyphone", y, tid)
            rooms = Sy["posRoom"]
            for pos in ("QB", "RB", "WR", "TE"):
                vals = {int(t): d.get(pos, 0) for t, d in rooms.items()}
                if vals:
                    give(f"best{pos.lower()}", y, max(vals, key=vals.get))
                    give(f"worst{pos.lower()}", y, min(vals, key=vals.get))
            pv = [(p, v["v"] or 0) for p, v in zip(s["picks"], Sy["picks"])]
            if pv and done:
                give("bestpick", y, max(pv, key=lambda x: x[1])[0]["team"])
                give("worstpick", y, min(pv, key=lambda x: x[1])[0]["team"])
        # matchup badges for the season (regular season games)
        sides = [x for x in all_sides if x["y"] == y and x["tier"] == "NONE"]
        if sides:
            hi = max(sides, key=lambda x: x["v"]); lo = min(sides, key=lambda x: x["v"])
            give("seasonhigh", y, hi["tid"], hi["p"]); give("seasonlow", y, lo["tid"], lo["p"])
            comb = max(sides, key=lambda x: x["v"] + x["ov"]); give("shootout", y, comb["tid"], comb["p"]); give("shootout", y, comb["opp"], comb["p"])
            sn = min(sides, key=lambda x: x["v"] + x["ov"]); give("snoozer", y, sn["tid"], sn["p"]); give("snoozer", y, sn["opp"], sn["p"])
            wins = [x for x in sides if x["v"] > x["ov"]]
            if wins:
                b_ = max(wins, key=lambda x: x["v"] - x["ov"]); give("demolition", y, b_["tid"], b_["p"]); give("flattened", y, b_["opp"], b_["p"])
                c_ = min(wins, key=lambda x: x["v"] - x["ov"]); give("photofinish", y, c_["tid"], c_["p"]); give("heartbreak", y, c_["opp"], c_["p"])
            for x in sides:
                if x["ov"] > 0 and x["v"] >= 2 * x["ov"]:
                    give("doubleup", y, x["tid"], x["p"]); give("doubledup", y, x["opp"], x["p"])
                if x["coach"] is not None and x["coach"] >= 99.999:
                    give("perfect", y, x["tid"], x["p"])
            byweek = defaultdict(list)
            for x in sides:
                byweek[x["p"]].append(x)
            for wk, xs in byweek.items():
                order = sorted(xs, key=lambda x: -x["v"])
                if len(order) > 1 and order[1]["opp"] == order[0]["tid"]:
                    give("wrongweek", y, order[1]["tid"], wk)
            pair = defaultdict(list)
            for x in sorted(sides, key=lambda x: x["p"]):
                if x["v"] > x["ov"]:
                    pair[(x["tid"], x["opp"])].append(x["p"])
            for (w_, l_), wks in pair.items():
                if len(wks) >= 3:
                    give("owner", y, w_, wks[2]); give("owned", y, l_, wks[2])
    out_b = []
    for bid, name, kind, cat, desc in BADGES:
        out_b.append(dict(id=bid, name=name, kind=kind, cat=cat, desc=desc, earned=earned.get(bid, [])))
    return out_b
