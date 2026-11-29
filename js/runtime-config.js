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
