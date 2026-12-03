# Audit and Verification Evidence

## Current documentation status

The main technical, API, deployment and security documentation was reconciled against source in the Portal, Gateway, Authentication API, Database API and Geospatial API repositories on 2 December 2026. This is source inspection only. It is not a production audit, penetration test, scientific validation, or live deployment verification.

Focused source tests recorded for the provider-credential change:

- Geospatial `tests/test_provider_credentials.py`: 8 passed.
- Gateway `tests/GeospatialProviderCredentialFallbackTest.php`: passed.
- Edited PHP and Portal JavaScript files passed syntax checks.

The exact full-suite and staging evidence remains outstanding. Consult [testing](../testing/README.md) and [release readiness](../../release/release-readiness.md).

## Historical artifact-specific reports

- [13 November remediation report](2026-11-13-remediation-report.md): results for the project archive and code snapshot available on that date.
- [12 November production-readiness review](gateway-production-readiness-report.md): original uploaded ZIP review for that earlier artifact.
- [Initial baseline](../implementation/INITIAL_BASELINE.md): environment and checks captured on 12 November.
- [Tracked release manifest](../../release/RELEASE-MANIFEST.json): generated on 13 November 2026 for a prior source archive; its hashes do not identify the current working tree.

Historical reports are preserved for traceability. Their paths, test counts, DIOS/MEVI statements, runtimes and blockers describe their stated snapshots only. Do not treat them as current service behavior without revalidation.
