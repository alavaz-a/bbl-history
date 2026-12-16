#!/usr/bin/env python3
"""Save custom team logos into backups/logos/ so the site can serve them itself.

ESPN's uploaded team images need a login, and hot-linked images on other sites can vanish, so
every team logo that is not one of ESPN's stock images is downloaded once (cookies from env
ESPN_S2 / ESPN_SWID when set) and listed in backups/logos/index.json as {url: file name}.
build_data.py swaps those URLs for the local copy; a URL mapped to "" is known dead.

Usage: python3 fetch_logos.py backups/league_1042925420_full backups/league_642523760_backup
"""
import hashlib, json, os, shutil, subprocess, sys
import requests

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backups", "logos")
EXT = {"image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp"}


def logos(dirs):
    urls = []
    for d in dirs:
        for year in sorted(os.listdir(d)):
            f = os.path.join(d, year, "season.json")
            if not os.path.isfile(f):
                continue
            for t in json.load(open(f)).get("teams", []):
                u = t.get("logo") or ""
                if u.startswith("https://") and "g.espncdn.com" not in u and u not in urls:
                    urls.append(u)
    return urls


def archived(u, r, kind):
    """A dead link on another site: try the Wayback Machine's newest copy."""
    a = requests.get("https://archive.org/wayback/available", params={"url": u}, timeout=20).json()
    snap = a.get("archived_snapshots", {}).get("closest") or {}
    if not snap.get("available"):
        return r, kind
    r2 = requests.get("https://web.archive.org/web/%sid_/%s" % (snap["timestamp"], u), timeout=30)
    return r2, r2.headers.get("content-type", "").split(";")[0].strip()


def main():
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, "index.json")
    idx = json.load(open(idx_path)) if os.path.isfile(idx_path) else {}
    ck = {"espn_s2": os.environ.get("ESPN_S2", ""), "SWID": os.environ.get("ESPN_SWID", "")}
    for u in logos(sys.argv[1:]):
        if idx.get(u):
            continue
        try:
            r = requests.get(u, cookies=ck if "espn.com" in u else None, timeout=20,
                             headers={"User-Agent": "Mozilla/5.0"})
            kind = r.headers.get("content-type", "").split(";")[0].strip()
            if (not r.ok or kind not in EXT) and "espn.com" not in u:
                r, kind = archived(u, r, kind)
        except requests.RequestException as e:
            print("failed", u[:70], e)
            continue
        if not r.ok or kind not in EXT:
            print("no image", r.status_code, u[:70])
            idx[u] = ""
            continue
        name = hashlib.sha1(u.encode()).hexdigest()[:12] + "." + EXT[kind]
        path = os.path.join(OUT, name)
        open(path, "wb").write(r.content)
        if shutil.which("sips"):   # macOS: shrink to 256px, plenty for an avatar
            subprocess.run(["sips", "-Z", "256", path], capture_output=True)
        idx[u] = name
        print("saved", name, u[:70])
    json.dump(idx, open(idx_path, "w"), indent=1, sort_keys=True)


if __name__ == "__main__":
    main()
