/**
 * @file FSQEventBus.js
 * @description Provides Fsqeventbus behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module FSQEventBus
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Fsqeventbus responsibility owned by this module.
 *
 * @exports
 * FSQEventBus
 *
 * @dependencies
 * - ./Telemetry.js
 * - ./Utils.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from './Telemetry.js';
import { LOG } from './Utils.js';

/**
 * @description Coordinates the FSQEventBus browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class FSQEventBus {
    /**
     * Initialize the Event Bus
     * @param {Object} options - Configuration options
     * @param {boolean} options.debug - Enable debug logging
     * @param {boolean} options.async - Enable async event handling
     */
    constructor(options = {}) {
        this._listeners = new Map();
        this._wildcardListeners = new Map();
        this._onceListeners = new Map();
        this._debug = options.debug || false;
        this._async = options.async !== false;
        this._idCounter = 0;
        this._eventHistory = [];
        this._maxHistory = 100;

        LOG.debug('EVENTBUS', 'EventBus initialized', { debug: this._debug, async: this._async });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // LISTENER MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Register an event listener
     * @param {string|string[]} event - Event name(s)
     * @param {Function} callback - Event handler
     * @param {Object} options - Listener options
     * @param {number} options.priority - Priority (higher = called first)
     * @param {Object} options.context - Context to bind to callback
     * @param {string} options.id - Custom listener ID
     * @returns {string} Listener ID
     */
    on(event, callback, options = {}) {
        const events = Array.isArray(event) ? event : [event];
        const listenerId = options.id || `listener_${++this._idCounter}`;

        const listener = {
            id: listenerId,
            callback,
            context: options.context || null,
            priority: options.priority || 0,
            once: false,
        };

        events.forEach(ev => {
            if (ev === '*') {
                this._wildcardListeners.set(listenerId, listener);
            } else {
                if (!this._listeners.has(ev)) {
                    this._listeners.set(ev, []);
                }
                this._listeners.get(ev).push(listener);
                // Sort by priority (higher first)
                this._listeners.get(ev).sort((a, b) => b.priority - a.priority);
            }
        });

        if (this._debug) {
            LOG.debug('EVENTBUS', `Listener registered: ${listenerId} -> ${events.join(', ')}`);
        }

        return listenerId;
    }

    /**
     * Register a one-time event listener
     * @param {string|string[]} event - Event name(s)
     * @param {Function} callback - Event handler
     * @param {Object} options - Listener options
     * @returns {string} Listener ID
     */
    once(event, callback, options = {}) {
        const events = Array.isArray(event) ? event : [event];
        const listenerId = options.id || `once_${++this._idCounter}`;

        const listener = {
            id: listenerId,
            callback,
            context: options.context || null,
            priority: options.priority || 0,
            once: true,
        };

        events.forEach(ev => {
            if (!this._onceListeners.has(ev)) {
                this._onceListeners.set(ev, []);
            }
            this._onceListeners.get(ev).push(listener);
            this._onceListeners.get(ev).sort((a, b) => b.priority - a.priority);
        });

        if (this._debug) {
            LOG.debug('EVENTBUS', `One-time listener registered: ${listenerId} -> ${events.join(', ')}`);
        }

        return listenerId;
    }

    /**
     * Remove an event listener
     * @param {string} listenerId - Listener ID to remove
     * @param {string} event - Optional event name to narrow removal
     * @returns {boolean} True if listener was removed
     */
    off(listenerId, event = null) {
        let removed = false;

        const removeFromMap = (map) => {
            for (const [ev, listeners] of map) {
                if (event && ev !== event) continue;
                const index = listeners.findIndex(l => l.id === listenerId);
                if (index !== -1) {
                    listeners.splice(index, 1);
                    removed = true;
                    if (listeners.length === 0) {
                        map.delete(ev);
                    }
                }
            }
        };

        // Remove from regular listeners
        removeFromMap(this._listeners);

        // Remove from once listeners
        removeFromMap(this._onceListeners);

        // Remove from wildcard listeners
        if (!event || event === '*') {
            if (this._wildcardListeners.has(listenerId)) {
                this._wildcardListeners.delete(listenerId);
                removed = true;
            }
        }

        if (removed && this._debug) {
            LOG.debug('EVENTBUS', `Listener removed: ${listenerId}`);
        }

        return removed;
    }

    /**
     * Remove all listeners for an event
     * @param {string} event - Event name
     */
    offAll(event) {
        if (event === '*') {
            this._wildcardListeners.clear();
        } else {
            this._listeners.delete(event);
            this._onceListeners.delete(event);
        }

        if (this._debug) {
            LOG.debug('EVENTBUS', `All listeners removed for: ${event}`);
        }
    }

    /**
     * Remove all listeners
     */
    clear() {
        this._listeners.clear();
        this._onceListeners.clear();
        this._wildcardListeners.clear();
        this._eventHistory = [];

        if (this._debug) {
            LOG.debug('EVENTBUS', 'All listeners cleared');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT EMISSION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Emit an event
     * @param {string} event - Event name
     * @param {*} data - Event data
     * @param {Object} options - Emission options
     * @param {boolean} options.async - Force async execution
     * @param {boolean} options.silent - Suppress debug logging
     * @returns {Promise<Array>} Array of listener results
     */
    emit(event, data = null, options = {}) {
        const asyncMode = options.async !== undefined ? options.async : this._async;

        if (!options.silent && this._debug) {
            LOG.debug('EVENTBUS', `Event emitted: ${event}`, { data: Telemetry.summarize(data) });
        }

        // Record history
        this._eventHistory.push({ event, data, timestamp: Date.now() });
        if (this._eventHistory.length > this._maxHistory) {
            this._eventHistory.shift();
        }

        const listeners = [];

        // Get regular listeners
        if (this._listeners.has(event)) {
            listeners.push(...this._listeners.get(event));
        }

        // Get once listeners
        if (this._onceListeners.has(event)) {
            const onceListeners = this._onceListeners.get(event);
            listeners.push(...onceListeners);
            // Clear once listeners after they've been added
            this._onceListeners.delete(event);
        }

        // Get wildcard listeners
        if (this._wildcardListeners.size > 0) {
            for (const [id, listener] of this._wildcardListeners) {
                listeners.push(listener);
            }
        }

        if (listeners.length === 0) {
            if (this._debug) {
                LOG.debug('EVENTBUS', `No listeners for event: ${event}`);
            }
            return asyncMode ? Promise.resolve([]) : [];
        }

        // Sort by priority
        listeners.sort((a, b) => b.priority - a.priority);

        // Execute listeners
        const results = [];
        const executeListener = (listener) => {
            try {
                const ctx = listener.context || null;
                const result = listener.callback.call(ctx, data, event);
                results.push({ listenerId: listener.id, result, success: true });
                return result;
            } catch (err) {
                LOG.error('EVENTBUS', `Listener error: ${listener.id}`, { error: err.message });
                results.push({ listenerId: listener.id, error: err, success: false });
                // Don't throw, continue with other listeners
                return null;
            }
        };

        if (asyncMode) {
            // Execute sequentially in async mode
            return new Promise((resolve) => {
                const executeNext = (index) => {
                    if (index >= listeners.length) {
                        resolve(results);
                        return;
                    }
                    const listener = listeners[index];
                    const result = executeListener(listener);
                    
                    // If result is a promise, wait for it
                    if (result instanceof Promise) {
                        result
                            .then(() => executeNext(index + 1))
                            .catch(() => executeNext(index + 1));
                    } else {
                        executeNext(index + 1);
                    }
                };
                executeNext(0);
            });
        } else {
            // Execute synchronously
            listeners.forEach(listener => executeListener(listener));
            return results;
        }
    }

    /**
     * Emit an event and wait for all listeners to complete (async)
     * @param {string} event - Event name
     * @param {*} data - Event data
     * @returns {Promise<Array>} Array of listener results
     */
    async emitAsync(event, data = null) {
        return this.emit(event, data, { async: true });
    }

    /**
     * Emit an event synchronously
     * @param {string} event - Event name
     * @param {*} data - Event data
     * @returns {Array} Array of listener results
     */
    emitSync(event, data = null) {
        return this.emit(event, data, { async: false });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT HISTORY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Get event history
     * @param {number} limit - Maximum number of events to return
     * @returns {Array} Event history
     */
    getHistory(limit = 0) {
        if (limit > 0) {
            return this._eventHistory.slice(-limit);
        }
        return this._eventHistory;
    }

    /**
     * Clear event history
     */
    clearHistory() {
        this._eventHistory = [];
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UTILITY METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    /**
     * Check if an event has listeners
     * @param {string} event - Event name
     * @returns {boolean} True if event has listeners
     */
    hasListeners(event) {
        return this._listeners.has(event) || 
               this._onceListeners.has(event) || 
               this._wildcardListeners.size > 0;
    }

    /**
     * Get the number of listeners for an event
     * @param {string} event - Event name
     * @returns {number} Number of listeners
     */
    listenerCount(event) {
        let count = 0;
        if (this._listeners.has(event)) {
            count += this._listeners.get(event).length;
        }
        if (this._onceListeners.has(event)) {
            count += this._onceListeners.get(event).length;
        }
        if (event === '*') {
            count += this._wildcardListeners.size;
        }
        return count;
    }

    /**
     * Get all registered event names
     * @returns {string[]} Array of event names
     */
    getEvents() {
        const events = new Set();
        this._listeners.forEach((_, key) => events.add(key));
        this._onceListeners.forEach((_, key) => events.add(key));
        if (this._wildcardListeners.size > 0) {
            events.add('*');
        }
        return Array.from(events);
    }

    /**
     * Enable or disable debug mode
     * @param {boolean} enabled - Debug mode state
     */
    setDebug(enabled) {
        this._debug = enabled;
        LOG.debug('EVENTBUS', `Debug mode ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Enable or disable async mode
     * @param {boolean} enabled - Async mode state
     */
    setAsync(enabled) {
        this._async = enabled;
        LOG.debug('EVENTBUS', `Async mode ${enabled ? 'enabled' : 'disabled'}`);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        this.clear();
        this._eventHistory = [];
        LOG.debug('EVENTBUS', 'EventBus destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(FSQEventBus);
export default FSQEventBus;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
