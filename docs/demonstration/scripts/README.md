# Demonstration Scripts

## Purpose

This directory is intended to contain scripts for running or inspecting demonstration mission paths and evidence-review workflows.

## Archive contents and status

The supplied archive contains this README but no executable demonstration scripts under `demonstration/scripts/`. The repository therefore does not provide reproducible script-based demonstration execution in this snapshot.

## Required before claiming a runnable demo

- Add versioned scripts with explicit prerequisites and safe local configuration.
- Use labelled synthetic inputs only.
- Never target production databases or live infrastructure by default.
- Make commands fail non-zero on errors and report actual outcomes.
- Include expected outputs and verification steps.
- Ensure scripts do not fabricate laboratory measurements, validation decisions or independent approvals.

See `../../docs/audit/gateway-production-readiness-report.md`.

## Related documentation

- [Demonstration scenarios](../scenarios/README.md) and [synthetic data guidance](../synthetic-data/README.md)
- [Submission demonstration script](../../submission/demonstration-script.md)
- [Testing and validation](../../docs/testing/README.md)
