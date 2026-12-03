# Remediation Report — 13 November 2026

## Scope and decision

This report describes source-level changes applied to the supplied `asi-population-intelligence-lab-main.zip` snapshot. It is not a production acceptance certificate. No production database, Redis instance, identity provider, object storage, Azure subscription, DNS, secrets manager, browser deployment, or field/laboratory data was accessible for this offline remediation.

**Release classification: hardened prototype / production-candidate pending external gates. NOT CERTIFIED PRODUCTION READY.**

## Remediated in this package

- Added a complete source archive builder with path traversal checks, exclusions for VCS/runtime/secrets, per-file SHA-256 manifest, and conservative credential-pattern scan.
- Fixed the release safety test to target the actual release utility; added exclusions and credential-pattern regression tests.
- Added `dev.sh`, `run.sh`, `pytest.ini`, CI workflow, and a fail-closed production configuration preflight.
- Corrected PHP nullable constructor type in `ConversationMemoryService`.
- Guarded PDO MySQL-only constants so environments without `pdo_mysql` do not fail during class initialization. A real MySQL connection still requires `pdo_mysql`.
- Removed the HTTPS Database Node API URL from `ACA_DB_READ_HOST`, which is a PDO host field; added a distinct `ACA_DATABASE_API_URL` setting.
- Production remote-auth validation no longer incorrectly requires API-key-mode credentials; it now requires the internal service secret.
- DIOS SQLite adapter now refuses production startup by default, adds append-only audit triggers and indexes, validates ISO calendar dates and HTTPS evidence references, supports distinct `dios_reviewer` / `dios_auditor` roles with organization scoping, and persists MEVI assessment history for local/demo use.
- Corrected the original pitch deck to distinguish evidence screening from confirmed contamination, human exposure, clinical outcomes, or validated prediction.
- Clarified pilot deck status and labelled its performance target as proposed rather than achieved.

## Tests and verification

**Executed in the supplied-code workspace:**

| Check | Result | Boundary |
|---|---|---|
| `python -m pytest -q` | PASS — 39 tests | Includes DIOS, MEVI, release safety, production configuration, and existing project script tests; not a full external-provider test suite. |
| `python -m compileall -q geoaltersense/Geospatial scripts` | PASS | Syntax compilation only. |
| PHP syntax lint | PASS — 79 PHP files | Does not establish MySQL connectivity. |
| PHP Core Database constructor smoke | PASS | PDO MySQL-specific constants no longer crash construction when `pdo_mysql` is absent. |
| Production preflight | BLOCKED — 5 expected blockers | No live secrets, Redis, storage JWT, explicit CORS, or managed DIOS persistence URL were supplied. |
| Release archive heuristic scan | PASS — no findings | Does not scan Git history, binary documents, remote secrets, or all credential formats. |

The environment does not have Redis, pysheds, PDO MySQL, Docker, or access to live services. Full provider, queue, database, browser end-to-end, container build, staging deployment and rollback tests remain external gates. The PHP smoke test did not connect to a real database.

## Remaining production blockers

1. Implement and independently test a managed multi-instance DIOS persistence adapter with schema migrations, backup/restore, retention, access control, concurrency and disaster recovery. SQLite is explicitly blocked in production.
2. Move the new local/demo MEVI assessment history store to a managed multi-instance database and implement a governed calibration/approval registry. MEVI remains experimental and unvalidated; it must not inform individual care, diagnosis, eligibility, or automated allocation.
3. Independently validate environmental models and weights using jurisdiction-specific field/laboratory evidence, spatial/temporal holdouts, uncertainty, bias and sensitivity analysis.
4. Complete evidence lifecycle controls: source authorization, licensing, file quarantine/malware scanning, immutable object retention, provenance verification and audit export.
5. Install and verify PHP `pdo_mysql`, Redis/RQ and all locked geospatial dependencies in the actual target runtime. Run service-level and browser-to-API end-to-end tests.
6. Verify identity provider claims, role issuance, tenant/jurisdiction assignments, secrets rotation, TLS, CORS, rate limits, WAF, monitoring, alerting, backups and rollback in staging.
7. Generate and review a complete third-party SBOM/licence inventory and scan the full Git history, branches, tags, binary presentation assets and external data terms.
8. Obtain independent scientific, privacy, security and legal approvals before handling real population, maternal-health, or identifiable data.

## Operational rule

Do not deploy with `DIOS_ALLOW_SQLITE_PRODUCTION=true`. Do not label MEVI or mercury proxy outputs as validated exposure, contamination, individual risk, or clinical findings. Production startup must remain blocked until the managed persistence and all external gates are closed.
