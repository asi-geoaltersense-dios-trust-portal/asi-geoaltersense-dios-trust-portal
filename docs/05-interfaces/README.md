# Interfaces and Contracts

**Status: Proposed. All payloads and APIs are illustrative, not deployed contracts.**

This directory defines conventions before endpoints are selected. Do not publish
production endpoint URLs or client SDKs from these examples.

| Contract area | Document |
| --- | --- |
| Common API practices | [API standards](api-standards.md) |
| Service-to-service boundaries | [Service contracts](service-contracts.md) |
| Core workload contract | [Engine API](engine-api.md) |
| Model execution boundary | [Inference API](inference-api.md) |
| Resource request boundary | [Compute API](compute-api.md) |
| Execution lifecycle boundary | [Runtime API](runtime-api.md) |
| Event envelope | [Event contracts](event-contracts.md) |
| Compatibility | [Versioning](versioning.md) |

Illustrative JSON schemas live in [schemas](../../schemas/README.md). Contracts must
be reviewed with security, operations, and owning domain before implementation.

