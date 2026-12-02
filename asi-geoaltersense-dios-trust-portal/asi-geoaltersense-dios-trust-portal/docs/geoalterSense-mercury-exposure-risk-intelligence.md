# GeoAlterSense Mercury Exposure-Risk Intelligence

## Project purpose

GeoAlterSense is a proposed geospatial decision-support workflow for organizing environmental evidence and prioritizing field investigation in mining-affected contexts. The Mercury pilot concept focuses on Kenyan artisanal and small-scale mining areas and on environmental sampling priorities.

The system does **not** detect mercury from satellite imagery, confirm contamination, measure human exposure, diagnose disease, or establish that a health outcome was caused by mining. Its value must be demonstrated through authorized evidence, independent field/laboratory validation, and human-led decisions.

## Current implementation boundary

The checked source references are maintained separately:

- Portal: `asi-atlas-node-api/aether-mercury`
- PHP Gateway: `asi-aether-aion-mercury-engine-node-api`
- Database API: `asi-aether-aion-mercury-strata-engine-node-api`
- Authentication API: `asi-aether-keystone-identity-node-api`
- Python Geospatial API: `asi-aion-mercury-engine-node-api`

The browser Portal calls authenticated Mercury routes through the PHP Gateway. The Gateway forwards identity to Auth and the Geospatial API. Mercury mission work depends on Redis/RQ in production and on a compatible worker. External provider access requires provider configuration, user/system credentials where applicable, rights review and network availability.

Source includes mission planning and approval, catalog and provider operations, measurement metadata validation, imagery search, report and spatial artifact routes, an exploratory sampling-priority operation, and per-user provider settings. Source presence does not mean every provider/data path is active, licensed, available or scientifically validated.

## Evidence-to-investigation model

1. Define a study area and intended decision; use a bounded rectangular AOI.
2. Select data sources explicitly and record rights, date, spatial/temporal coverage and provenance.
3. Distinguish direct field/laboratory observations from satellite, mining, terrain, hydrology and population context.
4. Create an evidence-bounded mission plan and require authorized review before execution unless a separately governed autonomous mode is explicitly approved.
5. Process only supported stages with available data and infrastructure; report missing evidence and limitations.
6. Conduct independent field/laboratory investigation and evaluate error, uncertainty, geographic bias and transferability under a preregistered protocol.
7. Leave environmental, public-health and programmatic decisions with qualified local institutions and accountable human reviewers.

### Evidence classes

| Class | Example | What it can support | What it cannot establish alone |
|---|---|---|---|
| Direct observation | Authorized soil, sediment or water measurement with QA/QC and provenance | Environmental measurement at the recorded location/time | Human dose, clinical effect or causal attribution |
| Remote sensing/mining context | Satellite scene metadata, surface change, caller-supplied mining context | Candidate areas for inspection | Mercury presence, active processing or contamination |
| Terrain/hydrology | DEM-derived flow, catchment and streams | Spatial connectivity hypotheses | Contaminant transport, species, concentration or exposure |
| Population/service context | Aggregated population or facility data | Planning context, subject to privacy limits | Individual residence, pregnancy, exposure or health status |
| Model/exploratory score | Normalized caller-declared indicators | A transparent prompt for review | Calibrated probability, concentration or individual risk |
| Human approval | Mission/review workflow decision | Permission to proceed within the workflow | Scientific validation or source rights |

## Per-user provider settings

The Mercury settings form accepts allowlisted provider keys. The Gateway proxies saves to the authenticated user's Authentication API record. Portal reads receive configured booleans, not secret values. At mission time, credentials should be resolved only for selected external datasets. Geospatial validates provider matching and encrypts user-supplied credentials before asynchronous mission persistence.

The Authentication API stores the user keys in account metadata; this documentation does not establish database encryption-at-rest or secret-backup handling. Configure and operate those controls. Configure a strong `PROVIDER_CREDENTIALS_SECRET` consistently for the Geospatial API and worker. Credentials do not authorize a dataset, override its terms, or establish provider permission.

## Proposed pilot evaluation

Before any pilot, jointly determine geography, evidence availability, data rights, governance, field access, laboratory methods, sample frame, independent reference data and intended decision. Predefine spatial/temporal holdouts, metrics, thresholds, missingness, uncertainty, bias, field/lab QA/QC and stop/go criteria. Do not tune against the final holdout.

The proposal's 12–16 week schedule and any spatial-agreement percentage are planning targets only; they are not results, measured performance, or acceptance criteria until the scientific/data protocol is approved and evaluation is completed.

## Maternal health and MEVI

Maternal health may be relevant to program planning, but environmental location or proxy information cannot infer pregnancy status, individual exposure, diagnosis or clinical risk. MEVI material in this documentation package describes an earlier project snapshot; the current referenced application repositories do not establish an integrated production MEVI endpoint. Do not use prior weights or scores for operational decisions without a separately reviewed implementation and scientific validation.

## Release status

**NOT PRODUCTION ACCEPTED.** The current source stack requires live contract and tenant-isolation tests, a verified production worker lifecycle, secrets/database controls, deployment/rollback exercises, monitoring, provider-rights review, and scientific/privacy/security sign-off. See [release readiness](release/release-readiness.md) and [known limitations](release/known-limitations.md).
