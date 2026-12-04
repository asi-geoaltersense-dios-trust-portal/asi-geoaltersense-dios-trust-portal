# Memory Integration

**Status: Proposed.**

## Boundary

Memory is persistent information retained across workloads. It is not automatically
part of AION Core. Persistent memory may be owned by AETHER Knowledge Infrastructure
or an application, with AION receiving only explicitly authorized, bounded context.

## Memory classes

- Conversation history retained under product-specific consent and retention rules.
- User or organization preferences requiring access controls and correction/deletion.
- Retrieved knowledge sources with provenance and version information.
- Derived summaries that must be labeled as generated and potentially lossy.

## Contract requirements

Any memory retrieval/write contract must define principal and tenant scope, purpose,
authorization, source provenance, data classification, retention/deletion, versioning,
and audit behavior. Writes must not occur merely because a model suggested them;
application policy or an authorized caller must approve them. AION should not silently
persist prompts or results.

## Isolation and risks

Prevent cross-tenant retrieval, stale or poisoned content, unauthorized sensitive-data
retention, and prompt injection through retrieved documents. Apply least privilege,
validation, provenance, expiry, and deletion semantics. No database or vector store is
selected by this document.

