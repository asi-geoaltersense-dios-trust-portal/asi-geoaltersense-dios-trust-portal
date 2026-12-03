# Release Readiness

**Current decision: NOT PRODUCTION ACCEPTED.** This is a conservative documentation status based on source review and missing deployment/acceptance evidence, not a claim that the configured production domains are unavailable.

## Implemented in referenced source

- Authenticated Portal calls to the PHP Gateway's Mercury route family.
- Gateway route definitions for Mercury missions, reports, catalog, imagery, measurement validation, sampling priority and provider settings.
- Auth API allowlist and per-user provider-credential GET/POST endpoints.
- Gateway-to-Auth HTTPS proxy using the current user's Bearer token; Portal-facing settings GET returns configuration flags rather than secret values.
- Gateway mission credential fallback restricted to selected provider datasets.
- Geospatial provider credential schemas, provider matching, request-scoped overrides, validation-error masking and encrypted user-credential payload handling before mission persistence.
- Geospatial production configuration checks for remote authentication, Redis/RQ, storage JWT secret, internal service secret, explicit CORS and bounds.
- Hash-locked Python production dependency file and non-root Dockerfile.

These are source-level findings, not end-to-end production acceptance. The local verification recorded in this docs workspace includes 8 Geospatial provider credential tests and a focused Gateway fallback test. See [testing](../docs/testing/README.md).

## Mandatory release gates

### Operational

- [ ] Deploy and verify all current Auth, Gateway, Geospatial API and Portal revisions in staging with pinned commit/image digests.
- [ ] Deploy dedicated RQ workers on the matching queue, with health probes, restart behavior, concurrency limits, graceful shutdown, retry/cancel and queue-age monitoring.
- [ ] Verify managed Redis durability/HA, private networking, alerting and restore/recovery.
- [ ] Verify real TLS, DNS, reverse-proxy headers, CORS, trusted hosts, rate limits and private API/worker network policy.
- [ ] Complete production preflight for each service; current docs-package preflight is legacy and is not authoritative.
- [ ] Rehearse deployment, rollback, queued-job compatibility, key rotation, backups and recovery.

### Integration and authorization

- [ ] Run Portal → Gateway → Auth and Gateway → Geospatial contract tests in a production-like staging environment.
- [ ] Verify user/organization ownership for missions, reports, artifacts, settings and all list/detail operations.
- [ ] Verify provider credential save, status-only read, update, delete, selected-dataset filtering, validation, encryption, worker decryption and secret redaction across all logs.
- [ ] Verify worker outage, Redis outage, Auth timeout/401, malformed upstream response, cancellation, retry and stale/missing key behavior.
- [ ] Complete browser/mobile/accessibility and API error-state acceptance tests.

### Security and data governance

- [ ] Confirm Auth database encryption at rest, encrypted backups, least privilege and access audit for provider metadata.
- [ ] Approve secrets-manager ownership, key rotation/re-encryption and emergency revocation procedures.
- [ ] Complete threat model, independent security assessment, dependency/image scans, SBOM/license review and incident response.
- [ ] Approve dataset licenses, attribution, provider terms, privacy/legal basis, data-sharing and retention/deletion controls.
- [ ] Verify no secrets or sensitive data are captured by application, proxy, APM, browser or support logs.

### Scientific and programmatic

- [ ] Approve pilot geography, target decision, field/laboratory sampling design and independent validation protocol.
- [ ] Validate proxies and models against suitable independent evidence; report uncertainty, error, bias and limits.
- [ ] Obtain scientific, laboratory, environmental-health, community, privacy, legal and data-controller sign-off.
- [ ] Confirm user materials distinguish investigation priority from measurement, contamination, exposure and clinical findings.

## Release approval record

For each release, record source commits, image digests, environment, test artifacts, change/migration IDs, open risks, rollback version, deployment time, service owner and signed approvals. A green build or provider credential unit test cannot close any external operational or scientific gate.

## Related documents

- [Deployment](../docs/deployment/README.md)
- [Testing](../docs/testing/README.md)
- [Known limitations](known-limitations.md)
- [Audit history](../docs/audit/README.md)
