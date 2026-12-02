# ADR-0006: Support Independent and Integrated Deployment Models

- **Status:** Proposed
- **Date:** 2026-11-30

## Context

AION is intended to integrate with AETHER but should not be conceptually defined as a
replacement for or inseparable component of the infrastructure platform.

## Problem

An AETHER-only deployment assumption may prevent suitable standalone use; unrestricted
standalone operation may omit essential identity and governance controls.

## Decision

Propose that AION contracts permit integrated operation with AETHER and independent
operation in a suitably controlled environment. A standalone deployment must still
provide or integrate authentication, authorization, secrets handling, isolation,
resource limits, and audit requirements.

## Alternatives considered

- Require AETHER: consistent platform controls, tight coupling.
- Fully independent engine with no shared platform contracts: maximum autonomy,
  duplicated controls and integration.
- Support explicit modes with a common engine contract: flexibility with mode-specific
  security and operations requirements.

## Consequences

Document minimum local controls and avoid implying identical behavior across modes.
Deployment topologies and support commitments remain open.

## Approval

Requires security and platform review before implementation.

