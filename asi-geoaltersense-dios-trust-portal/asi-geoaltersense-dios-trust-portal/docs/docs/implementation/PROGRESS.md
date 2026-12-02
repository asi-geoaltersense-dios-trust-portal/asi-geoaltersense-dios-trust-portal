# Implementation and Documentation Progress

## Current system snapshot — 26 November 2026

The application references have been inspected across the Portal, Gateway, Authentication API and Geospatial API repositories. The current project documentation is being aligned to those sources.

### Source-level integration found

- Portal defines Mercury workspace flows and per-user provider settings.
- PHP Gateway registers authenticated Mercury routes and proxies provider settings to Auth.
- Auth registers authenticated social-key and provider-credential endpoints.
- Geospatial validates provider credentials against selected datasets and encrypts user-supplied values before asynchronous persistence.
- Focused provider credential tests passed: 8 Geospatial tests and the Gateway fallback test.
- PHP syntax and Portal ES-module syntax checks passed for the changed source at the time of implementation.

### Still unverified or blocked for production

- Current deployed revisions, DNS/TLS, Auth/Redis/provider connectivity and live service health.
- End-to-end Portal → Gateway → Auth and Gateway → Geospatial contract behavior.
- Dedicated worker deployment, monitoring, Redis durability, backup/restore and rollback.
- Auth user metadata encryption-at-rest, secret rotation and full log/APM redaction.
- Browser acceptance and all full repository suites under their exact production dependency locks.
- Provider terms, licenses, data quality, geographic suitability, and live acquisition.
- Independent scientific validation, privacy/legal approvals and pilot governance.

## Change record

This document records the current source-inspection snapshot only. For historical repository/archive reviews and their exact test evidence, see [audit index](../audit/README.md). Historical test counts, host states, and production findings are specific to their dated artifacts and must not be carried forward as current evidence.

## Next actions

1. Pin and deploy compatible commits/images for Auth, Geospatial API, Gateway and Portal in staging.
2. Provide an observable RQ worker deployment with matching secrets, queue and release version.
3. Run the staging acceptance and security cases in [testing](../testing/README.md).
4. Complete scientific, licensing, privacy, governance and security sign-offs.
5. Update [release readiness](../../release/release-readiness.md) only with dated test/deployment artifacts and owner approval.
