# AION Inference Specification

**Status: Proposed; no model registry, adapter, or serving integration is implemented here.**

## Purpose and responsibility

AION Inference translates the stable engine-facing inference contract to an approved
model adapter, normalizes results and failures, and reports model capability metadata.
It does not own application reasoning policy, platform identity, or an assumed native
model registry.

## Model abstraction and metadata

A model reference should be opaque and policy-scoped. Metadata may include stable
identifier/version, provider, task/capability types, accepted input and output media
types, context and token limits where known, supported generation controls, residency
or locality constraints, license/provenance reference, and adapter requirements.
Metadata is descriptive and does not prove that a model is loaded, accessible, licensed,
or safe for a particular request.

Model artifact registry, signing, licensing review, and storage ownership remain open.
They may be provided by AETHER or an external model-management system.

## Inference request and response

Requests include model reference, input parts, bounded options, caller/workload scope,
correlation ID, deadline, and cancellation signal. Validate input and option schema,
media type, payload size, supported capability, and policy before forwarding. Responses
carry output parts, finish reason, usage metadata when available, model/adapter
provenance, and correlation data. Do not claim provider usage values are comparable
across adapters.

## Pipeline and lifecycle

```mermaid
flowchart LR
    REQ["Validated inference request"]
    SELECT["Authorized model selection"]
    ADAPTER["Adapter capability check"]
    LOAD["Ensure model available"]
    EXEC["Execute with deadline"]
    NORMALIZE["Normalize result or typed error"]
    RESP["Bounded response or stream"]

    REQ --> SELECT --> ADAPTER --> LOAD --> EXEC --> NORMALIZE --> RESP
```

Candidate model-adapter lifecycle: `registered`, `loading`, `ready`, `draining`,
`unloaded`, `failed`. Loading/unloading must be observable, bounded, and protected
against concurrent duplicate work. Resource pressure may prevent loading; return an
explicit resource error and never claim readiness.

## Modes

- **Single request:** one bounded request/response.
- **Streaming:** ordered chunks with explicit completion/error and cancellation semantics.
- **Batch:** bounded collection with per-item result/error semantics and a maximum batch size.
- **Asynchronous:** accepted work with an opaque status reference only if durable status,
  authorization, expiry, and retry semantics are separately defined.

These are supported design modes, not present APIs. Streaming should not bypass
authorization, output filtering, or resource controls.

## Adapters and interoperability

Adapters isolate provider-specific request formats, capability differences, auth
mechanisms, streaming protocols, and error codes. Ollama, vLLM, hosted APIs, and
future runtimes are candidate adapters only. None is mandatory. A conformance suite
must test capability negotiation, timeout, cancellation, malformed output, rate limit,
backend unavailable, and safe secret handling.

## Hardware-aware execution and performance

Inference may declare resource hints or locality requirements to AION Compute. It
must not select or claim hardware that the compute boundary has not made available.
Measure cold-start and warm latency, throughput, queueing, memory/VRAM, batch behavior,
and output token rate per model and environment before setting targets. Optimize only
against a representative, privacy-reviewed workload corpus.

## Error, timeout, and retry behavior

Use typed outcomes for unsupported model/capability, invalid request, unauthorized,
resource unavailable, throttled, backend timeout, cancellation, and provider error.
Propagate an absolute deadline and bound retries. Retry only transient, idempotent
requests; account for provider-side completion where timeout leaves execution uncertain.
Do not expose provider credentials or raw sensitive prompts in error logs.

## Security and dependencies

Model inputs and outputs are untrusted. Enforce data handling policy, maximum payloads,
content-type validation, prompt/context isolation, output limits, and adapter egress
allowlists. Secret credentials are externalized. Model download and artifact execution
require provenance, integrity, license, and sandbox decisions.

## Acceptance criteria for future implementation

- An adapter declares capabilities before selection; unsupported behavior fails explicitly.
- Requests enforce caller authorization, size, deadline, and cancellation.
- Streaming and batch semantics are covered by contract tests before being advertised.
- Provider failures map to stable engine error categories.
- No specific serving backend is required by the public contract.

## Related documents

[Model integration](../../04-intelligence/model-integration.md),
[inference API](../../05-interfaces/inference-api.md),
[schemas](../../../schemas/README.md), and [security architecture](../../07-security/README.md).

