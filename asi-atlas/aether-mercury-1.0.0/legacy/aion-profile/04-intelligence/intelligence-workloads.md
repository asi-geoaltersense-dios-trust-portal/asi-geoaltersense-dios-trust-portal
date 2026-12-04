# Intelligence Workloads

**Status: Proposed.**

## Workload envelope

A workload is a bounded request to an authorized capability. A future contract should
include workload type, payload reference or bounded inline input, caller and tenant
scope, capability/model requirements, deadline, resource limits, idempotency reference
where applicable, policy context, and correlation ID. Client-provided identity or
policy claims require verification at a trusted boundary.

## Workload classes

| Class | Key contract concerns |
| --- | --- |
| Interactive inference | Short deadline, bounded input/output, explicit streaming behavior |
| Batch processing | Maximum item count, per-item outcomes, partial completion, backpressure |
| Asynchronous analysis | Durable status, authorization on polling, expiry, cancellation and retry |
| Tool-assisted task | Capability allowlist, approvals, side-effect and audit policy |
| Multimodal processing | Media limits, decoding isolation, privacy and residency |

Classes are conceptual and not implemented API modes.

## Status and outcomes

Admission and execution are distinct. A workload can be accepted and later fail.
Terminal outcomes should identify success, failure, cancellation, timeout, or partial
completion and provide a stable error category. Avoid returning an empty success for
work not performed.

## Policy and responsibility

Applications define business meaning and user-facing behavior. AION enforces the
engine-level contract and passed execution restrictions. AETHER supplies platform
identity/governance and orchestration integrations where connected. None of these
layers should treat model output alone as authorization.

