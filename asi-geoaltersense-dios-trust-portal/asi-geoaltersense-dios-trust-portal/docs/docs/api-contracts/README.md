# API and Integration Contracts

This document describes source-defined contracts reviewed 26 November 2026. Runtime URLs and routes must be checked against the exact deployed release before integration. The Portal sends geospatial requests through the PHP Gateway and calls the Authentication API directly for login and session management. The Python Geospatial API and secret-valued provider-credential endpoint are not browser-facing service boundaries.

## Browser-facing Gateway

Base URL configured in the Portal:

```text
https://asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke/geoaltersense
```

Mercury routes are authenticated unless explicitly noted:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health`, `/ready`, `/version` | Gateway liveness/readiness/version surfaces; availability does not prove dependencies are ready |
| `GET` | `/mercury/datasets` | Forward the dataset catalog |
| `POST` | `/mercury/assistant` | Forward authenticated bounded workflow guidance |
| `POST` | `/mercury/imagery/search` | Search configured imagery service metadata/results |
| `POST` | `/mercury/sampling-priority` | Submit caller-provided indicators for an exploratory score |
| `POST` | `/mercury/measurements/validate` | Validate supplied measurement metadata |
| `GET` / `POST` | `/mercury/provider-credentials` | Read configured booleans or save allowlisted credentials for the authenticated user |
| `POST` / `GET` | `/mercury/missions` | Create or list the authenticated user's Mercury missions |
| `GET` | `/mercury/missions/{id}` | Retrieve mission status/result |
| `GET` | `/mercury/missions/{id}/report` | Retrieve evidence-bounded JSON report |
| `GET` | `/mercury/missions/{id}/report/pdf` | Retrieve generated PDF report |
| `GET` | `/mercury/missions/{id}/surface-change` | Retrieve available surface-change GeoJSON |
| `GET` | `/mercury/missions/{id}/hydrology/catchments` | Retrieve available catchment GeoJSON |
| `GET` | `/mercury/missions/{id}/hydrology/streams` | Retrieve available stream GeoJSON |
| `GET` | `/mercury/missions/{id}/maternal-health/roads` | Retrieve available road-network GeoJSON |
| `GET` | `/mercury/missions/{id}/maternal-health/service-areas` | Retrieve modeled service-area data |
| `GET` | `/mercury/missions/{id}/population/accessibility` | Retrieve modeled population accessibility summaries |
| `POST` | `/mercury/missions/{id}/approve`, `/cancel`, `/retry` | Approve, cancel, or retry a mission subject to current state and authorization |

Some endpoints return unavailable/not-produced states when evidence, authorization, datasets, or runtime capabilities are absent. Route existence does not guarantee a completed analysis or an available artifact.

## Authentication API

The Portal calls the Authentication API directly for session flows. The Gateway uses the authenticated user's Bearer token over HTTPS for server-side settings and credential operations.

| Method | Path | Response/behavior |
|---|---|---|
| `POST` | `/auth/login` | Authenticate and return a short-lived access token; full sessions also set the refresh token in an HttpOnly cookie |
| `GET` | `/users/me` | Validate the access token and return the safe profile; does not rotate refresh tokens or expose user metadata |
| `POST` | `/auth/refresh` | Rotate the refresh token from the HttpOnly cookie and return a new access token; the refresh token is not returned in JSON |
| `GET` / `POST` | `/users/me/social-keys` | Existing integration/social-key API; may return integration values and is not the Portal's provider-credential status API |
| `GET` | `/users/me/provider-credentials` | Authenticated server-side retrieval of allowlisted user credential values |
| `POST` | `/users/me/provider-credentials` | Save/update allowlisted fields under the authenticated user's metadata; `null` removes a field |

Never call the provider-credential retrieval route directly from browser code or expose its response to a client. It contains secrets.

## Provider-credential settings contract

Portal `GET /mercury/provider-credentials` returns a `configured` map of booleans. It does not return credential values. Save uses `POST` with a `keys` object; field names accepted by Gateway/Auth are uppercase environment-key names. Omit blank fields to preserve their saved values. Use `null` to delete a particular value through the authenticated Auth API. The Portal's explicit “remove all” action submits `null` for every supported key.

Allowed keys:

```text
WORLDPOP_API_KEY
OPENTOPOGRAPHY_API_KEY
USGS_M2M_API_TOKEN
NASA_EARTHDATA_TOKEN
CDS_API_KEY
UN_POPULATION_API_KEY
HEALTHSITES_API_KEY
DHS_API_KEY
MINING_CADASTRE_API_TOKEN
NATIONAL_ENVIRONMENT_API_TOKEN
COPERNICUS_CLIENT_ID
COPERNICUS_CLIENT_SECRET
COPERNICUS_USERNAME
COPERNICUS_PASSWORD
```

Values must be non-empty strings when supplied, at most 8192 bytes, and must not contain control characters. Unsupported fields are rejected. Responses expose status, not saved values. Never place real values in API examples, logs, tests, screenshots, tickets, or documentation.

## Mission lifecycle and provider handling

1. Portal submits a mission to Gateway with an authenticated request.
2. Gateway resolves stored provider values for selected datasets only; direct request/profile values take precedence according to the Gateway implementation, then environment fallback is considered.
3. Gateway forwards the mission and Bearer identity to the Python API.
4. Python validates the provider-to-dataset mapping. Copernicus authentication pairs must be complete and cannot be mixed.
5. Python encrypts user-supplied provider credentials before mission/job persistence. Workers require the same encryption secret to decrypt.
6. Mission approval, queueing, processing, reporting and data artifacts are subject to configured runtime, source-rights, provider and data-availability gates.

Provider credentials are not valid authorization for a dataset or its terms of use. Dataset use must be independently approved.

## Python API and exposure boundary

FastAPI mounts the Mercury router at `/mercury` and also mounts health, readiness, jobs, admin, model metadata and Prometheus metrics. The public Gateway proxies only a curated subset of that API. Keep the Geospatial service private to Gateway/worker networks; do not make internal acquisition/admin endpoints public as a shortcut.

The live FastAPI OpenAPI schema at `/openapi.json` is the canonical schema for a running version. Confirm it against deployment before generating clients. `/docs` should be disabled or access-controlled according to the deployment threat model.

## Error behavior and privacy

Validation errors should be treated as client errors; unavailable upstream dependencies as service errors; and forbidden ownership/role actions as authorization failures. Never retry a non-idempotent mission creation blindly. Secret values must not appear in client errors, API access logs, tracing fields, or report exports. Use request IDs and status/timing metadata for correlation without logging credentials or personal data.

## Contract verification required

No live Gateway-to-Authentication-to-Geospatial end-to-end run is recorded here. Before release, test the contracts with non-production accounts and keys, including authentication expiry, ownership isolation, empty/invalid/oversize input, key update/delete, provider mismatch, queue failure, cancellation/retry, and secret redaction across logs and reports.
