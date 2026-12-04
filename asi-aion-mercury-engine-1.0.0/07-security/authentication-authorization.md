# Authentication and Authorization

**Status: Proposed; no identity protocol or provider is selected.**

## Authentication

Authentication establishes the caller or service principal; it does not grant access.
For service-to-service integration, choose a verifiable mechanism with audience,
expiry, issuer, key rotation, replay resistance, and failure behavior. AETHER may supply
platform identity in integrated deployments. Standalone AION requires an approved local
or external identity provider. Do not trust unsigned identity headers or opaque
caller-supplied tenant strings.

## Authorization

Apply deny-by-default authorization for capability invocation, model selection,
resource allocation, workload status/result access, tool calls, and administrative
actions. The decision should consider principal, action, resource, tenant/project
scope, data classification, policy version, and expiry.

RBAC can express coarse roles; it does not replace per-resource checks or least
privilege. High-impact actions may require additional policy or human approval.
Capability discovery is not authorization.

## Delegated AETHER context

An integration must define issuer/audience, signature verification, expiry, allowed
scopes, tenant mapping, revocation behavior, and error semantics. AION validates the
context at its boundary and independently enforces engine resource/action constraints.
Exact token formats and endpoints remain open.

## Authorization failures

Reject invalid/missing identity and policy context without falling back to anonymous
access. Return a safe error while recording a minimal audit event. Avoid revealing
whether a protected resource exists to unauthorized callers.

