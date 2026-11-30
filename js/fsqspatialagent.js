/**
 * @file fsqspatialagent.js
 * @description Provides Fsqspatialagent behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module fsqspatialagent
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Fsqspatialagent responsibility owned by this module.
 *
 * @exports
 * This module exposes no explicit ES module exports.
 *
 * @dependencies
 * - ./core/FSQConfig.js
 * - ./core/Telemetry.js
 * - ./core/Utils.js?v=20261128-0943
 * - ./core/HealthStatus.js
 * - ./controllers/MercuryController.js?v=20261129-0745
 * - ./core/AARABBrainConnector.js
 * - ./core/Cursor.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
'use strict';
import { config } from './core/FSQConfig.js';
import { Telemetry } from './core/Telemetry.js';
import { ControlHelpNotice, redirectToAuth } from './core/Utils.js?v=20261128-0943';
import { gatewayHealthState } from './core/HealthStatus.js';
import { MercuryController } from './controllers/MercuryController.js?v=20261129-0745';
import { brainConnector } from './core/AARABBrainConnector.js';
import { cursor } from './core/Cursor.js';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STRUCTURED LOGGER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const LOG = (() => {
    const _stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
    const _fmt = (ns, ...a) => [`[GeoAlterSense ${_stamp()}] [${ns}]`, ...a];

    const _lvl = {
        info: (...a) => console.info(...a),
        debug: (...a) => console.debug(...a),
        warn: (...a) => console.warn(...a),
        error: (...a) => console.error(...a),
        group: (label) => console.group(label),
        end: () => console.groupEnd(),
        table: (...a) => console.table(...a),
    };

    return {
        info: (ns, msg, ctx = {}) => _lvl.info(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        debug: (ns, msg, ctx = {}) => _lvl.debug(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        warn: (ns, msg, ctx = {}) => _lvl.warn(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        error: (ns, msg, ctx = {}) => _lvl.error(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        group: (label) => _lvl.group(`[GeoAlterSense] ${label}`),
        end: () => _lvl.end(),
        table: (data) => { console.group('[GeoAlterSense] Table'); _lvl.table(data); _lvl.end(); },

        mission: (msg, ctx) => LOG.info('MISSION', msg, ctx),
        geospatial: (msg, ctx) => LOG.info('GEOSPATIAL', msg, ctx),
        alteration: (msg, ctx) => LOG.info('ALTERATION', msg, ctx),
        stream: (msg, ctx) => LOG.debug('STREAM', msg, ctx),
        auth: (msg, ctx) => LOG.info('AUTH', msg, ctx),
        ui: (msg, ctx) => LOG.debug('UI', msg, ctx),
        health: (msg, ctx) => LOG.info('HEALTH', msg, ctx),
        files: (msg, ctx) => LOG.info('FILES', msg, ctx),
        http: (msg, ctx) => LOG.debug('HTTP', msg, ctx),
        composer: (msg, ctx) => LOG.debug('COMPOSER', msg, ctx),
        data: (msg, ctx) => LOG.info('DATA', msg, ctx),
        inspector: (msg, ctx) => LOG.debug('INSPECTOR', msg, ctx),
        report: (msg, ctx) => LOG.info('REPORT', msg, ctx),
        media: (msg, ctx) => LOG.info('MEDIA', msg, ctx),
        stac: (msg, ctx) => LOG.info('STAC', msg, ctx),
        eikg: (msg, ctx) => LOG.info('EIKG', msg, ctx),
    };
})();

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// UTILITIES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const escHtml = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const formatISO = (date) => {
    if (typeof date === 'string') date = new Date(date);
    if (!(date instanceof Date) || isNaN(date.getTime())) date = new Date();
    return date.toISOString().replace('T', ' ').slice(0, 19);
};

const safeInt = (v, fb = 0) => {
    const n = Number.parseInt(String(v ?? ''), 10);
    return Number.isFinite(n) ? n : fb;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOAST SYSTEM
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const Toast = {
    show(message, type = 'info', duration = 4200) {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-stack';
            container.id = 'toastContainer';
            container.setAttribute('role', 'alert');
            container.setAttribute('aria-live', 'assertive');
            container.setAttribute('aria-atomic', 'true');
            document.body.appendChild(container);
        }

        const icons = {
            ok: 'check-circle-fill',
            bad: 'x-circle-fill',
            warn: 'exclamation-triangle-fill',
            info: 'info-circle-fill'
        };

        const el = document.createElement('section');
        el.className = `leaflet-control-layers-list toast-item ${type}`;
        const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
        el.innerHTML = `
            <i class="bi bi-${icons[type] ?? icons.info} toast-icon" aria-hidden="true"></i>
            <span>${escHtml(message)}</span>
            <span class="toast-time">${time}</span>
        `;

        container.appendChild(el);
        LOG.ui('Toast shown', { message, type });

        setTimeout(() => {
            el.classList.add('leaving');
            setTimeout(() => el.remove(), 260);
        }, duration);
    },

    ok(message, duration) { this.show(message, 'ok', duration); },
    bad(message, duration) { this.show(message, 'bad', duration); },
    warn(message, duration) { this.show(message, 'warn', duration); },
    info(message, duration) { this.show(message, 'info', duration); },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONFIRM MODAL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const Confirm = {
    async show(title, message = '', options = {}) {
        return new Promise(resolve => {
            const { okText = 'Confirm', cancelText = 'Cancel', type = 'warn' } = options;

            const existing = document.querySelector('.confirm-modal-overlay');
            if (existing) existing.remove();

            const modal = document.createElement('div');
            modal.className = 'confirm-modal-overlay';
            modal.innerHTML = `
                <div class="confirm-modal">
                    <div class="confirm-icon-area type-${type}">
                        <i class="bi bi-${type === 'warn' ? 'exclamation-triangle-fill' : 'question-circle-fill'}"></i>
                    </div>
                    <h3>${escHtml(title)}</h3>
                    <p>${escHtml(message)}</p>
                    <div class="confirm-actions">
                        <button class="btn-secondary" id="confirm-cancel">${escHtml(cancelText)}</button>
                        <button class="btn-primary type-${type}" id="confirm-ok">${escHtml(okText)}</button>
                    </div>
                </div>
            `;

            const close = (result) => {
                modal.classList.add('leaving');
                setTimeout(() => { modal.remove(); resolve(result); }, 220);
            };

            const handleEscape = (event) => {
                if (event.key === 'Escape') { close(false); document.removeEventListener('keydown', handleEscape); }
            };

            modal.querySelector('#confirm-ok')?.addEventListener('click', () => close(true));
            modal.querySelector('#confirm-cancel')?.addEventListener('click', () => close(false));
            modal.addEventListener('click', (event) => { if (event.target === modal) close(false); });

            document.addEventListener('keydown', handleEscape);
            document.body.appendChild(modal);
        });
    }
};

function calculateBboxMetrics(west, south, east, north) {
    if (
        ![west, south, east, north].every(Number.isFinite)
        || west < -180 || west > 180
        || east < -180 || east > 180
        || south < -90 || south > 90
        || north < -90 || north > 90
        || west >= east || south >= north
    ) return null;

    const radians = Math.PI / 180;
    const earthRadiusKm = 6371.0088;
    const deltaLongitude = (east - west) * radians;
    const deltaLatitude = (north - south) * radians;
    const centerLatitude = (south + north) / 2;
    return {
        centerLatitude,
        centerLongitude: (west + east) / 2,
        widthKm: earthRadiusKm * Math.cos(centerLatitude * radians) * deltaLongitude,
        heightKm: earthRadiusKm * deltaLatitude,
        areaKm2: earthRadiusKm ** 2 * deltaLongitude
            * (Math.sin(north * radians) - Math.sin(south * radians)),
    };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN CLASS: FSQSpatialAgent
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

class FSQSpatialAgent {
    
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // STATE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    
    map = null;
    bboxLayer = null;
    drawing = false;
    drawStart = null;
    scenes = [];
    activeMarkers = [];
    layerControl = null;
    baseLayers = {};
    generatedLayers = [];
    missionTargetsLayer = null;
    missionTargetMarkers = new Map();
    selectedMissionTargetKey = null;
    activeMissions = {};
    apiToken = null;
    currentUser = null;
    elements = {};
    initialized = false;
    isMounted = false;
    eventListeners = [];
    datasetLayers = {};
    geojsonLayer = null;
    activeMissionId = null;
    tenderZonesLayer = null;
    mapInitialized = false;
    mercuryAoiExplicit = false;
    gatewayCollections = [];
    datasetCatalogError = null;
    datasetCatalogLoaded = false;
    sceneResultsLayer = null;
    selectedScene = null;
    brainActionHistory = [];
    brainCursorHideTimer = null;
    deviceLocationLayer = null;
    deviceLocationWatchId = null;
    deviceLocationPosition = null;
    
    _refreshTokenTimeout = null;
    _tokenRefreshBuffer = 60 * 1000;
    _resizeHandler = null;
    _composerResizeObserver = null;
    _liveLocationPressTimer = null;
    _liveLocationClickSuppressionTimer = null;
    _suppressLiveLocationClick = false;
    _authCallbackSuccess = false;
    _isRefreshing = false;
    _refreshCooldown = 0;
    _refreshAttempts = 0;

    _sessionTimer = null;
    ui = {
        dark: true,
        sessionStart: Date.now(),
        sidebarOpen: false,
        activeTab: 'mission',
        isIdle: false,
        idleTimer: null,
    };
    
    composerState = {
        hasContent: false,
        selectedFiles: [],
        idleTimer: null,
        attachmentSources: new WeakMap(),
        attachmentPreviewUrls: new WeakMap(),
        attachmentHelpPanelId: 'attachButtonHelp',
        sending: false,
        queue: [],
        abortCtrl: null,
    };
    voiceRecognition = null;
    voiceInputBase = '';
    voiceMediaRecorder = null;
    liveCameraRecorder = null;
    liveCameraDiscardRecording = false;
    liveCameraStream = null;
    liveCameraPanel = null;
    
    healthState = {
        failures: 0,
        threshold: 5,
        open: false,
        lastFailure: null,
        resetMs: 60000,
    };

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CONSTRUCTOR
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    constructor() {
        window.app = this;
        window.geoApp = this;
        LOG.info('INIT', 'Workspace initializing...', {
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            version: '2.1.0'
        });

        this._cacheElements();
        this.authReady = this._initAuth()
            .catch((error) => {
                LOG.warn('AUTH', 'Authentication initialization failed', { error: error.message });
            })
            .then(() => this._loadWorkstreamHistory());
        this._initMap();
        this._populateDataSourceSelects();
        this._initEventListeners();
        this._setDateDefaults();
        this._updateBboxHud();
        this._populateTenderZoneSelect();
        this._initComposer();
        this.authReady.finally(() => this._loadDatasets());
        this._initTheme();
        this._initAnimationController();
        this._initInspector();
        this.mercuryController = new MercuryController({ app: this });
        brainConnector.configure({
            profile: config.API_CONFIG.aarabBrain.profile,
            vertical: config.API_CONFIG.aarabBrain.vertical,
            proxyUrl: config.API_CONFIG.baseUrl,
            endpoint: config.API_CONFIG.endpoints.aarabBrainProcess,
            request: (endpoint, options) => this._apiRequest(endpoint, options),
        });

        this.initialized = true;
        this.isMounted = true;

        LOG.info('INIT', 'GeoAlterSense mission workspace initialized');
        LOG.info('INIT', 'Define an objective, select data sources, search Earth observation data, then start a mission');

        this._startHealthChecks();
        this._updateSystemStatus('checking');
        Toast.show('GeoAlterSense ready. Define mission objective and search area.', 'info', 5000);
    }

    _cacheElements() {
        this.elements = {
            map: document.getElementById('map'),
            mapView: document.getElementById('map-view'),
            composerDock: document.getElementById('composerDock'),
            liveLocationControlAnchor: document.getElementById('liveLocationControlAnchor'),
            brainPanel: document.getElementById('aarabBrainPanel'),
            brainStatus: document.getElementById('aarabBrainStatus'),
            brainLog: document.getElementById('aarabBrainLog'),
            messagesContainer: document.getElementById('messagesContainer'),
            workstreamList: document.getElementById('workstreamList'),
            prompt: document.getElementById('prompt'),
            sendBtn: document.getElementById('sendBtn'),
            composerCollapseBtn: document.getElementById('composerCollapseBtn'),
            attachBtn: document.getElementById('attachBtn'),
            cameraBtn: document.getElementById('cameraBtn'),
            micBtn: document.getElementById('micBtn'),
            fileInput: document.getElementById('fileInput'),
            filePreview: document.getElementById('filePreview'),
            fileAttachmentList: document.getElementById('fileAttachmentList'),
            cameraAttachmentPreview: document.getElementById('cameraAttachmentPreview'),
            cameraAttachmentList: document.getElementById('cameraAttachmentList'),
            cameraLivePreviewSlot: document.getElementById('cameraLivePreviewSlot'),
            audioAttachmentPreview: document.getElementById('audioAttachmentPreview'),
            audioAttachmentList: document.getElementById('audioAttachmentList'),
            audioRecordingStatus: document.getElementById('audioRecordingStatus'),
            statusBar: document.getElementById('statusBar'),
            composerBox: document.getElementById('composerBox'),
            newWorkstreamBtn: document.getElementById('newWorkstreamBtn'),
            missionPrompt: document.getElementById('missionPrompt'),
            missionType: document.getElementById('missionType'),
            zoneSelect: document.getElementById('zoneSelect'),
            searchBtn: document.getElementById('searchBtn'),
            processBtn: document.getElementById('processBtn'),
            locateBtn: document.getElementById('locateBtn'),
            liveLocationBtn: document.getElementById('liveLocationBtn'),
            drawBtn: document.getElementById('drawBtn'),
            exportBtn: document.getElementById('exportBtn'),
            dateStart: document.getElementById('dateStart'),
            dateEnd: document.getElementById('dateEnd'),
            cloudCover: document.getElementById('cloudCover'),
            cloudVal: document.getElementById('cloudVal'),
            bboxW: document.getElementById('bboxW'),
            bboxS: document.getElementById('bboxS'),
            bboxE: document.getElementById('bboxE'),
            bboxN: document.getElementById('bboxN'),
            bboxHud: document.getElementById('bboxHud'),
            bboxHudHelp: document.getElementById('bboxHudHelp'),
            resultsList: document.getElementById('resultsList'),
            resultCount: document.getElementById('resultCount'),
            missionContainer: document.getElementById('missionContainer'),
            selectedTargetContainer: document.getElementById('selectedTargetContainer'),
            missionBadge: document.getElementById('missionBadge'),
            console: document.getElementById('console'),
            coordDisplay: document.getElementById('coordDisplay'),
            zoomDisplay: document.getElementById('zoomDisplay'),
            drawHint: document.getElementById('drawHint'),
            imgPanel: document.getElementById('imgPanel'),
            imgPreview: document.getElementById('imgPreview'),
            imgTitle: document.getElementById('imgTitle'),
            imgMeta: document.getElementById('imgMeta'),
            closeBtn: document.querySelector('.close-btn'),
            headerNav: document.querySelector('.header-nav'),
            menuBtn: document.getElementById('menuBtn'),
            sidebar: document.getElementById('appSidebar'),
            backdrop: document.getElementById('drawerBackdrop'),
            apiStatus: document.getElementById('apiStatus'),
            apiStatusText: document.getElementById('apiStatusText'),
            statusPulse: document.getElementById('statusPulse'),
            liveText: document.getElementById('liveText'),
            externalStatusPulses: document.getElementById('externalStatusPulses'),
            dataSourceContainer: document.getElementById('dataSourceContainer'),
            reportsView: document.getElementById('reports-view'),
            switchToMapBtn: document.getElementById('switchToMapBtn'),
            inspectorTabs: document.querySelectorAll('.inspector-tab'),
            inspectorPanels: document.querySelectorAll('.inspector-panel'),
            matterNotes: document.getElementById('matterNotes'),
            notesSaveStatus: document.getElementById('notesSaveStatus'),
            saveNotesBtn: document.getElementById('saveNotesBtn'),
            loginBtn: document.getElementById('loginBtn'),
            signupBtn: document.getElementById('signupBtn'),
            userAvatar: document.getElementById('userAvatar'),
            avatarImage: document.getElementById('avatarImage'),
            avatarStatusDot: document.getElementById('avatarStatusDot'),
        };
        LOG.debug('DOM', 'Elements cached');
    }

    async _loadWorkstreamHistory() {
        const container = this.elements.workstreamList;
        if (!container) return;
        container.setAttribute('aria-busy', 'true');

        if (!this._requireAuth({ redirect: false, showToast: false })) {
            this._renderWorkstreamHistoryEmpty('Sign in to view investigation history.');
            container.removeAttribute('aria-busy');
            return;
        }

        container.replaceChildren();
        try {
            const query = new URLSearchParams({ vertical: 'geospatial', limit: '50', offset: '0' });
            const response = await this._apiRequest(
                `${config.API_CONFIG.endpoints.aarabHistory}?${query}`,
                { method: 'GET', baseUrl: config.API_CONFIG.coreBaseUrl, _skipRetry: true }
            );
            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway history request failed.');
            }

            const data = this._unwrapApiData(response);
            const conversations = Array.isArray(data?.conversations)
                ? data.conversations
                : Array.isArray(data?.items) ? data.items : null;
            if (!conversations) throw new Error('Gateway returned an invalid history response.');

            if (conversations.length === 0) {
                const message = data.status === 'degraded'
                    ? 'Investigation history is temporarily unavailable.'
                    : 'No investigations yet.';
                this._renderWorkstreamHistoryEmpty(message, data.status === 'degraded' ? 'error' : 'empty');
                return;
            }

            const items = conversations.filter((record) => record && typeof record === 'object' && !Array.isArray(record));
            items.forEach((record, index) => {
                const item = document.createElement('div');
                item.className = 'workstream-item';
                item.setAttribute('role', 'listitem');

                const title = document.createElement('span');
                title.className = 'workstream-item-title';
                title.textContent = String(record.title || `Investigation ${index + 1}`);

                const details = document.createElement('span');
                details.className = 'workstream-item-details';
                const detailParts = [];
                const messageCount = Number(record.message_count);
                if (record.message_count !== null && record.message_count !== undefined && Number.isFinite(messageCount) && messageCount >= 0) {
                    detailParts.push(`${messageCount} ${messageCount === 1 ? 'message' : 'messages'}`);
                }

                const dateValue = record.last_seen || record.updated_at || record.created_at;
                if (dateValue) {
                    const date = new Date(dateValue);
                    if (Number.isFinite(date.getTime())) {
                        detailParts.push(date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }));
                    }
                }
                details.textContent = detailParts.join(' · ');
                item.append(title, details);
                container.appendChild(item);
            });

            if (!container.children.length) this._renderWorkstreamHistoryEmpty('No investigations yet.');
        } catch (error) {
            LOG.warn('HISTORY', 'Could not load workstream history', { error: error.message });
            this._renderWorkstreamHistoryEmpty('Investigation history is unavailable.', 'error');
        } finally {
            container.removeAttribute('aria-busy');
        }
    }

    _renderWorkstreamHistoryEmpty(message, state = 'empty') {
        const container = this.elements.workstreamList;
        if (!container) return;
        const empty = document.createElement('div');
        empty.className = `workstream-empty${state === 'error' ? ' is-error' : ''}`;
        empty.setAttribute('role', 'status');
        empty.textContent = message;
        container.replaceChildren(empty);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // THEME
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initTheme() {
        const saved = localStorage.getItem('geoaltersense_theme');
        this.ui.dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
        this._applyTheme(false);
        LOG.ui('Theme initialized', { dark: this.ui.dark });
    }

    _applyTheme(animate = true) {
        document.documentElement.setAttribute('data-theme', this.ui.dark ? 'dark' : 'light');
        if (animate) LOG.ui('Theme applied', { dark: this.ui.dark });
    }

    _toggleTheme() {
        this.ui.dark = !this.ui.dark;
        localStorage.setItem('geoaltersense_theme', this.ui.dark ? 'dark' : 'light');
        this._applyTheme();
        ControlHelpNotice.show('themeToggleButtonHelp', `Switched to ${this.ui.dark ? 'dark' : 'light'} mode.`, 'info');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // ANIMATION CONTROLLER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initAnimationController() {
        const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes

        const resetSessionTimer = () => {
            clearTimeout(this._sessionTimer);
            this._sessionTimer = setTimeout(() => {
                if (this.apiToken || this.currentUser) {
                    this._clearAuth();
                    Toast.show('Session timed out due to inactivity. Please log in again.', 'warn');
                    LOG.auth('Session timed out due to inactivity.');
                }
            }, SESSION_TIMEOUT);
        };

        const resetIdle = () => {
            clearTimeout(this.ui.idleTimer);
            if (this.ui.isIdle) { this.ui.isIdle = false; this._updateAnimationSpeed(); }
            this.ui.idleTimer = setTimeout(() => {
                this.ui.isIdle = true;
                this._updateAnimationSpeed();
            }, 45000);
            resetSessionTimer();
        };

        ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(ev =>
            window.addEventListener(ev, resetIdle, { passive: true })
        );
        resetIdle();
    }


    _updateAnimationSpeed() {
        const factor = this.composerState.sending ? 0.6 : (this.ui.isIdle ? 2.0 : 1.0);
        const current = document.documentElement.style.getPropertyValue('--anim-speed-factor');
        if (parseFloat(current) !== factor) {
            document.documentElement.style.setProperty('--anim-speed-factor', factor);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INSPECTOR
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initInspector() {
        this.elements.inspectorTabs?.forEach(tab => {
            tab.addEventListener('click', () => {
                const panelId = tab.dataset.panel;
                this._switchInspectorTab(panelId);
            });
        });

        if (this.elements.matterNotes) {
            let saveTimer;
            this.elements.matterNotes.addEventListener('input', () => {
                clearTimeout(saveTimer);
                saveTimer = setTimeout(() => this._saveNotes(), 2000);
            });
        }

        if (this.elements.saveNotesBtn) {
            this.elements.saveNotesBtn.addEventListener('click', () => this._saveNotes());
        }

        LOG.ui('Inspector initialized');
    }

    _switchInspectorTab(tabId) {
        this.ui.activeTab = tabId;
        this.elements.inspectorTabs?.forEach(t => {
            const active = t.dataset.panel === tabId;
            t.classList.toggle('active', active);
            t.setAttribute('aria-selected', String(active));
        });
        this.elements.inspectorPanels?.forEach(p => {
            if (p.id) {
                p.classList.toggle('active', p.id === `panel-${tabId}`);
            }
        });
        LOG.ui('Inspector tab switched', { tab: tabId });
    }

    _saveNotes() {
        const notes = this.elements.matterNotes?.value || '';
        const key = `geoaltersense_notes_${this.activeMissionId || 'global'}`;
        try {
            localStorage.setItem(key, notes);
            if (this.elements.notesSaveStatus) {
                this.elements.notesSaveStatus.textContent = `Saved ${formatISO(new Date())}`;
                setTimeout(() => { if (this.elements.notesSaveStatus) this.elements.notesSaveStatus.textContent = ''; }, 3000);
            }
            LOG.ui('Notes saved', { key, length: notes.length });
        } catch (err) {
            LOG.error('NOTES', 'Save failed', { error: err.message });
        }
    }

    _loadNotes() {
        const key = `geoaltersense_notes_${this.activeMissionId || 'global'}`;
        try {
            const saved = localStorage.getItem(key);
            if (this.elements.matterNotes && saved) this.elements.matterNotes.value = saved;
        } catch { /* storage unavailable */ }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HEALTH CHECKS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _startHealthChecks() {
        setTimeout(() => this._checkHealth(), 1000);
        setInterval(() => this._checkHealth(), 60000);
    }

    async _checkHealth() {
        LOG.health('Checking system health');
        try {
            const response = await this._apiRequest(config.API_CONFIG.endpoints.healthDetailed, { method: 'GET' });
            const status = gatewayHealthState(response);
            this._updateSystemStatus(status);
            await this._refreshExternalStatusPulses();
            if (status === 'healthy') {
                this.healthState.failures = 0;
                LOG.health('System healthy', response);
            } else if (status === 'degraded') {
                this.healthState.failures++;
                LOG.warn('HEALTH', 'Gateway reports degraded health', response);
            } else {
                LOG.warn('HEALTH', 'Gateway returned an unrecognized health status');
            }
        } catch (err) {
            this.healthState.failures++;
            if (this.healthState.failures >= this.healthState.threshold) {
                this.healthState.open = true;
                this.healthState.lastFailure = Date.now();
                LOG.warn('HEALTH', 'Circuit breaker opened');
            }
            this._updateSystemStatus(err.status === 401 ? 'unauthorized' : 'unavailable');
            LOG.error('HEALTH', 'Health check failed', { error: err.message });
        }
    }

    async _refreshExternalStatusPulses() {
        if (!this.elements.externalStatusPulses) return;

        try {
            const response = await this._apiRequest('/', { method: 'GET' });
            const root = response?.data || response;
            const externalServices = root?.health?.external_services || {};

            this.elements.externalStatusPulses.replaceChildren();
            for (const [index, [name, service]] of Object.entries(externalServices).entries()) {
                if (!service || typeof service !== 'object') continue;
                const anchor = document.createElement('span');
                anchor.className = 'control-help-anchor control-help-anchor--left external-status-anchor';
                const pulse = document.createElement('button');
                const status = String(service.status || 'unknown').toLowerCase();
                pulse.type = 'button';
                pulse.className = 'external-status-pulse';
                pulse.dataset.state = status;
                pulse.setAttribute('aria-label', `${name}: ${status}`);
                const helpId = `externalServiceHelp-${index}`;
                pulse.setAttribute('aria-describedby', helpId);
                const indicator = document.createElement('i');
                indicator.className = 'bi bi-circle-fill';
                indicator.setAttribute('aria-hidden', 'true');
                pulse.appendChild(indicator);
                const healthUrls = Array.isArray(service.health_urls) && service.health_urls.length
                    ? service.health_urls
                    : [service.health_url || service.url].filter(Boolean);
                const help = document.createElement('section');
                help.className = 'leaflet-control-layers-list control-help-popup external-status-help';
                help.id = helpId;
                const heading = document.createElement('strong');
                heading.textContent = `${name}: ${status}`;
                help.appendChild(heading);
                if (healthUrls.length) {
                    const links = document.createElement('ul');
                    for (const value of healthUrls) {
                        let url;
                        try {
                            url = new URL(String(value), window.location.href);
                        } catch {
                            continue;
                        }
                        if (!['https:', 'http:'].includes(url.protocol)) continue;
                        const item = document.createElement('li');
                        const link = document.createElement('a');
                        link.href = url.href;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.textContent = url.href;
                        item.appendChild(link);
                        links.appendChild(item);
                    }
                    if (links.childElementCount) help.appendChild(links);
                }
                anchor.append(pulse, help);
                this.elements.externalStatusPulses.appendChild(anchor);
            }
        } catch (err) {
            LOG.warn('HEALTH', 'External service health pulse refresh failed', { error: err.message });
        }
    }

    _updateSystemStatus(status) {
        const labels = {
            checking: 'Checking gateway…',
            healthy: 'Gateway healthy',
            degraded: 'Gateway degraded',
            unavailable: 'Gateway unavailable',
            unauthorized: 'Gateway requires authentication',
            unknown: 'Gateway status unknown',
        };
        const indicatorStates = {
            checking: 'checking',
            healthy: 'ok',
            degraded: 'warn',
            unavailable: 'bad',
            unauthorized: 'bad',
            unknown: 'unknown',
        };
        const indicatorState = indicatorStates[status] || 'unknown';
        const pulseState = {
            ok: 'ok',
            checking: 'checking',
            warn: 'warn',
            bad: 'offline',
            unknown: 'unknown',
        }[indicatorState];
        if (this.elements.statusPulse) this.elements.statusPulse.dataset.state = pulseState;
        if (this.elements.liveText) {
            this.elements.liveText.textContent = labels[status] || labels.unknown;
            this.elements.liveText.className = `status-label ${status === 'healthy' ? 'status-busy' : 'status-idle'}`;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // AUTHENTICATION - COMPLETE PRODUCTION IMPLEMENTATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Initialize authentication - called from constructor
     */
    async _initAuth() {
        // Handle OAuth callback from URL
        this._handleAuthCallback();
        
        // Check storage for existing token
        if (!this.apiToken) {
            this.apiToken = this._getTokenFromStorage(true);
        }
        
        if (this.apiToken) {
            LOG.auth('Authentication token loaded from storage');
            this._setApiStatus('CONNECTED', true);
            this._updateAuthUI();
            const tokenIsValid = await this._validateToken();
            this._startTokenRefresh();
            if (tokenIsValid && this._authCallbackSuccess) {
                Toast.show('Login successful!', 'ok');
            }
        } else {
            // No token in storage - check for HttpOnly cookie session
            LOG.auth('No token in storage, checking for session cookie...');
            const hasSession = await this._checkCookieSession();
            if (hasSession && this._authCallbackSuccess) {
                Toast.show('Login successful!', 'ok');
            } else if (!hasSession) {
                this._setApiStatus('NO SESSION', false);
                this._updateAuthUI();
            }
        }
    }

    /**
     * Check for existing session via cookies
     * HttpOnly cookies cannot be read by JavaScript, so we validate
     * by making an authenticated request that the browser will send cookies with.
     */
    async _checkCookieSession() {
        LOG.auth('Checking for valid session via HttpOnly cookie...');
        
        try {
            const user = await this._fetchUserData();
            if (user) {
                LOG.auth('Session validated via HttpOnly cookie');
                this.currentUser = user;
                this._setApiStatus('CONNECTED', true);
                this._updateAuthUI();
                this._refreshAttempts = 0;

                if (!this.apiToken) {
                    const tokenFromCookie = this._getCookie('aarab_token');
                    if (tokenFromCookie && tokenFromCookie.length > 10) {
                        this.setAuthToken(tokenFromCookie);
                        LOG.auth('Access token loaded from cookie');
                    }
                }

                if (!this.apiToken) {
                    LOG.warn('AUTH', 'Session valid but no token cookie found; attempting fallback token fetch');
                    try {
                        const tokenResponse = await fetch(`${config.AUTH_API_BASE}/auth/refresh`, {
                            method: 'POST',
                            credentials: 'include',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json',
                            },
                            body: JSON.stringify({}),
                        });

                        if (tokenResponse.ok) {
                            const data = await tokenResponse.json();
                            const fallbackToken = data.access_token || data.token || data.data?.access_token;
                            if (fallbackToken) {
                                this.setAuthToken(fallbackToken);
                                LOG.auth('Access token fetched from auth/refresh fallback');
                            }
                        } else {
                            LOG.warn('AUTH', 'Token fallback endpoint rejected the session', { status: tokenResponse.status });
                        }
                    } catch (fallbackErr) {
                        LOG.warn('AUTH', 'Error fetching token fallback', { error: fallbackErr.message });
                    }
                
                    const storedToken = this._getTokenFromStorage();
                    if (storedToken && !this.apiToken) {
                        this.setAuthToken(storedToken);
                        LOG.auth('Access token loaded from storage as fallback');
                    }
                }

                return true;
            }

            // _fetchUserData may return null for a 401 before there is an access
            // token. Try the stored refresh-token flow, then validate /users/me again.
            if (!this.apiToken && this._getStoredRefreshToken()) {
                const refreshed = await this._refreshToken({ notifyOnFailure: false });
                if (refreshed) {
                    const refreshedUser = await this._fetchUserData();
                    if (refreshedUser) {
                        LOG.auth('Session restored via HttpOnly refresh cookie');
                        this.currentUser = refreshedUser;
                        this._setApiStatus('CONNECTED', true);
                        this._updateAuthUI();
                        this._refreshAttempts = 0;
                        return true;
                    }
                }
            }

            return false;
        } catch (err) {
            if (err.status !== 401) {
                LOG.warn('AUTH', 'Session check failed', { error: err.message });
            } else {
                LOG.auth('No valid session found (401)');
            }
            this._setApiStatus('NO SESSION', false);
            this._updateAuthUI();
            return false;
        }
    }

    /**
     * Handle OAuth callback from authentication page
     */
    _handleAuthCallback() {
        const params = new URLSearchParams(window.location.search);
        
        const success = params.get('success') === 'true';
        const error = params.get('error');
        
        if (success) {
            LOG.auth('Login successful, session cookie should be set');
            this._authCallbackSuccess = true;
            window.history.replaceState({}, document.title, window.location.pathname);
        } else if (error) {
            Toast.show(`Login failed: ${error}`, 'bad');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
        
        const token = params.get('token') || params.get('access_token') || params.get('auth_token');
        if (token) {
            LOG.auth('Token received from auth callback');
            this.setAuthToken(token);
            
            const newUrl = window.location.pathname + window.location.hash;
            window.history.replaceState({}, document.title, newUrl);
            
            this._authCallbackSuccess = true;
        }
    }

    /**
     * Set authentication token and persist it
     */
    setAuthToken(token) {
        if (!token || typeof token !== 'string' || token.trim() === '') {
            this._clearAuth();
            return;
        }
        
        this.apiToken = token;
        try {
            if (typeof config !== 'undefined' && typeof config.setBearerToken === 'function') {
                config.setBearerToken(token, true);
                LOG.debug('AUTH', 'Token synced with config');
            }
        } catch (e) {
            LOG.warn('AUTH', 'Failed to sync token to config', { error: e.message });
        }

        try {
            localStorage.setItem('aarab_access_token', token);
            sessionStorage.setItem('aarab_access_token', token);
            window.__AARAB_TOKEN = token;
            window.AARAB_ACCESS_TOKEN = token;
            window.ARYBIT_ACCESS_TOKEN = token;
            LOG.debug('AUTH', 'Token stored in localStorage and sessionStorage');
        } catch (e) {
            LOG.warn('AUTH', 'Failed to save token to storage', { error: e.message });
        }
        
        if (!this.currentUser) {
            const user = this._getUserData();
            if (user) this.currentUser = user;
        }
        
        this._setApiStatus('CONNECTED', true);
        this._updateAuthUI();
        this._startTokenRefresh();
        
        LOG.auth('Authentication token set', { tokenLength: token.length });
    }

    /**
     * Get token from storage
     */
    _getTokenFromStorage(silent = false) {
        if (this.apiToken) {
            LOG.debug('AUTH', 'Token found in memory (apiToken)');
            return this.apiToken;
        }
        try {
            if (typeof config !== 'undefined' && config.bearerToken && typeof config.bearerToken === 'string' && config.bearerToken.length > 10) {
                this.apiToken = config.bearerToken;
                LOG.debug('AUTH', 'Token found in config.bearerToken');
                return this.apiToken;
            }
        } catch (e) { /* ignore */ }

        try {
            if (window.__AARAB_TOKEN && typeof window.__AARAB_TOKEN === 'string' && window.__AARAB_TOKEN.length > 10) {
                this.apiToken = window.__AARAB_TOKEN;
                LOG.debug('AUTH', 'Token found in window.__AARAB_TOKEN');
                return this.apiToken;
            }
        } catch (e) { /* ignore */ }

        const cookieToken = this._getCookie('aarab_token');
        if (cookieToken && cookieToken.length > 10) {
            this.apiToken = cookieToken;
            try {
                localStorage.setItem('aarab_access_token', cookieToken);
            } catch (e) { /* ignore */ }
            LOG.debug('AUTH', 'Token found in cookie');
            return cookieToken;
        }

        const storageKeys = [
            () => localStorage.getItem('aarab_access_token'),
            () => sessionStorage.getItem('aarab_access_token'),
            () => localStorage.getItem('access_token'),
            () => sessionStorage.getItem('access_token'),
            () => window.AARAB_ACCESS_TOKEN,
            () => window.ARYBIT_ACCESS_TOKEN,
            () => window.__AARAB_TOKEN,
        ];

        for (const getter of storageKeys) {
            try {
                const token = getter();
                if (token && typeof token === 'string' && token.length > 10) {
                    this.apiToken = token;
                    try { localStorage.setItem('aarab_access_token', token); } catch (e) { /* ignore */ }
                    LOG.debug('AUTH', 'Token found in storage');
                    return token;
                }
            } catch (e) { /* ignore */ }
        }

        if (!silent) {
            LOG.warn('AUTH', 'No token found in any storage location');
        }
        return null;
    }

    /**
     * Clear all authentication data from the client
     */
    _clearAuth() {
        this.apiToken = null;
        this.currentUser = null;
        this._stopTokenRefresh();
        
        try {
            localStorage.removeItem('aarab_access_token');
            localStorage.removeItem('access_token');
            localStorage.removeItem('aarab_user');
            localStorage.removeItem('aarab_refresh_token');
        } catch (e) {
            LOG.warn('AUTH', 'Failed to clear local authentication storage', { error: e.message });
        }
        try {
            sessionStorage.removeItem('aarab_access_token');
            sessionStorage.removeItem('access_token');
            sessionStorage.removeItem('aarab_user');
            sessionStorage.removeItem('aarab_refresh_token');
        } catch (e) {
            LOG.warn('AUTH', 'Failed to clear session authentication storage', { error: e.message });
        }
        
        this._deleteCookie('aarab_token');
        this._deleteCookie('aarab_session');
        this._deleteCookie('aarab_refresh');
        
        this._setApiStatus('NO TOKEN', false);
        this._updateAuthUI();
        LOG.auth('Authentication cleared');
    }

    /**
     * Validate the current token with the backend
     */
    async _validateToken() {
        if (!this.apiToken) {
            this._clearAuth();
            return false;
        }
        
        try {
            const response = await this._apiRequest('/users/me', { method: 'GET' });
            
            if (response.data?.user || response.user) {
                LOG.auth('Token validated successfully');
                this._setApiStatus('CONNECTED', true);
                if (response.data?.user) {
                    this._setUserData(response.data.user);
                } else if (response.user) {
                    this._setUserData(response.user);
                }
                return true;
            } else {
                LOG.warn('AUTH', 'Token validation failed - unexpected response');
                this._clearAuth();
                return false;
            }
        } catch (err) {
            if (err.status === 401 || err.message?.includes('401') || err.message?.includes('expired')) {
                LOG.warn('AUTH', 'Token expired or invalid', { error: err.message });
                this._clearAuth();
                Toast.show('Your session has expired. Please log in again.', 'warn');
            } else {
                LOG.error('AUTH', 'Token validation error', { error: err.message });
            }
            return false;
        }
    }

    /**
     * Set user data in storage
     */
    _setUserData(user) {
        if (!user) return;
        
        this.currentUser = user;
        try {
            localStorage.setItem('aarab_user', JSON.stringify(user));
        } catch (e) {
            LOG.warn('AUTH', 'Failed to cache user data in local storage', { error: e.message });
        }
        try {
            sessionStorage.setItem('aarab_user', JSON.stringify(user));
        } catch (e) {
            LOG.warn('AUTH', 'Failed to cache user data in session storage', { error: e.message });
        }
        this._updateAuthUI();
        LOG.auth('User data stored', { user: user.email || user.username || 'unknown' });
    }

    /**
     * Get user data from storage
     */
    _getUserData() {
        try {
            const data = localStorage.getItem('aarab_user');
            if (data) {
                return JSON.parse(data);
            }
        } catch (e) { /* ignore */ }
        try {
            const data = sessionStorage.getItem('aarab_user');
            if (data) return JSON.parse(data);
        } catch (e) { /* ignore */ }
        return null;
    }

    /**
     * Fetch user data from API
     */
    async _fetchUserData({ skipAuth = false } = {}) {
        try {
            const response = await this._apiRequest('/users/me', { method: 'GET', skipAuth });
            const payload = response.data && typeof response.data === 'object' ? response.data : response;
            const user = payload.user || response.user;
            const accessToken = payload.access_token || response.access_token;
            if (accessToken && !this.apiToken) {
                this.setAuthToken(accessToken);
            }
            if (user) {
                this._setUserData(user);
                return user;
            } else {
                LOG.warn('AUTH', 'Failed to fetch user data - unexpected response structure');
                return null;
            }
        } catch (err) {
            if (err.status !== 401) {
                LOG.warn('AUTH', 'Failed to fetch user data', { error: err.message });
            }
            return null;
        }
    }

    /**
     * Update UI based on authentication state
     */
    _getProfileImageSrc(user) {
        const image = [
            user?.avatar_url,
            user?.avatarUrl,
            user?.profile_image_url,
            user?.profileImageUrl,
            user?.profile_image,
            user?.profileImage,
            user?.picture,
            user?.photo_url,
            user?.photoUrl,
            user?.photoURL,
            user?.image_url,
            user?.imageUrl,
        ].find((value) => typeof value === 'string' && value.trim());

        if (!image) return null;
        try {
            const url = new URL(image.trim(), document.baseURI);
            return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
        } catch {
            return null;
        }
    }

    _updateAuthUI() {
        const loginBtn = this.elements.loginBtn;
        const signupBtn = this.elements.signupBtn;
        const userAvatar = this.elements.userAvatar;
        const avatarImage = this.elements.avatarImage;
        const avatarStatusDot = this.elements.avatarStatusDot;
        
        const isAuthenticated = !!this.apiToken || !!this.currentUser;
        
        if (loginBtn) loginBtn.style.display = isAuthenticated ? 'none' : 'flex';
        if (signupBtn) signupBtn.style.display = isAuthenticated ? 'none' : 'flex';
        
        if (userAvatar) {
            userAvatar.classList.toggle('is-hidden', !isAuthenticated);
        }
        
        const user = this._getUserData() || this.currentUser;
        if (avatarImage) {
            const fallbackSrc = avatarImage.dataset.fallbackSrc || 'img/arybit-geoaltersense-icon.svg';
            avatarImage.src = (isAuthenticated && this._getProfileImageSrc(user)) || fallbackSrc;
        }
        if (userAvatar && user) userAvatar.title = `${user.name || user.username || user.email || 'User'} account`;
        
        if (avatarStatusDot) {
            avatarStatusDot.classList.toggle('is-visible', isAuthenticated);
        }

        const markerElement = this.deviceLocationLayer?.getElement();
        if (markerElement?.dataset.status) {
            this._setDeviceLocationStatus(markerElement.dataset.status);
        }
        
        LOG.auth('UI updated', { authenticated: isAuthenticated });
    }

    /**
     * Initiate login flow
     */
    login() {
        const returnUrl = window.location.href;
        redirectToAuth({ path: 'auth/login/index.html', returnUrl });
    }

    /**
     * Handle user logout with confirmation
     */
    async logout() {
        const confirmed = await Confirm.show(
            'Logout?',
            'Are you sure you want to log out? You will need to sign in again to access all features.',
            { okText: 'Logout', cancelText: 'Cancel', type: 'warn' }
        );
        
        if (!confirmed) return;
        
        LOG.auth('Logout initiated');
        
        try {
            await this._apiRequest(config.API_CONFIG.endpoints.logout, {
                method: 'POST',
                baseUrl: config.AUTH_API_BASE,
                credentials: 'include',
            });
        } catch (err) {
            LOG.warn('AUTH', 'Logout API call failed, clearing local session anyway', { error: err.message });
        }
        
        this._clearAuth();
        Toast.show('You have been logged out.', 'info');
        
        const returnUrl = window.location.href;
        redirectToAuth({ path: 'auth/login/index.html', returnUrl });
    }

    /**
     * Check if user is authenticated.
     * @param {Object} options - Options
     * @param {boolean} options.redirect - Whether to redirect to login (default: true)
     * @param {boolean} options.showToast - Whether to show a toast message (default: true)
     * @returns {boolean} True if authenticated
     */
    _requireAuth({ redirect = true, showToast = true } = {}) {
        const isAuthenticated = !!this.apiToken || !!this.currentUser;
        
        if (!isAuthenticated) {
            if (showToast) {
                Toast.show('Please sign in to use this feature.', 'warn');
            }
            if (redirect) {
                this.login();
            }
            return false;
        }
        return true;
    }

    /**
     * Get current authentication status
     */
    getAuthStatus() {
        return {
            authenticated: !!this.apiToken,
            token: this.apiToken ? `${this.apiToken.substring(0, 10)}...` : null,
            user: this._getUserData(),
            tokenValid: !!this.apiToken,
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TOKEN REFRESH - PRODUCTION IMPLEMENTATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Start token refresh timer based on JWT expiry
     */
    _startTokenRefresh() {
        this._stopTokenRefresh();
        if (!this.apiToken) return;
        
        try {
            const payload = this._decodeJwt(this.apiToken);
            if (payload && payload.exp) {
                const expiryMs = payload.exp * 1000;
                const now = Date.now();
                const timeUntilExpiry = expiryMs - now;
                const refreshIn = Math.max(0, timeUntilExpiry - this._tokenRefreshBuffer);
                
                if (refreshIn > 0) {
                    LOG.auth(`Token refresh scheduled in ${Math.round(refreshIn / 1000)}s`);
                    this._refreshTokenTimeout = setTimeout(() => this._refreshToken(), refreshIn);
                } else if (this._isRefreshing) {
                    LOG.auth('Token already expired, refresh already in progress — not scheduling another');
                } else {
                    LOG.warn('AUTH', 'Token already expired or near expiry; waiting for a 401 rather than auto-refreshing');
                }
            } else {
                LOG.auth('Cannot decode JWT, using fixed refresh interval (15min)');
                this._refreshTokenTimeout = setTimeout(() => this._refreshToken(), 15 * 60 * 1000);
            }
        } catch (e) {
            LOG.warn('AUTH', 'Error starting token refresh, using fallback interval', { error: e.message });
            this._refreshTokenTimeout = setTimeout(() => this._refreshToken(), 15 * 60 * 1000);
        }
    }

    /**
     * Stop token refresh timer
     */
    _stopTokenRefresh() {
        if (this._refreshTokenTimeout) {
            clearTimeout(this._refreshTokenTimeout);
            this._refreshTokenTimeout = null;
        }
    }

    _getStoredRefreshToken() {
        if (typeof config !== 'undefined' && config.refreshToken) return config.refreshToken;
        try {
            return localStorage.getItem('aarab_refresh_token')
                || sessionStorage.getItem('aarab_refresh_token')
                || null;
        } catch (error) {
            LOG.debug('AUTH', 'Refresh token storage is unavailable', { error: error.message });
            return null;
        }
    }

    /**
     * Refresh the authentication token
     * Returns true if successful, false otherwise
     */
    async _refreshToken({ notifyOnFailure = true, clearOnFailure = true } = {}) {
        if (this._isRefreshing) {
            LOG.auth('Refresh already in progress, waiting...');
            return new Promise((resolve) => {
                const checkDone = () => {
                    if (!this._isRefreshing) {
                        resolve(this.apiToken !== null);
                    } else {
                        setTimeout(checkDone, 100);
                    }
                };
                checkDone();
            });
        }

        if (Date.now() < this._refreshCooldown) {
            LOG.warn('AUTH', 'Refresh token attempt skipped due to cooldown.');
            return false;
        }

        const refreshToken = this._getStoredRefreshToken();
        if (!refreshToken) {
            LOG.debug('AUTH', 'Token refresh skipped because no refresh token is available');
            return false;
        }

        this._isRefreshing = true;
        LOG.auth('Attempting to refresh token via /auth/refresh endpoint...');
        
        try {
            const response = await this._apiRequest(config.API_CONFIG.endpoints.refresh, {
                method: 'POST',
                baseUrl: config.AUTH_API_BASE,
                skipAuth: true,
                _skipRetry: true,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken }),
            });

            const payload = response.data && typeof response.data === 'object' ? response.data : response;
            const newToken = payload.access_token || payload.token;
            if (typeof newToken !== 'string' || newToken.trim() === '') {
                throw new Error('Refresh endpoint did not return an access token');
            }

            this.setAuthToken(newToken);
            this._refreshCooldown = 0;
            this._refreshAttempts = 0;
            LOG.auth('Token refreshed successfully.');
            return true;
        } catch (err) {
            const logFailure = notifyOnFailure ? LOG.error : LOG.debug;
            logFailure('AUTH', 'Token refresh request failed.', { error: err?.message || err });
            this._refreshCooldown = Date.now() + (config.API_CONFIG.refreshTokenCooldown || 30000);
            if (clearOnFailure) this._clearAuth();
            if (notifyOnFailure) {
                Toast.show('Your session has expired. Please log in again.', 'warn');
            }
            return false;
        } finally {
            this._isRefreshing = false;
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

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // COOKIE HELPERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _getCookie(name) {
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) {
            return decodeURIComponent(parts.pop().split(';').shift());
        }
        return null;
    }

    _setCookie(name, value, days = 1) {
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax; Secure`;
    }

    _deleteCookie(name) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax; Secure`;
    }

    _debugCookies() {
        const cookies = document.cookie.split(';').reduce((acc, cookie) => {
            const [key, ...valueParts] = cookie.trim().split('=');
            if (key) {
                acc[key] = decodeURIComponent(valueParts.join('='));
            }
            return acc;
        }, {});

        console.log('=== Cookie Debug ===');
        console.log('Cookie names:', Object.keys(cookies));
        console.log('aarab_session:', cookies.aarab_session ? 'Present' : 'Missing');
        console.log('aarab_token:', cookies.aarab_token ? 'Present' : 'Missing');
        console.log('===================');
        return Object.fromEntries(Object.keys(cookies).map((key) => [key, Boolean(cookies[key])]));
    }

    _debugAuth() {
        console.log('=== Auth Debug ===');
        console.log('apiToken (memory):', this.apiToken ? 'Present' : 'Missing');
        console.log('currentUser:', this.currentUser ? 'Present' : 'Missing');
        
        try {
            const localToken = localStorage.getItem('aarab_access_token');
            console.log('localStorage token:', localToken ? 'Present' : 'Missing');
            const sessionToken = sessionStorage.getItem('aarab_access_token');
            console.log('sessionStorage token:', sessionToken ? 'Present' : 'Missing');
        } catch (e) { 
            console.log('storage access error', e.message); 
        }
        
        console.log('window.__AARAB_TOKEN:', (typeof window !== 'undefined' && window.__AARAB_TOKEN) ? '✅ Present' : '❌ Missing');
        
        const headers = this._getHeaders();
        console.log('Request header names:', Object.keys(headers));
        console.log('Authorization header:', headers['Authorization'] ? 'Present' : 'Missing');
        console.log('==================');
        
        return {
            apiTokenPresent: Boolean(this.apiToken),
            currentUserPresent: Boolean(this.currentUser),
        };
    }

    _getStorageItem(storage, key) {
        try {
            return storage.getItem(key);
        } catch {
            return null;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // API HELPERS WITH FIXED AUTHENTICATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setApiStatus(text, live) {
        if (this.elements.apiStatus) {
            this.elements.apiStatus.className = `status-item${live ? ' live' : ''}`;
        }
        if (this.elements.apiStatusText) {
            this.elements.apiStatusText.textContent = text;
        }
    }

    /**
     * Get headers for API requests - includes Authorization token
     */
    _getHeaders({ allowMissingToken = false } = {}) {
        const headers = { ...config.API_CONFIG.headers };

        // Merge config auth headers first, but do not let them override the in-memory token.
        try {
            if (typeof config.getAuthHeaders === 'function') {
                const authHeaders = config.getAuthHeaders(true) || {};
                Object.assign(headers, authHeaders);
                LOG.debug('AUTH', 'Merged headers from config.getAuthHeaders()', { hasAuth: !!authHeaders['Authorization'] });
            }
        } catch (e) {
            LOG.warn('AUTH', 'config.getAuthHeaders() failed', { error: e.message });
        }

        // PRIMARY: use the in-memory token first, then storage, then config fallback.
        let token = this.apiToken || null;
        let tokenSource = token ? 'apiToken' : null;

        if (!token) {
            token = this._getTokenFromStorage(allowMissingToken);
            tokenSource = token ? 'storage' : tokenSource;
        }

        if (!token) {
            try {
                if (typeof config !== 'undefined' && config.bearerToken && typeof config.bearerToken === 'string' && config.bearerToken.length > 10) {
                    token = config.bearerToken;
                    tokenSource = 'config';
                }
            } catch (e) { /* ignore */ }
        }

        if (token && typeof token === 'string' && token.length > 10) {
            headers['Authorization'] = `Bearer ${token}`;
            LOG.debug('AUTH', 'Added Bearer token to request headers', {
                tokenLength: token.length,
                source: tokenSource || 'unknown'
            });
        } else {
            if (!allowMissingToken) {
                LOG.warn('AUTH', 'No token available for request headers - authentication may fail');
            }
        }

        // ⭐ CRITICAL: Remove X-Requested-With to avoid preflight
        delete headers['X-Requested-With'];

        return headers;
    }

    _prepareHeaders(headers, method) {
        const next = { ...headers };
        // ⭐ CRITICAL: Only remove X-Requested-With - it triggers preflight
        // ⭐ DO NOT remove Authorization header
        delete next['X-Requested-With'];
        if (method === 'GET' || method === 'HEAD') {
            delete next['Content-Type'];
        }
        return next;
    }

    /**
     * Universal API request handler with proper authentication
     * When skipAuth: true, NO auth headers are sent (for refresh endpoint)
     */
    async _apiRequest(endpoint, options = {}) {
        // ⭐ Debug: Check token status before making request
        try {
            const currentToken = this._getTokenFromStorage(true);
            LOG.debug('HTTP', 'API Request', {
                endpoint,
                method: options.method || 'GET',
                hasToken: !!currentToken,
                tokenLength: currentToken ? currentToken.length : 0,
                skipAuth: !!options.skipAuth,
                hasAuthHeaderInOptions: !!(options.headers && options.headers['Authorization'])
            });
        } catch (e) {
            LOG.debug('HTTP', 'API Request debug failed to read token', { error: e.message });
        }

        // ⭐ Determine if this is an auth endpoint where we should skip auth
        let headers;
        const isRefreshEndpoint = endpoint === config.API_CONFIG.endpoints.refresh || 
                                  endpoint?.includes?.('/auth/refresh');
        const isLoginOrLogout = endpoint === config.API_CONFIG.endpoints.login ||
                                endpoint === config.API_CONFIG.endpoints.logout ||
                                endpoint?.includes?.('/auth/login') ||
                                endpoint?.includes?.('/auth/logout');
        const isMeEndpoint = endpoint === config.API_CONFIG.endpoints.me ||
                             endpoint?.includes?.('/users/me');
        const isAuthApiPath = isRefreshEndpoint || isLoginOrLogout || isMeEndpoint;
        const isAuthEndpoint = isRefreshEndpoint || isLoginOrLogout ||
                               isMeEndpoint ||
                               options.baseUrl === config.AUTH_API_BASE ||
                               options.baseUrl?.includes?.('/authenticate');
        const isPublicEndpoint =
            [
                '/',
                config.API_CONFIG.endpoints.health,
                '/health',
                '/healthz',
                '/ready',
                '/ping',
                '/version',
                '/v1/health',
                '/v1/ping',
                '/v1/version',
            ].includes(endpoint) ||
            endpoint?.startsWith('/v1/health/');
        
        if (!options.baseUrl && isAuthApiPath) {
            options = { ...options, baseUrl: config.AUTH_API_BASE };
        }

        // ⭐ Build headers based on skipAuth
        if (options.skipAuth || isRefreshEndpoint || isPublicEndpoint) {
            // For skipAuth: Start with clean base headers (no auth)
            headers = { ...config.API_CONFIG.headers };
            delete headers['Authorization'];
            delete headers['X-API-Key'];
            delete headers['X-Access-Token'];
            if (options.headers) {
                headers = { ...headers, ...options.headers };
                delete headers['Authorization'];
                delete headers['X-API-Key'];
                delete headers['X-Access-Token'];
            }
        } else {
            // Normal flow: get headers including auth
            headers = { ...this._getHeaders({ allowMissingToken: isMeEndpoint }), ...(options.headers || {}) };
            
            // ⭐ Verify Authorization header is present
            if (!headers['Authorization'] && !isMeEndpoint) {
                LOG.warn('AUTH', '⚠️ No Authorization header after _getHeaders()', { endpoint });
                // One more attempt to add token directly
                const token = this._getTokenFromStorage();
                if (token) {
                    headers['Authorization'] = `Bearer ${token}`;
                    LOG.debug('AUTH', 'Added Authorization header directly', { endpoint });
                }
            }
        }

        const method = (options.method || 'GET').toUpperCase();
        headers = this._prepareHeaders(headers, method);
        
        const fetchOptions = {
            ...options,
            headers,
            credentials: 'include',
        };
        
        delete fetchOptions.skipAuth;
        
        // Circuit breaker check
        if (this.healthState.open) {
            if (Date.now() - this.healthState.lastFailure < this.healthState.resetMs) {
                throw new Error('Circuit breaker open — service temporarily unavailable');
            }
            LOG.health('Circuit breaker half-open probe');
            this.healthState.open = false;
            this.healthState.failures = this.healthState.threshold - 1;
        }
        
        // Handle URL construction
        const baseUrl = options.baseUrl || config.API_CONFIG.baseUrl;
        let url;
        if (endpoint.startsWith('http://') || endpoint.startsWith('https')) {
            url = endpoint;
        } else {
            url = `${baseUrl}${endpoint}`;
        }

        const t0 = performance.now();

        if (!isRefreshEndpoint && !isAuthEndpoint) {
            LOG.http(`→ ${method} ${endpoint}`, { 
                attempt: options._attempt || 0,
                skipAuth: options.skipAuth || false,
                hasAuthHeader: !!headers['Authorization'],
            });
        }

        LOG.debug('API DEBUG', 'Headers being sent', {
            endpoint,
            hasAuth: !!headers['Authorization'],
            authHeader: headers['Authorization'] ? `${String(headers['Authorization']).substring(0, 30)}...` : 'MISSING',
            tokenPresent: !!this.apiToken,
        });

        try {
            const response = await fetch(url, fetchOptions);
            const dur = Math.round(performance.now() - t0);
            
            if (!isRefreshEndpoint && !isAuthEndpoint) {
                LOG.http(`← ${method} ${endpoint}`, { status: response.status, durationMs: dur });
            }

            if (!response.ok) {
                let errorData;
                try {
                    errorData = await response.json();
                } catch (e) {
                    errorData = {};
                }
                const msg = errorData.message || errorData.error || `HTTP ${response.status}`;

                // Only attempt token refresh on 401 if NOT skipAuth and NOT auth endpoints
                if (response.status === 401 && !options.skipAuth && !isRefreshEndpoint && !isAuthEndpoint && !options._skipRetry && (options._attempt || 0) < 1) {
                    LOG.auth('Received 401, attempting token refresh...');
                    const refreshed = await this._refreshToken({
                        notifyOnFailure: false,
                        clearOnFailure: false,
                    });
                    if (refreshed) {
                        LOG.auth('Token refreshed, retrying original request');
                        const retryOptions = { ...options, _skipRetry: true, _attempt: (options._attempt || 0) + 1 };
                        const retryHeaders = { ...this._getHeaders(), ...(retryOptions.headers || {}) };
                        try {
                            const retryResponse = await fetch(url, {
                                ...retryOptions,
                                headers: retryHeaders,
                                credentials: 'include',
                            });
                            if (!retryResponse.ok) {
                                const errData = await retryResponse.json().catch(() => ({}));
                                throw new Error(errData.message || `HTTP ${retryResponse.status} after refresh`);
                            }
                            return retryResponse.json();
                        } catch (retryErr) {
                            this._clearAuth();
                            Toast.show('Your session has expired. Please log in again.', 'warn');
                            throw retryErr;
                        }
                    } else {
                        this._clearAuth();
                        Toast.show('Your session has expired. Please log in again.', 'warn');
                        throw new Error('Session expired - please log in again');
                    }
                }

                if (response.status >= 500) {
                    this.healthState.failures++;
                    if (this.healthState.failures >= this.healthState.threshold) {
                        this.healthState.open = true;
                        this.healthState.lastFailure = Date.now();
                        LOG.warn('HEALTH', 'Circuit breaker opened');
                    }
                }
                
                const error = new Error(msg);
                error.status = response.status;
                throw error;
            }

            this.healthState.failures = 0;
            return response.json();

        } catch (err) {
            if (err.name === 'AbortError') throw err;
            
            if (!isRefreshEndpoint && !isAuthEndpoint) {
                LOG.error('HTTP', `${method} ${endpoint} failed`, { error: err.message });
            }
            
            const sessionExpired = err.message?.includes('Session expired') || err.message?.includes('after refresh');
            if (options._retry !== undefined && options._retry > 0 && !options.skipAuth && !isRefreshEndpoint && !isAuthEndpoint && !options._skipRetry && (options._attempt || 0) < 2 && !sessionExpired) {
                const delay = 2 ** (options._attempt || 0) * 300 + Math.random() * 80;
                LOG.http(`Retrying in ${Math.round(delay)}ms`, { retriesLeft: options._retry - 1 });
                await new Promise(r => setTimeout(r, delay));
                return this._apiRequest(endpoint, {
                    ...options,
                    _retry: options._retry - 1,
                    _attempt: (options._attempt || 0) + 1,
                });
            }
            throw err;
        }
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

        const msgContainer = this.elements.messagesContainer;
        if (msgContainer) {
            msgContainer.style.display = 'none';
        }

        try {
            this.map = L.map('map', {
                zoomControl: false,
                attributionControl: true,
                fadeAnimation: true,
                zoomAnimation: true,
                markerZoomAnimation: true,
                center: config.UI_CONFIG.mapDefaults.center,
                zoom: config.UI_CONFIG.mapDefaults.zoom,
            });

            setTimeout(() => {
                if (this.map) {
                    this.map.invalidateSize();
                    LOG.geospatial('Map size invalidated on load');
                }
            }, 50);

            const updateMapControlPosition = () => {
                if (!this.elements.composerDock || !this.elements.mapView) return;
                const composerTop = this.elements.composerDock.getBoundingClientRect().top;
                this.elements.mapView.style.setProperty(
                    '--map-control-bottom',
                    `${Math.max(0, window.innerHeight - composerTop + 12)}px`
                );
            };
            updateMapControlPosition();

            this._resizeHandler = () => {
                if (this.map) {
                    this.map.invalidateSize();
                }
                updateMapControlPosition();
            };
            window.addEventListener('resize', this._resizeHandler);
            if (this.elements.composerDock && typeof ResizeObserver !== 'undefined') {
                this._composerResizeObserver = new ResizeObserver(updateMapControlPosition);
                this._composerResizeObserver.observe(this.elements.composerDock);
            }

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

            this.baseLayers = {
                'OpenStreetMap': osmLayer,
                'Satellite': satelliteLayer,
                'Terrain': terrainLayer,
            };
            this.layerControl = L.control.layers(
                this.baseLayers,
                {},
                { collapsed: true, position: 'topright' }
            ).addTo(this.map);

            const zoomControl = L.control.zoom({ position: 'bottomleft' }).addTo(this.map);
            const zoomContainer = zoomControl.getContainer();
            if (zoomContainer) {
                zoomContainer.querySelectorAll('a').forEach((button) => {
                    button.removeAttribute('title');
                    button.setAttribute('aria-describedby', 'mapZoomHelp');
                });
                const zoomHelp = document.createElement('section');
                zoomHelp.className = 'leaflet-control-layers-list control-help-popup';
                zoomHelp.id = 'mapZoomHelp';
                zoomHelp.textContent = 'Use + to zoom in and − to zoom out.';
                zoomContainer.appendChild(zoomHelp);
            }

            if (this.elements.liveLocationBtn) {
                const liveLocationControl = L.control({ position: 'bottomright' });
                liveLocationControl.onAdd = () => (
                    this.elements.liveLocationControlAnchor || this.elements.liveLocationBtn
                );
                liveLocationControl.addTo(this.map);
            }

            this.missionTargetsLayer = L.layerGroup().addTo(this.map);
            this.layerControl.addOverlay(this.missionTargetsLayer, 'Mission Targets');

            this._setBaseLayer(osmLayer);
            this._initTenderZonesLayer();

            this.map.on('mousemove', (e) => this._onMouseMove(e));
            this.map.on('zoomend', () => this._onZoomEnd());
            this.map.on('moveend', () => this._onMoveEnd());

            requestAnimationFrame(() => {
                if (this.map) {
                    this.map.invalidateSize();
                }
            });

            const observer = new MutationObserver(() => {
                const rect = this.elements.map.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    this.map.invalidateSize();
                    LOG.geospatial('Map rendered after visibility check');
                    observer.disconnect();
                }
            });
            observer.observe(this.elements.map, {
                attributes: true,
                attributeFilter: ['style', 'class'],
                childList: true,
                subtree: true,
            });

            document.body.classList.add('map-loaded');
            this.mapInitialized = true;
            LOG.geospatial('Map initialized successfully');

        } catch (err) {
            LOG.error('GEOSPATIAL', 'Map initialization failed', { error: err.message });
            Toast.show('Failed to initialize map', 'bad');
        }
    }

    _onMouseMove(e) {
        if (this.elements.coordDisplay) {
            this.elements.coordDisplay.innerHTML =
                `<span>LAT ${e.latlng.lat.toFixed(4)} &nbsp; LON ${e.latlng.lng.toFixed(4)}</span>`;
        }
    }

    _onZoomEnd() {
        const z = this.map.getZoom();
        if (this.elements.zoomDisplay) {
            this.elements.zoomDisplay.innerHTML = `<span>ZOOM ${z}</span>`;
        }
    }

    _onMoveEnd() {}

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TENDER ZONES LAYER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initTenderZonesLayer() {
        if (!this.map || !this.layerControl) return;
        if (!Object.keys(config.TENDER_ZONES || {}).length) return;

        if (this.tenderZonesLayer) {
            this.map.removeLayer(this.tenderZonesLayer);
        }

        this.tenderZonesLayer = L.featureGroup();
        const zoneStyle = {
            color: 'var(--warn, #f59e0b)',
            weight: 2,
            fillColor: 'var(--warn, #f59e0b)',
            fillOpacity: 0.08,
            dashArray: '5, 5',
        };

        for (const zoneId in config.TENDER_ZONES) {
            const zone = config.TENDER_ZONES[zoneId];
            if (zone.coordinates && zone.coordinates.length > 0) {
                const leafletCoords = zone.coordinates.map(c => [c[1], c[0]]);
                const polygon = L.polygon(leafletCoords, zoneStyle)
                    .bindTooltip(
                        `<b>${zone.name} (${zone.commodity})</b><br>${zone.county} County`,
                        { sticky: true, className: 'tender-zone-tooltip' }
                    );
                this.tenderZonesLayer.addLayer(polygon);
            }
        }

        this.tenderZonesLayer.addTo(this.map);
        this.layerControl.addOverlay(this.tenderZonesLayer, 'Kenya Tender Zones (2026)');

        if (this.tenderZonesLayer.getLayers().length > 0) {
            this.map.fitBounds(this.tenderZonesLayer.getBounds().pad(0.1));
        }

        LOG.geospatial('Tender zones layer initialized', {
            zones: this.tenderZonesLayer.getLayers().length,
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // COMPOSER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initComposer() {
        const prompt = this.elements.prompt;
        if (!prompt) return;

        prompt.addEventListener('input', () => {
            const len = prompt.value.length;
            this.composerState.hasContent = len > 0;
            this._resizeComposerPrompt(prompt);
            if (this.elements.composerBox) this.elements.composerBox.classList.toggle('has-content', len > 0);
            this._scheduleComposerAutoCollapse();
        });
        const resizeComposerPrompt = () => this._resizeComposerPrompt(prompt);
        window.addEventListener('resize', resizeComposerPrompt, { passive: true });
        window.visualViewport?.addEventListener('resize', resizeComposerPrompt, { passive: true });

        this.elements.composerCollapseBtn?.addEventListener('click', () => {
            this._setComposerCollapsed(true);
        });

        this.elements.composerBox?.addEventListener('pointerdown', () => this._scheduleComposerAutoCollapse());
        this.elements.composerBox?.addEventListener('keydown', () => this._scheduleComposerAutoCollapse());
        this.elements.composerBox?.addEventListener('change', () => this._scheduleComposerAutoCollapse());
        this.elements.composerBox?.addEventListener('focusin', () => this._scheduleComposerAutoCollapse());
        this.elements.composerBox?.addEventListener('focusout', () => this._scheduleComposerAutoCollapse());
        this._scheduleComposerAutoCollapse();

        if (this.elements.sendBtn) {
            this.elements.sendBtn.addEventListener('click', (e) => {
                if (this.elements.composerBox?.classList.contains('is-collapsed')) {
                    this._setComposerCollapsed(false);
                    prompt.focus();
                    return;
                }
                try {
                    console.log('[FSQ] Send button clicked', {
                        promptLength: this.elements.prompt?.value?.length || 0,
                    });
                } catch (err) {
                    console.warn('Send button log failed', err);
                }
                this._handleSend();
            });
        }

        prompt.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this._handleSend(); }
            if (e.key === 'Escape' && this.composerState.sending) { this._stopGeneration(); }
        });

        if (this.elements.attachBtn && this.elements.fileInput) {
            this.elements.attachBtn.addEventListener('click', () => this.elements.fileInput.click());
            this.elements.fileInput.addEventListener('change', (e) => this._handleFileSelect(e));
        }

        for (const preview of [
            this.elements.filePreview,
            this.elements.cameraAttachmentPreview,
            this.elements.audioAttachmentPreview,
        ]) {
            preview?.addEventListener('click', (event) => {
                const removeButton = event.target instanceof Element
                    ? event.target.closest('[data-attachment-index]')
                    : null;
                if (!removeButton) return;
                this._handleFileRemove(Number(removeButton.dataset.attachmentIndex));
            });
        }

        if (this.elements.cameraBtn) {
            let cameraPressTimer = null;
            let cameraPressPointerId = null;
            let longPressTriggered = false;
            let suppressCameraClick = false;
            let clickSuppressionTimer = null;
            const clearCameraPress = () => {
                if (cameraPressTimer) {
                    window.clearTimeout(cameraPressTimer);
                    cameraPressTimer = null;
                }
            };

            this.elements.cameraBtn.addEventListener('pointerdown', (event) => {
                if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
                clearCameraPress();
                longPressTriggered = false;
                cameraPressPointerId = event.pointerId;
                cameraPressTimer = window.setTimeout(() => {
                    cameraPressTimer = null;
                    longPressTriggered = true;
                    suppressCameraClick = true;
                    void this._startLiveCamera({ recordVideo: true });
                }, 550);
            });

            const finishCameraPress = (event) => {
                if (event.pointerId !== cameraPressPointerId) return;
                cameraPressPointerId = null;
                clearCameraPress();
                if (longPressTriggered) {
                    suppressCameraClick = true;
                    window.clearTimeout(clickSuppressionTimer);
                    clickSuppressionTimer = window.setTimeout(() => {
                        suppressCameraClick = false;
                    }, 1500);
                    longPressTriggered = false;
                }
            };
            window.addEventListener('pointerup', finishCameraPress);
            window.addEventListener('pointercancel', finishCameraPress);
            this.elements.cameraBtn.addEventListener('click', (event) => {
                if (suppressCameraClick) {
                    suppressCameraClick = false;
                    window.clearTimeout(clickSuppressionTimer);
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                void this._startLiveCamera();
            });
        }

        if (this.elements.micBtn) {
            let pressTimer = null;
            let longPressStarted = false;
            let suppressMicClick = false;

            this.elements.micBtn.addEventListener('pointerdown', (event) => {
                longPressStarted = false;
                pressTimer = window.setTimeout(() => {
                    longPressStarted = true;
                    this._startVoiceRecording();
                }, 500);
                if (event.pointerId !== undefined) {
                    this.elements.micBtn.setPointerCapture?.(event.pointerId);
                }
            });

            const finishMicPress = () => {
                if (pressTimer) {
                    window.clearTimeout(pressTimer);
                    pressTimer = null;
                }
                if (longPressStarted) {
                    suppressMicClick = true;
                    longPressStarted = false;
                    this._stopVoiceRecording();
                }
            };

            this.elements.micBtn.addEventListener('pointerup', finishMicPress);
            this.elements.micBtn.addEventListener('pointercancel', finishMicPress);
            this.elements.micBtn.addEventListener('click', (event) => {
                if (suppressMicClick) {
                    suppressMicClick = false;
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                if (!this.voiceMediaRecorder) {
                    this._toggleVoiceInput();
                }
            });
        }

        if (this.elements.newWorkstreamBtn) {
            this.elements.newWorkstreamBtn.addEventListener('click', () => this._newMission());
        }

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                this._newMission();
            }
        });

        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) themeToggle.addEventListener('click', () => this._toggleTheme());

        LOG.ui('Composer initialized');
    }

    _resizeComposerPrompt(prompt = this.elements.prompt) {
        const composerBox = this.elements.composerBox;
        const composerDock = this.elements.composerDock;
        if (!prompt || !composerBox || !composerDock) return;

        const visibleHeight = window.visualViewport?.height || window.innerHeight;
        const viewportHeight = Math.min(
            visibleHeight,
            composerDock.offsetParent?.clientHeight || window.innerHeight
        );
        const composerChromeHeight = Math.max(
            0,
            composerBox.getBoundingClientRect().height - prompt.getBoundingClientRect().height
        );
        const statusHeight = this.elements.statusBar?.getBoundingClientRect().height || 0;
        const bottomGap = Number.parseFloat(window.getComputedStyle(composerDock).bottom) || 0;
        const maxHeight = Math.max(
            24,
            Math.floor(viewportHeight - composerChromeHeight - statusHeight - bottomGap - 16)
        );

        prompt.style.maxHeight = `${maxHeight}px`;
        prompt.style.height = 'auto';
        const contentHeight = prompt.scrollHeight;
        prompt.style.height = `${Math.min(contentHeight, maxHeight)}px`;
        prompt.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
    }

    _setComposerCollapsed(collapsed) {
        const composer = this.elements.composerBox;
        if (!composer) return;
        composer.classList.toggle('is-collapsed', collapsed);
        const collapseButton = this.elements.composerCollapseBtn;
        const sendButton = this.elements.sendBtn;
        const sendHelp = document.getElementById('sendButtonHelp');
        if (collapsed) {
            collapseButton?.setAttribute('aria-label', 'Composer is collapsed');
            sendButton?.setAttribute('aria-label', 'Open message composer');
            if (sendHelp) sendHelp.textContent = 'Open the composer. Your current message will be kept.';
            sendButton?.focus({ preventScroll: true });
        } else {
            collapseButton?.setAttribute('aria-label', 'Collapse composer to send button');
            sendButton?.setAttribute('aria-label', 'Send message');
            if (sendHelp) sendHelp.textContent = 'Send your message to the GeoAlterSense investigation assistant.';
            this._resizeComposerPrompt();
        }
    }

    _scheduleComposerAutoCollapse() {
        window.clearTimeout(this.composerState.idleTimer);
        this.composerState.idleTimer = window.setTimeout(() => {
            const composer = this.elements.composerBox;
            if (!composer || composer.classList.contains('is-collapsed')) return;
            const prompt = this.elements.prompt;
            const hasDraft = Boolean(prompt?.value.trim());
            const hasAttachments = this.composerState.selectedFiles.length > 0;
            const isRecording = this.voiceMediaRecorder?.state === 'recording'
                || this.liveCameraRecorder?.state === 'recording'
                || this.liveCameraStream?.getTracks().some((track) => track.readyState === 'live')
                || this.elements.micBtn?.getAttribute('aria-pressed') === 'true';
            const isInUse = composer.contains(document.activeElement)
                || hasDraft
                || hasAttachments
                || isRecording
                || this.composerState.sending;

            if (isInUse) {
                this._scheduleComposerAutoCollapse();
                return;
            }
            this._setComposerCollapsed(true);
        }, 30000);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SEND HANDLER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _handleSend() {
        const prompt = this.elements.prompt?.value.trim();
        if (!prompt) { 
            ControlHelpNotice.show('sendButtonHelp', 'Please enter a message or instruction.', 'warn');
            return; 
        }

        if (!this._requireAuth({ redirect: false, showToast: false })) {
            ControlHelpNotice.show('sendButtonHelp', 'Please sign in to send a message.', 'warn');
            return;
        }

        this.voiceRecognition?.stop();
        const assistantObjective = this.mercuryController?.consumeAssistantComposerMessage(prompt) === true;

        if (this.composerState.sending) {
            if (!assistantObjective && this.mercuryController?.hasPendingComposerWorkflow()) {
                ControlHelpNotice.show(
                    this.mercuryController.pendingComposerWorkflowHelpPanelId(),
                    'Wait for the current response to finish, then submit this Mercury workflow.',
                    'warn'
                );
                return;
            }
            this.composerState.queue.push({
                prompt,
                files: [...this.composerState.selectedFiles],
                attachmentHelpPanelId: this.composerState.attachmentHelpPanelId,
            });
            ControlHelpNotice.show('sendButtonHelp', 'Message queued.', 'info', 2000);
            LOG.stream('Message queued', { queueLen: this.composerState.queue.length });
            return;
        }

        if (!assistantObjective && this.mercuryController?.hasPendingComposerWorkflow()) {
            const helpPanelId = this.mercuryController.pendingComposerWorkflowHelpPanelId();
            if (this.composerState.selectedFiles.length > 0) {
                ControlHelpNotice.show(helpPanelId, 'Remove attachments before submitting structured Mercury workflow data.', 'warn');
                return;
            }
            this.composerState.sending = true;
            this._updateSendButton(true);
            this._setStatus('Updating Mercury workflow…', 'loading');
            try {
                await this.mercuryController.executeComposerWorkflow(prompt);
                this.elements.prompt.value = '';
                this.elements.prompt.dispatchEvent(new Event('input'));
            } catch (error) {
                ControlHelpNotice.show(helpPanelId, error.message, 'warn');
                LOG.warn('MERCURY', 'Composer workflow input was not applied', { error: error.message });
            } finally {
                this.composerState.sending = false;
                this._updateSendButton(false);
                this._setStatus('', '');
            }
            return;
        }

        const files = [...this.composerState.selectedFiles];
        const hasFiles = files.length > 0;
        LOG.stream('Sending message', {
            promptLength: prompt.length,
            attachmentCount: files.length,
            attachmentBytes: files.reduce((total, file) => total + file.size, 0),
        });

        this.composerState.sending = true;
        this._updateSendButton(true);

        const originalPrompt = prompt;

        this.elements.prompt.value = '';
        this.composerState.hasContent = false;
        this.elements.prompt.style.height = 'auto';
        this.elements.composerBox?.classList.remove('has-content');

        this._setStatus(
            hasFiles ? `Processing ${files.length} attachment${files.length === 1 ? '' : 's'}...` : 'Analyzing...',
            'loading',
        );

        try {
            let result;
            if (hasFiles) {
                result = [];
                for (const file of files) {
                    result.push(await this._processFile(file, originalPrompt));
                }
            } else {
                result = await this._sendMessage(originalPrompt);
            }

            if (result) {
                ControlHelpNotice.show('sendButtonHelp', 'Analysis complete.', 'ok');
                LOG.stream('Analysis complete');
            }
        } catch (err) {
            if (err.name === 'AbortError') {
                LOG.stream('Generation aborted by user');
            } else if (err.name === 'TimeoutError') {
                ControlHelpNotice.show('sendButtonHelp', err.message, 'warn');
            } else {
                LOG.error('STREAM', 'Send failed', { error: err.message });
                if (!err.controlHelpNoticeShown) {
                    ControlHelpNotice.show('sendButtonHelp', 'An unexpected error occurred. Please try again.', 'bad');
                }
            }
        } finally {
            this.composerState.sending = false;
            this._updateSendButton(false);
            this._setStatus('', '');
            if (this.composerState.queue.length > 0) {
                const next = this.composerState.queue.shift();
                if (this.elements.prompt) {
                    this.elements.prompt.value = next.prompt;
                    this.elements.prompt.dispatchEvent(new Event('input'));
                }
                this.composerState.selectedFiles = next.files;
                this.composerState.attachmentHelpPanelId = next.attachmentHelpPanelId;
                this._renderFilePreviews();
                setTimeout(() => this._handleSend(), 300);
            }
        }
    }

    _updateSendButton(sending) {
        if (!this.elements.sendBtn) return;
        if (sending) {
            this.elements.sendBtn.disabled = true;
            this.elements.sendBtn.innerHTML = '<i class="bi bi-hourglass-split" aria-hidden="true"></i>';
            this.elements.sendBtn.setAttribute('aria-label', 'Processing...');
        } else {
            this.elements.sendBtn.disabled = false;
            this.elements.sendBtn.innerHTML = '<i class="bi bi-send-fill" aria-hidden="true"></i>';
            this.elements.sendBtn.setAttribute('aria-label', 'Send message');
        }
    }

    _stopGeneration() {
        if (this.composerState.abortCtrl) {
            this.composerState.abortCtrl.abort();
            this.composerState.abortCtrl = null;
            ControlHelpNotice.show('sendButtonHelp', 'Generation stopped.', 'info');
            LOG.stream('Generation stopped by user');
        }
    }

    _setStatus(msg, type = '') {
        if (!this.elements.statusBar) return;
        this.elements.statusBar.className = `composer-status ${type}`;
        this.elements.statusBar.innerHTML = type === 'loading' ?
            `<span class="status-spinner" aria-hidden="true"></span> ${escHtml(msg)}` :
            escHtml(msg);
    }

    _setBrainStatus(message, state) {
        const status = this.elements.brainStatus;
        if (this.elements.brainPanel) this.elements.brainPanel.dataset.state = state;
        if (!status) return;
        status.textContent = message;
        status.dataset.state = state;
    }

    _appendBrainLog(message, state = 'ready') {
        const log = this.elements.brainLog;
        if (!log) return;

        const entry = document.createElement('li');
        entry.className = 'aarab-brain-entry';
        entry.dataset.state = state;

        const text = document.createElement('span');
        text.className = 'aarab-brain-entry-text';
        text.textContent = String(message);

        const time = document.createElement('time');
        const timestamp = new Date();
        time.className = 'aarab-brain-entry-time';
        time.dateTime = timestamp.toISOString();
        time.textContent = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        entry.append(text, time);
        log.appendChild(entry);
        while (log.children.length > 40) log.firstElementChild.remove();
        log.scrollTop = log.scrollHeight;
    }

    _startAarabCursor() {
        if (this.brainCursorHideTimer) window.clearTimeout(this.brainCursorHideTimer);
        const bounds = this.elements.brainPanel?.getBoundingClientRect();
        if (!bounds) return;

        const x = Math.max(12, Math.min(window.innerWidth - 12, bounds.right - 16));
        const y = Math.max(12, Math.min(window.innerHeight - 12, bounds.top + 16));
        cursor.setColor('rgba(34, 211, 238, 0.92)');
        cursor.setSize(10);
        if (!cursor.cursorElement) cursor.init(x, y);
        else cursor.show();

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            cursor.move(x, y);
        } else {
            cursor.moveSmooth(x, y, 220, 18);
        }
    }

    _finishAarabCursor(state = 'complete') {
        if (!cursor.cursorElement) return;
        const position = cursor.getPosition();
        cursor.triggerActivityPulse(
            position.x,
            position.y,
            'rgba(34, 211, 238, 0.92)',
            state === 'error' ? 'error' : 'success'
        );
        this.brainCursorHideTimer = window.setTimeout(() => {
            if (this.elements.brainStatus?.dataset.state !== 'processing') cursor.hide();
        }, 700);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MESSAGE SENDING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _sendMessage(message) {
        LOG.stream('Sending message to AARAB Brain', { messageLength: message.length });
        const controller = new AbortController();
        this.composerState.abortCtrl = controller;
        this._setBrainStatus('Processing', 'processing');
        this._appendBrainLog('Request submitted to AARAB Brain.', 'processing');
        this._startAarabCursor();
        let timedOut = false;
        let outcome = 'complete';
        const timeoutId = window.setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, config.API_CONFIG.aarabBrain.timeoutMs);

        try {
            let decision = null;
            try {
                decision = await brainConnector.decide({
                    prompt: message,
                    dom_snapshot: this._buildBrainSnapshot(message),
                    action_history: this.brainActionHistory.slice(-8),
                    workstream_id: this.activeMissionId || null,
                    signal: controller.signal,
                });
            } catch (error) {
                if (error.name === 'AbortError') throw error;
                LOG.warn('AARAB', 'Brain decision unavailable; using assistant fallback', { error: error.message });
                this._appendBrainLog(`AARAB unavailable; using assistant fallback (${error.message}).`, 'error');
                this._setBrainStatus('Assistant fallback', 'processing');
            }

            const instructions = Array.isArray(decision?.instructions)
                ? decision.instructions
                : Array.isArray(decision?.actions) ? decision.actions : [];
            const summarizedInstructions = instructions.slice(0, 8).map((instruction) => ({
                action: String(instruction?.action || '').slice(0, 40),
                description: String(instruction?.description || instruction?.target || '').slice(0, 240),
            }));
            if (decision) {
                const provider = decision.provider_used || decision.metadata?.provider;
                this._appendBrainLog(
                    `Decision received: ${instructions.length} instruction(s)${provider ? ` via ${String(provider).slice(0, 40)}` : ''}.`,
                    'complete'
                );
                summarizedInstructions.slice(0, 3).forEach((instruction) => {
                    if (instruction.description) this._appendBrainLog(instruction.description, 'ready');
                });
                this._setBrainStatus('Decision received', 'complete');
            }
            this.brainActionHistory.push({
                instructions: summarizedInstructions,
                timestamp: new Date().toISOString(),
            });
            if (this.brainActionHistory.length > 20) this.brainActionHistory.shift();

            const workflowResult = decision ? await this._runExplicitPortalAction(message) : null;
            if (workflowResult) {
                this._appendBrainLog(`Portal workflow completed: ${workflowResult}`, 'complete');
                this._setBrainStatus('Complete', 'complete');
                const plan = summarizedInstructions
                    .slice(0, 5)
                    .map((instruction) => instruction.description || instruction.action)
                    .filter(Boolean);
                const responseText = [workflowResult, plan.length ? `AARAB plan: ${plan.join('; ')}` : 'AARAB did not return additional steps.'].join('\n\n');
                this.log(responseText, 'info');
                return { response: responseText, decision, workflow: workflowResult };
            }

            const endpoint = config.API_CONFIG.endpoints.aiChat;
            const response = await this._apiRequest(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    prompt: message,
                    context: {
                        vertical: config.API_CONFIG.aarabBrain.vertical,
                        mission_id: this.activeMissionId || null,
                        temperature: 0.7,
                        max_tokens: 4096,
                        aarab_instructions: summarizedInstructions,
                    }
                }),
                signal: controller.signal,
            });

            LOG.stream('Assistant response received', { response });

            if (response?.data?.response) {
                this.log(response.data.response, 'info');
                this._appendBrainLog(decision ? 'Assistant response received.' : 'Assistant fallback response received.', 'complete');
                this._setBrainStatus('Complete', 'complete');
                return { ...response.data, decision };
            }

            if (response?.response) {
                this.log(response.response, 'info');
                this._appendBrainLog(decision ? 'Assistant response received.' : 'Assistant fallback response received.', 'complete');
                this._setBrainStatus('Complete', 'complete');
                return { ...response, decision };
            }

            LOG.warn('STREAM', 'Unexpected AI response structure', { response });
            throw new Error('No response from AI');
        } catch (err) {
            if (err.name === 'AbortError' && timedOut) {
                const timeoutError = new Error('AARAB request timed out. Please try again.');
                timeoutError.name = 'TimeoutError';
                outcome = 'error';
                this._setBrainStatus('Timed out', 'error');
                this._appendBrainLog(timeoutError.message, 'error');
                throw timeoutError;
            }
            if (err.name === 'AbortError') {
                outcome = 'error';
                this._setBrainStatus('Stopped', 'error');
                this._appendBrainLog('Request stopped by user.', 'error');
                throw err;
            }

            outcome = 'error';
            const status = err.status || (err.response && err.response.status) || null;
            LOG.error('STREAM', 'AI request failed', { error: err.message, status });
            this._setBrainStatus('Failed', 'error');
            this._appendBrainLog(`Request failed: ${String(err.message || 'Unknown error').slice(0, 220)}`, 'error');

            if (status === 404) {
                ControlHelpNotice.show('sendButtonHelp', 'AI endpoint not found. Please check server configuration.', 'bad');
            } else if (status === 401) {
                ControlHelpNotice.show('sendButtonHelp', 'Session expired — please sign in again.', 'warn');
                this._clearAuth();
            } else if (status === 500) {
                ControlHelpNotice.show('sendButtonHelp', 'Server error. Try again later.', 'bad');
            } else if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('NetworkError'))) {
                ControlHelpNotice.show('sendButtonHelp', 'Network error. Check your connection.', 'bad');
            } else {
                ControlHelpNotice.show('sendButtonHelp', `Error: ${err.message}`, 'bad');
            }

            const failure = new Error('Failed to get AI response');
            failure.controlHelpNoticeShown = true;
            throw failure;
        } finally {
            window.clearTimeout(timeoutId);
            this.composerState.abortCtrl = null;
            this._finishAarabCursor(outcome);
        }
    }

    _buildBrainSnapshot(goal) {
        const interactiveElements = [
            ['searchBtn', 'Search gateway imagery scenes'],
            ['drawBtn', 'Draw a rectangular area of interest'],
            ['locateBtn', 'Use device location'],
            ['processBtn', 'Create a mission plan; requires explicit user confirmation'],
            ['dataSourceContainer', 'Select gateway dataset collections'],
        ].map(([id, label]) => ({
            id,
            label,
            role: document.getElementById(id)?.getAttribute('role') || 'control',
            enabled: !document.getElementById(id)?.disabled,
        }));

        return {
            url: `${window.location.origin}${window.location.pathname}`,
            title: document.title,
            application: 'GeoAlterSense environmental investigation portal',
            goal,
            map: {
                ready: Boolean(this.map),
                bounds: this.elements.bboxW?.value && this.elements.bboxS?.value
                    ? [this.elements.bboxW.value, this.elements.bboxS.value, this.elements.bboxE.value, this.elements.bboxN.value]
                    : null,
                selected_collections: Array.from(document.querySelectorAll('#dataSourceContainer input:checked')).map((input) => input.value),
                scene_count: this.scenes.length,
                mission_id: this.activeMissionId || null,
            },
            available_actions: ['refresh_gateway_datasets', 'draw_aoi', 'use_current_map_extent', 'search_scenes'],
            interactiveElements,
            execution_policy: 'Instructions are advisory. Only explicit, allowlisted portal workflows may run; mission creation and arbitrary browser actions are never automatic.',
        };
    }

    async _runExplicitPortalAction(message) {
        const request = String(message || '').toLowerCase();

        if (/\b(search|find|query|look up)\b.{0,60}\b(scene|scenes|imagery|satellite|landsat|sentinel)\b/.test(request)) {
            const scenes = await this.searchScenes();
            return scenes
                ? `Gateway scene search completed: ${scenes.length} scenes are shown in the results panel and on the map.`
                : 'Gateway scene search did not complete. Review the search status and AOI in the workspace.';
        }

        if (/\b(show|list|refresh|reload|get)\b.{0,40}\b(dataset|datasets|collection|collections|catalog)\b/.test(request)) {
            const collections = await this._loadDatasets({ announce: true });
            return this.datasetCatalogError
                ? `Gateway catalog could not be refreshed: ${this.datasetCatalogError}`
                : `Gateway catalog refreshed: ${collections.length} imagery collections are available for this account.`;
        }

        if (/\b(draw|select|start)\b.{0,30}\b(area|aoi|rectangle|bounds)\b/.test(request)) {
            this.startDraw();
            return 'AOI drawing is active. Draw a rectangle on the map to set the search area.';
        }

        if (/\b(use|set)\b.{0,30}\b(current|map)\b.{0,30}\b(extent|bounds|area|aoi)\b/.test(request)) {
            this.useCurrentMapExtentAsMercuryAoi();
            return 'The current map extent is now the selected rectangular search area.';
        }

        if (/\b(create|start|run|submit)\b.{0,30}\bmission\b/.test(request)) {
            return 'Mission submission remains a deliberate action. Review the objective, AOI, and selected data, then use Start Mission in the Mission panel.';
        }

        return null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // FILE PROCESSING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _handleFileSelect(e) {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;

        const helpPanelId = 'attachButtonHelp';
        this.composerState.attachmentHelpPanelId = helpPanelId;
        const maxSize = 10 * 1024 * 1024;
        const acceptedFiles = [];
        const oversizedFiles = [];
        for (const file of files) {
            if (file.size > maxSize) {
                oversizedFiles.push(file.name);
            } else {
                acceptedFiles.push(file);
                this._showFilePreview(file, 'file');
            }
        }

        e.target.value = '';
        if (acceptedFiles.length && oversizedFiles.length) {
            ControlHelpNotice.show(
                helpPanelId,
                `Attached ${acceptedFiles.length} file${acceptedFiles.length === 1 ? '' : 's'}; ${oversizedFiles.length} exceeded the 10 MB limit.`,
                'warn',
            );
        } else if (acceptedFiles.length) {
            ControlHelpNotice.show(
                helpPanelId,
                `Attached ${acceptedFiles.length} file${acceptedFiles.length === 1 ? '' : 's'}.`,
                'ok',
            );
        } else {
            ControlHelpNotice.show(helpPanelId, 'Each file must be 10 MB or smaller.', 'bad');
        }
        LOG.files('Files attached', { count: acceptedFiles.length, rejectedCount: oversizedFiles.length });
    }

    _handleFileRemove(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.composerState.selectedFiles.length) return;
        const [file] = this.composerState.selectedFiles.splice(index, 1);
        const source = this.composerState.attachmentSources.get(file) || 'file';
        const previewUrl = this.composerState.attachmentPreviewUrls.get(file);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        this.composerState.attachmentSources.delete(file);
        this.composerState.attachmentPreviewUrls.delete(file);
        if (this.elements.fileInput) this.elements.fileInput.value = '';
        this._renderFilePreviews();
        const helpPanelId = source === 'camera'
            ? 'cameraButtonHelp'
            : source === 'audio' ? 'micButtonHelp' : 'attachButtonHelp';
        ControlHelpNotice.show(helpPanelId, `Removed attachment: ${file.name}.`, 'info');
        LOG.files('File attachment removed', { remainingCount: this.composerState.selectedFiles.length });
    }

    async _processFile(file, prompt) {
        LOG.files('Processing file', { name: file.name, size: file.size });
        const extension = file.name.split('.').pop()?.toLowerCase();
        if (['geojson', 'kml', 'kmz', 'shp', 'tif', 'tiff'].includes(extension)) {
            return this._processGeospatialFile(file, prompt);
        } else {
            return this._processDocument(file, prompt);
        }
    }

    async _processGeospatialFile(file, prompt) {
        LOG.geospatial('Processing geospatial file', { name: file.name });
        ControlHelpNotice.show(this.composerState.attachmentHelpPanelId, `Processing geospatial file: ${file.name}`, 'info', 3000);

        try {
            const text = await file.text();
            if (file.name.endsWith('.geojson')) {
                const data = JSON.parse(text);
                this._displayGeoJSON(data);
                ControlHelpNotice.show(this.composerState.attachmentHelpPanelId, 'GeoJSON loaded on map.', 'ok');
                return { type: 'geojson', data };
            } else {
                ControlHelpNotice.show(this.composerState.attachmentHelpPanelId, `File type ${extension} support coming soon.`, 'info');
                return { type: 'unsupported', name: file.name };
            }
        } catch (err) {
            LOG.error('GEOSPATIAL', 'File processing failed', { error: err.message });
            throw new Error(`Failed to process file: ${err.message}`);
        }
    }

    async _processDocument(file, prompt) {
        LOG.files('Processing document', { name: file.name });
        ControlHelpNotice.show(this.composerState.attachmentHelpPanelId, `Processing document: ${file.name}`, 'info', 3000);
        return { type: 'document', name: file.name, size: file.size, prompt: prompt };
    }

    _displayGeoJSON(data) {
        if (!this.map || !data) return;
        if (this.geojsonLayer) this.map.removeLayer(this.geojsonLayer);

        try {
            this.geojsonLayer = L.geoJSON(data, {
                style: { color: '#22d3ee', weight: 2, fillColor: '#22d3ee', fillOpacity: 0.1 },
                onEachFeature: (feature, layer) => {
                    const name = feature.properties?.name;
                    const description = feature.properties?.description;
                    if (typeof name !== 'string' && typeof description !== 'string') return;
                    const popup = document.createElement('div');
                    if (typeof name === 'string') {
                        const heading = document.createElement('strong');
                        heading.textContent = name;
                        popup.appendChild(heading);
                    }
                    if (typeof description === 'string') {
                        if (popup.childNodes.length) popup.appendChild(document.createElement('br'));
                        popup.appendChild(document.createTextNode(description));
                    }
                    layer.bindPopup(popup);
                }
            }).addTo(this.map);
            const bounds = this.geojsonLayer.getBounds();
            if (bounds.isValid()) this.map.fitBounds(bounds);
            LOG.geospatial('GeoJSON displayed on map');
        } catch (err) {
            LOG.error('GEOSPATIAL', 'GeoJSON display failed', { error: err.message });
            ControlHelpNotice.show(this.composerState.attachmentHelpPanelId, 'Failed to display GeoJSON.', 'bad');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MEDIA CAPTURE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _startLiveCamera({ recordVideo = false } = {}) {
        if (this.liveCameraStream) return;

        if (!navigator.mediaDevices?.getUserMedia) {
            ControlHelpNotice.show('cameraButtonHelp', 'Live camera preview is not supported by this browser.', 'warn');
            return;
        }

        if (recordVideo && typeof MediaRecorder === 'undefined') {
            ControlHelpNotice.show('cameraButtonHelp', 'Video recording is not supported by this browser.', 'warn');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false,
            });
            this.liveCameraStream = stream;

            const supportedVideoType = recordVideo
                ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
                    .find((type) => MediaRecorder.isTypeSupported?.(type))
                : null;
            const recorder = recordVideo
                ? new MediaRecorder(stream, supportedVideoType ? { mimeType: supportedVideoType } : undefined)
                : null;
            const previewPanel = document.createElement('section');
            previewPanel.className = 'camera-preview-card';
            if (recordVideo) previewPanel.classList.add('is-recording');
            previewPanel.setAttribute('role', 'group');
            previewPanel.setAttribute('aria-label', recordVideo ? 'Live camera video recording' : 'Live camera photo capture');

            const video = document.createElement('video');
            video.autoplay = true;
            video.muted = true;
            video.playsInline = true;
            video.setAttribute('aria-label', 'Live camera preview');
            video.srcObject = stream;

            const controls = document.createElement('div');
            controls.className = 'camera-preview-controls';
            const addPreviewAction = (buttonClass, iconClass, label) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `camera-preview-action ${buttonClass}`;
                button.setAttribute('aria-label', label);
                const icon = document.createElement('i');
                icon.className = `bi ${iconClass}`;
                icon.setAttribute('aria-hidden', 'true');
                button.appendChild(icon);
                controls.appendChild(button);
                return button;
            };
            const actionButton = addPreviewAction(
                'camera-preview-capture',
                recordVideo ? 'bi-stop-circle' : 'bi-camera',
                recordVideo ? 'Stop recording and attach video' : 'Capture photo'
            );
            if (recordVideo) {
                actionButton.classList.add('camera-preview-stop');
            }
            const closeButton = addPreviewAction(
                'camera-preview-close',
                'bi-x-lg',
                recordVideo ? 'Discard video and close camera' : 'Close camera'
            );

            const notices = document.createElement('div');
            notices.className = 'camera-preview-notices';
            notices.setAttribute('role', 'status');
            notices.setAttribute('aria-live', 'polite');
            if (recordVideo) notices.textContent = 'Recording video without audio.';
            previewPanel.append(video, controls, notices);
            this.elements.cameraLivePreviewSlot?.replaceChildren(previewPanel);
            this.liveCameraPanel = previewPanel;
            this.liveCameraRecorder = recorder;
            this.liveCameraDiscardRecording = false;
            document.getElementById('cameraButtonHelp')
                ?.closest('.control-help-anchor')
                ?.classList.add('is-active');

            try {
                await video.play();
            } catch (error) {
                this._closeLiveCamera();
                throw error;
            }

            const close = () => this._closeLiveCamera();
            closeButton.addEventListener('click', close);
            previewPanel.addEventListener('keydown', (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    close();
                }
            });

            if (recorder) {
                const chunks = [];
                recorder.addEventListener('dataavailable', (event) => {
                    if (event.data.size > 0) chunks.push(event.data);
                });
                recorder.addEventListener('stop', () => {
                    this.liveCameraRecorder = null;
                    const discardRecording = this.liveCameraDiscardRecording;
                    this.liveCameraDiscardRecording = false;
                    if (discardRecording) return;

                    const mimeType = recorder.mimeType || supportedVideoType || 'video/webm';
                    const blob = new Blob(chunks, { type: mimeType });
                    if (!blob.size) {
                        this._closeLiveCamera({ restoreFocus: false });
                        ControlHelpNotice.show('cameraButtonHelp', 'No video was recorded.', 'warn');
                        return;
                    }

                    const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
                    const file = new File([blob], `camera-recording-${Date.now()}.${extension}`, { type: mimeType });
                    this.composerState.attachmentHelpPanelId = 'cameraButtonHelp';
                    this._showFilePreview(file, 'camera');
                    this._closeLiveCamera({ restoreFocus: false });
                    ControlHelpNotice.show('cameraButtonHelp', 'Video recording attached.', 'ok');
                });
                actionButton.addEventListener('click', () => {
                    if (recorder.state === 'recording') recorder.stop();
                });
                recorder.start();
                actionButton.focus({ preventScroll: true });
                LOG.media('Video recording started', { audio: false });
            } else {
                const recordActionButton = addPreviewAction(
                    'camera-preview-record',
                    'bi-record-circle',
                    'Record video'
                );
                controls.insertBefore(recordActionButton, closeButton);
                recordActionButton.addEventListener('click', () => {
                    this._closeLiveCamera({ restoreFocus: false });
                    void this._startLiveCamera({ recordVideo: true });
                });

                actionButton.addEventListener('click', () => {
                    if (!video.videoWidth || !video.videoHeight) {
                        ControlHelpNotice.show('cameraButtonHelp', 'Camera preview is not ready yet.', 'warn');
                        return;
                    }

                    const canvas = document.createElement('canvas');
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                    const context = canvas.getContext('2d');
                    if (!context) {
                        ControlHelpNotice.show('cameraButtonHelp', 'Could not prepare the photo for capture.', 'bad');
                        return;
                    }
                    context.drawImage(video, 0, 0, canvas.width, canvas.height);
                    canvas.toBlob((blob) => {
                        if (!blob) {
                            ControlHelpNotice.show('cameraButtonHelp', 'Could not capture photo.', 'bad');
                            return;
                        }
                        const file = new File([blob], `camera-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
                        this.composerState.attachmentHelpPanelId = 'cameraButtonHelp';
                        this._showFilePreview(file, 'camera');
                        this._closeLiveCamera();
                        ControlHelpNotice.show('cameraButtonHelp', 'Camera photo attached.', 'ok');
                    }, 'image/jpeg', 0.92);
                });
                closeButton.focus({ preventScroll: true });
            }

            this.elements.cameraBtn?.classList.add('is-live');
            ControlHelpNotice.show(
                'cameraButtonHelp',
                recordVideo ? 'Video recording started. Stop and attach it when finished.' : 'Live camera preview started.',
                'ok',
            );
        } catch (error) {
            this._closeLiveCamera({ restoreFocus: false });
            LOG.error('CAMERA', 'Could not start live camera', { error: error.message });
            ControlHelpNotice.show('cameraButtonHelp', `Camera could not start: ${error.message}`, 'bad');
        }
    }

    _closeLiveCamera({ restoreFocus = true } = {}) {
        if (this.liveCameraRecorder?.state === 'recording') {
            this.liveCameraDiscardRecording = true;
            this.liveCameraRecorder.stop();
        }
        this.liveCameraRecorder = null;
        this.liveCameraStream?.getTracks().forEach((track) => track.stop());
        this.liveCameraStream = null;
        this.liveCameraPanel?.remove();
        this.liveCameraPanel = null;
        this.elements.cameraLivePreviewSlot?.replaceChildren();
        document.getElementById('cameraButtonHelp')
            ?.closest('.control-help-anchor')
            ?.classList.remove('is-active');
        this.elements.cameraBtn?.classList.remove('is-live');
        if (restoreFocus) this.elements.cameraBtn?.focus({ preventScroll: true });
    }

    async _startVoiceRecording() {
        if (!navigator.mediaDevices?.getUserMedia) {
            ControlHelpNotice.show('micButtonHelp', 'Audio recording is not supported by this browser.', 'warn');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
                .find((type) => MediaRecorder.isTypeSupported?.(type));
            const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            const chunks = [];

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data);
            };
            recorder.onstop = () => {
                stream.getTracks().forEach((track) => track.stop());
                const recordingMime = recorder.mimeType || mimeType || 'audio/webm';
                const blob = new Blob(chunks, { type: recordingMime });
                if (!blob.size) return;

                const extension = recordingMime.includes('mp4') ? 'mp4' : 'webm';
                const file = new File([blob], `voice-recording-${Date.now()}.${extension}`, { type: recordingMime });
                this.composerState.attachmentHelpPanelId = 'micButtonHelp';
                this._showFilePreview(file, 'audio');
                if (this.elements.audioRecordingStatus) this.elements.audioRecordingStatus.hidden = true;
                document.getElementById('micButtonHelp')
                    ?.closest('.control-help-anchor')
                    ?.classList.remove('is-active');
                ControlHelpNotice.show('micButtonHelp', 'Voice recording attached.', 'ok');
            };

            this.voiceMediaRecorder = recorder;
            recorder.start();
            this.elements.micBtn?.classList.add('is-recording');
            if (this.elements.audioRecordingStatus) this.elements.audioRecordingStatus.hidden = false;
            document.getElementById('micButtonHelp')
                ?.closest('.control-help-anchor')
                ?.classList.add('is-active');
            this.elements.micBtn?.setAttribute('aria-label', 'Stop and attach recording');
            ControlHelpNotice.show('micButtonHelp', 'Recording started.', 'ok');
        } catch (error) {
            if (this.elements.audioRecordingStatus) this.elements.audioRecordingStatus.hidden = true;
            document.getElementById('micButtonHelp')
                ?.closest('.control-help-anchor')
                ?.classList.remove('is-active');
            LOG.error('VOICE', 'Could not start audio recording', { error: error.message });
            ControlHelpNotice.show('micButtonHelp', 'Microphone permission was denied or unavailable.', 'bad');
        }
    }

    _showFilePreview(file, source = 'file') {
        this.composerState.selectedFiles.push(file);
        this.composerState.attachmentSources.set(file, source);
        this._renderFilePreviews();
    }

    _renderFilePreviews() {
        const groups = [
            {
                source: 'file',
                panelId: 'attachButtonHelp',
                preview: this.elements.filePreview,
                list: this.elements.fileAttachmentList,
                label: 'Attached documents',
            },
            {
                source: 'camera',
                panelId: 'cameraButtonHelp',
                preview: this.elements.cameraAttachmentPreview,
                list: this.elements.cameraAttachmentList,
                label: 'Camera captures',
            },
            {
                source: 'audio',
                panelId: 'micButtonHelp',
                preview: this.elements.audioAttachmentPreview,
                list: this.elements.audioAttachmentList,
                label: 'Audio recordings',
            },
        ];

        for (const group of groups) {
            if (!group.list || !group.preview) continue;
            group.list.replaceChildren();
            const files = this.composerState.selectedFiles
                .map((file, index) => ({ file, index }))
                .filter(({ file }) => (this.composerState.attachmentSources.get(file) || 'file') === group.source);

            for (const { file, index } of files) {
                const item = document.createElement('div');
                item.className = 'attachment-chip';
                item.setAttribute('role', 'listitem');

                const icon = document.createElement('i');
                const mediaClass = file.type.startsWith('image/')
                    ? 'bi-file-image'
                    : file.type.startsWith('video/')
                        ? 'bi-file-play'
                        : file.type.startsWith('audio/')
                            ? 'bi-file-music'
                            : 'bi-file-earmark-text';
                icon.className = `bi ${mediaClass}`;
                icon.setAttribute('aria-hidden', 'true');

                const name = document.createElement('span');
                name.className = 'attachment-name';
                name.textContent = file.name;
                name.title = file.name;

                const size = document.createElement('span');
                size.className = 'attachment-size';
                size.textContent = file.size >= 1024 * 1024
                    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                    : `${(file.size / 1024).toFixed(1)} KB`;

                const removeButton = document.createElement('button');
                removeButton.type = 'button';
                removeButton.className = 'attachment-remove';
                removeButton.dataset.attachmentIndex = String(index);
                removeButton.setAttribute('aria-label', `Remove ${file.name}`);
                const removeHelpId = `attachmentRemoveHelp-${index}`;
                removeButton.setAttribute('aria-describedby', removeHelpId);
                removeButton.innerHTML = '<i class="bi bi-x" aria-hidden="true"></i>';
                const removeAnchor = document.createElement('span');
                removeAnchor.className = 'control-help-anchor control-help-anchor--left attachment-remove-anchor';
                const removeHelp = document.createElement('section');
                removeHelp.className = 'leaflet-control-layers-list control-help-popup';
                removeHelp.id = removeHelpId;
                removeHelp.textContent = `Remove ${file.name} from the composer.`;
                removeAnchor.append(removeButton, removeHelp);
                item.append(icon, name, size, removeAnchor);

                if (file.type.startsWith('audio/') || file.type.startsWith('video/') || file.type.startsWith('image/')) {
                    let previewUrl = this.composerState.attachmentPreviewUrls.get(file);
                    if (!previewUrl) {
                        previewUrl = URL.createObjectURL(file);
                        this.composerState.attachmentPreviewUrls.set(file, previewUrl);
                    }
                    const mediaTag = file.type.startsWith('audio/')
                        ? 'audio'
                        : file.type.startsWith('video/') ? 'video' : 'img';
                    const media = document.createElement(mediaTag);
                    if (mediaTag === 'img') media.alt = `Preview ${file.name}`;
                    else {
                        media.controls = true;
                        media.preload = 'metadata';
                        media.setAttribute('aria-label', `Preview ${file.name}`);
                    }
                    media.src = previewUrl;
                    item.classList.add('attachment-chip--media');
                    item.append(media);
                }

                group.list.appendChild(item);
            }

            group.preview.classList.toggle('is-hidden', files.length === 0);
            group.preview.setAttribute('aria-label', `${group.label} (${files.length})`);
            const anchor = document.getElementById(group.panelId)?.closest('.control-help-anchor');
            anchor?.classList.toggle('has-content', files.length > 0);
        }
    }

    _stopVoiceRecording() {
        if (this.voiceMediaRecorder?.state === 'recording') {
            this.voiceMediaRecorder.stop();
        }
        this.voiceMediaRecorder = null;
        this.elements.micBtn?.classList.remove('is-recording');
        this.elements.micBtn?.setAttribute('aria-label', 'Start voice input');
        if (this.elements.audioRecordingStatus) this.elements.audioRecordingStatus.hidden = true;
        document.getElementById('micButtonHelp')
            ?.closest('.control-help-anchor')
            ?.classList.remove('is-active');
    }

    _toggleVoiceInput() {
        const button = this.elements.micBtn;
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            ControlHelpNotice.show('micButtonHelp', 'Voice input is not supported by this browser. You can type instead.', 'warn');
            return;
        }

        if (this.voiceRecognition) {
            this.voiceRecognition.stop();
            return;
        }

        const recognition = new SpeechRecognition();
        this.voiceRecognition = recognition;
        this.voiceInputBase = this.elements.prompt?.value.trimEnd() || '';
        recognition.lang = navigator.language || 'en-US';
        recognition.continuous = false;
        recognition.interimResults = true;

        if (button) {
            button.classList.add('is-listening');
            button.setAttribute('aria-pressed', 'true');
            button.setAttribute('aria-label', 'Stop voice input');
            button.querySelector('i')?.classList.replace('bi-mic', 'bi-stop-fill');
        }

        recognition.onresult = (event) => {
            const spokenText = Array.from(event.results, (result) => result[0].transcript).join('').trim();
            const prompt = this.elements.prompt;
            if (!prompt) return;
            prompt.value = [this.voiceInputBase, spokenText].filter(Boolean).join(' ');
            prompt.dispatchEvent(new Event('input', { bubbles: true }));
        };

        recognition.onerror = (event) => {
            if (event.error === 'aborted') return;
            const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
                ? 'Microphone permission was denied. Allow microphone access and try again.'
                : `Voice input failed: ${event.error}.`;
            LOG.warn('VOICE', 'Speech recognition failed', { error: event.error });
            ControlHelpNotice.show('micButtonHelp', message, 'bad');
        };

        recognition.onend = () => {
            if (this.voiceRecognition !== recognition) return;
            this.voiceRecognition = null;
            if (button) {
                button.classList.remove('is-listening');
                button.setAttribute('aria-pressed', 'false');
                button.setAttribute('aria-label', 'Start voice input');
                button.querySelector('i')?.classList.replace('bi-stop-fill', 'bi-mic');
            }
        };

        try {
            recognition.start();
        } catch (err) {
            this.voiceRecognition = null;
            button?.classList.remove('is-listening');
            button?.setAttribute('aria-pressed', 'false');
            button?.setAttribute('aria-label', 'Start voice input');
            if (button) {
                button.querySelector('i')?.classList.replace('bi-stop-fill', 'bi-mic');
            }
            LOG.error('VOICE', 'Could not start speech recognition', { error: err.message });
            ControlHelpNotice.show('micButtonHelp', `Could not start voice input: ${err.message}`, 'bad');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // NEW MISSION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _newMission() {
        LOG.mission('Starting new mission');
        this.scenes = [];
        this.activeMissionId = null;
        this.activeMarkers.forEach(m => this.map.removeLayer(m));
        this.activeMarkers = [];
        if (this.bboxLayer) { this.map.removeLayer(this.bboxLayer); this.bboxLayer = null; }
        if (this.geojsonLayer) { this.map.removeLayer(this.geojsonLayer); this.geojsonLayer = null; }

        if (this.elements.resultsList) {
            this.elements.resultsList.innerHTML = `
                <div class="empty-state" role="status">
                    <div class="empty-icon">🛰️</div>
                    Define the objective and search area<br/>then query the satellite catalog. 
                </div>
            `;
        }
        if (this.elements.resultCount) this.elements.resultCount.textContent = '';
        if (this.elements.missionPrompt) this.elements.missionPrompt.value = '';
        this._loadNotes();
        this.elements.prompt?.focus();
        Toast.show('New mission initialized', 'ok');
        this.log('Starting new mission. Define your objective and search area.', 'info');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DATASETS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _loadDatasets({ announce = false } = {}) {
        const container = this.elements.dataSourceContainer;
        if (!this.apiToken && !this.currentUser) {
            this.datasetCatalogLoaded = false;
            this.datasetCatalogError = null;
            this.gatewayCollections = [];
            this._populateDataSourceSelects();
            return this.gatewayCollections;
        }

        const existingRefreshButton = container?.querySelector('#refreshGatewayDatasets');
        if (existingRefreshButton?.disabled) return this.gatewayCollections;
        container?.setAttribute('aria-busy', 'true');
        if (!this.gatewayCollections.length && container) {
            this.datasetCatalogLoaded = false;
            this.datasetCatalogError = null;
        } else {
            const status = container?.querySelector('.data-source-catalog-status');
            if (status) status.textContent = 'Refreshing imagery collections from the authenticated gateway…';
        }
        if (!this.gatewayCollections.length && container) {
            this._populateDataSourceSelects();
        }
        const refreshButton = container?.querySelector('#refreshGatewayDatasets');
        if (refreshButton) refreshButton.disabled = true;

        try {
            const response = await this._apiRequest(config.API_CONFIG.endpoints.stacCollections, { method: 'GET' });
            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway catalog request failed.');
            }
            const data = this._unwrapApiData(response);
            const records = Array.isArray(data?.collections)
                ? data.collections
                : Array.isArray(data?.items) ? data.items : [];
            const seen = new Set();
            this.gatewayCollections = records.filter((record) => {
                if (!record || typeof record.id !== 'string' || !record.id.trim() || seen.has(record.id)) return false;
                seen.add(record.id);
                return true;
            }).map((record) => ({
                ...record,
                id: record.id.trim(),
                title: typeof record.title === 'string' && record.title.trim() ? record.title.trim() : record.id.trim(),
            }));
            this.datasetCatalogError = null;
            this.datasetCatalogLoaded = true;
            this._populateDataSourceSelects();
            this.log(`Loaded ${this.gatewayCollections.length} imagery collections from the authenticated gateway.`, 'info');
            if (announce) Toast.show(`Gateway catalog refreshed: ${this.gatewayCollections.length} collections available.`, 'ok');
            return this.gatewayCollections;
        } catch (error) {
            this.gatewayCollections = [];
            this.datasetCatalogError = error.message || 'Gateway catalog is unavailable.';
            this.datasetCatalogLoaded = true;
            this._populateDataSourceSelects();
            this.log(`Gateway dataset catalog unavailable: ${this.datasetCatalogError}`, 'warn');
            if (announce) Toast.show(`Gateway catalog unavailable: ${this.datasetCatalogError}`, 'bad');
            return this.gatewayCollections;
        } finally {
            container?.removeAttribute('aria-busy');
            const currentRefreshButton = container?.querySelector('#refreshGatewayDatasets');
            if (currentRefreshButton) currentRefreshButton.disabled = false;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI POPULATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _populateDataSourceSelects() {
        const container = this.elements.dataSourceContainer;
        if (!container) return;

        const selected = new Set(Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map((input) => input.value));
        container.replaceChildren();

        const contextNotice = document.createElement('p');
        contextNotice.className = 'mercury-notice data-source-context-note';
        contextNotice.setAttribute('role', 'note');
        contextNotice.textContent = config.MERCURY_CONTEXT.explorerNotice;
        container.appendChild(contextNotice);

        const catalogStatus = document.createElement('p');
        catalogStatus.className = 'data-source-catalog-status';
        catalogStatus.setAttribute('role', 'status');
        catalogStatus.setAttribute('aria-live', 'polite');
        catalogStatus.textContent = this.datasetCatalogError
            ? `Gateway catalog unavailable: ${this.datasetCatalogError}`
            : (!this.apiToken && !this.currentUser)
                ? 'Sign in to load gateway imagery collections.'
                : this.gatewayCollections.length
                    ? `${this.gatewayCollections.length} imagery collections returned by the gateway. Search results confirm coverage only for the requested AOI and dates.`
                    : this.datasetCatalogLoaded
                        ? 'The gateway returned no imagery collections.'
                        : 'Loading imagery collections from the authenticated gateway…';
        container.appendChild(catalogStatus);

        const group = document.createElement('div');
        group.className = 'data-source-group';
        const groupTitle = document.createElement('div');
        groupTitle.className = 'data-source-group-title';
        groupTitle.textContent = 'Gateway imagery collections';
        const items = document.createElement('div');
        items.className = 'data-source-items';

        this.gatewayCollections.forEach((collection, index) => {
            const datasetId = collection.id;
            const labelText = collection.title || datasetId;
            const item = document.createElement('div');
            item.className = 'data-source-item';
            item.dataset.datasetId = datasetId;
            item.dataset.isSatellite = 'true';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `gateway-dataset-${index}`;
            checkbox.name = 'datasources';
            checkbox.value = datasetId;
            checkbox.checked = selected.has(datasetId);

            const label = document.createElement('label');
            label.htmlFor = checkbox.id;
            label.title = typeof collection.description === 'string' ? collection.description : labelText;
            label.appendChild(document.createTextNode(labelText));
            if (typeof collection.resolution === 'string' && collection.resolution) {
                const resolution = document.createElement('span');
                resolution.className = 'data-source-resolution';
                resolution.textContent = collection.resolution;
                label.appendChild(resolution);
            }

            item.append(checkbox, label);
            checkbox.addEventListener('change', () => this._updateDataSourceCounter());
            items.appendChild(item);
        });

        group.append(groupTitle, items);
        container.appendChild(group);

        const counter = document.createElement('div');
        counter.className = 'data-source-counter';
        counter.id = 'dataSourceCounter';
        counter.textContent = `${selected.size} of ${this.gatewayCollections.length} collections selected`;
        container.appendChild(counter);

        const actions = document.createElement('div');
        actions.className = 'data-source-actions';
        actions.innerHTML = `
            <button class="btn btn-secondary btn-sm" id="selectAllDataSources">Select All</button>
            <button class="btn btn-secondary btn-sm" id="clearAllDataSources">Clear All</button>
            <button class="btn btn-secondary btn-sm" id="refreshGatewayDatasets" type="button" title="Reload imagery collections from the gateway">Refresh catalog</button>
        `;
        container.appendChild(actions);

        document.getElementById('selectAllDataSources')?.addEventListener('click', () => {
            container.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => { checkbox.checked = true; });
            this._updateDataSourceCounter();
        });

        document.getElementById('clearAllDataSources')?.addEventListener('click', () => {
            container.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => { checkbox.checked = false; });
            this._updateDataSourceCounter();
        });
        document.getElementById('refreshGatewayDatasets')?.addEventListener('click', () => this._loadDatasets({ announce: true }));

        LOG.ui(`Populated ${container.querySelectorAll('input[type="checkbox"]').length} gateway collection options`);
    }

    _updateDataSourceCounter() {
        const container = this.elements.dataSourceContainer;
        if (!container) return;
        const checked = container.querySelectorAll('input[type="checkbox"]:checked').length;
        const total = container.querySelectorAll('input[type="checkbox"]').length;
        const counter = document.getElementById('dataSourceCounter');
        if (counter) counter.textContent = `${checked} of ${total} collections selected`;
    }

    _populateTenderZoneSelect() {
        const select = this.elements.zoneSelect;
        if (!select) return;
        const defaultOption = select.querySelector('option[value=""]');
        select.innerHTML = '';
        if (defaultOption) select.appendChild(defaultOption);
        for (const zoneId in config.TENDER_ZONES) {
            const zone = config.TENDER_ZONES[zoneId];
            const option = document.createElement('option');
            option.value = zoneId;
            option.textContent = `${zone.name} (${zone.commodity}) - ${zone.county}`;
            select.appendChild(option);
        }
    }

    _setDateDefaults() {
        const end = new Date();
        const start = new Date();
        start.setFullYear(end.getFullYear() - 1);
        if (this.elements.dateEnd) this.elements.dateEnd.value = end.toISOString().split('T')[0];
        if (this.elements.dateStart) this.elements.dateStart.value = start.toISOString().split('T')[0];
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _initEventListeners() {
        LOG.ui('Attaching event listeners...');

        if (this.elements.bboxHud) {
            const handler = () => {
                this.elements.bboxHud.focus({ preventScroll: true });
                document.getElementById('bboxHudHelp')?.classList.remove('is-closed');
            };
            this.elements.bboxHud.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.bboxHud, event: 'click', handler });
        }

        ['bboxW', 'bboxS', 'bboxE', 'bboxN'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                const handler = () => {
                    this.mercuryAoiExplicit = true;
                    this._updateBboxHud();
                };
                el.addEventListener('input', handler);
                this.eventListeners.push({ element: el, event: 'input', handler });
            }
        });

        const resizeHandler = () => {
            if (this.map) this.map.invalidateSize();
            this._adjustControlPosition();
        };
        window.addEventListener('resize', resizeHandler);
        this.eventListeners.push({ element: window, event: 'resize', handler: resizeHandler });

        if (this.elements.zoneSelect) {
            const handler = (e) => this._applyTenderZone(e.target.value);
            this.elements.zoneSelect.addEventListener('change', handler);
            this.eventListeners.push({ element: this.elements.zoneSelect, event: 'change', handler });
        }

        if (this.elements.cloudCover && this.elements.cloudVal) {
            const handler = () => {
                if (this.elements.cloudVal) this.elements.cloudVal.textContent = `${this.elements.cloudCover.value}%`;
            };
            this.elements.cloudCover.addEventListener('input', handler);
            this.eventListeners.push({ element: this.elements.cloudCover, event: 'input', handler });
        }

        if (this.elements.searchBtn) {
            const handler = () => this.searchScenes();
            this.elements.searchBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.searchBtn, event: 'click', handler });
        }

        if (this.elements.headerNav) {
            const handler = (e) => {
                const link = e.target.closest('a');
                if (link && link.href) {
                    const url = new URL(link.href, window.location.origin);
                    if (url.pathname.endsWith('.html')) {
                        e.preventDefault();
                        this.loadReport(link.href);
                    }
                }
            };
            this.elements.headerNav.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.headerNav, event: 'click', handler });
        }

        if (this.elements.processBtn) {
            const handler = () => this.createMission();
            this.elements.processBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.processBtn, event: 'click', handler });
        }

        if (this.elements.locateBtn) {
            const handler = () => this.useDeviceLocation();
            this.elements.locateBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.locateBtn, event: 'click', handler });
        }

        if (this.elements.liveLocationBtn) {
            const handler = () => {
                if (this._suppressLiveLocationClick) {
                    this._suppressLiveLocationClick = false;
                    window.clearTimeout(this._liveLocationClickSuppressionTimer);
                    this._liveLocationClickSuppressionTimer = null;
                    return;
                }
                this._setBaseLayer(this.baseLayers.Satellite);
                this.useDeviceLocation({
                    updateArea: !this._readMercurySearchArea(),
                    flyTo: true,
                });
            };
            const startLongPress = (event) => {
                if (event.button !== 0 || !event.isPrimary) return;
                window.clearTimeout(this._liveLocationPressTimer);
                this._liveLocationPressTimer = window.setTimeout(() => {
                    this._liveLocationPressTimer = null;
                    this._suppressLiveLocationClick = true;
                    this._toggleDeviceLocationWatch();
                }, 650);
            };
            const endLongPress = () => {
                window.clearTimeout(this._liveLocationPressTimer);
                this._liveLocationPressTimer = null;
                if (this._suppressLiveLocationClick) {
                    window.clearTimeout(this._liveLocationClickSuppressionTimer);
                    this._liveLocationClickSuppressionTimer = window.setTimeout(() => {
                        this._suppressLiveLocationClick = false;
                        this._liveLocationClickSuppressionTimer = null;
                    }, 1000);
                }
            };
            this.elements.liveLocationBtn.addEventListener('pointerdown', startLongPress);
            this.elements.liveLocationBtn.addEventListener('pointerup', endLongPress);
            this.elements.liveLocationBtn.addEventListener('pointercancel', endLongPress);
            this.elements.liveLocationBtn.addEventListener('pointerleave', endLongPress);
            this.elements.liveLocationBtn.addEventListener('click', handler);
            this.eventListeners.push(
                { element: this.elements.liveLocationBtn, event: 'pointerdown', handler: startLongPress },
                { element: this.elements.liveLocationBtn, event: 'pointerup', handler: endLongPress },
                { element: this.elements.liveLocationBtn, event: 'pointercancel', handler: endLongPress },
                { element: this.elements.liveLocationBtn, event: 'pointerleave', handler: endLongPress },
                { element: this.elements.liveLocationBtn, event: 'click', handler }
            );
        }

        if (this.elements.brainPanel) {
            const toggle = this.elements.brainPanel.querySelector('#aarabBrainToggle');
            const assistantToggle = this.elements.brainPanel.querySelector('#aarabBrainAssistantToggle');
            const providerToggle = this.elements.brainPanel.querySelector('#aarabBrainProviderToggle');
            const toggles = [toggle, assistantToggle, providerToggle].filter(Boolean);
            const close = this.elements.brainPanel.querySelector('#aarabBrainClose');
            const assistantClose = this.elements.brainPanel.querySelector('#aarabBrainAssistantClose');
            const providerClose = this.elements.brainPanel.querySelector('#aarabBrainProviderClose');
            const isPinned = () => this.elements.brainPanel.dataset.pinned === 'true';
            const setExpanded = (expanded, pinned = isPinned()) => {
                this.elements.brainPanel.dataset.collapsed = String(!expanded);
                this.elements.brainPanel.dataset.pinned = String(pinned);
                for (const control of toggles) {
                    control.setAttribute('aria-expanded', String(expanded));
                    control.setAttribute('aria-label', expanded
                        ? 'AARAB Brain panel is open'
                        : 'Open AARAB Brain panel');
                }
            };
            const hideWorkspace = () => {
                this.elements.brainPanel.dataset.workspaceOpen = 'false';
                this.elements.brainPanel.dataset.workspaceView = 'brain';
                document.getElementById('mercuryAssistantSubmit')?.setAttribute('aria-label', 'Compose an AI investigation objective');
                const workspace = this.elements.brainPanel.querySelector('#mercuryWorkspace');
                if (workspace) {
                    workspace.hidden = true;
                    workspace.dataset.view = 'full';
                    workspace.setAttribute('aria-labelledby', 'mercuryWorkspaceTitle');
                }
                const assistantHeading = this.elements.brainPanel.querySelector('#aarabBrainAssistantHeading');
                if (assistantHeading) assistantHeading.hidden = true;
                const providerHeading = this.elements.brainPanel.querySelector('#aarabBrainProviderHeading');
                if (providerHeading) providerHeading.hidden = true;
            };
            const workspaceTriggerId = (view) => ({
                assistant: 'openMercuryAssistant',
                'assistant-objective': 'mercuryAssistantSubmit',
                mission: 'openMercuryWorkspace',
                provider: 'openProviderCredentials',
                catalog: 'openMercuryCatalog',
                priority: 'openMercuryPriority',
                measurement: 'openMercuryMeasurement'
            })[view];
            const onEnter = () => {
                if (!isPinned()) setExpanded(true, false);
            };
            const onLeave = () => {
                if (!isPinned()) setExpanded(false, false);
            };
            const onFocusIn = (event) => {
                if (event.target !== toggle && !isPinned()) setExpanded(true, false);
            };
            const onFocusOut = (event) => {
                if (!this.elements.brainPanel.contains(event.relatedTarget) && !isPinned()) {
                    setExpanded(false, false);
                }
            };
            const onToggle = () => {
                if (this.elements.brainPanel.dataset.collapsed !== 'true') {
                    const workspaceView = this.elements.brainPanel.dataset.workspaceView;
                    const returnFocusId = workspaceTriggerId(workspaceView);
                    hideWorkspace();
                    setExpanded(false, false);
                    if (returnFocusId) document.getElementById(returnFocusId)?.focus();
                } else {
                    setExpanded(true, true);
                }
            };
            const onClose = () => {
                hideWorkspace();
                setExpanded(false, false);
                toggle?.focus();
            };
            const onAssistantClose = () => {
                const workspaceView = this.elements.brainPanel.dataset.workspaceView;
                const returnFocusId = workspaceTriggerId(workspaceView);
                hideWorkspace();
                setExpanded(false, false);
                if (returnFocusId) document.getElementById(returnFocusId)?.focus();
            };
            const onProviderClose = () => {
                hideWorkspace();
                setExpanded(false, false);
                document.getElementById('openProviderCredentials')?.focus();
            };

            this.elements.brainPanel.addEventListener('mouseenter', onEnter);
            this.elements.brainPanel.addEventListener('mouseleave', onLeave);
            this.elements.brainPanel.addEventListener('focusin', onFocusIn);
            this.elements.brainPanel.addEventListener('focusout', onFocusOut);
            this.eventListeners.push(
                { element: this.elements.brainPanel, event: 'mouseenter', handler: onEnter },
                { element: this.elements.brainPanel, event: 'mouseleave', handler: onLeave },
                { element: this.elements.brainPanel, event: 'focusin', handler: onFocusIn },
                { element: this.elements.brainPanel, event: 'focusout', handler: onFocusOut }
            );
            if (toggle) {
                toggle.addEventListener('click', onToggle);
                this.eventListeners.push({ element: toggle, event: 'click', handler: onToggle });
            }
            if (assistantToggle) {
                assistantToggle.addEventListener('click', onToggle);
                this.eventListeners.push({ element: assistantToggle, event: 'click', handler: onToggle });
            }
            if (providerToggle) {
                providerToggle.addEventListener('click', onToggle);
                this.eventListeners.push({ element: providerToggle, event: 'click', handler: onToggle });
            }
            if (close) {
                close.addEventListener('click', onClose);
                this.eventListeners.push({ element: close, event: 'click', handler: onClose });
            }
            if (assistantClose) {
                assistantClose.addEventListener('click', onAssistantClose);
                this.eventListeners.push({ element: assistantClose, event: 'click', handler: onAssistantClose });
            }
            if (providerClose) {
                providerClose.addEventListener('click', onProviderClose);
                this.eventListeners.push({ element: providerClose, event: 'click', handler: onProviderClose });
            }
        }

        if (this.elements.drawBtn) {
            const handler = () => this.startDraw();
            this.elements.drawBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.drawBtn, event: 'click', handler });
        }

        if (this.elements.exportBtn) {
            const handler = () => this.exportCurrentScene();
            this.elements.exportBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.exportBtn, event: 'click', handler });
        }

        if (this.elements.closeBtn) {
            const handler = () => this.closeImg();
            this.elements.closeBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.closeBtn, event: 'click', handler });
        }

        if (this.elements.menuBtn) {
            const handler = () => this._toggleSidebar();
            this.elements.menuBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.menuBtn, event: 'click', handler });
        }

        if (this.elements.backdrop) {
            const handler = () => this._closeSidebar();
            this.elements.backdrop.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.backdrop, event: 'click', handler });
        }

        if (this.elements.loginBtn) {
            const handler = (e) => {
                e.preventDefault();
                this.login();
            };
            this.elements.loginBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.loginBtn, event: 'click', handler });
        }

        if (this.elements.signupBtn) {
            const handler = (e) => {
                e.preventDefault();
                const returnUrl = window.location.href;
                redirectToAuth({ path: 'auth/signup/index.html', returnUrl });
            };
            this.elements.signupBtn.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.signupBtn, event: 'click', handler });
        }

        if (this.elements.avatarImage) {
            const handler = () => {
                const fallbackSrc = this.elements.avatarImage.dataset.fallbackSrc || 'img/arybit-geoaltersense-icon.svg';
                const fallbackUrl = new URL(fallbackSrc, document.baseURI).href;
                if (this.elements.avatarImage.src !== fallbackUrl) {
                    this.elements.avatarImage.src = fallbackUrl;
                }
            };
            this.elements.avatarImage.addEventListener('error', handler);
            this.eventListeners.push({ element: this.elements.avatarImage, event: 'error', handler });
        }

        if (this.elements.userAvatar) {
            const handler = (e) => {
                e.preventDefault();
                this.logout();
            };
            this.elements.userAvatar.addEventListener('click', handler);
            this.eventListeners.push({ element: this.elements.userAvatar, event: 'click', handler });
        }

        LOG.ui('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SIDEBAR
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _toggleSidebar() { this.ui.sidebarOpen ? this._closeSidebar() : this._openSidebar(); }

    _openSidebar() {
        this.elements.sidebar?.classList.add('open');
        this.elements.backdrop?.classList.add('active');
        this.elements.menuBtn?.setAttribute('aria-expanded', 'true');
        this.ui.sidebarOpen = true;
        LOG.ui('Sidebar opened');
    }

    _closeSidebar() {
        this.elements.sidebar?.classList.remove('open');
        this.elements.backdrop?.classList.remove('active');
        this.elements.menuBtn?.setAttribute('aria-expanded', 'false');
        this.ui.sidebarOpen = false;
        LOG.ui('Sidebar closed');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // REPORT VIEW
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async loadReport(url) {
        this.log(`Loading report from: ${url}`, 'info');
        const reportsView = this.elements.reportsView;
        const mapView = this.elements.mapView;
        if (!reportsView || !mapView) return;

        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const mainContent = doc.querySelector('main');

            if (mainContent) {
                mainContent.querySelectorAll('img[src^="../"]').forEach(img => {
                    const oldSrc = img.getAttribute('src');
                    const newSrc = oldSrc.replace('../', '');
                    img.setAttribute('src', newSrc);
                });

                reportsView.innerHTML = mainContent.innerHTML;
                mapView.style.display = 'none';
                reportsView.style.display = 'block';
                if (this.elements.switchToMapBtn) this.elements.switchToMapBtn.style.display = 'inline-flex';

            } else {
                throw new Error('<main> content not found in report.');
            }
        } catch (err) {
            this.log(`Failed to load report: ${err.message}`, 'err');
            Toast.show(`Failed to load report: ${err.message}`, 'bad');
        }
    }

    switchToMapView() {
        this.elements.reportsView.style.display = 'none';
        this.elements.mapView.style.display = 'flex';
        if (this.elements.switchToMapBtn) this.elements.switchToMapBtn.style.display = 'none';
        if (this.map) setTimeout(() => this.map.invalidateSize(), 50);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // LOGGING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    log(msg, type = 'info', targetId = 'console') {
        const c = document.getElementById(targetId);
        if (!c) return;
        const empty = c.querySelector('.empty-state');
        if (empty) empty.remove();

        const now = new Date();
        const t = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

        const div = document.createElement('div');
        div.className = 'log-line';
        const typeClass = { 'ok': 'log-ok', 'err': 'log-err', 'warn': 'log-warn', 'info': 'log-info' }[type] || 'log-info';
        div.innerHTML = `<span class="log-time">[${t}]</span><span class="${typeClass}">${escHtml(msg)}</span>`;
        c.appendChild(div);
        c.scrollTop = c.scrollHeight;

        while (c.children.length > config.UI_CONFIG.maxLogEntries) {
            c.removeChild(c.firstChild);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // BOUNDING BOX
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _updateBboxHud() {
        const values = {
            west: this.elements.bboxW?.value.trim() || '',
            south: this.elements.bboxS?.value.trim() || '',
            east: this.elements.bboxE?.value.trim() || '',
            north: this.elements.bboxN?.value.trim() || '',
        };
        const hasValues = Object.values(values).some(Boolean);
        const parsed = Object.fromEntries(
            Object.entries(values).map(([key, value]) => [key, value === '' ? Number.NaN : Number(value)])
        );
        const metrics = calculateBboxMetrics(parsed.west, parsed.south, parsed.east, parsed.north);

        if (this.elements.bboxHud) {
            this.elements.bboxHud.textContent = metrics
                ? `BBOX  W${values.west} S${values.south} E${values.east} N${values.north}`
                : 'BBOX: not set';
        }

        if (this.elements.bboxHudHelp) {
            const valueLabels = {
                west: values.west,
                south: values.south,
                east: values.east,
                north: values.north,
                center: metrics
                    ? `${metrics.centerLatitude.toFixed(5)}° lat, ${metrics.centerLongitude.toFixed(5)}° lon`
                    : '—',
                width: metrics ? `${metrics.widthKm.toFixed(2)} km` : '—',
                height: metrics ? `${metrics.heightKm.toFixed(2)} km` : '—',
                area: metrics ? `${metrics.areaKm2.toFixed(2)} km²` : '—',
            };
            for (const [key, value] of Object.entries(valueLabels)) {
                const output = this.elements.bboxHudHelp.querySelector(`[data-bbox-value="${key}"]`);
                if (output) output.textContent = value || '—';
            }

            const calculation = this.elements.bboxHudHelp.querySelector('#bboxHelpCalculation');
            if (calculation) {
                calculation.textContent = metrics
                    ? 'Calculated from the current bounds using a spherical Earth (radius 6,371.0088 km). Width is measured along the center latitude; height follows the latitude span; area uses the spherical longitude/latitude band formula. Values are approximate.'
                    : hasValues
                        ? 'Enter all four bounds within longitude −180° to 180° and latitude −90° to 90°. West must be less than east, and south less than north.'
                        : 'Enter valid west, south, east, and north bounds to calculate center, dimensions, and area.';
            }
        }
        this._adjustControlPosition();
    }

    startDraw() {
        if (!this.map) return;
        this.drawing = true;
        this.map.getContainer().classList.add('drawing');
        if (this.elements.drawHint) this.elements.drawHint.classList.add('show');
        this.log('Draw mode: click and drag on map to set bounding box', 'warn');
        this.map.once('mousedown', this._onDrawStart.bind(this));
    }

    _onDrawStart(e) {
        if (!this.drawing) return;
        this.drawStart = e.latlng;
        if (this.elements.drawHint) this.elements.drawHint.classList.remove('show');

        if (this.bboxLayer) { this.map.removeLayer(this.bboxLayer); this.bboxLayer = null; }

        this._boundOnDrawMove ||= this._onDrawMove.bind(this);
        this.map.on('mousemove', this._boundOnDrawMove);
        this.map.once('mouseup', this._onDrawEnd.bind(this));
        this.map.dragging.disable();
    }

    _onDrawMove(e) {
        if (!this.drawStart) return;
        if (this.bboxLayer) this.map.removeLayer(this.bboxLayer);
        const bounds = L.latLngBounds(this.drawStart, e.latlng);
        this.bboxLayer = L.rectangle(bounds, { className: 'bbox-rect' }).addTo(this.map);
    }

    _onDrawEnd(e) {
        this.drawing = false;
        this.map.getContainer().classList.remove('drawing');
        this.map.dragging.enable();
        this.map.off('mousemove', this._boundOnDrawMove);

        if (!this.drawStart) return;
        const bounds = L.latLngBounds(this.drawStart, e.latlng);
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();

        if (this.elements.bboxW) this.elements.bboxW.value = sw.lng.toFixed(4);
        if (this.elements.bboxS) this.elements.bboxS.value = sw.lat.toFixed(4);
        if (this.elements.bboxE) this.elements.bboxE.value = ne.lng.toFixed(4);
        if (this.elements.bboxN) this.elements.bboxN.value = ne.lat.toFixed(4);

        this._updateBboxHud();
        this.mercuryAoiExplicit = true;
        this.log(`BBox set: W${sw.lng.toFixed(3)} S${sw.lat.toFixed(3)} E${ne.lng.toFixed(3)} N${ne.lat.toFixed(3)}`, 'ok');
        Toast.show('Bounding box updated from drawing', 'ok');
        this.drawStart = null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TENDER ZONES
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _getBoundingBoxFromZone(zoneId) {
        const zone = config.TENDER_ZONES[zoneId];
        if (!zone || !Array.isArray(zone.coordinates) || zone.coordinates.length < 3) {
            this.log(`Cannot generate bbox: zone ${zoneId} not found`, 'err');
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

    _applyTenderZone(id) {
        if (!id) return;
        const zone = config.TENDER_ZONES[id];
        if (!zone) return;

        const bbox = this._getBoundingBoxFromZone(id);
        if (!bbox) return;

        if (this.elements.bboxW) this.elements.bboxW.value = bbox.W;
        if (this.elements.bboxS) this.elements.bboxS.value = bbox.S;
        if (this.elements.bboxE) this.elements.bboxE.value = bbox.E;
        if (this.elements.bboxN) this.elements.bboxN.value = bbox.N;

        this._updateBboxHud();
        this.mercuryAoiExplicit = true;

        if (this.bboxLayer) this.map.removeLayer(this.bboxLayer);
        const leafletCoords = zone.coordinates.map(c => [c[1], c[0]]);
        this.bboxLayer = L.polygon(leafletCoords, {
            color: 'var(--success, #10b981)',
            weight: 2,
            fillOpacity: 0.1,
            className: 'bbox-rect',
        }).addTo(this.map);

        this.map.fitBounds(this.bboxLayer.getBounds(), { padding: [20, 20] });
        this.log(`Tender Zone loaded: ${zone.name} (${zone.commodity}) - ${zone.county}`, 'ok');
        Toast.show(`Zone loaded: ${zone.name} (${zone.commodity})`, 'ok');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // GEOLOCATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    useDeviceLocation({ updateArea = true, flyTo = false } = {}) {
        if (!navigator.geolocation) {
            this._setLocationButtonsBusy(false);
            this.log('Geolocation not supported by your browser', 'err');
            ControlHelpNotice.show('liveLocationHelp', 'Geolocation is not supported by this browser.', 'bad');
            return;
        }
        this.log('Requesting device location...', 'info');
        this._setLocationButtonsBusy(true);
        navigator.geolocation.getCurrentPosition(
            (position) => this._onLocationSuccess(position, { updateArea, flyTo }),
            this._onLocationError.bind(this),
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }

    _toggleDeviceLocationWatch() {
        if (!navigator.geolocation?.watchPosition) {
            this.log('Live location tracking is not supported by your browser', 'err');
            this._setDeviceLocationStatus('error');
            ControlHelpNotice.show('liveLocationHelp', 'Live location tracking is not supported by this browser.', 'bad');
            return;
        }

        if (this.deviceLocationWatchId !== null) {
            navigator.geolocation.clearWatch(this.deviceLocationWatchId);
            this.deviceLocationWatchId = null;
            this._setLocationButtonsBusy(false);
            this.log('Live location tracking stopped', 'info');
            ControlHelpNotice.show('liveLocationHelp', 'Live location tracking stopped.', 'info');
            return;
        }

        this._setBaseLayer(this.baseLayers.Satellite);
        this.log('Starting live device location tracking...', 'info');
        let isFirstPosition = true;
        const updateArea = !this._readMercurySearchArea();
        this.deviceLocationWatchId = navigator.geolocation.watchPosition(
            (position) => {
                if (this.deviceLocationWatchId === null) return;
                this._onLocationSuccess(position, {
                    updateArea,
                    flyTo: isFirstPosition,
                    followLocation: !isFirstPosition,
                });
                isFirstPosition = false;
            },
            (error) => {
                if (this.deviceLocationWatchId !== null) {
                    navigator.geolocation.clearWatch(this.deviceLocationWatchId);
                    this.deviceLocationWatchId = null;
                }
                this._onLocationError(error);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        this._setLocationButtonsBusy(false);
        this.log('Live location tracking started', 'ok');
        ControlHelpNotice.show('liveLocationHelp', 'Live location tracking started. Long press to stop.', 'ok');
    }

    _setBaseLayer(layer) {
        if (!this.map || !layer) return;
        Object.values(this.baseLayers).forEach((baseLayer) => {
            if (baseLayer !== layer && this.map.hasLayer(baseLayer)) {
                this.map.removeLayer(baseLayer);
            }
        });
        layer.addTo(this.map);
    }

    _setLocationButtonsBusy(isBusy) {
        const locateButton = this.elements.locateBtn;
        if (locateButton) {
            locateButton.disabled = isBusy;
            locateButton.innerHTML = isBusy ? 'Locating…' : 'Locate';
            locateButton.removeAttribute('aria-busy');
            if (isBusy) locateButton.setAttribute('aria-busy', 'true');
        }

        const liveLocationButton = this.elements.liveLocationBtn;
        if (liveLocationButton) {
            const isWatching = this.deviceLocationWatchId !== null;
            liveLocationButton.disabled = isBusy && !isWatching;
            liveLocationButton.innerHTML = isBusy
                ? '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>'
                : '<i class="bi bi-crosshair" aria-hidden="true"></i>';
            const label = isBusy
                ? 'Finding your current location'
                : isWatching
                    ? 'Live location active. Long press to stop tracking'
                    : 'Center map on your current location. Long press to start live tracking';
            liveLocationButton.setAttribute('aria-label', label);
            liveLocationButton.setAttribute('aria-pressed', String(isWatching));
            if (isBusy) liveLocationButton.setAttribute('aria-busy', 'true');
            else liveLocationButton.removeAttribute('aria-busy');
        }
        this._setDeviceLocationStatus(
            isBusy ? 'locating' : this.deviceLocationWatchId !== null ? 'tracking' : this.deviceLocationLayer ? 'located' : 'idle'
        );
    }

    _setDeviceLocationStatus(status) {
        const markerElement = this.deviceLocationLayer?.getElement();
        if (!markerElement) return;

        const user = this._getUserData() || this.currentUser;
        const isAuthenticated = Boolean(this.apiToken || this.currentUser);
        markerElement.dataset.status = status;
        markerElement.setAttribute('aria-label', `Device location marker, ${status}`);
        markerElement.setAttribute('aria-describedby', 'deviceLocationMarkerHelp');

        const accountInfo = markerElement.querySelector('.device-location-account-info');
        if (!accountInfo) return;

        accountInfo.replaceChildren();
        const coords = this.deviceLocationPosition?.coords;
        const locationTimestamp = this.deviceLocationPosition?.timestamp;
        const subscription = user?.subscription;
        const subscriptionText = subscription && typeof subscription === 'object'
            ? [subscription.plan_name, subscription.status, subscription.period_end].filter(Boolean).join(' · ')
            : null;
        const roles = Array.isArray(user?.roles) ? user.roles.filter(Boolean).join(', ') : '';
        const accountRole = roles || (
            user?.is_admin === true || user?.is_admin === 1 || user?.is_admin === '1'
                ? 'Administrator'
                : user?.is_admin === false || user?.is_admin === 0 || user?.is_admin === '0'
                    ? 'Standard user'
                    : null
        );
        const verified = user?.is_verified === true || user?.is_verified === 1 || user?.is_verified === '1'
            ? 'Yes'
            : user?.is_verified === false || user?.is_verified === 0 || user?.is_verified === '0'
                ? 'No'
                : user?.is_verified;
        const locationState = {
            idle: 'Waiting for location',
            locating: 'Locating',
            tracking: 'Live tracking',
            located: 'Located',
            error: 'Location error',
        }[status] || status;
        const formatDate = (value) => {
            if (value === null || value === undefined || value === '') return null;
            const date = new Date(value);
            return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
        };
        const fields = [
            ['Location status', locationState],
            ['Latitude', coords?.latitude],
            ['Longitude', coords?.longitude],
            ['Accuracy (m)', coords?.accuracy],
            ['Altitude (m)', coords?.altitude],
            ['Altitude accuracy (m)', coords?.altitudeAccuracy],
            ['Speed (m/s)', coords?.speed],
            ['Heading (°)', coords?.heading],
            ['Position time', formatDate(locationTimestamp)],
            ['Account connection', isAuthenticated ? 'Signed in' : 'Not signed in'],
            ...(isAuthenticated && user
                ? [
                    ['User ID', user.user_id],
                    ['Name', user.name],
                    ['Username', user.username],
                    ['Email', user.email],
                    ['Phone', user.phone],
                    ['Country', user.country],
                    ['Referral code', user.referral_code],
                    ['Verified', verified],
                    ['Account role', accountRole],
                    ['KYC status', user.kyc_status],
                    ['Created', formatDate(user.created_at)],
                    ['Last sign-in', formatDate(user.last_login_at)],
                    ['Subscription', subscriptionText],
                ]
                : []),
        ].filter(([, value]) => value !== null && value !== undefined && value !== '');

        for (const [label, value] of fields) {
            const term = document.createElement('dt');
            term.textContent = label;
            const detail = document.createElement('dd');
            detail.textContent = Array.isArray(value) ? value.join(', ') : String(value);
            accountInfo.append(term, detail);
        }
    }

    _onLocationSuccess(position, { updateArea = true, flyTo = false, followLocation = false } = {}) {
        const { latitude, longitude } = position.coords;
        this.deviceLocationPosition = position;
        const buffer = 0.2;

        this._setLocationButtonsBusy(false);
        const location = [latitude, longitude];
        const fallbackImage = new URL('img/arybit-geoaltersense-icon.svg', document.baseURI).href;
        const user = this._getUserData() || this.currentUser;
        const avatarImage = this._getProfileImageSrc(user) || fallbackImage;
        const locationIcon = L.divIcon({
            className: 'device-location-pin',
            html: `<span class="device-location-pin-content"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i><img class="device-location-avatar" src="${escHtml(avatarImage)}" alt="" referrerpolicy="no-referrer"></span>`,
            iconSize: [38, 42],
            iconAnchor: [19, 42],
        });

        if (this.deviceLocationLayer) {
            this.deviceLocationLayer.setLatLng(location);
            this.deviceLocationLayer.setIcon(locationIcon);
        } else {
            this.deviceLocationLayer = L.marker(location, {
                icon: locationIcon,
                alt: 'Your device location',
                keyboard: true,
                zIndexOffset: 1000,
            });
        }
        this.deviceLocationLayer.addTo(this.map);
        const markerElement = this.deviceLocationLayer.getElement();
        if (markerElement && !markerElement.querySelector('#deviceLocationMarkerHelp')) {
            const markerTip = document.createElement('section');
            markerTip.className = 'leaflet-control-layers-list control-help-popup';
            markerTip.id = 'deviceLocationMarkerHelp';
            const accountInfo = document.createElement('dl');
            accountInfo.className = 'device-location-account-info';
            markerTip.appendChild(accountInfo);
            markerElement.appendChild(markerTip);
        }
        this._setDeviceLocationStatus(this.deviceLocationWatchId !== null ? 'tracking' : 'located');
        const markerAvatar = this.deviceLocationLayer.getElement()?.querySelector('.device-location-avatar');
        markerAvatar?.addEventListener('error', () => {
            if (markerAvatar.src !== fallbackImage) markerAvatar.src = fallbackImage;
        }, { once: true });

        if (this.elements.locateBtn) {
            this.elements.locateBtn.innerHTML = '📍 My Location';
        }

        if (updateArea) {
            if (this.elements.bboxW) this.elements.bboxW.value = (longitude - buffer).toFixed(4);
            if (this.elements.bboxS) this.elements.bboxS.value = (latitude - buffer).toFixed(4);
            if (this.elements.bboxE) this.elements.bboxE.value = (longitude + buffer).toFixed(4);
            if (this.elements.bboxN) this.elements.bboxN.value = (latitude + buffer).toFixed(4);

            this._updateBboxHud();

            const bounds = L.latLngBounds([latitude - buffer, longitude - buffer], [latitude + buffer, longitude + buffer]);
            if (this.bboxLayer) this.map.removeLayer(this.bboxLayer);
            this.bboxLayer = L.rectangle(bounds, { className: 'bbox-rect' }).addTo(this.map);
            if (followLocation) {
                this.map.panTo(location, { animate: true, duration: 0.8 });
            } else if (!flyTo) {
                this.map.fitBounds(bounds);
            }
            this.mercuryAoiExplicit = true;
        } else if (followLocation) {
            this.map.panTo(location, { animate: true, duration: 0.8 });
        } else {
            this.map.panTo([latitude, longitude]);
        }
        if (flyTo) {
            const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            if (prefersReducedMotion) {
                this.map.setView(location, 17, { animate: false });
            } else {
                this.map.flyTo(location, 17, { duration: 4.5, easeLinearity: 0.15 });
            }
        }

        this.log(`Location found: ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`, 'ok');
        if (!followLocation) {
            ControlHelpNotice.show('liveLocationHelp', `Location found: ${latitude.toFixed(3)}, ${longitude.toFixed(3)}.`, 'ok');
        }
    }

    _debugCookies() {
        const cookies = document.cookie.split(';').reduce((acc, cookie) => {
            const [key, ...valueParts] = cookie.trim().split('=');
            if (key) {
                acc[key] = decodeURIComponent(valueParts.join('='));
            }
            return acc;
        }, {});

        console.log('=== Cookie Debug ===');
        console.log('Cookie names:', Object.keys(cookies));
        console.log('aarab_session:', cookies.aarab_session ? 'Present' : 'Missing');
        console.log('aarab_token:', cookies.aarab_token ? 'Present' : 'Missing');
        console.log('===================');
        return Object.fromEntries(Object.keys(cookies).map((key) => [key, Boolean(cookies[key])]));
    }

    _onLocationError(error) {
        this._setLocationButtonsBusy(false);
        this._setDeviceLocationStatus('error');
        if (this.elements.locateBtn) {
            this.elements.locateBtn.innerHTML = '📍 My Location';
        }
        const messages = { 1: 'Geolocation permission denied.', 2: 'Location information unavailable.', 3: 'Location request timed out.' };
        const message = messages[error.code] || 'Unknown geolocation error.';
        this.log(`Geolocation Error: ${message}`, 'err');
        ControlHelpNotice.show('liveLocationHelp', `Geolocation error: ${message}`, 'bad');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SCENE SEARCH
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _readMercurySearchArea() {
        const fields = [this.elements.bboxW, this.elements.bboxS, this.elements.bboxE, this.elements.bboxN];
        if (!fields.every((field) => field?.value?.trim())) return null;

        const area = fields.map((field) => Number(field.value));
        const [west, south, east, north] = area;
        if (!area.every(Number.isFinite) ||
            west < -180 || east > 180 || south < -90 || north > 90 ||
            west >= east || south >= north) {
            return null;
        }
        return area;
    }

    getMercurySearchArea({ requireExplicit = false } = {}) {
        if (requireExplicit && !this.mercuryAoiExplicit) {
            throw new Error('Select the watershed search area on the map or edit the AOI bounds before continuing.');
        }
        const area = this._readMercurySearchArea();
        if (!area) {
            throw new Error('Select a valid rectangular search AOI on the map or enter valid WGS84 bounds.');
        }
        return area;
    }

    async requestMercuryAssistance(objective) {
        if (!this._requireAuth({ redirect: false })) {
            throw new Error('Sign in to request AI workflow guidance.');
        }
        const searchArea = (() => {
            try {
                return this.getMercurySearchArea({ requireExplicit: true });
            } catch {
                return null;
            }
        })();
        return this._apiRequest(config.API_CONFIG.endpoints.mercuryAssistant, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                objective,
                area_of_interest_wgs84_bbox: searchArea,
            }),
        });
    }

    async searchMercuryImagery() {
        const bbox = this.getMercurySearchArea({ requireExplicit: true });
        const response = await this._apiRequest(config.API_CONFIG.endpoints.mercuryImagerySearch, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                bbox,
                sensors: ['Sentinel-2', 'Landsat-8', 'Landsat-9'],
                start_date: this.elements.dateStart?.value || undefined,
                end_date: this.elements.dateEnd?.value || undefined,
                max_cloud_cover: Number(this.elements.cloudCover?.value ?? 30),
                max_results: 25,
            }),
        });
        const result = response?.data?.data || response?.data || response;
        const geojson = result?.data?.type === 'FeatureCollection'
            ? result.data
            : result?.type === 'FeatureCollection' ? result : null;
        if (geojson?.features?.length) this._displayGeoJSON(geojson);
        return result;
    }

    beginMercuryAreaSelection() {
        if (!this.map) throw new Error('The map is not available.');
        this.map.invalidateSize();
        this.map.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.startDraw();
    }

    useCurrentMapExtentAsMercuryAoi() {
        if (!this.map) throw new Error('The map is not available.');
        const bounds = this.map.getBounds();
        const area = [
            bounds.getWest(),
            bounds.getSouth(),
            bounds.getEast(),
            bounds.getNorth(),
        ];
        const [west, south, east, north] = area;
        if (!area.every(Number.isFinite) || west >= east || south >= north) {
            throw new Error('The current map extent is not a valid search area.');
        }
        if (this.elements.bboxW) this.elements.bboxW.value = west.toFixed(5);
        if (this.elements.bboxS) this.elements.bboxS.value = south.toFixed(5);
        if (this.elements.bboxE) this.elements.bboxE.value = east.toFixed(5);
        if (this.elements.bboxN) this.elements.bboxN.value = north.toFixed(5);
        this._updateBboxHud();
        this.mercuryAoiExplicit = true;
        if (this.bboxLayer) this.map.removeLayer(this.bboxLayer);
        this.bboxLayer = L.rectangle(
            [[south, west], [north, east]],
            { className: 'bbox-rect' }
        ).addTo(this.map);
        return area;
    }

    async searchScenes() {
        if (this.elements.searchBtn) {
            this.elements.searchBtn.disabled = true;
            this.elements.searchBtn.setAttribute('aria-busy', 'true');
            this.elements.searchBtn.innerHTML = '<span class="spinner"></span> Searching…';
        }

        this._setApiStatus('SEARCHING', false);

        this.scenes = [];
        if (this.sceneResultsLayer) this.map?.removeLayer(this.sceneResultsLayer);
        this.sceneResultsLayer = null;
        this.selectedScene = null;
        this.elements.imgPanel?.classList.remove('visible');
        this.elements.imgPreview?.removeAttribute('src');
        if (this.elements.exportBtn) this.elements.exportBtn.disabled = true;
        if (this.elements.resultsList) {
            const status = document.createElement('p');
            status.className = 'empty-state';
            status.setAttribute('role', 'status');
            status.textContent = 'Searching selected gateway collections…';
            this.elements.resultsList.replaceChildren(status);
        }
        if (this.elements.resultCount) this.elements.resultCount.textContent = '';

        try {
            const availableCollections = new Set(this.gatewayCollections.map((collection) => collection.id));
            const collections = Array.from(document.querySelectorAll('#dataSourceContainer input:checked'))
                .map((input) => input.value)
                .filter((id) => availableCollections.has(id));
            if (!collections.length) throw new Error('Select one or more imagery collections returned by the gateway.');

            const start = this.elements.dateStart?.value;
            const end = this.elements.dateEnd?.value;
            if (start && end && start > end) throw new Error('Start date must be on or before the end date.');
            const cloud = Number(this.elements.cloudCover?.value ?? 30);
            if (!Number.isFinite(cloud) || cloud < 0 || cloud > 100) throw new Error('Cloud cover must be between 0 and 100 percent.');

            const bbox = this.getMercurySearchArea();

            this.log(`Searching ${collections.length} gateway collection(s).`, 'info');
            this.log(`Date: ${start || 'any'} → ${end || 'any'}  Cloud: ≤${cloud}%`, 'info');

            const searchParams = {
                bbox,
                collections,
                limit: 50,
            };
            if (start || end) searchParams.datetime = `${start || '..'}/${end || '..'}`;
            if (cloud < 100) searchParams.query = { 'eo:cloud_cover': { lt: cloud } };

            const response = await this._apiRequest(config.API_CONFIG.endpoints.stacSearch, {
                method: 'POST',
                body: JSON.stringify(searchParams),
            });
            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway scene search failed.');
            }
            const data = this._unwrapApiData(response);
            this.scenes = Array.isArray(data?.features)
                ? data.features
                : Array.isArray(data?.items) ? data.items : [];
            const totalHits = Number(data?.numberMatched ?? data?.matched ?? data?.total ?? this.scenes.length);
            this.log(`Found ${Number.isFinite(totalHits) ? totalHits : this.scenes.length} scenes; showing ${this.scenes.length}`,
                this.scenes.length ? 'ok' : 'warn');

            this._renderResults(this.scenes);
            this._renderSceneMarkers(this.scenes);
            this._setApiStatus('CONNECTED', true);

            Toast.show(`Gateway returned ${this.scenes.length} scenes`, this.scenes.length ? 'ok' : 'warn');
            return this.scenes;

        } catch (err) {
            this.log(`Search error: ${err.message}`, 'err');
            this._setApiStatus('ERROR', false);
            this._showError(err.message);
            Toast.show(`Search error: ${err.message}`, 'bad');
            return null;
        } finally {
            if (this.elements.searchBtn) {
                this.elements.searchBtn.disabled = false;
                this.elements.searchBtn.removeAttribute('aria-busy');
                this.elements.searchBtn.innerHTML = '<span>Search Gateway Scenes</span>';
            }
        }
    }

    _renderResults(list) {
        const container = this.elements.resultsList;
        if (!container) return;

        container.replaceChildren();
        if (!Array.isArray(list) || !list.length) {
            const empty = document.createElement('div');
            empty.className = 'empty-state';
            empty.setAttribute('role', 'status');
            empty.textContent = 'No scenes found. Try expanding the date range or cloud-cover limit.';
            container.appendChild(empty);
            if (this.elements.resultCount) this.elements.resultCount.textContent = '(0)';
            return;
        }

        if (this.elements.resultCount) this.elements.resultCount.textContent = `(${list.length})`;

        list.forEach((scene, i) => {
            const card = document.createElement('article');
            card.className = 'result-card';
            card.dataset.idx = i;
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-pressed', 'false');

            const properties = scene.properties || {};
            const id = scene.id || scene.entityId || scene.displayId || `Scene ${i + 1}`;
            const date = properties.datetime || scene.datetime || scene.temporalCoverage?.startDate || scene.acquisitionDate || '—';
            const cloudCover = properties['eo:cloud_cover'] ?? scene.cloudCover;
            const cloud = cloudCover !== null && cloudCover !== undefined && Number.isFinite(Number(cloudCover))
                ? `${Number(cloudCover)}% cloud`
                : 'Cloud not reported';
            const heading = document.createElement('div');
            heading.className = 'card-id';
            heading.textContent = String(properties.title || scene.title || id);
            const dateLabel = document.createElement('div');
            dateLabel.className = 'card-date';
            dateLabel.textContent = this._formatDate(date);
            const meta = document.createElement('div');
            meta.className = 'card-meta';
            const cloudBadge = document.createElement('span');
            cloudBadge.className = 'badge badge-cloud';
            cloudBadge.textContent = cloud;
            meta.appendChild(cloudBadge);
            if (scene.collection) {
                const collectionBadge = document.createElement('span');
                collectionBadge.className = 'badge badge-res';
                collectionBadge.textContent = String(scene.collection);
                meta.appendChild(collectionBadge);
            }
            card.append(heading, dateLabel, meta);
            card.addEventListener('click', () => this.selectScene(i, card));
            card.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    this.selectScene(i, card);
                }
            });
            container.appendChild(card);
        });
    }

    _formatDate(d) {
        if (!d || d === '—') return '—';
        try { return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); }
        catch { return d; }
    }

    _sceneGeometry(scene) {
        const geometry = scene?.geometry || scene?.spatialBounds || scene?.spatialCoverage;
        if (geometry?.type && Array.isArray(geometry.coordinates)) return geometry;

        const bbox = scene?.bbox || scene?.properties?.bbox;
        if (!Array.isArray(bbox) || bbox.length < 4 || !bbox.slice(0, 4).every((value) => Number.isFinite(Number(value)))) return null;
        const [west, south, east, north] = bbox.map(Number);
        if (west >= east || south >= north) return null;
        return {
            type: 'Polygon',
            coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]],
        };
    }

    _renderSceneMarkers(list) {
        if (!this.map) return;
        if (this.sceneResultsLayer) this.map.removeLayer(this.sceneResultsLayer);
        this.sceneResultsLayer = null;
        this.selectedScene = null;
        this.elements.imgPanel?.classList.remove('visible');
        this.elements.imgPreview?.removeAttribute('src');
        if (this.elements.exportBtn) this.elements.exportBtn.disabled = true;

        const features = list.flatMap((scene, index) => {
            const geometry = this._sceneGeometry(scene);
            if (!geometry) return [];
            return [{
                type: 'Feature',
                id: scene.id || scene.entityId || `scene-${index}`,
                geometry,
                properties: {
                    ...(scene.properties || {}),
                    __portalSceneIndex: index,
                    title: scene.properties?.title || scene.title || scene.id || scene.entityId || `Scene ${index + 1}`,
                },
            }];
        });
        if (!features.length) return;

        this.sceneResultsLayer = L.geoJSON({ type: 'FeatureCollection', features }, {
            style: (feature) => ({
                color: this.scenes[feature.properties.__portalSceneIndex] === this.selectedScene ? '#f0b429' : '#22d3ee',
                weight: this.scenes[feature.properties.__portalSceneIndex] === this.selectedScene ? 3 : 1.5,
                fillColor: '#22d3ee',
                fillOpacity: 0.12,
            }),
            onEachFeature: (feature, layer) => {
                const index = feature.properties.__portalSceneIndex;
                const popup = document.createElement('strong');
                popup.textContent = String(feature.properties.title);
                layer.bindPopup(popup);
                layer.on('click', () => {
                    const card = this.elements.resultsList?.querySelector(`.result-card[data-idx="${index}"]`);
                    this.selectScene(index, card);
                });
            },
        }).addTo(this.map);

        const bounds = this.sceneResultsLayer.getBounds();
        if (bounds.isValid()) this.map.fitBounds(bounds.pad(0.1));
    }

    async selectScene(idx, card) {
        document.querySelectorAll('.result-card').forEach((resultCard) => {
            resultCard.classList.remove('active');
            resultCard.setAttribute('aria-pressed', 'false');
        });
        if (card) {
            card.classList.add('active');
            card.setAttribute('aria-pressed', 'true');
        }

        const scene = this.scenes[idx];
        if (!scene) return;
        this.selectedScene = scene;

        const properties = scene.properties || {};
        const sceneTitle = properties.title || scene.title || scene.id || scene.entityId || scene.displayId || `Scene ${idx + 1}`;
        this.log(`Selected: ${sceneTitle}`, 'info');

        const thumbnail = scene.assets?.thumbnail?.href
            || scene.assets?.overview?.href
            || scene.links?.find((link) => link.rel === 'thumbnail')?.href
            || scene.browse?.[0]?.thumbnailPath
            || null;
        const thumbnailUrl = this._safeProviderUrl(thumbnail);
        if (this.elements.imgPreview) {
            if (thumbnailUrl) {
                this.elements.imgPreview.src = thumbnailUrl;
                this.elements.imgPreview.alt = `Preview for ${sceneTitle}`;
            } else {
                this.elements.imgPreview.removeAttribute('src');
                this.elements.imgPreview.alt = 'No preview was provided for this scene';
            }
        }
        if (this.elements.imgTitle) this.elements.imgTitle.textContent = String(sceneTitle);
        if (this.elements.imgMeta) {
            const date = properties.datetime || scene.datetime || scene.temporalCoverage?.startDate || scene.acquisitionDate;
            const cloud = properties['eo:cloud_cover'] ?? scene.cloudCover;
            this.elements.imgMeta.textContent = `${this._formatDate(date)} · Cloud: ${cloud ?? 'not reported'}%`;
        }
        this.elements.exportBtn && (this.elements.exportBtn.disabled = !this._sceneAssetUrl(scene));
        if (this.elements.imgPanel) this.elements.imgPanel.classList.add('visible');

        this.sceneResultsLayer?.eachLayer((layer) => {
            const featureIndex = layer.feature?.properties?.__portalSceneIndex;
            if (typeof layer.setStyle === 'function') {
                layer.setStyle({
                    color: featureIndex === idx ? '#f0b429' : '#22d3ee',
                    weight: featureIndex === idx ? 3 : 1.5,
                });
            }
        });

        const sceneLayer = this.sceneResultsLayer?.getLayers().find((layer) => layer.feature?.properties?.__portalSceneIndex === idx);
        if (sceneLayer?.getBounds) {
            const bounds = sceneLayer.getBounds();
            if (bounds.isValid()) this.map.fitBounds(bounds.pad(0.05));
        } else if (sceneLayer?.getLatLng) {
            this.map.setView(sceneLayer.getLatLng(), Math.max(this.map.getZoom(), 10));
        }
    }

    _safeProviderUrl(value) {
        if (typeof value !== 'string' || !value.trim()) return null;
        try {
            const url = new URL(value, window.location.origin);
            return url.protocol === 'https:' || url.origin === window.location.origin ? url.href : null;
        } catch {
            return null;
        }
    }

    _sceneAssetUrl(scene) {
        const assets = Object.entries(scene?.assets || {});
        const asset = assets.find(([key, candidate]) => {
            const roles = Array.isArray(candidate?.roles) ? candidate.roles : [];
            return typeof candidate?.href === 'string'
                && !['thumbnail', 'overview'].includes(key.toLowerCase())
                && !roles.some((role) => ['thumbnail', 'overview', 'metadata'].includes(String(role).toLowerCase()));
        });
        return this._safeProviderUrl(asset?.[1]?.href);
    }

    _showError(msg) {
        if (this.elements.resultsList) {
            const error = document.createElement('div');
            error.className = 'empty-state';
            error.setAttribute('role', 'alert');
            error.textContent = String(msg || 'The gateway request failed.');
            this.elements.resultsList.replaceChildren(error);
        }
        if (this.elements.resultCount) this.elements.resultCount.textContent = '';
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MISSION CREATION & MONITORING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _unwrapApiData(response) {
        let data = response;
        while (
            data
            && typeof data === 'object'
            && (data.status === 'success' || data.success === true)
            && Object.prototype.hasOwnProperty.call(data, 'data')
        ) {
            data = data.data;
        }
        return data;
    }

    async createMission() {
        const btn = this.elements.processBtn;
        if (btn) {
            btn.disabled = true;
            btn.setAttribute('aria-busy', 'true');
            btn.innerHTML = '<span>⚡ Submitting...</span>';
        }

        const missionPrompt = this.elements.missionPrompt?.value.trim();
        if (!missionPrompt) {
            this.log('Please define a mission objective in the text box.', 'err');
            Toast.show('Please define a mission objective', 'warn');
            if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = '<span>Start Mission</span>'; }
            return;
        }

        const selectedZoneId = this.elements.zoneSelect?.value;
        const zone = selectedZoneId ? config.TENDER_ZONES[selectedZoneId] : null;
        const zoneName = zone ? `${zone.name} (${zone.commodity})` : 'Custom Area';

        const W = parseFloat(this.elements.bboxW?.value);
        const S = parseFloat(this.elements.bboxS?.value);
        const E = parseFloat(this.elements.bboxE?.value);
        const N = parseFloat(this.elements.bboxN?.value);

        if (isNaN(W) || isNaN(S) || isNaN(E) || isNaN(N)) {
            this.log('Please define a bounding box or select a zone first.', 'err');
            Toast.show('Please define a bounding box or select a zone', 'warn');
            if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = '<span>Start Mission</span>'; }
            return;
        }

        try {
            this.log(`Creating autonomous mission for ${zoneName}...`, 'info');
            const tempId = 'temp-' + Date.now();
            this._createMissionCard(tempId, zoneName, 'Submitting...', null);

            const selectedDataSources = Array.from(document.querySelectorAll('#dataSourceContainer input:checked'))
                .map(cb => cb.value);

            const start = this.elements.dateStart?.value;
            const end = this.elements.dateEnd?.value;
            const cloud = parseInt(this.elements.cloudCover?.value || '30');

            const payload = {
                type: this.elements.missionType?.value || 'mineral_exploration',
                objective: missionPrompt,
                data_sources: selectedDataSources,
                start: start,
                end: end,
                cloud: cloud,
                bbox: { W, S, E, N },
                zone_id: selectedZoneId || null,
            };

            const response = this._unwrapApiData(await this._apiRequest(config.API_CONFIG.endpoints.missions, {
                method: 'POST',
                body: JSON.stringify(payload),
            }));

            if (!response?.mission_id) {
                throw new Error('Mission service response did not include a mission ID');
            }

            const tempCard = document.getElementById(`mission-${tempId}`);
            if (tempCard) tempCard.remove();

            this.activeMissionId = response.mission_id;
            this._createMissionCard(response.mission_id, zoneName, response.status || 'Submitted', null);
            this.log(`Mission submitted! ID: ${response.mission_id}`, 'ok');
            Toast.show(`Mission submitted! ID: ${response.mission_id}`, 'ok');

            if (Array.isArray(response.targets)) {
                this._renderMissionTargets(response.mission_id, response.targets);
            } else {
                this._loadMissionTargets(response.mission_id);
            }

            const supportedDatasets = [
                'landsat_ot_c2_l2',
                'sentinel_2a',
                'aster_l1t',
                'landsat_etm_c2_l2',
                'modis_mcd43a4_v061',
            ];
            const dataset = selectedDataSources.find(id => supportedDatasets.includes(id)) || 'auto';
            const jobResponse = this._unwrapApiData(await this._apiRequest(config.API_CONFIG.endpoints.analysis, {
                method: 'POST',
                body: JSON.stringify({
                    mission_id: response.mission_id,
                    dataset,
                    start,
                    end,
                    cloud,
                    max_scenes: 3,
                    bbox: { W, S, E, N },
                }),
            }));
            if (!jobResponse?.job_id) throw new Error('Processing service did not return a job ID');

            const jobReference = document.getElementById(`job-${response.mission_id}`);
            if (jobReference) jobReference.textContent = `Processing job ${jobResponse.job_id} · ${jobResponse.dataset || dataset}`;
            this._monitorMission(response.mission_id, jobResponse.job_id);
            this._loadNotes();

        } catch (err) {
            this.log(`Mission creation error: ${err.message}`, 'err');
            Toast.show(`Mission creation error: ${err.message}`, 'bad');
        } finally {
            if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = '<span>Start Mission</span>'; }
        }
    }

    _createMissionCard(missionId, zoneName, status, pct) {
        const container = this.elements.missionContainer;
        if (!container) return;

        const empty = container.querySelector('.empty-state');
        if (empty) empty.remove();

        const card = document.createElement('div');
        card.className = 'mission-card';
        card.id = `mission-${missionId}`;
        card.setAttribute('role', 'status');
        card.setAttribute('aria-live', 'polite');
        card.setAttribute('aria-atomic', 'true');

        const shortId = missionId.length > 8 ? missionId.substring(0, 8) : missionId;
        const hasProgress = pct !== null && pct !== undefined && Number.isFinite(Number(pct));
        const progress = hasProgress ? Math.max(0, Math.min(100, Number(pct))) : null;

        card.innerHTML = `
            <div class="mission-card-header">
                <span class="mission-id">MISSION ${shortId}</span>
                <span class="mission-zone">${zoneName}</span>
            </div>
            <div class="progress-bar"${hasProgress ? '' : ' hidden'}>
                <div class="progress-fill" style="width: ${progress ?? 0}%"></div>
            </div>
            <div class="mission-status-line">
                <span class="status-text">${status}</span>
                <span class="pct-text">${hasProgress ? `${progress}%` : '—'}</span>
                <span class="confidence-text"></span>
            </div>
            <div class="mission-job-reference" id="job-${missionId}">No processing job submitted</div>
            <div class="mission-details-toggle" onclick="app.toggleMissionDetails('${missionId}')">Show Logs & Files</div>
            <div class="mission-logs-container" id="logs-${missionId}"></div>
            <div class="mission-files-container" id="files-${missionId}"></div>
            <div class="mission-targets" id="targets-${missionId}" aria-live="polite">Targets loading...</div>
        `;

        container.prepend(card);
        this._updateMissionBadge();
    }

    async _loadMissionTargets(missionId) {
        const container = document.getElementById(`targets-${missionId}`);
        if (!container) return;

        container.textContent = 'Loading mission targets...';
        try {
            const response = await this._apiRequest(config.API_CONFIG.endpoints.targets(missionId), {
                method: 'GET',
            });
            const result = this._unwrapApiData(response);
            this._renderMissionTargets(missionId, Array.isArray(result?.targets) ? result.targets : []);
        } catch (error) {
            container.textContent = `Targets unavailable: ${error.message}`;
        }
    }

    _renderMissionTargets(missionId, targets) {
        const container = document.getElementById(`targets-${missionId}`);
        if (!container) return;

        container.replaceChildren();
        const missionKeyPrefix = `${missionId}:`;
        for (const [key, marker] of this.missionTargetMarkers) {
            if (!key.startsWith(missionKeyPrefix)) continue;
            this.missionTargetsLayer?.removeLayer(marker);
            this.missionTargetMarkers.delete(key);
        }
        if (this.selectedMissionTargetKey?.startsWith(missionKeyPrefix)) this.selectedMissionTargetKey = null;

        const heading = document.createElement('h4');
        heading.textContent = `Mission Targets (${targets.length})`;
        container.appendChild(heading);

        if (targets.length === 0) {
            const empty = document.createElement('p');
            empty.textContent = 'No targets were returned for this mission.';
            container.appendChild(empty);
            return;
        }

        targets.forEach((target, index) => {
            const rank = Number.isFinite(Number(target.rank)) ? Number(target.rank) : null;
            const name = target.location_name || `Target ${index + 1}`;
            const score = Number(target.overall_score);
            const hasScore = target.overall_score !== null && target.overall_score !== undefined && Number.isFinite(score);
            const targetKey = `${missionId}:${rank ?? index}`;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'mission-target-button';
            button.textContent = `${rank === null ? 'Target' : `Rank ${rank}`} · ${name}${hasScore ? ` · Score ${score.toFixed(3)}` : ''}`;
            button.addEventListener('click', () => this._selectMissionTarget(target, missionId, targetKey));
            container.appendChild(button);

            const lat = Number(target.coordinates?.lat);
            const lon = Number(target.coordinates?.lon);
            const validCoordinates = Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lon) && lon >= -180 && lon <= 180;
            if (!validCoordinates || !this.map || !this.missionTargetsLayer || typeof L === 'undefined') return;

            const marker = L.circleMarker([lat, lon], {
                radius: 6,
                color: '#e5c778',
                weight: 2,
                fillColor: '#51dfba',
                fillOpacity: 0.9,
            }).addTo(this.missionTargetsLayer);
            const tooltip = document.createElement('span');
            tooltip.textContent = name;
            marker.bindTooltip(tooltip);
            marker.on('click', () => this._selectMissionTarget(target, missionId, targetKey));
            this.missionTargetMarkers.set(targetKey, marker);
        });
    }

    _selectMissionTarget(target, missionId, targetKey) {
        this.activeMissionId = missionId;
        this.selectedMissionTargetKey = targetKey;

        for (const [key, marker] of this.missionTargetMarkers) {
            marker.setStyle({ radius: key === targetKey ? 9 : 6, weight: key === targetKey ? 3 : 2 });
        }

        const lat = Number(target.coordinates?.lat);
        const lon = Number(target.coordinates?.lon);
        const validCoordinates = Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lon) && lon >= -180 && lon <= 180;
        if (this.map && validCoordinates) this.map.setView([lat, lon], Math.max(this.map.getZoom(), 12));

        const container = this.elements.selectedTargetContainer;
        if (container) {
            container.replaceChildren();
            const details = [
                ['Mission', missionId],
                ['Rank', target.rank],
                ['Overall score', target.overall_score],
                ['Confidence', target.confidence],
                ['Coordinates', validCoordinates ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : null],
                ['Mission type', target.drill_type],
                ['Rationale', target.rationale],
            ];
            const list = document.createElement('dl');
            for (const [label, value] of details) {
                if (value === null || value === undefined || value === '') continue;
                const term = document.createElement('dt');
                term.textContent = label;
                const description = document.createElement('dd');
                description.textContent = String(value);
                list.append(term, description);
            }
            container.appendChild(list);
        }

        this._switchInspectorTab('evidence');
    }

    _updateMissionBadge() {
        const container = this.elements.missionContainer;
        if (!container) return;

        const cards = container.querySelectorAll('.mission-card');
        const badge = document.getElementById('missionBadge');
        if (badge) {
            const count = cards.length;
            if (count > 0) { badge.style.display = 'inline'; badge.textContent = count; }
            else { badge.style.display = 'none'; }
        }
    }

    toggleMissionDetails(missionId) {
        const logs = document.getElementById(`logs-${missionId}`);
        const files = document.getElementById(`files-${missionId}`);
        if (logs) { const visible = logs.style.display === 'block'; logs.style.display = visible ? 'none' : 'block'; }
        if (files) { const visible = files.style.display === 'block'; files.style.display = visible ? 'none' : 'block'; }
    }

    async _monitorMission(missionId) {
        this._setApiStatus('PROCESSING', true);
        const card = document.getElementById(`mission-${missionId}`);
        if (card) card.setAttribute('aria-busy', 'true');

        this.activeMissions[missionId] = { polling: true, lastLogTs: 0 };
        const alreadyRendered = new Set();
        let previousFileCount = 0;

        this.generatedLayers.forEach(l => this.map.removeLayer(l));
        this.generatedLayers = [];

        while (this.activeMissions[missionId]?.polling) {
            try {
                const data = this._unwrapApiData(await this._apiRequest(config.API_CONFIG.endpoints.missionStatus(missionId), {
                    method: 'GET',
                }));

                const status = (data.status || 'UNKNOWN').toUpperCase();
                const progress = data.progress || '';
                const rawPct = data.percent_complete;
                const hasProgress = rawPct !== null && rawPct !== undefined && rawPct !== '' && Number.isFinite(Number(rawPct));
                const pct = hasProgress ? Math.max(0, Math.min(100, Number(rawPct))) : null;
                const confidence = data.confidence ? (data.confidence * 100).toFixed(0) + '%' : '';

                const missionCard = document.getElementById(`mission-${missionId}`);
                if (missionCard) {
                    const fill = missionCard.querySelector('.progress-fill');
                    const confidenceText = missionCard.querySelector('.confidence-text');
                    const statText = missionCard.querySelector('.status-text');
                    const pctText = missionCard.querySelector('.pct-text');

                    if (fill) {
                        fill.style.width = `${pct ?? 0}%`;
                        if (fill.parentElement) fill.parentElement.hidden = !hasProgress;
                    }
                    if (statText) statText.textContent = status === 'RUNNING' ? progress : status;
                    if (pctText) {
                        pctText.textContent = hasProgress ? `${pct}%` : '—';
                        pctText.setAttribute('aria-label', hasProgress ? `Progress ${pct}%` : 'Progress not reported');
                    }
                    if (confidenceText) confidenceText.textContent = confidence ? `Conf: ${confidence}` : '';

                    const logContainer = missionCard.querySelector('.mission-logs-container');
                    if (data.logs && data.logs.length > 0) {
                        const lastTs = this.activeMissions[missionId].lastLogTs;
                        const newLogs = data.logs.filter(l => l.ts > lastTs);

                        if (newLogs.length > 0 && logContainer) {
                            newLogs.forEach(log => {
                                const div = document.createElement('div');
                                div.className = `mission-log-entry ${log.level}`;
                                const timeStr = new Date(log.ts * 1000).toLocaleTimeString([], { hour12: false });
                                div.innerHTML = `<span class="ts">[${timeStr}]</span> ${log.msg}`;
                                logContainer.appendChild(div);
                            });
                            logContainer.scrollTop = logContainer.scrollHeight;
                            this.activeMissions[missionId].lastLogTs = newLogs[newLogs.length - 1].ts;
                        }
                    }
                }

                const files = data.file_urls || data.files || {};
                const currentFileCount = Object.keys(files).length;

                if (currentFileCount > previousFileCount) {
                    for (const [name, url] of Object.entries(files)) {
                        if (!alreadyRendered.has(name)) {
                            this._addGeoTiffLayer(url, name);
                            alreadyRendered.add(name);

                            const missionCard = document.getElementById(`mission-${missionId}`);
                            if (missionCard) {
                                const filesCont = missionCard.querySelector('.mission-files-container');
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
                                    link.innerHTML = `📄 ${name} <span class="mission-file-note">${note}</span>`;
                                    filesCont.appendChild(link);
                                }
                            }
                        }
                    }
                    previousFileCount = currentFileCount;
                }

                if (status === 'COMPLETED' || status === 'SUCCEEDED') {
                    this.activeMissions[missionId].polling = false;
                    if (missionCard) {
                        missionCard.querySelector('.progress-fill')?.classList.add('completed');
                        missionCard.querySelector('.status-text').textContent = 'COMPLETED';
                    }
                    this.log(`Mission ${missionId} completed successfully!`, 'ok');
                    this._setApiStatus('READY', false);
                    this._handleMissionCompletion(data);
                    Toast.show(`Mission ${missionId} completed successfully!`, 'ok');
                    break;
                } else if (status === 'FAILED' || status === 'ERROR') {
                    this.activeMissions[missionId].polling = false;
                    if (missionCard) {
                        missionCard.querySelector('.progress-fill')?.classList.add('failed');
                        missionCard.querySelector('.status-text').textContent = 'FAILED';
                    }
                    this.log(`Mission ${missionId} failed: ${data.error || 'Unknown error'}`, 'err');
                    this._setApiStatus('ERROR', false);
                    Toast.show(`Mission ${missionId} failed`, 'bad');
                    break;
                } else {
                    if (this.elements.apiStatusText) {
                        this.elements.apiStatusText.textContent = `BUSY (${progress})`;
                    }
                    await new Promise(r => setTimeout(r, config.UI_CONFIG.pollInterval));
                }

            } catch (e) {
                LOG.error('MISSION', `Polling error for ${missionId}`, { error: e.message });
                this.log(`Polling error: ${e.message}`, 'warn');
                await new Promise(r => setTimeout(r, 6000));
            }
        }

        if (card) card.removeAttribute('aria-busy');
        this._updateMissionBadge();
    }

    _handleMissionCompletion(data) {
        if (data.valid_pixel_percentage) {
            this.log(`Analysis Complete. Valid Pixels: ${data.valid_pixel_percentage}%`, 'ok');
        }

        const files = data.file_urls || data.files;
        if (!files || Object.keys(files).length === 0) {
            this.log('No output files returned.', 'warn');
            Toast.show('No output files returned', 'warn');
            return;
        }

        this.log('Mission finished. Layers loaded.', 'ok');
        Toast.show('Mission finished. Layers loaded.', 'ok');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // GEOTIFF RENDERING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _addGeoTiffLayer(url, name) {
        const priority = ['alteration_mask', 'iron_oxide_ratio', 'clay_hydroxyl_ratio', 'rgb_preview', 'rgb_true_color', 'pca_pc1'];

        if (!url.match(/\.tiff?$/i)) return;
        if (!priority.some(p => name.includes(p))) return;

        try {
            this.log(`Loading: ${name}...`, 'info');

            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();

            if (typeof parseGeoraster === 'undefined') {
                this.log('Georaster parser not available. Please include georaster library.', 'warn');
                return;
            }

            const georaster = await parseGeoraster(arrayBuffer);
            const isRgb = name.includes('rgb');
            const isMask = name.includes('mask');

            if (typeof GeoRasterLayer === 'undefined') {
                this.log('GeoRasterLayer not available. Please include georaster-layer-for-leaflet.', 'warn');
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

            if (!this.layerControl) {
                this.layerControl = L.control.layers(null, {}, { collapsed: true }).addTo(this.map);
            }

            this.layerControl.addOverlay(layer, name);
            this.generatedLayers.push(layer);

            if (isMask || isRgb) layer.addTo(this.map);
            if (this.generatedLayers.length === 1) {
                this.map.fitBounds(layer.getBounds());
            }

            this.log(`✓ Rendered ${name}`, 'ok');
            Toast.show(`Rendered ${name}`, 'ok', 2000);
        } catch (err) {
            LOG.error('GEOTIFF', `Error rendering ${name}`, { error: err.message });
            this.log(`Failed to render ${name}`, 'warn');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EXPORT & CLOSE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    exportCurrentScene() {
        const scene = this.selectedScene;
        if (!scene) {
            this.log('No scene selected for export', 'warn');
            Toast.show('No scene selected for export', 'warn');
            return;
        }

        const assetUrl = this._sceneAssetUrl(scene);
        if (!assetUrl) {
            Toast.show('The gateway did not provide an openable scene asset.', 'warn');
            return;
        }

        window.open(assetUrl, '_blank', 'noopener,noreferrer');
        Toast.show('Opened the provider scene asset in a new tab.', 'ok');
    }

    closeImg() {
        if (this.elements.imgPanel) this.elements.imgPanel.classList.remove('visible');
        this.activeMarkers.forEach(m => { if (m instanceof L.Marker) m.setOpacity(1); });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // ADD DATASET LAYER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async addDatasetLayer(datasetId, options = {}) {
        let dataset = null;
        for (const groupName in config.DATASETS) {
            const group = config.DATASETS[groupName];
            for (const key in group) {
                if (group[key].id === datasetId) { dataset = group[key]; break; }
            }
            if (dataset) break;
        }

        if (!dataset) {
            this.log(`Dataset ${datasetId} is not present in the configured provider registry.`, 'err');
            Toast.show(`Dataset ${datasetId} is not configured.`, 'bad');
            return null;
        }

        this.log(`Loading dataset: ${dataset.label}`, 'info');
        try {
            const bbox = [
                Number(this.elements.bboxW?.value),
                Number(this.elements.bboxS?.value),
                Number(this.elements.bboxE?.value),
                Number(this.elements.bboxN?.value),
            ];
            const [west, south, east, north] = bbox;
            if (!bbox.every(Number.isFinite) || west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) {
                throw new Error('Enter or draw a valid WGS84 bounding box before requesting provider data.');
            }

            if (dataset.category === 'Optical' || dataset.category === 'Radar' ||
                dataset.category === 'Optical Satellite' || dataset.id === 'sentinel_2a') {
                const response = await this.loadSatelliteData(
                    bbox,
                    this.elements.dateStart?.value,
                    this.elements.dateEnd?.value,
                    Number(this.elements.cloudCover?.value || 30),
                    datasetId
                );
                const features = response?.features;
                if (!Array.isArray(features) || features.length === 0) {
                    Toast.show(`No provider scenes were returned for ${dataset.label}.`, 'info');
                    return response;
                }
                Toast.show(`Loaded ${features.length} provider scenes from ${dataset.label}.`, 'ok');
                return response;
            }

            const endpoint = dataset.id === 'geological_maps'
                ? config.API_CONFIG.endpoints.geospatialGeological
                : dataset.id === 'boreholes'
                    ? config.API_CONFIG.endpoints.geospatialBorehole
                    : dataset.id === 'geophysics' || dataset.category === 'Geophysics'
                        ? config.API_CONFIG.endpoints.geospatialGeophysical
                        : null;
            if (!endpoint) throw new Error(`No live Gateway provider endpoint is configured for ${dataset.id}.`);

            const query = new URLSearchParams();
            bbox.forEach((coordinate) => query.append('bbox[]', String(coordinate)));
            query.set('dataset', dataset.id);
            const response = await this._apiRequest(`${endpoint}?${query.toString()}`);
            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway provider request failed.');
            }
            const data = response?.data ?? response;
            let layer;

            if (data?.type === 'Feature' || data?.type === 'FeatureCollection' || data?.type === 'geojson' || Array.isArray(data?.features)) {
                const geojson = data.type === 'geojson'
                    ? data.geojson ?? data.data
                    : data.type
                        ? data
                        : { type: 'FeatureCollection', features: data.features };
                if (!geojson || !['Feature', 'FeatureCollection'].includes(geojson.type)) {
                    throw new Error(`Provider response for ${datasetId} does not contain valid GeoJSON.`);
                }
                if (!geojson.features?.length && geojson.type === 'FeatureCollection') {
                    Toast.show(`No provider features were returned for ${dataset.label}.`, 'info');
                    return null;
                }
                layer = L.geoJSON(geojson, {
                    style: { color: '#22d3ee', weight: 2, fillColor: '#22d3ee', fillOpacity: 0.1 },
                });
            } else if (data?.type === 'tile' && typeof data.url === 'string') {
                if (!/^https:\/\//i.test(data.url) && !data.url.startsWith('/')) {
                    throw new Error('Provider tile URL must use HTTPS or a same-origin path.');
                }
                layer = L.tileLayer(data.url, { attribution: data.attribution || dataset.provider || dataset.label });
            } else if (data?.type === 'raster' && typeof data.url === 'string') {
                const bounds = data.bounds;
                if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) {
                    throw new Error('Provider raster response is missing valid [west, south, east, north] bounds.');
                }
                if (!/^https:\/\//i.test(data.url) && !data.url.startsWith('/')) {
                    throw new Error('Provider raster URL must use HTTPS or a same-origin path.');
                }
                layer = L.imageOverlay(data.url, [[bounds[1], bounds[0]], [bounds[3], bounds[2]]]);
            } else {
                throw new Error(`Provider response for ${datasetId} is not valid GeoJSON, tile, or raster data.`);
            }

            layer.addTo(this.map);
            this.datasetLayers[datasetId] = layer;
            this.layerControl?.addOverlay(layer, dataset.label);
            this.log(`Provider data loaded: ${dataset.label}`, 'ok');
            Toast.show(`Provider data loaded: ${dataset.label}`, 'ok');
            return layer;
        } catch (err) {
            this.log(`Failed to load provider data for ${datasetId}: ${err.message}`, 'err');
            Toast.show(`Provider data unavailable: ${err.message}`, 'bad');
            return null;
        }
    }

    removeDatasetLayer(datasetId) {
        if (this.datasetLayers[datasetId]) {
            this.map.removeLayer(this.datasetLayers[datasetId]);
            delete this.datasetLayers[datasetId];
            this.log(`Dataset layer removed: ${datasetId}`, 'info');
            Toast.show(`Dataset layer removed: ${datasetId}`, 'info');
            return true;
        }
        return false;
    }

    toggleDatasetLayer(datasetId) {
        if (this.datasetLayers[datasetId]) {
            this.removeDatasetLayer(datasetId);
            return false;
        } else {
            this.addDatasetLayer(datasetId);
            return true;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // LOAD SATELLITE DATA
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async loadSatelliteData(bbox, dateFrom, dateTo, cloudCover, dataset = 'sentinel_2a') {
        this.log(`Loading satellite data for ${dataset}...`, 'info');

        try {
            const response = await this._apiRequest(config.API_CONFIG.endpoints.stacSearch, {
                method: 'POST',
                body: JSON.stringify({
                    bbox: bbox,
                    datetime: dateFrom && dateTo ? `${dateFrom}/${dateTo}` : null,
                    collections: [this._getDatasetCollection(dataset)],
                    limit: 10,
                    query: { 'eo:cloud_cover': { lt: cloudCover } }
                })
            });

            if (response?.success === false || response?.error) {
                throw new Error(response.error?.message || response.error || 'Gateway satellite search failed.');
            }
            const result = response?.data ?? response;
            if (!Array.isArray(result?.features)) {
                throw new Error('Gateway satellite search returned no STAC feature collection.');
            }
            this.log(`Found ${result.features.length} satellite images`, 'ok');

            if (result.features.length) {
                const stacLayer = L.geoJSON(result.features, {
                    style: { color: '#22d3ee', weight: 2, fillColor: '#22d3ee', fillOpacity: 0.1 },
                    onEachFeature: (feature, layer) => {
                        const index = result.features.indexOf(feature);
                        layer.bindPopup(`
                            <b>${feature.properties.title || `Scene ${index + 1}`}</b><br>
                            Date: ${feature.properties.datetime?.split('T')[0] || 'Unknown'}<br>
                            Cloud Cover: ${feature.properties['eo:cloud_cover'] || 'N/A'}%
                        `);
                    }
                }).addTo(this.map);
                this.activeMarkers.push(stacLayer);
            }

            return result;
        } catch (err) {
            this.log(`Failed to load satellite data: ${err.message}`, 'err');
            Toast.show(`Failed to load satellite data: ${err.message}`, 'bad');
            throw err;
        }
    }

    _getDatasetCollection(datasetId) {
        for (const group of Object.values(config.DATASETS)) {
            for (const dataset of Object.values(group || {})) {
                if (dataset.id === datasetId) return dataset.collections?.[0] || dataset.id;
            }
        }
        return datasetId;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UTILITY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _adjustControlPosition() {
        const hud = document.querySelector('.map-hud');
        const container = document.querySelector('.leaflet-top.leaflet-right');
        if (hud && container) {
            const top = 12 + hud.offsetHeight + 8;
            container.style.setProperty('top', `${top}px`, 'important');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CLEANUP
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.isMounted = false;
        if (this.deviceLocationWatchId !== null) {
            navigator.geolocation?.clearWatch(this.deviceLocationWatchId);
            this.deviceLocationWatchId = null;
        }
        window.clearTimeout(this._liveLocationPressTimer);
        window.clearTimeout(this._liveLocationClickSuppressionTimer);
        this.voiceRecognition?.abort();
        this.voiceRecognition = null;
        this.voiceMediaRecorder?.stop?.();
        this.voiceMediaRecorder = null;
        this._closeLiveCamera({ restoreFocus: false });
        for (const file of this.composerState.selectedFiles) {
            const previewUrl = this.composerState.attachmentPreviewUrls.get(file);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        }
        this.composerState.selectedFiles = [];
        this.composerState.attachmentPreviewUrls = new WeakMap();
        this.composerState.attachmentSources = new WeakMap();
        for (const missionId in this.activeMissions) {
            this.activeMissions[missionId].polling = false;
        }
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];

        this.generatedLayers.forEach(l => this.map.removeLayer(l));
        this.generatedLayers = [];
        this.activeMarkers.forEach(m => this.map.removeLayer(m));
        this.activeMarkers = [];
        if (this.bboxLayer) { this.map.removeLayer(this.bboxLayer); this.bboxLayer = null; }
        if (this.geojsonLayer) { this.map.removeLayer(this.geojsonLayer); this.geojsonLayer = null; }
        if (this.deviceLocationLayer) { this.map.removeLayer(this.deviceLocationLayer); this.deviceLocationLayer = null; }
        if (this.map) { this.map.remove(); this.map = null; }

        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }
        this._composerResizeObserver?.disconnect();
        this._composerResizeObserver = null;

        this._stopTokenRefresh();

        LOG.info('DESTROY', 'Workspace destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INITIALIZATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let app = null;
document.addEventListener('DOMContentLoaded', async () => {
    console.log('[FSQ] DOM ready, initializing...');
    Telemetry.install();
    app = new FSQSpatialAgent();
});

Telemetry.instrumentClass(FSQSpatialAgent);

window.app = app;
window.geoApp = app;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FSQSpatialAgent, app };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━