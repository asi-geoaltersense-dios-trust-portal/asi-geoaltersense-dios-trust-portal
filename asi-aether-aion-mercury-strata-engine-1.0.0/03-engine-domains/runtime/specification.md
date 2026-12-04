# AION Runtime Specification

**Status: Proposed; no runtime service, container platform, or workload executor is implemented here.**

## Purpose and boundary

AION Runtime creates and manages a scoped execution context for an authorized
intelligence workload. It coordinates engine-level inference and compute contracts,
applies execution limits, emits lifecycle state, and returns an outcome. It does not
own platform provisioning or AETHER's control plane, deployment coordination, or
platform-wide governance.

## Workload lifecycle

```mermaid
stateDiagram-v2
    [*] --> Accepted
    Accepted --> Rejected: validation or policy failure
    Accepted --> Queued: bounded asynchronous mode
    Accepted --> Running: resources available
    Queued --> Running: admitted
    Queued --> TimedOut: deadline elapsed
    Running --> Succeeded: result committed
    Running --> Failed: execution error
    Running --> Cancelling: cancellation requested
    Running --> TimedOut: deadline elapsed
    Cancelling --> Cancelled: termination confirmed
    Cancelling --> Failed: termination uncertain or cleanup error
    Succeeded --> [*]
    Failed --> [*]
    Cancelled --> [*]
    TimedOut --> [*]
    Rejected --> [*]
```

These state names are a candidate contract. Terminal outcomes must be distinguishable;
particularly, a requested cancellation is not a confirmed cancellation.

## Execution context and environments

The context is workload-scoped and includes caller/tenant identity, authorized
capabilities, correlation and idempotency references, deadline, cancellation state,
resource limits, data classification, and required policy references. Avoid inheriting
ambient credentials or shared mutable state.

Execution environments may range from an in-process trusted component to an isolated
worker. The choice depends on threat model and workload trust. Containers, virtual
machines, and sandbox runtimes are candidates, not selected dependencies. Untrusted
third-party code must not execute in-process without an approved isolation design.

## Domain integration

Runtime requests resources through AION Compute and inference through AION Inference,
using narrow typed contracts. It does not directly bind model-vendor or hardware APIs.
Each downstream call inherits deadline, correlation ID, authorization context, and
cancellation. Runtime reports partial failures and does not silently convert them to
success.

## Limits, timeout, cancellation

Define maximum wall time, concurrency, memory, CPU/GPU usage, input/output bytes, and
tool calls per workload. Values are deployment policy, not hard-coded here. Enforce
limits at the strongest available boundary. Cancellation must propagate; adapters that
cannot stop work report this uncertainty and resource cleanup status.

## Configuration and lifecycle events

Runtime configuration is typed, validated, scoped, and versioned. Secret values are
external references. Events include event ID/type/version, workload ID, attempt,
timestamp, correlation ID, and minimal state/error details. Define delivery ordering
and durability before consumers rely on events for truth.

## Observability

Record workload start/end, queue duration, execution duration, resource allocation
outcome, cancellation/timeout, and normalized error category. Avoid raw prompts, model
responses, secrets, and sensitive retrieved data by default. Metrics and traces require
tenant-aware access and bounded cardinality.

## Error handling and security

Use typed errors for rejected, unauthorized, unavailable resource, inference failure,
timeout, cancellation, isolation failure, and internal error. If isolation is required
but unavailable, fail closed. Cleanup must be idempotent and bounded.

## Acceptance criteria for future implementation

- State transitions are explicit, with exactly one terminal outcome.
- Deadline, cancellation, limits, and policy context propagate to adapters.
- Resource acquisition and release are observable and bounded.
- Workload state and results are authorized by caller/tenant.
- An isolation failure cannot fall through to unrestricted execution.

Related: [runtime API](../../05-interfaces/runtime-api.md),
[execution lifecycle](../../02-architecture/lifecycle-management.md), and
[secure execution](../../07-security/secure-execution.md).

