# Technical Overview

## System boundaries

The Mercury workflow is implemented across separate application repositories and documented here as a system, not a single deployable application:

1. **Portal (`asi-atlas-node-api/aether-mercury`)** — static ES-module frontend; authenticated Mercury workspace and settings UI.
2. **PHP Gateway (`asi-aether-aion-mercury-engine-node-api`)** — public `/geoaltersense` API boundary, authenticated routing, request validation, user-context forwarding and upstream proxy.
3. **Authentication API (`asi-aether-keystone-identity-node-api`)** — user identity and allowlisted per-user provider-credential metadata endpoints.
4. **Geospatial API (`asi-aion-mercury-engine-node-api`)** — FastAPI Mercury missions, dataset integrations, spatial processing, status and reports; Redis/RQ-backed mission processing is required in production.
5. **Database API (`asi-aether-aion-mercury-strata-engine-node-api`)** — owner-scoped mission persistence and database-backed query operations.
6. **Worker and infrastructure** — asynchronous RQ worker, Redis, approved storage, external providers, monitoring and secret management; deployment acceptance remains external.

## Provider settings to mission flow

The Portal submits credential updates to the Gateway. Gateway proxies to Auth using the authenticated user's Bearer identity. Portal status responses expose only configured booleans. When a mission selects an external dataset, Gateway obtains only the relevant saved provider values (subject to precedence and configured fallback) and forwards them. Geospatial validates keys against the selected provider, keeps values request-scoped and encrypts user values before mission/job persistence. The worker must receive the correct key to decrypt them.

This design limits browser exposure and accidental cross-request environment mutation. It does not establish Auth database encryption-at-rest, provider rights, availability, credential rotation, or live end-to-end behavior.

## Mercury capabilities in source

Source includes Mercury catalog access, mission create/list/status/approve/cancel/retry, imagery search, environmental measurement metadata validation, exploratory sampling-priority requests, report/artifact routes, and provider credential settings. The PHP Gateway exposes a curated subset; the Geospatial API's private route set is broader. See [API contracts](../docs/api-contracts/README.md).

Mission plans and provider status should preserve source provenance, missing inputs, execution stages and scientific limitations. Route availability alone does not mean an operation succeeds or generates a scientific result.

## Production requirements

Production mode requires remote Authentication API validation, private Redis/RQ, storage JWT and internal service secrets, explicit CORS, trusted hosts, a worker service, encrypted per-user provider credentials and a monitored deployment/rollback path. Portal, Gateway, Auth and Geospatial revisions must be contract-compatible.

## Scientific limitations

Mining disturbance, spectral change, population context and hydrology are contextual proxies. The service does not establish mercury concentration, contaminant movement, bioavailability, human dose, individual exposure, clinical outcome or causal attribution. Exploratory sampling-priority outputs are not validated risk probabilities. Independent field/laboratory validation is required before decision use.

## Evidence status

Source-level provider credential regression tests passed in the referenced Geospatial and Gateway checkouts; PHP and JavaScript syntax checks also passed at the time of those changes. No full current multi-repository suite, live provider run, staging deployment, browser E2E, production security assessment or independent scientific validation is recorded.

**Release decision: NOT PRODUCTION ACCEPTED.** See [release readiness](../release/release-readiness.md).
