# Compute API

**Status: Proposed; no scheduling endpoint is established.**

## Resource request

A conceptual request contains workload reference, required and preferred resource
capabilities, bounded capacity/memory, maximum duration, caller scope, deadline, and
correlation ID. Do not accept arbitrary host/device identifiers from an untrusted
caller. Authorization and quota apply before discovery or reservation.

## Allocation result

Return an opaque allocation reference, declared resource class/capacity, expiry or
release semantics, health/observation age, and typed status. Avoid leaking infrastructure
inventory. Clearly distinguish reserved, available, and merely observed capacity.

## Release and failure

Release is idempotent where possible. Report reservation expiry, resource unavailable,
quota exceeded, device lost, or uncertain release explicitly. A retry must not create
duplicate reservations.

This is an engine-facing resource abstraction. Global infrastructure provisioning
remains with AETHER or the chosen deployment platform. See [compute specification](../03-engine-domains/compute/specification.md).

