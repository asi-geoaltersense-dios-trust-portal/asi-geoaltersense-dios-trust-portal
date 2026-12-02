# Engine Architecture

**Status: Proposed.**

## Purpose

Define the intended four-domain composition of AION and the boundaries that make each
domain independently specified and replaceable. These are architectural domains; they
are not necessarily separate processes, services, or repositories.

## Domain view

```mermaid
flowchart LR
    CLIENT["Application or authorized caller"]
    CORE["AION Core"]
    INF["AION Inference"]
    COMP["AION Compute"]
    RUN["AION Runtime"]
    MODEL["Model adapter or serving system"]
    RESOURCE["CPU · GPU · future accelerators"]

    CLIENT -->|"Workload contract"| CORE
    CORE -->|"Execution coordination"| RUN
    RUN -->|"Inference contract"| INF
    RUN -->|"Resource request"| COMP
    INF --> MODEL
    COMP --> RESOURCE
```

## Domain ownership

- **AION Core:** component/capability composition, request-level coordination, and
  engine contracts. It is not a platform control plane.
- **AION Inference:** model metadata, adapter boundary, inference request semantics,
  and normalization of backend outcomes. It does not own application reasoning policy.
- **AION Compute:** resource descriptions and engine-side allocation requests. It does
  not provision a cloud account or replace platform infrastructure orchestration.
- **AION Runtime:** workload context and execution lifecycle, resource limits, and
  cancellation semantics. It does not own AETHER deployment coordination.

## Composition and topology

Initially, domain boundaries are logical contracts. A reviewed implementation may
choose an in-process modular runtime, multiple processes, or a hybrid. Splitting a
domain into a microservice requires independent scaling, fault, security, or release
evidence and a proposed ADR; it is not the default.

## Cross-cutting requirements

Every call should carry a correlation identifier, bounded deadline, authenticated
principal or trusted workload identity, and a policy decision context as appropriate.
Contracts must define retry safety, error mapping, data classification, and version
compatibility. See [interfaces](../05-interfaces/README.md).

