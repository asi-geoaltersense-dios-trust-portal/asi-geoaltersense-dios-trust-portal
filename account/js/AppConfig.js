/**
 * @file AppConfig.js
 * @description Provides Appconfig behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module AppConfig
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Appconfig responsibility owned by this module.
 *
 * @exports
 * This module exposes no explicit ES module exports.
 *
 * @dependencies
 * - Browser APIs and project-local modules.
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
(() => {
  'use strict';

  const AUTH_API_BASE = String(
    window.GEOALTERSENSE_CONFIG?.AUTH_API_BASE ||
    'https://asi-authenticate-node-api.arybit.co.ke'
  ).replace(/\/+$/, '');

  const ENDPOINTS = Object.freeze({
    login: '/auth/login',
    signup: '/auth/signup',
    verifyCode: '/auth/verify-code',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/new-password',
    twoFactorVerify: '/auth/2fa/verify',
    me: '/users/me',
    refresh: '/auth/refresh',
  });

  const traceAccountMethod = (className, methodName) => {
    if (window.GEOALTERSENSE_CONFIG?.LOG_METHOD_CALLS === false) return;
    console.log('[GeoAlterSense method]', className, methodName);
  };

  const instrumentAccountClass = (ClassType) => {
    if (
      window.GEOALTERSENSE_CONFIG?.LOG_METHOD_CALLS === false ||
      !ClassType?.prototype ||
      ClassType.prototype.__geoAlterSenseInstrumented
    ) return;

    for (const key of Reflect.ownKeys(ClassType.prototype)) {
      if (key === 'constructor') continue;
      const descriptor = Object.getOwnPropertyDescriptor(ClassType.prototype, key);
      if (typeof descriptor?.value !== 'function') continue;
      const method = descriptor.value;
      descriptor.value = function (...args) {
        traceAccountMethod(ClassType.name, String(key));
        return method.apply(this, args);
      };
      Object.defineProperty(ClassType.prototype, key, descriptor);
    }

    Object.defineProperty(ClassType.prototype, '__geoAlterSenseInstrumented', { value: true });
  };

  window.instrumentAccountClass = instrumentAccountClass;
  window.traceAccountMethod = traceAccountMethod;

  const getReturnUrl = ({ isAdmin = false } = {}) => {
    const params = new URLSearchParams(window.location.search);
    const candidates = [
      params.get('redirect_to'),
      params.get('redirect'),
      document.referrer,
    ];

    for (const candidate of candidates) {
      if (!candidate) continue;

      try {
        const requestedUrl = new URL(candidate, window.location.origin);
        const trustedHost = requestedUrl.hostname === 'arybit.co.ke' ||
          requestedUrl.hostname.endsWith('.arybit.co.ke');
        const localDevelopment = ['localhost', '127.0.0.1'].includes(requestedUrl.hostname) &&
          requestedUrl.origin === window.location.origin;
        const isAccountPage = requestedUrl.pathname === '/account' ||
          requestedUrl.pathname.startsWith('/account/');

        if (!isAccountPage && (
          (requestedUrl.protocol === 'https:' && trustedHost) ||
          localDevelopment
        )) {
          return requestedUrl.href;
        }
      } catch {
        // Ignore invalid return URLs and use the portal default.
      }
    }

    if (isAdmin) return new URL('/admin/', window.location.origin).href;
    if (window.location.hostname === 'geoaltersense.arybit.co.ke' ||
      ['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      return new URL('/index.html', window.location.origin).href;
    }
    return 'https://geoaltersense.arybit.co.ke/index.html';
  };

  const propagateReturnUrl = () => {
    const returnUrl = getReturnUrl();
    document.querySelectorAll('a[href]').forEach(link => {
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin ||
        !target.pathname.startsWith('/account/auth/')) return;
      target.searchParams.set('redirect_to', returnUrl);
      link.href = target.href;
    });
  };

  window.AccountRedirects = Object.freeze({ getReturnUrl, propagateReturnUrl });

  class AccountApiClient {
    constructor() {
      this.baseUrl = AUTH_API_BASE;
      this._token = this._readToken();
      this._csrfToken = this._readCsrfToken();
    }

    _readStorage(storage, key) {
      try {
        return storage?.getItem(key) || null;
      } catch {
        return null;
      }
    }

    _getStorage(name) {
      try {
        return window[name];
      } catch {
        return null;
      }
    }

    _readToken() {
      return window.AARAB_ACCESS_TOKEN ||
        window.ARYBIT_ACCESS_TOKEN ||
        this._readStorage(this._getStorage('sessionStorage'), 'aarab_access_token') ||
        this._readStorage(this._getStorage('sessionStorage'), 'access_token') ||
        this._readStorage(this._getStorage('sessionStorage'), 'user_token') ||
        this._readStorage(this._getStorage('localStorage'), 'aarab_access_token') ||
        this._readStorage(this._getStorage('localStorage'), 'access_token') ||
        this._readStorage(this._getStorage('localStorage'), 'user_token');
    }

    _readCsrfToken() {
      const cookie = document.cookie.split(';').map(part => part.trim());
      const csrfCookie = cookie.find(part => /^(XSRF-TOKEN|csrf_token)=/.test(part));
      if (csrfCookie) {
        try {
          return decodeURIComponent(csrfCookie.slice(csrfCookie.indexOf('=') + 1));
        } catch {
          return csrfCookie.slice(csrfCookie.indexOf('=') + 1);
        }
      }
      return this._readStorage(this._getStorage('sessionStorage'), 'csrf_token');
    }

    setRefreshToken(token, remember = false) {
      for (const storage of [this._getStorage('sessionStorage'), this._getStorage('localStorage')]) {
        try {
          storage?.removeItem('aarab_refresh_token');
        } catch {
          // Storage can be unavailable in privacy-restricted browser contexts.
        }
      }
      if (typeof token === 'string' && token.trim()) {
        const storage = this._getStorage(remember ? 'localStorage' : 'sessionStorage');
        try {
          storage?.setItem('aarab_refresh_token', token.trim());
        } catch {
          // The refresh endpoint will require a valid server session if storage is blocked.
        }
      }
    }

    setUserToken(token, remember = false) {
      this._token = typeof token === 'string' && token.trim() ? token.trim() : null;
      for (const storage of [this._getStorage('sessionStorage'), this._getStorage('localStorage')]) {
        try {
          storage?.removeItem('aarab_access_token');
          storage?.removeItem('access_token');
          storage?.removeItem('user_token');
        } catch {
          // Storage can be unavailable in privacy-restricted browser contexts.
        }
      }

      if (this._token) {
        const storage = this._getStorage(remember ? 'localStorage' : 'sessionStorage');
        try {
          storage?.setItem('aarab_access_token', this._token);
        } catch {
          // The HttpOnly session cookie remains available if storage is blocked.
        }
      }

      window.config.userToken = this._token;
      window.config.isAuthenticated = Boolean(this._token);
      if (window.AARAB_CONFIG) {
        window.AARAB_CONFIG.userToken = this._token;
        window.AARAB_CONFIG.isAuthenticated = Boolean(this._token);
      }
    }

    getAuthHeaders() {
      const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
      if (this._token) headers.Authorization = `Bearer ${this._token}`;
      const csrfToken = this._csrfToken || this._readCsrfToken();
      if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;
      return headers;
    }

    async request(endpoint, { method = 'POST', body, headers = {} } = {}) {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method,
        credentials: 'include',
        headers: { ...this.getAuthHeaders(), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });

      const responseText = await response.text();
      let data = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = { message: responseText };
        }
      }

      if (!response.ok) {
        const errorMessage = data.error?.message || data.message || data.error || `HTTP ${response.status}`;
        const error = new Error(typeof errorMessage === 'string' ? errorMessage : `HTTP ${response.status}`);
        error.status = response.status;
        error.responseJSON = data;
        throw error;
      }
      return data;
    }

    login(email, password, remember = false) {
      return this.request(ENDPOINTS.login, { body: { email, password, remember } }).then(data => {
        const accessToken = data.access_token || data.token || data.data?.access_token || data.data?.token;
        if (accessToken) this.setUserToken(accessToken, remember);
        const refreshToken = data.refresh_token || data.data?.refresh_token;
        if (refreshToken) this.setRefreshToken(refreshToken, remember);
        window.config.currentUser = data.user || data.data?.user || null;
        return data;
      });
    }

    register(data) {
      return this.request(ENDPOINTS.signup, { body: data });
    }

    verifyCode(email, code, purpose) {
      return this.request(ENDPOINTS.verifyCode, { body: { email, code, purpose } });
    }

    forgotPassword(email) {
      return this.request(ENDPOINTS.forgotPassword, { body: { email } });
    }

    resetPassword(code, email, newPassword) {
      return this.request(ENDPOINTS.resetPassword, {
        body: { email, code, new_password: newPassword },
      });
    }

    verify2faLogin(code, tempToken) {
      return this.request(ENDPOINTS.twoFactorVerify, {
        body: { code, temp_token: tempToken },
      }).then(data => {
        const accessToken = data.access_token || data.token || data.data?.access_token || data.data?.token;
        if (accessToken) this.setUserToken(accessToken);
        const refreshToken = data.refresh_token || data.data?.refresh_token;
        if (refreshToken) this.setRefreshToken(refreshToken);
        return data;
      });
    }

    async fetchUserToken() {
      const profile = await this.request(ENDPOINTS.me, { method: 'GET' });
      window.config.currentUser = profile.user || profile.data?.user || null;
      window.config.isAuthenticated = Boolean(window.config.currentUser);
      const token = profile.access_token || profile.data?.access_token || null;
      if (token) this.setUserToken(token);
      const refreshToken = profile.refresh_token || profile.data?.refresh_token;
      if (refreshToken) this.setRefreshToken(refreshToken);
      return token;
    }

    _sanitizeHtml(value) {
      return String(value ?? '');
    }

    boolify(value) {
      return value === true || value === 1 || value === '1' || value === 'true';
    }

    showMessage(type, message, target = 'message-area') {
      const container = typeof target === 'string' ? document.getElementById(target) : target;
      if (!container) return;
      const alert = document.createElement('div');
      const variants = { success: 'success', danger: 'danger', warning: 'warning', info: 'info' };
      alert.className = `alert alert-${variants[type] || 'info'}`;
      alert.setAttribute('role', type === 'danger' ? 'alert' : 'status');
      alert.textContent = String(message ?? '');
      container.replaceChildren(alert);
    }
  }

  class FormHandlerBase {
    constructor(formSelector, messageSelector, apiClient = window.apiClient) {
      this.formSelector = formSelector;
      this.messageSelector = messageSelector;
      this.apiClient = apiClient;
    }

    _getFormSelector() {
      return this.formSelector;
    }

    _getApiClient() {
      return this.apiClient;
    }

    _fetchCsrfToken() {
      this.apiClient._csrfToken = this.apiClient._readCsrfToken();
      return Promise.resolve(this.apiClient._csrfToken);
    }

    _showMessage(type, message, target = this.messageSelector.replace(/^#/, '')) {
      this.apiClient.showMessage(type, message, target);
    }

    _setupPasswordToggle(buttonSelector, inputSelector) {
      document.querySelector(buttonSelector)?.addEventListener('click', event => {
        const input = document.querySelector(inputSelector);
        if (!input) return;
        const visible = input.type === 'text';
        input.type = visible ? 'password' : 'text';
        event.currentTarget.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
        const icon = event.currentTarget.querySelector('i');
        icon?.classList.toggle('fa-eye', visible);
        icon?.classList.toggle('fa-eye-slash', !visible);
      });
    }
  }

  class AppConfig {
    constructor() {
      this.AUTH_API_BASE = AUTH_API_BASE;
      this.apiHost = AUTH_API_BASE;
      this.authApiBase = AUTH_API_BASE;
      this.apiBaseUrl = AUTH_API_BASE;
      this.apiVersion = 'v2.1.0';
      this.FEATURES = { DEBUG_LOGGING: false };
      this.ENDPOINTS = ENDPOINTS;
      this.userToken = window.apiClient?._token || null;
      this.isAuthenticated = Boolean(this.userToken);
      this.currentUser = null;
      this.csrfToken = window.apiClient?._csrfToken || null;
      this.initPromise = Promise.resolve(this);
    }

    ensureReady() {
      return this.initPromise;
    }

    fetchUserToken() {
      return window.apiClient.fetchUserToken();
    }

    getAuthHeaders() {
      return window.apiClient.getAuthHeaders();
    }

    setUserToken(token, remember = false) {
      window.apiClient.setUserToken(token, remember);
      this.userToken = window.apiClient._token;
      this.isAuthenticated = Boolean(this.userToken);
    }
  }

  instrumentAccountClass(AccountApiClient);
  instrumentAccountClass(FormHandlerBase);
  instrumentAccountClass(AppConfig);

  window.apiClient = new AccountApiClient();
  window.FormHandlerBase = FormHandlerBase;
  window.config = new AppConfig();
  window.AARAB_CONFIG = {
    authApiBase: AUTH_API_BASE,
    apiBaseUrl: AUTH_API_BASE,
    userToken: window.apiClient._token,
    isAuthenticated: Boolean(window.apiClient._token),
    currentUser: null,
  };

  propagateReturnUrl();

  document.getElementById('forgot-password-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = document.getElementById('email')?.value.trim() || '';
    const button = document.getElementById('forgot-password-submit');
    if (!form.reportValidity()) return;

    button.disabled = true;
    try {
      await window.apiClient.forgotPassword(email);
      window.apiClient.showMessage(
        'success',
        'If an account with that email exists, a password reset code has been sent.'
      );
    } catch (error) {
      window.apiClient.showMessage('danger', error.message || 'Unable to request a password reset.');
    } finally {
      button.disabled = false;
    }
  });
})();
