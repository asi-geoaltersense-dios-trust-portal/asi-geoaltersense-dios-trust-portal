# Security and Privacy

## Security posture

Source contains authentication, ownership checks, request bounds, TLS-validated upstream calls, validation-error redaction, logging sanitization and encrypted handling of queued per-user provider credentials. These are implementation controls, not evidence of a complete security program. No independent penetration test, production threat assessment, live tenant-isolation test or deployment review is recorded here.

## Identity and authorization

- Production Geospatial configuration requires `AUTH_MODE=remote`, HTTPS `AUTH_API_BASE`, an internal service secret, explicit CORS, Redis and `STORAGE_JWT_SECRET`.
- Gateway Mercury routes are configured as authenticated routes. Forward the current user's Bearer token only to approved Auth/Geospatial HTTPS origins.
- Enforce owner/organization authorization for mission status, reports and generated artifacts. Test cross-user and cross-organization denial explicitly.
- Do not assume possession of a provider API key grants permission to access a dataset.
- Restrict admin-only autonomous mission execution and any admin/worker route to separately reviewed roles and network paths.
- Do not use wildcard CORS with credentials. Set `ALLOWED_HOSTS`, reverse-proxy trust and network ingress explicitly.

## Provider credential handling

The Portal sends credential values only to the authenticated Gateway settings POST and does not prefill stored values. Gateway sends provider settings to the authenticated user's Auth API route. The Auth API stores allowlisted values in user metadata; its direct GET returns secret values to the server-side caller. Gateway's Portal-facing GET intentionally returns configured flags only.

For mission execution, only credentials corresponding to selected datasets should reach the Geospatial service. Geospatial validates inputs and encrypts credentials before mission/job persistence using authenticated encryption. The worker must share the correct encryption secret. Source code does **not** establish that the Authentication database encrypts metadata at rest, that backups are encrypted, or that operator access is least-privileged. Confirm these controls with the Auth/DB operators.

Required controls:

- store secrets in a managed secret store, separate user-specific provider keys from system fallback keys, and never embed secrets in browser assets;
- use a distinct high-entropy `PROVIDER_CREDENTIALS_SECRET` (minimum 32 characters) and keep it consistent across API and workers; establish key rotation/re-encryption procedures before rotation;
- apply database encryption at rest, encrypted backups, least-privilege DB access, retention/deletion and audited access for Auth metadata;
- ensure API, PHP, proxy, APM, error, tracing, audit, CI and browser logs redact values and credential-bearing request bodies;
- prevent credentials from entering mission reports, validation errors, telemetry, cache keys, analytics, screenshots or support bundles;
- test secret rotation, metadata deletion, worker key mismatch, failure handling and log redaction.

## Logging and telemetry

The Gateway includes key-based redaction and truncation in its endpoint logging. The Auth database logger was changed to log parameter counts rather than bound values. The Portal telemetry is browser-console observability, not centrally retained production monitoring; method-level traces are opt-in. Verify no upstream reverse proxy, exception tracker, browser telemetry collector or external analytics records request bodies or authentication headers.

Use request IDs and minimal operational metadata. Do not include raw user profiles, addresses, health data, measurements, provider keys, access tokens or unrestricted query strings in logs. Define log access, retention, export and incident-preservation policies.

## Data protection

- Submit only authorized and necessary information; do not submit person-level health or pregnancy records through environmental workflows.
- Use pseudonymous AOI identifiers and spatial/temporal aggregation appropriate to the approved use.
- Apply small-cell/disclosure controls, but do not describe them as guaranteed anonymization.
- Establish lawful basis, consent/notice where applicable, data-sharing agreements, country/jurisdiction controls and retention/deletion schedules.
- Treat provider outputs, field observations, lab records, mission artifacts, reports and backups as protected data.

## Dependency, provider and supply-chain controls

Python production requirements are hash locked and a non-root Dockerfile is provided. This is not a substitute for dependency vulnerability scanning, SBOM and license review, image signing, build provenance, provider terms review or egress restriction. See the [third-party register](THIRD_PARTY_DEPENDENCY_REGISTER.md).

## Required security acceptance

Complete a threat model across browser, Gateway, Auth, Geospatial, Redis, worker, provider and artifact store. Test authentication expiry, CSRF/session protections as applicable, request size/DoS limits, SSRF/provider URL controls, replay/idempotency, tenant separation, credential redaction, secret rotation, authorization failures, dependency/image vulnerabilities, backup restore, alerting and incident response. Obtain independent security/privacy sign-off before production use.
