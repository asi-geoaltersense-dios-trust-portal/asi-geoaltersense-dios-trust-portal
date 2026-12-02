# Service Inventory

**Basis:** workspace source inspection on 2 December 2026. This is not a live deployment inventory. DNS, process count, autoscaling, actual infrastructure, health and release versions have not been independently queried.

| Component | Source repository / entry point | Configured boundary | State/dependencies | Production evidence |
|---|---|---|---|---|
| Browser Portal | `asi-atlas-node-api/aether-mercury`; static `index.html` and ES modules | Configured API origin `https://asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke/geoaltersense` | Authenticated browser session/token; UI runtime configuration, CORS and TLS | Source features present; browser acceptance and full end-to-end flow not recorded |
| PHP Gateway | `asi-aether-aion-mercury-engine-node-api`; `index.php` | Gateway host and `/geoaltersense` base path | PHP 8.2+ source; cURL/TLS; Auth and Geospatial upstream endpoints; request/auth configuration | Route/source implementation present; production runtime, DB integrations and upstream connectivity not evidenced |
| Authentication API | `asi-aether-keystone-identity-node-api`; authenticated user routes | `https://asi-authenticate-node-api.arybit.co.ke` | User DB and bearer/session authentication; per-user provider credentials stored in user metadata | Route/controller source present; metadata encryption-at-rest and deployment controls require operator evidence |
| Database API | `asi-aether-aion-mercury-strata-engine-node-api`; `index.php` / `MissionQuery.php` | `https://asi-mercury-gateway-database-node-api.arybit.co.ke` | PHP database gateway, MySQL/MariaDB mission and migration operations | Source and mission schema migrations exist; live database topology, migrations and end-to-end authorization are not verified |
| Geospatial API | `asi-aion-mercury-engine-node-api`; `app.py` | `https://asi-mercury-geospatial-node-api.arybit.co.ke` (internal service target) | Python 3.12; FastAPI; Redis/RQ required in production; geospatial and provider dependencies | Dockerfile and dependency files are present; no deployed readiness or full live contract run recorded |
| Mercury worker | Geospatial `jobs/` and pipeline modules | Private worker process consuming configured RQ queue | Must share Redis URL, queue name, source release, storage/JWT and provider-credential encryption secret with API | Worker deployment/command, health, scaling and failure handling are not evidenced |
| Redis/RQ | Geospatial runtime dependency | Private service URL from `REDIS_URL`; queue from `RQ_QUEUE_NAME` | Mission/job state and asynchronous execution | Required by production settings/readiness; actual service, persistence, HA, backups and alerting not verified |
| External data providers | Geospatial datasets/provider modules | Provider-specific endpoints/config | User credentials and/or server credentials, network egress, terms, attribution and quotas | Code paths exist; real credentials, rights, provider acceptance and production retrieval not verified |
| DIOS / MEVI material | This repository's legacy documentation and historical audit artifacts | No corresponding DIOS/MEVI router appears in the currently referenced Geospatial source snapshot | Historical prototype descriptions are retained as project evidence | Not part of the current referenced Mercury integration; do not advertise as deployed API without a separately verified implementation |

## Configured URLs

The source repositories contain these default hosts:

- Portal/Gateway: `asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke`
- Auth: `asi-authenticate-node-api.arybit.co.ke`
- Geospatial: `asi-mercury-geospatial-node-api.arybit.co.ke`

Configured values are defaults and can be overridden. Confirm the final production URLs, certificates, upstream allowlists and actual deployment revisions before release.

## Process boundaries

The source layout defines separate Portal, PHP Gateway, Authentication API, Geospatial API, and Redis/RQ worker/service responsibilities. It does not prove a specific number of replicas, host placement, container orchestration, network segmentation, managed-database topology or worker lifecycle.

## Evidence required to make this inventory operational

Attach a dated deployment manifest with repository commit/image digests, environment/region, instance and worker counts, private-network routes, health/readiness checks, Redis persistence/HA configuration, secret-manager references (names only), data-provider approvals, monitoring links and owner contacts. Never put credential values in this file.
