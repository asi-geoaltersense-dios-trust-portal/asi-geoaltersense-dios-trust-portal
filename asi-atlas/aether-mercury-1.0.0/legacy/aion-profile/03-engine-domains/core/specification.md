# AION Core Specification

**Status: Proposed; no implementation or API is established.**

## Purpose and scope

Define the foundational engine responsibilities and contracts that connect AION
capabilities. Core owns engine-level composition and coordination. It does not own
AETHER's platform control plane, identity provider, infrastructure scheduler, or
application business logic.

## Responsibilities

- Accept a validated engine workload from an authorized boundary.
- Resolve an explicitly permitted capability from registered component descriptors.
- Create and propagate a scoped execution context, correlation ID, and absolute deadline.
- Coordinate calls to runtime, inference, and compute contracts as required by a workload.
- Normalize typed failures and return a terminal outcome or asynchronous reference.
- Publish declared engine capabilities and readiness without exposing secrets.

Core does not invent policy, grant permissions based on capability discovery, or
silently execute arbitrary tools.

## Execution abstractions

The proposed abstractions are `Engine`, `Capability`, `ComponentDescriptor`,
`WorkloadRequest`, `ExecutionContext`, `WorkloadOutcome`, and `EngineError`. Their
language-specific types are intentionally undecided. An execution context should carry
request identity, caller/tenant scope where defined, policy decision reference,
correlation ID, deadline, cancellation signal, and allowed capability set. It must not
be a process-global mutable object.

## Component registration and lifecycle

A descriptor identifies component name and version, contract version, capabilities,
input/output media types, declared resource hints, configuration schema version, and
health hooks. Registration validates shape, supported contract, dependency availability,
and configuration before readiness. Registration does not mean authorization to invoke.

The candidate lifecycle is `discovered → validating → ready → draining → stopped`,
with `failed` reachable from validation or execution. Initialization and cleanup are
bounded. Optional adapter failure may leave unrelated capability sets ready only if
the readiness response reports the degradation accurately.

## Configuration and capability discovery

Configuration is typed, validated at startup or reload, and divided into non-secret
settings and secret references. Secret material is injected by an approved secret
provider at runtime; it is not stored in component descriptors or logs. Capability
discovery returns only metadata required for selection. It is not a permission check.

## Coordination and failure semantics

Core propagates the caller's deadline rather than resetting it at each hop. Errors
should identify stable category, retryability, and correlation ID. Candidate categories
include invalid request, unauthenticated, forbidden, unavailable capability, resource
exhaustion, timeout, cancellation, backend failure, and internal fault. Do not expose
prompts, credentials, stack traces, or private infrastructure identifiers in client
errors.

Retries are permitted only when the operation is safe or protected by an idempotency
contract. Partial completion must be reported explicitly; do not convert failure into
a success-shaped empty result.

## Internal interfaces

Core calls domain contracts through typed request/result boundaries. It should not
depend on vendor-specific model or hardware APIs. See [engine API conventions](../../05-interfaces/engine-api.md)
and [service contracts](../../05-interfaces/service-contracts.md).

## Extension model

Add a new capability through a reviewed descriptor and contract, a conformance test,
security and resource requirements, and a documented failure model. Dynamic plugin
loading or execution of third-party component code is out of scope until isolation,
signature verification, and lifecycle behavior are designed.

## Security considerations

Validate all caller-provided fields; bind capability invocation to authorization;
limit concurrency and request size; isolate per-workload state; redact sensitive
telemetry; and treat all external/model/tool data as untrusted. See
[threat model](../../07-security/threat-model.md).

## Acceptance criteria for a future implementation

- Component registration rejects invalid or unsupported descriptors.
- Capability discovery never grants execution permission.
- Requests propagate deadline, correlation, cancellation, and caller scope.
- Errors use a stable schema and do not expose sensitive internals.
- Extension conformance tests exercise timeout, cancellation, and dependency failure.
- No AETHER or model-vendor dependency is hard-coded into the Core contract.

## Dependencies and related documents

Depends conceptually on reviewed [interface](../../05-interfaces/README.md),
[runtime](../runtime/specification.md), [security](../../07-security/README.md), and
[AETHER integration](../../06-integration/aether-integration.md) contracts.

