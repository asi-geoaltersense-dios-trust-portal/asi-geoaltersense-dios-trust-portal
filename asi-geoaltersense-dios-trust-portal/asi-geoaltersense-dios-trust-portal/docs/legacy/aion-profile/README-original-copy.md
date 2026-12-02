# GeoAlterSense DIOS Mercury Exposure-Risk Intelligence

This repository is the **documentation, governance, and release-evidence package** for the GeoAlterSense Mercury pilot. It is not the application monorepo. The current Portal, PHP Gateway, Authentication API, and Python Geospatial API are maintained in separate repositories; the service boundaries and release state below are based on source inspection on 26 November 2026.

> **Release status: NOT PRODUCTION ACCEPTED.** Source-level workflows exist, but no production deployment, end-to-end acceptance, scientific validation, or operational sign-off is evidenced by this documentation package. Do not treat production hostnames or successful unit tests as proof of deployment or service availability.

## What the system is for

The Mercury workflow is intended to organize authorized environmental evidence and prioritize locations for **human-led investigation and sampling**. It does not detect mercury from satellite imagery, establish contaminant transport, measure human exposure, diagnose illness, or establish causal health outcomes. Field observations and appropriately authorized laboratory analysis are required for environmental measurements.

The proposed pilot concerns Kenyan artisanal and small-scale mining contexts. Geography, sources, field access, evaluation protocol, data governance, and success criteria still require joint approval. Proposal targets are not measured system performance.

## Implementation repositories

| Component | Source repository | Current responsibility |
|---|---|---|
| Browser Portal | `asi-geoaltersense-dios-trust-portal` | Authenticated Mercury workspace, mission controls, credential settings, reports and map UI |
| PHP Gateway | `asi-geoaltersense-gateway-node-api` | Public `/geoaltersense` API boundary, user authentication, request validation, per-user provider settings proxy, and forwarding |
| Authentication API | `asi-authenticate-node-api` | Authenticated profile and per-user provider-credential storage endpoints |
| Python Geospatial API | `asi-geoaltersense-geospatial-node-api` | FastAPI Mercury mission, data acquisition, provider validation, processing and job/report behavior |

This repository contains documentation and support scripts, not copies of those application repositories. In the workspace layout, the source repositories are sibling directories under `asi-population-intelligence-lab/`. Changes to application source must be made and released in the corresponding repository.

## Production request flow

```text
Browser Portal
  -> HTTPS PHP Gateway /geoaltersense
       -> Authentication API (user profile and provider credentials)
       -> Python Geospatial API (Mercury missions and data operations)
            -> Redis/RQ mission queue and separately operated worker
            -> explicitly configured external or local data providers
```

Default public service origins found in source configuration:

- Portal/Gateway: `https://asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke`
- Authentication: `https://asi-authenticate-node-api.arybit.co.ke`
- Geospatial: `https://asi-mercury-geospatial-node-api.arybit.co.ke`
- Browser-facing Gateway prefix: `/geoaltersense`

These are configured URLs, not a live-service health report. Verify DNS, TLS, deployment version, CORS, authentication, and readiness in the target environment.

### Provider credential lifecycle

The authenticated Portal saves only the entered fields through Gateway `POST /mercury/provider-credentials`. Gateway forwards them to Authentication API `POST /users/me/provider-credentials`; its `GET` path returns configured/not-configured flags to the Portal, not the secrets. During mission creation, Gateway selects saved credentials only for the mission's selected external datasets. The Geospatial API validates provider matching and encrypts user-supplied values before asynchronous mission persistence/queueing.

Saved credentials are sensitive account data. Direct Authentication API credential retrieval returns secret values and is server-to-server only. Configure the Geospatial API's `PROVIDER_CREDENTIALS_SECRET` (or its documented fallback) consistently across API and worker processes before accepting user-supplied provider credentials.

## Repository map

- [API contracts](docs/api-contracts/README.md): Gateway routes, Authentication API settings routes, and response/security semantics.
- [Architecture](docs/architecture/README.md) and [service inventory](docs/architecture/SERVICE_INVENTORY.md): component and trust boundaries.
- [Deployment and operations](docs/deployment/README.md): environment preparation, rollout, readiness, and rollback gates.
- [Security](docs/security/README.md): auth, secrets, tenant isolation, logging and production controls.
- [Testing](docs/testing/README.md): targeted validation commands and what they do not prove.
- [Methodology](docs/methodology/README.md) and [responsible AI](docs/responsible-ai/README.md): evidence limits and evaluation requirements.
- [Release readiness](release/release-readiness.md) and [known limitations](release/known-limitations.md): current acceptance status.
- [Mercury pilot concept](geoalterSense-mercury-exposure-risk-intelligence.md): use case, proposed research plan, and scientific boundaries.
- [Historical audit index](docs/audit/README.md): date- and artifact-scoped review records.

## Quick validation

Run commands from the corresponding source repository, not from this documentation repository:

```bash
# Geospatial provider-credential regression tests
cd ../asi-geoaltersense-geospatial-node-api
python -m pytest tests/test_provider_credentials.py -q

# Gateway credential fallback regression
cd ../asi-geoaltersense-gateway-node-api
php tests/GeospatialProviderCredentialFallbackTest.php

# Check Portal module syntax (Node.js required; no dependencies are installed)
node --input-type=module --check < ../asi-geoaltersense-dios-trust-portal/js/controllers/MercuryController.js
```

These focused checks do not replace full locked-dependency suites, live Auth/Gateway/Geospatial contract tests, browser tests, provider acceptance, or production health checks. See [testing](docs/testing/README.md).

## Release decision

The source repositories contain credential and mission request flows, but this documentation does not establish a deployed end-to-end integration. Production acceptance still requires deployable and tested queue workers, live integration and tenancy tests, secret lifecycle controls, deployment/rollback exercises, monitoring, privacy/security review, provider-rights review, and independent scientific validation. See [release gates](release/release-readiness.md). Keep the project labelled a prototype until these gates are evidenced and signed off.
