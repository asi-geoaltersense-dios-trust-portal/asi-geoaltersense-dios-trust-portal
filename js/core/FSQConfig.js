/**
 * @file FSQConfig.js
 * @description Provides Fsqconfig behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module FSQConfig
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Fsqconfig responsibility owned by this module.
 *
 * @exports
 * config
 *
 * @dependencies
 * - ./Telemetry.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from './Telemetry.js';

class AppConfig {
    constructor() {
        this.VERSION = '2.1.0';
        this.MERCURY_CONTEXT = Object.freeze({
            reportSchemaVersion: 1,
            reportType: 'evidence_bounded_mercury_mission',
            explorerNotice: 'Dataset registry entries describe possible requests, not provider availability. Availability and coverage are confirmed only by a live provider response.',
            externalReportNotice: 'The Portal does not independently validate external report sources or methods.',
            populationContextNotice: 'Maternal and population fields are area-level context, not individual exposure, vulnerability, or clinical-need assessments.',
            meviNotice: 'MEVI is experimental and is not presented here as a validated individual risk score.',
        });
        
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // API ENDPOINTS - Production Gateway (Allow overrides from window object)
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        
        const configSource = (typeof window !== 'undefined' && window.GEOALTERSENSE_CONFIG) ? window.GEOALTERSENSE_CONFIG : {};
        const pageApiBase = typeof document !== 'undefined'
            ? document.querySelector('meta[name="geoaltersense-api-base"]')?.content
            : null;
        this.API_BASE = (configSource.API_BASE || pageApiBase || 'https://asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke').replace(/\/$/, '');
        this.CORE_API_BASE = (configSource.CORE_API_BASE || 'https://asi-mercury-gateway-core-node-api.arybit.co.ke').replace(/\/$/, '');
        this.AUTH_UI_BASE = (configSource.AUTH_UI_BASE || (typeof window !== 'undefined'
            ? `${window.location.origin}/account`
            : 'https://geoaltersense.arybit.co.ke/account')).replace(/\/$/, '');
        this.AUTH_API_BASE = configSource.AUTH_API_BASE || 'https://asi-authenticate-node-api.arybit.co.ke';
        this.GEOALTERSENSE_API_BASE = configSource.GEOALTERSENSE_API_BASE || `${this.API_BASE}/geoaltersense`;
        this.RESEARCH_API_BASE = configSource.RESEARCH_API_BASE || this.API_BASE;
        this.DRIVE_API_BASE = configSource.DRIVE_API_BASE || 'https://asi-mercury-gateway-drive-node-api.arybit.co.ke/upload';
        this.STAC_API_BASE = configSource.STAC_API_BASE || `${this.GEOALTERSENSE_API_BASE}/stac`;
        this.USGS_M2M_BASE = configSource.USGS_M2M_BASE || `${this.GEOALTERSENSE_API_BASE}/usgs`;
        const configuredBrainTimeout = Number(configSource.AARAB_BRAIN_TIMEOUT_MS);
        const brainTimeoutMs = Number.isFinite(configuredBrainTimeout)
            ? Math.min(300000, Math.max(10000, configuredBrainTimeout))
            : 180000;

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // AUTHENTICATION STATE
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        
        this.isAuthenticated = false;
        this.currentUser = null;
        this.csrfToken = null;
        this.bearerToken = this._readBearerToken();
        this.refreshToken = this._readRefreshToken();
        this.tokenExpiry = null;
        this._tokenRefreshTimeout = null;
        this._refreshBuffer = 60 * 1000; // Refresh 1 minute before expiry

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // API CONFIGURATION - Consolidated Endpoints
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        
        this.API_CONFIG = {
            baseUrl: this.GEOALTERSENSE_API_BASE,
            coreBaseUrl: this.CORE_API_BASE,
            aarabBrain: {
                profile: String(configSource.AARAB_BRAIN_PROFILE || 'omnis').toLowerCase(),
                vertical: 'geospatial',
                timeoutMs: brainTimeoutMs,
            },
            endpoints: {
                aarabBrainProcess: '/aarab/brain/process',
                aarabHistory: '/aarab/history',
                // Mission Management
                missions: '/missions',
                missionStatus: (id) => `/missions/${id}`,
                missionCancel: (id) => `/missions/${id}/cancel`,
                missionApprove: (id) => `/missions/${id}/approve`,
                missionDeploy: (id) => `/missions/${id}/deploy`,
                missionResults: (id) => `/missions/${id}/results`,
                
                // STAC Catalog
                stacSearch: '/stac/search',
                stacCollections: '/stac/collections',
                stacCollection: (id) => `/stac/collections/${id}`,
                
                // USGS M2M
                usgsSearch: '/usgs/search/scene-search',
                usgsScene: (id) => `/usgs/scenes/${id}`,
                usgsDownload: (id) => `/usgs/download/${id}`,
                
                // Alteration Analysis
                alterationAnalyze: '/alteration/analyze',
                alterationClassify: '/alteration/classify',
                alterationMaps: '/alteration/maps',
                alterationProspectivity: '/alteration/prospectivity',
                alterationValidate: '/alteration/validate',
                mercuryDatasets: '/mercury/datasets',
                mercuryAssistant: '/mercury/assistant',
                mercuryImagerySearch: '/mercury/imagery/search',
                mercuryProviderCredentials: '/mercury/provider-credentials',
                mercurySamplingPriority: '/mercury/sampling-priority',
                mercuryMeasurementValidation: '/mercury/measurements/validate',
                mercuryMissionCreate: '/mercury/missions',
                mercuryMissionList: '/mercury/missions',
                mercuryMissionStatus: (id) => `/mercury/missions/${encodeURIComponent(id)}`,
                mercuryMissionReport: (id) => `/mercury/missions/${encodeURIComponent(id)}/report`,
                mercuryMissionPdfReport: (id) => `/mercury/missions/${encodeURIComponent(id)}/report/pdf`,
                mercuryMissionSurfaceChange: (id) => `/mercury/missions/${encodeURIComponent(id)}/surface-change`,
                mercuryMissionHydrologyCatchments: (id) => `/mercury/missions/${encodeURIComponent(id)}/hydrology/catchments`,
                mercuryMissionHydrologyStreams: (id) => `/mercury/missions/${encodeURIComponent(id)}/hydrology/streams`,
                mercuryMissionMaternalRoads: (id) => `/mercury/missions/${encodeURIComponent(id)}/maternal-health/roads`,
                mercuryMissionServiceAreas: (id) => `/mercury/missions/${encodeURIComponent(id)}/maternal-health/service-areas`,
                mercuryMissionPopulationAccessibility: (id) => `/mercury/missions/${encodeURIComponent(id)}/population/accessibility`,
                mercuryMissionApprove: (id) => `/mercury/missions/${encodeURIComponent(id)}/approve`,
                mercuryMissionCancel: (id) => `/mercury/missions/${encodeURIComponent(id)}/cancel`,
                mercuryMissionRetry: (id) => `/mercury/missions/${encodeURIComponent(id)}/retry`,
                
                // AI & Intelligence
                aiChat: '/ai/chat',
                eikgQuery: '/eikg/query',
                eikgSchema: '/eikg/schema',
                
                // Analysis Tasks
                analysis: '/analysis',
                analysisTask: (id) => `/analysis/tasks/${id}`,
                analysisCancel: (id) => `/analysis/tasks/${id}/cancel`,
                
                // Geospatial Data
                geospatialSatellite: '/gateway/satellite',
                geospatialGeological: '/gateway/geological',
                geospatialGeophysical: '/gateway/geophysical',
                geospatialBorehole: '/gateway/borehole',
                
                // Drill Sites
                drillSites: '/analysis/drillsites',
                
                // Field Operations
                observations: (missionId) => `/missions/${missionId}/observations`,
                observation: (missionId, obsId) => `/missions/${missionId}/observations/${obsId}`,
                fieldSync: (missionId) => `/missions/${missionId}/sync`,
                
                // Assays
                assays: (missionId) => `/missions/${missionId}/assays`,
                assay: (id) => `/assays/${id}`,
                assayResults: (id) => `/assays/${id}/results`,
                
                // Targets
                targets: (missionId) => `/missions/${missionId}/targets`,
                
                // Digital Twins
                digitalTwin: (missionId) => `/missions/${missionId}/digital-twin`,
                digitalTwinUpdate: (missionId) => `/missions/${missionId}/digital-twin/update`,
                twinVersions: (twinId) => `/digital-twins/${twinId}/versions`,
                
                // Reports
                reports: (missionId) => `/missions/${missionId}/reports`,
                report: (id) => `/reports/${id}`,
                
                // Data Sources
                sources: (missionId) => `/missions/${missionId}/sources`,
                taskSources: (taskId) => `/tasks/${taskId}/sources`,
                
                // Personas
                personas: '/personas',
                persona: (id) => `/personas/${id}`,
                personaHealth: (id) => `/personas/${id}/health`,
                
                // Admin
                systemStatus: '/admin/status',
                clearCache: '/admin/cache/clear',
                
                // Health
                health: '/health',
                healthDetailed: '/v1/health/detailed',
                healthReady: '/health/ready',
                healthLive: '/health/live',
                
                // Auth endpoints - relative paths, gateway handles routing
                login: '/auth/login',
                logout: '/auth/logout',
                refresh: '/auth/refresh',
                me: '/users/me',
            },
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            rateLimits: {
                default: 1000,
                alteration: 200,
                geospatial: 300,
                admin: 50,
                auth: 30,
            },
            timeout: 30000,
            retryAttempts: 3,
            retryDelay: 1000,
            refreshTokenCooldown: 30000,
        };

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // UI CONFIGURATION
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        
        this.UI_CONFIG = {
            pollInterval: 4000,
            maxLogEntries: 500,
            maxMessages: 200,
            mapDefaults: {
                center: [-0.5, 37.5],
                zoom: 6,
                maxZoom: 19,
                minZoom: 3,
            },
            theme: {
                default: 'dark',
                localStorageKey: 'geoaltersense_theme',
            },
            toast: {
                duration: 4200,
                position: 'bottom-right',
            },
            composer: {
                maxChars: 8000,
                maxFileSize: 10 * 1024 * 1024,
                acceptedFileTypes: [
                    '.pdf', '.doc', '.docx', '.txt', '.rtf', '.md',
                    '.geojson', '.kml', '.kmz', '.tiff', '.tif', '.shp', '.csv',
                    '.jpg', '.jpeg', '.png', '.webp',
                ],
            },
        };

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // COOKIE CONFIGURATION
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

        this.COOKIE_CONFIG = {
            name: 'aarab_token',
            authCookieName: 'aarab_session',
            refreshCookieName: 'aarab_refresh',
            secure: true,
            httpOnly: true,
            sameSite: 'Lax',
            domain: '.arybit.co.ke',
            path: '/',
            maxAge: 3600,
        };

        this.TENDER_ZONES = Object.freeze({});

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // DATASET REGISTRIES - Complete Geospatial Intelligence Catalog
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

        this.MINERALS_DATASETS = {
            sentinel_2a: {
                id: 'sentinel_2a',
                name: 'Sentinel-2 MSI',
                label: 'Sentinel-2 Multispectral',
                resolution: '10-20 m',
                provider: 'ESA',
                category: 'Optical Satellite',
                use: ['Mineral Mapping', 'Vegetation', 'Groundwater'],
                description: 'High-resolution optical imagery for mineral exploration and vegetation analysis.',
                collections: ['COPERNICUS/S2_SR_HARMONIZED'],
                cloudCoverMax: 20,
                temporalRange: '5 days',
            },
            landsat_ot_c2_l2: {
                id: 'landsat_ot_c2_l2',
                name: 'Landsat 8/9 OLI/TIRS',
                label: 'Landsat 8/9 Surface Reflectance',
                resolution: '30 m',
                provider: 'USGS',
                category: 'Optical Satellite',
                use: ['Thermal', 'Alteration', 'Historical Analysis'],
                description: 'Medium-resolution multispectral with thermal bands for alteration mapping.',
                collections: ['LANDSAT/LC08/C02/T1_L2', 'LANDSAT/LC09/C02/T1_L2'],
                cloudCoverMax: 30,
                temporalRange: '16 days',
            },
            landsat_etm_c2_l2: {
                id: 'landsat_etm_c2_l2',
                name: 'Landsat 7 ETM+',
                label: 'Landsat 7 ETM+',
                resolution: '30 m',
                provider: 'USGS',
                category: 'Optical Satellite',
                use: ['Historical Analysis', 'Alteration (pre-2013)'],
                description: 'Historical Landsat data for temporal analysis. SLC-off after 2003.',
                collections: ['LANDSAT/LE07/C02/T1_L2'],
                cloudCoverMax: 30,
                temporalRange: '16 days',
            },
            aster_l1t: {
                id: 'aster_l1t',
                name: 'ASTER L1T',
                label: 'ASTER L1T',
                resolution: '15-90 m',
                provider: 'NASA',
                category: 'Optical Satellite',
                use: ['SWIR', 'Clay Minerals', 'Hydrothermal Alteration'],
                description: 'Advanced Spaceborne Thermal Emission and Reflection Radiometer.',
                collections: ['ASTER/AST_L1T'],
                cloudCoverMax: 20,
                temporalRange: '16 days',
            },
            dem_30m: {
                id: 'dem_30m',
                name: 'Copernicus DEM',
                label: 'Copernicus Digital Elevation Model',
                resolution: '30 m',
                provider: 'ESA/NASA',
                category: 'Terrain',
                use: ['Slope', 'Watershed', 'Groundwater', 'Lineaments'],
                description: 'High-resolution digital elevation model for terrain analysis.',
                collections: ['COPERNICUS/DEM/GLO30'],
                cloudCoverMax: 0,
                temporalRange: 'Static',
            },
            modis_mcd43a4_v061: {
                id: 'modis_mcd43a4_v061',
                name: 'MODIS MCD43A4',
                label: 'MODIS MCD43A4',
                resolution: '500 m',
                provider: 'NASA',
                category: 'Optical Satellite',
                use: ['Regional Screening', 'Time-series'],
                description: 'Coarse resolution for regional-scale analysis and temporal trends.',
                collections: ['MODIS/061/MCD43A4'],
                cloudCoverMax: 30,
                temporalRange: '8 days',
            },
        };

        this.GROUNDWATER_DATASETS = {
            dem_30m: {
                id: 'dem_30m',
                name: 'Copernicus DEM',
                label: 'Copernicus DEM',
                provider: 'European Commission',
                resolution: '30 m',
                category: 'Terrain',
                purpose: ['Slope', 'Drainage', 'Flow Accumulation', 'Watershed Delineation'],
                description: 'Digital elevation model for hydrological analysis.',
                collections: ['COPERNICUS/DEM/GLO30'],
            },
            sentinel_1_grd: {
                id: 'sentinel_1_grd',
                name: 'Sentinel-1 SAR',
                label: 'Sentinel-1 GRD',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Radar',
                purpose: ['Surface Moisture', 'Flood Mapping', 'Structural Lineaments'],
                description: 'Synthetic Aperture Radar for all-weather monitoring.',
                collections: ['COPERNICUS/S1_GRD'],
            },
            chirps: {
                id: 'chirps',
                name: 'CHIRPS Rainfall',
                label: 'CHIRPS Daily Rainfall',
                provider: 'UCSB',
                resolution: '0.05°',
                category: 'Climate',
                purpose: ['Rainfall', 'Recharge Estimation', 'Water Balance'],
                description: 'Climate Hazards Group InfraRed Precipitation with Station data.',
                collections: ['UCSB-CHG/CHIRPS/DAILY'],
            },
            soilgrids: {
                id: 'soilgrids',
                name: 'SoilGrids',
                label: 'SoilGrids 250m',
                provider: 'ISRIC',
                resolution: '250 m',
                category: 'Soils',
                purpose: ['Soil Texture', 'Permeability', 'Recharge Potential'],
                description: 'Global soil property maps for hydrological modeling.',
                collections: ['OpenLandMap/SOL/SOL_TEXTURE-CLASS_USDA-TT_M/v02'],
            },
            jrc_gsw: {
                id: 'jrc_gsw',
                name: 'JRC Global Surface Water',
                label: 'JRC GSW',
                provider: 'European Commission',
                resolution: '30m',
                category: 'Hydrology',
                purpose: ['Permanent Water', 'Seasonal Water', 'Recharge Indicators'],
                description: 'Global surface water occurrence and change detection.',
                collections: ['JRC/GSW1_4/GlobalSurfaceWater'],
            },
            geological_maps: {
                id: 'geological_maps',
                name: 'National Geological Maps',
                label: 'Geological Maps',
                provider: 'State Dept. for Mining',
                resolution: 'Vector',
                category: 'Geology',
                purpose: ['Lithology', 'Fault Mapping', 'Aquifer Host Rocks'],
                description: 'National-scale geological mapping for aquifer characterization.',
                collections: [],
            },
            boreholes: {
                id: 'boreholes',
                name: 'Historical Borehole Database',
                label: 'Borehole Records',
                provider: 'Partner/Govt',
                resolution: 'Point',
                category: 'Hydrogeology',
                purpose: ['Model Validation', 'Aquifer Calibration', 'Yield Analysis'],
                description: 'Historical borehole data for groundwater model calibration.',
                collections: [],
            },
        };

        this.AGRICULTURE_DATASETS = {
            'COPERNICUS/S2_SR_HARMONIZED': {
                id: 'COPERNICUS/S2_SR_HARMONIZED',
                name: 'Sentinel-2 SR',
                label: 'Sentinel-2 Surface Reflectance',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Optical',
                applications: ['Crop Health', 'NDVI', 'NDRE', 'EVI', 'Crop Classification'],
                description: 'Atmospherically corrected Sentinel-2 for agriculture monitoring.',
                collections: ['COPERNICUS/S2_SR_HARMONIZED'],
            },
            'LANDSAT/LC09/C02/T1_L2': {
                id: 'LANDSAT/LC09/C02/T1_L2',
                name: 'Landsat 9 C2 L2',
                label: 'Landsat 9 Collection 2',
                provider: 'USGS',
                resolution: '30 m',
                category: 'Optical',
                applications: ['Historical Crop Monitoring', 'Vegetation', 'LST'],
                description: 'Landsat 9 Collection 2 Level-2 surface reflectance.',
                collections: ['LANDSAT/LC09/C02/T1_L2'],
            },
            'COPERNICUS/S1_GRD': {
                id: 'COPERNICUS/S1_GRD',
                name: 'Sentinel-1 SAR',
                label: 'Sentinel-1 GRD',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Radar',
                applications: ['Soil Moisture', 'Crop Structure', 'Flood Detection'],
                description: 'Synthetic Aperture Radar for cloud-free crop monitoring.',
                collections: ['COPERNICUS/S1_GRD'],
            },
            'UCSB-CHG/CHIRPS/DAILY': {
                id: 'UCSB-CHG/CHIRPS/DAILY',
                name: 'CHIRPS Daily',
                label: 'CHIRPS Daily Rainfall',
                provider: 'UCSB',
                resolution: '5 km',
                category: 'Climate',
                applications: ['Rainfall', 'Growing Season', 'Drought'],
                description: 'Daily rainfall estimates for agriculture planning.',
                collections: ['UCSB-CHG/CHIRPS/DAILY'],
            },
            'ECMWF/ERA5_LAND/DAILY_AGGR': {
                id: 'ECMWF/ERA5_LAND/DAILY_AGGR',
                name: 'ERA5-Land Daily',
                label: 'ERA5-Land',
                provider: 'ECMWF',
                resolution: '11 km',
                category: 'Climate',
                applications: ['Temperature', 'Evapotranspiration', 'Soil Moisture'],
                description: 'High-resolution land surface reanalysis for agriculture.',
                collections: ['ECMWF/ERA5_LAND/DAILY_AGGR'],
            },
            'ESA/WorldCover/v200': {
                id: 'ESA/WorldCover/v200',
                name: 'ESA WorldCover',
                label: 'ESA WorldCover 2021',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Land Cover',
                applications: ['Cropland', 'Forest', 'Urban', 'Grassland'],
                description: 'Global land cover map at 10m resolution.',
                collections: ['ESA/WorldCover/v200'],
            },
            'OpenLandMap/SOL/SOL_TEXTURE-CLASS_USDA-TT_M/v02': {
                id: 'OpenLandMap/SOL/SOL_TEXTURE-CLASS_USDA-TT_M/v02',
                name: 'OpenLandMap Soil',
                label: 'OpenLandMap Soil Texture',
                provider: 'OpenLandMap',
                resolution: '250 m',
                category: 'Soils',
                applications: ['Soil Texture', 'Water Holding Capacity', 'Irrigation'],
                description: 'Soil texture class for agricultural suitability assessment.',
                collections: ['OpenLandMap/SOL/SOL_TEXTURE-CLASS_USDA-TT_M/v02'],
            },
            'MODIS/061/MOD13Q1': {
                id: 'MODIS/061/MOD13Q1',
                name: 'MODIS Vegetation Indices',
                label: 'MODIS MOD13Q1',
                provider: 'NASA',
                resolution: '250 m',
                category: 'Vegetation',
                applications: ['NDVI', 'EVI', 'Seasonality', 'Yield Trends'],
                description: '16-day composites of vegetation indices at 250m resolution.',
                collections: ['MODIS/061/MOD13Q1'],
            },
        };

        this.CLIMATE_DATASETS = {
            'UCSB-CHG/CHIRPS/DAILY': {
                id: 'UCSB-CHG/CHIRPS/DAILY',
                name: 'CHIRPS Daily Rainfall',
                label: 'CHIRPS Daily',
                provider: 'UCSB',
                resolution: '5 km',
                category: 'Precipitation',
                applications: ['Rainfall Monitoring', 'Drought', 'Flood Risk'],
                description: 'Daily rainfall estimates for climate monitoring.',
                collections: ['UCSB-CHG/CHIRPS/DAILY'],
            },
            'ECMWF/ERA5_LAND/DAILY_AGGR': {
                id: 'ECMWF/ERA5_LAND/DAILY_AGGR',
                name: 'ERA5-Land Daily',
                label: 'ERA5-Land',
                provider: 'ECMWF',
                resolution: '11 km',
                category: 'Temperature',
                applications: ['Air Temperature', 'Heat Stress', 'Evapotranspiration'],
                description: 'Land surface reanalysis for climate analysis.',
                collections: ['ECMWF/ERA5_LAND/DAILY_AGGR'],
            },
            'NASA/SMAP/SPL4SMGP': {
                id: 'NASA/SMAP/SPL4SMGP',
                name: 'SMAP Soil Moisture',
                label: 'SMAP L4',
                provider: 'NASA',
                resolution: '9 km',
                category: 'Soil Moisture',
                applications: ['Agriculture', 'Drought', 'Hydrology'],
                description: 'Soil moisture active passive (SMAP) Level-4 product.',
                collections: ['NASA/SMAP/SPL4SMGP'],
            },
            'COPERNICUS/S5P/OFFL/L3_CH4': {
                id: 'COPERNICUS/S5P/OFFL/L3_CH4',
                name: 'Sentinel-5P Methane',
                label: 'S5P CH4',
                provider: 'ESA',
                resolution: '7 km',
                category: 'Greenhouse Gases',
                applications: ['Methane Emissions', 'Oil & Gas Monitoring'],
                description: 'Methane concentration from Sentinel-5P TROPOMI.',
                collections: ['COPERNICUS/S5P/OFFL/L3_CH4'],
            },
            'COPERNICUS/S5P/OFFL/L3_NO2': {
                id: 'COPERNICUS/S5P/OFFL/L3_NO2',
                name: 'Sentinel-5P NO₂',
                label: 'S5P NO₂',
                provider: 'ESA',
                resolution: '7 km',
                category: 'Atmosphere',
                applications: ['Air Quality', 'Urban Pollution', 'Industrial Emissions'],
                description: 'Nitrogen dioxide concentration from Sentinel-5P TROPOMI.',
                collections: ['COPERNICUS/S5P/OFFL/L3_NO2'],
            },
            'FIRMS': {
                id: 'FIRMS',
                name: 'NASA FIRMS Active Fires',
                label: 'FIRMS Active Fires',
                provider: 'NASA',
                resolution: '1 km',
                category: 'Wildfire',
                applications: ['Active Fire Detection', 'Emergency Response'],
                description: 'Real-time active fire detection from MODIS and VIIRS.',
                collections: ['FIRMS'],
            },
            'MODIS/061/MCD64A1': {
                id: 'MODIS/061/MCD64A1',
                name: 'MODIS Burned Area',
                label: 'MCD64A1',
                provider: 'NASA',
                resolution: '500 m',
                category: 'Wildfire',
                applications: ['Burn Severity', 'Fire History', 'Carbon Loss'],
                description: 'Monthly burned area product at 500m resolution.',
                collections: ['MODIS/061/MCD64A1'],
            },
        };

        this.DISASTER_DATASETS = {
            'COPERNICUS/S1_GRD': {
                id: 'COPERNICUS/S1_GRD',
                name: 'Sentinel-1 SAR',
                label: 'Sentinel-1 GRD',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Flood Monitoring',
                applications: ['Flood Detection', 'Flood Extent Mapping', 'Emergency Response'],
                description: 'Synthetic Aperture Radar for cloud-free flood detection.',
                collections: ['COPERNICUS/S1_GRD'],
            },
            'JRC/GSW1_4/GlobalSurfaceWater': {
                id: 'JRC/GSW1_4/GlobalSurfaceWater',
                name: 'JRC Global Surface Water',
                label: 'JRC GSW',
                provider: 'European Commission',
                resolution: '30 m',
                category: 'Hydrology',
                applications: ['Historical Flood Extent', 'Permanent Water Mapping'],
                description: 'Global surface water occurrence and change detection.',
                collections: ['JRC/GSW1_4/GlobalSurfaceWater'],
            },
            'NASA/GPM_L3/IMERG_V07': {
                id: 'NASA/GPM_L3/IMERG_V07',
                name: 'GPM IMERG Rainfall',
                label: 'GPM IMERG',
                provider: 'NASA',
                resolution: '10 km',
                category: 'Rainfall',
                applications: ['Storm Monitoring', 'Heavy Rain Events', 'Flood Warning'],
                description: 'Integrated Multi-satellitE Retrievals for GPM.',
                collections: ['NASA/GPM_L3/IMERG_V07'],
            },
            'COPERNICUS/DEM/GLO30': {
                id: 'COPERNICUS/DEM/GLO30',
                name: 'Copernicus DEM',
                label: 'Copernicus DEM',
                provider: 'Copernicus',
                resolution: '30 m',
                category: 'Terrain',
                applications: ['Slope Analysis', 'Flood Modelling', 'Landslide Susceptibility'],
                description: 'Digital elevation model for disaster risk assessment.',
                collections: ['COPERNICUS/DEM/GLO30'],
            },
            'FIRMS': {
                id: 'FIRMS',
                name: 'NASA FIRMS Active Fires',
                label: 'FIRMS Active Fires',
                provider: 'NASA',
                resolution: '1 km',
                category: 'Active Fire',
                applications: ['Active Fire Alerts', 'Emergency Response'],
                description: 'Real-time active fire detection from MODIS and VIIRS.',
                collections: ['FIRMS'],
            },
            'WorldPop/GP/100m/pop': {
                id: 'WorldPop/GP/100m/pop',
                name: 'WorldPop Population',
                label: 'WorldPop Density',
                provider: 'WorldPop',
                resolution: '100 m',
                category: 'Population',
                applications: ['Population Exposure', 'Emergency Planning'],
                description: 'Global population density for disaster impact assessment.',
                collections: ['WorldPop/GP/100m/pop'],
            },
            'OpenStreetMap': {
                id: 'OpenStreetMap',
                name: 'OpenStreetMap',
                label: 'OpenStreetMap',
                provider: 'OSM Community',
                category: 'Infrastructure',
                applications: ['Roads', 'Buildings', 'Hospitals', 'Critical Infrastructure'],
                description: 'OpenStreetMap infrastructure data for disaster response.',
                collections: [],
            },
        };

        this.LAND_ADMIN_DATASETS = {
            'ESA/WorldCover/v200': {
                id: 'ESA/WorldCover/v200',
                name: 'ESA WorldCover',
                label: 'ESA WorldCover',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Land Cover',
                applications: ['Land Use Classification', 'Agriculture Mapping', 'Urban Expansion'],
                description: 'Global land cover map at 10m resolution.',
                collections: ['ESA/WorldCover/v200'],
            },
            'COPERNICUS/S2_SR_HARMONIZED': {
                id: 'COPERNICUS/S2_SR_HARMONIZED',
                name: 'Sentinel-2 SR',
                label: 'Sentinel-2 Surface Reflectance',
                provider: 'ESA',
                resolution: '10 m',
                category: 'Optical Satellite',
                applications: ['Parcel Monitoring', 'Land Change Detection', 'Illegal Land Use'],
                description: 'High-resolution optical imagery for land administration.',
                collections: ['COPERNICUS/S2_SR_HARMONIZED'],
            },
            'GOOGLE_OPEN_BUILDINGS': {
                id: 'GOOGLE_OPEN_BUILDINGS',
                name: 'Google Open Buildings',
                label: 'Open Buildings',
                provider: 'Google',
                resolution: 'Vector',
                category: 'Buildings',
                applications: ['Building Footprints', 'Settlement Mapping', 'Urban Density'],
                description: 'Building footprints from Google Open Buildings.',
                collections: ['GOOGLE_OPEN_BUILDINGS'],
            },
            'WorldPop/GP/100m/pop': {
                id: 'WorldPop/GP/100m/pop',
                name: 'WorldPop Population',
                label: 'WorldPop Density',
                provider: 'WorldPop',
                resolution: '100 m',
                category: 'Population',
                applications: ['Settlement Growth', 'Housing Demand', 'Urban Planning'],
                description: 'Global population density for land administration.',
                collections: ['WorldPop/GP/100m/pop'],
            },
            'COPERNICUS/DEM/GLO30': {
                id: 'COPERNICUS/DEM/GLO30',
                name: 'Copernicus DEM',
                label: 'Copernicus DEM',
                provider: 'Copernicus',
                resolution: '30 m',
                category: 'Terrain',
                applications: ['Slope Analysis', 'Development Suitability', 'Flood Constraints'],
                description: 'Digital elevation model for land suitability assessment.',
                collections: ['COPERNICUS/DEM/GLO30'],
            },
            'OpenStreetMap': {
                id: 'OpenStreetMap',
                name: 'OpenStreetMap',
                label: 'OpenStreetMap',
                provider: 'OSM Community',
                category: 'Infrastructure',
                applications: ['Roads', 'Buildings', 'Amenities', 'Public Facilities'],
                description: 'OpenStreetMap infrastructure data.',
                collections: [],
            },
            'KENYA_CADASTRE': {
                id: 'KENYA_CADASTRE',
                name: 'Kenya Digital Cadastre',
                label: 'Kenya Cadastre',
                provider: 'NLIMS',
                category: 'Cadastral',
                applications: ['Parcel Boundaries', 'Title Management', 'Ownership Records'],
                description: 'National Land Information Management System cadastral data.',
                collections: [],
            },
        };

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // AGGREGATED DATASETS - For UI Population
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

        this.DATASETS = {
            'Critical Minerals': this.MINERALS_DATASETS,
            'Groundwater Intelligence': this.GROUNDWATER_DATASETS,
            'Agriculture Intelligence': this.AGRICULTURE_DATASETS,
            'Climate Intelligence': this.CLIMATE_DATASETS,
            'Disaster Intelligence': this.DISASTER_DATASETS,
            'Land Administration': this.LAND_ADMIN_DATASETS,
        };

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // AI PERSONAS - AARAB Agent Profiles
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

        this.PERSONAS = {
            eximio: {
                id: 'eximio',
                name: 'Eximio',
                displayName: 'Eximio - Precision Analyst',
                type: 'alteration_specialist',
                description: 'Alteration and mineral mapping specialist focused on spectral analysis.',
                capabilities: ['spectral_analysis', 'mineral_mapping', 'alteration_zonation'],
                modelVersion: 'v2.1.0',
                gpuRequired: true,
                ramGB: 32,
                maxConcurrentTasks: 3,
                costPerHour: 1.50,
                healthScore: 0.95,
            },
            spectra: {
                id: 'spectra',
                name: 'Spectra',
                displayName: 'Spectra - 360° Analyst',
                type: 'multispectral_analyst',
                description: 'Full-spectrum analysis for comprehensive geospatial intelligence.',
                capabilities: ['multispectral', 'hyperspectral', 'change_detection', 'anomaly_detection'],
                modelVersion: 'v2.1.0',
                gpuRequired: true,
                ramGB: 64,
                maxConcurrentTasks: 2,
                costPerHour: 2.00,
                healthScore: 0.92,
            },
            lithos: {
                id: 'lithos',
                name: 'Lithos',
                displayName: 'Lithos - Geology Specialist',
                type: 'geology_specialist',
                description: 'Geological mapping and lithological analysis expert.',
                capabilities: ['lithology', 'structural_geology', 'fault_mapping', 'stratigraphy'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 16,
                maxConcurrentTasks: 4,
                costPerHour: 0.75,
                healthScore: 0.93,
            },
            structura: {
                id: 'structura',
                name: 'Structura',
                displayName: 'Structura - Structural Analysis',
                type: 'structural_analyst',
                description: 'Lineament extraction and structural geology analysis.',
                capabilities: ['lineament_extraction', 'fault_analysis', 'fracture_density', 'structural_trends'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 16,
                maxConcurrentTasks: 4,
                costPerHour: 0.75,
                healthScore: 0.90,
            },
            hydro: {
                id: 'hydro',
                name: 'Hydro',
                displayName: 'Hydro - Groundwater Expert',
                type: 'groundwater_specialist',
                description: 'Groundwater exploration and hydrological modeling specialist.',
                capabilities: ['groundwater', 'aquifer_mapping', 'recharge_estimation', 'watershed_analysis'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 16,
                maxConcurrentTasks: 3,
                costPerHour: 0.80,
                healthScore: 0.88,
            },
            geochem: {
                id: 'geochem',
                name: 'Geochem',
                displayName: 'Geochem - Chemistry Expert',
                type: 'geochemistry_specialist',
                description: 'Geochemical analysis and anomaly detection specialist.',
                capabilities: ['geochemistry', 'anomaly_detection', 'elemental_analysis', 'soil_sampling'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 16,
                maxConcurrentTasks: 2,
                costPerHour: 0.70,
                healthScore: 0.85,
            },
            geophysics: {
                id: 'geophysics',
                name: 'Geophysics',
                displayName: 'Geophysics - Geophysical Analyst',
                type: 'geophysics_specialist',
                description: 'Geophysical data interpretation and modeling specialist.',
                capabilities: ['magnetics', 'gravity', 'resistivity', 'seismic', 'radiometric'],
                modelVersion: 'v2.0.0',
                gpuRequired: true,
                ramGB: 32,
                maxConcurrentTasks: 2,
                costPerHour: 1.25,
                healthScore: 0.87,
            },
            borehole_ai: {
                id: 'borehole_ai',
                name: 'Borehole AI',
                displayName: 'Borehole AI - Drilling Expert',
                type: 'drilling_specialist',
                description: 'Borehole log analysis and drilling optimization specialist.',
                capabilities: ['borehole_logging', 'drill_site_selection', 'core_analysis', 'depth_estimation'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 8,
                maxConcurrentTasks: 5,
                costPerHour: 0.50,
                healthScore: 0.89,
            },
            risk_ai: {
                id: 'risk_ai',
                name: 'Risk AI',
                displayName: 'Risk AI - Risk Assessment',
                type: 'risk_specialist',
                description: 'Comprehensive risk assessment and uncertainty analysis.',
                capabilities: ['risk_assessment', 'uncertainty_analysis', 'sensitivity_analysis', 'scenario_planning'],
                modelVersion: 'v2.0.0',
                gpuRequired: false,
                ramGB: 16,
                maxConcurrentTasks: 3,
                costPerHour: 0.65,
                healthScore: 0.86,
            },
        };

        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        // INITIALIZATION
        // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

        this._initPromise = this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _init() {
        this.bearerToken = this._readBearerToken();
        this.refreshToken = this._readRefreshToken();
        this.csrfToken = this._readCsrfToken();

        if (typeof window !== 'undefined') {
            window.AARAB_CONFIG = Object.freeze({
                AUTH_API_BASE: this.AUTH_API_BASE,
                RESEARCH_API_BASE: this.RESEARCH_API_BASE,
                isAuthenticated: this.isAuthenticated,
                currentUser: this.currentUser,
                TENDER_ZONES: this.TENDER_ZONES,
                DATASETS: this.DATASETS,
                PERSONAS: this.PERSONAS,
            });
            
            window.ARYBIT_CONFIG = Object.freeze({
                TENDER_ZONES: this.TENDER_ZONES,
                DATASETS: this.DATASETS,
                API_CONFIG: this.API_CONFIG,
                UI_CONFIG: this.UI_CONFIG,
                VERSION: this.VERSION,
            });
        }

        console.log('[AppConfig] Initialized');
        return this;
    }

    async ensureReady() {
        return this._initPromise;
    }

    _resetAuth() {
        this.currentUser = null;
        this.csrfToken = null;
        this.isAuthenticated = false;
        this.bearerToken = null;
        this.refreshToken = null;
        this.tokenExpiry = null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TOKEN MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _readBearerToken() {
        if (typeof window === 'undefined') return null;

        const candidates = [
            window.AARAB_ACCESS_TOKEN,
            window.ARYBIT_ACCESS_TOKEN,
            this._getStorageItem(sessionStorage, 'aarab_access_token'),
            this._getStorageItem(sessionStorage, 'access_token'),
            this._getStorageItem(localStorage, 'aarab_access_token'),
            this._getStorageItem(localStorage, 'access_token'),
        ];

        for (const token of candidates) {
            if (typeof token === 'string' && token.trim() !== '') {
                return token.trim();
            }
        }
        return null;
    }

    _readRefreshToken() {
        if (typeof window === 'undefined') return null;
        return this._getStorageItem(localStorage, 'aarab_refresh_token') ||
               this._getStorageItem(sessionStorage, 'aarab_refresh_token');
    }

    _getStorageItem(storage, key) {
        try {
            return storage.getItem(key);
        } catch {
            return null;
        }
    }

    _setStorageItem(storage, key, value) {
        try {
            if (value === null || value === undefined) {
                storage.removeItem(key);
            } else {
                storage.setItem(key, value);
            }
        } catch {
            // Silently fail
        }
    }

    _readCookie(name) {
        if (typeof document === 'undefined' || typeof document.cookie !== 'string') return null;
        const prefix = `${encodeURIComponent(name)}=`;
        const cookie = document.cookie
            .split(';')
            .map(part => part.trim())
            .find(part => part.startsWith(prefix) || part.startsWith(`${name}=`));
        if (!cookie) return null;
        const value = cookie.slice(cookie.indexOf('=') + 1);
        try { return decodeURIComponent(value); } catch { return value; }
    }

    _readCsrfToken() {
        return this._readCookie('XSRF-TOKEN') || this._readCookie('csrf_token');
    }

    captureCsrfFromResponse(response) {
        const token = response?.headers?.get?.('X-CSRF-TOKEN');
        if (typeof token === 'string' && token.trim() !== '') {
            this.csrfToken = token.trim();
        }
    }

    setBearerToken(token, persist = false) {
        this.bearerToken = typeof token === 'string' && token.trim() !== '' ? token.trim() : null;
        if (typeof window === 'undefined') return;

        if (this.bearerToken) {
            this._setStorageItem(sessionStorage, 'aarab_access_token', this.bearerToken);
            if (persist) {
                this._setStorageItem(localStorage, 'aarab_access_token', this.bearerToken);
            }
        } else {
            this._setStorageItem(sessionStorage, 'aarab_access_token', null);
            this._setStorageItem(localStorage, 'aarab_access_token', null);
        }
    }

    setRefreshToken(token) {
        this.refreshToken = token;
        if (typeof window === 'undefined') return;
        if (token) {
            this._setStorageItem(localStorage, 'aarab_refresh_token', token);
        } else {
            this._setStorageItem(localStorage, 'aarab_refresh_token', null);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // AUTH HEADERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    getAuthHeaders(includeCsrf = true) {
        const headers = {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        };

        if (includeCsrf) {
            const csrfToken = this.csrfToken || this._readCsrfToken();
            if (csrfToken) {
                headers['X-CSRF-TOKEN'] = csrfToken;
            }
        }

        const bearerToken = this.bearerToken || this._readBearerToken();
        if (bearerToken) {
            headers['Authorization'] = `Bearer ${bearerToken}`;
        }

        return headers;
    }

    getWorkerAuthContext() {
        return {
            ua: typeof navigator !== 'undefined' ? navigator.userAgent : 'worker',
            authenticated: this.isAuthenticated,
            userId: this.currentUser?.id || null,
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UTILITY METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    getZoneById(id) {
        return this.TENDER_ZONES[id] || null;
    }

    getDatasetById(id) {
        for (const group in this.DATASETS) {
            for (const key in this.DATASETS[group]) {
                if (this.DATASETS[group][key].id === id) {
                    return this.DATASETS[group][key];
                }
            }
        }
        return null;
    }

    getPersonaById(id) {
        return this.PERSONAS[id] || null;
    }

    getAllPersonas() {
        return Object.values(this.PERSONAS);
    }

    getActivePersonas() {
        return Object.values(this.PERSONAS).filter(p => p.healthScore >= 0.80);
    }

    getZonesByCommodity(commodity) {
        const result = [];
        for (const id in this.TENDER_ZONES) {
            if (this.TENDER_ZONES[id].commodity.toLowerCase() === commodity.toLowerCase()) {
                result.push(this.TENDER_ZONES[id]);
            }
        }
        return result;
    }

    getZonesByCounty(county) {
        const result = [];
        for (const id in this.TENDER_ZONES) {
            if (this.TENDER_ZONES[id].county.toLowerCase().includes(county.toLowerCase())) {
                result.push(this.TENDER_ZONES[id]);
            }
        }
        return result;
    }

    getDatasetsByCategory(category) {
        const result = [];
        for (const group in this.DATASETS) {
            for (const key in this.DATASETS[group]) {
                const ds = this.DATASETS[group][key];
                if (ds.category && ds.category.toLowerCase() === category.toLowerCase()) {
                    result.push(ds);
                }
            }
        }
        return result;
    }

    getDatasetsByVertical(vertical) {
        const verticalMap = {
            'minerals': this.MINERALS_DATASETS,
            'groundwater': this.GROUNDWATER_DATASETS,
            'agriculture': this.AGRICULTURE_DATASETS,
            'climate': this.CLIMATE_DATASETS,
            'disaster': this.DISASTER_DATASETS,
            'land_admin': this.LAND_ADMIN_DATASETS,
        };
        return verticalMap[vertical] || null;
    }

    getApiEndpoint(name) {
        return this.API_CONFIG.endpoints[name] || null;
    }

    buildApiUrl(endpoint) {
        if (endpoint.startsWith('http')) return endpoint;
        if (endpoint.startsWith('/')) {
            return `${this.API_CONFIG.baseUrl}${endpoint}`;
        }
        return `${this.API_CONFIG.baseUrl}/${endpoint}`;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TOKEN REFRESH - Production Implementation
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Start automatic token refresh
     */
    startTokenRefresh() {
        this._stopTokenRefresh();
        if (!this.bearerToken) return;

        try {
            const payload = this._decodeJwt(this.bearerToken);
            if (payload && payload.exp) {
                const expiryMs = payload.exp * 1000;
                const now = Date.now();
                const timeUntilExpiry = expiryMs - now;
                const refreshIn = Math.max(0, timeUntilExpiry - this._refreshBuffer);
                
                if (refreshIn > 0) {
                    console.log(`[AppConfig] Token refresh scheduled in ${Math.round(refreshIn / 1000)}s`);
                    this._tokenRefreshTimeout = setTimeout(() => this._refreshToken(), refreshIn);
                } else {
                    console.warn('[AppConfig] Token already expired or near expiry; not auto-refreshing to avoid loops');
                }
            } else {
                console.log('[AppConfig] Cannot decode JWT, using fixed refresh interval (15min)');
                this._tokenRefreshTimeout = setTimeout(() => this._refreshToken(), 15 * 60 * 1000);
            }
        } catch (e) {
            console.warn('[AppConfig] Error starting token refresh.', {
                errorType: e?.name || 'Error',
            });
            this._tokenRefreshTimeout = setTimeout(() => this._refreshToken(), 15 * 60 * 1000);
        }
    }

    /**
     * Stop token refresh timer
     */
    _stopTokenRefresh() {
        if (this._tokenRefreshTimeout) {
            clearTimeout(this._tokenRefreshTimeout);
            this._tokenRefreshTimeout = null;
        }
    }

    /**
     * Refresh the authentication token
     * Returns true if successful, false otherwise
     */
    async _refreshToken() {
        if (!this.refreshToken) {
            console.warn('[AppConfig] No refresh token available');
            return false;
        }

        try {
            const response = await fetch(`${this.AUTH_API_BASE}/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ refresh_token: this.refreshToken }),
            });

            if (!response.ok) {
                console.warn('[AppConfig] Token refresh failed:', response.status);
                return false;
            }

            const data = await response.json();
            const newToken = data.access_token || data.token;
            
            if (newToken) {
                this.setBearerToken(newToken, true);
                // If new refresh token returned, update it
                if (data.refresh_token) {
                    this.setRefreshToken(data.refresh_token);
                }
                console.log('[AppConfig] Token refreshed successfully');
                this.startTokenRefresh(); // Reschedule
                return true;
            }
            
            return false;
        } catch (err) {
            console.warn('[AppConfig] Token refresh error.', {
                errorType: err?.name || 'Error',
            });
            return false;
        }
    }

    /**
     * Decode JWT token to get payload
     */
    _decodeJwt(token) {
        try {
            const parts = token.split('.');
            if (parts.length !== 3) return null;
            return JSON.parse(atob(parts[1]));
        } catch (e) {
            return null;
        }
    }

    /**
     * Check if token is valid
     */
    isTokenValid() {
        if (!this.bearerToken) return false;
        try {
            const payload = this._decodeJwt(this.bearerToken);
            if (payload && payload.exp) {
                return payload.exp * 1000 > Date.now() + 60000; // At least 1 minute remaining
            }
            return true; // Can't decode, assume valid
        } catch {
            return false;
        }
    }

    /**
     * Get token expiry in milliseconds
     */
    getTokenExpiry() {
        if (!this.bearerToken) return 0;
        try {
            const payload = this._decodeJwt(this.bearerToken);
            if (payload && payload.exp) {
                return payload.exp * 1000;
            }
        } catch {}
        return 0;
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(AppConfig);
Telemetry.install();
export const config = new AppConfig();
export { AppConfig };

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AUTO-INITIALIZE FOR BROWSER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if (typeof window !== 'undefined') {
    config.ensureReady().then(() => {
        console.log('[FSQConfig] Configuration ready');
        if (window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent('fsq-config-ready', {
                detail: { authenticated: config.isAuthenticated }
            }));
        }
    }).catch(err => {
        console.warn('[FSQConfig] Config initialization warning.', {
            errorType: err?.name || 'Error',
        });
    });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
