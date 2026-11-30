/**
 * @file Utils.js
 * @description Provides Utils behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module Utils
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Utils responsibility owned by this module.
 *
 * @exports
 * redirectToAuth, LOG, HTTP_STATUS, escHtml, formatISO, formatDate, formatRelativeTime, safeInt, safeFloat, clamp, formatNumber, formatFileSize, truncate, capitalize, toTitleCase, generateId, deepClone, deepMerge, isEmpty, chunk, shuffle, unique, groupBy, sleep, retry, debounce, throttle, isBrowser, isMobile, isTouchDevice, getUrlParams, getUrlParam, hexToRgb, rgbToHex, randomColor, haversineDistance, isInBbox, bboxCenter, Toast, ControlHelpNotice, Confirm
 *
 * @dependencies
 * - ./Telemetry.js
 * - ./FSQConfig.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from './Telemetry.js';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STRUCTURED LOGGER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * @description Exposes the LOG browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const LOG = (() => {
    const _stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
    const _fmt = (ns, ...a) => [`[GeoAlterSense ${_stamp()}] [${ns}]`, ...a];

    const _lvl = {
        info: (...a) => console.info(...a), // Ensure info is always available
        debug: (...a) => console.debug(...a),
        warn: (...a) => console.warn(...a),
        error: (...a) => console.error(...a),
        group: (label) => console.group(label),
        end: () => console.groupEnd(),
        table: (...a) => console.table(...a),
    };

    const logger = {
        info: (ns, msg, ctx = {}) => _lvl.info(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        debug: (ns, msg, ctx = {}) => _lvl.debug(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        warn: (ns, msg, ctx = {}) => _lvl.warn(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        error: (ns, msg, ctx = {}) => _lvl.error(..._fmt(ns, msg), Telemetry.summarize(ctx)),
        group: (label) => _lvl.group(`[GeoAlterSense] ${label}`),
        end: () => _lvl.end(),
        table: (data) => { console.group('[GeoAlterSense] Table'); _lvl.table(data); _lvl.end(); },
    };

    // Dynamically add domain-specific loggers to ensure 'LOG' is fully defined
    // before these properties are accessed.
    const domains = ['mission', 'geospatial', 'alteration', 'stream', 'auth', 'ui', 'health', 'files', 'http', 'composer', 'data', 'inspector', 'report', 'media', 'stac', 'eikg'];
    domains.forEach(domain => {
        // Use 'info' for most domain logs, 'debug' for chatty ones, 'warn'/'error' as needed
        logger[domain] = (msg, ctx) => {
            const level = (domain === 'stream' || domain === 'http' || domain === 'composer' || domain === 'inspector') ? 'debug' : 'info'; // Default to info for most domains
            logger[level](domain, msg, ctx);
        };
    });

    return logger;
})();

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONSTANTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
};


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HTML ESCAPE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Escape HTML special characters
 * @param {string} s - String to escape
 * @returns {string} Escaped string
 */
/**
 * @description Exposes the escHtml browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const escHtml = (s) => {
    if (s === null || s === undefined) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DATE FORMATTING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Format a date to ISO string without milliseconds
 * @param {string|Date} date - Date to format
 * @returns {string} Formatted date string
 */
/**
 * @description Exposes the formatISO browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const formatISO = (date) => {
    if (typeof date === 'string') date = new Date(date);
    if (!(date instanceof Date) || isNaN(date.getTime())) date = new Date();
    return date.toISOString().replace('T', ' ').slice(0, 19);
};

/**
 * Format a date to a readable string
 * @param {string|Date} date - Date to format
 * @param {Object} options - Intl.DateTimeFormat options
 * @returns {string} Formatted date string
 */
/**
 * @description Exposes the formatDate browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const formatDate = (date, options = {}) => {
    if (typeof date === 'string') date = new Date(date);
    if (!(date instanceof Date) || isNaN(date.getTime())) date = new Date();

    const defaultOptions = {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    };

    return new Intl.DateTimeFormat('en-US', { ...defaultOptions, ...options }).format(date);
};

/**
 * Format a date to a relative time string
 * @param {string|Date} date - Date to format
 * @returns {string} Relative time string
 */
