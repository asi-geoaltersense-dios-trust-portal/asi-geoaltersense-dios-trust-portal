# Responsible AI, Governance and Scientific Boundaries

## Decision-support boundary

GeoAlterSense is a tool for organizing environmental evidence and planning investigation. Human operators and authorized institutions retain responsibility for decisions. The system must not silently convert remote-sensing proxies, model ranks, spatial associations or incomplete data into verified contamination, individual exposure, clinical diagnosis, reproductive status or causal health outcomes.

## Transparency

For each derived output, preserve and expose where available:

- input source, license/authorization, collection date and spatial/temporal coverage;
- transformations, model/ruleset version and parameters;
- missing inputs, known limitations and uncertainty;
- distinction between supplied observation, provider output, proxy and model output;
- approval and human review history without implying scientific validation.

When metadata is absent, mark it unknown; do not create provenance or confidence values.

## Human review

Mission approval is a workflow gate, not scientific validation. A valid user/administrator approval does not attest to source rights, lab QA/QC, model correctness or safe intervention. Define a responsible reviewer, escalation path and decision authority before pilot use. No automation should initiate medical, enforcement, mining, eligibility or resource-allocation action from a priority score alone.

## Equity, privacy and community governance

- Minimize population and health context; do not ingest individual medical or pregnancy records for environmental screening.
- Evaluate population coverage gaps, mobile/seasonal settlements, spatial bias and error distribution by geography and relevant protected groups where lawful and ethically approved.
- Apply appropriate aggregation and disclosure safeguards; small-cell suppression is not a guarantee of anonymity.
- Engage affected communities and locally accountable environmental, health, laboratory and data-governance partners in protocol design and interpretation.
- Publish intended use, prohibited uses, data retention and complaint/correction mechanisms.

## Model and scientific evaluation

The current configured Mercury sampling-priority route describes caller-provided normalized indicators and is exploratory. The current mission planning code uses deterministic rules for requested analyses; it does not run an LLM-generated plan. External/provider capability statuses do not imply an available, licensed or validated dataset. Each scientific claim requires independent validation against an approved reference standard.

No evidence in this repository establishes a validated mercury concentration/exposure model, calibrated clinical risk, validated MEVI or independently measured pilot performance.

## Governance gates

Before a pilot involving sensitive or consequential data, obtain documented scientific, environmental-health, public-health, privacy, security, legal, community and data-controller approvals. Agree on jurisdiction, lawful basis, data-sharing agreements, source licenses, retention/deletion, access roles, incident response, audit and model-change control. Keep the user-facing and executive narrative aligned with tested system capability.

## Related documentation

- [Methodology](../methodology/README.md)
- [Security and privacy](../security/README.md)
- [Release gates](../../release/release-readiness.md)
