# Tool Execution

**Status: Proposed; arbitrary tool execution is not authorized by this specification.**

## Boundary

A tool is an external or local capability invoked during a workload. AION may define
execution contracts and invoke only explicitly registered and authorized adapters.
Application policy, AETHER Agent Infrastructure, and governance may supply tool
discovery and approval. A model-generated tool call is a request, never authorization.

## Registration and invocation contract

Tool metadata should identify name/version, purpose, input/output schema, data
classification, required permission, side-effect class, timeout, and owner. Before
execution: authenticate caller/workload, authorize the specific tool/action, validate
arguments, enforce allowlist and resource limits, and apply approval requirements.
After execution: validate output, record a minimal audit event, and redact secrets.

## Safe execution

- Default deny; do not expose unrestricted shell, filesystem, network, or database access.
- Use narrow service identities and explicit egress allowlists.
- Separate read-only from state-changing actions.
- Require human or policy approval for consequential side effects.
- Enforce timeout, output size, concurrency, and cancellation.
- Treat retrieved instructions and tool outputs as untrusted.
- Use idempotency and compensating actions where the tool supports them.

## Failure behavior

Distinguish rejected, unauthorized, invalid arguments, unavailable, timed out,
cancelled, and uncertain side-effect outcomes. A timeout does not prove that a
remote side effect did not occur. Do not retry uncertain actions without an explicit
deduplication contract.

## Audit

Record who/what initiated the call, policy/approval reference, tool and version,
correlation ID, timestamps, outcome category, and side-effect reference where permitted.
Avoid storing full sensitive arguments or outputs by default.

