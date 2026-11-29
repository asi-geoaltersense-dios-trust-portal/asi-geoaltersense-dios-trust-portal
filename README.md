# GeoAlterSense™ Portal — Mercury Exposure-Risk Intelligence

Standalone HTML/CSS/JavaScript ES-module Portal for evidence-bounded Mercury environmental investigation planning. The authenticated Mercury workspace organizes mission plans, authorized environmental observations, aggregate context, provider settings, and data provenance. It does not confirm contamination, estimate human exposure, diagnose illness, or provide clinical guidance.

The general geospatial explorer remains separate from Mercury mission planning. Dataset registry entries are request definitions, not proof of provider access or coverage. Data overlays render only authenticated provider responses; unsupported routes and unavailable providers produce explicit errors rather than local sample layers. Hard-coded mineral tender zones and pilot AOIs have been removed.

`js/controllers/AtlasData.js` contains only the authenticated Mercury evidence-report contract. Report summaries load from the selected mission's authenticated Gateway response.

## Maternal vulnerability and MEVI

Mercury mission population fields (such as women aged 15–49, children under five, and estimated pregnancies) are source-declared AOI-level aggregates. Maternal facility locations are contextual points. They do not measure an individual's exposure, maternal vulnerability, clinical need, or eligibility for care. Small subgroup suppression reduces disclosure risk but is not a guarantee of anonymity.
 
The Geospatial API source contains a separate authenticated Maternal Environmental Vulnerability Index (MEVI) prototype route. The Portal does not call it, and it is not part of the Mercury mission population summary. The prototype explicitly reports `experimental_unvalidated_screening`; it must not be used for care decisions, eligibility, or resource allocation.

## Included

- Responsive geospatial workspace with mission navigation, dataset controls, and a Leaflet map.
- Mercury workflow dialog for authenticated mission plans, approval/status actions, measurement metadata validation, exploratory investigation-priority inputs, context-dataset discovery, and provider credentials.
- API-backed Mercury evidence summary for a selected completed mission, showing report metadata, missing evidence, validation status, and limitations without exposing the full evidence payload or a MEVI score.
- Evidence and uncertainty guardrails that distinguish supplied measurements from environmental proxies, aggregate context, and unavailable provider sources.
- Theme toggle, authenticated mission creation, CSV exports, accessible dialog and navigation.
- Guided Mercury assistant using authenticated `/mercury/assistant` and `/mercury/imagery/search` gateway routes, map AOI drawing/current extent, and backend satellite service search.
- Request-driven AARAB Brain guidance using authenticated `/aarab/brain/process`; instructions remain advisory, with only explicit allowlisted dataset, AOI, and scene-search workflows dispatched by the portal.
- Imagery collection choices loaded from authenticated `/stac/collections`; selected collections search through `/stac/search`, with returned scene footprints rendered on the map and provider assets opened only when a safe URL is supplied.
- A full-canvas map with a compact floating composer, lightweight investigation-history drawer, and Mercury-focused navigation.
- Optional browser speech recognition inserts dictated text into the composer for review; it does not send audio or submit dictated text automatically. Support depends on the browser and microphone permission.
- Modular design tokens, CSS cascade layers, feature modules, core API boundaries, reusable map module.

## Run

ES modules require an HTTP server. From this folder:

```bash
python -m http.server 8080
```

Open http://localhost:8080/ . No npm install is required. The page loads third-party fonts, UI libraries, map libraries, and map tiles from external CDNs/providers; internet access and applicable provider terms are required for those assets.

## Provider data and mission limits

The Portal has no local synthetic imagery, sample EIKG graph, random alteration results, energy-sector fixture data, tender-zone polygons, or placeholder dataset geometries. General imagery discovery and scene search use the authenticated Gateway STAC routes; the guided Mercury workflow may use `/mercury/imagery/search`. Geological, geophysical, and borehole requests use the configured authenticated Gateway routes. Provider responses are rendered only when they contain GeoJSON or a supported tile/raster URL and valid bounds. Catalog presence is not proof of provider access, coverage, licensing, or scientific suitability. Unavailable routes and malformed responses are reported rather than replaced with local data.

