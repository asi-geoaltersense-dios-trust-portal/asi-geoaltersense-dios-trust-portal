# System Architecture

**Status: Proposed.** This is a conceptual target, not a deployment diagram.

## Purpose and scope

Describe the ecosystem boundary and the relationship among the parent ecosystem,
AETHER infrastructure, AION engine domains, applications, and external dependencies.
No production endpoint, topology, or running service is implied.

## Ecosystem view

```mermaid
flowchart TD
    ASI["Arybit Super Intelligence"]
    AETHER["AETHER<br/>Unified Intelligence Infrastructure"]
    AION["AION<br/>Intelligence Engine Family"]
    APPS["AARAB · GeoAlterSense · DIOS<br/>Specialized applications"]
    EXT["External models · hardware · systems"]

    ASI --> AETHER
    ASI --> AION
    ASI --> APPS
    AETHER <-->|"Platform integration and orchestration"| AION
    APPS -->|"Application requests"| AION
    APPS -->|"Platform services"| AETHER
    AION -->|"Adapters and resource interfaces"| EXT
```

## Responsibility boundaries

| Concern | AION | AETHER | Applications |
| --- | --- | --- | --- |
| Engine capability composition | Owns engine-domain contracts and execution coordination | May discover and integrate with engine | Requests capabilities for application behavior |
| Model inference | Owns engine-facing inference contract and adapters | May provide service discovery/policy integration | Supplies product context and user intent |
| Compute execution | Owns engine-side resource abstraction and execution needs | May coordinate infrastructure placement/provisioning | Does not directly own shared platform scheduling |
| Workload runtime | Owns workload execution lifecycle within its configured environment | Coordinates platform deployment and policy | Owns user-facing workflow and business outcome |
| Identity/governance | Enforces passed, verifiable workload policy at engine boundary | Owns platform identity, access, and governance services | Authenticates its users and conveys authorized context |
| Platform-wide operations | Exposes engine-level health and telemetry contracts | Correlates platform operations and orchestration | Observes product experience |

AETHER integrates and orchestrates platform services; AION executes intelligence
workloads. Neither replaces the other. The exact deployment may be colocated,
distributed, or standalone and remains Proposed.

## Constraints and open questions

- The trust model for credentials passed from AETHER to an AION deployment needs an
  approved authentication design.
- Data residency, tenant model, service discovery, and network topology are deployment
  decisions, not inferred here.
- AION must define minimum local policy and identity behavior for standalone operation.
- Applications such as AARAB, GeoAlterSense, and DIOS are ecosystem members; this
  document does not claim their repositories or integrations have been verified.

## Related documents

[Engine architecture](engine-architecture.md), [AION–AETHER integration](../06-integration/aether-integration.md),
[security boundaries](../07-security/threat-model.md), and [deployment models](../08-operations/deployment-models.md).

