# ADR-0004: Establish Four Modular Engine Domains

- **Status:** Proposed
- **Date:** 2026-11-30

## Context

AION's intended scope spans foundational coordination, model execution, compute, and
workload runtime.

## Problem

A monolithic undifferentiated engine obscures responsibility; premature microservices
add operational cost without evidence.

## Decision

Propose four logical domains: AION Core, AION Inference, AION Compute, and AION Runtime.
The boundaries are contracts, not a requirement for four independently deployed
services. Choose process boundaries only when operational or security evidence justifies
them.

## Alternatives considered

- One undifferentiated engine: initially simple, but weak ownership boundaries.
- One service per domain: clear process isolation, but premature deployment complexity.
- Logical modules with explicit contracts: modularity without requiring microservices.

## Consequences

Each domain needs responsibilities, interfaces, failure modes, and acceptance criteria.
The composition model remains open until implementation constraints are known.

## Approval

Requires architecture review.

