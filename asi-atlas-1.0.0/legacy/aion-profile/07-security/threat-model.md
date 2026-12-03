# Threat Model

**Status: Proposed initial model; requires review and deployment-specific expansion.**

## Scope and assumptions

The model covers conceptual AION workload admission, engine components, model/compute
adapters, optional tools, AETHER integration, telemetry, and results. It does not claim
an existing attack surface, deployed network, or completed risk assessment.

## Assets

- Credentials, signing keys, delegated identity, and secret references.
- Prompts, user input, retrieved context, model output, and tool data.
- Workload state, results, model/artifact provenance, and tenant boundaries.
- Compute capacity, host/device metadata, and infrastructure configuration.
- Audit and telemetry data, including correlation and principal references.

## Adversaries and threats

Consider malicious or compromised callers, cross-tenant access, prompt injection,
malicious retrieved documents, unsafe model-generated actions, compromised adapters,
malformed media, dependency/model artifact tampering, resource exhaustion, SSRF,
credential theft, replay, and data leakage through logs or errors.

## Trust boundary view

```mermaid
flowchart LR
    U["Untrusted caller and content"]
    EDGE["Authenticated AION boundary"]
    CORE["AION Core and Runtime"]
    ADAPTER["Inference, Compute, and Tool adapters"]
    EXT["External model, device, or service"]
    AETHER["AETHER identity, governance, and platform"]
    TELEMETRY["Restricted telemetry and audit"]

    U -->|"Untrusted request"| EDGE
    EDGE -->|"Validated, authorized context"| CORE
    CORE --> ADAPTER
    ADAPTER -->|"Allowlisted, bounded call"| EXT
    AETHER <-->|"Verifiable identity and policy contract"| EDGE
    EDGE -.-> TELEMETRY
    CORE -.-> TELEMETRY
    ADAPTER -.-> TELEMETRY
```

The diagram represents candidate boundaries. Network placement and cryptographic
mechanisms have not been selected.

## Mitigation themes

- Authenticate callers and services; authorize every action and resource.
- Validate schemas, media, sizes, URLs, and serialized events at each boundary.
- Isolate tenant and workload data, execution environments, and credentials.
- Default-deny tools and outbound network; require approval for consequential actions.
- Use deadlines, quotas, bounded retries, and backpressure against resource abuse.
- Verify model/dependency provenance and constrain artifact execution.
- Minimize and redact logs; restrict telemetry and audit access.
- Fail closed when required identity, authorization, isolation, or limits cannot be applied.

## Residual risks and next steps

Model output can be inaccurate or adversarial; filtering does not guarantee correctness.
External providers and hardware introduce supply-chain and data-processing risk. Define
deployment-specific data classification, tenant model, egress policy, key ownership,
incident response, and abuse cases before implementation.

