/**
 * @file DataController.js
 * @description Provides Datacontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module DataController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Datacontroller responsibility owned by this module.
 *
 * @exports
 * DataController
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
import { LOG, Toast } from '../core/Utils.js';

/**
 * @description Coordinates the DataController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class DataController {
    /**
     * Initialize the Data Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();

        // State
        this.datasets = {};
        this.selectedDatasets = new Set();
        this.datasetLayers = {};
        this.datasetRequestKeys = new Map();
        this.loadedDatasets = new Map();
        this.verticalGroups = ['Critical Minerals', 'Groundwater Intelligence', 'Agriculture Intelligence', 
                              'Climate Intelligence', 'Disaster Intelligence', 'Land Administration'];

        // UI Elements
        this.elements = {
            container: null,
            counter: null,
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.data('Initializing DataController...');
        this._cacheElements();
        this._loadDatasetsFromConfig();
        this._populateDataSourceSelects();
        this._setupEventListeners();
        LOG.data('DataController initialized');
    }

    _cacheElements() {
        this.elements.container = document.getElementById('dataSourceContainer');
        this.elements.counter = document.getElementById('dataSourceCounter');
    }

    _loadDatasetsFromConfig() {
        // Load datasets from global config
        this.datasets = config.DATASETS || {};

        // Flatten for quick lookup
        this._flattenDatasets();

        LOG.data('Datasets loaded from config', {
            groups: Object.keys(this.datasets).length,
            total: this._getTotalDatasetCount(),
        });
    }

    _flattenDatasets() {
        this._flatDatasets = {};
        for (const group in this.datasets) {
            const groupDatasets = this.datasets[group] || {};
            for (const key in groupDatasets) {
                const ds = groupDatasets[key];
                const id = ds.id || key;
                this._flatDatasets[id] = ds;
            }
        }
    }

    _getTotalDatasetCount() {
        let count = 0;
        for (const group in this.datasets) {
            count += Object.keys(this.datasets[group] || {}).length;
        }
        return count;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI POPULATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _populateDataSourceSelects() {
        const container = this.elements.container;
        if (!container) return;

        let html = '';
        this.selectedDatasets = new Set();

        for (const groupName of this.verticalGroups) {
            const group = this.datasets[groupName];
            if (!group || typeof group !== 'object') continue;

            const groupKeys = Object.keys(group);
            if (groupKeys.length === 0) continue;

            html += `<div class="data-source-group">
                <div class="data-source-group-title">${groupName}</div>
                <div class="data-source-items">`;

            for (const key in group) {
                const dataset = group[key];
                const datasetId = dataset.id || key;
                const datasetLabel = dataset.label || dataset.name || datasetId;

                const isSatellite = this._isSatelliteDataset(dataset);
                const hasProviderRoute = isSatellite
                    || datasetId === 'geological_maps'
                    || datasetId === 'boreholes'
                    || dataset.category === 'Geophysics';
                if (!hasProviderRoute) continue;

                html += `
                    <div class="data-source-item" data-dataset-id="${datasetId}" data-is-satellite="${isSatellite}">
                        <input type="checkbox" id="ds-${datasetId}" name="datasources" value="${datasetId}">
                        <label for="ds-${datasetId}" title="${dataset.description || datasetLabel}">
                            ${datasetLabel}
                            <span class="data-source-resolution">${dataset.resolution || ''}</span>
                        </label>
                    </div>
                `;
            }
            html += `</div></div>`;
        }

        container.innerHTML = html;

        const contextNotice = document.createElement('p');
        contextNotice.className = 'mercury-notice data-source-context-note';
        contextNotice.setAttribute('role', 'note');
        contextNotice.textContent = config.MERCURY_CONTEXT.explorerNotice;
        container.insertBefore(contextNotice, container.firstChild);

        // Add counter
        const counter = document.createElement('div');
        counter.className = 'data-source-counter';
        counter.id = 'dataSourceCounter';
        counter.textContent = '0 datasets selected';
        container.appendChild(counter);
        this.elements.counter = counter;

        // Add event listeners to checkboxes
        container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', () => this._updateDataSourceCounter());
        });

        // Add actions
        const actions = document.createElement('div');
        actions.className = 'data-source-actions';
        actions.innerHTML = `
            <button class="btn btn-secondary btn-sm" id="selectAllDataSources">Select All</button>
            <button class="btn btn-secondary btn-sm" id="clearAllDataSources">Clear All</button>
        `;
        container.appendChild(actions);

        // Action handlers
        document.getElementById('selectAllDataSources')?.addEventListener('click', () => {
            container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = true;
                this.selectedDatasets.add(cb.value);
            });
            this._updateDataSourceCounter();
            this.events.emit('data:select:all');
        });

        document.getElementById('clearAllDataSources')?.addEventListener('click', () => {
            container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
                this.selectedDatasets.delete(cb.value);
            });
            this._updateDataSourceCounter();
            this.events.emit('data:clear:all');
        });

        LOG.data('Data source selects populated', {
            total: container.querySelectorAll('input[type="checkbox"]').length,
            preSelected: 0,
        });
    }

    _updateDataSourceCounter() {
        const container = this.elements.container;
        if (!container) return;

        const checked = container.querySelectorAll('input[type="checkbox"]:checked').length;
        const total = container.querySelectorAll('input[type="checkbox"]').length;

        this.selectedDatasets = new Set();
        container.querySelectorAll('input[type="checkbox"]:checked').forEach(cb => {
            this.selectedDatasets.add(cb.value);
        });

        if (this.elements.counter) {
            this.elements.counter.textContent = `${checked} of ${total} datasets selected`;
        }

        this.events.emit('data:selection:changed', {
            selected: Array.from(this.selectedDatasets),
            count: checked,
            total,
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DATASET CLASSIFICATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _isSatelliteDataset(dataset) {
        const satelliteIds = ['sentinel_2a', 'landsat_ot_c2_l2', 'landsat_etm_c2_l2', 
                             'aster_l1t', 'modis_mcd43a4_v061', 'sentinel_1_grd'];
        
        if (satelliteIds.includes(dataset.id)) return true;
        
        const categories = ['Optical', 'Radar', 'Optical Satellite'];
        if (dataset.category && categories.includes(dataset.category)) return true;
        
        return false;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DATASET OPERATIONS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get all available datasets
     * @returns {Object} All datasets grouped by category
     */
    getDatasets() {
        return this.datasets;
    }

    /**
     * Get a specific dataset by ID
     * @param {string} id - Dataset ID
     * @returns {Object|null} Dataset object or null if not found
     */
    getDataset(id) {
        return this._flatDatasets[id] || null;
    }

    /**
     * Get selected dataset IDs
     * @returns {string[]} Array of selected dataset IDs
     */
    getSelectedDatasets() {
        return Array.from(this.selectedDatasets);
    }

    /**
     * Get datasets by vertical/group
     * @param {string} vertical - Vertical name
     * @returns {Object} Datasets in the vertical
     */
    getDatasetsByVertical(vertical) {
        const verticalMap = {
            'minerals': config.MINERALS_DATASETS,
            'groundwater': config.GROUNDWATER_DATASETS,
            'agriculture': config.AGRICULTURE_DATASETS,
            'climate': config.CLIMATE_DATASETS,
            'disaster': config.DISASTER_DATASETS,
            'land_admin': config.LAND_ADMIN_DATASETS,
        };
        return verticalMap[vertical] || null;
    }

    /**
     * Get datasets by category
     * @param {string} category - Category name
     * @returns {Object[]} Array of datasets in the category
     */
    getDatasetsByCategory(category) {
        const result = [];
        for (const id in this._flatDatasets) {
            const ds = this._flatDatasets[id];
            if (ds.category && ds.category.toLowerCase() === category.toLowerCase()) {
                result.push(ds);
            }
        }
        return result;
    }

    /**
     * Get satellite datasets
     * @returns {Object[]} Array of satellite datasets
     */
    getSatelliteDatasets() {
        const result = [];
        for (const id in this._flatDatasets) {
            const ds = this._flatDatasets[id];
            if (this._isSatelliteDataset(ds)) {
                result.push(ds);
            }
        }
        return result;
    }

    /**
     * Select datasets by IDs
     * @param {string[]} ids - Dataset IDs to select
     */
    selectDatasets(ids) {
        const container = this.elements.container;
        if (!container) return;

        container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = ids.includes(cb.value);
            if (cb.checked) {
                this.selectedDatasets.add(cb.value);
            } else {
                this.selectedDatasets.delete(cb.value);
            }
        });

        this._updateDataSourceCounter();
        this.events.emit('data:selected', { ids });
        LOG.data('Datasets selected', { ids });
    }

    /**
     * Select all datasets
     */
    selectAll() {
        const container = this.elements.container;
        if (!container) return;

        container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = true;
            this.selectedDatasets.add(cb.value);
        });

        this._updateDataSourceCounter();
        this.events.emit('data:select:all');
    }

    /**
     * Clear all dataset selections
     */
    clearAll() {
        const container = this.elements.container;
        if (!container) return;

        container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
            this.selectedDatasets.delete(cb.value);
        });

        this._updateDataSourceCounter();
        this.events.emit('data:clear:all');
    }

    /**
     * Load a dataset layer onto the map
     * @param {string} datasetId - Dataset ID
     * @param {Object} options - Loading options
     * @returns {Promise<Object>} The loaded dataset layer
     */
    async loadDatasetLayer(datasetId, options = {}) {
        const dataset = this.getDataset(datasetId);
        if (!dataset) {
            throw new Error(`Dataset ${datasetId} is not present in the configured provider registry.`);
        }

        LOG.data('Loading dataset layer', { datasetId, label: dataset.label });

        try {
            const bbox = this._validatedBbox(options.bbox);
            const requestKey = JSON.stringify({
                bbox,
                dateFrom: options.dateFrom || null,
                dateTo: options.dateTo || null,
                cloudCover: options.cloudCover ?? null,
                methods: dataset.methods || [],
            });

            // Check if already loaded
            if (
                this.datasetLayers[datasetId]
                && this.datasetRequestKeys.get(datasetId) === requestKey
            ) {
                LOG.data('Dataset already loaded', { datasetId });
                return this.datasetLayers[datasetId];
            }

            // Emit load event
            this.events.emit('data:layer:loading', { datasetId, dataset });

            const result = this._isSatelliteDataset(dataset)
                ? await this._loadSatelliteDataset(dataset, options)
                : await this._loadProviderDataset(dataset, options);
            if (!result || typeof result !== 'object') {
                throw new Error(`Provider returned no usable data for dataset ${datasetId}.`);
            }
            this.datasetLayers[datasetId] = result;
            this.datasetRequestKeys.set(datasetId, requestKey);
            this.loadedDatasets.set(datasetId, {
                dataset,
                layer: result,
                loadedAt: new Date().toISOString(),
            });
            this.events.emit('data:layer:loaded', { datasetId, result });
            return result;

        } catch (err) {
            LOG.error('DATA', 'Failed to load dataset layer', { error: err.message });
            this.events.emit('data:layer:error', { datasetId, error: err.message });
            throw err;
        }
    }

    async _loadSatelliteDataset(dataset, options) {
        const bbox = this._validatedBbox(options.bbox);
        if (!this.api) throw new Error('Satellite data requires the authenticated Gateway API client.');

        const dateFrom = options.dateFrom || null;
        const dateTo = options.dateTo || null;
        const cloudCover = Number.isFinite(Number(options.cloudCover)) ? Number(options.cloudCover) : 30;
        const collections = Array.isArray(dataset.collections) && dataset.collections.length
            ? dataset.collections
            : [dataset.id];
        const response = await this.api.post('/stac/search', {
            bbox,
            datetime: dateFrom && dateTo ? `${dateFrom}/${dateTo}` : null,
            collections,
            limit: 10,
            query: { 'eo:cloud_cover': { lt: cloudCover } },
        });

        return this._unwrapProviderResponse(response);
    }

    async _loadProviderDataset(dataset, options) {
        const endpoint = dataset.id === 'geological_maps'
            ? config.API_CONFIG.endpoints.geospatialGeological
            : dataset.id === 'boreholes'
                ? config.API_CONFIG.endpoints.geospatialBorehole
                : dataset.id === 'geophysics' || dataset.category === 'Geophysics'
                    ? config.API_CONFIG.endpoints.geospatialGeophysical
                    : null;
        if (!endpoint) {
            throw new Error(`No live Gateway provider endpoint is configured for dataset ${dataset.id}.`);
        }

        const bbox = this._validatedBbox(options.bbox);
        if (!this.api) throw new Error(`Dataset ${dataset.id} requires the authenticated Gateway API client.`);

        const query = new URLSearchParams();
        bbox.forEach((coordinate) => query.append('bbox[]', String(coordinate)));
        query.set('dataset', dataset.id);
        if (options.dateFrom) query.set('date_from', options.dateFrom);
        if (options.dateTo) query.set('date_to', options.dateTo);
        if (Array.isArray(dataset.methods) && dataset.methods.length) {
            dataset.methods.forEach((method) => query.append('methods[]', method));
        }

        const response = await this.api.get(`${endpoint}?${query.toString()}`);
        return this._unwrapProviderResponse(response);
    }

    _validatedBbox(bbox) {
        if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(Number.isFinite)) {
            throw new TypeError('A numeric [west, south, east, north] bounding box is required.');
        }
        const [west, south, east, north] = bbox;
        if (
            west < -180 || east > 180 || south < -90 || north > 90
            || west >= east || south >= north
        ) {
            throw new RangeError('Bounding box must be valid WGS84 bounds with west/south less than east/north.');
        }
        return bbox;
    }

    _unwrapProviderResponse(response) {
        if (response?.success === false || response?.error) {
            const message = typeof response.error === 'string'
                ? response.error
                : response.error?.message;
            throw new Error(message || 'The provider request failed.');
        }
        const data = response?.data ?? response;
        if (!data || typeof data !== 'object') {
            throw new Error('Provider response did not contain usable data.');
        }
        return data;
    }

    /**
     * Remove a dataset layer from the map
     * @param {string} datasetId - Dataset ID
     * @returns {boolean} True if removed, false if not found
     */
    removeDatasetLayer(datasetId) {
        if (this.datasetLayers[datasetId]) {
            delete this.datasetLayers[datasetId];
            this.datasetRequestKeys.delete(datasetId);
            this.loadedDatasets.delete(datasetId);
            this.events.emit('data:layer:removed', { datasetId });
            LOG.data('Dataset layer removed', { datasetId });
            return true;
        }
        return false;
    }

    /**
     * Toggle a dataset layer on/off
     * @param {string} datasetId - Dataset ID
     * @param {Object} options - Toggle options
     * @returns {Promise<boolean>} True if loaded, false if removed
     */
    async toggleDatasetLayer(datasetId, options = {}) {
        if (this.datasetLayers[datasetId]) {
            this.removeDatasetLayer(datasetId);
            return false;
        } else {
            await this.loadDatasetLayer(datasetId, options);
            return true;
        }
    }

    /**
     * Get loaded dataset layers
     * @returns {Object} Map of dataset ID to layer
     */
    getLoadedLayers() {
        return this.datasetLayers;
    }

    /**
     * Get all loaded datasets with metadata
     * @returns {Map} Map of dataset ID to dataset metadata
     */
    getLoadedDatasets() {
        return this.loadedDatasets;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Listen for dataset selection changes
        this.events.on('composer:response', (data) => {
            this._handleAIResponse(data);
        });

        // Listen for vertical changes
        this.events.on('data:vertical:change', (vertical) => {
            this._handleVerticalChange(vertical);
        });

        LOG.data('Event listeners attached');
    }

    _handleAIResponse(data) {
        // Parse AI response for dataset commands
        const response = data.response || '';
        const loadMatch = response.match(/load\s+(?:dataset|layer)\s+([\w-]+)/i);
        if (loadMatch) {
            const datasetId = loadMatch[1];
            const dataset = this.getDataset(datasetId);
            if (dataset) {
                this.selectDatasets([datasetId]);
                Toast.show(`Dataset selected: ${dataset.label}`, 'info');
            }
        }

        const searchMatch = response.match(/search\s+(?:for\s+)?([^.]+)/i);
        if (searchMatch) {
            const query = searchMatch[1].trim();
            this.events.emit('data:search:requested', { query });
        }
    }

    _handleVerticalChange(vertical) {
        LOG.data('Vertical changed', { vertical });
        this.selectAll();
        // Filter datasets by vertical
        const datasets = this.getDatasetsByVertical(vertical);
        if (datasets) {
            const ids = Object.keys(datasets);
            this.selectDatasets(ids);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PUBLIC UTILITY METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get dataset capabilities
     * @param {string} datasetId - Dataset ID
     * @returns {Object} Dataset capabilities
     */
    getDatasetCapabilities(datasetId) {
        const dataset = this.getDataset(datasetId);
        if (!dataset) return null;

        return {
            id: dataset.id,
            name: dataset.name,
            label: dataset.label,
            resolution: dataset.resolution,
            provider: dataset.provider,
            category: dataset.category,
            capabilities: dataset.use || dataset.applications || dataset.purpose || [],
            description: dataset.description,
        };
    }

    /**
     * Search datasets by keyword
     * @param {string} keyword - Search keyword
     * @returns {Object[]} Matching datasets
     */
    searchDatasets(keyword) {
        const results = [];
        const search = keyword.toLowerCase().trim();

        for (const id in this._flatDatasets) {
            const ds = this._flatDatasets[id];
            const searchable = [
                ds.id, ds.name, ds.label, ds.description, ds.provider,
                ...(ds.use || []), ...(ds.applications || []), ...(ds.purpose || [])
            ].join(' ').toLowerCase();

            if (searchable.includes(search)) {
                results.push(ds);
            }
        }

        return results;
    }

    /**
     * Get datasets for a specific commodity
     * @param {string} commodity - Commodity name
     * @returns {Object[]} Datasets suitable for the commodity
     */
    getDatasetsForCommodity(commodity) {
        const commodityMap = {
            'coltan': ['sentinel_2a', 'landsat_ot_c2_l2', 'aster_l1t', 'dem_30m'],
            'copper': ['sentinel_2a', 'landsat_ot_c2_l2', 'aster_l1t', 'dem_30m', 'geological_maps'],
            'ree': ['sentinel_2a', 'aster_l1t', 'landsat_ot_c2_l2', 'dem_30m', 'geological_maps'],
            'niobium': ['sentinel_2a', 'aster_l1t', 'landsat_ot_c2_l2', 'dem_30m'],
            'manganese': ['sentinel_2a', 'landsat_ot_c2_l2', 'aster_l1t', 'dem_30m'],
            'chromite': ['sentinel_2a', 'landsat_ot_c2_l2', 'aster_l1t', 'dem_30m', 'geological_maps'],
            'gold': ['sentinel_2a', 'landsat_ot_c2_l2', 'aster_l1t', 'dem_30m', 'geological_maps'],
            'groundwater': ['dem_30m', 'sentinel_1_grd', 'chirps', 'soilgrids', 'jrc_gsw', 'geological_maps', 'boreholes'],
        };

        const key = commodity.toLowerCase();
        const ids = commodityMap[key] || ['sentinel_2a', 'landsat_ot_c2_l2', 'dem_30m'];
        return ids.map(id => this.getDataset(id)).filter(ds => ds !== null);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.datasetLayers = {};
        this.loadedDatasets.clear();
        this.selectedDatasets.clear();
        this._flatDatasets = {};

        LOG.data('DataController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(DataController);
export default DataController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