/**
 * @description Exposes the formatRelativeTime browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const formatRelativeTime = (date) => {
    if (typeof date === 'string') date = new Date(date);
    if (!(date instanceof Date) || isNaN(date.getTime())) return 'Invalid date';

    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // seconds

    if (diff < 60) return 'just now';
    if (diff < 120) return '1 minute ago';
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    if (diff < 7200) return '1 hour ago';
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    if (diff < 172800) return '1 day ago';
    if (diff < 604800) return `${Math.floor(diff / 86400)} days ago`;
    if (diff < 1209600) return '1 week ago';
    if (diff < 2592000) return `${Math.floor(diff / 604800)} weeks ago`;
    if (diff < 5184000) return '1 month ago';
    if (diff < 31536000) return `${Math.floor(diff / 2592000)} months ago`;
    if (diff < 63072000) return '1 year ago';
    return `${Math.floor(diff / 31536000)} years ago`;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NUMBER HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Safely parse an integer
 * @param {*} v - Value to parse
 * @param {number} fb - Fallback value
 * @returns {number} Parsed integer or fallback
 */
/**
 * @description Exposes the safeInt browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const safeInt = (v, fb = 0) => {
    const n = Number.parseInt(String(v ?? ''), 10);
    return Number.isFinite(n) ? n : fb;
};

/**
 * Safely parse a float
 * @param {*} v - Value to parse
 * @param {number} fb - Fallback value
 * @returns {number} Parsed float or fallback
 */
/**
 * @description Exposes the safeFloat browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const safeFloat = (v, fb = 0) => {
    const n = Number.parseFloat(String(v ?? ''));
    return Number.isFinite(n) ? n : fb;
};

/**
 * Clamp a number between min and max
 * @param {number} v - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
/**
 * @description Exposes the clamp browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Format a number with commas
 * @param {number} n - Number to format
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted number
 */
/**
 * @description Exposes the formatNumber browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const formatNumber = (n, decimals = 0) => {
    if (n === null || n === undefined) return '0';
    return Number(n).toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};

/**
 * Format a file size
 * @param {number} bytes - Size in bytes
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted file size
 */
/**
 * @description Exposes the formatFileSize browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const formatFileSize = (bytes, decimals = 1) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STRING HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Truncate a string to a maximum length
 * @param {string} s - String to truncate
 * @param {number} maxLen - Maximum length
 * @param {string} suffix - Suffix to add
 * @returns {string} Truncated string
 */
/**
 * @description Exposes the truncate browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const truncate = (s, maxLen = 50, suffix = '…') => {
    if (!s || s.length <= maxLen) return s;
    return s.substring(0, maxLen - suffix.length) + suffix;
};

/**
 * Capitalize the first letter of a string
 * @param {string} s - String to capitalize
 * @returns {string} Capitalized string
 */
/**
 * @description Exposes the capitalize browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const capitalize = (s) => {
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
};

import { config } from './FSQConfig.js';

/**
 * Redirect helper to open authentication UI in a consistent way.
 * Uses the account UI hosted alongside the portal, with a configured override.
 * @param {Object} opts
 * @param {string} opts.path - path on the auth UI host (e.g. 'auth/login/index.html')
 * @param {string} opts.returnUrl - URL to return to after auth
 * @param {'self'|'popup'} opts.mode - 'self' to navigate current tab, 'popup' to open a popup
 */
/**
 * @description Executes the redirectToAuth operation.
 *
 * @param {*} [{ path] - Input value accepted by this function.
 * @param {*} [returnUrl] - Input value accepted by this function.
 * @param {*} [mode] - Input value accepted by this function.
 * @param {*} [skipIfAuthenticated] - Input value accepted by this function.
 *
 * @returns {*} Operation result.
 * @throws {Error} If the operation cannot complete.
 */
