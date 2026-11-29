import { config } from '../core/FSQConfig.js';

/**
 * Authenticated Mercury evidence-report contract.
 * The Portal loads report data only from the authenticated Gateway.
 * 
 * © 2026 Arybit Technologies. All rights reserved.
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

/**
 * Load and validate the authenticated Gateway report for a completed Mercury mission.
 * Only report metadata and the evidence-bounded summary are returned to UI consumers.
 */
export async function loadMercuryEvidenceAtlas(missionId, apiRequest) {
    if (typeof missionId !== 'string' || !/^mercury_[a-f0-9]{32}$/.test(missionId)) {
        throw new TypeError('A valid Mercury mission ID is required.');
    }
    if (typeof apiRequest !== 'function') {
        throw new TypeError('An authenticated API request function is required.');
    }

    const report = await apiRequest(missionId);
    if (report?.error) {
        throw new Error(
            typeof report.error.message === 'string'
                ? report.error.message
                : 'Mercury mission report request failed.'
        );
    }
    if (
        report?.report_schema_version !== config.MERCURY_CONTEXT.reportSchemaVersion
        || report?.report_type !== config.MERCURY_CONTEXT.reportType
        || report?.mission?.mission_id !== missionId
        || ![report.mission.status, report.mission.aoi_id, report.mission.completed_at].every(
            (value) => value === null || value === undefined || typeof value === 'string'
        )
        || !report.summary
        || (report.summary.interpretation != null && typeof report.summary.interpretation !== 'string')
        || (
            report.summary.scientific_validation_status != null
            && typeof report.summary.scientific_validation_status !== 'string'
        )
        || !Array.isArray(report.summary.missing_evidence)
        || !report.summary.missing_evidence.every((item) => typeof item === 'string')
        || !Array.isArray(report.summary.scientific_limitations)
        || !report.summary.scientific_limitations.every((item) => typeof item === 'string')
    ) {
        throw new Error('Mercury report did not match the supported evidence-report schema.');
    }

    return {
        mission: {
            mission_id: report.mission.mission_id,
            status: report.mission.status,
            aoi_id: report.mission.aoi_id,
            completed_at: report.mission.completed_at,
        },
        summary: {
            interpretation: report.summary.interpretation,
            scientific_validation_status: report.summary.scientific_validation_status,
            missing_evidence: report.summary.missing_evidence,
            scientific_limitations: report.summary.scientific_limitations,
        },
    };
}