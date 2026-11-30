/**
 * @file MercuryController.js
 * @description Provides Mercurycontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module MercuryController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Mercurycontroller responsibility owned by this module.
 *
 * @exports
 * MercuryController
 *
 * @dependencies
 * - ../core/Telemetry.js
 * - ../core/Utils.js?v=20261128-0901
 * - ../core/FSQConfig.js
 * - ./AtlasData.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
import { Telemetry } from '../core/Telemetry.js';
import { ControlHelpNotice } from '../core/Utils.js?v=20261128-0901';
import { config } from '../core/FSQConfig.js';
import { loadMercuryEvidenceAtlas } from './AtlasData.js';

const providerCredentialFields = [
    'worldpop_api_key',
    'opentopography_api_key',
    'usgs_m2m_api_token',
    'nasa_earthdata_token',
    'cds_api_key',
    'un_population_api_key',
    'healthsites_api_key',
    'dhs_api_key',
    'mining_cadastre_api_token',
    'national_environment_api_token',
    'copernicus_client_id',
    'copernicus_client_secret',
    'copernicus_username',
    'copernicus_password',
];

const defaultAssistantObjective = 'Help scope an evidence-bounded Mercury environmental investigation for the selected area. Clarify authorized data sources, distinguish direct measurements from environmental proxies, and identify field or laboratory validation gaps. Do not claim imagery acquisition, contamination, human exposure, or health outcomes.';

const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

/**
 * @description Coordinates the MercuryController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class MercuryController {
    constructor({ app }) {
        if (!app || typeof app._apiRequest !== 'function') {
            throw new TypeError('MercuryController requires the existing authenticated workspace API');
        }

        this.app = app;
        this.catalogStatus = document.getElementById('mercuryCatalogStatus');
        this.catalogList = document.getElementById('mercuryCatalogList');
        this.priorityForm = document.getElementById('mercuryPriorityForm');
        this.priorityResult = document.getElementById('mercuryPriorityResult');
        this.measurementForm = document.getElementById('mercuryMeasurementForm');
        this.measurementResult = document.getElementById('mercuryMeasurementResult');
        this.workspace = document.getElementById('mercuryWorkspace');
        this.brainPanel = document.getElementById('aarabBrainPanel');
        this.workspaceSlot = document.getElementById('aarabBrainWorkspaceSlot');
        this.missionHistoryPanel = document.getElementById('mercuryMissionHistoryPanel');
        this.evidenceAtlasPanel = document.getElementById('mercuryEvidenceAtlasPanel');
        if (!this.workspace || !this.brainPanel || !this.workspaceSlot) {
            throw new Error('Mercury workspace requires the AARAB Brain panel container');
        }
        this.workspaceSlot.append(this.workspace);
        this.assistantObjective = defaultAssistantObjective;
        this.pendingComposerWorkflow = null;
        this.missionForm = document.getElementById('mercuryMissionForm');
        this.missionResult = document.getElementById('mercuryMissionResult');
        this.missionHistory = document.getElementById('mercuryMissionHistory');
        this.missionHistoryStatus = document.getElementById('mercuryMissionHistoryStatus');
        this.evidenceAtlas = document.getElementById('mercuryEvidenceAtlas');
        this.evidenceAtlasStatus = document.getElementById('mercuryEvidenceAtlasStatus');
        this.providerCredentialsStatus = document.getElementById('mercuryProviderCredentialsStatus');
        this.missionId = null;
        this.missionPollTimer = null;
        this.mercuryMissionLayer = null;
        this.mercuryMissionControl = null;
        this.mercuryHydrologyLayer = null;
        this.mercuryStreamLayer = null;
        this.mercuryRoadNetworkLayer = null;
        this.mercurySurfaceChangeLayer = null;
        this.mercurySurfaceChangeControl = null;
        this.mercurySurfaceChangeLegend = null;
        this.catalogSummary = '';
        this._bind();
        for (let index = 0; index < 3; index += 1) this._addIndicatorRow();
    }

    _bind() {
        document.getElementById('openMercuryWorkspace')?.addEventListener('click', () => {
            this._openFromHelpPanel(
                'mercuryWorkspaceButtonHelp',
                'Opening the Mercury investigation workspace…',
                () => this.openMissionWorkspace()
            );
        });
        document.getElementById('openProviderCredentials')?.addEventListener('click', () => {
            this._openFromHelpPanel(
                'providerCredentialsButtonHelp',
                'Opening dataset provider credentials…',
                () => this.openProviderCredentials()
            );
        });
        document.getElementById('openMercuryAssistant')?.addEventListener('click', () => {
            this._openFromHelpPanel('assistantButtonHelp', 'Opening Mercury investigation guidance…', () => this.openAssistant());
        });
        document.getElementById('openMercuryCatalog')?.addEventListener('click', () => {
            this._openFromHelpPanel('mercuryCatalogButtonHelp', 'Opening the Mercury dataset catalog…', () => this.openCatalogWorkspace());
        });
        document.getElementById('openMercuryPriority')?.addEventListener('click', () => {
            this._openFromHelpPanel('mercuryPriorityButtonHelp', 'Opening exploratory investigation priority…', () => this.openPriorityWorkspace());
        });
        document.getElementById('openMercuryMeasurement')?.addEventListener('click', () => {
            this._openFromHelpPanel('mercuryMeasurementButtonHelp', 'Opening environmental sample validation…', () => this.openMeasurementWorkspace());
        });
        for (const id of ['aarabBrainToggle', 'aarabBrainAssistantToggle', 'aarabBrainProviderToggle']) {
            document.getElementById(id)?.addEventListener('click', () => {
                if (this.brainPanel.dataset.collapsed !== 'true') this._cancelSensitiveComposerWorkflow();
            }, { capture: true });
        }
        document.getElementById('mercuryAssistantSubmit')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'assistant',
                defaultAssistantObjective,
                'mercuryAssistantSubmitButtonHelp'
            );
        });
        document.getElementById('aarabBrainClose')?.addEventListener('click', () => this._closeWorkspace());
        document.getElementById('aarabBrainAssistantClose')?.addEventListener('click', () => this._closeWorkspace());
        document.getElementById('aarabBrainProviderClose')?.addEventListener('click', () => this._closeWorkspace());
        document.getElementById('reloadMercuryCatalog')?.addEventListener('click', () => this.loadCatalog());
        document.getElementById('mercuryCatalogFilter')?.addEventListener('input', (event) => {
            this._filterCatalog(event.currentTarget.value);
        });
        document.getElementById('mercuryCatalogComposerTrigger')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'catalog-filter',
                'Filter the loaded Mercury catalog for: ',
                'mercuryCatalogComposerHelp'
            );
        });
        document.getElementById('mercuryPriorityComposerTrigger')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'priority',
                JSON.stringify({
                    aoi_id: '',
                    indicators: [
                        { name: '', value_0_to_1: null, source_id: '', observed: true },
                        { name: '', value_0_to_1: null, source_id: '', observed: true },
                        { name: '', value_0_to_1: null, source_id: '', observed: true },
                    ],
                }, null, 2),
                'mercuryPriorityComposerHelp'
            );
        });
        document.getElementById('mercuryMeasurementComposerTrigger')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'measurement',
                '[\n  \n]',
                'mercuryMeasurementComposerHelp'
            );
        });
        document.getElementById('mercuryMissionComposerTrigger')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'mission',
                JSON.stringify({
                    aoi_id: 'selected_aoi',
                    objective: '',
                    mercury_measurements: [],
                    population_context: null,
                    health_facilities: [],
                    road_network_nodes: [],
                    road_network_segments: [],
                    communities: [],
                    mining_site_context: [],
                    surface_water_context: [],
                    population_raster: null,
                }, null, 2),
                'mercuryMissionComposerHelp'
            );
        });
        document.getElementById('mercuryProviderCredentialsComposerTrigger')?.addEventListener('click', () => {
            this.openComposerWorkflow(
                'provider-credentials',
                '{}',
                'mercuryProviderCredentialsComposerHelp'
            );
        });
        document.getElementById('clearMercuryProviderCredentials')?.addEventListener('click', () => {
            this._clearProviderCredentials();
        });
        document.getElementById('approveMercuryMission')?.addEventListener('click', () => this._approveMission());
        document.getElementById('refreshMercuryMission')?.addEventListener('click', () => this._refreshMissionStatus());
        document.getElementById('downloadMercuryReport')?.addEventListener('click', () => this._downloadMissionReport());
        document.getElementById('cancelMercuryMission')?.addEventListener('click', () => this._cancelMission());
        document.getElementById('retryMercuryMission')?.addEventListener('click', () => this._retryMission());
        document.getElementById('loadMercuryMissionHistory')?.addEventListener('click', () => {
            if (this.missionHistoryPanel) this.missionHistoryPanel.hidden = false;
            document.getElementById('loadMercuryMissionHistory')?.setAttribute('aria-expanded', 'true');
            this.loadMissionHistory();
        });
        document.getElementById('loadMercuryEvidenceAtlas')?.addEventListener('click', () => {
            if (this.evidenceAtlasPanel) this.evidenceAtlasPanel.hidden = false;
            document.getElementById('loadMercuryEvidenceAtlas')?.setAttribute('aria-expanded', 'true');
            this._loadEvidenceAtlas();
        });
        document.getElementById('mercuryDrawAoi')?.addEventListener('click', () => {
            ControlHelpNotice.show('mercuryDrawAoiButtonHelp', 'Select a rectangular investigation area on the map.', 'info');
            this._closeWorkspace();
            try {
                this.app.beginMercuryAreaSelection();
            } catch (error) {
                this._showWorkspace('full');
                ControlHelpNotice.show('mercuryDrawAoiButtonHelp', error.message, 'bad');
            }
        });
        document.getElementById('mercuryUseMapExtent')?.addEventListener('click', () => {
            try {
                this.app.useCurrentMapExtentAsMercuryAoi();
                ControlHelpNotice.show(
                    'mercuryUseMapExtentButtonHelp',
                    'Current map extent set as a rectangular investigation area, not a watershed or catchment.',
                    'ok'
                );
            } catch (error) {
                ControlHelpNotice.show('mercuryUseMapExtentButtonHelp', error.message, 'bad');
            }
        });
        document.getElementById('mercurySearchImagery')?.addEventListener('click', () => {
            this._searchImagery();
        });
    }

    async _openFromHelpPanel(helpPanelId, message, openAction) {
        ControlHelpNotice.show(helpPanelId, message, 'info', 8000);
        try {
            const opened = await openAction();
            if (opened === false) {
                ControlHelpNotice.show(helpPanelId, 'Please sign in before opening this Mercury panel.', 'warn');
            } else if (opened === null) {
                ControlHelpNotice.show(helpPanelId, 'This Mercury panel is unavailable.', 'bad');
            }
        } catch (error) {
            Telemetry.record('mercury.workspace.open_failed', { errorType: error?.name || 'Error' }, 'error');
            ControlHelpNotice.show(helpPanelId, 'Could not open this Mercury panel. Please try again.', 'bad');
        }
    }

    async open() {
        if (!this.workspace || !this.brainPanel) return null;
        if (typeof this.app._requireAuth === 'function' && !this.app._requireAuth({ redirect: false, showToast: false })) return false;
        this._showWorkspace();
        await Promise.all([
            this.loadCatalog(),
            this._loadProviderCredentials(),
        ]);
        return true;
    }

    _resetSensitiveComposer() {
        const composerPrompt = document.getElementById('prompt');
        if (!(composerPrompt instanceof HTMLTextAreaElement)) return;
        composerPrompt.value = '';
        composerPrompt.maxLength = 8000;
        composerPrompt.spellcheck = true;
        composerPrompt.removeAttribute('autocomplete');
        composerPrompt.removeAttribute('autocapitalize');
        composerPrompt.setAttribute('aria-label', 'Message to GeoAlterSense investigation assistant');
        composerPrompt.placeholder = 'Ask GeoAlterSense for help planning a bounded Mercury environmental investigation…';
        composerPrompt.dispatchEvent(new Event('input', { bubbles: true }));
    }

    async openProviderCredentials() {
        if (!this.workspace || !this.brainPanel) return null;
        if (typeof this.app._requireAuth === 'function' && !this.app._requireAuth({ redirect: false, showToast: false })) return false;
        this._showProviderCredentialsWorkspace();
        await this._loadProviderCredentials();
        return this._focusWorkspaceSection('mercuryProviderCredentialsTitle');
    }

    async openMissionWorkspace() {
        if (!this.workspace || !this.brainPanel) return null;
        if (typeof this.app._requireAuth === 'function' && !this.app._requireAuth({ redirect: false, showToast: false })) return false;
        this._showMissionWorkspace();
        return this._focusWorkspaceSection('mercuryMissionTitle');
    }

    openCatalogWorkspace() {
        return this._openWorkspaceSection({
            view: 'catalog',
            icon: 'bi-database',
            title: 'Catalogued context datasets',
            sectionTitleId: 'mercuryCatalogTitle',
            load: () => this.loadCatalog(),
        });
    }

    openPriorityWorkspace() {
        return this._openWorkspaceSection({
            view: 'priority',
            icon: 'bi-bar-chart-steps',
            title: 'Exploratory investigation priority',
            sectionTitleId: 'mercuryPriorityTitle',
        });
    }

    openMeasurementWorkspace() {
        return this._openWorkspaceSection({
            view: 'measurement',
            icon: 'bi-clipboard2-pulse',
            title: 'Validate environmental sample metadata',
            sectionTitleId: 'mercuryMeasurementTitle',
        });
    }

    async _openWorkspaceSection({ view, icon, title, sectionTitleId, load }) {
        if (!this.workspace || !this.brainPanel) return null;
        if (typeof this.app._requireAuth === 'function' && !this.app._requireAuth({ redirect: false, showToast: false })) return false;
        this._showSectionWorkspace(view, icon, title);
        if (load) await load();
        return this._focusWorkspaceSection(sectionTitleId);
    }

    _showWorkspace() {
        this.workspace.hidden = false;
        this.brainPanel.dataset.workspaceOpen = 'true';
        this.brainPanel.dataset.workspaceView = 'full';
        this.workspace.dataset.view = 'full';
        this.workspace.setAttribute('aria-labelledby', 'mercuryWorkspaceTitle');
        document.getElementById('aarabBrainAssistantHeading').hidden = true;
        document.getElementById('aarabBrainProviderHeading').hidden = true;
        this._setBrainPanelExpanded(true, true);
    }

    _showAssistantWorkspace() {
        this._cancelSensitiveComposerWorkflow();
        this.workspace.hidden = false;
        this.brainPanel.dataset.workspaceOpen = 'true';
        this.brainPanel.dataset.workspaceView = 'assistant';
        this.workspace.dataset.view = 'assistant';
        this._setWorkspacePanelHeading(
            'GeoAlterSense™ · Mercury investigation workflow',
            'bi-droplet-half',
            'Mercury Exposure-Risk Intelligence',
        );
        this.workspace.setAttribute('aria-labelledby', 'mercuryPanelViewTitle');
        document.getElementById('aarabBrainProviderHeading').hidden = true;
        this._setBrainPanelExpanded(true, true);
    }

    _showMissionWorkspace() {
        this._cancelSensitiveComposerWorkflow();
        this.workspace.hidden = false;
        this.brainPanel.dataset.workspaceOpen = 'true';
        this.brainPanel.dataset.workspaceView = 'mission';
        this.workspace.dataset.view = 'mission';
        this._setWorkspacePanelHeading(
            'GeoAlterSense™ · Mercury investigation workflow',
            'bi-clipboard2-check',
            'Create an evidence-bounded investigation mission',
        );
        this.workspace.setAttribute('aria-labelledby', 'mercuryPanelViewTitle');
        document.getElementById('aarabBrainProviderHeading').hidden = true;
        this._setBrainPanelExpanded(true, true);
    }

    _showSectionWorkspace(view, icon, title) {
        this._cancelSensitiveComposerWorkflow();
        this.workspace.hidden = false;
        this.brainPanel.dataset.workspaceOpen = 'true';
        this.brainPanel.dataset.workspaceView = view;
        this.workspace.dataset.view = view;
        this._setWorkspacePanelHeading(
            'GeoAlterSense™ · Mercury investigation workflow',
            icon,
            title,
        );
        this.workspace.setAttribute('aria-labelledby', 'mercuryPanelViewTitle');
        document.getElementById('aarabBrainProviderHeading').hidden = true;
        this._setBrainPanelExpanded(true, true);
    }

    _showProviderCredentialsWorkspace() {
        this.workspace.hidden = false;
        this.brainPanel.dataset.workspaceOpen = 'true';
        this.brainPanel.dataset.workspaceView = 'provider';
        this.workspace.dataset.view = 'provider';
        document.getElementById('aarabBrainAssistantHeading').hidden = true;
        document.getElementById('aarabBrainProviderHeading').hidden = false;
        this.workspace.setAttribute('aria-labelledby', 'mercuryProviderPanelTitle');
        this._setBrainPanelExpanded(true, true);
    }

    _setWorkspacePanelHeading(eyebrow, icon, title) {
        document.getElementById('mercuryPanelViewEyebrow').textContent = eyebrow;
        document.getElementById('mercuryPanelViewIcon').className = `bi ${icon}`;
        document.getElementById('mercuryPanelViewTitleText').textContent = title;
        document.getElementById('aarabBrainAssistantHeading').hidden = false;
    }

    _cancelSensitiveComposerWorkflow() {
        if (this.pendingComposerWorkflow?.type !== 'provider-credentials') return;
        this.pendingComposerWorkflow = null;
        this._resetSensitiveComposer();
    }

    _closeWorkspace() {
        this._cancelSensitiveComposerWorkflow();
        this.workspace.hidden = true;
        this.brainPanel.dataset.workspaceOpen = 'false';
        this.brainPanel.dataset.workspaceView = 'brain';
        this.workspace.dataset.view = 'full';
        this.workspace.setAttribute('aria-labelledby', 'mercuryWorkspaceTitle');
        document.getElementById('aarabBrainAssistantHeading').hidden = true;
        document.getElementById('aarabBrainProviderHeading').hidden = true;
        this._setBrainPanelExpanded(false, false);
    }

    _setBrainPanelExpanded(expanded, pinned) {
        this.brainPanel.dataset.collapsed = String(!expanded);
        this.brainPanel.dataset.pinned = String(pinned);
        if (expanded) this.app._setComposerCollapsed(true);
        for (const toggle of [
            document.getElementById('aarabBrainToggle'),
            document.getElementById('aarabBrainAssistantToggle'),
            document.getElementById('aarabBrainProviderToggle'),
        ]) {
            toggle?.setAttribute('aria-expanded', String(expanded));
            toggle?.setAttribute('aria-label', expanded
                ? 'AARAB Brain panel is open'
                : 'Open AARAB Brain panel');
        }
    }

    _focusWorkspaceSection(titleId) {
        const title = document.getElementById(titleId);
        if (!title) return null;
        title.scrollIntoView({ behavior: 'smooth', block: 'start' });
        title.focus({ preventScroll: true });
        return true;
    }

    async _loadProviderCredentials() {
        if (!this.providerCredentialsStatus) return;
        this.providerCredentialsStatus.textContent = 'Loading saved provider settings…';
        try {
            const result = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryProviderCredentials,
                { method: 'GET' }
            );
            const configured = result?.configured;
            if (!configured || typeof configured !== 'object') {
                throw new Error('The provider settings service returned an invalid status.');
            }
            const configuredCount = providerCredentialFields.filter((field) => configured[field] === true).length;
            this._setProviderCredentialsMessage(
                `${configuredCount} provider credential${configuredCount === 1 ? '' : 's'} configured. Saved values are never displayed here.`
            );
        } catch (error) {
            this._setProviderCredentialsMessage(
                `Could not load provider settings: ${error.message}`,
                true
            );
        }
    }

    async _saveProviderCredentials(values) {
        if (!this.providerCredentialsStatus) return false;
        if (!values || typeof values !== 'object' || Array.isArray(values)) {
            this._setProviderCredentialsMessage('Enter a JSON object of provider field names and values.', true);
            return false;
        }
        const keys = {};
        for (const [field, value] of Object.entries(values)) {
            if (!providerCredentialFields.includes(field)) {
                this._setProviderCredentialsMessage(`Unsupported provider field: ${field}.`, true);
                return false;
            }
            if (typeof value !== 'string') {
                this._setProviderCredentialsMessage(`The value for ${field} must be a string.`, true);
                return false;
            }
            if (value.trim()) keys[this._providerCredentialEnvironmentName(field)] = value.trim();
        }
        if (Object.keys(keys).length === 0) {
            this._setProviderCredentialsMessage(
                'Enter at least one non-empty credential value.',
                true
            );
            return false;
        }

        this._setProviderCredentialsMessage('Saving provider settings to your authenticated account…');
        try {
            const result = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryProviderCredentials,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ keys }),
                }
            );
            if (result?.error || result?.success === false) {
                throw new Error(result.error?.message || 'The provider settings service rejected the update.');
            }
            if (!result?.configured || typeof result.configured !== 'object') {
                throw new Error('The provider settings service did not confirm the saved credentials.');
            }
            const failedFields = Object.entries(keys)
                .filter(([key, value]) => value !== null && result.configured[key.toLowerCase()] !== true)
                .map(([key]) => key);
            if (failedFields.length > 0) {
                throw new Error(`The service did not confirm saving: ${failedFields.join(', ')}`);
            }
            this._setProviderCredentialsMessage('Provider settings saved to your authenticated account. Saved values are never returned to the browser.');
            await this._loadProviderCredentials();
            return true;
        } catch {
            this._setProviderCredentialsMessage(
                'Could not save provider credentials. Verify account access and try again.',
                true
            );
            return false;
        }
    }

    async _clearProviderCredentials() {
        if (!this.providerCredentialsStatus) return;
        if (!window.confirm('Remove all saved dataset-provider credentials from your account?')) return;
        const keys = Object.fromEntries(
            providerCredentialFields.map((field) => [this._providerCredentialEnvironmentName(field), null])
        );
        const button = document.getElementById('clearMercuryProviderCredentials');
        if (button) button.disabled = true;
        this._setProviderCredentialsMessage('Removing saved provider settings…');
        try {
            const result = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryProviderCredentials,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ keys }),
                }
            );
            if (result?.error || result?.success === false) {
                throw new Error(result.error?.message || 'The provider settings service rejected the update.');
            }
            this._setProviderCredentialsMessage('Saved provider credentials removed.');
            await this._loadProviderCredentials();
        } catch (error) {
            this._setProviderCredentialsMessage(
                `Could not remove provider settings: ${error.message}`,
                true
            );
        } finally {
            if (button) button.disabled = false;
        }
    }

    _providerCredentialEnvironmentName(field) {
        return field.toUpperCase();
    }

    _setProviderCredentialsMessage(message, error = false) {
        if (!this.providerCredentialsStatus) return;
        this.providerCredentialsStatus.textContent = message;
        if (error) this.providerCredentialsStatus.setAttribute('data-state', 'error');
        else this.providerCredentialsStatus.removeAttribute('data-state');
    }

    async openAssistant(objective) {
        this._showAssistantWorkspace();
        if (typeof objective === 'string' && objective.trim()) this.assistantObjective = objective.trim();
        return this._focusWorkspaceSection('mercuryAssistantTitle');
    }

    openComposerWorkflow(type, starter, helpPanelId) {
        const composerPrompt = document.getElementById('prompt');
        if (!(composerPrompt instanceof HTMLTextAreaElement)) {
            ControlHelpNotice.show(helpPanelId, 'The message composer is unavailable. Please try again.', 'bad');
            return false;
        }
        if (this.pendingComposerWorkflow?.type === 'provider-credentials') {
            this._cancelSensitiveComposerWorkflow();
        }
        this.app._setComposerCollapsed(false);
        this.pendingComposerWorkflow = { type, helpPanelId };
        if (type === 'provider-credentials') {
            composerPrompt.maxLength = 120000;
            composerPrompt.spellcheck = false;
            composerPrompt.setAttribute('autocomplete', 'off');
            composerPrompt.setAttribute('autocapitalize', 'off');
            composerPrompt.setAttribute('aria-label', 'Provider credential settings JSON; submitted directly to settings, not to the AI assistant');
            composerPrompt.placeholder = 'Enter provider credential JSON. Values are not sent to the AI assistant.';
        }
        composerPrompt.value = '';
        composerPrompt.dispatchEvent(new Event('input', { bubbles: true }));
        composerPrompt.value = starter;
        composerPrompt.dispatchEvent(new Event('input', { bubbles: true }));
        composerPrompt.focus();
        ControlHelpNotice.show(
            helpPanelId,
            type === 'assistant'
                ? 'Edit the objective in the composer, then send it to AARAB.'
                : type === 'provider-credentials'
                    ? 'Enter the credential JSON and submit. It goes directly to provider settings, not to the AI assistant.'
                    : 'Complete this workflow’s JSON or filter text in the composer, then send to apply it.',
            'info'
        );
        return true;
    }

    hasPendingComposerWorkflow() {
        return this.pendingComposerWorkflow !== null;
    }

    pendingComposerWorkflowHelpPanelId() {
        return this.pendingComposerWorkflow?.helpPanelId || 'sendButtonHelp';
    }

    consumeAssistantComposerMessage(message) {
        if (this.pendingComposerWorkflow?.type !== 'assistant') return false;
        this.assistantObjective = message.trim();
        this.pendingComposerWorkflow = null;
        return true;
    }

    async executeComposerWorkflow(message) {
        const workflow = this.pendingComposerWorkflow;
        if (!workflow) return false;
        const source = message.trim();
        if (!source) throw new Error('Enter the requested workflow data in the composer.');

        if (workflow.type === 'catalog-filter') {
            const prefix = 'Filter the loaded Mercury catalog for:';
            const query = source.startsWith(prefix) ? source.slice(prefix.length).trim() : source;
            if (!query) throw new Error('Enter a catalog search term in the composer.');
            const filter = document.getElementById('mercuryCatalogFilter');
            if (filter) filter.value = query;
            this._filterCatalog(query);
        } else if (workflow.type === 'measurement') {
            const records = JSON.parse(source);
            if (!Array.isArray(records) || records.length < 1 || records.length > 500) {
                throw new Error('Enter a JSON array containing between 1 and 500 environmental records.');
            }
            const recordsInput = document.getElementById('mercuryMeasurementRecords');
            if (!(recordsInput instanceof HTMLTextAreaElement)) throw new Error('Measurement workflow is unavailable.');
            recordsInput.value = JSON.stringify(records);
            if (!await this._validateMeasurements()) throw new Error(this.measurementResult?.textContent || 'Measurement validation failed.');
        } else if (workflow.type === 'priority') {
            this._populatePriorityFromComposer(JSON.parse(source));
            if (!await this._submitPriority()) throw new Error(this.priorityResult?.textContent || 'Priority calculation failed.');
        } else if (workflow.type === 'mission') {
            this._populateMissionFromComposer(JSON.parse(source));
            if (!await this._createMission()) throw new Error(this.missionResult?.textContent || 'Mission creation failed.');
        } else if (workflow.type === 'provider-credentials') {
            try {
                let values;
                try {
                    values = JSON.parse(source);
                } catch {
                    throw new Error('Invalid provider credential JSON. Check its format; the composer entry was cleared.');
                }
                if (!await this._saveProviderCredentials(values)) {
                    throw new Error('Provider credentials were not saved. Review the provider status and re-enter the values.');
                }
            } finally {
                this.pendingComposerWorkflow = null;
                this._resetSensitiveComposer();
            }
        } else {
            throw new Error('Unknown Mercury composer workflow.');
        }

        this.pendingComposerWorkflow = null;
        ControlHelpNotice.show(workflow.helpPanelId, 'Mercury workflow updated successfully.', 'ok');
        return true;
    }

    _populatePriorityFromComposer(payload) {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)
            || typeof payload.aoi_id !== 'string'
            || !Array.isArray(payload.indicators)
            || payload.indicators.length < 3
            || payload.indicators.length > 10) {
            throw new Error('Priority data must be an object with aoi_id and 3–10 indicators.');
        }
        const aoiId = this.priorityForm?.elements.namedItem('aoiId');
        if (!(aoiId instanceof HTMLInputElement)) throw new Error('Priority workflow is unavailable.');
        aoiId.value = payload.aoi_id;
        const list = document.getElementById('mercuryIndicators');
        if (!list) throw new Error('Priority workflow is unavailable.');
        list.replaceChildren();
        for (const indicator of payload.indicators) {
            if (!indicator || typeof indicator.name !== 'string'
                || !Number.isFinite(indicator.value_0_to_1)
                || typeof indicator.source_id !== 'string'
                || typeof indicator.observed !== 'boolean') {
                throw new Error('Each indicator needs name, numeric value_0_to_1, source_id, and boolean observed fields.');
            }
            this._addIndicatorRow();
            const row = list.lastElementChild;
            row.elements.indicatorName.value = indicator.name;
            row.elements.indicatorValue.value = String(indicator.value_0_to_1);
            row.elements.sourceId.value = indicator.source_id;
            row.elements.observed.checked = indicator.observed;
        }
        if (!this.priorityForm.checkValidity()) throw new Error('Check the AOI ID and indicator names, values, and source IDs.');
    }

    _populateMissionFromComposer(payload) {
        const keys = new Set([
            'aoi_id', 'objective', 'mercury_measurements', 'population_context',
            'health_facilities', 'road_network_nodes', 'road_network_segments',
            'communities', 'mining_site_context', 'surface_water_context', 'population_raster',
        ]);
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)
            || Object.keys(payload).some((key) => !keys.has(key))
            || typeof payload.aoi_id !== 'string' || typeof payload.objective !== 'string'
            || !payload.objective.trim()) {
            throw new Error('Mission data must be a JSON object with aoi_id and a non-empty objective; use only the documented mission fields.');
        }
        const arrayFields = [
            ['mercury_measurements', 'mercuryMissionMeasurements'],
            ['health_facilities', 'mercuryMissionFacilities'],
            ['road_network_nodes', 'mercuryMissionRoadNodes'],
            ['road_network_segments', 'mercuryMissionRoadSegments'],
            ['communities', 'mercuryMissionCommunities'],
            ['mining_site_context', 'mercuryMissionMiningSites'],
            ['surface_water_context', 'mercuryMissionWaterContext'],
        ];
        const aoiInput = document.getElementById('mercuryMissionAoiId');
        if (!(aoiInput instanceof HTMLInputElement)) throw new Error('Mission workflow is unavailable.');
        aoiInput.value = payload.aoi_id;
        for (const [field, id] of arrayFields) {
            const value = payload[field] ?? [];
            if (!Array.isArray(value)) throw new Error(`${field} must be a JSON array.`);
            document.getElementById(id).value = JSON.stringify(value);
        }
        const population = payload.population_context ?? null;
        if (population !== null && (typeof population !== 'object' || Array.isArray(population))) {
            throw new Error('population_context must be a JSON object or null.');
        }
        document.getElementById('mercuryMissionPopulation').value = population === null ? '' : JSON.stringify(population);
        const raster = payload.population_raster ?? null;
        if (raster !== null && (typeof raster !== 'object' || Array.isArray(raster))) {
            throw new Error('population_raster must be an object or null.');
        }
        document.getElementById('mercuryMissionUseGhsl').checked = raster !== null;
        document.getElementById('mercuryMissionGhslFilename').value = raster?.filename || '';
        document.getElementById('mercuryMissionGhslYear').value = raster?.reference_year ?? '';
        document.getElementById('mercuryMissionGhslUnits').value = raster?.units || '';
        document.getElementById('mercuryMissionGhslResolution').value = raster?.resolution_m ?? '';
        this.assistantObjective = payload.objective.trim();
        if (!this.missionForm.checkValidity()) throw new Error('Check the mission AOI identifier and supplied values.');
    }

    async _searchImagery() {
        try {
            this.app.getMercurySearchArea({ requireExplicit: true });
            const result = await this.app.searchMercuryImagery();
            const data = result?.data ?? result;
            const count = Array.isArray(data?.features)
                ? data.features.length
                : Number.isFinite(Number(data?.count)) ? Number(data.count) : null;
            ControlHelpNotice.show(
                'mercurySearchImageryButtonHelp',
                count === null
                    ? 'The satellite data service returned a response. Inspect its catalog/data status in the workspace; no scene count was provided. This search does not guarantee image acquisition or run Mercury analysis.'
                    : `The satellite data service returned ${count} item(s). This search does not guarantee image acquisition, classify mining disturbance, or assess mercury exposure.`,
                'ok'
            );
        } catch (error) {
            ControlHelpNotice.show('mercurySearchImageryButtonHelp', error.message, 'bad');
        }
    }

    _missionPayload(response) {
        const outer = response?.data ?? response;
        return outer?.status === 'success' && outer.data ? outer.data : outer;
    }

    _setMissionMessage(message, error = false) {
        if (!this.missionResult) return;
        this.missionResult.textContent = message;
        if (error) this.missionResult.setAttribute('data-state', 'error');
        else this.missionResult.removeAttribute('data-state');
    }

    _clearEvidenceAtlas() {
        this.evidenceAtlas?.replaceChildren();
        if (this.evidenceAtlasStatus) {
            this.evidenceAtlasStatus.textContent = 'Select a completed mission to load its evidence summary.';
            this.evidenceAtlasStatus.removeAttribute('data-state');
        }
        const button = document.getElementById('loadMercuryEvidenceAtlas');
        if (button) button.disabled = true;
    }

    _missionRequestBody() {
        const parseJsonField = (id, label, defaultValue) => {
            const value = document.getElementById(id)?.value.trim();
            if (!value) return defaultValue;
            try {
                return JSON.parse(value);
            } catch {
                throw new Error(`${label} must contain valid JSON.`);
            }
        };
        const aoi = this.app.getMercurySearchArea({ requireExplicit: true });
        const population = parseJsonField('mercuryMissionPopulation', 'Population context', null);
        if (population !== null && (typeof population !== 'object' || Array.isArray(population))) {
            throw new Error('Population context must be a JSON object.');
        }
        const arrays = [
            ['mercuryMissionMeasurements', 'Measurement records'],
            ['mercuryMissionFacilities', 'Health facility locations'],
            ['mercuryMissionRoadNodes', 'Road-network nodes'],
            ['mercuryMissionRoadSegments', 'Road-network segments'],
            ['mercuryMissionCommunities', 'Community centroid points'],
            ['mercuryMissionMiningSites', 'Mining-site context'],
            ['mercuryMissionWaterContext', 'Surface-water context'],
        ];
        const parsed = Object.fromEntries(arrays.map(([id, label]) => {
            const records = parseJsonField(id, label, []);
            if (!Array.isArray(records)) throw new Error(`${label} must be a JSON array.`);
            return [id, records];
        }));
        const useGhsl = document.getElementById('mercuryMissionUseGhsl')?.checked === true;
        let populationRaster = {};
        if (useGhsl) {
            const filename = document.getElementById('mercuryMissionGhslFilename')?.value.trim();
            const referenceYear = Number(document.getElementById('mercuryMissionGhslYear')?.value);
            const units = document.getElementById('mercuryMissionGhslUnits')?.value;
            const resolutionText = document.getElementById('mercuryMissionGhslResolution')?.value.trim();
            if (!filename || !/^[A-Za-z0-9_.-]+$/.test(filename) || filename === '.' || filename === '..') throw new Error('GHSL requires a simple server-configured GeoTIFF filename.');
            if (!Number.isInteger(referenceYear) || referenceYear < 1900 || referenceYear > new Date().getFullYear()) throw new Error('GHSL raster reference year must be a valid, non-future year.');
            if (!['persons_per_pixel', 'persons_per_square_kilometre'].includes(units)) throw new Error('Select the units declared in the GHSL raster.');
            const resolution = resolutionText ? Number(resolutionText) : undefined;
            if (resolutionText && (!Number.isFinite(resolution) || resolution <= 0)) throw new Error('Expected GHSL resolution must be a positive number of metres.');
            populationRaster = {
                external_datasets: ['ghsl'],
                external_local_files: [{ dataset_id: 'ghsl', filename }],
                external_population_year: referenceYear,
                external_population_value_units: units,
                ...(resolution ? { external_population_expected_resolution_m: resolution } : {}),
            };
        }
        return {
            objective: this.assistantObjective || 'Plan a Mercury environmental investigation using authorized measurements and aggregated contextual data.',
            aoi_id: document.getElementById('mercuryMissionAoiId')?.value.trim(),
            aoi: { west: aoi[0], south: aoi[1], east: aoi[2], north: aoi[3] },
            execution_mode: 'manual',
            approval_required: true,
            mercury_measurements: parsed.mercuryMissionMeasurements,
            population_context: population,
            health_facilities: parsed.mercuryMissionFacilities,
            road_network_nodes: parsed.mercuryMissionRoadNodes,
            road_network_segments: parsed.mercuryMissionRoadSegments,
            communities: parsed.mercuryMissionCommunities,
            mining_site_context: parsed.mercuryMissionMiningSites,
            surface_water_context: parsed.mercuryMissionWaterContext,
            ...populationRaster,
        };
    }

    async _createMission(payloadOverride = null) {
        if (!this.missionForm || !this.missionResult) return false;
        let payload;
        try {
            payload = payloadOverride || this._missionRequestBody();
        } catch (error) {
            this._setMissionMessage(error.message, true);
            return false;
        }
        const button = this.missionForm.querySelector('[type="submit"]');
        if (button) button.disabled = true;
        this.missionForm.setAttribute('aria-busy', 'true');
        this._setMissionMessage('Validating and persisting the Mercury mission plan…');
        try {
            const response = await this.app._apiRequest(config.API_CONFIG.endpoints.mercuryMissionCreate, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(payload),
            });
            const result = this._missionPayload(response);
            if (!result?.mission_id) throw new Error(result?.message || 'Mission service returned no mission identifier.');
            this.missionId = result.mission_id;
            this._clearEvidenceAtlas();
            this._displayMission(result);
            document.getElementById('approveMercuryMission').hidden = result.status !== 'AWAITING_APPROVAL';
            document.getElementById('refreshMercuryMission').hidden = false;
            document.getElementById('cancelMercuryMission').hidden = false;
            if (result.status === 'QUEUED') this._scheduleMissionPoll();
            return true;
        } catch (error) {
            this._setMissionMessage(`Mission creation failed: ${error.message}`, true);
            return false;
        } finally {
            if (button) button.disabled = false;
            this.missionForm.removeAttribute('aria-busy');
        }
    }

    async _approveMission() {
        if (!this.missionId) return;
        const button = document.getElementById('approveMercuryMission');
        if (button) button.disabled = true;
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionApprove(this.missionId),
                { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
            );
            const result = this._missionPayload(response);
            this._setMissionMessage(`Mission ${this.missionId} is ${result?.status || 'queued'}; processing uses only the supplied evidence.`);
            if (button) button.hidden = true;
            this._scheduleMissionPoll();
        } catch (error) {
            this._setMissionMessage(`Mission approval failed: ${error.message}`, true);
        } finally {
            if (button) button.disabled = false;
        }
    }

    async _refreshMissionStatus() {
        if (!this.missionId) return;
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionStatus(this.missionId),
                { method: 'GET' }
            );
            this._displayMission(this._missionPayload(response));
        } catch (error) {
            this._setMissionMessage(`Mission status unavailable: ${error.message}`, true);
        }
    }

    async loadMissionHistory() {
        if (!this.missionHistory || !this.missionHistoryStatus) return;
        this.missionHistoryStatus.textContent = 'Loading recent missions…';
        this.missionHistoryStatus.removeAttribute('data-state');
        this.missionHistory.replaceChildren();
        try {
            const response = await this.app._apiRequest(
                `${config.API_CONFIG.endpoints.mercuryMissionList}?limit=50`,
                { method: 'GET' }
            );
            const payload = this._missionPayload(response);
            if (!Array.isArray(payload?.missions)) {
                throw new Error('Mission service returned an invalid history response.');
            }
            if (payload.missions.some((mission) => !mission || typeof mission.mission_id !== 'string' || !mission.mission_id)) {
                throw new Error('Mission service returned a malformed mission record.');
            }
            if (payload.missions.length === 0) {
                this.missionHistoryStatus.textContent = 'No Mercury missions were found for this account.';
                return;
            }
            this.missionHistoryStatus.removeAttribute('data-state');
            this.missionHistoryStatus.textContent =
                `${payload.missions.length} of ${payload.total ?? payload.missions.length} recent missions.`;
            for (const mission of payload.missions) {
                const button = element(
                    'button',
                    'mercury-mission-history-item',
                    `${mission.objective || mission.mission_id} — ${mission.status || 'unknown'}`
                );
                const icon = element('i', 'bi bi-box-arrow-in-right');
                icon.setAttribute('aria-hidden', 'true');
                button.prepend(icon);
                button.type = 'button';
                button.dataset.missionId = mission.mission_id;
                button.addEventListener('click', () => this._resumeMission(mission.mission_id));
                const item = element('div');
                item.setAttribute('role', 'listitem');
                item.append(button);
                this.missionHistory.append(item);
            }
        } catch (error) {
            this.missionHistoryStatus.textContent = `Mission history unavailable: ${error.message}`;
            this.missionHistoryStatus.setAttribute('data-state', 'error');
        }
    }

    async _resumeMission(missionId) {
        if (typeof missionId !== 'string' || !missionId) return;
        this.missionId = missionId;
        this._clearEvidenceAtlas();
        this._stopMissionPolling();
        this._setMissionMessage(`Loading mission ${missionId}…`);
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionStatus(missionId),
                { method: 'GET' }
            );
            const mission = this._missionPayload(response);
            if (!mission || typeof mission !== 'object' || mission.mission_id !== missionId) {
                throw new Error('Mission service returned a mismatched mission record.');
            }
            this._displayMission(mission);
            const refreshButton = document.getElementById('refreshMercuryMission');
            const cancelButton = document.getElementById('cancelMercuryMission');
            if (refreshButton) refreshButton.hidden = false;
            if (cancelButton) cancelButton.hidden = ['PARTIALLY_COMPLETED', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(mission.status);
            if (!['PARTIALLY_COMPLETED', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(mission.status)) {
                this._scheduleMissionPoll();
            }
        } catch (error) {
            this._setMissionMessage(`Mission could not be resumed: ${error.message}`, true);
        }
    }

    async _cancelMission() {
        if (!this.missionId) return;
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionCancel(this.missionId),
                { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
            );
            const result = this._missionPayload(response);
            this._setMissionMessage(`Mission ${this.missionId}: ${result?.status || 'cancellation requested'}.`);
            if (result?.status === 'CANCELLED') this._stopMissionPolling();
        } catch (error) {
            this._setMissionMessage(`Mission cancellation failed: ${error.message}`, true);
        }
    }

    async _downloadMissionReport() {
        if (!this.missionId) return;
        const button = document.getElementById('downloadMercuryReport');
        if (button) button.disabled = true;
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionPdfReport(this.missionId),
                { method: 'GET', headers: { 'Accept': 'application/json' } }
            );
            const report = this._missionPayload(response);
            if (
                report?.artifact?.content_type !== 'application/pdf'
                || typeof report.content_base64 !== 'string'
            ) {
                throw new Error('Mission service returned no persisted scientific PDF report.');
            }
            const binary = atob(report.content_base64);
            const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
            const blob = new Blob([bytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${this.missionId}-evidence-report.pdf`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 0);
            this._setMissionMessage(
                'Downloaded the evidence-bounded PDF report. It includes provenance, uncertainty, and scientific limitations; it is not a complete scientific assessment.'
            );
        } catch (error) {
            this._setMissionMessage(`Mercury report download failed: ${error.message}`, true);
        } finally {
            if (button) button.disabled = false;
        }
    }

    async _loadEvidenceAtlas() {
        if (!this.missionId || !this.evidenceAtlas || !this.evidenceAtlasStatus) return;
        const missionId = this.missionId;
        const button = document.getElementById('loadMercuryEvidenceAtlas');
        if (button) button.disabled = true;
        this.evidenceAtlasStatus.textContent = 'Loading authenticated Mercury evidence summary…';
        this.evidenceAtlasStatus.removeAttribute('data-state');
        this.evidenceAtlas.replaceChildren();
        try {
            const atlas = await loadMercuryEvidenceAtlas(
                missionId,
                async (id) => this._missionPayload(
                    await this.app._apiRequest(
                        config.API_CONFIG.endpoints.mercuryMissionReport(id),
                        { method: 'GET', headers: { Accept: 'application/json' } }
                    )
                )
            );
            if (this.missionId !== missionId) return;
            this._renderEvidenceAtlas(atlas);
            this.evidenceAtlasStatus.textContent = 'Evidence summary loaded from the Mercury mission report.';
        } catch (error) {
            if (this.missionId !== missionId) return;
            this.evidenceAtlasStatus.textContent = `Could not load evidence summary: ${error.message}`;
            this.evidenceAtlasStatus.setAttribute('data-state', 'error');
        } finally {
            if (button && this.missionId === missionId) button.disabled = false;
        }
    }

    _renderEvidenceAtlas(atlas) {
        this.evidenceAtlas.replaceChildren();
        const mission = atlas.mission;
        const summary = atlas.summary;
        this.evidenceAtlas.append(
            element('h4', '', `Mission ${mission.mission_id}`),
            element(
                'p',
                'mercury-muted',
                `Status: ${mission.status || 'not reported'} · AOI: ${mission.aoi_id || 'not reported'} · Completed: ${mission.completed_at || 'not reported'}`
            ),
            element('p', 'mercury-muted', summary.interpretation || 'No interpretation was included.')
        );

        this.evidenceAtlas.append(element(
            'p',
            'mercury-muted',
            `Scientific validation status: ${summary.scientific_validation_status || 'not reported'}`
        ));

        for (const [title, items] of [
            ['Missing evidence', summary.missing_evidence],
            ['Scientific limitations', summary.scientific_limitations],
        ]) {
            const heading = element('h5', '', title);
            const list = element('ul');
            if (items.length === 0) {
                list.append(element('li', '', `No ${title.toLowerCase()} were listed in this report.`));
            } else {
                for (const item of items) list.append(element('li', '', item));
            }
            this.evidenceAtlas.append(heading, list);
        }

        this.evidenceAtlas.append(element(
            'p',
            'mercury-muted',
            'This summary contains no MEVI score. Population and maternal-health context remains area-level input, not individual vulnerability, exposure, or clinical assessment.'
        ));
    }

    async _retryMission() {
        if (!this.missionId) return;
        const button = document.getElementById('retryMercuryMission');
        if (button) button.disabled = true;
        try {
            const response = await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionRetry(this.missionId),
                { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
            );
            const result = this._missionPayload(response);
            this._setMissionMessage(`Mission ${this.missionId} retry status: ${result?.status || 'queued'}.`);
            if (button) button.hidden = true;
            this._scheduleMissionPoll();
        } catch (error) {
            this._setMissionMessage(`Mission retry failed: ${error.message}`, true);
        } finally {
            if (button) button.disabled = false;
        }
    }

    _displayMission(mission) {
        if (!mission || typeof mission !== 'object') return;
        const approveButton = document.getElementById('approveMercuryMission');
        const cancelButton = document.getElementById('cancelMercuryMission');
        const retryButton = document.getElementById('retryMercuryMission');
        const reportButton = document.getElementById('downloadMercuryReport');
        const atlasButton = document.getElementById('loadMercuryEvidenceAtlas');
        if (approveButton) approveButton.hidden = mission.status !== 'AWAITING_APPROVAL';
        if (cancelButton) cancelButton.hidden = ['PARTIALLY_COMPLETED', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(mission.status);
        if (retryButton) retryButton.hidden = mission.status !== 'FAILED' || mission.retry_eligible !== true;
        const result = mission.result;
        if (reportButton) {
            reportButton.hidden = !result || !['PARTIALLY_COMPLETED', 'COMPLETED'].includes(mission.status);
        }
        if (atlasButton) {
            atlasButton.disabled = !this.missionId
                || !result
                || !['PARTIALLY_COMPLETED', 'COMPLETED'].includes(mission.status);
        }
        if (!result) {
            const plan = mission.plan || mission.execution_plan;
            if (plan) {
                const supported = Array.isArray(plan.supported_operations) ? plan.supported_operations : [];
                const unavailable = Array.isArray(plan.unavailable_operations) ? plan.unavailable_operations : [];
                const gaps = Array.isArray(plan.missing_inputs) ? plan.missing_inputs : [];
                this._setMissionMessage([
                    `Mission ${mission.mission_id || this.missionId}: ${mission.status || 'unknown'}.`,
                    `Planner: ${plan.planning_method || 'not reported'}; AI interpreter used: ${plan.ai_interpreter_used === true ? 'yes' : 'no'}.`,
                    ...supported.map((item) => `Planned: ${item}`),
                    ...gaps.map((item) => `Missing input: ${item}`),
                    ...unavailable.map((item) => `Unavailable: ${item}`),
                    ...(mission.error ? [`Error: ${mission.error}`] : []),
                ].join('\n'));
            } else {
                this._setMissionMessage(`Mission ${mission.mission_id || this.missionId}: ${mission.status || 'unknown'}${mission.error ? ` — ${mission.error}` : ''}`);
            }
        } else {
            this._renderMissionLayers(result.mission_map_layers, result.context_layers);
            this._renderMissionEvidence(result, mission.mission_id || this.missionId);
            if (result.hydrological_context?.dem_analysis?.status === 'dem_hydrology_processed') {
                this._loadHydrologyLayer(mission.mission_id || this.missionId)
                    .catch((error) => this._setMissionMessage(`Hydrology layer unavailable: ${error.message}`, true));
                this._loadHydrologyStreamsLayer(mission.mission_id || this.missionId)
                    .catch((error) => this._setMissionMessage(`Stream layer unavailable: ${error.message}`, true));
            }
            if ((result.external_acquisitions || []).some((item) => (
                item?.dataset === 'road_network'
                && (item.artifacts || []).some((artifact) => (
                    artifact?.dataset_id === 'mercury_osm_road_network_geojson'
                    && artifact.persisted === true
                ))
            ))) {
                this._loadMaternalRoadNetworkLayer(mission.mission_id || this.missionId)
                    .catch((error) => this._setMissionMessage(`Road network layer unavailable: ${error.message}`, true));
            }
            if ((result.external_acquisitions || []).some((item) => item?.dataset === 'facility_service_areas' && item.status === 'MODELED')) {
                this._loadFacilityServiceAreasLayer(mission.mission_id || this.missionId)
                    .catch((error) => this._setMissionMessage(`Service-area layer unavailable: ${error.message}`, true));
            }
            if ((result.external_acquisitions || []).some((item) => item?.dataset === 'population_accessibility' && item.status === 'MODELED')) {
                this._loadPopulationAccessibilityLayer(mission.mission_id || this.missionId, result.population_accessibility)
                    .catch((error) => this._setMissionMessage(`Population accessibility layer unavailable: ${error.message}`, true));
            }
            if (mission.mission_id || this.missionId) {
                this._loadSurfaceChangeLayer(
                    mission.mission_id || this.missionId,
                    result.satellite_surface_change
                );
            }
            const measurement = result.environmental_mercury_evidence || {};
            const health = result.health_context || {};
            const missing = Array.isArray(result.missing_evidence) ? result.missing_evidence : [];
            const summaries = Array.isArray(measurement.qa_passed_measurement_summaries)
                ? measurement.qa_passed_measurement_summaries
                : [];
            this._setMissionMessage([
                `Mission ${mission.mission_id || this.missionId}: ${mission.status || result.status}.`,
                `Environmental records validated: ${measurement.validated_record_count ?? 0}; in AOI: ${measurement.in_aoi_record_count ?? 0}.`,
                ...summaries.map((item) => `${item.matrix} ${item.chemical_species} ${item.analyte}: mean ${item.mean} ${item.unit} (n=${item.qa_passed_numeric_result_count}, QA-passed numeric observations).`),
                `Population context: ${result.population_context ? 'supplied AOI aggregate' : 'not supplied'}. Health facilities in AOI: ${health.facility_count ?? 0}.`,
                `Mining context points: ${result.context_layers?.mining_site_context?.feature_count ?? 0}; surface-water context points: ${result.context_layers?.surface_water_context?.feature_count ?? 0}.`,
                ...missing.map((item) => `Data gap: ${item}`),
            ].join('\n'));
        }
        const terminal = ['PARTIALLY_COMPLETED', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(mission.status);
        if (terminal) this._stopMissionPolling();
    }

    _renderMissionLayers(geojson, contextLayers = {}) {
        if (!this.app.map || !globalThis.L || !geojson || geojson.type !== 'FeatureCollection') return;
        this._ensureMissionLayerControl();
        if (this.mercuryMissionLayer && this.mercuryMissionControl?.removeLayer) {
            this.mercuryMissionControl.removeLayer(this.mercuryMissionLayer);
        }
        if (this.mercuryMissionLayer) this.app.map.removeLayer(this.mercuryMissionLayer);
        const colors = {
            mission_aoi: '#22d3ee',
            health_facilities: '#f472b6',
            mining_site_context: '#fb923c',
            surface_water_context: '#38bdf8',
        };
        this.mercuryMissionLayer = globalThis.L.geoJSON(geojson, {
            style: (feature) => {
                const color = colors[feature?.properties?.kind] || '#94a3b8';
                return { color, weight: 2, fillColor: color, fillOpacity: 0.12 };
            },
            pointToLayer: (feature, latlng) => {
                const color = colors[feature?.properties?.kind] || '#94a3b8';
                return globalThis.L.circleMarker(latlng, {
                    radius: 6,
                    color,
                    fillColor: color,
                    fillOpacity: 0.85,
                    weight: 1,
                });
            },
            onEachFeature: (feature, layer) => {
                const kind = feature?.properties?.kind;
                if (typeof kind !== 'string') return;
                const popup = document.createElement('span');
                const sourceId = feature?.properties?.source_id || 'source not independently verified';
                popup.textContent = `${kind.replaceAll('_', ' ')} | Source: ${sourceId}`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(
            this.mercuryMissionLayer,
            this._missionContextLayerLabel(contextLayers)
        );
        const bounds = this.mercuryMissionLayer.getBounds();
        if (bounds.isValid()) this.app.map.fitBounds(bounds);
    }

    _ensureMissionLayerControl() {
        if (this.mercuryMissionControl || !this.app.map || !globalThis.L?.control?.layers) return;
        this.mercuryMissionControl = globalThis.L.control.layers(null, {}, { collapsed: true });
        this.mercuryMissionControl.addTo(this.app.map);
    }

    /** Build the Leaflet overlay label from the mission's recorded evidence sources. */
    _missionContextLayerLabel(contextLayers) {
        const sources = [...new Set(Object.values(contextLayers)
            .flatMap((layer) => Array.isArray(layer.source_ids) ? layer.source_ids : []))];
        const visibleSources = sources.slice(0, 4).join(', ');
        const remainder = sources.length > 4 ? ` +${sources.length - 4}` : '';
        return `Mission context | sources: ${visibleSources || 'unverified'}${remainder}`;
    }

    /** Render mission provenance, source status, and evidence gaps as plain inspector text. */
    _renderMissionEvidence(result, missionId) {
        const container = document.getElementById('evidenceContainer');
        if (!container) return;
        const content = document.createDocumentFragment();
        const heading = document.createElement('h3');
        heading.textContent = `Mission evidence: ${missionId || 'unknown'}`;
        content.append(heading);
        const provenance = result.provenance || {};
        const analysis = document.createElement('p');
        analysis.textContent = `Analysis: ${result.scientific_validation_status || 'not reported'}; input SHA-256: ${provenance.input_sha256 || 'not reported'}.`;
        content.append(analysis);
        for (const [layerId, layer] of Object.entries(result.context_layers || {})) {
            const evidence = document.createElement('p');
            evidence.textContent = `${layerId.replaceAll('_', ' ')}: ${layer.feature_count ?? 'suppressed'} features; ${layer.status || 'status not reported'}; sources: ${(layer.source_ids || []).join(', ') || 'none reported'}.`;
            content.append(evidence);
        }
        const roadAccess = result.health_context?.road_network_access_summary;
        if (roadAccess) {
            const roadEvidence = document.createElement('p');
            const modeledRange = roadAccess.speed_scenario_travel_time_minutes;
            roadEvidence.textContent = modeledRange
                ? `Maternal road routing: ${roadAccess.status}; modeled walking-time interval ${JSON.stringify(modeledRange)}; not observed travel times.`
                : `Maternal road routing: ${roadAccess.status || 'not reported'}; access is not verified.`;
            content.append(roadEvidence);
        }
        for (const acquisition of result.external_acquisitions || []) {
            if (acquisition?.dataset === 'facility_service_areas') {
                const serviceAreaEvidence = document.createElement('p');
                const artifact = (acquisition.artifacts || []).find((item) => item?.dataset_id === 'mercury_facility_service_areas');
                serviceAreaEvidence.textContent = `Facility service areas: ${acquisition.status || 'status not reported'}; thresholds 15/30/60/120 minutes; ${artifact?.sha256 || 'artifact checksum not reported'}; modeled road envelopes, not validated geographic accessibility.`;
                content.append(serviceAreaEvidence);
                continue;
            }
            if (acquisition?.dataset === 'population_accessibility') {
                const populationEvidence = document.createElement('p');
                const artifact = (acquisition.artifacts || []).find((item) => item?.dataset_id === 'mercury_population_accessibility');
                const population = result.population_accessibility || {};
                populationEvidence.textContent = `Population accessibility: ${acquisition.status || 'status not reported'}; ${population.provider || 'source not reported'}, year ${population.reference_year || 'not reported'}; ${artifact?.sha256 || 'summary checksum not reported'}. Modeled resident-population estimate within approximate envelopes; not verified access, observed patients, facility utilization, or beneficiaries. ${population.uncertainty || ''}`;
                content.append(populationEvidence);
                continue;
            }
            if (acquisition?.dataset === 'ghsl' && acquisition.status === 'BLOCKED') {
                const gate = document.createElement('p');
                gate.textContent = `GHSL raster import ${acquisition.status}: source-specific product terms and attribution approval are pending. No population layer was produced.`;
                content.append(gate);
                continue;
            }
            if (acquisition?.dataset !== 'road_network') continue;
            const sourceEvidence = document.createElement('p');
            sourceEvidence.textContent = `Road source: ${acquisition.provider || 'not reported'}; ${acquisition.status || 'status not reported'}; ODbL; ${acquisition.response_sha256 || 'source checksum not reported'}.`;
            content.append(sourceEvidence);
        }
        for (const item of result.missing_evidence || []) {
            const gap = document.createElement('p');
            gap.textContent = `Data gap: ${item}`;
            content.append(gap);
        }
        container.replaceChildren(content);
    }

    /** Load owner-authorized candidate GeoJSON and expose a clearly labeled Leaflet overlay. */
    async _loadSurfaceChangeLayer(missionId, screening) {
        if (
            !screening || screening.status !== 'completed_uncalibrated_surface_change_screening'
            || !this.app.map || !globalThis.L
        ) return;
        try {
            const geojson = this._missionPayload(await this.app._apiRequest(
                config.API_CONFIG.endpoints.mercuryMissionSurfaceChange(missionId),
                { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
            ));
            if (geojson?.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
                throw new Error('Surface-change service returned invalid GeoJSON.');
            }
            if (this.mercurySurfaceChangeLayer) this.app.map.removeLayer(this.mercurySurfaceChangeLayer);
            this._ensureMissionLayerControl();
            if (this.mercurySurfaceChangeLayer && this.mercuryMissionControl?.removeLayer) {
                this.mercuryMissionControl.removeLayer(this.mercurySurfaceChangeLayer);
            }
            this.mercurySurfaceChangeLayer = globalThis.L.geoJSON(geojson, {
                style: {
                    color: '#f59e0b',
                    weight: 2,
                    fillColor: '#f59e0b',
                    fillOpacity: 0.34,
                },
                onEachFeature: (feature, layer) => {
                    const popup = document.createElement('span');
                    popup.textContent = feature?.properties?.label
                        || 'Uncalibrated surface-change candidate; not confirmed mining';
                    layer.bindPopup(popup);
                },
            }).addTo(this.app.map);
            this.mercurySurfaceChangeControl = this.mercuryMissionControl;
            this.mercurySurfaceChangeControl?.addOverlay(
                this.mercurySurfaceChangeLayer,
                'Surface-change candidates (uncalibrated)'
            );
            if (!this.mercurySurfaceChangeLegend) {
                this.mercurySurfaceChangeLegend = globalThis.L.control({ position: 'bottomright' });
                this.mercurySurfaceChangeLegend.onAdd = () => {
                    const legend = document.createElement('div');
                    legend.className = 'mercury-map-legend';
                    legend.textContent = 'Amber: uncalibrated surface-change candidate; not confirmed mining.';
                    return legend;
                };
                this.mercurySurfaceChangeLegend.addTo(this.app.map);
            }
        } catch (error) {
            this._setMissionMessage(`Surface-change layer unavailable: ${error.message}`, true);
        }
    }

    async _loadHydrologyLayer(missionId) {
        const geojson = this._missionPayload(await this.app._apiRequest(
            config.API_CONFIG.endpoints.mercuryMissionHydrologyCatchments(missionId),
            { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
        ));
        if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
            throw new Error('Mission service returned invalid catchment GeoJSON.');
        }
        if (!this.app.map || !globalThis.L) throw new Error('Map is unavailable.');
        this._ensureMissionLayerControl();
        if (this.mercuryHydrologyLayer && this.mercuryMissionControl?.removeLayer) {
            this.mercuryMissionControl.removeLayer(this.mercuryHydrologyLayer);
        }
        if (this.mercuryHydrologyLayer) this.app.map.removeLayer(this.mercuryHydrologyLayer);
        this.mercuryHydrologyLayer = globalThis.L.geoJSON(geojson, {
            style: () => ({ color: '#f97316', weight: 2, fillColor: '#fb923c', fillOpacity: 0.16 }),
            onEachFeature: (feature, layer) => {
                const popup = document.createElement('span');
                popup.textContent = `DEM-derived D8 catchment | outlet: ${feature?.properties?.outlet_id || 'unknown'} | Source quality and edge truncation must be reviewed.`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(
            this.mercuryHydrologyLayer,
            'DEM-derived catchments (D8; review truncation)'
        );
    }

    async _loadHydrologyStreamsLayer(missionId) {
        const geojson = this._missionPayload(await this.app._apiRequest(
            config.API_CONFIG.endpoints.mercuryMissionHydrologyStreams(missionId),
            { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
        ));
        if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
            throw new Error('Mission service returned invalid stream-network GeoJSON.');
        }
        if (!this.app.map || !globalThis.L) throw new Error('Map is unavailable.');
        this._ensureMissionLayerControl();
        if (this.mercuryStreamLayer && this.mercuryMissionControl?.removeLayer) {
            this.mercuryMissionControl.removeLayer(this.mercuryStreamLayer);
        }
        if (this.mercuryStreamLayer) this.app.map.removeLayer(this.mercuryStreamLayer);
        this.mercuryStreamLayer = globalThis.L.geoJSON(geojson, {
            style: () => ({ color: '#0284c7', weight: 2, opacity: 0.9 }),
            onEachFeature: (feature, layer) => {
                const popup = document.createElement('span');
                popup.textContent = `DEM-derived D8 stream | threshold: ${feature?.properties?.minimum_upstream_cell_count ?? 'unknown'} cells; threshold is a model setting, not a validated channel classification.`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(
            this.mercuryStreamLayer,
            'DEM-derived streams (D8 accumulation threshold)'
        );
    }

    async _loadMaternalRoadNetworkLayer(missionId) {
        const geojson = this._missionPayload(await this.app._apiRequest(
            config.API_CONFIG.endpoints.mercuryMissionMaternalRoads(missionId),
            { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
        ));
        if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) {
            throw new Error('Mission service returned invalid road-network GeoJSON.');
        }
        if (!this.app.map || !globalThis.L) throw new Error('Map is unavailable.');
        this._ensureMissionLayerControl();
        if (this.mercuryRoadNetworkLayer && this.mercuryMissionControl?.removeLayer) {
            this.mercuryMissionControl.removeLayer(this.mercuryRoadNetworkLayer);
        }
        if (this.mercuryRoadNetworkLayer) this.app.map.removeLayer(this.mercuryRoadNetworkLayer);
        this.mercuryRoadNetworkLayer = globalThis.L.geoJSON(geojson, {
            style: () => ({ color: '#0f766e', weight: 2, opacity: 0.8 }),
            onEachFeature: (feature, layer) => {
                const properties = feature?.properties || {};
                const popup = document.createElement('span');
                popup.textContent = `OpenStreetMap contributors | ODbL | ${properties.highway || 'road'} | modeled walking time ${properties.modeled_travel_time_lower_minutes ?? '?'}-${properties.modeled_travel_time_upper_minutes ?? '?'} minutes; not observed travel time.`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(
            this.mercuryRoadNetworkLayer,
            'OSM roads (ODbL; modeled walking speeds)'
        );
    }

    async _loadFacilityServiceAreasLayer(missionId) {
        const geojson = this._missionPayload(await this.app._apiRequest(
            config.API_CONFIG.endpoints.mercuryMissionServiceAreas(missionId),
            { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
        ));
        if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) throw new Error('Mission service returned invalid service-area GeoJSON.');
        if (!this.app.map || !globalThis.L) throw new Error('Map is unavailable.');
        this._ensureMissionLayerControl();
        if (this.mercuryServiceAreasLayer) this.app.map.removeLayer(this.mercuryServiceAreasLayer);
        this.mercuryServiceAreasLayer = globalThis.L.geoJSON(geojson, {
            style: (feature) => ({ color: '#7c3aed', weight: 1, fillOpacity: 0.08 + Math.min(0.24, Number(feature?.properties?.threshold_minutes || 15) / 500) }),
            onEachFeature: (feature, layer) => {
                const popup = document.createElement('span');
                popup.textContent = `${feature?.properties?.threshold_minutes ?? '?'} min modeled road envelope; not validated geographic accessibility.`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(this.mercuryServiceAreasLayer, 'Modeled facility road envelopes (15/30/60/120 min)');
        const inspector = document.getElementById('evidenceContainer');
        if (inspector) {
            const note = document.createElement('p');
            note.textContent = 'Facility service areas: graph-reachable road portions buffered and dissolved in local UTM. Modeled envelopes only; off-network travel, service availability, and observed speeds are not validated.';
            inspector.append(note);
        }
    }

    async _loadPopulationAccessibilityLayer(missionId, evidence) {
        const geojson = this._missionPayload(await this.app._apiRequest(
            config.API_CONFIG.endpoints.mercuryMissionPopulationAccessibility(missionId),
            { method: 'GET', headers: { 'Accept': 'application/geo+json, application/json' } }
        ));
        if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) throw new Error('Mission service returned invalid population-accessibility GeoJSON.');
        if (!this.app.map || !globalThis.L) throw new Error('Map is unavailable.');
        this._ensureMissionLayerControl();
        if (this.mercuryPopulationAccessibilityLayer) this.app.map.removeLayer(this.mercuryPopulationAccessibilityLayer);
        this.mercuryPopulationAccessibilityLayer = globalThis.L.geoJSON(geojson, {
            style: (feature) => ({ color: '#0f766e', weight: 1, fillOpacity: 0.06 + Math.min(0.3, Number(feature?.properties?.population_accessibility?.population_total || 0) / 100000) }),
            onEachFeature: (feature, layer) => {
                const item = feature?.properties?.population_accessibility || {};
                const popup = document.createElement('span');
                popup.textContent = `Estimated resident population ${item.population_total ?? item.status ?? 'not reported'} within ${feature?.properties?.threshold_minutes ?? '?'} min approximate road envelope; source ${evidence?.dataset_id || 'not reported'} (${evidence?.reference_year || 'year not reported'}); raster coverage ${item.raster_coverage_fraction ?? 'not reported'}; processed ${evidence?.processed_at || 'date not reported'}. Not verified access, patients, utilization, or beneficiaries.`;
                layer.bindPopup(popup);
            },
        }).addTo(this.app.map);
        this.mercuryMissionControl?.addOverlay(this.mercuryPopulationAccessibilityLayer, 'Estimated population in modeled road envelopes');
        const inspector = document.getElementById('evidenceContainer');
        if (inspector) {
            const note = document.createElement('p');
            note.textContent = `Population accessibility: ${evidence?.provider || 'source not reported'}; reference year ${evidence?.reference_year || 'not reported'}; imported ${evidence?.source_imported_at || 'date not reported'}; processed ${evidence?.processed_at || 'date not reported'}; modeled raster aggregation (${evidence?.pixel_selection_method || 'method not reported'}). Estimates resident population only; not verified healthcare access, patients, utilization, or beneficiaries. ${evidence?.uncertainty || ''}`;
            inspector.append(note);
        }
    }

    _scheduleMissionPoll() {
        this._stopMissionPolling();
        this.missionPollTimer = setTimeout(() => this._pollMissionStatus(), 2500);
    }

    async _pollMissionStatus() {
        await this._refreshMissionStatus();
        if (this.missionId && this.missionPollTimer !== null) {
            this.missionPollTimer = setTimeout(() => this._pollMissionStatus(), 4000);
        }
    }

    _stopMissionPolling() {
        if (this.missionPollTimer !== null) clearTimeout(this.missionPollTimer);
        this.missionPollTimer = null;
    }

    async loadCatalog() {
        if (!this.catalogStatus || !this.catalogList) return;
        const refreshButton = document.getElementById('reloadMercuryCatalog');
        if (refreshButton?.disabled) return;
        if (refreshButton) refreshButton.disabled = true;
        this.catalogStatus.textContent = 'Loading the Mercury context catalog…';
        this.catalogStatus.setAttribute('aria-busy', 'true');
        this.catalogList.replaceChildren();
        try {
            const response = await this.app._apiRequest(config.API_CONFIG.endpoints.mercuryDatasets, {
                method: 'GET',
            });
            const records = Array.isArray(response?.items)
                ? response.items.filter((record) => record && typeof record === 'object' && !Array.isArray(record))
                : [];
            this.catalogStatus.textContent = records.length
                ? `${records.length} context datasets listed. Catalog presence is not acquisition or approval.`
                : 'No catalogued context datasets were returned.';

            if (response?.mercury_measurements_included !== false) {
                this.catalogStatus.textContent += ' The backend did not confirm measurement exclusion; inspect the API contract.';
            } else {
                this.catalogStatus.textContent += ' Direct mercury measurements are not included.';
            }
            this.catalogSummary = this.catalogStatus.textContent;

            for (const record of records) this.catalogList.appendChild(this._catalogCard(record));
            this._filterCatalog(document.getElementById('mercuryCatalogFilter')?.value || '');
        } catch (error) {
            this.catalogStatus.textContent = `Catalog unavailable: ${error.message}`;
        } finally {
            this.catalogStatus.removeAttribute('aria-busy');
            if (refreshButton) refreshButton.disabled = false;
        }
    }

    _catalogCard(record) {
        const card = element('article', 'mercury-catalog-card');
        card.dataset.search = [
            record.id,
            record.name,
            record.provider,
            record.status,
            record.validation_status,
            record.spatial_coverage,
        ].filter((value) => typeof value === 'string').join(' ').toLowerCase();
        const heading = element('div', 'mercury-catalog-card-heading');
        heading.append(
            element('h4', '', record.name || record.id || 'Unnamed dataset'),
            element('span', 'mercury-dataset-state', record.status || 'unknown')
        );
        card.append(
            heading,
            element('p', '', `Provider: ${record.provider || 'Not specified'}`),
            element('p', '', `Status: ${record.status || 'unknown'} · Validation: ${record.validation_status || 'unknown'}`),
            element('p', '', `Coverage: ${record.spatial_coverage || 'Not verified'}`),
            element('p', '', `License: ${record.license_terms || 'Review required'}`)
        );
        const source = record.source_url;
        if (typeof source === 'string' && /^https:\/\/[^<>"']+$/i.test(source)) {
            const link = element('a', '', 'Source record');
            link.href = source;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            card.appendChild(link);
        }
        return card;
    }

    _filterCatalog(query) {
        if (!this.catalogList) return;
        const term = String(query || '').trim().toLowerCase();
        let visibleCount = 0;
        for (const card of this.catalogList.children) {
            const visible = !term || card.dataset.search?.includes(term);
            card.hidden = !visible;
            if (visible) visibleCount += 1;
        }
        if (term && visibleCount === 0 && this.catalogStatus) {
            this.catalogStatus.textContent = 'No catalog entries match this filter. Clear the search to see all entries.';
        } else if (this.catalogSummary && this.catalogStatus) {
            this.catalogStatus.textContent = this.catalogSummary;
        }
    }

    _addIndicatorRow() {
        const list = document.getElementById('mercuryIndicators');
        if (!list) return;
        if (list.children.length >= 10) {
            this._setPriorityMessage('Limit the request to ten caller-supplied indicators.', true);
            return;
        }
        this._setPriorityMessage('');
        const row = document.createElement('fieldset');
        row.className = 'mercury-indicator-row';
        row.innerHTML = `
            <legend>Context indicator</legend>
            <label>Indicator name <input name="indicatorName" required maxlength="64" pattern="[A-Za-z][A-Za-z0-9_.\\-]*"></label>
            <label>Normalized value (0–1) <input name="indicatorValue" type="number" required min="0" max="1" step="any"></label>
            <label>Source ID <input name="sourceId" required maxlength="128" pattern="[A-Za-z0-9][A-Za-z0-9_.:\\-]*"></label>
            <label class="mercury-checkbox-label"><input name="observed" type="checkbox" checked> Caller asserts observed</label>
            <button type="button" class="mercury-remove-indicator"><i class="bi bi-trash3" aria-hidden="true"></i> Remove</button>
        `;
        row.querySelector('.mercury-remove-indicator').addEventListener('click', () => {
            row.remove();
            this._setPriorityMessage(
                this.priorityForm.querySelectorAll('.mercury-indicator-row').length < 3
                    ? 'At least three indicator rows are required to request a score.'
                    : ''
            );
        });
        list.appendChild(row);
    }

    async _submitPriority() {
        if (!this.priorityForm || !this.priorityResult) return false;
        this.priorityResult.textContent = 'Submitting caller-provided context features…';
        const rows = [...this.priorityForm.querySelectorAll('.mercury-indicator-row')];
        if (rows.length < 3) {
            this._setPriorityMessage('Add at least three indicators before requesting a score.', true);
            return false;
        }
        const indicators = rows.map((row) => ({
            name: row.elements.indicatorName.value.trim(),
            value_0_to_1: Number(row.elements.indicatorValue.value),
            source_id: row.elements.sourceId.value.trim(),
            observed: row.elements.observed.checked,
        }));
        const payload = {
            aoi_id: this.priorityForm.elements.aoiId.value.trim(),
            minimum_indicators: 3,
            indicators,
        };
        const button = this.priorityForm.querySelector('[type="submit"]');
        if (button) button.disabled = true;
        this.priorityForm.setAttribute('aria-busy', 'true');
        try {
            const result = await this.app._apiRequest(config.API_CONFIG.endpoints.mercurySamplingPriority, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const score = result?.sampling_priority_score;
            const summary = score === null || score === undefined
                ? 'Data deficient: the available indicators do not support a score.'
                : Number.isFinite(Number(score))
                    ? `Exploratory sampling-priority score: ${Number(score).toFixed(3)}.`
                    : 'The service returned an invalid score; no result is displayed.';
            const caveat = result?.statement || 'No scientific interpretation was returned.';
            const review = result?.human_review_required === true ? ' Human review is required.' : '';
            const validation = ` Source status: ${result?.source_validation_status || 'unknown'}.`;
            this.priorityResult.textContent = `${summary} ${caveat}${review}${validation}`;
            return true;
        } catch (error) {
            this._setPriorityMessage(`Sampling-priority request failed: ${error.message}`, true);
            return false;
        } finally {
            if (button) button.disabled = false;
            this.priorityForm.removeAttribute('aria-busy');
        }
    }

    async _validateMeasurements() {
        if (!this.measurementForm || !this.measurementResult) return false;
        const input = this.measurementForm.elements.records;
        let records;
        try {
            records = JSON.parse(input.value);
        } catch {
            this._setMeasurementMessage('Enter a valid JSON array of environmental sample records.', true);
            return false;
        }
        if (!Array.isArray(records) || records.length < 1 || records.length > 500) {
            this._setMeasurementMessage('Provide between 1 and 500 environmental records.', true);
            return false;
        }

        this._setMeasurementMessage('Validating record metadata…');
        const button = this.measurementForm.querySelector('[type="submit"]');
        if (button) button.disabled = true;
        this.measurementForm.setAttribute('aria-busy', 'true');
        try {
            const result = await this.app._apiRequest(config.API_CONFIG.endpoints.mercuryMeasurementValidation, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ records }),
            });
            this._setMeasurementMessage(
                `Validated records: ${result?.valid_record_count ?? 'unknown'}. ` +
                `QA states: ${JSON.stringify(result?.qa_status_counts || {})}. ` +
                `Censoring: ${JSON.stringify(result?.qualifier_counts || {})}. ` +
                `${result?.interpretation || 'Metadata validation only.'}`
            );
            return true;
        } catch (error) {
            this._setMeasurementMessage(`Measurement metadata validation failed: ${error.message}`, true);
            return false;
        } finally {
            if (button) button.disabled = false;
            this.measurementForm.removeAttribute('aria-busy');
        }
    }

    _setMeasurementMessage(message, error = false) {
        if (!this.measurementResult) return;
        this.measurementResult.textContent = message;
        if (error) this.measurementResult.setAttribute('data-state', 'error');
        else this.measurementResult.removeAttribute('data-state');
    }

    _setPriorityMessage(message, error = false) {
        if (!this.priorityResult) return;
        this.priorityResult.textContent = message;
        if (error) this.priorityResult.setAttribute('data-state', 'error');
        else this.priorityResult.removeAttribute('data-state');
    }
}

Telemetry.instrumentClass(MercuryController);
