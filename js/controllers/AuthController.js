/**
 * @file AuthController.js
 * @description Provides Authcontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module AuthController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Authcontroller responsibility owned by this module.
 *
 * @exports
 * AuthController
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
import { LOG, Toast, redirectToAuth } from '../core/Utils.js';

/**
 * @description Coordinates the AuthController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class AuthController {
    /**
     * Initialize the Auth Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();

        // Authentication state
        this.isAuthenticated = false;
        this.currentUser = null;
        this.bearerToken = null;
        this.refreshToken = null;
        this.tokenExpiry = null;
        this.csrfToken = null;

        // UI elements
        this.elements = {
            loginBtn: document.getElementById('loginBtn'),
            signupBtn: document.getElementById('signupBtn'),
            userAvatar: document.getElementById('userAvatar'),
            avatarInitials: document.getElementById('avatarInitials'),
            avatarStatusDot: document.getElementById('avatarStatusDot'),
            upgradeBtn: document.getElementById('upgradeBtn'),
        };

        // Initialize
        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _init() {
        LOG.auth('Initializing AuthController...');

        // Load tokens from storage
        this.bearerToken = this._readBearerToken();
        this.refreshToken = this._readRefreshToken();
        this.csrfToken = this._readCsrfToken();

        // Sync with global config
        if (config.isAuthenticated) {
            this.isAuthenticated = true;
            this.currentUser = config.currentUser;
        }

        // Try to restore session
        if (this.bearerToken || this.refreshToken) {
            try {
                await this.restoreSession();
            } catch (err) {
                LOG.auth('Session restoration failed', { error: err.message });
                this._clearSession();
            }
        }

        // Setup UI
        this._setupUI();

        // Setup event listeners
        this._setupEventListeners();

        // Emit ready event
        this.events.emit('auth:ready', {
            authenticated: this.isAuthenticated,
            user: this.currentUser,
        });

        LOG.auth('AuthController initialized', {
            authenticated: this.isAuthenticated,
            user: this.currentUser?.email || 'none',
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI SETUP
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupUI() {
        this._updateUI();
    }

    _setupEventListeners() {
        // Login button
        if (this.elements.loginBtn) {
            this.elements.loginBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.login();
            });
        }

        // Signup button
        if (this.elements.signupBtn) {
            this.elements.signupBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.signup();
            });
        }

        // User avatar click
        if (this.elements.userAvatar) {
            this.elements.userAvatar.addEventListener('click', (e) => {
                e.preventDefault();
                this.openUserMenu();
            });
        }

        // Upgrade button
        if (this.elements.upgradeBtn) {
            this.elements.upgradeBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.upgrade();
            });
        }

        // Listen for auth events
        this.events.on('auth:login', (data) => {
            this._handleLoginSuccess(data);
        });

        this.events.on('auth:logout', () => {
            this.logout();
        });

        this.events.on('auth:token:refresh', (data) => {
            this._handleTokenRefresh(data);
        });

        this.events.on('auth:expired', () => {
            LOG.auth('Auth expired event received. Clearing session.');
            this._clearSession();
            Toast.show('Your session has expired. Please log in again.', 'warn');
        });

        LOG.auth('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI UPDATE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _updateUI() {
        if (this.isAuthenticated && this.currentUser) {
            // Show user avatar
            if (this.elements.userAvatar) {
                this.elements.userAvatar.classList.remove('is-hidden');
                const initials = this._getInitials(this.currentUser.name || this.currentUser.email || 'U');
                if (this.elements.avatarInitials) {
                    this.elements.avatarInitials.textContent = initials;
                }
            }

            // Hide login/signup buttons
            if (this.elements.loginBtn) {
                this.elements.loginBtn.classList.add('is-hidden');
            }
            if (this.elements.signupBtn) {
                this.elements.signupBtn.classList.add('is-hidden');
            }

            // Update status dot
            if (this.elements.avatarStatusDot) {
                this.elements.avatarStatusDot.classList.add('is-visible');
            }

            LOG.auth('UI updated: authenticated');
        } else {
            // Hide user avatar
            if (this.elements.userAvatar) {
                this.elements.userAvatar.classList.add('is-hidden');
            }

            // Show login/signup buttons
            if (this.elements.loginBtn) {
                this.elements.loginBtn.classList.remove('is-hidden');
            }
            if (this.elements.signupBtn) {
                this.elements.signupBtn.classList.remove('is-hidden');
            }

            // Hide status dot
            if (this.elements.avatarStatusDot) {
                this.elements.avatarStatusDot.classList.remove('is-visible');
            }

            LOG.auth('UI updated: unauthenticated');
        }
    }

    _getInitials(name) {
        if (!name) return 'U';
        const parts = name.trim().split(' ');
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // AUTHENTICATION METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Login with email and password
     * @param {string} email - User email
     * @param {string} password - User password
     * @param {boolean} remember - Remember me flag
     * @returns {Promise<Object>} Login response
     */
    async login(email, password, remember = false) {
        LOG.auth('Login attempt', { email });

        try {
            if (!email || !password) {
                // Redirect to login page if no credentials provided
                redirectToAuth({ path: 'auth/login/index.html', returnUrl: window.location.href });
                return;
            }

            const response = await this.api.post('/auth/login', {
                email,
                password,
                remember,
            });

            this._handleLoginSuccess(response);
            return response;
        } catch (err) {
            LOG.auth('Login failed', { error: err.message });
            Toast.show(`Login failed: ${err.message}`, 'bad');
            throw err;
        }
    }

    /**
     * Sign up with email and password
     * @param {string} email - User email
     * @param {string} password - User password
     * @param {Object} metadata - Additional user data
     * @returns {Promise<Object>} Signup response
     */
    async signup(email, password, metadata = {}) {
        LOG.auth('Signup attempt', { email });

        try {
            if (!email || !password) {
                redirectToAuth({ path: 'auth/signup/index.html', returnUrl: window.location.href });
                return;
            }

            const response = await this.api.post('/auth/signup', {
                email,
                password,
                ...metadata,
            });

            this._handleLoginSuccess(response);
            return response;
        } catch (err) {
            LOG.auth('Signup failed', { error: err.message });
            Toast.show(`Signup failed: ${err.message}`, 'bad');
            throw err;
        }
    }

    /**
     * Log out the current user
     */
    async logout() {
        LOG.auth('Logout initiated');

        try {
            await this.api.post('/auth/logout');
        } catch (err) {
            LOG.warn('AUTH', 'Logout API call failed', { error: err.message });
        }

        this._clearSession();
        Toast.show('You have been logged out', 'info');
        this.events.emit('auth:logout:complete');

        // Redirect to login page
        redirectToAuth({ path: 'auth/login/index.html', returnUrl: window.location.href });
    }

    /**
     * Restore session from stored tokens
     * @returns {Promise<Object>} Session data
     */
    async restoreSession() {
        LOG.auth('Restoring session...');

        try {
            // Try to refresh token
            if (this.refreshToken) {
                const response = await this.api.post('/auth/refresh', {
                    refresh_token: this.refreshToken,
                });
                this._handleTokenRefresh(response);
            }

            // Get current user
            if (this.bearerToken) {
                const user = await this.api.get('/users/me');
                this.currentUser = user;
                this.isAuthenticated = true;
                this._updateUI();
                this.events.emit('auth:restored', { user: this.currentUser });
                LOG.auth('Session restored', { user: this.currentUser?.email });
                return user;
            }

            throw new Error('No valid session');
        } catch (err) {
            LOG.auth('Session restoration failed', { error: err.message });
            this._clearSession();
            throw err;
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // HANDLERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _handleLoginSuccess(data) {
        if (data.token) {
            this._setBearerToken(data.token, data.remember || false);
        }
        if (data.refresh_token) {
            this._setRefreshToken(data.refresh_token);
        }
        if (data.user) {
            this.currentUser = data.user;
        }
        if (data.csrf_token) {
            this.csrfToken = data.csrf_token;
        }

        this.isAuthenticated = true;
        this._updateUI();

        // Sync with global config
        config.isAuthenticated = true;
        config.currentUser = this.currentUser;
        config.csrfToken = this.csrfToken;
        config.setBearerToken(this.bearerToken);

        LOG.auth('Login successful', { user: this.currentUser?.email });
        Toast.show(`Welcome${this.currentUser?.name ? ', ' + this.currentUser.name : ''}!`, 'ok');
        this.events.emit('auth:login:complete', { user: this.currentUser });
    }

    _handleTokenRefresh(data) {
        if (data.token) {
            this._setBearerToken(data.token, false);
        }
        if (data.refresh_token) {
            this._setRefreshToken(data.refresh_token);
        }
        if (data.csrf_token) {
            this.csrfToken = data.csrf_token;
        }
        LOG.auth('Token refreshed');
    }

    _clearSession() {
        this.isAuthenticated = false;
        this.currentUser = null;
        this.bearerToken = null;
        this.refreshToken = null;
        this.tokenExpiry = null;

        // Clear storage
        this._clearTokens();
        this._updateUI();

        // Sync with global config
        config.isAuthenticated = false;
        config.currentUser = null;
        config.csrfToken = null;
        config.setBearerToken(null);
        config.setRefreshToken(null);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TOKEN MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setBearerToken(token, persist = false) {
        this.bearerToken = token;
        try {
            if (typeof window === 'undefined') return;

            if (token) {
                sessionStorage.setItem('aarab_access_token', token);
                if (persist) {
                    localStorage.setItem('aarab_access_token', token);
                }
            } else {
                sessionStorage.removeItem('aarab_access_token');
                localStorage.removeItem('aarab_access_token');
            }
        } catch (e) {
            LOG.warn('AUTH', 'Failed to access web storage. Tokens will be in-memory only.', { error: e.message });
        }

        // Also set as config
        config.setBearerToken(token, persist);
    }

    _setRefreshToken(token) {
        this.refreshToken = token;
        try {
            if (typeof window === 'undefined') return;

            if (token) {
                localStorage.setItem('aarab_refresh_token', token);
            } else {
                localStorage.removeItem('aarab_refresh_token');
            }
        } catch (e) {
            LOG.warn('AUTH', 'Failed to access web storage. Refresh token will be in-memory only.', { error: e.message });
        }

        config.setRefreshToken(token);
    }

    _readBearerToken() {
        try {
            if (typeof window === 'undefined') return null;
            return localStorage.getItem('aarab_access_token') ||
                   sessionStorage.getItem('aarab_access_token') ||
                   config.bearerToken ||
                   null;
        } catch (e) {
            LOG.warn('AUTH', 'Failed to read bearer token from storage.', { error: e.message });
            return config.bearerToken || null;
        }
    }

    _readRefreshToken() {
        try {
            if (typeof window === 'undefined') return null;
            return localStorage.getItem('aarab_refresh_token') || config.refreshToken || null;
        } catch (e) {
            LOG.warn('AUTH', 'Failed to read refresh token from storage.', { error: e.message });
            return config.refreshToken || null;
        }
    }

    _readCsrfToken() {
        return config.csrfToken || this._readCookie('XSRF-TOKEN') || null;
    }

    _readCookie(name) {
        if (typeof document === 'undefined' || typeof document.cookie !== 'string') return null;
        const cookies = document.cookie.split(';');
        for (const cookie of cookies) {
            const [key, value] = cookie.trim().split('=');
            if (key === name) {
                try { return decodeURIComponent(value); } catch { return value; }
            }
        }
        return null;
    }

    _clearTokens() {
        try {
            if (typeof window === 'undefined') return;
            localStorage.removeItem('aarab_access_token');
            localStorage.removeItem('aarab_refresh_token');
            sessionStorage.removeItem('aarab_access_token');
        } catch (e) {
            LOG.warn('AUTH', 'Failed to clear tokens from storage.', { error: e.message });
        }
        config.setBearerToken(null);
        config.setRefreshToken(null);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI ACTIONS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    openUserMenu() {
        if (this.isAuthenticated) {
            window.location.href = 'https://account.arybit.co.ke/user/';
        } else {
            this.login();
        }
    }

    upgrade() {
        window.location.href = 'https://pricing.arybit.co.ke/index.html?redirect_to=' + 
            encodeURIComponent(window.location.href);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PUBLIC GETTERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    getToken() {
        return this.bearerToken || this._readBearerToken();
    }

    getUser() {
        return this.currentUser;
    }

    isLoggedIn() {
        return this.isAuthenticated && !!this.currentUser;
    }

    getAuthHeaders() {
        return config.getAuthHeaders();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.events.off('auth:login');
        this.events.off('auth:logout');
        this.events.off('auth:token:refresh');
        LOG.auth('AuthController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(AuthController);
export default AuthController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
