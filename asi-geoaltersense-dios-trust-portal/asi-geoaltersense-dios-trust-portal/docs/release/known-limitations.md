# Known Limitations and Production Blockers

This list reflects the workspace source and evidence reviewed on 2 December 2026. It is not exhaustive and should be reconciled with each release's live test results.

## Deployment and operations

- No live production deployment, dependency connectivity, service health, end-to-end acceptance, monitoring, backup/restore, rollback, or incident exercise is evidenced by this documentation repository.
- Geospatial source requires Redis/RQ in production, but a separately deployed and monitored worker lifecycle is not established by the reviewed source snapshot.
- Service URLs are configuration defaults and not proof of DNS, TLS, network policy or endpoint availability.
- The docs package's `production_preflight.py` is tied to an older project baseline and must not be used as the current three-service acceptance gate.
- Database and object-storage topology, durability, encryption, retention and restore behavior require operator verification.

## Credentials and identity

- The Auth API stores provider values in per-user metadata. Database-at-rest encryption, backup protection, operator access controls and secret rotation procedures were not verified.
- Direct Auth provider-credential GET returns secret values and must remain server-side.
- Geospatial API/worker encryption requires a shared strong key; rotation and handling of queued jobs across key versions need operational design and tests.
- No complete live cross-user/cross-organization isolation test is recorded.
- Gateway-level protected fallbacks can widen credential scope; keep them empty unless explicitly approved and restricted.

## Data providers and science

- Provider code/status does not prove credentials, terms, licenses, attribution, quotas, data quality or production access.
- Satellite alteration/mining context is not direct mercury measurement.
- Terrain/hydrology products do not prove contaminant transport or exposure.
- Caller-provided measurements may be schema-validated but their provenance/lab authorization is not necessarily independently verified by the service.
- Sampling-priority scores are exploratory and caller-indicator-driven, not calibrated concentration/exposure probabilities.
- No independent jurisdiction-specific scientific model validation, uncertainty calibration, subgroup fairness, or operational outcome assessment is evidenced.

## User experience and records

- Source features exist in the Portal, but full browser, accessibility, mobile, error recovery, and deployed end-to-end acceptance are not recorded.
- Mission and report retention/deletion, artifact access and recovery must be configured and tested in the target environment.
- DIOS and MEVI material elsewhere in this documentation set describes historical prototypes; the referenced current Mercury source repositories do not establish those as integrated production capabilities.

Do not describe the platform as production-ready, scientifically validated, contamination-confirming, exposure-estimating, or clinically actionable until the associated evidence and approvals exist. See [release gates](release-readiness.md).
