# Deployment Models

**Status: Proposed; no topology, orchestrator, or support commitment is selected.**

## Candidate modes

| Mode | Description | Required considerations |
| --- | --- | --- |
| Standalone | AION runs in an independently controlled environment | Local identity, policy, secrets, isolation, audit, upgrades, and resource limits |
| AETHER-integrated | AION connects to AETHER platform services | Trust establishment, delegated identity, contract compatibility, data boundaries |
| Hybrid | Engine execution and platform services are split across environments | Network trust, latency, residency, partial failure, observability, credential scope |

These are architectural options, not deployment recipes or assertions of availability.

## Responsibilities

AETHER may coordinate infrastructure and deployment lifecycle. AION owns its internal
workload execution lifecycle and engine readiness. A deployment operator owns host,
network, runtime, backup, patching, and access controls according to the eventual
operating model.

## Configuration and release

Configuration must be schema-validated, environment-scoped, and secret-free in
version control. Deployments should declare image/artifact provenance, version,
resource requests/limits, health criteria, rollback strategy, and compatibility.
No container platform or cloud provider is mandated.

## Open decisions

Supported environments, tenancy, high availability, data residency, upgrade cadence,
and operational ownership require evidence and approval before any deployment is
described as supported.

