> Historical baseline report for the earlier archive reviewed on 12 November 2026. It is retained for traceability; use `2026-11-13-remediation-report.md` for current package changes and status.

# Repository Production-Readiness Review

**Review date:** 12 November 2026  
**Artifact reviewed:** `asi-population-intelligence-lab-UPDATED.zip` supplied in this conversation
**Archive SHA-256:** `b8c987a1169a2ca6f7b91122f5d6c8d393204018bd7ad332fdbac74b0e60f7bb`  
**Scope:** PHP Gateway, Python Geospatial API and pipelines, DIOS, MEVI, Mercury evidence workflows, deployment helpers, tests and readiness documentation.  
**Boundary:** This is an offline review of the supplied ZIP. It does not inspect the live Codespaces workspace, deployed Azure services, production databases, DNS, credentials or external data-provider accounts.

## 1. Decision

**NOT PRODUCTION READY.** The uploaded snapshot contains meaningful implementation progress. Two earlier archive findings are resolved in this snapshot: the PHP Core autoloader now exists, and the previously reported password-like defaults have been replaced with empty secret defaults. DIOS and MEVI now have executable Python implementations. The Geospatial path helper and release utility files are also present.

These changes do not establish production acceptance. The complete Python test suite could not be collected in this review environment, the PHP health entrypoint runs with a missing PDO MySQL capability, DIOS uses single-instance SQLite, MEVI remains experimental and unvalidated, and the frontend and end-to-end integration remain unverified.

## 2. Artifact integrity and inventory

- ZIP integrity: **PASS** (`ZipFile.testzip()` returned no corrupt member).
- Entries: **367**; extracted regular files: **273**.
- Unsafe absolute or parent-traversal archive member names: **none detected**.
- Obvious `.env`, private-key and certificate filenames: **none detected** in the archive inventory.
- Archive SHA-256 is recorded above for artifact identity.

The absence of obvious credential filenames is not a complete secret scan and does not prove that source files or documentation contain no sensitive values.

## 3. Checks executed

| Check | Result | Evidence / limitation |
|---|---|---|
| ZIP integrity | PASS | 367 entries; no corrupt member |
| Python `compileall` | PASS | `geoaltersense/Geospatial`; syntax compilation only |
| Focused Python tests | PASS | 30 passed: DIOS, MEVI, Mercury measurement validation, acquisition platform and deployment path integrity |
| Full Python pytest suite | BLOCKED | Collection stopped with 4 import errors because `redis` and `pysheds` are not installed; package installation was unavailable because this review runtime has no DNS/network access |
| PHP syntax lint | PASS | 77 PHP files; 0 parse errors |
| Core autoloader smoke test | PASS | `require Gateway/Core/autoload.php` completed |
| Core `/health` entrypoint smoke test | PARTIAL | Returned HTTP-style JSON `status=alive`, version `13.0.0`; runtime logged a Memory Service initialization failure because `PDO::MYSQL_ATTR_INIT_COMMAND` is unavailable without the PDO MySQL driver, plus a PHP deprecation warning |
| Bash syntax | PASS | All `.sh` files under `geoaltersense/deploy-asi-azure` passed `bash -n` |
| Deployment path integrity helper | PASS | `ops/validate-path-integrity.sh` printed success |
| Release bundle utility | PARTIAL | `release-bundle.py` defines path validation/exclusion helpers; it is not a complete release-bundle CLI or packaging workflow |
| Production deployment / rollback | NOT VERIFIED | No live Azure actions were performed |

The uploaded Codespaces transcript reported `147 passed`; that result is user-supplied transcript evidence, not independently reproduced here. The current review environment could reproduce the focused 29-test subset only.

## 4. Findings

### 4.1 PHP Gateway

**Resolved in this snapshot**
- `geoaltersense/Gateway/Core/autoload.php` exists and loads successfully.
- Core database and Redis secret defaults inspected in `Core/Config/Config.php` are empty rather than password-like literals.
- Core DB and Redis host defaults use localhost host values rather than HTTPS URLs.

**Still open**
- Core `/health` returns an alive response, but the smoke test logs a Memory Service initialization failure caused by unavailable `PDO::MYSQL_ATTR_INIT_COMMAND`. The review environment lacks the PDO MySQL driver; this does not establish that the production runtime is configured correctly.
- A PHP deprecation warning remains in `Services/Memory/ConversationMemoryService.php` for an implicitly nullable constructor parameter.
- Configuration duplication remains: Core PDO-oriented settings coexist with GeoAlterSense's HTTPS Database Node API client. The `ACA_DB_READ_HOST` default still points to an HTTPS database API hostname, so its semantics must be reconciled with any PDO read-host usage.
- No complete Composer dependency lock/build manifest was established by this review. Full PHP database and HTTP integration was not exercised.

**Gate:** PARTIAL / NOT VERIFIED.

### 4.2 DIOS Trust Portal

**Implemented**
- `dios/service.py` provides SQLite persistence for signals, evidence references, reviews, feedback and audit events.
- `api/routes/dios.py` exposes authenticated signal create/list/get, review, feedback and audit routes.
- `app.py` mounts the DIOS router.
- Tenant/owner visibility checks and admin-gated review/audit methods exist.
- Audit events include a hash chain; focused DIOS tests pass, including a tampering-detection test.

