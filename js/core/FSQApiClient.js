/**
 * @file FSQApiClient.js
 * @description Provides Fsqapiclient behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module FSQApiClient
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Fsqapiclient responsibility owned by this module.
 *
 * @exports
 * FSQApiClient
 *
 * @dependencies
 * - ./Telemetry.js
 * - ./FSQConfig.js
 * - ./FSQEventBus.js
 * - ./Utils.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from './Telemetry.js';
import { config } from './FSQConfig.js';
import { FSQEventBus } from './FSQEventBus.js';
import { LOG, HTTP_STATUS } from './Utils.js';

/**
 * @description Coordinates the FSQApiClient browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class FSQApiClient {
    /**
     * Initialize the API Client
     * @param {Object} options - Configuration options
     * @param {string} options.baseUrl - Base URL for API requests
     * @param {number} options.timeout - Request timeout in milliseconds
     * @param {number} options.retryAttempts - Number of retry attempts
     * @param {number} options.retryDelay - Base retry delay in milliseconds
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.baseUrl = options.baseUrl || config.API_CONFIG.baseUrl || '';
        this.timeout = options.timeout || config.API_CONFIG.timeout || 30000;
        this.retryAttempts = options.retryAttempts || config.API_CONFIG.retryAttempts || 3;
        this.retryDelay = options.retryDelay || config.API_CONFIG.retryDelay || 1000;
        this.events = options.events || new FSQEventBus();

        // State
        this._token = null;
        this._refreshToken = null;
        this._csrfToken = null;
        this._isRefreshing = false;
        this._pendingRequests = [];
        this._circuitOpen = false;
        this._failures = 0;
        this._failureThreshold = 5;
        this._resetTimeout = 60000;
        this._lastFailure = null;
        this._refreshCooldown = 0;

        // Interceptors
        this._requestInterceptors = [];
        this._responseInterceptors = [];
        this._errorInterceptors = [];

        // Initialize from config
        this._token = config.bearerToken || null;
        this._refreshToken = config.refreshToken || null;
        this._csrfToken = config.csrfToken || null;

        LOG.http('API Client initialized', {
            baseUrl: this.baseUrl,
            timeout: this.timeout,
            retryAttempts: this.retryAttempts,
        });

        // Add a default error interceptor for user-friendly toasts
        this.addErrorInterceptor((error) => {
            LOG.error('API_CLIENT', 'API Request Error', { error: error.message, status: error.status, data: error.data });
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INTERCEPTORS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Add a request interceptor
     * @param {Function} interceptor - (config) => config | Promise<config>
     * @returns {number} Interceptor ID for removal
     */
    addRequestInterceptor(interceptor) {
        this._requestInterceptors.push(interceptor);
        return this._requestInterceptors.length - 1;
    }

    /**
     * Add a response interceptor
     * @param {Function} interceptor - (response) => response | Promise<response>
     * @returns {number} Interceptor ID for removal
     */
    addResponseInterceptor(interceptor) {
        this._responseInterceptors.push(interceptor);
        return this._responseInterceptors.length - 1;
    }

    /**
     * Add an error interceptor
     * @param {Function} interceptor - (error) => any | Promise<any>
     * @returns {number} Interceptor ID for removal
     */
    addErrorInterceptor(interceptor) {
        this._errorInterceptors.push(interceptor);
        return this._errorInterceptors.length - 1;
    }

    /**
     * Remove an interceptor
     * @param {string} type - 'request', 'response', or 'error'
     * @param {number} id - Interceptor ID
     */
    removeInterceptor(type, id) {
        const map = {
            request: '_requestInterceptors',
            response: '_responseInterceptors',
            error: '_errorInterceptors',
        };
        const key = map[type];
        if (key && this[key][id] !== undefined) {
            this[key][id] = null;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HEADERS - FIXED
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get standard request headers, including auth if available.
     * @returns {Object} Headers object
     */
    _getHeaders() {
        // Start with base headers
        const headers = { ...config.API_CONFIG.headers };

        // PRIMARY: prefer config.getAuthHeaders() if available
        try {
            if (typeof config !== 'undefined' && typeof config.getAuthHeaders === 'function') {
                const authHeaders = config.getAuthHeaders(true) || {};
                Object.assign(headers, authHeaders);
                LOG.debug('HTTP', 'Headers merged from config.getAuthHeaders()', {
                    hasAuth: !!authHeaders['Authorization'],
                    hasApiKey: !!authHeaders['X-API-Key'],
                });
            }
        } catch (e) {
            LOG.warn('HTTP', 'Failed to get auth headers from config', { error: e.message });
        }

        // Ensure we have an Authorization header by checking multiple token sources
        const hasAuth = headers['Authorization'] && String(headers['Authorization']).startsWith('Bearer ');
        if (!hasAuth) {
            let token = null;

            // 1) config.bearerToken
            try {
                if (config && config.bearerToken && typeof config.bearerToken === 'string' && config.bearerToken.length > 10) {
                    token = config.bearerToken;
                }
            } catch (e) { /* ignore */ }

            // 2) window-scoped fallbacks
            if (!token && typeof window !== 'undefined') {
                token = window.__AARAB_TOKEN || window.AARAB_ACCESS_TOKEN || window.ARYBIT_ACCESS_TOKEN || null;
            }

            // 3) storage fallbacks
            if (!token) {
                try {
                    token = localStorage.getItem('aarab_access_token') || sessionStorage.getItem('aarab_access_token') || null;
                } catch (e) {
                    // Storage may be blocked (tracking prevention); ignore
                }
            }

            if (token && typeof token === 'string' && token.length > 10) {
                headers['Authorization'] = `Bearer ${token}`;
                LOG.debug('HTTP', 'Added Bearer token to headers', { tokenLength: token.length });
            } else {
                LOG.debug('HTTP', 'No token available from config/window/storage');
            }
        }

        // Add CSRF token if present
        try {
            const csrfToken = this._csrfToken || config.csrfToken || (typeof config._readCsrfToken === 'function' ? config._readCsrfToken() : null);
            if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;
        } catch (e) { /* ignore */ }

        // Add identifying headers to help bypass bot protections
        try {
            headers['User-Agent'] = headers['User-Agent'] || `GeoAlterSense/${config.VERSION || '2.1.0'} (https://asi-geoaltersense-dios-trust-portal.arybit.co.ke)`;
        } catch (e) {
            headers['User-Agent'] = `GeoAlterSense/2.1.0 (https://asi-geoaltersense-dios-trust-portal.arybit.co.ke)`;
        }
        headers['X-Arybit-Service'] = headers['X-Arybit-Service'] || 'geoaltersense';
        headers['X-Arybit-API'] = headers['X-Arybit-API'] || 'true';

        // ⭐ CRITICAL: Remove X-Requested-With to avoid unnecessary preflight
        delete headers['X-Requested-With'];

        return headers;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CIRCUIT BREAKER
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Check if circuit breaker is open
     * @returns {boolean} True if circuit is open
     */
    isCircuitOpen() {
        if (!this._circuitOpen) return false;

        // Check if enough time has passed to try again
        if (Date.now() - this._lastFailure > this._resetTimeout) {
            LOG.http('Circuit breaker half-open - attempting recovery');
            this._circuitOpen = false;
            this._failures = this._failureThreshold - 1;
            return false;
        }

        return true;
    }

    /**
     * Record a failure for circuit breaker
     */
    _recordFailure() {
        this._failures++;
        if (this._failures >= this._failureThreshold) {
            this._circuitOpen = true;
            this._lastFailure = Date.now();
            LOG.warn('HTTP', 'Circuit breaker opened');
            this.events.emit('api:circuit:open');
        }
    }

    /**
     * Reset circuit breaker
     */
    resetCircuit() {
        this._circuitOpen = false;
        this._failures = 0;
        this._lastFailure = null;
        LOG.http('Circuit breaker reset');
        this.events.emit('api:circuit:reset');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // AUTHENTICATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Refresh the authentication token
     * @returns {Promise<boolean>} True if refresh was successful
     */
    async refreshToken() {
        if (this._isRefreshing) {
            LOG.auth('Refresh already in progress, waiting...');
            return new Promise((resolve, reject) => {
                const waitStart = Date.now();
                const checkDone = () => {
                    if (!this._isRefreshing) {
                        resolve(this.getToken() !== null);
                    } else if (Date.now() - waitStart > 10000) {
                        this._isRefreshing = false;
                        reject(new Error("Token refresh timed out."));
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

        this._isRefreshing = true;
        LOG.auth('Attempting to refresh token via /auth/refresh endpoint...');

        try {
            const refreshToken = (typeof config !== 'undefined' && config.refreshToken)
                || (typeof localStorage !== 'undefined' && localStorage.getItem('aarab_refresh_token'))
                || (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('aarab_refresh_token'))
                || null;

            const response = await this.request(config.API_CONFIG.endpoints.refresh, {
                method: 'POST',
                baseUrl: config.AUTH_API_BASE,
                skipAuth: true,
                _skipRetry: true,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
            });

            const newToken = response.data?.access_token || response.access_token || response.token;
            if (newToken) {
                this.setToken(newToken);
                this._refreshCooldown = 0;
                LOG.auth('Token refreshed successfully via endpoint.');
                this.events.emit('auth:token:refreshed', { token: newToken });
                return true;
            }

            LOG.warn('AUTH', 'Token refresh endpoint did not return a new token.', { response });
            return false;
        } catch (err) {
            LOG.error('AUTH', 'Token refresh request failed.', { error: err.message });
            this._refreshCooldown = Date.now() + (config.API_CONFIG.refreshTokenCooldown || 30000);
            this.clearToken();
            this.events.emit('auth:expired');
            return false;
        } finally {
            this._isRefreshing = false;
        }
    }

    /**
     * Set the authentication token
     * @param {string} token - Bearer token
     * @param {string} refreshToken - Refresh token
     */
    setToken(token, refreshToken = null) {
        this._token = token;
        if (refreshToken) {
            this._refreshToken = refreshToken;
        }
        config.setBearerToken(token);
        if (refreshToken) {
            config.setRefreshToken(refreshToken);
        }
        LOG.auth('Token updated');
    }

    /**
     * Clear the authentication token
     */
    clearToken() {
        this._token = null;
        this._refreshToken = null;
        config.setBearerToken(null);
        config.setRefreshToken(null);
        LOG.auth('Tokens cleared');
    }

    /**
     * Get the current authentication token
     * @returns {string|null} The token or null
     */
    getToken() {
        return this._token || config.bearerToken || null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // REQUEST EXECUTION - FIXED
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Make an HTTP request
     * @param {string} url - Request URL (relative or absolute)
     * @param {Object} options - Request options (method, data, params, headers, etc.)
     * @returns {Promise<any>} Response data
     */
    async request(url, options = {}) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        // Determine if this is an auth-related endpoint
        const isRefreshEndpoint = url === config.API_CONFIG.endpoints.refresh ||
                                  url?.includes?.('/auth/refresh');
        const isAuthEndpoint = options.baseUrl === config.AUTH_API_BASE ||
                               options.baseUrl?.includes?.('/authenticate');

        // Build headers
        let headers;

        if (options.skipAuth || isRefreshEndpoint || isAuthEndpoint) {
            // For skipAuth: Start with clean base headers (no auth)
            headers = { ...config.API_CONFIG.headers };
            delete headers['Authorization'];
            delete headers['X-API-Key'];
            delete headers['X-Access-Token'];

            // Merge custom headers if provided
            if (options.headers) {
                headers = { ...headers, ...options.headers };
                delete headers['Authorization'];
                delete headers['X-API-Key'];
                delete headers['X-Access-Token'];
            }
        } else {
            // ⭐ Normal flow: get headers including auth
            headers = { ...this._getHeaders(), ...(options.headers || {}) };

            // ⭐ Verify Authorization header is present
            if (!headers['Authorization']) {
                LOG.warn('AUTH', '⚠️ No Authorization header in request!', { url });
                // One more attempt to add token directly
                const token = this.getToken();
                if (token) {
                    headers['Authorization'] = `Bearer ${token}`;
                    LOG.debug('AUTH', 'Added Authorization header directly', { url });
                }
            }
        }

        // ⭐ CRITICAL: Remove X-Requested-With to avoid preflight
        delete headers['X-Requested-With'];

        const fetchOptions = {
            ...options,
            headers,
            credentials: 'include',
            signal: this._combineSignals(options.signal, controller.signal),
        };

        // Remove skipAuth from options to avoid confusion
        delete fetchOptions.skipAuth;

        // Circuit breaker check
        if (this.isCircuitOpen()) {
            throw new Error('Circuit breaker open — service temporarily unavailable');
        }

        // Handle URL construction with custom base URL
        const baseUrl = options.baseUrl || this.baseUrl;
        let fullUrl;
        if (url.startsWith('http://') || url.startsWith('https')) {
            fullUrl = url;
        } else {
            fullUrl = `${baseUrl}${url}`;
        }

        const method = (options.method || 'GET').toUpperCase();
        const t0 = performance.now();

        // Skip logging for refresh attempts to reduce noise
        if (!isRefreshEndpoint) {
            LOG.http(`→ ${method} ${url}`, {
                attempt: options._attempt || 0,
                skipAuth: options.skipAuth || false,
                hasAuthHeader: !!headers['Authorization'],
            });
        }

        try {
            clearTimeout(timeoutId);
            const response = await fetch(fullUrl, fetchOptions);
            const dur = Math.round(performance.now() - t0);

            if (!isRefreshEndpoint) {
                LOG.http(`← ${method} ${url}`, { status: response.status, durationMs: dur });
            }

            if (!response.ok) {
                let errorData;
                try {
                    errorData = await response.json();
                } catch (e) {
                    errorData = {};
                }
                const msg = errorData.message || errorData.error || `HTTP ${response.status}`;

                // Only attempt token refresh on 401 if:
                // 1. NOT skipAuth
                // 2. NOT a refresh endpoint
                // 3. NOT an auth-service call
                // 4. NOT already retried
                if (response.status === HTTP_STATUS.UNAUTHORIZED && !options.skipAuth && !isRefreshEndpoint && !isAuthEndpoint && !options._skipRetry && (options._attempt || 0) < 1) {
                    LOG.auth('Received 401, attempting token refresh...');
                    const refreshed = await this.refreshToken();
                    if (refreshed) {
                        LOG.auth('Token refreshed, retrying original request');
                        const retryOptions = { ...options, _skipRetry: true, _attempt: (options._attempt || 0) + 1 };
                        const retryHeaders = { ...this._getHeaders(), ...(retryOptions.headers || {}) };
                        try {
                            const retryResponse = await fetch(fullUrl, {
                                ...retryOptions,
                                headers: retryHeaders,
                                credentials: 'include',
                            });
                            if (!retryResponse.ok) {
                                const errData = await retryResponse.json().catch(() => ({}));
                                this.clearToken();
                                this.events.emit('auth:expired');
                                throw new Error(errData.message || `HTTP ${retryResponse.status} after refresh`);
                            }
                            return retryResponse.json();
                        } catch (retryErr) {
                            this.clearToken();
                            this.events.emit('auth:expired');
                            throw retryErr;
                        }
                    } else {
                        this.clearToken();
                        this.events.emit('auth:expired');
                        throw new Error('Session expired - please log in again');
                    }
                }

                if (response.status >= 500) {
                    this._recordFailure();
                }

                const error = new Error(msg);
                error.status = response.status;
                throw error;
            }

            this.resetCircuit();
            return response.json();

        } catch (err) {
            clearTimeout(timeoutId);
            if (err.name === 'AbortError') {
                if (!options.signal || !options.signal.aborted) {
                    throw new Error('Request timeout');
                }
                throw err;
            }

            if (!isRefreshEndpoint) {
                LOG.error('HTTP', `${method} ${url} failed`, { error: err.message });
            }

            const sessionExpired = err.message?.includes('Session expired') || err.message?.includes('after refresh');
            if (options._retry !== undefined && options._retry > 0 && !options.skipAuth && !isRefreshEndpoint && !isAuthEndpoint && !options._skipRetry && (options._attempt || 0) < 2 && !sessionExpired) {
                const delay = 2 ** (options._attempt || 0) * 300 + Math.random() * 80;
                LOG.http(`Retrying in ${Math.round(delay)}ms`, { retriesLeft: options._retry - 1 });
                await new Promise(r => setTimeout(r, delay));
                return this.request(url, {
                    ...options,
                    _retry: options._retry - 1,
                    _attempt: (options._attempt || 0) + 1,
                });
            }
            throw err;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // COMBINE SIGNALS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _combineSignals(signal1, signal2) {
        if (!signal1) return signal2;
        if (!signal2) return signal1;

        if (signal1.aborted || signal2.aborted) {
            const abortedController = new AbortController();
            abortedController.abort();
            return abortedController.signal;
        }

        const controller = new AbortController();
        const onAbort = () => {
            controller.abort();
        };
        signal1.addEventListener('abort', onAbort, { once: true });
        signal2.addEventListener('abort', onAbort, { once: true });
        return controller.signal;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // CONVENIENCE METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * GET request
     * @param {string} url - Request URL
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    get(url, options = {}) {
        return this.request(url, { method: 'GET', ...options });
    }

    /**
     * POST request
     * @param {string} url - Request URL
     * @param {Object} data - Request body
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    post(url, data = {}, options = {}) {
        return this.request(url, { method: 'POST', body: JSON.stringify(data), ...options });
    }

    /**
     * PUT request
     * @param {string} url - Request URL
     * @param {Object} data - Request body
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    put(url, data = {}, options = {}) {
        return this.request(url, { method: 'PUT', body: JSON.stringify(data), ...options });
    }

    /**
     * PATCH request
     * @param {string} url - Request URL
     * @param {Object} data - Request body
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    patch(url, data = {}, options = {}) {
        return this.request(url, { method: 'PATCH', body: JSON.stringify(data), ...options });
    }

    /**
     * DELETE request
     * @param {string} url - Request URL
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    delete(url, options = {}) {
        return this.request(url, { method: 'DELETE', ...options });
    }

    /**
     * HEAD request
     * @param {string} url - Request URL
     * @param {Object} options - Request options
     * @returns {Promise<Headers>} Response headers
     */
    head(url, options = {}) {
        return this.request(url, { method: 'HEAD', ...options });
    }

    /**
     * OPTIONS request
     * @param {string} url - Request URL
     * @param {Object} options - Request options
     * @returns {Promise<any>} Response data
     */
    options(url, options = {}) {
        return this.request(url, { method: 'OPTIONS', ...options });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // FILE UPLOAD
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Upload a file
     * @param {string} url - Upload URL
     * @param {File|Blob} file - File to upload
     * @param {Object} options - Upload options
     * @param {Object} options.extraData - Additional form data
     * @param {Function} options.onProgress - Progress callback
     * @returns {Promise<any>} Upload response
     */
    async upload(url, file, options = {}) {
        const { extraData = {}, onProgress = null } = options;

        const formData = new FormData();
        formData.append('file', file);
        Object.entries(extraData).forEach(([key, value]) => {
            formData.append(key, value);
        });

        const xhr = new XMLHttpRequest();

        return new Promise((resolve, reject) => {
            if (onProgress) {
                xhr.upload.addEventListener('progress', (e) => {
                    if (e.lengthComputable) {
                        onProgress(e.loaded / e.total, e.loaded, e.total);
                    }
                });
            }

            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const data = JSON.parse(xhr.responseText);
                        Telemetry.record('api.response.data', {
                            transport: 'xhr',
                            data: Telemetry.summarize(data),
                        });
                        resolve(data);
                    } catch {
                        Telemetry.record('api.response.data', {
                            transport: 'xhr',
                            data: { type: 'string' },
                        });
                        resolve(xhr.responseText);
                    }
                } else {
                    reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
                }
            });

            xhr.addEventListener('error', () => {
                reject(new Error('Network error during upload'));
            });

            xhr.addEventListener('abort', () => {
                reject(new Error('Upload aborted'));
            });

            const fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;
            xhr.open('POST', fullUrl);

            // Add authentication headers
            const token = this.getToken();
            if (token) {
                xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            }

            const csrfToken = this._csrfToken || config.csrfToken;
            if (csrfToken) {
                xhr.setRequestHeader('X-CSRF-TOKEN', csrfToken);
            }

            xhr.send(formData);
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this._requestInterceptors = [];
        this._responseInterceptors = [];
        this._errorInterceptors = [];
        this._pendingRequests = [];
        LOG.http('API Client destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(FSQApiClient);
export default FSQApiClient;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
