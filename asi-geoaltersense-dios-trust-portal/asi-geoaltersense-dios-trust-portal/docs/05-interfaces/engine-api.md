# Engine API

**Status: Proposed; this describes a conceptual contract, not an HTTP API.**

## Operations at the contract level

The engine boundary needs conceptual operations to discover authorized capabilities,
submit a bounded workload, request cancellation, and inspect workload state where
asynchronous execution is approved. No endpoint names or URLs are set here.

## Workload request

A request identifies the capability and version, typed input, caller/tenant scope,
deadline, resource bounds, correlation ID, and optional idempotency reference. The
engine validates and authorizes before dispatch. Model choice may be supplied by an
authorized application policy or selected through an approved capability; it must not
be inferred from untrusted payload alone.

## Result

A result includes workload reference, terminal state or accepted state, typed output
or protected output reference, safe error if failed, timing/status metadata, and
correlation reference. Partial completion is explicit. Access to later status/results
is reauthorized.

## Discovery

Capability descriptors show declared types, versions, limits, and current availability
at an appropriate disclosure level. Discovery does not imply authorization, readiness,
or successful execution.

## Related schemas

See the [illustrative workload schema](../../schemas/workloads/workload-request.schema.json)
and [example request](../../examples/configurations/workload-request.json).

