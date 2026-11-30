/**
 * @file STACService.js
 * @description Provides Stacservice behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module STACService
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Stacservice responsibility owned by this module.
 *
 * @exports
 * STACService
 *
 * @dependencies
 * - ../core/Telemetry.js
 * - ../core/FSQConfig.js
 * - ../core/FSQEventBus.js
 * - ../core/Utils.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from '../core/Telemetry.js';
import { config } from '../core/FSQConfig.js';
import { FSQEventBus } from '../core/FSQEventBus.js';
import { LOG, Toast, formatISO, safeFloat, safeInt } from '../core/Utils.js';

/**
 * @description Coordinates the STACService browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class STACService {
    /**
     * Initialize the STAC Service
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     * @param {string} options.baseUrl - STAC API base URL
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();
        this.baseUrl = options.baseUrl || config.STAC_API_BASE || 'https://asi-geoaltersense-mercury-gateway-node-api.arybit.co.ke/geoaltersense/stac';

        // State
        this.state = {
            collections: [],
            items: [],
            searchHistory: [],
            isSearching: false,
            lastSearch: null,
            cache: new Map(),
            availableDatasets: [],
            catalogSource: 'uninitialized',
            catalogError: null,
        };

        // STAC collection mappings
        this.COLLECTION_MAP = {
            'sentinel_2a': 'COPERNICUS/S2_SR_HARMONIZED',
            'landsat_ot_c2_l2': 'LANDSAT/LC08/C02/T1_L2',
            'landsat_etm_c2_l2': 'LANDSAT/LE07/C02/T1_L2',
            'aster_l1t': 'ASTER/AST_L1T',
            'modis_mcd43a4_v061': 'MODIS/061/MCD43A4',
            'sentinel_1_grd': 'COPERNICUS/S1_GRD',
            'dem_30m': 'COPERNICUS/DEM/GLO30',
        };

        // Dataset ID to STAC collection mapping
        this.DATASET_TO_COLLECTION = {};

        // Initialize mappings
        for (const [dsId, collectionId] of Object.entries(this.COLLECTION_MAP)) {
            this.DATASET_TO_COLLECTION[dsId] = collectionId;
        }

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.stac('Initializing STACService...');
        this._setupEventListeners();
        this._loadCollections();
        LOG.stac('STACService initialized', {
            baseUrl: this.baseUrl,
            collections: this.state.collections.length,
        });
    }

    _setupEventListeners() {
        this.events.on('mission:search:requested', () => {
            this.events.emit('stac:search:requested');
        });

        this.events.on('map:bbox:updated', (data) => {
            if (data.bbox) {
                this.state.lastSearch = {
                    bbox: data.bbox,
                    timestamp: new Date().toISOString(),
                };
            }
        });

        LOG.stac('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // COLLECTIONS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Load available collections from STAC API
     * @param {Object} options - Load options
     * @returns {Promise<Array>} Collection list
     */
    async _loadCollections() {
        try {
            if (!this.api) throw new Error('Authenticated Gateway API client is unavailable.');
            const response = await this.api.get('/stac/collections', { _skipRetry: true });
            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway STAC catalog request failed.');
            }
            const collections = Array.isArray(response?.collections)
                ? response.collections
                : Array.isArray(response?.data?.collections)
                    ? response.data.collections
                    : [];

            this.state.catalogSource = 'gateway';
            this.state.catalogError = null;
            this.state.collections = collections
                .filter((collection) => collection && typeof collection.id === 'string')
                .map((collection) => ({
                    ...collection,
                    title: collection.title || collection.id,
                    catalogSource: 'gateway',
                    availabilityConfirmed: false,
                }));
            this.state.availableDatasets = this.state.collections.map((collection) => ({
                id: collection.id,
                title: collection.title,
                description: collection.description,
                provider: collection.provider,
                type: collection.type,
                resolution: collection.resolution,
                catalogSource: 'gateway',
                availabilityConfirmed: false,
            }));

            LOG.stac('Collections loaded from Gateway', { count: this.state.collections.length });
            return this.state.collections;

        } catch (err) {
            this.state.catalogSource = 'unavailable';
            this.state.catalogError = err.message;
            this.state.collections = [];
            this.state.availableDatasets = [];
            LOG.warn('STAC', 'Gateway catalog unavailable', { error: err.message });
            this.events.emit('stac:catalog:error', { error: err.message });
            return [];
        }
    }

    /**
     * Get all available collections
     * @param {Object} filters - Filter criteria
     * @returns {Array} Collection list
     */
    getCollections(filters = {}) {
        let collections = this.state.collections;

        if (filters.type) {
            collections = collections.filter(c => c.type === filters.type);
        }
        if (filters.provider) {
            collections = collections.filter(c => c.provider === filters.provider);
        }
        if (filters.search) {
            const query = filters.search.toLowerCase();
            collections = collections.filter(c => 
                c.title.toLowerCase().includes(query) ||
                c.id.toLowerCase().includes(query) ||
                c.description?.toLowerCase().includes(query)
            );
        }

        return collections;
    }

    /**
     * Get a collection by ID
     * @param {string} collectionId - Collection ID
     * @returns {Object|null} Collection or null
     */
    getCollection(collectionId) {
        return this.state.collections.find(c => c.id === collectionId) ||
               null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SEARCH
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Search STAC catalog for items
     * @param {Object} params - Search parameters
     * @param {Array} params.bbox - Bounding box [W, S, E, N]
     * @param {string} params.datetime - Date range (ISO format or `{start}/{end}`)
     * @param {string|Array} params.collections - Collection ID(s)
     * @param {number} params.limit - Max results
     * @param {Object} params.query - Additional query parameters
     * @param {Object} params.sortby - Sort criteria
     * @param {number} params.offset - Result offset
     * @param {Object} params.intersects - GeoJSON geometry for spatial filter
     * @returns {Promise<Object>} Search results
     */
    async search(params = {}) {
        if (this.state.isSearching) {
            LOG.stac('Search already in progress');
            throw new Error('Search already in progress');
        }

        LOG.stac('Searching STAC catalog', {
            collections: params.collections,
            bbox: params.bbox,
            datetime: params.datetime,
        });

        this.state.isSearching = true;

        try {
            // Build search parameters
            const searchParams = this._buildSearchParams(params);

            // Check cache
            const cacheKey = JSON.stringify(searchParams);
            if (this.state.cache.has(cacheKey) && !params._skipCache) {
                LOG.stac('Cache hit for search', { cacheKey: cacheKey.slice(0, 50) });
                this.state.isSearching = false;
                return this.state.cache.get(cacheKey);
            }

            // Execute search
            let results;

            if (!this.api) {
                throw new Error('STAC search requires the authenticated Gateway API client.');
            }
            results = await this.api.post('/stac/search', searchParams);

            // Process results
            const processed = this._processSearchResults(results);

            // Cache results
            if (processed.items && processed.items.length > 0) {
                this.state.cache.set(cacheKey, processed);
            }

            // Update state
            this.state.items = processed.items || [];
            this.state.searchHistory.push({
                params: searchParams,
                results: processed,
                timestamp: new Date().toISOString(),
            });

            // Emit event
            this.events.emit('stac:search:complete', {
                results: processed,
                params: searchParams,
            });

            LOG.stac('Search complete', { 
                found: processed.matched || processed.items?.length || 0,
                returned: processed.items?.length || 0,
            });

            this.state.isSearching = false;
            return processed;

        } catch (err) {
            LOG.error('STAC', 'Search failed', { error: err.message });
            this.state.isSearching = false;
            this.events.emit('stac:search:error', { error: err.message });
            throw err;
        }
    }

    /**
     * Search for a specific dataset
     * @param {string} datasetId - Dataset ID
     * @param {Object} params - Search parameters
     * @returns {Promise<Object>} Search results
     */
    async searchDataset(datasetId, params = {}) {
        const collectionId = this.DATASET_TO_COLLECTION[datasetId];
        if (!collectionId) {
            throw new Error(`No STAC collection found for dataset: ${datasetId}`);
        }

        return this.search({
            ...params,
            collections: [collectionId],
        });
    }

    _buildSearchParams(params) {
        const searchParams = {
            limit: params.limit || 25,
            offset: params.offset || 0,
        };

        // BBOX
        if (params.bbox) {
            searchParams.bbox = params.bbox;
        }

        // Collections
        if (params.collections) {
            searchParams.collections = Array.isArray(params.collections) ? 
                params.collections : [params.collections];
        }

        // DateTime
        if (params.datetime) {
            searchParams.datetime = params.datetime;
        }

        // Query
        if (params.query) {
            searchParams.query = params.query;
        }

        // Sort
        if (params.sortby) {
            searchParams.sortby = params.sortby;
        }

        // Intersects
        if (params.intersects) {
            searchParams.intersects = params.intersects;
        }

        return searchParams;
    }

    _processSearchResults(results) {
        const features = results.features || results.items || [];
        const items = features.map(feature => this._parseSTACItem(feature));

        return {
            type: results.type || 'FeatureCollection',
            features: items,
            items: items,
            matched: results.matched || results.total || items.length,
            total: results.total || items.length,
            links: results.links || [],
            timestamp: new Date().toISOString(),
            catalogSource: this.state.catalogSource,
            dataStatus: 'catalog_search_only_not_environmental_or_health_validation',
        };
    }

    _parseSTACItem(feature) {
        const props = feature.properties || {};

        // Extract common fields
        const datetime = props.datetime || props.acquisitionDate || null;
        const cloudCover = props['eo:cloud_cover'] !== undefined ? 
            props['eo:cloud_cover'] : props.cloudCover;

        // Parse geometry
        let geometry = null;
        if (feature.geometry) {
            geometry = feature.geometry;
        } else if (feature.bbox) {
            geometry = {
                type: 'Polygon',
                coordinates: [[
                    [feature.bbox[0], feature.bbox[1]],
                    [feature.bbox[2], feature.bbox[1]],
                    [feature.bbox[2], feature.bbox[3]],
                    [feature.bbox[0], feature.bbox[3]],
                    [feature.bbox[0], feature.bbox[1]],
                ]],
            };
        }

        // Extract assets
        const assets = {};
        if (feature.assets) {
            for (const [key, asset] of Object.entries(feature.assets)) {
                assets[key] = {
                    href: asset.href,
                    title: asset.title || key,
                    type: asset.type || 'application/octet-stream',
                    roles: asset.roles || [],
                    description: asset.description || '',
                };
            }
        }

        return {
            id: feature.id || props.id || null,
            type: 'Feature',
            geometry: geometry,
            bbox: feature.bbox || null,
            properties: props,
            datetime: datetime,
            cloudCover: cloudCover,
            assets: assets,
            collection: props.collection || feature.collection || null,
            links: feature.links || [],
            title: props.title || feature.title || `Scene ${feature.id?.slice(0, 8)}`,
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // ITEM OPERATIONS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get a specific STAC item by ID
     * @param {string} itemId - Item ID
     * @param {string} collectionId - Collection ID
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} STAC item
     */
    async getItem(itemId, collectionId = null, options = {}) {
        LOG.stac('Getting STAC item', { itemId, collectionId });

        try {
            let item;

            if (this.api) {
                const url = collectionId ? 
                    `/stac/collections/${collectionId}/items/${itemId}` :
                    `/stac/items/${itemId}`;
                item = await this.api.get(url);
            } else {
                throw new Error('STAC item lookup requires the authenticated Gateway API client.');
            }

            return this._parseSTACItem(item);

        } catch (err) {
            LOG.error('STAC', 'Failed to get item', { error: err.message });
            throw err;
        }
    }

    /**
     * Get assets for a STAC item
     * @param {string} itemId - Item ID
     * @param {string} collectionId - Collection ID
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} Asset list
     */
    async getItemAssets(itemId, collectionId = null, options = {}) {
        const item = await this.getItem(itemId, collectionId, options);
        return item.assets || {};
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // QUERY BUILDERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Build a query for mineral exploration
     * @param {Object} params - Query parameters
     * @param {Array} params.bbox - Bounding box
     * @param {string} params.dateFrom - Start date
     * @param {string} params.dateTo - End date
     * @param {number} params.maxCloudCover - Maximum cloud cover
     * @param {string} params.dataset - Dataset ID
     * @param {number} params.limit - Max results
     * @returns {Object} Search parameters
     */
    buildMineralQuery(params = {}) {
        const {
            bbox = null,
            dateFrom = null,
            dateTo = null,
            maxCloudCover = 30,
            dataset = 'sentinel_2a',
            limit = 25,
        } = params;

        const collection = this.DATASET_TO_COLLECTION[dataset] || 'COPERNICUS/S2_SR_HARMONIZED';

        const query = {
            collections: [collection],
            limit: limit,
            query: {},
        };

        if (bbox) {
            query.bbox = bbox;
        }

        if (dateFrom && dateTo) {
            query.datetime = `${dateFrom}/${dateTo}`;
        } else if (dateFrom) {
            query.datetime = `${dateFrom}/..`;
        } else if (dateTo) {
            query.datetime = `../${dateTo}`;
        }

        if (maxCloudCover !== undefined) {
            query.query['eo:cloud_cover'] = { lt: maxCloudCover };
        }

        return query;
    }

    /**
     * Build a query for groundwater exploration
     * @param {Object} params - Query parameters
     * @returns {Object} Search parameters
     */
    buildGroundwaterQuery(params = {}) {
        const {
            bbox = null,
            dateFrom = null,
            dateTo = null,
            limit = 25,
        } = params;

        const query = {
            collections: ['COPERNICUS/S1_GRD', 'COPERNICUS/S2_SR_HARMONIZED'],
            limit: limit,
        };

        if (bbox) {
            query.bbox = bbox;
        }

        if (dateFrom && dateTo) {
            query.datetime = `${dateFrom}/${dateTo}`;
        }

        return query;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UTILITY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get STAC collection ID for a dataset
     * @param {string} datasetId - Dataset ID
     * @returns {string|null} Collection ID or null
     */
    getCollectionForDataset(datasetId) {
        return this.DATASET_TO_COLLECTION[datasetId] || null;
    }

    /**
     * Get dataset ID for a STAC collection
     * @param {string} collectionId - Collection ID
     * @returns {string|null} Dataset ID or null
     */
    getDatasetForCollection(collectionId) {
        for (const [dsId, colId] of Object.entries(this.DATASET_TO_COLLECTION)) {
            if (colId === collectionId) {
                return dsId;
            }
        }
        return null;
    }

    /**
     * Format a STAC datetime string
     * @param {string} datetime - ISO datetime or range
     * @returns {string} Formatted string
     */
    formatDatetime(datetime) {
        if (!datetime) return 'Unknown';
        if (datetime.includes('/')) {
            const [start, end] = datetime.split('/');
            const startDate = start ? new Date(start).toLocaleDateString() : 'Any';
            const endDate = end ? new Date(end).toLocaleDateString() : 'Any';
            return `${startDate} → ${endDate}`;
        }
        return new Date(datetime).toLocaleString();
    }

    /**
     * Get available bands for a collection
     * @param {string} collectionId - Collection ID
     * @returns {Array} Band list
     */
    getCollectionBands(collectionId) {
        const collection = this.getCollection(collectionId);
        return collection?.bands || [];
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.state.isSearching = false;
        this.state.items = [];
        this.state.searchHistory = [];
        this.state.cache.clear();
        LOG.stac('STACService destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(STACService);
export default STACService;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
