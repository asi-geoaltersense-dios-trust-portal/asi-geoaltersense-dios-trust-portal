/**
 * @file HealthStatus.js
 * @description Provides Healthstatus behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module HealthStatus
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Healthstatus responsibility owned by this module.
 *
 * @exports
 * gatewayHealthState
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
/**
 * @description Executes the gatewayHealthState operation.
 *
 * @param {*} [response] - Input value accepted by this function.
 *
 * @returns {*} Operation result.
 * @throws {Error} If the operation cannot complete.
 */
export function gatewayHealthState(response) {
    const health = response?.health && typeof response.health === 'object'
        ? response.health
        : response;

    const overall = String(health?.overall ?? '').toUpperCase();
    if (overall === 'READY') return 'healthy';
    if (overall === 'DEGRADED') return 'degraded';
    if (overall === 'NOT_READY') return 'degraded';

    const status = String(health?.status ?? '').toLowerCase();
    if (status === 'healthy' || status === 'ok' || status === 'ready') return 'healthy';
    if (status === 'degraded' || status === 'unhealthy' || status === 'error') return 'degraded';

    return 'unknown';
}
