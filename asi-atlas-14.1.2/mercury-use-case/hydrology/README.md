# Hydrology and Surface Water Context

## Purpose

Hydrological analysis supports spatial interpretation of terrain, catchments, drainage and potential connectivity. It does not prove mercury transport, contamination or methylmercury accumulation.

## Source components present

The archive contains DEM/hydrology pipeline modules and Mercury mission integration that can persist hydrology-related artifacts such as flow direction, flow accumulation, contributing area, catchments and stream-network outputs when the required inputs and dependencies are available.

## Limitations

- A modelled flow path is not evidence that mercury is present.
- Connectivity does not establish transport concentration, chemical form, bioavailability or exposure.
- DEM resolution, conditioning, source date, AOI boundaries and data quality affect interpretation.
- Actual provider access, licensing, complete pipeline execution and production worker operation were not verified by the archive audit.

## Validation

The Python source compiles, but the full pytest suite could not complete collection in the audit environment because required dependencies were missing. See `../../docs/audit/gateway-production-readiness-report.md`.

## Related documentation

- [Mercury risk workflow](../mercury-risk/README.md) and [maternal vulnerability and MEVI](../maternal-vulnerability/README.md)
- [Priority Action Zones](../priority-action-zones/README.md)
- [Methodology](../../docs/methodology/README.md) and [audit report](../../docs/audit/gateway-production-readiness-report.md)