The Mercury workspace persists plans through the authenticated Gateway and requires approval in manual/AI-assisted mode. Mission inputs must be authorized and source records are not independently verified. Population values are AOI-level aggregates; facility proximity uses supplied points and straight-line distance only. Small subgroup suppression reduces disclosure risk but is not a guarantee of anonymity. The guided assistant uses `/mercury/assistant`; satellite searches use `/mercury/imagery/search`, and scene discovery does not imply imagery acquisition. The live catalog may include discovered but unverified sources.

The assistant provides bounded workflow guidance, not evidence. The map AOI is a rectangle, not a watershed delineation. The Mercury mission worker does not automatically acquire imagery, delineate hydrology, classify mining disturbance, interpolate mercury measurements, estimate exposures, infer health outcomes, or render analyzed Mercury layers. Completed missions offer an authenticated evidence summary with provenance and data gaps; it is not a complete scientific report. The Portal does not calculate or validate MEVI.

## Integration into existing repository

1. Back up and diff existing `web-ui/platforms/Geoaltersense` files before merging. Do not overwrite working modules blindly.
2. Keep existing platform routing and shell conventions; merge the provided feature views, design styles and shared map abstraction.
3. Preserve the existing Leaflet `MapController` and map lifecycle; verify provider CRS, attribution, authentication, and coverage before rendering new tile/vector/raster services.
4. Verify the configured Gateway routes and schemas against the deployed Gateway and Geospatial API, including authentication, CORS, provider credentials, and upstream error behavior.
5. Continue validating mission orchestration, reporting, scientific provenance, and provider error/loading states against deployed services.
6. Add unit, integration, browser and accessibility tests; set CSP and security headers at the server; confirm mobile and keyboard workflows.
7. Do not treat a catalog entry or successful request as scientific validation or provider approval.

## Relevant source files

- `index.html` entry point and Portal content
- `js/fsqspatialagent.js` main workspace shell and geospatial interactions
- `js/controllers/MercuryController.js` authenticated Mercury workflow
- `js/controllers/HealthController.js` service health indicators
- `js/core/` API configuration, event bus, and telemetry
- `css/` design tokens, layouts, and feature styles
- `img/` local icons and images

No secrets or privileged credentials should ever be embedded in frontend assets.

## Browser observability

The portal emits structured production diagnostics to the browser console for UI
click/change/submit events, API request and response status/timing, response data
shapes, and runtime errors. Request bodies and response values are not logged;
only shape/type metadata is recorded, and query strings and likely identifier
path segments are excluded. Authentication, prompt, message, location, and
measurement fields are excluded from data summaries.

Class-method call/completion traces are disabled by default because they can be
high-volume. Enable them only for a controlled debugging session by setting
`LOG_METHOD_CALLS: true` in `window.GEOALTERSENSE_CONFIG`. Set
`LOGGING_ENABLED: false` to disable observability logging. These events are
browser-console output only and are not centrally retained; a backend telemetry
ingestion service is required for centralized production monitoring.


## Interactive Leaflet map integration (October 2026)

The interactive Leaflet map uses third-party OSM, OpenTopoMap, and Esri basemap tiles, which require an internet connection and compliance with provider terms. Provider overlays are rendered only from actual returned GeoJSON or supported raster/tile responses. A basemap or catalog listing is not a scientific observation or Mercury evidence.

Layer visibility and heatmap opacity controls work with Leaflet overlays. Any future analytical layer must use authenticated, provenance-bearing data with validated CRS and explicit uncertainty. A dedicated server-side tile service is required for large raster imagery. No Mercury exposure analysis is executed by this generic explorer.

---

## Archive audit integration status

## Production-readiness audit status — 12 November 2026

No browser test harness or package manifest is included in this Portal. Verify deployed backend endpoints, authentication, provider errors, provenance, scientific outputs, and responsive/accessibility behavior before production use.

The PHP Core autoloader is present, but the audit's Core health smoke test logged a PDO MySQL driver-related Memory Service initialization failure in its review runtime. The DIOS and MEVI APIs are prototypes, and this UI is not verified as integrated with them end to end. Do not treat API client modules or configured service URLs as proof of a working integration. Verify each route and schema against a running Gateway and Python service before promoting the UI.

## Related documentation

- [Mercury exposure-risk concept](../../geoalterSense-mercury-exposure-risk-intelligence.md) and [project overview](../../README.md)
- [Architecture](../../docs/architecture/README.md) and [API contracts](../../docs/api-contracts/README.md)
- [Demonstration scripts](../../demonstration/scripts/README.md) and [known limitations](../../release/known-limitations.md)
