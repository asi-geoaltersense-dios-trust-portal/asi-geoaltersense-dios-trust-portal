# Scalability and Resilience

**Status: Proposed; no capacity targets or deployment topology are established.**

## Scaling dimensions

Measure inference concurrency, model memory/VRAM, CPU utilization, accelerator
occupancy, queue depth, tail latency, network throughput, and per-tenant limits before
selecting scaling behavior. Scaling may be vertical, replicated, model-specific, or
distributed; each has different consistency and placement costs.

## Resilience principles

- Apply backpressure instead of accepting unbounded work.
- Use deadlines, bounded retries with jitter, and circuit-breaking only where semantics
  and recovery behavior are defined.
- Isolate optional backend failure from unrelated capabilities.
- Make duplicate submission and retry safety explicit.
- Preserve a degraded mode only when its reduced behavior is safe and visible.
- Avoid claiming high availability without deployment and recovery evidence.

## Distributed execution

Distributed work adds coordination, network trust, partial failure, data movement,
and duplicate execution concerns. Initially keep distributed placement outside the
engine contract unless a workload requires it. A future design must define partitioning,
ownership, consistency, data locality, failure recovery, and cost controls.

## Capacity and SLOs

No throughput, latency, availability, or recovery objective is set here. Establish
workload classes and a benchmark corpus before setting service objectives. See
[future research](../10-roadmap/future-research.md).

