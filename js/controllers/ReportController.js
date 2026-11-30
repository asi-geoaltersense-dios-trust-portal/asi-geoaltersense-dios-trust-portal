/**
 * @file ReportController.js
 * @description Provides Reportcontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module ReportController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Reportcontroller responsibility owned by this module.
 *
 * @exports
 * ReportController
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
import { LOG, Toast, escHtml } from '../core/Utils.js';

/**
 * @description Coordinates the ReportController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class ReportController {
    /**
     * Initialize the Report Controller
     * @param {Object} options - Configuration options
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.events = options.events || new FSQEventBus();

        // State
        this.state = {
            currentReport: null,
            reportHistory: [],
            isLoading: false,
            error: null,
        };

        // UI Elements
        this.elements = {
            reportsView: null,
            mapView: null,
            switchToMapBtn: null,
            console: null,
        };

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.report('Initializing ReportController...');
        this._cacheElements();
        this._setupEventListeners();
        LOG.report('ReportController initialized');
    }

    _cacheElements() {
        this.elements.reportsView = document.getElementById('reports-view');
        this.elements.mapView = document.getElementById('map-view');
        this.elements.switchToMapBtn = document.getElementById('switchToMapBtn');
        this.elements.console = document.getElementById('console');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        // Switch to map view
        if (this.elements.switchToMapBtn) {
            this.elements.switchToMapBtn.addEventListener('click', () => this.switchToMapView());
        }

        // Listen for report navigation from header
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href$=".html"]');
            if (link && link.href && !link.href.includes('account.arybit.co.ke') && !link.href.includes('pricing.arybit.co.ke')) {
                e.preventDefault();
                this.loadReport(link.href);
            }
        });

        // Listen for external events
        this.events.on('report:load', (data) => {
            this.loadReport(data.url, data.options);
        });

        this.events.on('report:close', () => {
            this.closeReport();
        });

        LOG.report('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // REPORT LOADING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Load and render a report from a URL
     * @param {string} url - Report URL
     * @param {Object} options - Loading options
     * @returns {Promise<Object>} Report data
     */
    async loadReport(url, options = {}) {
        if (this.state.isLoading) {
            Toast.show('A report is already loading...', 'warn');
            return;
        }

        this._log(`Loading report from: ${url}`, 'info');

        const reportsView = this.elements.reportsView;
        const mapView = this.elements.mapView;

        if (!reportsView || !mapView) {
            this._log('Report view containers not found', 'err');
            return;
        }

        this.state.isLoading = true;
        this.state.error = null;

        try {
            // Show loading state
            reportsView.innerHTML = `
                <div class="report-loading">
                    <div class="spinner"></div>
                    <p>Loading report...</p>
                </div>
            `;
            reportsView.style.display = 'block';
            mapView.style.display = 'none';

            // Fetch report
            const response = await fetch(url, {
                headers: {
                    'Accept': 'text/html',
                },
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const html = await response.text();

            // Parse HTML
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const mainContent = doc.querySelector('main') || doc.querySelector('body');

            if (!mainContent) {
                throw new Error('No main content found in report.');
            }

            // Sanitize content
            const sanitized = this._sanitizeContent(mainContent.innerHTML);

            // Process image paths
            const processed = this._processImagePaths(sanitized);

            // Render report
            reportsView.innerHTML = processed;
            const contextNotice = document.createElement('div');
            contextNotice.className = 'mercury-notice report-context-notice';
            contextNotice.setAttribute('role', 'note');
            contextNotice.textContent = [
                config.MERCURY_CONTEXT.externalReportNotice,
                config.MERCURY_CONTEXT.populationContextNotice,
                config.MERCURY_CONTEXT.meviNotice,
            ].join(' ');
            reportsView.prepend(contextNotice);

            // Store current report
            this.state.currentReport = {
                url,
                title: doc.querySelector('title')?.textContent || 'Report',
                loadedAt: new Date().toISOString(),
                sourceStatus: 'external_source_not_independently_verified',
            };

            // Add to history
            this.state.reportHistory.unshift(this.state.currentReport);

            // Show switch to map button
            if (this.elements.switchToMapBtn) {
                this.elements.switchToMapBtn.style.display = 'inline-flex';
            }

            this._log('Report loaded successfully', 'ok');
            Toast.show('Report loaded successfully', 'ok');

            this.events.emit('report:loaded', {
                url,
                report: this.state.currentReport,
                content: processed,
            });

            return {
                url,
                content: processed,
                report: this.state.currentReport,
            };

        } catch (err) {
            this.state.error = err.message;
            this._log(`Failed to load report: ${err.message}`, 'err');
            Toast.show(`Failed to load report: ${err.message}`, 'bad');

            reportsView.innerHTML = `
                <div class="report-error">
                    <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
                    <h3>Failed to Load Report</h3>
                    <p>${escHtml(err.message)}</p>
                    <button class="btn btn-secondary" onclick="window.reportController?.switchToMapView()">
                        Return to Map
                    </button>
                </div>
            `;

            this.events.emit('report:error', { error: err.message });
            throw err;

        } finally {
            this.state.isLoading = false;
        }
    }

    /**
     * Sanitize HTML content using DOMPurify
     * @param {string} html - Raw HTML content
     * @returns {string} Sanitized HTML
     */
    _sanitizeContent(html) {
        if (typeof DOMPurify !== 'undefined') {
            return DOMPurify.sanitize(html, {
                USE_PROFILES: { html: true },
                ADD_TAGS: ['iframe', 'video', 'audio', 'source', 'track'],
                ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'sandbox'],
                FORBID_TAGS: ['script', 'style', 'link'],
                FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
            });
        }

        // Fallback: basic sanitization
        LOG.warn('REPORT', 'DOMPurify not available, using basic sanitization');
        return html
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/on\w+="[^"]*"/gi, '')
            .replace(/on\w+='[^']*'/gi, '');
    }

    /**
     * Process image paths in report content
     * @param {string} html - HTML content
     * @returns {string} Processed HTML
     */
    _processImagePaths(html) {
        const temp = document.createElement('div');
        temp.innerHTML = html;

        // Fix image paths
        temp.querySelectorAll('img[src^="../"]').forEach(img => {
            const oldSrc = img.getAttribute('src');
            const newSrc = oldSrc.replace('../', '');
            img.setAttribute('src', newSrc);
        });

        // Fix relative paths
        temp.querySelectorAll('a[href^="../"]').forEach(a => {
            const oldHref = a.getAttribute('href');
            const newHref = oldHref.replace('../', '');
            a.setAttribute('href', newHref);
        });

        // Add target="_blank" to external links
        temp.querySelectorAll('a[href^="http"]').forEach(a => {
            if (!a.href.includes(window.location.hostname)) {
                a.setAttribute('target', '_blank');
                a.setAttribute('rel', 'noopener noreferrer');
            }
        });

        return temp.innerHTML;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // REPORT NAVIGATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Switch back to map view
     */
    switchToMapView() {
        const reportsView = this.elements.reportsView;
        const mapView = this.elements.mapView;

        if (reportsView) {
            reportsView.style.display = 'none';
            reportsView.innerHTML = '';
        }

        if (mapView) {
            mapView.style.display = 'flex';
        }

        if (this.elements.switchToMapBtn) {
            this.elements.switchToMapBtn.style.display = 'none';
        }

        this.state.currentReport = null;
        this._log('Returned to map view', 'info');
        this.events.emit('report:closed');
    }

    /**
     * Close the current report
     */
    closeReport() {
        this.switchToMapView();
        Toast.show('Report closed', 'info');
    }

    /**
     * Navigate to a report URL
     * @param {string} url - Report URL
     * @param {Object} options - Navigation options
     */
    navigateTo(url, options = {}) {
        if (options.openInNewTab) {
            window.open(url, '_blank', 'noopener,noreferrer');
        } else {
            this.loadReport(url);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // REPORT HISTORY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get report history
     * @returns {Array} Report history
     */
    getHistory() {
        return this.state.reportHistory;
    }

    /**
     * Clear report history
     */
    clearHistory() {
        this.state.reportHistory = [];
        this._log('Report history cleared', 'info');
        this.events.emit('report:history:cleared');
    }

    /**
     * Get current report
     * @returns {Object|null} Current report data
     */
    getCurrentReport() {
        return this.state.currentReport;
    }

    /**
     * Check if a report is currently loaded
     * @returns {boolean} True if a report is loaded
     */
    isReportLoaded() {
        return this.state.currentReport !== null && this.elements.reportsView?.style.display !== 'none';
    }

    /**
     * Check if a report is loading
     * @returns {boolean} True if loading
     */
    isLoading() {
        return this.state.isLoading;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CONTENT METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Set report content directly
     * @param {string} html - HTML content
     * @param {Object} options - Options
     */
    setContent(html, options = {}) {
        const reportsView = this.elements.reportsView;
        const mapView = this.elements.mapView;

        if (!reportsView || !mapView) return;

        const sanitized = this._sanitizeContent(html);
        reportsView.innerHTML = sanitized;
        reportsView.style.display = 'block';
        mapView.style.display = 'none';

        if (this.elements.switchToMapBtn) {
            this.elements.switchToMapBtn.style.display = 'inline-flex';
        }

        this.state.currentReport = {
            url: options.url || 'inline',
            title: options.title || 'Report',
            loadedAt: new Date().toISOString(),
        };

        this._log('Report content set', 'ok');
        this.events.emit('report:content:set', {
            content: sanitized,
            options,
        });
    }

    /**
     * Get current report content
     * @returns {string} Report HTML content
     */
    getContent() {
        return this.elements.reportsView?.innerHTML || '';
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HELPERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _log(msg, type = 'info') {
        const c = this.elements.console;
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

        while (c.children.length > 500) {
            c.removeChild(c.firstChild);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.closeReport();
        this.state.reportHistory = [];
        this.state.currentReport = null;
        this.state.isLoading = false;
        LOG.report('ReportController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(ReportController);
export default ReportController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
