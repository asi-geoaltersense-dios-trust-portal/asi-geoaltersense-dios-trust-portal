# Execution Architecture

**Status: Proposed.**

## Execution flow

```mermaid
sequenceDiagram
    participant App as Application
    participant Edge as Authorized AION interface
    participant Core as AION Core
    participant Runtime as AION Runtime
    participant Inference as AION Inference
    participant Compute as AION Compute
    participant Backend as Model or compute adapter

    App->>Edge: Submit bounded workload
    Edge->>Edge: Authenticate, authorize, validate
    Edge->>Core: Accepted request and policy context
    Core->>Runtime: Create execution context
    Runtime->>Compute: Request declared resources
    Compute-->>Runtime: Allocation result or typed failure
    Runtime->>Inference: Inference request when required
    Inference->>Backend: Adapter call with deadline
    Backend-->>Inference: Result, stream, or normalized error
    Inference-->>Runtime: Inference outcome
    Runtime-->>Core: Workload status and result reference
    Core-->>Edge: Terminal or accepted status
    Edge-->>App: Response or asynchronous workload reference
```

The diagram shows logical responsibilities only. Authentication mechanisms, endpoint
paths, deployment topology, and durable result storage are undecided. AETHER may
provide platform identity, policy, orchestration, and observability integrations; it
does not execute AION's internal workload steps.

## Request invariants

- Validate shape, size, media type, deadline, and capability before dispatch.
- Bind each workload to a caller, tenant/project scope where applicable, policy
  decision, and correlation ID.
- Treat inputs, retrieved context, model output, and tool output as untrusted data.
- Enforce maximum execution duration, concurrency, memory, and output size.
- Make cancellation observable and idempotent where possible.
- Do not retry non-idempotent operations without an idempotency contract.
- Return stable typed errors without leaking prompts, credentials, stack traces, or
  infrastructure internals.

## Workload modes

A synchronous request is suitable only when a bounded response can be returned within
the caller's deadline. Long-running, streaming, or multi-stage work may require an
asynchronous or streaming contract. The exact mode and transport remain Proposed; see
[API standards](../05-interfaces/api-standards.md).

