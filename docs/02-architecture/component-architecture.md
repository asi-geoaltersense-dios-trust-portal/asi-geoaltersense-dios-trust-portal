# Component Architecture

**Status: Proposed.**

## Component model

An engine component is a replaceable implementation behind a versioned capability
contract. It has an identity, declared capabilities, configuration schema, lifecycle,
dependency list, health semantics, and failure policy. Registration is not equivalent
to authorization or availability.

## Proposed component lifecycle

```mermaid
stateDiagram-v2
    [*] --> Discovered
    Discovered --> Validating
    Validating --> Ready: contract and configuration accepted
    Validating --> Failed: validation error
    Ready --> Draining: shutdown or replacement requested
    Ready --> Failed: unrecoverable fault
    Draining --> Stopped: active work completed or cancelled
    Failed --> Draining: cleanup
    Stopped --> [*]
```

This lifecycle is a candidate contract. Recovery, readiness thresholds, and
re-registration behavior need validation against an implementation.

## Registration and discovery

A component descriptor should identify a stable component name, contract version,
capability identifiers, supported input/output media types, resource requirements,
configuration schema reference, and health/lifecycle hooks. Do not place credentials
or tenant data in discoverable metadata. Runtime selection must enforce caller policy;
capability discovery alone must never grant permission.

## Dependencies and failure handling

Dependencies must be explicit, bounded, and acyclic at composition time unless a
reviewed design supports a cycle. Initialization failure should identify the component
and dependency without logging secret values. A non-critical optional adapter may be
unavailable while other capabilities remain ready; the engine must not report it as
ready. Cleanup should be idempotent and use bounded timeouts.

## Extension points

Prefer adapters for model servers, databases, accelerators, and external APIs. Plugins
that execute third-party code require an isolation and supply-chain design before
implementation; dynamic code loading is not implied by this proposal.

