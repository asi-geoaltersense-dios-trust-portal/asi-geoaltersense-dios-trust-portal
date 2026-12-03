# Inference API

**Status: Proposed; no endpoint or provider implementation is established.**

## Contract

An inference call identifies an authorized model reference, typed input parts, bounded
generation options, deadline, cancellation, correlation ID, and data/policy context.
The response identifies the selected model/adapter version when disclosure is allowed,
outputs, finish reason, and usage metadata where trustworthy.

## Capability negotiation

Before dispatch, verify modality, streaming, batch, structured-output, and tool-call
capabilities against declared adapter support. Unsupported options fail explicitly;
adapters must not silently ignore safety-relevant settings.

## Streaming and batch

Streaming defines ordered chunks, completion, cancellation, output filtering, and
partial error semantics. Batch defines maximum size and per-item success/failure;
all-or-nothing behavior must be explicit. Both modes are Proposed and need contract
tests before advertising.

## Failure

Normalize invalid model/input, forbidden, model unavailable, resource exhaustion,
throttled, timeout, cancelled, malformed backend output, and provider error. Preserve
whether a provider may have completed work despite a caller timeout.

See [inference specification](../03-engine-domains/inference/specification.md).

