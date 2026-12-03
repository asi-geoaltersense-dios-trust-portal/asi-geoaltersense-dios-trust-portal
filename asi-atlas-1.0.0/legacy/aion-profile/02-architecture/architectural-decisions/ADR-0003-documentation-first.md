# ADR-0003: Adopt Specification-Before-Implementation Development

- **Status:** Proposed
- **Date:** 2026-11-30

## Context

AION is at an early architecture stage and could otherwise acquire speculative
services, dependencies, and incompatible contracts before responsibilities are clear.

## Problem

How should early engineering establish clarity without generating implementation
that implies unverified capabilities?

## Decision

Propose a documentation-first sequence: identity, architecture, specifications,
interfaces, engineering standards, implementation, testing, integration, and release.
Implementation may proceed earlier only when a narrowly scoped experiment is labeled
as such and does not become an implicit production contract.

## Alternatives considered

- Implement a broad platform immediately: faster visible output but higher rework risk.
- Document everything before any experiment: can defer useful validation too long.
- Specify foundations and permit bounded prototypes: balances clarity with evidence.

## Consequences

Specifications need owners, status labels, review, and validation criteria. Prototypes
must be isolated and clearly marked.

## Approval

Requires maintainer approval.

