/**
 * @file HealthController.js
 * @description Provides Healthcontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module HealthController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Healthcontroller responsibility owned by this module.
 *
 * @exports
 * HealthController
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
 * @description Coordinates the HealthController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class HealthController {
    /**
     * Initialize the Health Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();

        // Health state
        this.state = {
            status: 'unknown', // 'healthy', 'degraded', 'unhealthy', 'unknown'
            lastCheck: null,
            failures: 0,
            threshold: 5,
            open: false,
            lastFailure: null,
            resetMs: 60000,
            details: {},
            services: {},
            uptime: 0,
            startTime: Date.now(),
        };

        // Service health statuses
        this.serviceStatus = {
            api: { status: 'unknown', lastCheck: null, latency: 0 },
            stac: { status: 'unknown', lastCheck: null, latency: 0 },
            usgs: { status: 'unknown', lastCheck: null, latency: 0 },
            ai: { status: 'unknown', lastCheck: null, latency: 0 },
            eikg: { status: 'unknown', lastCheck: null, latency: 0 },
            database: { status: 'unknown', lastCheck: null, latency: 0 },
        };

        // UI Elements
        this.elements = {
            statusPulse: null,
            liveText: null,
            apiStatus: null,
            apiStatusText: null,
            apiOrb: null,
            ollamaOrb: null,
            geoOrb: null,
            statusStack: null,
        };

        // Health check interval
        this._intervalId = null;
        this._isRunning = false;

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.health('Initializing HealthController...');
        this._cacheElements();
        this._setupEventListeners();
        this._startHealthChecks();
        LOG.health('HealthController initialized');
    }

    _cacheElements() {
        this.elements.statusPulse = document.getElementById('statusPulse');
        this.elements.liveText = document.getElementById('liveText');
        this.elements.apiStatus = document.getElementById('apiStatus');
        this.elements.apiStatusText = document.getElementById('apiStatusText');
        this.elements.apiOrb = document.getElementById('apiOrb');
        this.elements.ollamaOrb = document.getElementById('ollamaOrb');
        this.elements.geoOrb = document.getElementById('geoOrb');
        this.elements.statusStack = document.getElementById('statusStack');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Listen for auth changes
        this.events.on('auth:login:complete', () => {
            this._checkHealth();
        });

        this.events.on('auth:logout:complete', () => {
            this._updateSystemStatus(false, 'Unauthenticated');
        });

        // Listen for mission events that may affect health
        this.events.on('mission:started', () => {
            // Check health more frequently during missions
            this._setCheckInterval(30000);
        });

        this.events.on('mission:completed', () => {
            this._setCheckInterval(60000);
        });

        this.events.on('mission:failed', () => {
            this._checkHealth();
        });

        LOG.health('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HEALTH CHECKS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _startHealthChecks() {
        if (this._isRunning) return;

        // Initial check after a delay
        setTimeout(() => this._checkHealth(), 1000);

        // Regular interval
        this._setCheckInterval(60000);
        this._isRunning = true;

        LOG.health('Health checks started');
    }

    _setCheckInterval(ms) {
        if (this._intervalId) {
            clearInterval(this._intervalId);
        }
        this._intervalId = setInterval(() => this._checkHealth(), ms);
    }

    /**
     * Perform a health check
     * @returns {Promise<Object>} Health status
     */
    async _checkHealth() {
        LOG.health('Checking system health...');

        const startTime = performance.now();
        let overallHealthy = false;
        let details = {};

        try {
            // Check API health
            const apiHealth = await this._checkApiHealth();

            // Check STAC health
            const stacHealth = await this._checkStacHealth();

            // Check USGS health
            const usgsHealth = await this._checkUsgsHealth();

            // Check AI health
            const aiHealth = await this._checkAiHealth();

            // Check EIKG health
            const eikgHealth = await this._checkEikgHealth();

            // Aggregate results
            details = {
                api: apiHealth,
                stac: stacHealth,
                usgs: usgsHealth,
                ai: aiHealth,
                eikg: eikgHealth,
            };

            // Determine overall health
            const criticalServices = ['api', 'ai'];
            const criticalHealthy = criticalServices.every(s => details[s]?.healthy !== false);
            const allHealthy = Object.values(details).every(s => s?.healthy !== false);

            overallHealthy = criticalHealthy && allHealthy;

            if (overallHealthy) {
                this.state.failures = 0;
                if (this.state.open) {
                    this.state.open = false;
                    LOG.health('Circuit breaker closed - health restored');
                }
            } else {
                this.state.failures++;
                if (this.state.failures >= this.state.threshold) {
                    this.state.open = true;
                    this.state.lastFailure = Date.now();
                    LOG.warn('HEALTH', 'Circuit breaker opened');
                }
            }

            this.state.status = overallHealthy ? 'healthy' : 'degraded';
            this.state.details = details;
            this.state.lastCheck = new Date().toISOString();
            this.state.uptime = Date.now() - this.state.startTime;

            // Update UI
            this._updateSystemStatus(overallHealthy);
            this._updateServiceStatus(details);
            this._updateStatusCards(details);

            // Emit health event
            this.events.emit('health:check', {
                healthy: overallHealthy,
                status: this.state.status,
                details: details,
                timestamp: this.state.lastCheck,
            });

            LOG.health('Health check complete', {
                healthy: overallHealthy,
                failures: this.state.failures,
                circuitOpen: this.state.open,
            });

            return { healthy: overallHealthy, details };

        } catch (err) {
            LOG.error('HEALTH', 'Health check failed', { error: err.message });
            this.state.failures++;
            this.state.status = 'unhealthy';
            this.state.lastCheck = new Date().toISOString();

            this._updateSystemStatus(false);
            this.events.emit('health:error', { error: err.message });

            throw err;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SERVICE CHECKS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _checkApiHealth() {
        try {
            const start = performance.now();
            const response = await this._makeHealthRequest('/health');
            const latency = Math.round(performance.now() - start);

            const healthy = response?.status === 'healthy' || response?.status === 'ok';

            this.serviceStatus.api = {
                status: healthy ? 'healthy' : 'degraded',
                lastCheck: new Date().toISOString(),
                latency,
                details: response,
            };

            return { healthy, latency, details: response };
        } catch (err) {
            this.serviceStatus.api = {
                status: 'unhealthy',
                lastCheck: new Date().toISOString(),
                latency: 0,
                error: err.message,
            };
            return { healthy: false, error: err.message };
        }
    }

    async _checkStacHealth() {
        try {
            const start = performance.now();
            const response = await this._makeHealthRequest('/stac/health');
            const latency = Math.round(performance.now() - start);

            const healthy = response?.status === 'healthy' || response?.status === 'ok';

            this.serviceStatus.stac = {
                status: healthy ? 'healthy' : 'degraded',
                lastCheck: new Date().toISOString(),
                latency,
                details: response,
            };

            return { healthy, latency, details: response };
        } catch (err) {
            this.serviceStatus.stac = {
                status: 'unhealthy',
                lastCheck: new Date().toISOString(),
                latency: 0,
                error: err.message,
            };
            return { healthy: false, error: err.message };
        }
    }

    async _checkUsgsHealth() {
        try {
            const start = performance.now();
            const response = await this._makeHealthRequest('/usgs/health');
            const latency = Math.round(performance.now() - start);

            const healthy = response?.status === 'healthy' || response?.status === 'ok';

            this.serviceStatus.usgs = {
                status: healthy ? 'healthy' : 'degraded',
                lastCheck: new Date().toISOString(),
                latency,
                details: response,
            };

            return { healthy, latency, details: response };
        } catch (err) {
            this.serviceStatus.usgs = {
                status: 'unhealthy',
                lastCheck: new Date().toISOString(),
                latency: 0,
                error: err.message,
            };
            return { healthy: false, error: err.message };
        }
    }

    async _checkAiHealth() {
        try {
            const start = performance.now();
            const response = await this._makeHealthRequest('/ai/health');
            const latency = Math.round(performance.now() - start);

            const healthy = response?.status === 'healthy' || response?.status === 'ok';

            this.serviceStatus.ai = {
                status: healthy ? 'healthy' : 'degraded',
                lastCheck: new Date().toISOString(),
                latency,
                details: response,
            };

            return { healthy, latency, details: response };
        } catch (err) {
            this.serviceStatus.ai = {
                status: 'unhealthy',
                lastCheck: new Date().toISOString(),
                latency: 0,
                error: err.message,
            };
            return { healthy: false, error: err.message };
        }
    }

    async _checkEikgHealth() {
        try {
            const start = performance.now();
            const response = await this._makeHealthRequest('/eikg/health');
            const latency = Math.round(performance.now() - start);

            const healthy = response?.status === 'healthy' || response?.status === 'ok';

            this.serviceStatus.eikg = {
                status: healthy ? 'healthy' : 'degraded',
                lastCheck: new Date().toISOString(),
                latency,
                details: response,
            };

            return { healthy, latency, details: response };
        } catch (err) {
            this.serviceStatus.eikg = {
                status: 'unhealthy',
                lastCheck: new Date().toISOString(),
                latency: 0,
                error: err.message,
            };
            return { healthy: false, error: err.message };
        }
    }

    async _makeHealthRequest(endpoint) {
        if (!this.api) {
            // Fallback to fetch
            const url = `${config.API_CONFIG.baseUrl}${endpoint}`;
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                },
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return response.json();
        }

        return this.api.get(endpoint, { _skipAuth: true });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI UPDATES
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _updateSystemStatus(healthy, message) {
        const state = healthy ? '' : 'offline';
        const statusText = healthy ? 'GeoAlterSense · AARAB Active' : (message || 'System Offline');

        if (this.elements.statusPulse) {
            this.elements.statusPulse.dataset.state = state;
        }

        if (this.elements.liveText) {
            this.elements.liveText.textContent = statusText;
            this.elements.liveText.className = `status-label ${healthy ? 'status-busy' : 'status-idle'}`;
        }

        if (this.elements.apiStatus) {
            this.elements.apiStatus.dataset.state = healthy ? 'ok' : 'bad';
        }

        if (this.elements.apiStatusText) {
            this.elements.apiStatusText.textContent = healthy ? 'Connected' : 'Offline';
        }

        // Update status orbs
        const orbState = healthy ? 'ok' : 'bad';
        if (this.elements.apiOrb) this.elements.apiOrb.dataset.state = orbState;
        if (this.elements.ollamaOrb) this.elements.ollamaOrb.dataset.state = orbState;
        if (this.elements.geoOrb) this.elements.geoOrb.dataset.state = orbState;
    }

    _updateServiceStatus(details) {
        // Update service-specific status indicators
        for (const [service, status] of Object.entries(details)) {
            const orbMap = {
                api: this.elements.apiOrb,
                ai: this.elements.ollamaOrb,
                stac: this.elements.geoOrb,
            };

            const orb = orbMap[service];
            if (orb) {
                orb.dataset.state = status?.healthy ? 'ok' : 'bad';
                orb.title = `${service}: ${status?.healthy ? 'Healthy' : 'Degraded'}`;
            }
        }
    }

    _updateStatusCards(details) {
        const container = this.elements.statusStack;
        if (!container) return;

        const cards = container.querySelectorAll('.status-card');
        const statusMap = {
            'USGS M2M': 'usgs',
            'STAC Catalog': 'stac',
            'AI Gateway': 'ai',
            'EIKG Graph': 'eikg',
        };

        cards.forEach(card => {
            const nameEl = card.querySelector('.status-name');
            if (!nameEl) return;

            const name = nameEl.textContent.trim();
            const serviceKey = statusMap[name];
            if (!serviceKey) return;

            const status = details[serviceKey];
            if (!status) return;

            const chip = card.querySelector('.status-chip');
            const orb = card.querySelector('.status-orb');
            const detailEl = card.querySelector('.status-detail');

            if (status.healthy) {
                chip.dataset.state = 'ok';
                chip.textContent = 'Online';
                orb.dataset.state = 'ok';
                if (detailEl) detailEl.textContent = status.latency ? `${status.latency}ms` : 'Connected';
            } else {
                chip.dataset.state = 'bad';
                chip.textContent = 'Offline';
                orb.dataset.state = 'bad';
                if (detailEl) detailEl.textContent = status.error || 'Unavailable';
            }
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CIRCUIT BREAKER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Check if circuit breaker is open
     * @returns {boolean} True if circuit is open
     */
    isCircuitOpen() {
        if (!this.state.open) return false;

        // Check if enough time has passed to try again
        if (Date.now() - this.state.lastFailure > this.state.resetMs) {
            LOG.health('Circuit breaker half-open - attempting recovery');
            this.state.open = false;
            this.state.failures = this.state.threshold - 1;
            return false;
        }

        return true;
    }

    /**
     * Get current health status
     * @returns {Object} Health status object
     */
    getHealth() {
        return {
            status: this.state.status,
            healthy: this.state.status === 'healthy',
            circuitOpen: this.state.open,
            failures: this.state.failures,
            lastCheck: this.state.lastCheck,
            uptime: this.state.uptime,
            details: this.state.details,
            services: this.serviceStatus,
        };
    }

    /**
     * Get service status for a specific service
     * @param {string} service - Service name
     * @returns {Object} Service status
     */
    getServiceStatus(service) {
        return this.serviceStatus[service] || null;
    }

    /**
     * Check if a specific service is healthy
     * @param {string} service - Service name
     * @returns {boolean} True if service is healthy
     */
    isServiceHealthy(service) {
        const status = this.serviceStatus[service];
        return status ? status.status === 'healthy' : false;
    }

    /**
     * Get system uptime
     * @returns {Object} Uptime in milliseconds and formatted
     */
    getUptime() {
        const uptime = Date.now() - this.state.startTime;
        const seconds = Math.floor(uptime / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        return {
            ms: uptime,
            seconds,
            minutes,
            hours,
            days,
            formatted: days > 0 ? 
                `${days}d ${hours % 24}h` :
                `${hours % 24}h ${minutes % 60}m`,
        };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PUBLIC METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Manually trigger a health check
     * @returns {Promise<Object>} Health status
     */
    async checkNow() {
        return this._checkHealth();
    }

    /**
     * Reset the circuit breaker
     */
    resetCircuit() {
        this.state.open = false;
        this.state.failures = 0;
        this.state.lastFailure = null;
        LOG.health('Circuit breaker manually reset');
        this.events.emit('health:circuit:reset');
    }

    /**
     * Set the failure threshold
     * @param {number} threshold - Number of failures before circuit opens
     */
    setThreshold(threshold) {
        this.state.threshold = Math.max(1, threshold);
        LOG.health('Health threshold updated', { threshold: this.state.threshold });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        if (this._intervalId) {
            clearInterval(this._intervalId);
            this._intervalId = null;
        }

        this._isRunning = false;
        this.events.off('health:check');
        this.events.off('health:error');

        LOG.health('HealthController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(HealthController);
export default HealthController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
