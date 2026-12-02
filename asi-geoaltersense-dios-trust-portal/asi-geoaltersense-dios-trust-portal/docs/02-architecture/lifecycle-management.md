# Lifecycle Management

**Status: Proposed.**

## Engine lifecycle

A deployment-level engine may move through `initializing`, `ready`, `degraded`,
`draining`, and `stopped`. A workload independently moves through
`accepted`, `queued` (if asynchronous), `running`, and exactly one terminal state:
`succeeded`, `failed`, `cancelled`, or `timed_out`. These names are candidate
vocabulary, not implemented states.

## Lifecycle rules

- Admission performs authentication, authorization, schema validation, and quota checks.
- Queueing, if introduced, must have bounded capacity, visible backpressure, and a
  defined expiry/dead-letter policy.
- Execution uses a deadline propagated to adapters; each adapter cannot silently reset it.
- Cancellation is best-effort across external systems; report when cancellation cannot
  be confirmed rather than claiming success.
- Terminal results are immutable for a workload ID; retries create a new attempt or
  follow an explicit idempotency key policy.
- Shutdown first stops admission, then drains or cancels active work within a bounded
  period, and finally releases resources.

## Model lifecycle boundary

AION Inference may describe load, ready, draining, unload, and failed states for a
model adapter. Artifact acquisition, signing, licensing, and durable registry remain
separate concerns until assigned to an approved component.

## Events

Lifecycle events should include event ID, event type/version, workload or component
reference, timestamp, correlation ID, and a minimal status payload. Events are
notifications, not the sole source of truth unless ordering, durability, and replay
semantics are specified.

