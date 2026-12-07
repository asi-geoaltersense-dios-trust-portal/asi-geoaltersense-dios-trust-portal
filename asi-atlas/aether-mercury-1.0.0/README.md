# GeoAlterSense DIOS Mercury Exposure-Risk Intelligence

This directory is the documentation, governance, and release-evidence package for the GeoAlterSense Mercury pilot. It is not the application monorepo.

> **Release status: NOT PRODUCTION ACCEPTED.** Source-level workflows exist, but no production deployment, end-to-end acceptance, scientific validation, or operational sign-off is evidenced here. Do not treat a hostname or successful unit test as proof of availability or correctness.

## System purpose

The Mercury workspace organizes authorized environmental evidence and prioritizes locations for human-led investigation and sampling. It does not detect mercury from imagery, confirm contamination, establish contaminant transport, measure human exposure, diagnose illness, or establish causal health outcomes.

Field/laboratory measurements, source authorization, local governance, uncertainty assessment, and qualified human review are required before any environmental decision is made.

## Implementation components

| Component | Workspace source | Responsibility |
|---|---|---|
| Portal | `asi-atlas-node-api/aether-mercury` | Browser UI, authenticated workspace, mission controls, evidence views, reports and provider-settings interaction |
| PHP Gateway | `asi-aether-aion-mercury-engine-node-api` | `/geoaltersense` route boundary, authentication, forwarding and provider-credential proxying |
| Database API | `asi-aether-aion-mercury-strata-engine-node-api` | Geo mission persistence and database-backed mission/query operations |
| Geospatial API and worker | `asi-aion-mercury-engine-node-api` | FastAPI routes, acquisition and analysis pipelines, mission queueing and report/artifact generation |

## Runtime flow

```text
Browser Portal
  -> HTTPS PHP Gateway /geoaltersense
       -> Authentication API (profile and provider credentials)
       -> Geospatial FastAPI (mission and data operations)
            -> Redis/RQ mission queue
            -> separately operated worker
            -> approved local or external datasets

Gateway / Database API
  -> owner-scoped mission records
```

Source paths and configured hostnames are implementation evidence, not a live-deployment health report. Verify DNS, TLS, CORS, authentication, database connectivity, queue readiness, and deployed revisions before release.

## Evidence boundary

1. Measurements have explicit source classifications: direct, laboratory, field observation, satellite proxy, model estimate, derived indicator, or unverified report.
2. Satellite alteration, terrain, hydrology, mining context and population accessibility are contextual indicators. They cannot establish mercury presence or exposure.
3. Mission approval records workflow authorization but does not independently validate scientific data or provider rights.
4. Reports must preserve provenance, missing evidence, uncertainty, limitations and review state.
5. Individual health, pregnancy or clinical conclusions must not be inferred from location or proxy data.

## Documentation map

- [Mercury pilot concept](geoalterSense-mercury-exposure-risk-intelligence.md)
- [System architecture](docs/architecture/README.md)
- [Service inventory](docs/architecture/SERVICE_INVENTORY.md)
- [API and integration contracts](docs/api-contracts/README.md)
- [Deployment and operations](docs/deployment/README.md)
- [Security](docs/security/README.md)
- [Testing](docs/testing/README.md)
- [Methodology](docs/methodology/README.md)
- [Responsible AI](docs/responsible-ai/README.md)
- [Release readiness](release/release-readiness.md)
- [Known limitations](release/known-limitations.md)
- [Historical audit index](docs/audit/README.md)

## Quick validation

Run focused checks from each implementation component, not from this documentation directory:

```bash
# Geospatial API tests
cd ../asi-aion-mercury-engine-node-api
python -m pytest tests -q

# PHP Gateway tests
cd ../asi-aether-aion-mercury-engine-node-api
php tests/GeospatialProviderCredentialFallbackTest.php

# Database API tests
cd ../asi-aether-aion-mercury-strata-engine-node-api
php tests/MissionQueryTest.php

# Portal JavaScript syntax
cd ../asi-atlas-node-api/aether-mercury
node --input-type=module --check js/controllers/mercury-controller.js
```

These checks do not replace live integration, browser acceptance, tenancy isolation, provider-rights review, scientific validation, or production health tests.
