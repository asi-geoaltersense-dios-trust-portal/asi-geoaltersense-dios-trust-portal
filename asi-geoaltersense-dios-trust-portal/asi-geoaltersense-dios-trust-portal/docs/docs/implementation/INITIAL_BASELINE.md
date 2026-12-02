# Initial implementation baseline

Captured on 2026-11-12 UTC in the active Codespaces recovery container before repository implementation changes.

## Workspace

- Repository: `/workspaces/asi-population-intelligence-lab`
- Branch and commit: `main`, `0fd8789447eb5dae721f1eb71c4eb6d0b8386f6c`
- Initial worktree: clean; `main` and `origin/main` were aligned.
- Operating system: Alpine Linux 3.23.7; package manager: `apk`.
- Environment metadata names for Codespaces are present. Their values were not recorded.

## Available runtime

| Component | Baseline |
|---|---|
| Python | 3.12.16 |
| PHP | Not installed |
| Node.js / npm | Not installed |
| MySQL / MariaDB client or server | Not installed |
| Docker / Podman | Not installed |
| Git LFS | 3.7.1 |
| GitHub CLI | 2.83.0 |
| pytest | Installed for baseline testing; initially absent |

No application database process or database container was available. An existing repository SQLite file is present at `geoaltersense/Geospatial/data/dios-trust-portal.sqlite3`; it was not opened, altered, or treated as a MySQL/MariaDB acceptance database.

The requested `asi-mercury-database-production-modules-v2.1.0.zip` was not found in the workspace or current session attachment storage.

## Processes and ports

The initial process list contained the Codespaces/runtime processes. TCP listeners were observed on loopback ports 35849, 13005, 37833, 36951, 16634, 16635, 16636, and 12563, and on port 2000 on all interfaces. Their ownership was not established; no process was stopped. Ports 3000 and 8000 were not listening in the captured output.

## Existing development configuration

- `config/dev-services.json` defines a required static UI on port 3000 and a required shared Geospatial API on port 8000. DIOS, MEVI, and Mercury are aliases of that API.
- The optional PHP gateways are defined on ports 8080 and 8081 and disabled.
- `.devcontainer/devcontainer.json` forwards 3000, 8000, 8080, and 8081 with private visibility. It does not forward database port 3306.
- `dev.sh` checks for FastAPI and Uvicorn before starting the UI and API. Its existing readiness output identifies the UI and shared API as required and the gateways and worker as not configured.
- The initial `bash dev.sh check` failed because FastAPI and Uvicorn are unavailable in this environment.

## Baseline verification

| Check | Result |
|---|---|
| `python3 -m unittest scripts.tests.test_dev_runtime -v` | PASS — 5 tests |
| `python3 -m pytest -q` from repository root | BLOCKED — collection/import-path and missing dependency errors |
| `python3 -m pytest -q` from `geoaltersense/Geospatial` | BLOCKED — missing `requests`, `fastapi`, `numpy`, and other dependencies |
| `bash dev.sh check` | BLOCKED — FastAPI and Uvicorn are not installed |

The pytest runner was installed from the container package manager after the initial test command reported that pytest was missing. No repository dependencies or application services were installed or started during baseline capture.

## Boundaries

- No application code, database, migrations, or user data were changed during baseline capture.
- The observed listeners were left untouched because their ownership was not confirmed.
- MySQL/MariaDB installation, database migration, and package/schema comparison remain unverified pending the supplied database archive and a suitable isolated database runtime.
