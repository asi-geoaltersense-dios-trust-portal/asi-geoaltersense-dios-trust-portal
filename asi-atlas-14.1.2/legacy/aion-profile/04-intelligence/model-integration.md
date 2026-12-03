# Model Integration

**Status: Proposed.**

## Purpose and scope

Describe how AION Inference may work with foundation models, open-weight models, and
external model APIs through replaceable adapters. This is not a supported-provider
list, model registry, or claim of current connectivity.

## Model classes and adapters

| Class | Boundary and considerations |
| --- | --- |
| Foundation model | Model capability, provenance, version, context limits, license, safety constraints |
| Open-weight model | Artifact source, integrity/signature, license, deployment environment, resource requirements |
| External model API | Provider identity, outbound network policy, authentication, rate limit, residency, retention terms |
| Locally hosted model | Adapter protocol, hardware/runtime compatibility, model lifecycle, resource isolation |

An adapter translates engine request/response semantics, negotiates capability, applies
provider-specific authentication, bounds time and payload, and maps backend failures
to stable categories. It must not silently claim unsupported features such as tools,
JSON output, or streaming.

## Metadata and lifecycle

Model metadata should include opaque ID/version, owner/provider, supported tasks and
modalities, input/output limits, optional runtime requirements, provenance/license
references, and deployment/availability state. Metadata should not contain secrets.
Lifecycle candidates are `registered`, `loading`, `ready`, `draining`, `unloaded`, and
`failed`; status semantics require implementation and review.

## Selection and governance

Model selection is constrained by caller authorization, task capability, data
classification/residency, allowed providers, cost/resource limits, and model status.
Discovery must not reveal models across access boundaries. Application policy may
select a model explicitly; AION must not silently route sensitive inputs to an
unapproved external provider.

## External systems

Ollama and vLLM are examples of possible model-serving integrations. Neither is
mandatory or currently supported by virtue of this document. New integrations require
adapter conformance tests, documented limitations, version compatibility, and security
review.

```mermaid
flowchart LR
    ENGINE["AION Inference contract"]
    REGISTRY["Authorized model metadata source"]
    ADAPTER["Provider-specific adapter"]
    LOCAL["Local serving system"]
    HOSTED["Approved external model API"]

    ENGINE --> REGISTRY
    ENGINE --> ADAPTER
    ADAPTER -->|"Local policy and resource boundary"| LOCAL
    ADAPTER -->|"Allowlisted egress and scoped credential"| HOSTED
```

The diagram shows optional integration paths, not current connections or a selected
model registry.

## Acceptance criteria

Future integrations must demonstrate capability negotiation, timeouts, safe credential
handling, typed error mapping, cancellation behavior, and reproducible contract tests.
See [AION Inference](../03-engine-domains/inference/specification.md).

