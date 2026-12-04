# System Architecture

**Status: Source describes a PHP gateway application; this is not a deployment diagram.**

## Application boundary

The request entry point is the root `index.php`. The public web-root wrapper
`public/index.php` requires it, while `.htaccess` rewrites non-file and
non-directory requests to the root entry point. The gateway class in
`index.php` validates the request, normalizes paths, handles health/internal
routes, resolves vertical context, authenticates the request, establishes
access context, applies rate limits and selected feature gates, then dispatches
to a handler.

The current repository is therefore a PHP gateway application. It does not
show four separately deployed AION services for core, inference, compute, and
runtime. The domain model below is an architectural design, not an observed
process topology.

## Source-level component view

```mermaid
flowchart LR
    CLIENT["HTTP client"]
    ENTRY["public/index.php / index.php"]
    CONFIG["Config and request policy"]
    DISPATCH["Gateway route dispatch"]
    PROVIDERS["Gateway provider clients and orchestration"]
    SERVICES["Memory · retrieval · media · storage · cache"]
    EXTERNAL["Configured external APIs and infrastructure"]

    CLIENT --> ENTRY --> CONFIG --> DISPATCH
    DISPATCH --> PROVIDERS
    DISPATCH --> SERVICES
    PROVIDERS --> EXTERNAL
    SERVICES --> EXTERNAL
```

The diagram summarizes source relationships only. It does not represent network
boundaries, deployed instances, or successful external connectivity.

## Implementation areas

| Area | Source location |
| --- | --- |
| Entry point, routing, request context, and response behavior | `index.php` |
| Configuration and database access | `Config/` |
| Provider clients, orchestration, DTOs, and gateway errors | `Gateway/` |
| Logging, security, cache, retrieval, memory, media, storage, and resilience | `Services/` |
| Public entry-point wrapper | `public/index.php` |
| Namespace autoloading | `autoload.php` |

## Boundaries and cautions

- Provider, storage, database, Redis, and integration behavior depends on runtime
  configuration and service availability.
- Selected route families are disabled unless their configuration gates allow
  them; inspect the current route dispatch before describing capability status.
- Authentication, tenant context, and role checks are implemented in the
  gateway path; this page does not certify their security.
- AETHER or other ecosystem endpoints appearing in configuration do not prove
  that a live integration is reachable or supported.

See the [documentation overview](../README.md) for a more detailed source map.

