# Third-Party Software, Data and Provider Register

**Status: preliminary.** This is a review worksheet, not a complete SBOM, legal opinion, or provider authorization. The current application is split across separate repositories; inspect the exact release commit and resolved dependency set for each component.

## Software components

| Component | Source to inventory | Release evidence required |
|---|---|---|
| Geospatial Python API | `asi-geoaltersense-geospatial-node-api/requirements.txt`, `requirements-prod.lock`, `requirements-dev.txt`, `requirements-gee.txt`, Docker base image | Generate SPDX/CycloneDX SBOM from the exact production lock/image; review direct/transitive licenses, vulnerabilities and notices |
| PHP Gateway/Auth APIs | PHP source, runtime extensions, deployment dependencies and build artifacts in their respective repos | Inventory runtime version/extensions, libraries, base image/packages, licenses, CVEs and provenance |
| Browser Portal | HTML/CSS/ES modules, imported libraries, fonts, map/tile services and runtime configuration | Inventory bundled and remotely loaded components, exact versions, notices, SRI/CSP and privacy implications |
| Build/release tooling | Python release scripts, CI actions, container tooling and deployment scripts | Pin action/tool versions, document provenance, scan build dependencies and protect signing credentials |

This documentation repository is not an authoritative dependency manifest for the separate services. Do not infer the deployed SBOM from this file.

## Data providers and external services

The Geospatial source contains provider integrations/configuration for sources including WorldPop, Copernicus Data Space and STAC, Earth Search, USGS M2M, NASA CMR/Earthdata, GeoBoundaries, OpenTopography, SoilGrids/ISRIC, CDS/ERA5, UN Population, WHO GHO, Healthsites, OpenStreetMap/Overpass, World Bank, DHS, Crossref and configured national OGC services. Availability in code/catalog is not evidence that a provider is enabled, reachable, approved or licensed for a particular use.

For each source actually used, record dataset/product/version, provider and endpoint, acquisition date, terms/license URL, allowed purposes, attribution, redistribution/hosting/modification rights, territory, rate limits, privacy constraints, retention and review owner. Preserve attribution in outputs as required.

## Provider credentials

The user-facing provider key allowlist is documented in [API contracts](../api-contracts/README.md). Credentials are sensitive access tokens, not licenses. Do not place values in this register. Record secret-manager reference names and owners only. Verify provider key scope, expiration, rotation, revocation and account entitlement.

## External partner and population data

Do not include confidential, restricted, non-public, identifiable or sensitive personal data without documented authorization, legal basis, privacy review and data-sharing terms. Demonstrations should use synthetic or appropriately aggregated data. Spatial aggregation alone does not guarantee anonymization.

## Release gate

Complete and approve the exact software SBOM, license notices, data/provider terms and attribution for every release. Review compatibility with hosting/modification/redistribution plans before deployment or partner handover. See [security](README.md) and [release readiness](../../release/release-readiness.md).
