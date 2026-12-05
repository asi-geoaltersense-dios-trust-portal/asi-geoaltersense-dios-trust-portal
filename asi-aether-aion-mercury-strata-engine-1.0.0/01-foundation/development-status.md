# Development Status

**Repository status: PHP gateway source and two test scripts are present. Deployment and production behavior are unverified here.**

The configured production target is
`https://aether-aion-mercury-strata-engine.arybit.co.ke`; no live deployment or
production connectivity is verified by this repository.

## Evidence in this repository

The root [`index.php`](../../index.php) implements a PHP HTTP gateway and
contains health aliases, request validation, CORS handling, session and
authentication logic, vertical context, rate limiting, feature gates, and
dispatch. `Gateway/` contains provider/orchestration code; `Services/` contains
support for memory, retrieval, media, storage, cache, logging, resilience,
security, and integrations. `Config/` provides runtime configuration and
database-related code. `public/index.php`, `autoload.php`, and `.htaccess`
provide supporting entry-point, class-loading, and Apache behavior.

The repository includes `tests/HealthEndpointTest.php` and
`tests/LoggerTest.php`. Their presence does not establish that they pass or that
the application has been tested against live dependencies.

## Status vocabulary

| Status | Meaning |
| --- | --- |
| Source-defined | A route, class, setting, or behavior is visible in repository source. It may still be gated or depend on external services. |
| Tested | A named test/check passed for a stated revision and environment. |
| Deployed | Deployment evidence identifies the target and revision. |
| Production-verified | Runtime behavior was checked in the stated production environment and period. |
| Proposed | A design or behavior is described but is not established by source evidence. |
| Deprecated | No longer recommended; identify its replacement and migration expectations. |

Do not treat one status as evidence for another. In particular, source code
does not prove a feature is configured or available, and a passing syntax check
does not establish correct behavior or production readiness.

## Architecture documentation

The AION engine identity and modular domain material remains useful as strategic
design context. It should not be read as proof that the described four-domain
architecture, scheduler, model registry, or independent runtime service exists.
See the [documentation overview](../README.md) for the current source map.