export function redirectToAuth({ path = 'auth/login/index.html', returnUrl = window.location.href, mode = 'self', skipIfAuthenticated = true } = {}) {
    try {
        // If requested, avoid redirecting when user is already authenticated
        try {
            const appAuth = (typeof window !== 'undefined' && window.app) ? (window.app.apiToken || window.app.currentUser) : null;
            if (skipIfAuthenticated && (appAuth || config.isAuthenticated)) {
                LOG.info('AUTH', 'Skipping auth redirect: user already authenticated');
                return false;
            }
        } catch (e) {
            // ignore
        }

        const base = (config && config.AUTH_UI_BASE)
            ? config.AUTH_UI_BASE.replace(/\/$/, '')
            : `${window.location.origin}/account`;
        const cleanPath = path.replace(/^\/+/, '');
        const separator = cleanPath.includes('?') ? '&' : '?';
        const url = `${base}/${cleanPath}${separator}redirect_to=${encodeURIComponent(returnUrl)}`;
        if (mode === 'popup') {
            window.open(url, 'authPopup', 'width=900,height=700,noopener');
        } else {
            window.location.href = url;
        }
    } catch (e) {
        console.warn('[Utils] redirectToAuth failed, falling back to full redirect', e);
        try {
            const fallbackPath = String(path || 'auth/login/index.html').replace(/^\/+/, '');
            const fallbackSeparator = fallbackPath.includes('?') ? '&' : '?';
            window.location.href = `${window.location.origin}/account/${fallbackPath}${fallbackSeparator}redirect_to=${encodeURIComponent(returnUrl)}`;
        } catch (err) { /* ignore */ }
    }
}

/**
 * Convert a string to title case
 * @param {string} s - String to convert
 * @returns {string} Title case string
 */
/**
 * @description Exposes the toTitleCase browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const toTitleCase = (s) => {
    if (!s) return '';
    return s.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
};

/**
 * Generate a random ID
 * @param {string} prefix - Optional prefix
 * @param {number} length - Length of the ID
 * @returns {string} Random ID
 */
/**
 * @description Exposes the generateId browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const generateId = (prefix = '', length = 8) => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix ? `${prefix}_${result}` : result;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OBJECT HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Deep clone an object
 * @param {*} obj - Object to clone
 * @returns {*} Cloned object
 */
/**
 * @description Exposes the deepClone browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const deepClone = (obj) => {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj);
    if (obj instanceof Array) return obj.map(item => deepClone(item));
    if (obj instanceof Object) {
        const cloned = {};
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                cloned[key] = deepClone(obj[key]);
            }
        }
        return cloned;
    }
    return obj;
};

/**
 * Deep merge two objects
 * @param {Object} target - Target object
 * @param {Object} source - Source object
 * @returns {Object} Merged object
 */
/**
 * @description Exposes the deepMerge browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const deepMerge = (target, source) => {
    const result = { ...target };
    for (const key in source) {
        if (source.hasOwnProperty(key)) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = deepMerge(target[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
    }
    return result;
};

/**
 * Check if an object is empty
 * @param {Object} obj - Object to check
 * @returns {boolean} True if empty
 */
/**
 * @description Exposes the isEmpty browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const isEmpty = (obj) => {
    if (obj === null || obj === undefined) return true;
    if (typeof obj === 'string') return obj.trim() === '';
    if (Array.isArray(obj)) return obj.length === 0;
    if (typeof obj === 'object') return Object.keys(obj).length === 0;
    return false;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ARRAY HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Chunk an array into smaller arrays
 * @param {Array} arr - Array to chunk
 * @param {number} size - Chunk size
 * @returns {Array<Array>} Chunked array
 */
/**
 * @description Exposes the chunk browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const chunk = (arr, size) => {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
};

/**
 * Shuffle an array (Fisher-Yates)
 * @param {Array} arr - Array to shuffle
 * @returns {Array} Shuffled array
 */
