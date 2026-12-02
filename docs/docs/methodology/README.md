# Methodology and Evidence Model

## Purpose and intended use

Mercury workflows support environmental evidence organization and investigation prioritization. They are not validated exposure estimates, mercury concentration maps, contamination findings, clinical tools, or causal analyses.

## Evidence classes

Keep the following classes distinct in requests, results, maps and reports:

1. **Direct observations:** user-supplied environmental measurements with matrix, analyte/species, unit, time, location/AOI and source/provenance metadata. Schema validation checks consistency; it does not independently authenticate the laboratory or certify the measurement.
2. **Remote-sensing and mining context:** imagery-derived surface change or mining-site context are proxies; they do not detect mercury or establish active processing.
3. **Hydrological/terrain context:** DEM-derived flow, catchment and stream products are spatial models; they do not demonstrate contaminant movement, chemical form, concentration or exposure.
4. **Population/service context:** only authorized, appropriately aggregated data should be used. Aggregates and facility accessibility are not person-level health evidence.
5. **Modelled/exploratory indicators:** sampling-priority scores or scenario outputs are hypotheses for human review, not calibrated mercury/exposure risk.
6. **Human review:** approval records show an authorized workflow decision, not scientific truth or laboratory confirmation.

## Operational mission sequence

1. Define objective and rectangular AOI within configured size bounds.
2. Supply only authorized, pseudonymous observations and aggregate context.
3. Select external datasets explicitly; review source rights, attribution, license, quotas and geographic restrictions.
4. Validate mission and provider credential schemas; credential values must correspond to selected providers.
5. Require approval before execution unless a separately authorized administrator has enabled autonomous execution.
6. Acquire/process only the stages supported by configured providers, local data and worker capabilities.
7. Return stage status, provenance, source status, missing evidence and limitations.
8. Have qualified reviewers decide whether field/lab follow-up is warranted; evaluate against independent evidence.

## Interpretation rules

- Missing inputs mean unknown/unavailable, not zero risk.
- Spatial overlap is not causation or individual exposure.
- A priority rank is not a probability unless a separately validated probabilistic model establishes that interpretation.
- Source metadata, time coverage, coordinate reference, units and transformation steps must remain traceable.
- Distinguish model confidence, data quality, uncertainty, completeness and human review status.
- Do not infer maternal status, diagnose disease or trigger care from environmental layers.

## Validation protocol before decision use

Before a pilot, jointly preregister the geography, target decision, sampling frame, independent reference measurements, laboratory QA/QC, inclusion/exclusion, spatial and temporal holdouts, metrics, thresholds, uncertainty reporting, missingness, subgroup analysis, licensing, community engagement and data governance. Evaluate false positives/negatives, calibration where appropriate, geographic transferability and uncertainty coverage. Reserve independent validation data and prohibit tuning against the final holdout.

Any claimed performance criterion, including the proposal's spatial-agreement target, is a future acceptance target until measured under the approved protocol and reported with confidence intervals and limitations.

## MEVI and legacy content

MEVI and DIOS descriptions in this documentation package reflect an earlier project snapshot. The current referenced Portal/Gateway/Geospatial sources do not establish a production MEVI endpoint or an integrated DIOS trust workflow. Do not describe historical prototype values, weights, routes or roles as active production functionality without verifying an independently maintained implementation.

## Related documentation

- [Mercury pilot concept](../../geoalterSense-mercury-exposure-risk-intelligence.md)
- [Responsible AI](../responsible-ai/README.md)
- [API contracts](../api-contracts/README.md)
- [Known limitations](../../release/known-limitations.md)
