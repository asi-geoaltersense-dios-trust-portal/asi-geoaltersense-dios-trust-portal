# Runtime API

**Status: Proposed; no workload service endpoint is established.**

## Submission

Runtime submission accepts a validated workload envelope, permitted capability set,
execution limits, deadline, cancellation context, and correlation/idempotency
references. Admission result distinguishes rejected from accepted; accepted does not
mean completed.

## Status and cancellation

Status returns the caller-authorized workload state, timestamps, safe failure category,
and output reference if available. Cancellation is a request; report confirmed terminal
cancellation separately from pending/uncertain termination.

## State contract

Use the candidate states in the [runtime specification](../03-engine-domains/runtime/specification.md).
Terminal state is immutable for one attempt. Re-execution uses a documented attempt
or idempotency model. AETHER may coordinate deployment and platform observability but
does not own internal runtime execution.

