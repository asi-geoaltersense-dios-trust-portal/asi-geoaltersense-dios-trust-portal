# Repository Conventions

**Status: Specified for this documentation repository; code conventions require later language decisions.**

## Current repository

Organize public architecture and specifications under `docs/`, concise canonical
component contracts under `specifications/`, illustrative machine-readable artifacts
under `schemas/`, and runnable examples under `examples/`. Keep diagrams source-controlled
as Mermaid where appropriate. Preserve brand assets and link them instead of generating
duplicates.

## Changes

Use focused changes, review ownership and status labels, update indexes and links, and
include validation evidence. Avoid committing generated binaries, credentials, local
configuration, and unrelated formatting churn. Do not create empty directories or
placeholder documents solely to imitate a target tree.

## Future source code

No source language, package manager, service layout, or build system is selected.
Choose these through a reviewed ADR once implementation needs and operational constraints
are known.

