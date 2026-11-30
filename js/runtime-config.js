/**
 * @file runtime-config.js
 * @description Provides Runtime Config behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module runtime-config
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Runtime Config responsibility owned by this module.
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
// Optional deployment configuration for ASI Mercury Node UI / GeoAlterSense.
//
// Production builds may leave this file empty; FSQConfig.js then uses its
// built-in production gateway defaults.
//
// Local / staging deploys MUST set window.GEOALTERSENSE_CONFIG (or this file)
// so the browser does not silently call production endpoints. Example:
//
//   globalThis.GEOALTERSENSE_CONFIG = Object.freeze({
//     API_BASE: 'https://127.0.0.1:8443',
//     AUTH_API_BASE: 'https://127.0.0.1:8443',
//     AUTH_UI_BASE: `${window.location.origin}/account`,
//     GEOALTERSENSE_API_BASE: 'https://127.0.0.1:8443/geoaltersense',
//     LOGGING_ENABLED: true,
//     LOG_METHOD_CALLS: false, // Explicitly disable method-name-only console traces.
//   });
//
// Azure install-web-remote.sh rewrites this file on the target host with the
// approved gateway origin for that environment. Do not commit host secrets.
