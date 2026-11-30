/**
 * @file MissionController.js
 * @description Provides Missioncontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module MissionController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Missioncontroller responsibility owned by this module.
 *
 * @exports
 * MissionController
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
import { LOG, Toast, escHtml, formatISO, Confirm } from '../core/Utils.js';

/**
 * @description Coordinates the MissionController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class MissionController {
    /**
     * Initialize the Mission Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     * @param {Object} options.mapController - Map controller instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();
        this.mapController = options.mapController || null;

        // State
        this.state = {
            activeMissions: {},
            activeMissionId: null,
            missionHistory: [],
            pollingIntervals: {},
            missionLogs: {},
            missionFiles: {},
            renderedLayers: new Set(),
        };

        // UI Elements
        this.elements = {
            missionContainer: null,
            missionBadge: null,
            missionPrompt: null,
            zoneSelect: null,
            bboxW: null,
            bboxS: null,
            bboxE: null,
            bboxN: null,
            dateStart: null,
            dateEnd: null,
            cloudCover: null,
            cloudVal: null,
            processBtn: null,
            searchBtn: null,
            resultsList: null,
            resultCount: null,
            apiStatusText: null,
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.mission('Initializing MissionController...');
        this._cacheElements();
        this._setupEventListeners();
        this._loadMissionHistory();
        LOG.mission('MissionController initialized');
    }

    _cacheElements() {
        this.elements.missionContainer = document.getElementById('missionContainer');
        this.elements.missionBadge = document.getElementById('missionBadge');
        this.elements.missionPrompt = document.getElementById('missionPrompt');
        this.elements.zoneSelect = document.getElementById('zoneSelect');
        this.elements.bboxW = document.getElementById('bboxW');
        this.elements.bboxS = document.getElementById('bboxS');
        this.elements.bboxE = document.getElementById('bboxE');
        this.elements.bboxN = document.getElementById('bboxN');
        this.elements.dateStart = document.getElementById('dateStart');
        this.elements.dateEnd = document.getElementById('dateEnd');
        this.elements.cloudCover = document.getElementById('cloudCover');
        this.elements.cloudVal = document.getElementById('cloudVal');
        this.elements.processBtn = document.getElementById('processBtn');
        this.elements.searchBtn = document.getElementById('searchBtn');
        this.elements.resultsList = document.getElementById('resultsList');
        this.elements.resultCount = document.getElementById('resultCount');
        this.elements.apiStatusText = document.getElementById('apiStatusText');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Process button
        if (this.elements.processBtn) {
            this.elements.processBtn.addEventListener('click', () => this.createMission());
        }

        // Search button (for satellite data)
        if (this.elements.searchBtn) {
            this.elements.searchBtn.addEventListener('click', () => {
                this.events.emit('mission:search:requested');
            });
        }

        // Zone selection
        if (this.elements.zoneSelect) {
            this.elements.zoneSelect.addEventListener('change', (e) => {
                const zoneId = e.target.value;
                if (zoneId) {
                    this.events.emit('mission:zone:selected', { zoneId });
                }
            });
        }

        // Keyboard shortcut for new mission
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                this.newMission();
            }
        });

        // Listen for external events
        this.events.on('mission:create', (data) => {
            this.createMission(data.params);
        });

        this.events.on('mission:cancel', (data) => {
            this.cancelMission(data.missionId);
        });

        this.events.on('mission:clear', () => {
            this.clearAllMissions();
        });

        LOG.mission('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION CREATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Create a new mission
     * @param {Object} params - Mission parameters
     * @returns {Promise<Object>} Mission creation response
     */
    async createMission(params = null) {
        const btn = this.elements.processBtn;
        if (btn) {
            btn.disabled = true;
            btn.setAttribute('aria-busy', 'true');
            btn.innerHTML = '<span>⚡ Submitting...</span>';
        }

        try {
            // Get mission parameters
            const missionParams = params || this._getMissionParams();

            // Validate parameters
            if (!missionParams.objective) {
                this._log('Please define a mission objective.', 'err');
                Toast.show('Please define a mission objective', 'warn');
                if (btn) {
                    btn.disabled = false;
                    btn.removeAttribute('aria-busy');
                    btn.innerHTML = '<span>🚀 Start Mission</span>';
                }
                return;
            }

            const { W, S, E, N } = missionParams.bbox;
            if (isNaN(W) || isNaN(S) || isNaN(E) || isNaN(N)) {
                this._log('Please define a bounding box or select a zone first.', 'err');
                Toast.show('Please define a bounding box or select a zone', 'warn');
                if (btn) {
                    btn.disabled = false;
                    btn.removeAttribute('aria-busy');
                    btn.innerHTML = '<span>🚀 Start Mission</span>';
                }
                return;
            }

            const zoneName = missionParams.zoneId ?
                `${config.TENDER_ZONES[missionParams.zoneId]?.name || 'Custom'} (${config.TENDER_ZONES[missionParams.zoneId]?.commodity || 'Custom'})` :
                'Custom Area';

            this._log(`Creating autonomous mission for ${zoneName}...`, 'info');

            // Create temporary card
            const tempId = 'temp-' + Date.now();
            this._createMissionCard(tempId, zoneName, 'Submitting...', 0);

            // Prepare payload
            const payload = {
                objective: missionParams.objective,
                data_sources: missionParams.dataSources || [],
                start: missionParams.dateStart,
                end: missionParams.dateEnd,
                cloud: missionParams.cloudCover || 30,
                bbox: { W, S, E, N },
                zone_id: missionParams.zoneId || null,
            };

            // Submit mission
            const response = await this._apiRequest('/missions', {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            // Remove temporary card
            const tempCard = document.getElementById(`mission-${tempId}`);
            if (tempCard) tempCard.remove();

            // Create permanent card
            const missionId = response.mission_id || response.id;
            this.state.activeMissionId = missionId;
            this._createMissionCard(missionId, zoneName, 'Queued', 0);

            // Add to history
            this.state.missionHistory.unshift({
                id: missionId,
                zone: zoneName,
                objective: missionParams.objective,
                status: 'queued',
                createdAt: new Date().toISOString(),
            });
            this._saveMissionHistory();

            this._log(`Mission submitted! ID: ${missionId}`, 'ok');
            Toast.show(`Mission submitted! ID: ${missionId}`, 'ok');

            // Start monitoring
            this._monitorMission(missionId).catch(err => {
                LOG.error('MISSION', `Background monitoring failed for mission ${missionId}`, { error: err.message });
                this._log(`Monitoring for mission ${missionId} encountered an error.`, 'err');
            });

            // Emit event
            this.events.emit('mission:created', {
                missionId,
                params: payload,
                response,
            });

            return response;

        } catch (err) {
            this._log(`Mission creation error: ${err.message}`, 'err');
            Toast.show(`Mission creation error: ${err.message}`, 'bad');
            this.events.emit('mission:error', { error: err.message });
            throw err;
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.removeAttribute('aria-busy');
                btn.innerHTML = '<span>🚀 Start Mission</span>';
            }
        }
    }

    _getMissionParams() {
        const W = parseFloat(this.elements.bboxW?.value);
        const S = parseFloat(this.elements.bboxS?.value);
        const E = parseFloat(this.elements.bboxE?.value);
        const N = parseFloat(this.elements.bboxN?.value);

        // Get selected data sources
        const dataSources = Array.from(
            document.querySelectorAll('#dataSourceContainer input:checked')
        ).map(cb => cb.value);

        return {
            objective: this.elements.missionPrompt?.value || '',
            zoneId: this.elements.zoneSelect?.value || '',
            bbox: { W, S, E, N },
            dateStart: this.elements.dateStart?.value || '',
            dateEnd: this.elements.dateEnd?.value || '',
            cloudCover: parseInt(this.elements.cloudCover?.value || '30'),
            dataSources: dataSources,
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION CARDS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _createMissionCard(missionId, zoneName, status, pct) {
        const container = this.elements.missionContainer;
        if (!container) return;

        // Remove empty state
        const empty = container.querySelector('.inspector-empty');
        if (empty) empty.remove();

        const card = document.createElement('div');
        card.className = 'mission-card';
        card.id = `mission-${missionId}`;
        card.setAttribute('role', 'status');
        card.setAttribute('aria-live', 'polite');
        card.setAttribute('aria-atomic', 'true');

        const shortId = missionId.length > 8 ? missionId.substring(0, 8) : missionId;

        card.innerHTML = `
            <div class="mission-card-header">
                <span class="mission-id">MISSION ${shortId}</span>
                <span class="mission-zone">${escHtml(zoneName)}</span>
                <button class="mission-cancel-btn" data-id="${missionId}" title="Cancel mission">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <div class="mission-status-line">
                <span class="status-text">${status}</span>
                <span class="pct-text">${pct}%</span>
                <span class="confidence-text"></span>
            </div>
            <div class="mission-details-toggle" data-id="${missionId}">
                Show Logs & Files
            </div>
            <div class="mission-logs-container" id="logs-${missionId}"></div>
            <div class="mission-files-container" id="files-${missionId}"></div>
        `;

        // Add cancel button handler
        const cancelBtn = card.querySelector('.mission-cancel-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.cancelMission(missionId);
            });
        }

        // Add toggle handler
        const toggleBtn = card.querySelector('.mission-details-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                this._toggleMissionDetails(missionId);
            });
        }

        container.prepend(card);
        this._updateMissionBadge();

        LOG.mission('Mission card created', { missionId, zoneName, status });
    }

    _toggleMissionDetails(missionId) {
        const logs = document.getElementById(`logs-${missionId}`);
        const files = document.getElementById(`files-${missionId}`);
        if (logs) {
            const visible = logs.style.display === 'block';
            logs.style.display = visible ? 'none' : 'block';
        }
        if (files) {
            const visible = files.style.display === 'block';
            files.style.display = visible ? 'none' : 'block';
        }
    }

    _updateMissionBadge() {
        const container = this.elements.missionContainer;
        const badge = this.elements.missionBadge;
        if (!container || !badge) return;

        const cards = container.querySelectorAll('.mission-card');
        const count = cards.length;
        if (count > 0) {
            badge.style.display = 'inline';
            badge.textContent = count;
        } else {
            badge.style.display = 'none';
        }
    }

    /**
     * Update mission status on a card
     * @param {string} missionId - Mission ID
     * @param {Object} data - Status data
     */
    updateMissionStatus(missionId, data) {
        const card = document.getElementById(`mission-${missionId}`);
        if (!card) return;

        const statusText = card.querySelector('.status-text');
        const pctText = card.querySelector('.pct-text');
        const fill = card.querySelector('.progress-fill');
        const confidenceText = card.querySelector('.confidence-text');

        if (statusText) {
            statusText.textContent = data.status || statusText.textContent;
        }
        if (pctText && data.percent_complete !== undefined) {
            pctText.textContent = `${data.percent_complete}%`;
        }
        if (fill && data.percent_complete !== undefined) {
            fill.style.width = `${data.percent_complete}%`;
            if (data.percent_complete === 100) {
                fill.classList.add('completed');
            }
        }
        if (confidenceText && data.confidence !== undefined) {
            confidenceText.textContent = `Conf: ${(data.confidence * 100).toFixed(0)}%`;
        }

        this.events.emit('mission:status:updated', { missionId, data });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION MONITORING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _monitorMission(missionId) {
        this._setApiStatus('PROCESSING', true);

        const card = document.getElementById(`mission-${missionId}`);
        if (card) card.setAttribute('aria-busy', 'true');

        this.state.activeMissions[missionId] = {
            polling: true,
            lastLogTs: 0,
            previousFileCount: 0,
        };

        // Clear generated layers before new mission
        if (this.mapController) {
            this.mapController.clearGeneratedLayers();
        }

        let alreadyRendered = new Set();

        while (this.state.activeMissions[missionId]?.polling) {
            try {
                const data = await this._apiRequest(`/missions/${missionId}`, {
                    method: 'GET',
                });

                const status = (data.status || 'UNKNOWN').toUpperCase();
                const progress = data.progress || '';
                const pct = data.percent_complete || 0;
                const confidence = data.confidence ? (data.confidence * 100).toFixed(0) + '%' : '';

                // Update card
                this.updateMissionStatus(missionId, {
                    status: status === 'RUNNING' ? progress : status,
                    percent_complete: pct,
                    confidence: data.confidence,
                });

                // Add logs
                const logContainer = document.getElementById(`logs-${missionId}`);
                if (data.logs && data.logs.length > 0 && logContainer) {
                    const lastTs = this.state.activeMissions[missionId].lastLogTs;
                    const newLogs = data.logs.filter(l => l.ts > lastTs);

                    newLogs.forEach(log => {
                        const div = document.createElement('div');
                        div.className = `mission-log-entry ${log.level || 'info'}`;
                        const timeStr = new Date(log.ts * 1000).toLocaleTimeString([], { hour12: false });
                        div.innerHTML = `<span class="ts">[${timeStr}]</span> ${escHtml(log.msg)}`;
                        logContainer.appendChild(div);
                    });

                    if (newLogs.length > 0) {
                        logContainer.scrollTop = logContainer.scrollHeight;
                        this.state.activeMissions[missionId].lastLogTs = newLogs[newLogs.length - 1].ts;
                    }
                }

                // Handle file outputs
                const files = data.file_urls || data.files || {};
                const currentFileCount = Object.keys(files).length;

                if (currentFileCount > this.state.activeMissions[missionId].previousFileCount) {
                    for (const [name, url] of Object.entries(files)) {
                        if (!alreadyRendered.has(name)) {
                            this._addOutputFile(missionId, name, url);
                            alreadyRendered.add(name);
                        }
                    }
                    this.state.activeMissions[missionId].previousFileCount = currentFileCount;
                }

                // Check for completion
                if (status === 'COMPLETED' || status === 'SUCCEEDED') {
                    this.state.activeMissions[missionId].polling = false;
                    if (card) {
                        card.querySelector('.progress-fill')?.classList.add('completed');
                        const statusText = card.querySelector('.status-text');
                        if (statusText) statusText.textContent = 'COMPLETED';
                    }
                    this._log(`Mission ${missionId} completed successfully!`, 'ok');
                    this._setApiStatus('READY', false);
                    this._handleMissionCompletion(missionId, data);
                    Toast.show(`Mission ${missionId} completed successfully!`, 'ok');
                    this.events.emit('mission:completed', { missionId, data });
                    break;

                } else if (status === 'FAILED' || status === 'ERROR') {
                    this.state.activeMissions[missionId].polling = false;
                    if (card) {
                        card.querySelector('.progress-fill')?.classList.add('failed');
                        const statusText = card.querySelector('.status-text');
                        if (statusText) statusText.textContent = 'FAILED';
                    }
                    this._log(`Mission ${missionId} failed: ${data.error || 'Unknown error'}`, 'err');
                    this._setApiStatus('ERROR', false);
                    Toast.show(`Mission ${missionId} failed`, 'bad');
                    this.events.emit('mission:failed', { missionId, error: data.error });
                    break;

                } else {
                    if (this.elements.apiStatusText) {
                        this.elements.apiStatusText.textContent = `BUSY (${progress})`;
                    }
                    // Wait for next poll
                    await new Promise(r => setTimeout(r, config.UI_CONFIG.pollInterval || 4000));
                }

            } catch (err) {
                LOG.error('MISSION', `Polling error for ${missionId}`, { error: err.message });
                this._log(`Polling error: ${err.message}`, 'warn');
                await new Promise(r => setTimeout(r, 6000));
            }
        }

        if (card) card.removeAttribute('aria-busy');
        this._updateMissionBadge();
    }

    _handleMissionCompletion(missionId, data) {
        if (data.valid_pixel_percentage) {
            this._log(`Analysis Complete. Valid Pixels: ${data.valid_pixel_percentage}%`, 'ok');
        }

        const files = data.file_urls || data.files;
        if (!files || Object.keys(files).length === 0) {
            this._log('No output files returned.', 'warn');
            Toast.show('No output files returned', 'warn');
            return;
        }

        this._log('Mission finished. Layers loaded.', 'ok');
        Toast.show('Mission finished. Layers loaded.', 'ok');
        this.events.emit('mission:output:ready', { missionId, files });
    }

    _addOutputFile(missionId, name, url) {
        // Determine file type and render if geoTIFF
        const priority = [
            'alteration_mask',
            'iron_oxide_ratio',
            'clay_hydroxyl_ratio',
            'rgb_preview',
            'rgb_true_color',
            'pca_pc1'
        ];

        const isPriority = priority.some(p => name.includes(p));
        const isGeoTiff = url.match(/\.tiff?$/i);

        if (isGeoTiff && isPriority) {
            this._renderGeoTiff(missionId, name, url);
        }

        // Add to files container
        const filesCont = document.getElementById(`files-${missionId}`);
        if (filesCont) {
            filesCont.style.display = 'block';

            let note = '';
            if (name.includes('mask')) note = '(High Priority)';
            if (name.includes('clay')) note = '(Al-OH/Argillic)';
            if (name.includes('iron')) note = '(Gossan/Fe)';
            if (name.includes('pca')) note = '(Anomaly)';

            const link = document.createElement('a');
            link.href = url;
            link.target = '_blank';
            link.className = 'mission-file-link';
            link.innerHTML = `📄 ${escHtml(name)} <span class="mission-file-note">${note}</span>`;
            filesCont.appendChild(link);
        }
    }

    async _renderGeoTiff(missionId, name, url) {
        try {
            this._log(`Loading: ${name}...`, 'info');

            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();

            if (typeof parseGeoraster === 'undefined') {
                this._log('Georaster parser not available.', 'warn');
                return;
            }

            const georaster = await parseGeoraster(arrayBuffer);
            const isRgb = name.includes('rgb');
            const isMask = name.includes('mask');

            if (typeof GeoRasterLayer === 'undefined') {
                this._log('GeoRasterLayer not available.', 'warn');
                return;
            }

            const layer = new GeoRasterLayer({
                georaster: georaster,
                opacity: isRgb ? 1.0 : 0.7,
                resolution: isMask ? 256 : 128,
                pixelValuesToColorFn: (values) => {
                    if (isRgb) return null;
                    const v = values[0];
                    if (v === null || isNaN(v) || v === -9999) return null;
                    if (isMask) return v === 1 ? '#ff0000' : null;
                    let n = (v - 0.8) / (1.6 - 0.8);
                    n = Math.max(0, Math.min(1, n));
                    return `rgb(${Math.floor(255 * n)}, ${Math.floor(255 * (1 - n) * 0.5)}, ${Math.floor(255 * (1 - n))})`;
                }
            });

            if (this.mapController) {
                this.mapController.addGeneratedLayer(layer, name);
                if (isMask || isRgb) {
                    layer.addTo(this.mapController.map);
                }
                this._log(`✓ Rendered ${name}`, 'ok');
                Toast.show(`Rendered ${name}`, 'ok', 2000);
            }

        } catch (err) {
            LOG.error('GEOTIFF', `Error rendering ${name}`, { error: err.message });
            this._log(`Failed to render ${name}`, 'warn');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION CONTROL
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Cancel a mission
     * @param {string} missionId - Mission ID
     * @returns {Promise<boolean>} True if cancelled
     */
    async cancelMission(missionId) {
        const confirmed = await Confirm.show(
            'Cancel Mission?',
            `Are you sure you want to cancel mission ${missionId}? This action cannot be undone.`,
            { okText: 'Cancel Mission', cancelText: 'Keep Running', type: 'warn' }
        );

        if (!confirmed) return false;

        try {
            await this._apiRequest(`/missions/${missionId}/cancel`, {
                method: 'POST',
            });

            this.state.activeMissions[missionId].polling = false;
            const card = document.getElementById(`mission-${missionId}`);
            if (card) {
                const statusText = card.querySelector('.status-text');
                if (statusText) statusText.textContent = 'CANCELLED';
                card.querySelector('.progress-fill')?.classList.add('failed');
            }

            this._log(`Mission ${missionId} cancelled`, 'warn');
            Toast.show(`Mission ${missionId} cancelled`, 'warn');
            this.events.emit('mission:cancelled', { missionId });
            return true;

        } catch (err) {
            LOG.error('MISSION', `Failed to cancel mission ${missionId}`, { error: err.message });
            Toast.show(`Failed to cancel mission: ${err.message}`, 'bad');
            return false;
        }
    }

    /**
     * Start a new mission (clear state)
     */
    newMission() {
        LOG.mission('Starting new mission');
        this.state.activeMissionId = null;

        // Clear map markers
        if (this.mapController) {
            this.mapController.clearMarkers();
            this.mapController.clearSceneMarkers();
            this.mapController.clearBbox();
        }

        // Clear results
        if (this.elements.resultsList) {
            this.elements.resultsList.innerHTML = `
                <div class="inspector-empty" role="status">
                    <i class="bi bi-search" aria-hidden="true"></i>
                    <p>Define the objective and search area<br/>then query the satellite catalog.</p>
                </div>
            `;
        }
        if (this.elements.resultCount) {
            this.elements.resultCount.textContent = '';
        }
        if (this.elements.missionPrompt) {
            this.elements.missionPrompt.value = '';
        }

        Toast.show('New mission initialized', 'ok');
        this._log('Starting new mission. Define your objective and search area.', 'info');
        this.events.emit('mission:new');
    }

    /**
     * Clear all missions from the UI
     */
    clearAllMissions() {
        const container = this.elements.missionContainer;
        if (!container) return;

        // Stop all polling
        for (const id in this.state.activeMissions) {
            this.state.activeMissions[id].polling = false;
        }

        container.innerHTML = `
            <div class="inspector-empty">
                <i class="bi bi-box" aria-hidden="true"></i>
                <p>No active missions. Start one from the Mission panel.</p>
            </div>
        `;

        this.state.activeMissions = {};
        this.state.activeMissionId = null;
        this._updateMissionBadge();
        this.events.emit('mission:all:cleared');
        LOG.mission('All missions cleared');
    }

    /**
     * Get all active missions
     * @returns {Object} Active missions
     */
    getActiveMissions() {
        return this.state.activeMissions;
    }

    /**
     * Get the current active mission ID
     * @returns {string|null} Mission ID
     */
    getActiveMissionId() {
        return this.state.activeMissionId;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION HISTORY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _loadMissionHistory() {
        try {
            const saved = localStorage.getItem('geoaltersense_mission_history');
            if (saved) {
                this.state.missionHistory = JSON.parse(saved);
                LOG.mission('Mission history loaded', { count: this.state.missionHistory.length });
            }
        } catch {
            // Ignore
        }
    }

    _saveMissionHistory() {
        try {
            localStorage.setItem('geoaltersense_mission_history', JSON.stringify(this.state.missionHistory));
        } catch {
            // Ignore
        }
    }

    /**
     * Get mission history
     * @returns {Array} Mission history
     */
    getMissionHistory() {
        return this.state.missionHistory;
    }

    /**
     * Clear mission history
     */
    clearMissionHistory() {
        this.state.missionHistory = [];
        this._saveMissionHistory();
        LOG.mission('Mission history cleared');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HELPERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _log(msg, type = 'info') {
        const c = document.getElementById('console');
        if (!c) return;

        const empty = c.querySelector('.empty-state');
        if (empty) empty.remove();

        const now = new Date();
        const t = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

        const div = document.createElement('div');
        div.className = 'log-line';
        const typeClass = {
            'ok': 'log-ok',
            'err': 'log-err',
            'warn': 'log-warn',
            'info': 'log-info'
        }[type] || 'log-info';
        div.innerHTML = `<span class="log-time">[${t}]</span><span class="${typeClass}">${escHtml(msg)}</span>`;
        c.appendChild(div);
        c.scrollTop = c.scrollHeight;

        while (c.children.length > (config.UI_CONFIG?.maxLogEntries || 500)) {
            c.removeChild(c.firstChild);
        }
    }

    _setApiStatus(text, live) {
        if (this.elements.apiStatusText) {
            this.elements.apiStatusText.textContent = text;
        }
        const status = document.getElementById('apiStatus');
        if (status) {
            status.className = `status-item${live ? ' live' : ''}`;
        }
    }

    async _apiRequest(endpoint, options = {}) {
        if (!this.api) {
            // Fallback to fetch
            const url = `${config.API_CONFIG.baseUrl}${endpoint}`;
            const headers = {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            };

            // Add auth token
            const token = localStorage.getItem('aarab_access_token') || sessionStorage.getItem('aarab_access_token');
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            const response = await fetch(url, {
                ...options,
                headers: { ...headers, ...(options.headers || {}) },
                credentials: 'include',
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.message || error.error || `HTTP ${response.status}`);
            }

            return response.json();
        }

        return this.api.request(endpoint, options);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        // Stop all polling
        for (const id in this.state.activeMissions) {
            this.state.activeMissions[id].polling = false;
        }

        this.state.activeMissions = {};
        this.state.activeMissionId = null;
        this.state.renderedLayers.clear();

        LOG.mission('MissionController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(MissionController);
export default MissionController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
