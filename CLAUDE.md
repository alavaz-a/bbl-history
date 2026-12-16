# BBL Fantasy Football history site

A static history site for an ESPN fantasy football league that spans two ESPN league IDs.

- Old league (deleted by its commissioner, data still readable): 1042925420, seasons 2024 and 2025
- New league: 642523760, season 2026 onward

## Repos

- Public `alavaz-a/bbl-history` (this folder): scripts, template, logo, workflow. Site at
  https://alavaz-a.github.io/bbl-history/ (deployed by the Action, not committed).
- Private `alavaz-a/bbl-history-data`, cloned into `backups/` (gitignored here): the raw ESPN
  backups. They contain account IDs and full names, so they must never go in the public repo.

## How it works

1. `espn_league_backup.py [LEAGUE_ID]` downloads every season of a league from ESPN's
   unofficial v3 API into `backups/league_<ID>_backup/<season>/season.json` and `week_NN.json`.
   It reads the `espn_s2` and `SWID` cookies from env vars ESPN_S2 / ESPN_SWID, or prompts.
   Never write these to a file or commit them.
2. `build_data.py data.json BACKUP_DIR [BACKUP_DIR ...]` merges the backups into one compact
   `data.json`. Managers are matched across leagues by ESPN account ID, then given short ids
   (m1, m2...) so account IDs are not published. Only first names are shown.
3. `build_site.py` injects `data.json` into `template.html` and writes `index.html`,
   a single page that needs only `logo.jpg` beside it (no server needed).

## GitHub Action (.github/workflows/rebuild.yml)

Runs Tuesdays 12:00 UTC, on push to main, and by hand. It checks out the private repo with a
read-only deploy key (secret BACKUP_DEPLOY_KEY), downloads the new league with secrets
ESPN_S2 / ESPN_SWID (skipped with a warning if unset), builds, and deploys to Pages. It does
not commit the fresh download back; snapshot the new league into the private repo by hand
(e.g. at season end). espn_s2 expires roughly yearly: when the Action fails, update the secrets.

## Rebuild locally

    python3 espn_league_backup.py 642523760
    python3 build_data.py data.json backups/league_1042925420_backup backups/league_642523760_backup
    python3 build_site.py

The old league's backup (in the private repo) is the only copy of that history if ESPN purges
it. Keep it safe and do not re-download over it.

## Notes

- 2024-2025: 4 playoff teams, two-week rounds. 2026: 6 playoff teams, one-week rounds.
- Games with an undecided winner are skipped, so an in-progress week does not appear.
