# Demonstration Script and Accuracy Notes

## Opening

Present GeoAlterSense as a geospatial decision-support prototype and the Mercury pilot as a proposed investigation workflow, not an operational country-wide monitoring system. State explicitly that satellite imagery does not detect mercury and that the system does not establish contamination, exposure or clinical outcomes.

## Suggested walkthrough

1. **Authentication and workspace:** show only a non-production account and synthetic/non-sensitive AOI.
2. **Dataset context:** explain which providers are configured and distinguish catalog metadata from actual licensed/available datasets.
3. **Provider settings:** if demonstrated, use disposable test credentials. Show that the Portal indicates configured status without revealing stored values. Never expose real keys, browser storage, logs or Auth direct API responses.
4. **Mission planning:** show a bounded AOI and explain explicit dataset selection, approval, status, cancellation/retry and provenance/missing-evidence reporting.
5. **Evidence interpretation:** distinguish direct measurement metadata from satellite/mining/hydrology proxies and aggregate population context.
6. **Human validation:** explain the need for independent field/laboratory evidence and a locally approved protocol. Do not imply the old DIOS prototype is wired into the current Portal.
7. **Closing:** request a discovery session to define geography, governance, data rights, validation design, success metrics and decision authority.

## Do not claim or display

- Mercury detection from imagery, validated exposure probability, contamination confirmation, dose or diagnosis.
- Live integration or production availability based only on URLs or route declarations.
- Provider access, license or attribution approval based on an API key.
- DIOS/MEVI availability based on historical documentation.
- A proposed 12–16 week schedule or spatial-agreement percentage as achieved performance.
- Synthetic dashboard, map or prospectivity content as observed field evidence.

Use the [release readiness](../release/release-readiness.md) and [known limitations](../release/known-limitations.md) as the current qualification. Capture only approved, non-sensitive demonstration screenshots.
