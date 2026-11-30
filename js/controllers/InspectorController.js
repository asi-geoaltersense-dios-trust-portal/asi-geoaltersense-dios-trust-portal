/**
 * @file InspectorController.js
 * @description Provides Inspectorcontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module InspectorController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Inspectorcontroller responsibility owned by this module.
 *
 * @exports
 * InspectorController
 *
 * @dependencies
 * - ../core/Telemetry.js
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
import { FSQEventBus } from '../core/FSQEventBus.js';
import { LOG, Toast, formatISO, escHtml } from '../core/Utils.js';

/**
 * @description Coordinates the InspectorController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class InspectorController {
    /**
     * Initialize the Inspector Controller
     * @param {Object} options - Configuration options
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.events = options.events || new FSQEventBus();

        // State
        this.state = {
            open: false,
            activeTab: 'mission',
            panels: {},
            notes: {},
            evidence: [],
            missionId: null,
        };

        // UI Elements
        this.elements = {
            inspector: null,
            tabs: [],
            panels: {},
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
            drawBtn: null,
            locateBtn: null,
            searchBtn: null,
            processBtn: null,
            resultsList: null,
            resultCount: null,
            missionContainer: null,
            missionBadge: null,
            evidenceContainer: null,
            matterNotes: null,
            notesSaveStatus: null,
            saveNotesBtn: null,
            dataSourceContainer: null,
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.inspector('Initializing InspectorController...');
        this._cacheElements();
        this._setupEventListeners();
        this._loadNotes();
        LOG.inspector('InspectorController initialized');
    }

    _cacheElements() {
        this.elements.inspector = document.getElementById('intelligenceInspector');
        this.elements.tabs = document.querySelectorAll('.inspector-tab');
        this.elements.panels = {};
        document.querySelectorAll('.inspector-panel').forEach(panel => {
            if (panel.id) {
                this.elements.panels[panel.id.replace('panel-', '')] = panel;
            }
        });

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
        this.elements.drawBtn = document.getElementById('drawBtn');
        this.elements.locateBtn = document.getElementById('locateBtn');
        this.elements.searchBtn = document.getElementById('searchBtn');
        this.elements.processBtn = document.getElementById('processBtn');
        this.elements.resultsList = document.getElementById('resultsList');
        this.elements.resultCount = document.getElementById('resultCount');
        this.elements.missionContainer = document.getElementById('missionContainer');
        this.elements.missionBadge = document.getElementById('missionBadge');
        this.elements.evidenceContainer = document.getElementById('evidenceContainer');
        this.elements.matterNotes = document.getElementById('matterNotes');
        this.elements.notesSaveStatus = document.getElementById('notesSaveStatus');
        this.elements.saveNotesBtn = document.getElementById('saveNotesBtn');
        this.elements.dataSourceContainer = document.getElementById('dataSourceContainer');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Tab switching
        this.elements.tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const panelId = tab.dataset.panel;
                this.switchTab(panelId);
            });
        });

        // Notes auto-save
        if (this.elements.matterNotes) {
            let saveTimer;
            this.elements.matterNotes.addEventListener('input', () => {
                clearTimeout(saveTimer);
                saveTimer = setTimeout(() => this._saveNotes(), 2000);
            });
        }

        // Save notes button
        if (this.elements.saveNotesBtn) {
            this.elements.saveNotesBtn.addEventListener('click', () => this._saveNotes());
        }

        // Mobile toggle
        const mobileToggle = document.getElementById('mobileInspectorToggle');
        if (mobileToggle) {
            mobileToggle.addEventListener('click', () => this.toggle());
        }

        // Backdrop click to close
        const backdrop = document.getElementById('drawerBackdrop');
        if (backdrop) {
            backdrop.addEventListener('click', () => {
                if (this.state.open) this.close();
            });
        }

        // Keyboard shortcut
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
                e.preventDefault();
                this.toggle();
            }
            if (e.key === 'Escape' && this.state.open) {
                this.close();
            }
        });

        // Listen for events
        this.events.on('mission:created', (data) => {
            this.state.missionId = data.missionId;
            this._loadNotes();
        });

        this.events.on('mission:updated', (data) => {
            this.updateMissionStatus(data);
        });

        this.events.on('mission:completed', (data) => {
            this.updateMissionStatus(data);
            this.addEvidence({
                type: 'mission_complete',
                title: 'Mission Completed',
                description: `Mission ${data.missionId} completed successfully.`,
                timestamp: new Date().toISOString(),
            });
        });

        this.events.on('analysis:result', (data) => {
            this.addEvidence({
                type: 'analysis_result',
                title: data.title || 'Analysis Result',
                description: data.description || 'New analysis result available.',
                timestamp: new Date().toISOString(),
                data: data,
            });
        });

        this.events.on('inspector:update', (data) => {
            if (data.tab) this.switchTab(data.tab);
            if (data.notes) this.setNotes(data.notes);
        });

        LOG.inspector('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TAB MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Switch to a specific tab
     * @param {string} tabId - Tab identifier
     */
    switchTab(tabId) {
        this.state.activeTab = tabId;

        // Update tabs
        this.elements.tabs.forEach(tab => {
            const active = tab.dataset.panel === tabId;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });

        // Update panels
        Object.keys(this.elements.panels).forEach(key => {
            const panel = this.elements.panels[key];
            if (panel) {
                const active = key === tabId;
                panel.classList.toggle('active', active);
                if (active) {
                    panel.style.opacity = '1';
                    panel.style.pointerEvents = 'auto';
                } else {
                    panel.style.opacity = '0';
                    panel.style.pointerEvents = 'none';
                }
            }
        });

        LOG.inspector('Tab switched', { tab: tabId });
        this.events.emit('inspector:tab:changed', { tab: tabId });
    }

    /**
     * Get the active tab
     * @returns {string} Active tab identifier
     */
    getActiveTab() {
        return this.state.activeTab;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // OPEN/CLOSE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Open the inspector
     */
    open() {
        if (this.elements.inspector) {
            this.elements.inspector.classList.add('open');
        }
        const backdrop = document.getElementById('drawerBackdrop');
        if (backdrop) {
            backdrop.classList.add('active');
        }
        this.state.open = true;
        LOG.inspector('Inspector opened');
        this.events.emit('inspector:opened');
    }

    /**
     * Close the inspector
     */
    close() {
        if (this.elements.inspector) {
            this.elements.inspector.classList.remove('open');
        }
        const backdrop = document.getElementById('drawerBackdrop');
        if (backdrop) {
            backdrop.classList.remove('active');
        }
        this.state.open = false;
        LOG.inspector('Inspector closed');
        this.events.emit('inspector:closed');
    }

    /**
     * Toggle the inspector open/closed
     */
    toggle() {
        if (this.state.open) {
            this.close();
        } else {
            this.open();
        }
    }

    /**
     * Check if inspector is open
     * @returns {boolean} True if open
     */
    isOpen() {
        return this.state.open;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // NOTES MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Save notes to localStorage
     */
    _saveNotes() {
        const notes = this.elements.matterNotes?.value || '';
        const key = `geoaltersense_notes_${this.state.missionId || 'global'}`;

        try {
            localStorage.setItem(key, notes);
            this.state.notes[this.state.missionId || 'global'] = notes;

            if (this.elements.notesSaveStatus) {
                this.elements.notesSaveStatus.textContent = `Saved ${formatISO(new Date())}`;
                setTimeout(() => {
                    if (this.elements.notesSaveStatus) {
                        this.elements.notesSaveStatus.textContent = '';
                    }
                }, 3000);
            }

            LOG.inspector('Notes saved', { key, length: notes.length });
            this.events.emit('inspector:notes:saved', {
                missionId: this.state.missionId,
                notes,
            });
        } catch (err) {
            LOG.error('INSPECTOR', 'Notes save failed', { error: err.message });
        }
    }

    /**
     * Load notes from localStorage
     */
    _loadNotes() {
        const key = `geoaltersense_notes_${this.state.missionId || 'global'}`;

        try {
            const saved = localStorage.getItem(key);
            if (saved !== null && this.elements.matterNotes) {
                this.elements.matterNotes.value = saved;
                this.state.notes[this.state.missionId || 'global'] = saved;
                LOG.inspector('Notes loaded', { key, length: saved.length });
            }
        } catch (err) {
            LOG.warn('INSPECTOR', 'Notes load failed', { error: err.message });
        }
    }

    /**
     * Set notes content
     * @param {string} content - Notes content
     */
    setNotes(content) {
        if (this.elements.matterNotes) {
            this.elements.matterNotes.value = content || '';
            this._saveNotes();
        }
    }

    /**
     * Get current notes
     * @returns {string} Notes content
     */
    getNotes() {
        return this.elements.matterNotes?.value || '';
    }

    /**
     * Clear notes
     */
    clearNotes() {
        if (this.elements.matterNotes) {
            this.elements.matterNotes.value = '';
            this._saveNotes();
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVIDENCE MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add evidence to the evidence panel
     * @param {Object} evidence - Evidence object
     * @param {string} evidence.type - Evidence type
     * @param {string} evidence.title - Evidence title
     * @param {string} evidence.description - Evidence description
     * @param {string} evidence.timestamp - ISO timestamp
     * @param {*} evidence.data - Additional data
     */
    addEvidence(evidence) {
        if (!evidence) return;

        const item = {
            id: `ev_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            ...evidence,
            timestamp: evidence.timestamp || new Date().toISOString(),
        };

        this.state.evidence.unshift(item);
        this._renderEvidence();
        this._updateBadge();

        LOG.inspector('Evidence added', { type: evidence.type, title: evidence.title });
        this.events.emit('inspector:evidence:added', { evidence: item });
    }

    /**
     * Remove evidence by ID
     * @param {string} id - Evidence ID
     */
    removeEvidence(id) {
        this.state.evidence = this.state.evidence.filter(e => e.id !== id);
        this._renderEvidence();
        this._updateBadge();
        LOG.inspector('Evidence removed', { id });
    }

    /**
     * Clear all evidence
     */
    clearEvidence() {
        this.state.evidence = [];
        this._renderEvidence();
        this._updateBadge();
        LOG.inspector('Evidence cleared');
    }

    /**
     * Get all evidence
     * @returns {Array} Array of evidence items
     */
    getEvidence() {
        return this.state.evidence;
    }

    /**
     * Get evidence by type
     * @param {string} type - Evidence type
     * @returns {Array} Filtered evidence items
     */
    getEvidenceByType(type) {
        return this.state.evidence.filter(e => e.type === type);
    }

    _renderEvidence() {
        const container = this.elements.evidenceContainer;
        if (!container) return;

        if (this.state.evidence.length === 0) {
            container.innerHTML = `
                <div class="inspector-empty">
                    <i class="bi bi-search" aria-hidden="true"></i>
                    <p>Evidence and data provenance will appear here as missions progress.</p>
                </div>
            `;
            return;
        }

        let html = '<div class="evidence-list">';
        this.state.evidence.forEach(item => {
            const icon = this._getEvidenceIcon(item.type);
            const time = new Date(item.timestamp).toLocaleString();

            html += `
                <div class="evidence-item" data-id="${item.id}">
                    <div class="evidence-icon">${icon}</div>
                    <div class="evidence-content">
                        <div class="evidence-title">${escHtml(item.title)}</div>
                        <div class="evidence-description">${escHtml(item.description || '')}</div>
                        <div class="evidence-time">${time}</div>
                    </div>
                    <span class="control-help-anchor control-help-anchor--left evidence-remove-help">
                        <button class="evidence-remove" data-id="${item.id}" aria-label="Remove evidence" aria-describedby="evidenceRemoveHelp-${item.id}">
                            <i class="bi bi-x-lg" aria-hidden="true"></i>
                        </button>
                        <section class="leaflet-control-layers-list control-help-popup" id="evidenceRemoveHelp-${item.id}">Remove this evidence item.</section>
                    </span>
                </div>
            `;
        });
        html += '</div>';

        container.innerHTML = html;

        // Add remove handlers
        container.querySelectorAll('.evidence-remove').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.id;
                this.removeEvidence(id);
            });
        });
    }

    _getEvidenceIcon(type) {
        const icons = {
            'mission_start': '🚀',
            'mission_complete': '✅',
            'mission_failed': '❌',
            'analysis_result': '📊',
            'search_result': '🔍',
            'alteration': '🧬',
            'groundwater': '💧',
            'mineral': '💎',
            'report': '📄',
            'note': '📝',
            'image': '🖼️',
            'file': '📎',
            'default': '📌',
        };
        return icons[type] || icons.default;
    }

    _updateBadge() {
        const badge = this.elements.missionBadge;
        if (!badge) return;

        const count = this.state.evidence.length;
        if (count > 0) {
            badge.style.display = 'inline';
            badge.textContent = count;
        } else {
            badge.style.display = 'none';
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION STATUS UPDATE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Update mission status display
     * @param {Object} data - Mission status data
     */
    updateMissionStatus(data) {
        const container = this.elements.missionContainer;
        if (!container) return;

        // Update mission card if it exists
        const cardId = `mission-${data.missionId}`;
        const card = document.getElementById(cardId);
        if (card) {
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
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PANEL CONTENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Set results list content
     * @param {Array} results - Results data
     */
    setResults(results) {
        const container = this.elements.resultsList;
        if (!container) return;

        if (!results || results.length === 0) {
            container.innerHTML = `
                <div class="inspector-empty">
                    <i class="bi bi-search" aria-hidden="true"></i>
                    <p>Search for satellite scenes to see results here</p>
                </div>
            `;
            if (this.elements.resultCount) {
                this.elements.resultCount.textContent = '';
            }
            return;
        }

        if (this.elements.resultCount) {
            this.elements.resultCount.textContent = `(${results.length})`;
        }

        let html = '';
        results.forEach((scene, i) => {
            const date = scene.temporalCoverage?.startDate || scene.acquisitionDate || '—';
            const cloud = scene.cloudCover != null ? scene.cloudCover + '%' : '—';
            const id = scene.entityId || scene.displayId || `Scene ${i + 1}`;

            html += `
                <div class="result-card" data-idx="${i}">
                    <div class="card-id">${escHtml(id)}</div>
                    <div class="card-date">${this._formatDate(date)}</div>
                    <div class="card-meta">
                        <span class="badge badge-cloud">☁ ${cloud}</span>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    _formatDate(d) {
        if (!d || d === '—') return '—';
        try {
            return new Date(d).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
            });
        } catch {
            return d;
        }
    }

    /**
     * Set mission list content
     * @param {Array} missions - Mission data
     */
    setMissions(missions) {
        const container = this.elements.missionContainer;
        if (!container) return;

        if (!missions || missions.length === 0) {
            container.innerHTML = `
                <div class="inspector-empty">
                    <i class="bi bi-box" aria-hidden="true"></i>
                    <p>No active missions. Start one from the Mission panel.</p>
                </div>
            `;
            return;
        }

        let html = '';
        missions.forEach(mission => {
            const shortId = mission.id.length > 8 ? mission.id.substring(0, 8) : mission.id;
            const status = mission.status || 'Queued';
            const pct = mission.percent_complete || 0;

            html += `
                <div class="mission-card" id="mission-${mission.id}">
                    <div class="mission-card-header">
                        <span class="mission-id">MISSION ${shortId}</span>
                        <span class="mission-zone">${mission.zone || 'Custom'}</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${pct}%"></div>
                    </div>
                    <div class="mission-status-line">
                        <span class="status-text">${status}</span>
                        <span class="pct-text">${pct}%</span>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION PARAMETERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get mission parameters from the inspector
     * @returns {Object} Mission parameters
     */
    getMissionParams() {
        const W = parseFloat(this.elements.bboxW?.value);
        const S = parseFloat(this.elements.bboxS?.value);
        const E = parseFloat(this.elements.bboxE?.value);
        const N = parseFloat(this.elements.bboxN?.value);

        return {
            objective: this.elements.missionPrompt?.value || '',
            zoneId: this.elements.zoneSelect?.value || '',
            bbox: { W, S, E, N },
            dateStart: this.elements.dateStart?.value || '',
            dateEnd: this.elements.dateEnd?.value || '',
            cloudCover: parseInt(this.elements.cloudCover?.value || '30'),
        };
    }

    /**
     * Set mission parameters
     * @param {Object} params - Mission parameters
     */
    setMissionParams(params) {
        if (params.objective !== undefined && this.elements.missionPrompt) {
            this.elements.missionPrompt.value = params.objective;
        }
        if (params.zoneId !== undefined && this.elements.zoneSelect) {
            this.elements.zoneSelect.value = params.zoneId;
        }
        if (params.bbox) {
            if (this.elements.bboxW && params.bbox.W !== undefined) {
                this.elements.bboxW.value = params.bbox.W;
            }
            if (this.elements.bboxS && params.bbox.S !== undefined) {
                this.elements.bboxS.value = params.bbox.S;
            }
            if (this.elements.bboxE && params.bbox.E !== undefined) {
                this.elements.bboxE.value = params.bbox.E;
            }
            if (this.elements.bboxN && params.bbox.N !== undefined) {
                this.elements.bboxN.value = params.bbox.N;
            }
        }
        if (params.dateStart !== undefined && this.elements.dateStart) {
            this.elements.dateStart.value = params.dateStart;
        }
        if (params.dateEnd !== undefined && this.elements.dateEnd) {
            this.elements.dateEnd.value = params.dateEnd;
        }
        if (params.cloudCover !== undefined && this.elements.cloudCover) {
            this.elements.cloudCover.value = params.cloudCover;
            if (this.elements.cloudVal) {
                this.elements.cloudVal.textContent = `${params.cloudCover}%`;
            }
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PUBLIC METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Show a notification in the notes panel
     * @param {string} message - Notification message
     * @param {string} type - Notification type
     */
    notifyNotes(message, type = 'info') {
        if (this.elements.notesSaveStatus) {
            this.elements.notesSaveStatus.textContent = message;
            this.elements.notesSaveStatus.className = `notes-save-status ${type}`;
            setTimeout(() => {
                if (this.elements.notesSaveStatus) {
                    this.elements.notesSaveStatus.textContent = '';
                    this.elements.notesSaveStatus.className = 'notes-save-status';
                }
            }, 3000);
        }
    }

    /**
     * Focus on the mission prompt
     */
    focusMissionPrompt() {
        if (this.elements.missionPrompt) {
            this.elements.missionPrompt.focus();
            this.switchTab('mission');
        }
    }

    /**
     * Get the current mission ID
     * @returns {string|null} Mission ID
     */
    getMissionId() {
        return this.state.missionId;
    }

    /**
     * Set the current mission ID
     * @param {string} missionId - Mission ID
     */
    setMissionId(missionId) {
        this.state.missionId = missionId;
        this._loadNotes();
        this.events.emit('inspector:mission:changed', { missionId });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.close();
        this.state.evidence = [];
        this.state.notes = {};
        LOG.inspector('InspectorController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(InspectorController);
export default InspectorController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
