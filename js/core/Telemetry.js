/**
 * @file Telemetry.js
 * @description Provides Telemetry behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module Telemetry
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Telemetry responsibility owned by this module.
 *
 * @exports
 * Telemetry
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
const SENSITIVE_KEY_PATTERN = /authorization|token|secret|password|credential|api[-_]?key|cookie|session|email|phone|address|latitude|longitude|coordinates|geometry|prompt|content|message|record|sample|population|name/i;

function isEnabled() {
    return typeof window === 'undefined'
        || window.GEOALTERSENSE_CONFIG?.LOGGING_ENABLED !== false;
}

function log(event, details = {}, level = 'info') {
    if (!isEnabled() || typeof console === 'undefined') return;

    const write = typeof console[level] === 'function' ? console[level] : console.info;
    write.call(console, '[GeoAlterSense telemetry]', {
        timestamp: new Date().toISOString(),
        event,
        ...details,
    });
}

function summarizeData(value, depth = 0) {
    if (value === null) return { type: 'null' };
    if (Array.isArray(value)) {
        return {
            type: 'array',
            length: value.length,
            itemTypes: [...new Set(value.slice(0, 5).map((item) => summarizeData(item, depth + 1).type))],
        };
    }

    if (typeof value === 'object') {
        if (depth >= 3) return { type: 'object' };

        const typeCounts = {};
        let fieldCount = 0;
        for (const [key, item] of Object.entries(value)) {
            if (SENSITIVE_KEY_PATTERN.test(key)) continue;
            fieldCount += 1;
            const type = summarizeData(item, depth + 1).type;
            typeCounts[type] = (typeCounts[type] || 0) + 1;
        }

        return { type: 'object', fieldCount, fieldTypes: typeCounts };
    }

    if (typeof value === 'string') return { type: 'string', length: value.length };
    return { type: typeof value };
}

function summarizeBody(body) {
    if (body === null || body === undefined) return { type: 'empty' };

    if (typeof FormData !== 'undefined' && body instanceof FormData) {
        return { type: 'form-data', fieldCount: [...body.keys()].length };
    }
    if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
        return { type: 'url-encoded', fieldCount: [...body.keys()].length };
    }
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
        return { type: 'blob', mediaType: body.type || 'unknown', size: body.size };
    }
    if (typeof body === 'string') {
        try {
            return summarizeData(JSON.parse(body));
        } catch {
            return { type: 'string', length: body.length };
        }
    }
    if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) {
        return { type: 'array-buffer', byteLength: body.byteLength };
    }
    return summarizeData(body);
}

function safeUrl(input) {
    try {
        const rawUrl = typeof Request !== 'undefined' && input instanceof Request ? input.url : String(input);
        const url = new URL(rawUrl, window.location.href);
        const collectionSegments = new Set([
            'missions', 'mission', 'datasets', 'collections', 'items',
            'users', 'zones', 'scenes', 'jobs', 'reports', 'files', 'targets',
        ]);
        const segments = url.pathname.split('/');
        const path = segments
            .map((segment, index) => {
                const previousSegment = segments[index - 1]?.toLowerCase();
                if (segment === 'me') return segment;
                return collectionSegments.has(previousSegment)
                    || /^[0-9]{4,}$/.test(segment)
                    || /^[\da-f]{8}-[\da-f-]{27,}$/i.test(segment)
                    || /^(?:mission|job|task|user|scene|collection|file|target)[-_][\w-]+$/i.test(segment)
                    ? ':id'
                    : segment.length > 40 ? ':redacted' : segment;
            })
            .join('/');
        return `${url.origin}${path}`;
    } catch {
        return '[unavailable]';
    }
}

function summarizeElement(target) {
    if (!(target instanceof Element)) return {};
    const element = target.closest('button, a, input, select, textarea, form, [role="button"]') || target;
    const details = {
        element: element.tagName.toLowerCase(),
        role: element.getAttribute('role') || undefined,
    };
    if (element.id && !SENSITIVE_KEY_PATTERN.test(element.id)) details.elementId = element.id;
    if (element instanceof HTMLInputElement) details.inputType = element.type;
    return details;
}

function installFetchInstrumentation() {
    if (typeof window.fetch !== 'function' || window.fetch.__geoAlterSenseTelemetry) return;

    const originalFetch = window.fetch.bind(window);
    const requestMetadata = new WeakMap();
    const instrumentedFetch = async (input, init = {}) => {
        const requestMethod = typeof Request !== 'undefined' && input instanceof Request
            ? input.method
            : 'GET';
        const method = (init.method || requestMethod).toUpperCase();
        const startedAt = performance.now();
        const metadata = {
            method,
            url: safeUrl(input),
            requestData: init.body !== undefined
                ? summarizeBody(init.body)
                : typeof Request !== 'undefined' && input instanceof Request
                    ? { type: 'request-body', available: Boolean(input.body) }
                    : { type: 'empty' },
        };
        let isSessionProbe = false;
        try {
            const rawUrl = typeof Request !== 'undefined' && input instanceof Request
                ? input.url
                : String(input);
            isSessionProbe = new URL(rawUrl, window.location.href).pathname.replace(/\/+$/, '').endsWith('/users/me');
        } catch {}
        if (!isSessionProbe) log('api.request', metadata);

        try {
            const response = await originalFetch(input, init);
            requestMetadata.set(response, metadata);
            if (!isSessionProbe || response.ok) {
                log('api.response', {
                    ...metadata,
                    status: response.status,
                    ok: response.ok,
                    durationMs: Math.round(performance.now() - startedAt),
                    contentType: response.headers.get('content-type')?.split(';')[0] || 'unknown',
                    requestId: response.headers.get('x-request-id') || undefined,
                }, response.ok ? 'info' : 'warn');
            }
            return response;
        } catch (error) {
            if (!isSessionProbe) {
                log('api.failure', {
                    ...metadata,
                    errorType: error?.name || 'Error',
                    durationMs: Math.round(performance.now() - startedAt),
                }, 'error');
            }
            throw error;
        }
    };

    instrumentedFetch.__geoAlterSenseTelemetry = true;
    window.fetch = instrumentedFetch;

    if (typeof Response !== 'undefined') {
        const readers = {
            json: (data) => summarizeData(data),
            text: (data) => ({ type: 'string', length: data.length }),
            blob: (data) => ({ type: 'blob', mediaType: data.type || 'unknown', size: data.size }),
            arrayBuffer: (data) => ({ type: 'array-buffer', byteLength: data.byteLength }),
        };
        for (const [readerName, summarize] of Object.entries(readers)) {
            const originalReader = Response.prototype[readerName];
            if (typeof originalReader !== 'function' || originalReader.__geoAlterSenseTelemetry) continue;

            const instrumentedReader = async function (...args) {
                const data = await originalReader.apply(this, args);
                const request = requestMetadata.get(this);
                log('api.response.data', {
                    method: request?.method,
                    url: request?.url,
                    data: summarize(data),
                });
                return data;
            };
            instrumentedReader.__geoAlterSenseTelemetry = true;
            Response.prototype[readerName] = instrumentedReader;
        }
    }
}

function installXhrInstrumentation() {
    if (typeof XMLHttpRequest === 'undefined' || XMLHttpRequest.prototype.open.__geoAlterSenseTelemetry) return;

    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url, ...args) {
        this.__geoAlterSenseRequest = { method: String(method).toUpperCase(), url: safeUrl(url) };
        return originalOpen.call(this, method, url, ...args);
    };
    XMLHttpRequest.prototype.open.__geoAlterSenseTelemetry = true;

    XMLHttpRequest.prototype.send = function (body) {
        const metadata = this.__geoAlterSenseRequest || { method: 'UNKNOWN', url: '[unavailable]' };
        const startedAt = performance.now();
        log('api.request', { ...metadata, requestData: summarizeBody(body), transport: 'xhr' });
        this.addEventListener('loadend', () => {
            log('api.response', {
                ...metadata,
                transport: 'xhr',
                status: this.status,
                ok: this.status >= 200 && this.status < 300,
                durationMs: Math.round(performance.now() - startedAt),
            }, this.status >= 200 && this.status < 300 ? 'info' : 'warn');
        }, { once: true });
        return originalSend.call(this, body);
    };
    XMLHttpRequest.prototype.send.__geoAlterSenseTelemetry = true;
}

function installUiInstrumentation() {
    if (typeof document === 'undefined' || document.documentElement.dataset.telemetryInstalled) return;
    document.documentElement.dataset.telemetryInstalled = 'true';

    for (const eventName of ['click', 'change', 'submit']) {
        document.addEventListener(eventName, (event) => {
            log(`ui.${eventName}`, summarizeElement(event.target));
        }, true);
    }
}

function installErrorInstrumentation() {
    if (typeof window === 'undefined' || window.__geoAlterSenseErrorsInstalled) return;
    window.__geoAlterSenseErrorsInstalled = true;

    window.addEventListener('error', (event) => {
        log('runtime.error', {
            errorType: event.error?.name || 'Error',
            source: event.filename ? safeUrl(event.filename) : undefined,
            line: Number.isInteger(event.lineno) ? event.lineno : undefined,
        }, 'error');
    });
    window.addEventListener('unhandledrejection', (event) => {
        log('runtime.unhandled_rejection', {
            errorType: event.reason?.name || typeof event.reason,
        }, 'error');
    });
}

export const Telemetry = {
    record(event, details = {}, level = 'info') {
        log(event, details, level);
    },

    summarize(value) {
        return summarizeData(value);
    },

    install() {
        if (typeof window === 'undefined' || !isEnabled() || window.__geoAlterSenseTelemetryInstalled) return;
        window.__geoAlterSenseTelemetryInstalled = true;
        installFetchInstrumentation();
        installXhrInstrumentation();
        installUiInstrumentation();
        installErrorInstrumentation();
        log('app.observability_ready', {
            methodTracing: window.GEOALTERSENSE_CONFIG?.LOG_METHOD_CALLS !== false,
        });
    },

    instrumentClass(ClassType, className = ClassType?.name || 'AnonymousClass') {
        if (
            typeof window === 'undefined'
            || !isEnabled()
            || window.GEOALTERSENSE_CONFIG?.LOG_METHOD_CALLS === false
            || !ClassType?.prototype
            || ClassType.prototype.__geoAlterSenseInstrumented
        ) {
            return;
        }

        const instrumentMethods = (target, isStatic = false) => {
            for (const key of Reflect.ownKeys(target)) {
                if (
                    key === 'constructor'
                    || (isStatic && ['length', 'name', 'prototype', 'caller', 'arguments'].includes(key))
                ) continue;
                const descriptor = Object.getOwnPropertyDescriptor(target, key);
                if (typeof descriptor?.value !== 'function') continue;

                const method = descriptor.value;
                descriptor.value = function (...args) {
                    if (typeof console !== 'undefined') {
                        console.log('[GeoAlterSense method]', className, String(key));
                    }
                    return method.apply(this, args);
                };
                Object.defineProperty(target, key, descriptor);
            }
        };

        instrumentMethods(ClassType.prototype);
        instrumentMethods(ClassType, true);

        Object.defineProperty(ClassType.prototype, '__geoAlterSenseInstrumented', { value: true });
    },
};
