# Service Contracts

**Status: Proposed.**

## Common request envelope

An internal request may carry `request_id`, `correlation_id`, `deadline`,
`principal_ref`, `tenant_ref` where applicable, `policy_ref`, `contract_version`,
and a typed payload. These references are opaque identifiers; their trust depends on
the authenticated channel and issuing authority. Never accept caller-supplied policy
as trusted solely because it is syntactically valid.

## Common error envelope

Illustrative shape:

```json
{
  "error": {
    "code": "RESOURCE_UNAVAILABLE",
    "message": "The requested capability is temporarily unavailable.",
    "retryable": true,
    "correlation_id": "opaque-correlation-reference",
    "details": []
  }
}
```

This example is not an endpoint response guarantee. `code` is stable and documented;
`message` is safe for its audience; `details` must not leak secrets or sensitive state.
Omit `retryable` where semantics are unknown rather than guessing.

## Contract requirements

Document caller, owner, transport, schema/version, authN/authZ requirements, limits,
deadline behavior, idempotency, retries, error mapping, observability, data
classification, and compatibility. Each cross-domain contract must have a conformance
test before it is treated as stable.

## Correlation and identity

Correlation identifiers support tracing but do not grant access. Principal and tenant
references must be bound to authenticated credentials or a trusted signed assertion.
Do not reuse identifiers across security boundaries without defined mapping and audit.

