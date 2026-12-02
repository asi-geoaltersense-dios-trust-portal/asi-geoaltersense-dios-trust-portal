# Isolation, Secrets, and Secure Execution

**Status: Proposed.**

## Workload isolation

Separate workload context, filesystem, process, memory, network egress, and credentials
to the level required by the threat model. Tenant boundaries must not rely on prompt
instructions or application convention. If required isolation is unavailable, reject
execution rather than falling back to unrestricted in-process behavior.

Containers or sandbox runtimes may be considered, but are not selected here. Evaluate
kernel sharing, privilege, syscall/device access, escape risk, lifecycle, patching, and
resource enforcement before relying on them.

## Secrets management

Store secret material in an approved secret manager or protected runtime injection
mechanism; never in source, descriptors, schemas, examples, prompts, telemetry, or
logs. Use least-privilege scoped credentials, rotation, revocation, and access audit.
Adapters receive only the credential they require and only for the required duration.

## Tool and network safety

Use explicit tool allowlists, typed arguments, egress restrictions, DNS/IP validation,
and safeguards against SSRF, redirects to private networks, and credential forwarding.
No arbitrary shell or filesystem access is authorized by this architecture. Require
approval for consequential side effects.

## Model and dependency supply chain

Record source, version, license/provenance, integrity, and approval for model artifacts
and executable dependencies. Pin versions and verify integrity where supported. Scan
and patch dependencies through a future release process. Do not execute untrusted model
artifacts or plugins without isolation and review.

## Encryption and data handling

Use authenticated transport encryption across trust boundaries. Define encryption at
rest, key ownership, retention, deletion, residency, and backup controls for each
deployment before storing sensitive workload data. Minimize data movement to external
providers.

