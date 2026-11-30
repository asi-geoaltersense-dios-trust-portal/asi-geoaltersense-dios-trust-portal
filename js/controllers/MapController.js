/**
 * @file MapController.js
 * @description Provides Mapcontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module MapController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Mapcontroller responsibility owned by this module.
 *
 * @exports
 * MapController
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
 * @description Coordinates the MapController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class MapController {
    /**
     * Initialize the Map Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();

        // Map state
        this.map = null;
        this.layerControl = null;
        this.bboxLayer = null;
        this.drawing = false;
        this.drawStart = null;
        this.activeMarkers = [];
        this.generatedLayers = [];
        this.datasetLayers = {};
        this.geojsonLayer = null;
        this.sceneMarkers = [];

        // UI Elements
        this.elements = {
            map: null,
            bboxHud: null,
            coordDisplay: null,
            zoomDisplay: null,
            drawHint: null,
            imgPanel: null,
            imgPreview: null,
            imgTitle: null,
            imgMeta: null,
            closeBtn: null,
            exportBtn: null,
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.geospatial('Initializing MapController...');
        this._cacheElements();
        this._initMap();
        this._setupEventListeners();
        LOG.geospatial('MapController initialized');
    }

    _cacheElements() {
        this.elements.map = document.getElementById('map');
        this.elements.bboxHud = document.getElementById('bboxHud');
        this.elements.coordDisplay = document.getElementById('coordDisplay');
        this.elements.zoomDisplay = document.getElementById('zoomDisplay');
        this.elements.drawHint = document.getElementById('drawHint');
        this.elements.imgPanel = document.getElementById('imgPanel');
        this.elements.imgPreview = document.getElementById('imgPreview');
        this.elements.imgTitle = document.getElementById('imgTitle');
        this.elements.imgMeta = document.getElementById('imgMeta');
        this.elements.closeBtn = document.querySelector('.close-btn');
        this.elements.exportBtn = document.getElementById('exportBtn');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MAP INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initMap() {
        LOG.geospatial('Initializing Leaflet map...');

        if (typeof L === 'undefined') {
            LOG.error('GEOSPATIAL', 'Leaflet library not loaded');
            Toast.show('Map library not loaded. Please check your connection.', 'bad');
            return;
        }

        if (!this.elements.map) {
            LOG.error('GEOSPATIAL', 'Map container not found');
            return;
        }

        try {
            // Create map
            this.map = L.map('map', {
                zoomControl: true,
                attributionControl: true,
                fadeAnimation: true,
                zoomAnimation: true,
                markerZoomAnimation: true,
                center: config.UI_CONFIG.mapDefaults.center,
                zoom: config.UI_CONFIG.mapDefaults.zoom,
            });

            // --- FIX: Force container height ---
            const mapContainer = document.getElementById('map');
            if (mapContainer) {
                mapContainer.style.height = '100%';
                mapContainer.style.width = '100%';
                mapContainer.style.minHeight = '300px';
            }

            // --- FIX: Also invalidate on window resize ---
            const resizeHandler = () => {
                if (this.map) {
                    this.map.invalidateSize();
                }
            };
            window.addEventListener('resize', resizeHandler);
            this._resizeHandler = resizeHandler;

            // Base layers
            const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: config.UI_CONFIG.mapDefaults.maxZoom,
            });

            const satelliteLayer = L.tileLayer(
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
                    attribution: '© Esri',
                    maxZoom: 19,
                }
            );

            const terrainLayer = L.tileLayer(
                'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
                    attribution: '© OpenTopoMap',
                    maxZoom: 17,
                }
            );

            // Layer control
            this.layerControl = L.control.layers({
                'OpenStreetMap': osmLayer,
                'Satellite': satelliteLayer,
                'Terrain': terrainLayer,
            }, {}, { collapsed: false }).addTo(this.map);

            // Add base layer
            osmLayer.addTo(this.map);

            // Map events
            this.map.on('mousemove', (e) => this._onMouseMove(e));
            this.map.on('zoomend', () => this._onZoomEnd());
            this.map.on('moveend', () => this._onMoveEnd());

            // --- FIX: Invalidate size after a short delay ---
            setTimeout(() => {
                if (this.map) {
                    this.map.invalidateSize();
                    LOG.geospatial('Map size invalidated');
                }
            }, 100);

            // --- FIX: Additional invalidate after layout ---
            requestAnimationFrame(() => {
                if (this.map) {
                    this.map.invalidateSize();
                }
            });

            // --- FIX: Ensure map renders when container becomes visible ---
            if (this.elements.map) {
                // Force a render check
                const checkVisibility = () => {
                    const rect = this.elements.map.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0) {
                        this.map.invalidateSize();
                        LOG.geospatial('Map rendered after visibility check');
                        return true;
                    }
                    return false;
                };
                
                // Check immediately
                if (!checkVisibility()) {
                    // If not visible, use MutationObserver
                    const observer = new MutationObserver(() => {
                        if (checkVisibility()) {
                            observer.disconnect();
                        }
                    });
                    observer.observe(this.elements.map, {
                        attributes: true,
                        attributeFilter: ['style', 'class'],
                        childList: true,
                        subtree: true,
                    });
                    
                    // Also try after a delay
                    setTimeout(checkVisibility, 500);
                    setTimeout(checkVisibility, 1000);
                }
            }

            // Add a class to the body to signify the map is ready for CSS targeting
            document.body.classList.add('map-loaded');

            LOG.geospatial('Map initialized successfully');
            this.events.emit('map:ready', { map: this.map });

        } catch (err) {
            LOG.error('GEOSPATIAL', 'Map initialization failed', { error: err.message });
            Toast.show('Failed to initialize map', 'bad');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MAP EVENTS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _onMouseMove(e) {
        if (this.elements.coordDisplay) {
            this.elements.coordDisplay.innerHTML =
                `<span>LAT ${e.latlng.lat.toFixed(4)} &nbsp; LON ${e.latlng.lng.toFixed(4)}</span>`;
        }
        this.events.emit('map:mousemove', { latlng: e.latlng });
    }

    _onZoomEnd() {
        const z = this.map.getZoom();
        if (this.elements.zoomDisplay) {
            this.elements.zoomDisplay.innerHTML = `<span>ZOOM ${z}</span>`;
        }
        this.events.emit('map:zoomend', { zoom: z });
    }

    _onMoveEnd() {
        const center = this.map.getCenter();
        this.events.emit('map:moveend', { center });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // BOUNDING BOX
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Update the bounding box from coordinates
     * @param {Object} bbox - Bounding box {W, S, E, N}
     */
    updateBbox(bbox) {
        if (!bbox) return;
        const { W, S, E, N } = bbox;

        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
            this.bboxLayer = null;
        }

        const bounds = L.latLngBounds([S, W], [N, E]);
        this.bboxLayer = L.rectangle(bounds, {
            color: 'var(--success, #10b981)',
            weight: 2,
            fillColor: 'var(--success, #10b981)',
            fillOpacity: 0.1,
            className: 'bbox-rect',
        }).addTo(this.map);

        this._updateBboxHud(bbox);
        this.map.fitBounds(bounds, { padding: [20, 20] });

        this.events.emit('map:bbox:updated', { bbox });
        LOG.geospatial('Bounding box updated', { bbox });
    }

    /**
     * Update the bounding box from a tender zone
     * @param {string} zoneId - Tender zone ID
     */
    updateBboxFromZone(zoneId) {
        const zone = config.TENDER_ZONES[zoneId];
        if (!zone) {
            LOG.warn('GEOSPATIAL', `Zone ${zoneId} not found`);
            return;
        }

        const bbox = this._getBoundingBoxFromZone(zone);
        if (bbox) {
            this.updateBbox(bbox);
            Toast.show(`Zone loaded: ${zone.name} (${zone.commodity})`, 'ok');
        }
    }

    _getBoundingBoxFromZone(zone) {
        if (!zone || !Array.isArray(zone.coordinates) || zone.coordinates.length < 3) {
            return null;
        }
        const lons = zone.coordinates.map(c => c[0]);
        const lats = zone.coordinates.map(c => c[1]);
        return {
            W: Number(Math.min(...lons).toFixed(6)),
            S: Number(Math.min(...lats).toFixed(6)),
            E: Number(Math.max(...lons).toFixed(6)),
            N: Number(Math.max(...lats).toFixed(6)),
            name: zone.name,
            commodity: zone.commodity,
        };
    }

    _updateBboxHud(bbox) {
        if (this.elements.bboxHud && bbox) {
            this.elements.bboxHud.textContent =
                `BBOX  W${bbox.W.toFixed(3)} S${bbox.S.toFixed(3)} E${bbox.E.toFixed(3)} N${bbox.N.toFixed(3)}`;
        }
    }

    /**
     * Get the current bounding box from the map
     * @returns {Object|null} Bounding box {W, S, E, N}
     */
    getBbox() {
        if (!this.bboxLayer) return null;
        const bounds = this.bboxLayer.getBounds();
        return {
            W: bounds.getWest(),
            S: bounds.getSouth(),
            E: bounds.getEast(),
            N: bounds.getNorth(),
        };
    }

    /**
     * Clear the bounding box from the map
     */
    clearBbox() {
        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
            this.bboxLayer = null;
        }
        if (this.elements.bboxHud) {
            this.elements.bboxHud.textContent = 'BBOX: not set';
        }
        this.events.emit('map:bbox:cleared');
        LOG.geospatial('Bounding box cleared');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DRAWING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Start drawing mode
     */
    startDraw() {
        if (!this.map) return;
        this.drawing = true;
        this.map.getContainer().classList.add('drawing');
        if (this.elements.drawHint) {
            this.elements.drawHint.classList.add('show');
        }
        LOG.geospatial('Draw mode started');
        this.events.emit('map:draw:start');

        this.map.once('mousedown', this._onDrawStart.bind(this));
    }

    /**
     * Cancel drawing mode
     */
    cancelDraw() {
        this.drawing = false;
        this.map.getContainer().classList.remove('drawing');
        if (this.elements.drawHint) {
            this.elements.drawHint.classList.remove('show');
        }
        this.map.dragging.enable();
        if (this._boundOnDrawMove) {
            this.map.off('mousemove', this._boundOnDrawMove);
            this._boundOnDrawMove = null;
        }
        this.drawStart = null;
        this.events.emit('map:draw:cancel');
        LOG.geospatial('Draw mode cancelled');
    }

    _onDrawStart(e) {
        if (!this.drawing) return;
        this.drawStart = e.latlng;
        if (this.elements.drawHint) {
            this.elements.drawHint.classList.remove('show');
        }

        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
            this.bboxLayer = null;
        }

        this._boundOnDrawMove = this._onDrawMove.bind(this);
        this.map.on('mousemove', this._boundOnDrawMove);
        this.map.once('mouseup', this._onDrawEnd.bind(this));
        this.map.dragging.disable();

        this.events.emit('map:draw:dragstart', { start: e.latlng });
    }

    _onDrawMove(e) {
        if (!this.drawStart) return;
        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
        }
        const bounds = L.latLngBounds(this.drawStart, e.latlng);
        this.bboxLayer = L.rectangle(bounds, {
            color: 'var(--brand-400, #a855f7)',
            weight: 2,
            fillColor: 'var(--brand-400, #a855f7)',
            fillOpacity: 0.1,
            className: 'bbox-rect',
        }).addTo(this.map);

        this.events.emit('map:draw:dragmove', {
            start: this.drawStart,
            end: e.latlng,
            bounds: bounds,
        });
    }

    _onDrawEnd(e) {
        this.drawing = false;
        this.map.getContainer().classList.remove('drawing');
        this.map.dragging.enable();
        if (this._boundOnDrawMove) {
            this.map.off('mousemove', this._boundOnDrawMove);
            this._boundOnDrawMove = null;
        }

        if (!this.drawStart) return;

        const bounds = L.latLngBounds(this.drawStart, e.latlng);
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();

        const bbox = {
            W: sw.lng,
            S: sw.lat,
            E: ne.lng,
            N: ne.lat,
        };

        this._updateBboxHud(bbox);

        // Update the bbox layer with final bounds
        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
        }
        this.bboxLayer = L.rectangle(bounds, {
            color: 'var(--success, #10b981)',
            weight: 2,
            fillColor: 'var(--success, #10b981)',
            fillOpacity: 0.1,
            className: 'bbox-rect',
        }).addTo(this.map);

        this.map.fitBounds(bounds, { padding: [20, 20] });

        LOG.geospatial('Draw completed', { bbox });
        this.events.emit('map:draw:complete', { bbox, bounds });
        Toast.show('Bounding box updated from drawing', 'ok');

        this.drawStart = null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MARKERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add a marker to the map
     * @param {Object} options - Marker options
     * @param {number} options.lat - Latitude
     * @param {number} options.lng - Longitude
     * @param {string} options.title - Marker title
     * @param {string} options.popup - Popup content
     * @param {*} options.icon - Leaflet icon
     * @returns {L.Marker} The marker object
     */
    addMarker({ lat, lng, title = '', popup = '', icon = null }) {
        if (!this.map) return null;

        const marker = L.marker([lat, lng], { icon })
            .addTo(this.map);

        if (title) {
            marker.bindTooltip(title, { sticky: true });
        }
        if (popup) {
            marker.bindPopup(popup);
        }

        this.activeMarkers.push(marker);
        this.events.emit('map:marker:added', { marker, lat, lng, title });
        return marker;
    }

    /**
     * Add multiple markers
     * @param {Array} markers - Array of marker options
     * @returns {Array} Array of marker objects
     */
    addMarkers(markers) {
        if (!Array.isArray(markers)) return [];
        return markers.map(m => this.addMarker(m));
    }

    /**
     * Remove a marker from the map
     * @param {L.Marker} marker - Marker to remove
     */
    removeMarker(marker) {
        if (!marker) return;
        this.map.removeLayer(marker);
        const index = this.activeMarkers.indexOf(marker);
        if (index > -1) {
            this.activeMarkers.splice(index, 1);
        }
        this.events.emit('map:marker:removed', { marker });
    }

    /**
     * Clear all markers from the map
     */
    clearMarkers() {
        this.activeMarkers.forEach(m => this.map.removeLayer(m));
        this.activeMarkers = [];
        this.events.emit('map:markers:cleared');
        LOG.geospatial('Markers cleared');
    }

    /**
     * Get all active markers
     * @returns {Array} Array of marker objects
     */
    getMarkers() {
        return this.activeMarkers;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // GEOJSON
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Display GeoJSON data on the map
     * @param {Object} data - GeoJSON data
     * @param {Object} options - Display options
     * @returns {L.GeoJSON} The GeoJSON layer
     */
    displayGeoJSON(data, options = {}) {
        if (!this.map || !data) return null;

        // Remove existing GeoJSON layer
        if (this.geojsonLayer) {
            this.map.removeLayer(this.geojsonLayer);
            this.geojsonLayer = null;
        }

        try {
            const style = options.style || {
                color: '#22d3ee',
                weight: 2,
                fillColor: '#22d3ee',
                fillOpacity: 0.1,
            };

            this.geojsonLayer = L.geoJSON(data, {
                style: style,
                onEachFeature: (feature, layer) => {
                    if (feature.properties?.name) {
                        layer.bindPopup(`<b>${feature.properties.name}</b>`);
                    }
                    if (feature.properties?.description) {
                        layer.bindPopup(
                            `<b>${feature.properties.name || 'Feature'}</b><br>${feature.properties.description}`
                        );
                    }
                    if (options.onEachFeature) {
                        options.onEachFeature(feature, layer);
                    }
                },
            }).addTo(this.map);

            // Fit bounds if not zoomed
            if (options.fitBounds !== false) {
                this.map.fitBounds(this.geojsonLayer.getBounds());
            }

            LOG.geospatial('GeoJSON displayed on map', {
                features: data.features?.length || 0,
            });

            this.events.emit('map:geojson:displayed', { data, layer: this.geojsonLayer });
            return this.geojsonLayer;

        } catch (err) {
            LOG.error('GEOSPATIAL', 'GeoJSON display failed', { error: err.message });
            Toast.show('Failed to display GeoJSON', 'bad');
            return null;
        }
    }

    /**
     * Remove GeoJSON layer from the map
     */
    removeGeoJSON() {
        if (this.geojsonLayer) {
            this.map.removeLayer(this.geojsonLayer);
            this.geojsonLayer = null;
            this.events.emit('map:geojson:removed');
            LOG.geospatial('GeoJSON removed');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DATASET LAYERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add a dataset layer to the map
     * @param {string} datasetId - Dataset ID
     * @param {Object} data - Dataset data
     * @param {Object} options - Layer options
     * @returns {L.Layer} The layer object
     */
    addDatasetLayer(datasetId, data, options = {}) {
        if (!this.map) return null;
        if (!data || typeof data !== 'object') {
            throw new TypeError('A provider response is required to create a dataset layer.');
        }

        // Remove existing layer if present
        if (this.datasetLayers[datasetId]) {
            this.map.removeLayer(this.datasetLayers[datasetId]);
            delete this.datasetLayers[datasetId];
        }

        let layer = null;

        // Handle different dataset types
        if (
            data.type === 'Feature'
            || data.type === 'FeatureCollection'
            || data.type === 'geojson'
            || data.features
        ) {
            const geojson = data.type === 'geojson'
                ? data.geojson ?? data.data
                : data.type
                    ? data
                    : { type: 'FeatureCollection', features: data.features };
            if (!geojson || !['Feature', 'FeatureCollection'].includes(geojson.type)) {
                throw new Error(`Provider response for ${datasetId} does not contain valid GeoJSON.`);
            }
            if (geojson.type === 'FeatureCollection' && !geojson.features?.length) {
                Toast.show(`No provider features were returned for ${datasetId}.`, 'info');
                return null;
            }
            layer = L.geoJSON(geojson, {
                style: options.style || {
                    color: '#a855f7',
                    weight: 2,
                    fillColor: '#a855f7',
                    fillOpacity: 0.1,
                },
                onEachFeature: (feature, layer) => {
                    if (feature.properties?.name) {
                        layer.bindPopup(`<b>${feature.properties.name}</b>`);
                    }
                },
            });
        } else if (data.type === 'tile' && typeof data.url === 'string') {
            if (!/^https:\/\//i.test(data.url) && !data.url.startsWith('/')) {
                throw new Error('Provider tile URL must use HTTPS or a same-origin path.');
            }
            layer = L.tileLayer(data.url, {
                attribution: data.attribution || options.title || datasetId,
                maxZoom: Number.isFinite(data.maxZoom) ? data.maxZoom : 19,
            });
        } else if (data.type === 'raster' && typeof data.url === 'string') {
            const bounds = data.bounds || options.bounds;
            if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) {
                throw new Error('Provider raster response is missing valid [west, south, east, north] bounds.');
            }
            if (!/^https:\/\//i.test(data.url) && !data.url.startsWith('/')) {
                throw new Error('Provider raster URL must use HTTPS or a same-origin path.');
            }
            if (!/^https:\/\//i.test(data.url) && !data.url.startsWith('/')) {
                throw new Error('Provider raster URL must use HTTPS or a same-origin path.');
            }
            layer = L.imageOverlay(data.url, [[bounds[1], bounds[0]], [bounds[3], bounds[2]]]);
        } else {
            throw new Error(`Provider response for ${datasetId} is not valid GeoJSON, tile, or raster data.`);
        }

        if (layer) {
            layer.addTo(this.map);
            this.datasetLayers[datasetId] = layer;
            if (this.layerControl) {
                this.layerControl.addOverlay(layer, options.title || datasetId);
            }
            this.events.emit('map:dataset:added', { datasetId, layer });
            LOG.geospatial('Dataset layer added', { datasetId });
        }

        return layer;
    }

    /**
     * Remove a dataset layer from the map
     * @param {string} datasetId - Dataset ID
     * @returns {boolean} True if removed
     */
    removeDatasetLayer(datasetId) {
        if (this.datasetLayers[datasetId]) {
            this.map.removeLayer(this.datasetLayers[datasetId]);
            delete this.datasetLayers[datasetId];
            this.events.emit('map:dataset:removed', { datasetId });
            LOG.geospatial('Dataset layer removed', { datasetId });
            return true;
        }
        return false;
    }

    /**
     * Get all dataset layers
     * @returns {Object} Dataset layers
     */
    getDatasetLayers() {
        return this.datasetLayers;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // GENERATED LAYERS (from missions)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add a generated layer (from mission output)
     * @param {L.Layer} layer - Layer to add
     * @param {string} name - Layer name
     */
    addGeneratedLayer(layer, name) {
        if (!this.map || !layer) return;

        this.generatedLayers.push(layer);
        if (this.layerControl) {
            this.layerControl.addOverlay(layer, name);
        }
        this.events.emit('map:generated:added', { layer, name });
        LOG.geospatial('Generated layer added', { name });
    }

    /**
     * Clear all generated layers from the map
     */
    clearGeneratedLayers() {
        this.generatedLayers.forEach(l => this.map.removeLayer(l));
        this.generatedLayers = [];
        this.events.emit('map:generated:cleared');
        LOG.geospatial('Generated layers cleared');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SCENE MARKERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add scene markers for satellite scenes
     * @param {Array} scenes - Array of scene objects
     * @param {Function} onSelect - Selection callback
     */
    addSceneMarkers(scenes, onSelect = null) {
        if (!this.map || !scenes) return;

        this.clearSceneMarkers();

        const sceneIcon = L.divIcon({
            className: 'scene-marker-icon',
            html: `<div style="width:10px;height:10px;background:var(--accent,#00d4ff);border-radius:50%;border:2px solid rgba(0,212,255,0.4);box-shadow:0 0 8px rgba(0,212,255,0.6)"></div>`,
            iconSize: [10, 10],
            iconAnchor: [5, 5],
        });

        scenes.forEach((scene, i) => {
            const coords = scene.spatialBounds?.coordinates?.[0] || scene.spatialCoverage?.coordinates?.[0];
            let center = null;

            if (coords && coords.length > 2) {
                const poly = L.polygon(coords.map(c => [c[1], c[0]]), {
                    color: 'rgba(0,212,255,0.5)',
                    weight: 1,
                    fillColor: 'rgba(0,212,255,0.05)',
                    fillOpacity: 1,
                }).addTo(this.map);
                this.sceneMarkers.push(poly);
                center = poly.getBounds().getCenter();
            }

            const lat = center ? center.lat : (scene.center?.coordinates?.[1] ?? null);
            const lon = center ? center.lng : (scene.center?.coordinates?.[0] ?? null);

            if (lat != null && lon != null) {
                const marker = L.marker([lat, lon], { icon: sceneIcon })
                    .addTo(this.map)
                    .on('click', () => {
                        if (onSelect) onSelect(scene, i);
                    });
                this.sceneMarkers.push(marker);
            }
        });

        if (this.sceneMarkers.length > 0) {
            const group = L.featureGroup(this.sceneMarkers);
            this.map.fitBounds(group.getBounds().pad(0.1));
        }

        this.events.emit('map:scenes:added', { count: this.sceneMarkers.length });
        LOG.geospatial('Scene markers added', { count: this.sceneMarkers.length });
    }

    /**
     * Clear all scene markers from the map
     */
    clearSceneMarkers() {
        this.sceneMarkers.forEach(m => this.map.removeLayer(m));
        this.sceneMarkers = [];
        this.events.emit('map:scenes:cleared');
        LOG.geospatial('Scene markers cleared');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // VIEWPORT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Fit the map to a set of bounds
     * @param {L.LatLngBounds|Array} bounds - Bounds to fit
     * @param {Object} options - Fit options
     */
    fitBounds(bounds, options = {}) {
        if (!this.map || !bounds) return;
        this.map.fitBounds(bounds, options);
        this.events.emit('map:fitbounds', { bounds });
    }

    /**
     * Zoom to a specific level
     * @param {number} zoom - Zoom level
     * @param {Object} options - Zoom options
     */
    setZoom(zoom, options = {}) {
        if (!this.map) return;
        this.map.setZoom(zoom, options);
        this.events.emit('map:zoom', { zoom });
    }

    /**
     * Center the map on a specific location
     * @param {Array|L.LatLng} center - Center coordinates
     * @param {number} zoom - Zoom level
     */
    setView(center, zoom = null) {
        if (!this.map) return;
        if (zoom !== null) {
            this.map.setView(center, zoom);
        } else {
            this.map.setView(center);
        }
        this.events.emit('map:view', { center, zoom });
    }

    /**
     * Get the current map bounds
     * @returns {L.LatLngBounds} Map bounds
     */
    getBounds() {
        return this.map ? this.map.getBounds() : null;
    }

    /**
     * Get the current map center
     * @returns {L.LatLng} Map center
     */
    getCenter() {
        return this.map ? this.map.getCenter() : null;
    }

    /**
     * Get the current map zoom level
     * @returns {number} Zoom level
     */
    getZoom() {
        return this.map ? this.map.getZoom() : 0;
    }

    /**
     * Invalidate the map size (call after layout changes)
     */
    invalidateSize() {
        if (this.map) {
            this.map.invalidateSize();
            this.events.emit('map:invalidate');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // LOCATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Use device geolocation to center the map
     * @param {Object} options - Geolocation options
     * @returns {Promise<Object>} Location data
     */
    locate(options = {}) {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation not supported'));
                return;
            }

            const defaultOptions = {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0,
            };

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    const buffer = 0.2;

                    const center = [latitude, longitude];
                    const bounds = L.latLngBounds(
                        [latitude - buffer, longitude - buffer],
                        [latitude + buffer, longitude + buffer]
                    );

                    this.setView(center);
                    this.fitBounds(bounds);

                    const bbox = {
                        W: longitude - buffer,
                        S: latitude - buffer,
                        E: longitude + buffer,
                        N: latitude + buffer,
                    };
                    this.updateBbox(bbox);

                    this.events.emit('map:located', { position, bbox });
                    LOG.geospatial('Location found', { latitude, longitude });
                    resolve({ position, bbox });

                    Toast.show(`Location found: ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`, 'ok');
                },
                (error) => {
                    const messages = {
                        1: 'Geolocation permission denied.',
                        2: 'Location information unavailable.',
                        3: 'Location request timed out.',
                    };
                    const message = messages[error.code] || 'Unknown geolocation error.';
                    LOG.error('GEOSPATIAL', message);
                    Toast.show(`Geolocation Error: ${message}`, 'bad');
                    reject(new Error(message));
                },
                { ...defaultOptions, ...options }
            );
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // IMAGE PANEL
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Show the image panel with a preview
     * @param {string} url - Image URL
     * @param {string} title - Image title
     * @param {string} meta - Image metadata
     */
    showImagePanel(url, title = '', meta = '') {
        if (this.elements.imgPreview) {
            this.elements.imgPreview.src = url;
        }
        if (this.elements.imgTitle) {
            this.elements.imgTitle.textContent = title;
        }
        if (this.elements.imgMeta) {
            this.elements.imgMeta.textContent = meta;
        }
        if (this.elements.imgPanel) {
            this.elements.imgPanel.classList.add('visible');
            this.elements.imgPanel.style.display = 'block';
        }
        this.events.emit('map:image:shown', { url, title, meta });
    }

    /**
     * Hide the image panel
     */
    hideImagePanel() {
        if (this.elements.imgPanel) {
            this.elements.imgPanel.classList.remove('visible');
            this.elements.imgPanel.style.display = 'none';
        }
        this.events.emit('map:image:hidden');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Close image panel
        if (this.elements.closeBtn) {
            this.elements.closeBtn.addEventListener('click', () => this.hideImagePanel());
        }

        // Export button
        if (this.elements.exportBtn) {
            this.elements.exportBtn.addEventListener('click', () => {
                this.events.emit('map:export');
                LOG.geospatial('Export requested');
            });
        }

        // Window resize
        window.addEventListener('resize', () => {
            this.invalidateSize();
        });

        // Listen for external events
        this.events.on('map:bbox:update', (data) => {
            this.updateBbox(data.bbox);
        });

        this.events.on('map:zoom:to', (data) => {
            if (data.bounds) {
                this.fitBounds(data.bounds);
            } else if (data.center) {
                this.setView(data.center, data.zoom);
            }
        });

        this.events.on('map:layers:clear', () => {
            this.clearGeneratedLayers();
            this.clearMarkers();
            this.clearSceneMarkers();
        });

        LOG.geospatial('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        // Clear all layers
        this.clearMarkers();
        this.clearSceneMarkers();
        this.clearGeneratedLayers();
        this.removeGeoJSON();

        // Remove dataset layers
        for (const id in this.datasetLayers) {
            this.map.removeLayer(this.datasetLayers[id]);
        }
        this.datasetLayers = {};

        if (this.bboxLayer) {
            this.map.removeLayer(this.bboxLayer);
            this.bboxLayer = null;
        }

        if (this.tenderZonesLayer) {
            this.map.removeLayer(this.tenderZonesLayer);
            this.tenderZonesLayer = null;
        }

        if (this.layerControl) {
            this.map.removeControl(this.layerControl);
            this.layerControl = null;
        }

        // Remove map
        if (this.map) {
            this.map.remove();
            this.map = null;
        }

        LOG.geospatial('MapController destroyed');
        this.events.emit('map:destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(MapController);
export default MapController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
