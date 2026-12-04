# AION Engine Domains

**Status: All domains Proposed; logical architecture only.**

AION is organized into four intended domains. The boundaries below do not require
four microservices or imply existing implementations.

| Domain | Intended responsibility | Detailed specification |
| --- | --- | --- |
| AION Core | Engine composition, capability contracts, and request coordination | [Core specification](core/specification.md) |
| AION Inference | Model metadata, adapters, and inference execution contracts | [Inference specification](inference/specification.md) |
| AION Compute | Resource descriptions, allocation requests, and compute adapters | [Compute specification](compute/specification.md) |
| AION Runtime | Bounded workload context and execution lifecycle | [Runtime specification](runtime/specification.md) |

Core should coordinate engine capabilities without becoming a platform control plane.
Inference and compute expose engine-level contracts; runtime manages workload
execution; AETHER retains platform infrastructure and orchestration responsibilities.

## Reading the specifications

Every specification is a proposed design. Interface examples are illustrative, and
technology choices such as Ollama, vLLM, NVIDIA GPUs, containers, and databases are
optional integration candidates, not current requirements. Review [interfaces](../05-interfaces/README.md),
[integration](../06-integration/README.md), and [security](../07-security/README.md)
before implementing a domain.

