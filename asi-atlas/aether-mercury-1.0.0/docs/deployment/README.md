# Deployment and Operations

## Release classification

**Not production accepted.** Deployment instructions below describe the source-defined service requirements; they are not evidence that these services have been deployed or that production readiness has passed. Use the exact source commit/image digest under review and record deployment evidence before enabling users.

## Service release order

1. **Authentication API:** deploy authenticated `/users/me/provider-credentials` GET/POST handlers and the matching database code first.
2. **Geospatial API:** configure production auth, Redis/RQ, storage/JWT and credential-encryption keys; deploy API and a compatible worker from the same commit.
3. **PHP Gateway:** configure Auth endpoint URLs and Geospatial upstream URL; confirm bearer forwarding, TLS validation, base path, CORS and log redaction.
4. **Portal:** configure its production API base and authentication origin; publish only after Gateway routes and Auth contracts are verified.
5. **Acceptance:** run health/readiness, contract, authorization/isolation, credential-lifecycle, queue, report and browser smoke tests in staging before production rollout.

Do not roll out a Gateway or Portal that depends on Auth routes not yet deployed. A migration or rollback must preserve user metadata, mission/job state, and the worker's ability to decrypt in-flight provider credentials.

## Geospatial API build and local validation

From the Geospatial source repository:

```bash
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install --require-hashes -r requirements-prod.lock
python -m pytest tests/test_provider_credentials.py -q
python -m compileall -q .
```

The production Dockerfile uses Python 3.12, a non-root runtime, a hash-locked requirements file, Gunicorn/Uvicorn workers and a `/health` container check. Build and scan the exact image in CI; a Dockerfile is not proof of a successful or secure image. Confirm the actual image build, vulnerability scan, SBOM, signature and registry provenance.

## Production Geospatial configuration

Inject secrets from an approved secret manager. Do not commit `.env` files or pass secret values in shell history, CI logs or command-line arguments.

Required source settings in production include:

| Setting | Requirement |
|---|---|
| `ENV` | `production` (or supported `prod`) |
| `AUTH_MODE` | `remote`; production rejects local/API-key mode |
| `AUTH_API_BASE` | HTTPS Authentication API URL without user info, query or fragment |
| `REDIS_URL` | Reachable private Redis service; production settings reject absence |
| `RQ_QUEUE_NAME` | Same queue selected by the separately deployed worker |
| `STORAGE_JWT_SECRET` | At least 32 characters; protect and rotate with compatible storage token behavior |
| `INTERNAL_SERVICE_SECRET` | Strong private service authentication secret shared only by trusted services |
| `CORS_ORIGINS` | Explicit allowlist of actual Portal origins; never `*` with credentials |
| `ALLOWED_HOSTS` | Explicit deployed API hostnames |
| `PROVIDER_CREDENTIALS_SECRET` | Recommended distinct secret of at least 32 characters; otherwise code falls back to `STORAGE_JWT_SECRET` |

If `GEE_ENABLED=true`, configure a valid `GEE_PROJECT_ID` and `GEE_EXPORT_BUCKET`; use a service identity supplied by the deployment platform, not a downloaded key in source. Configure provider APIs, local data paths, quotas, terms and attribution only after approval. Keep server-level fallback credentials blank when per-user configuration is intended.

The PHP Gateway must have HTTPS cURL support and a secret-safe runtime configuration. Configure:

```text
AUTH_API_BASE=https://asi-authenticate-node-api.arybit.co.ke
AUTH_USERINFO_URL=https://asi-authenticate-node-api.arybit.co.ke/users/me
AUTH_SOCIAL_KEYS_URL=https://asi-authenticate-node-api.arybit.co.ke/users/me/social-keys
AUTH_PROVIDER_CREDENTIALS_URL=https://asi-authenticate-node-api.arybit.co.ke/users/me/provider-credentials
GEOSPATIAL_API_BASE_URL=<private Geospatial API origin>
```

Use the deployed private Geospatial origin, not a browser-accessible bypass. The Gateway `.env.example` contains optional provider fallback keys; keep them empty unless the owner explicitly approves a system-level credential.

## Worker operations

Mission creation in production fails closed when Redis/RQ persistence is unavailable. Operate a dedicated worker that consumes the same Redis queue and release version as the API. The referenced source snapshot does not establish a production worker deployment definition, health probe, autoscaling policy or graceful-shutdown procedure; these must be implemented and verified before accepting asynchronous missions.

Monitor queue depth/age, started/failed jobs, execution duration, retries, worker availability, Redis health, API readiness and disk/object capacity. Test worker loss, Redis outage, duplicate delivery, cancellation, retry and encryption-key rotation with non-production credentials.

## Health and rollout

- Geospatial `/health`: liveness/process information; does not by itself prove queue readiness.
- Geospatial `/ready`: verifies production queue availability and Redis ping; use for readiness routing.
- Gateway `/health` and `/ready`: Gateway process checks; explicitly validate its actual dependencies separately.
- Root `/`: provides service/version metadata and links to API docs in the Geospatial service; protect docs routes according to policy.

Use rolling deployment only after API/worker compatibility is confirmed. Deploy with readiness gates, observe error/latency/queue metrics, canary a non-sensitive test mission, then expand. Rollback must restore the matching API and worker image and remain compatible with queued mission schema/encryption versions.

## Configuration preflight caveat

This documentation package's `scripts/production_preflight.py` is an older project-baseline checker. It checks legacy DIOS settings and is not a deployer or authoritative preflight for the current three-service implementation. Do not interpret its result as a current service acceptance check. Each source repository needs a versioned, service-specific production preflight and a live staged verification.

## Rollback and incident readiness

Before production:

- rehearse application and worker rollback, queued-job compatibility and provider credential key rotation;
- verify Auth metadata backup/restore and the handling of secrets in backups;
- test user data export/deletion and mission/report retention;
- define incident escalation for provider key compromise, cross-tenant access, queue compromise and data-provider misuse;
- verify alerts and dashboards with synthetic, non-secret test traffic;
- record operator/on-call, data owner and scientific reviewer contacts.

## Production acceptance evidence

Complete every item in [release readiness](../../release/release-readiness.md), attach immutable build/deployment identifiers and signed approvals, and update the release state only after the actual environment has passed acceptance. A source build or unit test is not a deployment acceptance.
