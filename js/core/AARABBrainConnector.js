/**
 * @file AARABBrainConnector.js
 * @description Provides Aarabbrainconnector behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module AARABBrainConnector
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Aarabbrainconnector responsibility owned by this module.
 *
 * @exports
 * brainConnector
 *
 * @dependencies
 * - ./FSQConfig.js
 * - ./Telemetry.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { config } from './FSQConfig.js';
import { Telemetry } from './Telemetry.js';

class AARABBrainConnector {
    constructor() {
        this.profile = config.API_CONFIG.aarabBrain?.profile || 'omnis';
        this.vertical = config.API_CONFIG.aarabBrain?.vertical || 'geospatial';
        this.endpoint = config.API_CONFIG.endpoints.aarabBrainProcess;
        this.proxyUrl = config.API_CONFIG.baseUrl;
        this.request = null;
        this.metrics = {
            decisions: 0,
            successes: 0,
            failures: 0,
        };
    }

    configure(options = {}) {
        if (options.profile) this.profile = String(options.profile).toLowerCase();
        if (options.vertical) this.vertical = String(options.vertical).toLowerCase();
        if (options.endpoint) this.endpoint = options.endpoint;
        if (options.proxyUrl) this.proxyUrl = String(options.proxyUrl).replace(/\/$/, '');
        if (typeof options.request === 'function') this.request = options.request;
    }

    setProfile(profile) {
        this.profile = String(profile || 'omnis').toLowerCase();
    }

    clearCache() {
        return true;
    }

    getMetrics() {
        return { ...this.metrics };
    }

    async decide(payload = {}, profile = this.profile) {
        this.metrics.decisions++;
        if (!payload.dom_snapshot || typeof payload.dom_snapshot !== 'object') {
            throw new TypeError('A structured GeoAlterSense snapshot is required for AARAB decisions.');
        }

        const body = {
            profile,
            prompt: payload.prompt || payload.goal || payload.task || 'Analyze the live GeoAlterSense map and start a rectangular AOI selection.',
            dom_snapshot: payload.dom_snapshot,
            action_history: payload.action_history || [],
            project_id: payload.project_id || null,
            code_id: payload.code_id || null,
            workstream_id: payload.workstream_id || null,
            visual_context: payload.visual_context || null,
        };

        const token = typeof window !== 'undefined'
            ? window.__AARAB_TOKEN || window.AARAB_ACCESS_TOKEN || window.ARYBIT_ACCESS_TOKEN
            : null;

        const headers = {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
        };
        if (typeof token === 'string' && token.length > 10) {
            headers.Authorization = `Bearer ${token}`;
        }

        try {
            const endpoint = `${this.endpoint}?profile=${encodeURIComponent(profile)}&vertical=${encodeURIComponent(this.vertical)}`;
            let result;

            if (this.request) {
                result = await this.request(endpoint, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(body),
                    signal: payload.signal,
                });
            } else {
                const response = await fetch(`${this.proxyUrl}${endpoint}`, {
                    method: 'POST',
                    headers,
                    credentials: 'include',
                    body: JSON.stringify(body),
                    signal: payload.signal,
                });
                if (!response.ok) throw new Error(`Brain request failed with HTTP ${response.status}`);
                result = await response.json();
            }

            if (result?.success === false || result?.error) {
                const message = typeof result.error === 'string' ? result.error : result.error?.message;
                throw new Error(message || 'Brain request failed.');
            }

            if (result?.data && (Array.isArray(result.data.instructions) || Array.isArray(result.data.actions))) {
                result = result.data;
            }

            if (!Array.isArray(result?.instructions) && !Array.isArray(result?.actions)) {
                throw new Error('Brain response did not contain instructions.');
            }

            this.metrics.successes++;
            return result;
        } catch (error) {
            this.metrics.failures++;
            throw error;
        }
    }

    executeCodingAction(action, params = {}) {
        return Promise.resolve({ success: false, action, params, message: 'Coding actions are disabled for GeoAlterSense.' });
    }
}

Telemetry.instrumentClass(AARABBrainConnector);

export const brainConnector = new AARABBrainConnector();
export default brainConnector;
