# Testing Strategy

**Status: Proposed; this repository currently validates documentation only.**

## Layers

- **Unit:** component logic, validation, lifecycle, error mapping, and redaction.
- **Integration:** actual adapter interactions against controlled dependencies.
- **Contract:** request/response, events, compatibility, and cross-domain behavior.
- **Architecture:** enforce allowed dependencies and AION/AETHER boundaries.
- **Performance:** representative latency, throughput, memory/VRAM, batch, and concurrency.
- **Security:** authentication/authorization, isolation, input abuse, SSRF, secrets, and
  dependency/artifact integrity.
- **Documentation:** relative links, JSON parsing, fenced blocks, and diagram checks.

## Evidence

Tests state version, environment, fixtures, and known limitations. Never use real
credentials or sensitive production data in routine CI. Model outputs are
non-deterministic; use controlled fakes or explicit evaluation methods where appropriate.
Passing tests do not imply production validation.

## Current check

Run `python3 tests/documentation/validate.py` from repository root. It uses only Python
standard library and does not execute examples or contact services.