/**
 * @description Exposes the shuffle browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const shuffle = (arr) => {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
};

/**
 * Unique values from an array
 * @param {Array} arr - Array to deduplicate
 * @returns {Array} Array with unique values
 */
/**
 * @description Exposes the unique browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const unique = (arr) => [...new Set(arr)];

/**
 * Group array by a key
 * @param {Array} arr - Array to group
 * @param {string|Function} key - Key or function to group by
 * @returns {Object} Grouped object
 */
/**
 * @description Exposes the groupBy browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const groupBy = (arr, key) => {
    const result = {};
    arr.forEach(item => {
        const groupKey = typeof key === 'function' ? key(item) : item[key];
        if (!result[groupKey]) result[groupKey] = [];
        result[groupKey].push(item);
    });
    return result;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ASYNC HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Sleep for a given duration
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
/**
 * @description Exposes the sleep browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {Object} options - Retry options
 * @param {number} options.maxRetries - Maximum retries
 * @param {number} options.delay - Initial delay in ms
 * @param {number} options.factor - Backoff factor
 * @param {Function} options.shouldRetry - Function to determine if retry should continue
 * @returns {Promise<any>} Result of the function
 */
/**
 * @description Exposes the retry browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const retry = async (fn, options = {}) => {
    const {
        maxRetries = 3,
        delay = 1000,
        factor = 2,
        shouldRetry = () => true,
    } = options;

    let lastError;
    let currentDelay = delay;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            lastError = err;
            if (attempt === maxRetries || !shouldRetry(err)) {
                throw err;
            }
            await sleep(currentDelay);
            currentDelay *= factor;
        }
    }

    throw lastError;
};

/**
 * Debounce a function
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Debounce delay in ms
 * @returns {Function} Debounced function
 */
/**
 * @description Exposes the debounce browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const debounce = (fn, delay = 300) => {
    let timeoutId;
    return function (...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
};

/**
 * Throttle a function
 * @param {Function} fn - Function to throttle
 * @param {number} limit - Throttle limit in ms
 * @returns {Function} Throttled function
 */
/**
 * @description Exposes the throttle browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const throttle = (fn, limit = 300) => {
    let inThrottle = false;
    let lastResult;
    return function (...args) {
        if (!inThrottle) {
            lastResult = fn.apply(this, args);
            inThrottle = true;
            setTimeout(() => (inThrottle = false), limit);
        }
        return lastResult;
    };
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BROWSER HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Check if running in a browser environment
 * @returns {boolean} True if in browser
 */
/**
 * @description Exposes the isBrowser browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const isBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

/**
 * Check if running in a mobile browser
 * @returns {boolean} True if mobile
 */
/**
 * @description Exposes the isMobile browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const isMobile = () => {
    if (!isBrowser()) return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
};

/**
 * Check if the device has touch support
 * @returns {boolean} True if touch supported
 */
/**
 * @description Exposes the isTouchDevice browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const isTouchDevice = () => {
    if (!isBrowser()) return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
};

/**
 * Get the current URL parameters
 * @returns {URLSearchParams} URL parameters
 */
/**
 * @description Exposes the getUrlParams browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const getUrlParams = () => {
    if (!isBrowser()) return new URLSearchParams();
    return new URLSearchParams(window.location.search);
};

/**
 * Get a URL parameter by name
 * @param {string} name - Parameter name
 * @param {string} defaultValue - Default value
 * @returns {string|null} Parameter value
 */
/**
 * @description Exposes the getUrlParam browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const getUrlParam = (name, defaultValue = null) => {
    const params = getUrlParams();
    return params.get(name) || defaultValue;
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COLOR HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Convert a hex color to RGB
 * @param {string} hex - Hex color string
 * @returns {Object} RGB object
 */