**Production gaps**
- The adapter is explicitly single-instance SQLite. It is not a highly available multi-instance persistence layer.
- Review and audit permissions currently map to the existing `admin`/`superadmin` role, rather than distinct jurisdiction-scoped reviewer and auditor roles with assignment and separation-of-duties controls.
- The audit chain is tamper-evident for checked records, not cryptographically signed or immutable against a privileged database operator. The schema does not itself prevent updates/deletes.
- Evidence is represented by metadata references; no complete controlled evidence upload, malware scanning, object retention, licensing verification or independent source authorization workflow was verified.
- No migrations, managed database adapter, backup/restore test, retention policy, appeals/escalation workflow or multi-tenant concurrency test was verified.

**Gate:** PARTIAL — functional prototype, not production trust service.

### 4.3 MEVI

**Implemented**
- `pipelines/mevi_pipeline.py` calculates a deterministic area-level weighted composite from four required normalized indicators and provenance references.
- `POST /mevi/assessments` is exposed through an authenticated route mounted by `app.py`.
- Missing indicators/provenance and invalid normalized values are rejected.
- A SHA-256 input digest is produced; focused tests cover reproducibility and validation.

**Corrections made during this review**
- Non-finite indicator weights (including `NaN`) are now rejected.
- An explicitly supplied empty weights object is rejected rather than silently replaced with defaults.
- Caller-supplied `domain_approval_id` and `calibration_id` strings can no longer upgrade the result to a calibrated/approved status. Results remain `experimental_unvalidated_screening`; supplied references are labelled `caller_declared_not_independently_verified`.
- Regression tests were added for these cases.

**Production and scientific gaps**
- The default weights (0.35 / 0.25 / 0.25 / 0.15) are provisional engineering constants, not scientifically approved or independently calibrated.
- The four constructs, normalization functions, directionality, spatial/temporal comparability and missingness policy have not been independently validated in a target jurisdiction.
- No domain approval registry or calibration-artifact verification is connected to the route.
- `population_count` is accepted as contextual metadata; it does not enter the score.
- The route calculates and returns a result but no durable MEVI assessment repository/version history was verified.
- No independent outcome validation, sensitivity analysis, subgroup fairness assessment, spatial/temporal holdout, uncertainty quantification or model card was verified.

**Gate:** PARTIAL — experimental screening prototype only; not validated for public-health decisions.

### 4.4 Mercury evidence and exposure-risk claims

- Field-observation validation captures sample/analyte/species, matrix, units, detection and quantification limits, laboratory and QA metadata.
- The lab-upload analysis path explicitly says authorization is caller-declared, raw records are processed in memory and are not persisted.
- `mercury_exposure_risk_pipeline.py` explicitly describes itself as an exploratory environmental sampling-priority indicator, not a mercury model. It uses an equal-weight mean of declared indicators and is not calibrated.
- Satellite, mining and hydrological indicators remain proxies/context. They do not establish mercury concentration, contaminant transport, human dose or clinical outcomes.
- Production measurement ingestion, verified laboratory accreditation/authorization, durable evidence retention, independent field validation and a calibrated exposure model were not established.

**Gate:** PARTIAL — evidence validation and investigation-priority logic exist; no verified end-to-end mercury exposure model.

### 4.5 Deployment and frontend integration

- The path helper resolves repository, Geospatial, library and workflow paths from its own location.
- The path-integrity script passes in the extracted repository.
- The release-bundle Python file currently supplies safe path/exclusion helper functions; a complete build, manifest, signing, SBOM and release artifact pipeline was not verified.
- The browser UI documentation continues to identify synthetic/demo behavior and incomplete backend analysis capabilities.
- No end-to-end browser → PHP gateway → Python API → persistence → DIOS workflow test was run.
- No live staging/production deployment, health/alert monitoring, backup restore, traffic rollback or operator acceptance was performed.

**Gate:** PARTIAL / NOT VERIFIED.

## 5. Release blockers

1. Install the declared Python dependencies in a clean supported environment and reproduce the full test suite; record exact pass/fail/skip counts.
2. Run PHP in the intended deployment image with required PDO MySQL and cURL extensions; test database, identity, Redis and service-to-service contracts.
3. Replace DIOS SQLite with the approved managed persistence adapter and migrations before multi-instance production; implement distinct jurisdiction-scoped reviewer/auditor permissions and durable evidence lifecycle.
4. Obtain independent MEVI domain approval and calibration evidence; do not change the experimental status until an authoritative verification mechanism is integrated.
5. Add MEVI uncertainty, sensitivity, spatial/temporal validation, fairness and outcome-validation evidence; retain the ecological/non-clinical boundary.
6. Establish verified laboratory source authorization and secure persisted measurement/evidence handling for Mercury.
7. Complete frontend/API integration, CI, release packaging, monitoring, backup/restore and rollback acceptance.
8. Resolve remaining PHP runtime warnings and configuration ownership/contract drift.
9. Obtain explicit operator approval before any production deployment, migration, data reset, DNS change or service restart.

## 6. Release classification

| Use | Decision |
|---|---|
| Engineering/research foundation | Suitable for continued development |
| Local demonstration | Partial; keep synthetic/proxy/experimental labels visible |
| Staging integration | Not accepted until dependencies, auth, persistence and service contracts are verified |
| Production | **NOT APPROVED** |

## 7. Evidence policy

A source file, route declaration, test fixture, README statement or successful syntax check is not proof of production behavior. A component is accepted only when its dependencies, authorization, persistence, failure handling, integration contract and relevant operational/scientific validation have been exercised and recorded.

This report applies only to the uploaded ZIP and the local checks described above. It makes no claim about the state of the live Codespaces workspace or deployed Azure resources.

## Related documentation

- [Audit index](README.md) and [release readiness](../../release/release-readiness.md)
- [Known limitations](../../release/known-limitations.md)
- [Architecture](../architecture/README.md), [testing and validation](../testing/README.md), and [deployment notes](../deployment/README.md)
