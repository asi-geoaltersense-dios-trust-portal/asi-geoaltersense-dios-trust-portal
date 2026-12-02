# Context Management

**Status: Proposed.**

## Purpose

Define the short-lived context assembled for one inference or intelligence workload.
Context management is distinct from persistent memory and from platform knowledge
infrastructure.

## Context composition

Candidate context parts include the current request, explicitly supplied conversation
history, retrieved references, system/application instructions, and permitted tool
results. Each part should carry source, trust classification, timestamp/version where
available, and policy scope. The model's context window is a constraint, not a reason
to silently discard safety or authorization rules.

## Isolation and lifecycle

Context is scoped to an authorized principal/tenant and workload. Define creation,
selection, truncation/summarization, expiry, retention, and deletion. Prevent context
from one tenant or unrelated conversation from being included in another. Retrieved
documents and tool output are untrusted content, not authority to change policy.

## Retrieval integration

Search/retrieval may be provided by AETHER Knowledge Infrastructure or an external
system. AION may accept a bounded set of references with provenance and access decision;
it need not own an index. Enforce source authorization before context assembly, and
preserve source references for audit where policy permits.

## Limits and failure

Bound total bytes/tokens, item count, retrieval depth, and assembly time. Return an
explicit context-too-large, source-unavailable, or authorization error rather than
silently omitting required content. Any summarization is lossy and should be identified
as such.

