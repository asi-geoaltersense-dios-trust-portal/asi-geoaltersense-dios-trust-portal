# Executive Summary

## Project

GeoAlterSense is a geospatial evidence and investigation-prioritization concept. The Mercury pilot proposal focuses on environmental investigation planning in Kenyan artisanal and small-scale mining contexts. Its purpose is to help qualified teams organize authorized data and decide where further field/laboratory investigation may be useful.

The workflow does not detect mercury from satellites, confirm contamination, quantify human dose, identify individual exposure, diagnose disease or establish causal health outcomes. All consequential decisions remain with accountable human institutions.

## Implementation

The Portal, PHP Gateway, Authentication API, Database API and Python Geospatial API are maintained as separate workspace components. Source includes authenticated Mercury mission routes and approval/status/report flows, provider catalog and data operations, measurement metadata validation, exploratory sampling-priority requests, and a per-user provider-credential lifecycle.

The Portal submits credential updates to the Gateway; the Gateway proxies them to the authenticated user's Auth record. The Portal sees only configured/not-configured flags. For missions, Gateway passes selected-provider credentials to the Geospatial API, which validates provider matching and encrypts user values before asynchronous mission persistence.

## Scientific and governance boundaries

Direct field/laboratory measurements must be distinguished from remote-sensing/mining proxies, hydrology, population context, and modelled indicators. Provider credentials do not establish data rights. A mission approval is workflow authorization, not scientific validation. The proposal's schedule and performance targets are not current results.

DIOS and MEVI text elsewhere in this documentation set reflects an earlier prototype snapshot. The current referenced Portal/Gateway/Geospatial application repositories do not establish an integrated production DIOS workflow or MEVI endpoint. They must not be presented as active production functionality without independent source and deployment verification.

## Release status

**NOT PRODUCTION ACCEPTED.** Source-level contracts and focused credential regression tests exist, but deployed versions, full CI, worker lifecycle, live service contracts, tenant isolation, Auth secret-at-rest controls, provider rights, browser acceptance, backup/rollback, monitoring and independent scientific/privacy/security sign-off remain unverified or open.

See [technical overview](technical-overview.md), [API contracts](../docs/api-contracts/README.md), [release readiness](../release/release-readiness.md), and the [audit index](../docs/audit/README.md).
