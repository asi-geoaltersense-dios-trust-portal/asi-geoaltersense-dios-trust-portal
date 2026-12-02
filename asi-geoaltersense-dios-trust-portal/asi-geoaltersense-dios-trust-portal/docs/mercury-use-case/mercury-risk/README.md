# Mercury Risk Workflow

## Purpose

The Mercury workflow supports geospatial screening, evidence review and investigation prioritisation while preserving the distinction between measured environmental mercury and contextual or modelled indicators.

## Source components present

The archive includes Python modules for:
- supplied environmental mercury measurement validation and summaries;
- field observation validation;
- mining disturbance and satellite screening;
- hydrological/DEM context;
- population aggregate context;
- maternal-health accessibility;
- Mercury mission orchestration and report generation.

The mission pipeline includes explicit missing-evidence and interpretation language. The presence of these modules does not prove that every external data provider, worker, model or production integration is operational.

## Evidence boundaries

- Laboratory measurements and verified field observations are distinct from satellite proxies.
- Mining disturbance and spectral alteration are not direct mercury measurements.
- Hydrological pathways are potential spatial context, not proof of contaminant transport.
- Population aggregates and maternal access are contextual, not individual health evidence.
- A modelled or prioritized result is not confirmed contamination, individual exposure, clinical diagnosis or causal attribution.

## Operational status

Selected source and test coverage exists, but the complete Python suite was blocked during archive audit by missing runtime dependencies. The PHP Core entrypoint is not bootable from the supplied archive. See `../../docs/audit/gateway-production-readiness-report.md` for the exact gate status.

## Related documentation

- [Mercury exposure-risk concept](../../geoalterSense-mercury-exposure-risk-intelligence.md)
- [Hydrology context](../hydrology/README.md), [maternal vulnerability and MEVI](../maternal-vulnerability/README.md), and [Priority Action Zones](../priority-action-zones/README.md)
- [Methodology](../../docs/methodology/README.md) and [release readiness](../../release/release-readiness.md)
