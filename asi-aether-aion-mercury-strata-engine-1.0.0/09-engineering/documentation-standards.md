# Documentation Standards

**Status: Specified for documentation contributions.**

## Required sections

Significant technical documents should state purpose, scope, status, definitions where
needed, responsibilities, architecture or contract, dependencies, security considerations,
acceptance/evidence, open questions, and related links.

## Writing rules

- Separate requirements from recommendations and examples.
- Label all examples and diagrams as illustrative until validated.
- Use consistent domain names and state who owns each action.
- Describe failure, timeout, cancellation, authorization, and data handling.
- Do not claim service readiness, performance, compliance, or integration without evidence.
- Link to canonical specifications rather than copying the same text across documents.

## Validation

Use relative links for repository documents, check asset references, preserve fenced
code boundaries, and run the documentation validator. Mermaid blocks should use
standard documented diagram declarations; the current local validator checks structure,
not full rendering. Update `docs/README.md` when introducing a major topic.

