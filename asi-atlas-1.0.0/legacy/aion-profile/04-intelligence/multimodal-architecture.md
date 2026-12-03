# Multimodal Architecture

**Status: Proposed.**

## Supported data classes in the design

Potential inputs/outputs include text, images, audio, video, structured data, and
spatial or geospatial information. Listing a modality does not claim that AION accepts
it today. A model adapter must declare its modality capability and constraints.

## Modality handling

- **Text:** encoding, size, token/context constraints, and sensitive content handling.
- **Images:** media type, dimensions, decoding limits, metadata removal policy, and
  optional content safety checks.
- **Audio:** codec, sample rate, duration, transcription/voice capabilities, and
  consent/privacy constraints.
- **Video:** duration, frame sampling, size, synchronization metadata, and bounded
  decoding workload.
- **Structured data:** schema validation, type preservation, limits, and safe rendering.
- **Spatial/geospatial:** coordinate reference system, precision, provenance, and
  location privacy requirements.

## Processing pipeline

Validate media types and payload sizes before decoding. Use format-specific decoders
with resource limits and patched dependencies. Preserve provenance and transformations
as metadata. Avoid logging raw media or personal data. Apply access, retention, and
residency policies before forwarding to a local or external model.

## Boundaries and acceptance

AION Inference may normalize modality-specific adapter contracts. AETHER or an
application may supply storage, retrieval, consent, or domain policy. A future modality
implementation requires declared model capabilities, adversarial input tests, limits,
and privacy review; no media type should be accepted merely because a client can encode it.

