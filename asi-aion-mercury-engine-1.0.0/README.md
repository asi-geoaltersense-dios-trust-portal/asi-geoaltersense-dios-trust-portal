# AION Documentation

This documentation is the architectural reference for the proposed evolution of
ARYBIT AION into a modular intelligence engine family. It is intended for engineers,
architects, reviewers, and future implementation agents who do not already know the
Arybit ecosystem.

## Current status

This documentation directory describes the proposed AION architecture. The parent
repository also contains a Python service configured for
`https://aion-mercury-engine.arybit.co.ke`. That configured hostname does not prove
the service is deployed or reachable. The architecture, interfaces, schemas,
diagrams, security controls, and integration flows below remain proposals unless
specifically labeled otherwise. See
[development status](01-foundation/development-status.md) for the status vocabulary.

## Reading path

1. [Identity](01-foundation/identity.md), [terminology](01-foundation/terminology.md),
   and [development status](01-foundation/development-status.md).
2. [System architecture](02-architecture/system-architecture.md) and
   [engine architecture](02-architecture/engine-architecture.md).
3. [Engine-domain specifications](03-engine-domains/README.md), beginning with
   [AION Core](03-engine-domains/core/README.md).
4. [AION–AETHER integration](06-integration/aether-integration.md) and
   [interface conventions](05-interfaces/README.md).
5. [Security architecture](07-security/README.md), [engineering standards](09-engineering/README.md),
   and [roadmap](10-roadmap/README.md).

## Documentation map

| Area | Purpose |
| --- | --- |
| [01 Foundation](01-foundation/identity.md) | Identity, mission, terminology, philosophy, and status |
| [02 Architecture](02-architecture/system-architecture.md) | System boundaries, components, execution, lifecycle, scale, and ADRs |
| [03 Engine domains](03-engine-domains/README.md) | Core, inference, compute, and runtime specifications |
| [04 Intelligence](04-intelligence/README.md) | Models, reasoning, modalities, context, memory, tools, and workloads |
| [05 Interfaces](05-interfaces/README.md) | API, service, event, versioning, and illustrative contract conventions |
| [06 Integration](06-integration/README.md) | AETHER, applications, and external system boundaries |
| [07 Security](07-security/README.md) | Threat model and proposed security requirements |
| [08 Operations](08-operations/README.md) | Observability, deployment models, and resilience |
| [09 Engineering](09-engineering/README.md) | Repository, testing, quality, releases, and documentation practices |
| [10 Roadmap](10-roadmap/README.md) | Progressive architecture and implementation milestones |
| [Glossary](glossary/README.md) | Terms used consistently throughout this repository |
| [Specifications](../specifications/README.md) | Consolidated component requirements and acceptance criteria |
| [Schemas](../schemas/README.md) and [examples](../examples/README.md) | Illustrative, non-operational artifacts |
| [Templates](../templates/README.md) | ADR and specification authoring templates |

## Architecture diagrams

The diagrams are conceptual and describe intended boundaries, not deployed components:

- [Ecosystem and AETHER–AION relationship](02-architecture/system-architecture.md)
- [Engine family](02-architecture/engine-architecture.md)
- [Execution flow and data flow](02-architecture/execution-architecture.md)
- [Inference lifecycle and external model integration](03-engine-domains/inference/specification.md)
- [Compute allocation and future distributed execution](03-engine-domains/compute/specification.md)
- [Runtime workload lifecycle](03-engine-domains/runtime/specification.md)
- [Security boundaries](07-security/threat-model.md)

## Proposing changes

Record consequential architectural choices as ADRs using the
[ADR process](02-architecture/architectural-decisions/README.md). Do not label a
proposal accepted without maintainer approval. Update links here when adding major
documents, and run `python3 tests/documentation/validate.py` before submitting.
