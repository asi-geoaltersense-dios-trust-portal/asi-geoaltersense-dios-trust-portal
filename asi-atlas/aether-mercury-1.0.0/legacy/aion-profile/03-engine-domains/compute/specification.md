# AION Compute Specification

**Status: Proposed; no hardware inventory, scheduler, or accelerator integration is established.**

## Purpose and ownership

AION Compute describes resources visible to an engine execution, accepts scoped
resource requests, and returns a bounded allocation result or typed failure. It does
not provision cloud infrastructure, own host fleet management, or replace AETHER's
infrastructure orchestration. Whether allocation is local, delegated, or external is
deployment-specific and undecided.

## Resource abstraction

A resource descriptor may include opaque resource ID, resource class, capacity units,
available capacity, memory class/amount, accelerator family, supported runtimes,
locality, health, and observation timestamp. Do not expose hostnames, topology, or
tenant data unless authorized. Stale discovery information must be marked with age.

| Class | Candidate attributes |
| --- | --- |
| CPU | logical/physical capacity where permitted, memory limit, architecture, NUMA/locality hints |
| GPU | vendor/family, memory capacity, compute capability, partition profile, driver/runtime compatibility |
| Other accelerator | family, supported operations, memory model, runtime interface, firmware/driver constraints |
| Distributed resource | node/partition reference, network and locality costs, failure domain |

These are descriptive candidates. NVIDIA GPUs are an integration possibility, not an
assumption about deployed hardware.

## Discovery and allocation

```mermaid
flowchart TD
    REQUEST["Workload resource requirements"]
    POLICY["Validate authorization, quota, and limits"]
    DISCOVER["Discover eligible resources"]
    PLAN["Select feasible allocation"]
    RESERVE["Reserve or request resources"]
    BIND["Bind allocation to workload context"]
    RELEASE["Release on terminal state"]
    FAIL["Typed rejection or unavailable result"]

    REQUEST --> POLICY
    POLICY --> DISCOVER
    POLICY --> FAIL
    DISCOVER --> PLAN
    PLAN --> RESERVE
    PLAN --> FAIL
    RESERVE --> BIND
    RESERVE --> FAIL
    BIND --> RELEASE
```

Resource discovery must distinguish observed capacity from reserved capacity and
provide an observation time. Allocation requests specify required and preferred
resources separately, limits, duration/deadline, workload identity, and release behavior.
No request may exceed authorized tenant or deployment quotas. Reservations need a
lease/expiry or explicit release contract to avoid orphaning capacity.

## Scheduling boundary

AION may express engine workload needs and coordinate local execution. Global placement,
cluster provisioning, policy governance, and infrastructure desired state belong to
AETHER or a deployment's chosen platform scheduler. The engine contract must support
a provider-neutral allocation response and report when placement is delegated.

## Memory and performance

Resource estimates should account for model weights, intermediate activations,
context/window size, batch size, caches, framework overhead, and concurrency. Estimates
are hints until measured. Enforce process/container limits where available and fail
closed if an isolation boundary cannot be established for untrusted workloads.

## Telemetry and failure

Expose minimal resource utilization, allocation duration, failure category, and
timestamp. Avoid telemetry that reveals another tenant's workload. Handle device loss,
out-of-memory, driver incompatibility, stale inventory, reservation expiry, and partial
distributed failure as explicit states. Do not automatically replay stateful/non-idempotent
work on a different resource.

## Distributed execution

Future distribution requires explicit task partitioning, placement, data movement,
consistency, result aggregation, retry/duplicate semantics, network security, cost,
and partial failure handling. The following target is conceptual and does not imply
that a distributed executor exists:

```mermaid
flowchart LR
    REQUEST["Authorized workload"]
    COORD["Future execution coordinator"]
    P1["Worker partition A"]
    P2["Worker partition B"]
    AGG["Validated result aggregation"]
    REQUEST --> COORD
    COORD -->|"Bounded partition and policy"| P1
    COORD -->|"Bounded partition and policy"| P2
    P1 --> AGG
    P2 --> AGG
```

Before implementation, define partition authorization, worker identity, duplicate
execution handling, result provenance, data locality, cancellation, and partial results.

## Future heterogeneous extensibility

Keep resource capability descriptions independent of vendor APIs. Add an adapter for
NVIDIA or any other accelerator only after driver/runtime compatibility, security,
telemetry, fallback, and conformance tests are defined.

## Security and acceptance criteria

Authenticate resource requests; authorize tenant/workload scope; prevent resource
enumeration across boundaries; validate limits; isolate execution; and redact host
details. Future implementation must test quota exhaustion, device unavailable, stale
discovery, cancellation/release, and duplicate allocation requests.

Related: [compute API](../../05-interfaces/compute-api.md),
[runtime specification](../runtime/specification.md), and [threat model](../../07-security/threat-model.md).

