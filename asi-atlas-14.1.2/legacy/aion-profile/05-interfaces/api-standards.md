# API Standards

**Status: Proposed. No transport or endpoint namespace is selected.**

## Resource and representation conventions

Where REST is appropriate, use resource-oriented nouns, consistent pluralization,
JSON representations, explicit media types, and documented HTTP semantics. Use an
API version only when a public compatibility boundary is needed; do not add version
segments or endpoints before ownership and consumers are known.

## Requests and responses

Validate content type, size, required fields, encoding, and enum values. Use stable
opaque identifiers; do not expose internal database keys. Include a correlation ID
and explicit status. Return no secrets or unfiltered internal exception text.

## Errors

Use the common error structure in [service contracts](service-contracts.md): stable
machine-readable code, safe message, retryability where meaningful, correlation ID,
and optional field-level validation details. Map domain errors consistently to transport
status; do not treat authorization failure as an application success.

## Auth, authorization, idempotency

Authentication establishes a principal; authorization checks that principal against a
specific action, resource, and scope. Every endpoint is deny-by-default. For
state-changing or retryable operations, define an idempotency key scope and retention
period before clients retry. A correlation ID is not an idempotency key.

## Pagination and streaming

Pagination must have a maximum page size, stable continuation semantics, and
authorization on every page. Streaming must define framing, ordering, terminal event,
heartbeat behavior, cancellation, backpressure, and partial error semantics.

## Timeouts and retries

Propagate an absolute deadline or remaining budget. Retry only transient failures
within that budget and only when operation semantics permit. Use bounded attempts and
backoff with jitter; respect explicit throttling guidance. Do not retry an uncertain
side effect without deduplication.