/**
 * @description Exposes the hexToRgb browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const hexToRgb = (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return null;
    return {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
    };
};

/**
 * Convert RGB to hex color
 * @param {number} r - Red value
 * @param {number} g - Green value
 * @param {number} b - Blue value
 * @returns {string} Hex color string
 */
/**
 * @description Exposes the rgbToHex browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const rgbToHex = (r, g, b) => {
    return '#' + [r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
};

/**
 * Generate a random hex color
 * @returns {string} Random hex color
 */
/**
 * @description Exposes the randomColor browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const randomColor = () => {
    return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GEOSPATIAL HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Calculate the distance between two coordinates (Haversine)
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @param {string} unit - Unit ('km', 'm', 'mi')
 * @returns {number} Distance
 */
/**
 * @description Exposes the haversineDistance browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const haversineDistance = (lat1, lon1, lat2, lon2, unit = 'km') => {
    const R = 6371; // Earth's radius in km
    const toRad = (deg) => deg * (Math.PI / 180);

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c;

    switch (unit) {
        case 'm': return d * 1000;
        case 'mi': return d * 0.621371;
        default: return d;
    }
};

/**
 * Check if a point is within a bounding box
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @param {Object} bbox - Bounding box {W, S, E, N}
 * @returns {boolean} True if inside
 */
/**
 * @description Exposes the isInBbox browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const isInBbox = (lat, lon, bbox) => {
    return lat >= bbox.S && lat <= bbox.N && lon >= bbox.W && lon <= bbox.E;
};

/**
 * Get the center of a bounding box
 * @param {Object} bbox - Bounding box {W, S, E, N}
 * @returns {Object} Center {lat, lon}
 */
/**
 * @description Exposes the bboxCenter browser-side value or function.
 *
 * @returns {*} The configured value or invocation result.
 */
export const bboxCenter = (bbox) => ({
    lat: (bbox.S + bbox.N) / 2,
    lon: (bbox.W + bbox.E) / 2,
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOAST SYSTEM
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let lastInteractedHelpPanel = null;
const HELP_PANEL_CONTEXT_TTL = 30000;

function rememberInteractedHelpPanel(event) {
    const target = event.target instanceof Element ? event.target : null;
    const control = target?.closest('button, a, input, select, textarea, [role="button"], [role="menuitem"]');
    if (!control) {
        lastInteractedHelpPanel = null;
        return;
    }

    const describedPanels = (control.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .map((id) => document.getElementById(id))
        .filter((panel) => panel?.classList.contains('control-help-popup'));
    const helpPanel = describedPanels[0]
        || control.closest('.control-help-anchor')?.querySelector('.control-help-popup');

    lastInteractedHelpPanel = helpPanel
        ? { id: helpPanel.id, interactedAt: Date.now() }
        : null;
}

if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', rememberInteractedHelpPanel, true);
    document.addEventListener('click', rememberInteractedHelpPanel, true);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') rememberInteractedHelpPanel(event);
    }, true);

    const addHelpPanelCloseButtons = (root) => {
        const panels = [];
        if (root instanceof Element && root.matches('.control-help-popup')) panels.push(root);
        panels.push(...(root.querySelectorAll?.('.control-help-popup') || []));
        for (const panel of panels) {
            if (panel.querySelector(':scope > .control-help-close')) continue;
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'control-help-close';
            close.setAttribute('aria-label', 'Close help panel');
            close.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
            panel.appendChild(close);
        }
    };

    addHelpPanelCloseButtons(document);
    new MutationObserver((records) => {
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node instanceof Element) addHelpPanelCloseButtons(node);
            }
        }
    }).observe(document.documentElement, { childList: true, subtree: true });

    const reopenDescribedHelpPanels = (event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest('.control-help-popup')) return;
        const control = target?.closest('button, a, input, select, textarea, [role="button"], [role="menuitem"]');
        if (!control) return;
        for (const id of (control.getAttribute('aria-describedby') || '').split(/\s+/)) {
            document.getElementById(id)?.classList.remove('is-closed');
        }
    };
    document.addEventListener('pointerover', reopenDescribedHelpPanels, true);
    document.addEventListener('focusin', reopenDescribedHelpPanels, true);

    document.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const close = target?.closest('.control-help-close');
        if (!close) return;
        event.preventDefault();
        event.stopPropagation();
        const panel = close.closest('.control-help-popup');
        if (!panel) return;
        const trigger = panel.closest('.control-help-anchor')?.querySelector('button:not(.control-help-close), a')
            || document.querySelector(`[aria-describedby~="${panel.id}"]`);
        trigger?.focus({ preventScroll: true });
        panel.classList.add('is-closed');
    });
}

