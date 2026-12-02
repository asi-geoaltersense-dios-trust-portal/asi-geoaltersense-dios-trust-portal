# ADR-0002: Separate AION Engine and AETHER Infrastructure Responsibilities

- **Status:** Proposed
- **Date:** 2026-11-30

## Context

AETHER is the unified intelligence infrastructure; AION is the intelligence engine.
Both need platform integration without merging ownership.

## Problem

An unclear boundary could place workload execution in the platform control plane or
make AION dependent on one deployment of AETHER.

## Decision

Propose that AETHER owns platform services, governance, infrastructure orchestration,
and platform-wide coordination. AION owns its engine capabilities, model inference
contracts, computational execution, runtime, and engine-level telemetry. AETHER
integrates and orchestrates platform concerns; it does not own AION's internal execution.

## Alternatives considered

- AETHER owns all execution: simple centralized platform model, but couples engine
  lifecycle to platform control.
- AION owns infrastructure and governance: independent engine, but duplicates
  cross-platform responsibilities.
- Explicit complementary boundaries: independent evolution with contract overhead.

## Consequences

Authentication, authorization, discovery, workload, telemetry, and error contracts
must be specified jointly. Standalone AION requires a local deployment policy.

## Approval

Requires joint review by authorized AION and AETHER maintainers.

