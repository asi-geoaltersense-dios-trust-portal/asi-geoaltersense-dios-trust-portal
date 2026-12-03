# Terminology

**Status: Specified for documentation consistency.**

| Term | Meaning |
| --- | --- |
| Arybit Super Intelligence | Parent ecosystem identity for AION, AETHER, and specialized systems. |
| AETHER | Unified intelligence infrastructure; platform services, infrastructure orchestration, governance, and platform-wide coordination. |
| AION | Intelligence-engine family; engine capabilities and computational execution of intelligence workloads. |
| AION Core | Proposed foundational engine domain for component composition, capabilities, and coordination. |
| AION Inference | Proposed model execution and inference integration domain. |
| AION Compute | Proposed computational-resource abstraction and coordination domain. |
| AION Runtime | Proposed environment and lifecycle for intelligence workload execution. |
| Application | Product or domain system that consumes engine/platform capabilities and owns its business behavior. |
| Engine component | A replaceable capability participating in AION execution under defined contracts. |
| Model adapter | An implementation-specific connector translating AION inference contracts to a model or serving backend. |
| Workload | A bounded, attributable unit of intelligence execution with an input, requested capability, policy context, and terminal outcome. |
| Execution context | Per-workload metadata and scoped resources required to process a workload; not a shared mutable global. |
| Control plane | Platform-level desired-state, placement, and coordination capabilities; associated with AETHER, not AION Runtime. |
| Data plane | Workload request and execution path. Its exact topology is deployment-specific and Proposed. |
| Capability | A declared and versioned function an engine component can perform; declaration does not prove availability. |
| Illustrative | An example for discussion only; not a production endpoint, accepted contract, or tested implementation. |
| Production validated | A capability supported by documented operational evidence in an explicitly identified environment. |

Use the full component names in normative text. Avoid using "AION" to imply that all
four domains exist as running services.