export const Toast = {
    /**
     * Show a toast notification
     * @param {string} message - Toast message
     * @param {string} type - Toast type ('ok', 'bad', 'warn', 'info')
     * @param {number} duration - Duration in ms
     */
    show(message, type = 'info', duration = 4200) {
        if (
            lastInteractedHelpPanel
            && Date.now() - lastInteractedHelpPanel.interactedAt <= HELP_PANEL_CONTEXT_TTL
            && document.getElementById(lastInteractedHelpPanel.id)
        ) {
            ControlHelpNotice.show(lastInteractedHelpPanel.id, message, type, duration);
            LOG.ui('Toast routed to triggering control help panel', {
                helpPanelId: lastInteractedHelpPanel.id,
                type,
            });
            return;
        }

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

export const ControlHelpNotice = {
    show(helpPanelId, message, type = 'info', duration = 4200) {
        const panel = document.getElementById(helpPanelId);
        if (!panel) {
            LOG.ui('Control help notification panel not found', { helpPanelId });
            return;
        }
        panel.classList.remove('is-closed');

        const icons = {
            ok: 'check-circle-fill',
            bad: 'x-circle-fill',
            warn: 'exclamation-triangle-fill',
            info: 'info-circle-fill',
        };
        const notice = document.createElement('section');
        notice.className = `leaflet-control-layers-list control-help-notification ${icons[type] ? type : 'info'}`;
        notice.setAttribute('role', type === 'bad' || type === 'warn' ? 'alert' : 'status');
        notice.setAttribute('aria-atomic', 'true');

        const icon = document.createElement('i');
        icon.className = `bi bi-${icons[type] ?? icons.info}`;
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = String(message);
        notice.append(icon, text);

        const noticeHost = panel.querySelector('.control-help-notifications') || panel;
        noticeHost.append(notice);
        panel.classList.add('has-notification');

        window.setTimeout(() => {
            notice.classList.add('is-leaving');
            window.setTimeout(() => {
                notice.remove();
                if (!panel.querySelector('.control-help-notification')) {
                    panel.classList.remove('has-notification');
                }
            }, 260);
        }, duration);
    },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONFIRM MODAL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const Confirm = {
    /**
     * Show a confirmation modal
     * @param {string} title - Modal title
     * @param {string} message - Modal message
     * @param {Object} options - Options
     * @param {string} options.okText - OK button text
     * @param {string} options.cancelText - Cancel button text
     * @param {string} options.type - Modal type ('warn', 'info')
     * @returns {Promise<boolean>} True if confirmed
     */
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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT ALL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export default {
    LOG,
    HTTP_STATUS,
    escHtml,
    formatISO,
    formatDate,
    formatRelativeTime,
    safeInt,
    safeFloat,
    clamp,
    formatNumber,
    formatFileSize,
    truncate,
    capitalize,
    toTitleCase,
    generateId,
    deepClone,
    deepMerge,
    isEmpty,
    chunk,
    shuffle,
    unique,
    groupBy,
    sleep,
    retry,
    debounce,
    throttle,
    isBrowser,
    isMobile,
    isTouchDevice,
    getUrlParams,
    getUrlParam,
    hexToRgb,
    rgbToHex,
    randomColor,
    haversineDistance,
    isInBbox,
    bboxCenter,
    Toast,
    Confirm,
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
