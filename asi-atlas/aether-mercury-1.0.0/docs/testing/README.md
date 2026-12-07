# Testing and Verification

## Current evidence

On 26 November 2026, the following focused tests were run from source snapshots then available in the workspace:

| Source | Command | Result | What it covers |
|---|---|---|---|
| Geospatial API | `python -m pytest tests/test_provider_credentials.py -q` | 8 passed | Credential schema/redaction, provider matching, encryption round-trip/tamper rejection, request-scoped overrides |
| PHP Gateway | `php tests/GeospatialProviderCredentialFallbackTest.php` | Passed | Selected-provider fallback behavior and avoiding unrelated credential forwarding |
| Portal | `node --input-type=module --check < js/controllers/mercury-controller.js` | Passed at the credential UI integration change | JavaScript parse/syntax only |
| PHP source | `php -l` on edited Gateway/Auth files | Passed at the relevant change | PHP syntax only |

These are targeted, source-level checks. They do not prove that the repositories currently share the same deployed revision, that services are reachable, or that a user can complete an end-to-end production workflow. Historical test counts in dated audit reports refer to different source snapshots and are not current suite results.

## Reproduce the targeted checks

Run from the workspace root (`/workspaces/asi-superintelligence-core`):

```bash
# Geospatial API
cd asi-aion-mercury-engine-node-api
python -m pytest tests/test_provider_credentials.py -q

# PHP Gateway
cd ../asi-aether-aion-mercury-engine-node-api
php tests/GeospatialProviderCredentialFallbackTest.php
php -l index.php
php -l services/geospatial/GeospatialClient.php

# Database API
cd ../asi-aether-aion-mercury-strata-engine-node-api
php tests/MissionQueryTest.php
php tests/HealthEndpointTest.php

# Portal ES module syntax
cd ../asi-atlas-node-api/aether-mercury
node --input-type=module --check js/controllers/mercury-controller.js
node --input-type=module --check js/core/fsq-config.js
```

Install dependencies only from the source repository's supported lock/manifest. Production image builds must use the hash-locked `requirements-prod.lock` and run in CI.

## Required CI test layers

1. Python lint/type and full tests under the exact production lock, including all route/schema/provider/job tests.
2. PHP syntax and unit tests, plus Auth-to-Gateway contracts using an isolated non-production identity/database.
3. Portal unit/component/browser tests for authentication, settings save/status/clear, mission approvals, errors, keyboard/accessibility and production runtime configuration.
4. Contract tests for Portal → Gateway → Auth and Gateway → Geospatial, including expired tokens, rejected fields, unselected provider credentials and response redaction.
5. Worker integration tests with isolated Redis/RQ, retries, cancellation, duplicate delivery, process restarts and credential decryption.
6. Security tests for cross-user/org access, secret logging, oversized input, URL/SSRF controls, CORS, rate limits and authorization.
7. Release tests for image build, SBOM/license scan, migration/backup restore, readiness, canary, rollback and monitoring alerts.

## Staging acceptance suite

Use disposable accounts and invalid/synthetic provider keys; never use real secrets in shared test fixtures.

- Save one allowlisted key; confirm Portal returns only `configured: true` and does not redisplay it.
- Confirm authenticated user A cannot read, overwrite, use, or infer user B's keys or mission artifacts.
- Verify Gateway only loads keys for selected datasets and Geospatial rejects a mismatched provider.
- Verify Copernicus OAuth and username/password pairs cannot be incomplete or mixed.
- Submit an approved mission, observe queue/worker stages and report authorization, then test cancel/retry and worker failure.
- Inspect Auth, Gateway, Python, Redis, reverse proxy, APM and browser logs for secret values.
- Verify health and readiness fail when required dependencies are unavailable and recover after restoration.
- Verify no proxy/model output is represented as measured contamination or clinical risk.

## What tests cannot establish

Passing tests do not establish external provider availability/licensing, model validity, field/laboratory truth, privacy/legal approval, safe production configuration, HA durability, or operational readiness. Record environment, commit/image identifiers, test result artifacts and reviewer sign-off for every release.
