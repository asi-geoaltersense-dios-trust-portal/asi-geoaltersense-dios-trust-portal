# System Architecture

## Scope and source of truth

The application is split across independently versioned repositories. This documentation repository is not a deployable monolith. Review the current source and tagged/deployed release of each component when changing contracts.

## Runtime topology

```text
User browser
  |
  | HTTPS, authenticated session/Bearer token
  v
Static GeoAlterSense DIOS Trust Portal
  |
  | HTTPS /geoaltersense/mercury/*
  v
PHP GeoAlterSense Gateway
  |                          \
  | Bearer forwarded          \ HTTPS + same user's Bearer
  v                            v
Python Geospatial API       Authentication API
  |                            |
  | Redis/RQ                   | per-user credential metadata
  v                            |
Mission worker <---------------+
  |
  +--> configured remote providers / approved local datasets
```

The diagram is a source-level integration model, not proof that all processes are deployed, reachable, or accepted in production. The Gateway enforces the browser-facing route boundary; the Python API is intended for private service-to-service access.

## Component responsibilities

### Portal

The static ES-module application uses its authenticated `_apiRequest` boundary. The Mercury workspace handles dataset discovery, mission planning and approval, status/report workflows, imagery search, measurement validation, sampling-priority requests, and user credential settings. Credential form fields are password inputs; persisted values are not prefilled. The production portal origin and API base are runtime configuration, not proof of correct CORS or deployment.

### PHP Gateway

The Gateway is configured with `/geoaltersense` as its base path. It validates/forwards user identity, requires authentication for Mercury operations, and forwards JSON to the Geospatial service. The provider-credentials routes proxy to explicit Auth endpoints over HTTPS using the current user's Bearer token. The settings `GET` returns configured flags only. Its request/response logging has redaction logic; verify the deployed logger, proxies, and upstream logs as part of release acceptance.

### Authentication API

The authenticated `/users/me/provider-credentials` endpoints read/write an allowlisted set in the authenticated user's metadata. Existing `/users/me/social-keys` remains a separate integration-key API. The Auth database is the persistence boundary for saved user settings; its backup, access, encryption-at-rest and retention controls must meet the secret-handling requirements in the security guide.

### Geospatial API and worker

FastAPI mounts Mercury, health/readiness, jobs, admin, and model routes. The Mercury mission API validates requests, creates owner-scoped mission records, and can queue work through Redis/RQ. The Python service uses request-scoped provider overrides and encrypts per-user credential values before storing mission data for asynchronous execution. API and workers must share a strong `PROVIDER_CREDENTIALS_SECRET` (or the configured fallback) for decryption. Source-level code does not establish a deployed worker service; this is a production gate.

## Data and trust boundaries

1. **Browser to Gateway:** public HTTPS endpoint; authenticate, enforce TLS/CORS/rate limits, and prevent secrets from entering telemetry or client error output.
2. **Gateway to Auth:** HTTPS with user-specific Bearer identity. Restrict credential retrieval to server-side Gateway use and Auth's allowlist.
3. **Gateway to Geospatial:** private authenticated service call. Validate user/organization ownership at mission and artifact access.
4. **API to Redis/worker:** protect Redis network access and credentials; encrypt user provider credentials in queue/job payloads and align key rotation across workers.
5. **Provider/local data boundary:** use only explicit selected datasets with terms, licensing, attribution, rate-limit and retention approval. Credentials do not grant rights.
6. **Reports/artifacts:** treat as private user data; authorize every read, prevent shared caching, and apply retention/deletion.

## Runtime state

The Geospatial API requires Redis/RQ in production for mission persistence/queue readiness. A Redis queue is not itself a complete worker deployment: workers must run the same code, queue name, secrets and environment, with health monitoring and concurrency controls. External identity, storage, providers and PHP dependencies are environment-specific.

## Scientific boundary

The service can validate supplied observations, query or acquire selected data sources, and run bounded spatial workflows. Satellite/mining signals, model output and hydrological context are proxies. They do not establish mercury concentration, transport, dose, individual exposure, or clinical outcome. Each output must preserve provenance, missing evidence, uncertainty and review state.

## Related documents

- [Service inventory](SERVICE_INVENTORY.md)
- [API contracts](../api-contracts/README.md)
- [Deployment and operations](../deployment/README.md)
- [Security](../security/README.md)
- [Methodology](../methodology/README.md)
