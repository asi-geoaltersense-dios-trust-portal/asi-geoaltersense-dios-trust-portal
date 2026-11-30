/**
 * @file ComposerController.js
 * @description Provides Composercontroller behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module ComposerController
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Composercontroller responsibility owned by this module.
 *
 * @exports
 * ComposerController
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
import { LOG, Toast, ControlHelpNotice, escHtml, Confirm, formatISO, safeInt, debounce } from '../core/Utils.js';

/**
 * @description Coordinates the ComposerController browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class ComposerController {
    /**
     * Initialize the Composer Controller
     * @param {Object} options - Configuration options
     * @param {FSQApiClient} options.api - API client instance
     * @param {FSQEventBus} options.events - Event bus instance
     * @param {Function} options.onSend - Callback when a message is sent
     * @param {Function} options.onResponse - Callback when a response is received
     */
    constructor(options = {}) {
        this.api = options.api || null;
        this.events = options.events || new FSQEventBus();
        this.onSend = options.onSend || null;
        this.onResponse = options.onResponse || null;

        // State
        this.state = {
            hasContent: false,
            charCount: 0,
            isActive: false,
            selectedFile: null,
            attachmentHelpPanelId: 'attachButtonHelp',
            sending: false,
            queue: [],
            abortCtrl: null,
            transcript: [],
            maxChars: 8000,
            maxFileSize: 10 * 1024 * 1024, // 10MB
        };

        // UI Elements
        this.elements = {
            prompt: null,
            sendBtn: null,
            attachBtn: null,
            cameraPhotoBtn: null,
            cameraVideoBtn: null,
            micBtn: null,
            fileInput: null,
            filePreview: null,
            fileNameDisplay: null,
            removeFileBtn: null,
            statusBar: null,
            charCounter: null,
            composerBox: null,
            copyTranscriptBtn: null,
            clearWorkstreamBtn: null,
        };

        this._debouncedResize = debounce(() => {
            const prompt = this.elements.prompt;
            if (!prompt) return;
            prompt.style.height = 'auto';
            prompt.style.height = `${Math.min(prompt.scrollHeight, 160)}px`;
        }, 100);

        this._init();
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INITIALIZATION
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _init() {
        LOG.composer('Initializing ComposerController...');
        this._cacheElements();
        this._setupEventListeners();
        LOG.composer('ComposerController initialized');
    }

    _cacheElements() {
        this.elements.prompt = document.getElementById('prompt');
        this.elements.sendBtn = document.getElementById('sendBtn');
        this.elements.attachBtn = document.getElementById('attachBtn');
        this.elements.cameraPhotoBtn = document.getElementById('cameraPhotoBtn');
        this.elements.cameraVideoBtn = document.getElementById('cameraVideoBtn');
        this.elements.micBtn = document.getElementById('micBtn');
        this.elements.fileInput = document.getElementById('fileInput');
        this.elements.filePreview = document.getElementById('filePreview');
        this.elements.fileNameDisplay = document.getElementById('fileNameDisplay');
        this.elements.removeFileBtn = document.getElementById('removeFileBtn');
        this.elements.statusBar = document.getElementById('statusBar');
        this.elements.charCounter = document.getElementById('charCounter');
        this.elements.composerBox = document.getElementById('composerBox');
        this.elements.copyTranscriptBtn = document.getElementById('copyTranscriptBtn');
        this.elements.clearWorkstreamBtn = document.getElementById('clearWorkstreamBtn');
        this.elements.newWorkstreamBtn = document.getElementById('newWorkstreamBtn');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // EVENT LISTENERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _setupEventListeners() {
        const prompt = this.elements.prompt;
        if (!prompt) return;

        // Input handler
        prompt.addEventListener('input', () => this._handleInput(prompt));

        // Send button
        if (this.elements.sendBtn) {
            this.elements.sendBtn.addEventListener('click', () => this.send());
        }

        // Keyboard shortcuts
        prompt.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                this.send();
            }
            if (e.key === 'Escape' && this.state.sending) {
                this.stopGeneration();
            }
        });

        // File attachment
        if (this.elements.attachBtn && this.elements.fileInput) {
            this.elements.attachBtn.addEventListener('click', () => this.elements.fileInput.click());
            this.elements.fileInput.addEventListener('change', (e) => this._handleFileSelect(e));
        }

        if (this.elements.removeFileBtn) {
            this.elements.removeFileBtn.addEventListener('click', () => this.removeFile());
        }

        // Media capture
        if (this.elements.cameraPhotoBtn) {
            this.elements.cameraPhotoBtn.addEventListener('click', () => this._handleCamera('photo'));
        }
        if (this.elements.cameraVideoBtn) {
            this.elements.cameraVideoBtn.addEventListener('click', () => this._handleCamera('video'));
        }
        if (this.elements.micBtn) {
            this.elements.micBtn.addEventListener('click', () => this._handleAudio());
        }

        // Copy & Clear
        if (this.elements.copyTranscriptBtn) {
            this.elements.copyTranscriptBtn.addEventListener('click', () => this.copyTranscript());
        }
        if (this.elements.clearWorkstreamBtn) {
            this.elements.clearWorkstreamBtn.addEventListener('click', () => this.clearWorkstream());
        }
        if (this.elements.newWorkstreamBtn) {
            this.elements.newWorkstreamBtn.addEventListener('click', () => this.newWorkstream());
        }

        // Focus/Blur
        prompt.addEventListener('focus', () => {
            this.state.isActive = true;
            this.elements.composerBox?.classList.add('active-toolbar');
        });

        prompt.addEventListener('blur', (e) => {
            if (!this.state.hasContent && !this.elements.composerBox?.contains(e.relatedTarget)) {
                this.state.isActive = false;
                this.elements.composerBox?.classList.remove('active-toolbar');
            }
        });

        // Global shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
                e.preventDefault();
                this.newWorkstream();
            }
        });

        // Coming soon buttons
        document.addEventListener('click', (e) => {
            const soonBtn = e.target.closest('.js-coming-soon');
            if (soonBtn) {
                Toast.show(soonBtn.dataset.message || 'Coming soon', 'info');
            }
        });

        LOG.composer('Event listeners attached');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // INPUT HANDLING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _handleInput(prompt) {
        const len = prompt.value.length;
        this.state.charCount = len;
        this.state.hasContent = len > 0;

        // Auto-resize
        this._debouncedResize();

        // Update char counter
        if (this.elements.charCounter) {
            const maxChars = this.state.maxChars;
            this.elements.charCounter.textContent = `${len} / ${maxChars}`;
            this.elements.charCounter.className =
                `char-counter${len > maxChars * 0.95 ? ' at-limit' : len > maxChars * 0.85 ? ' near-limit' : ''}`;
            // :has() selector fallback
            this.elements.composerBox?.classList.toggle('has-content', len > 0);
        }

        // Toggle content class
        this.elements.composerBox?.classList.toggle('has-content', len > 0);
        // Emit event
        this.events.emit('composer:input', {
            length: len,
            hasContent: len > 0,
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // SEND MESSAGE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async send() {
        const prompt = this.elements.prompt?.value.trim();
        if (!prompt) {
            ControlHelpNotice.show('sendButtonHelp', 'Please enter a message or instruction.', 'warn');
            return;
        }

        if (this.state.sending) {
            this.state.queue.push({
                prompt,
                file: this.state.selectedFile,
                attachmentHelpPanelId: this.state.attachmentHelpPanelId,
            });
            ControlHelpNotice.show('sendButtonHelp', 'Message queued.', 'info', 2000);
            LOG.composer('Message queued', { queueLen: this.state.queue.length });
            return;
        }

        const hasFile = this.state.selectedFile !== null;
        LOG.composer('Sending message', {
            promptLength: prompt.length,
            hasFile,
            fileSize: hasFile ? this.state.selectedFile.size : 0,
        });

        this.state.sending = true;
        this._updateSendButton(true);

        const originalPrompt = prompt;
        const file = this.state.selectedFile;

        // Clear input
        this.elements.prompt.value = '';
        this.state.hasContent = false;
        this.elements.prompt.style.height = 'auto';
        this.elements.composerBox?.classList.remove('has-content');
        if (this.elements.charCounter) {
            this.elements.charCounter.textContent = `0 / ${this.state.maxChars}`;
            this.elements.charCounter.className = 'char-counter';
        }

        this._setStatus(hasFile ? 'Processing document...' : 'Analyzing...', 'loading');

        try {
            // Emit send event
            this.events.emit('composer:send', {
                prompt: originalPrompt,
                hasFile,
                file: file,
            });

            // Process
            const result = hasFile ?
                await this._processFile(file, originalPrompt) :
                await this._sendMessage(originalPrompt);

            if (result) {
                // Add to transcript
                this.state.transcript.push({
                    role: 'user',
                    content: originalPrompt,
                    timestamp: new Date().toISOString(),
                });

                if (result.response) {
                    this.state.transcript.push({
                        role: 'assistant',
                        content: result.response,
                        timestamp: new Date().toISOString(),
                    });

                    // Emit response event
                    this.events.emit('composer:response', {
                        response: result.response,
                        raw: result,
                    });

                    // Callback
                    if (this.onResponse) {
                        this.onResponse(result.response, result);
                    }
                }

                ControlHelpNotice.show('sendButtonHelp', 'Analysis complete.', 'ok');
                LOG.composer('Analysis complete');
            }
        } catch (err) {
            if (err.name === 'AbortError') {
                LOG.composer('Generation aborted by user');
            } else {
                LOG.error('COMPOSER', 'Send failed', { error: err.message });
                ControlHelpNotice.show('sendButtonHelp', `Error: ${err.message}`, 'bad');
                this.events.emit('composer:error', { error: err.message });
            }
        } finally {
            this.state.sending = false;
            this._updateSendButton(false);
            this._setStatus('', '');

            // Process queue
            if (this.state.queue.length > 0) {
                const next = this.state.queue.shift();
                if (this.elements.prompt) {
                    this.elements.prompt.value = next.prompt;
                    this.elements.prompt.dispatchEvent(new Event('input'));
                }
                this.state.selectedFile = next.file;
                this.state.attachmentHelpPanelId = next.attachmentHelpPanelId;
                setTimeout(() => this.send(), 300);
            }
        }
    }

    async _sendMessage(message) {
        LOG.composer('Sending message to AI', { messageLength: message.length });

        const controller = new AbortController();
        this.state.abortCtrl = controller;

        try {
            if (!this.api) {
                throw new Error('API client not available');
            }

            const response = await this.api.post('/ai/chat', {
                prompt: message,
                context: {
                    vertical: 'geospatial',
                    mission_id: this._getActiveMissionId(),
                    temperature: 0.7,
                    max_tokens: 4096,
                },
            }, { signal: controller.signal });

            LOG.composer('AI response received', {
                responseLength: response?.response?.length || 0,
            });

            if (response?.response) {
                return response;
            } else {
                throw new Error('No response from AI');
            }
        } catch (err) {
            if (err.name === 'AbortError') throw err;
            LOG.error('COMPOSER', 'AI chat failed', { error: err.message });
            throw new Error('Failed to get AI response');
        } finally {
            this.state.abortCtrl = null;
        }
    }

    stopGeneration() {
        if (this.state.abortCtrl) {
            this.state.abortCtrl.abort();
            this.state.abortCtrl = null;
            ControlHelpNotice.show('sendButtonHelp', 'Generation stopped.', 'info');
            LOG.composer('Generation stopped by user');
            this.events.emit('composer:stop');
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // FILE HANDLING
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _handleFileSelect(e) {
        const file = e.target.files?.[0];
        if (!file) return;

        const helpPanelId = e.target.id === 'cameraInput' ? 'cameraButtonHelp' : 'attachButtonHelp';
        this.state.attachmentHelpPanelId = helpPanelId;
        const maxSize = this.state.maxFileSize;
        if (file.size > maxSize) {
            ControlHelpNotice.show(helpPanelId, `File too large. Maximum size is ${maxSize / 1024 / 1024} MB.`, 'bad');
            e.target.value = '';
            return;
        }

        this.state.selectedFile = file;
        if (this.elements.fileNameDisplay) {
            this.elements.fileNameDisplay.textContent = file.name;
        }
        this.elements.filePreview?.classList.remove('is-hidden');

        ControlHelpNotice.show(helpPanelId, `File attached: ${file.name} (${(file.size / 1024).toFixed(1)} KB).`, 'ok');
        LOG.files('File attached', {
            name: file.name,
            sizeKB: Math.round(file.size / 1024),
            type: file.type,
        });

        this.events.emit('composer:file:attached', {
            name: file.name,
            size: file.size,
            type: file.type,
        });
    }

    removeFile() {
        this.state.selectedFile = null;
        if (this.elements.fileInput) {
            this.elements.fileInput.value = '';
        }
        this.elements.filePreview?.classList.add('is-hidden');
        ControlHelpNotice.show(this.state.attachmentHelpPanelId, 'File attachment removed.', 'info');
        this.state.attachmentHelpPanelId = 'attachButtonHelp';
        LOG.files('File attachment removed');
        this.events.emit('composer:file:removed');
    }

    async _processFile(file, prompt) {
        LOG.files('Processing file', { name: file.name, size: file.size });

        const extension = file.name.split('.').pop()?.toLowerCase();
        const geospatialExtensions = ['geojson', 'kml', 'kmz', 'shp', 'tif', 'tiff'];

        if (geospatialExtensions.includes(extension)) {
            return this._processGeospatialFile(file, prompt);
        } else {
            return this._processDocument(file, prompt);
        }
    }

    async _processGeospatialFile(file, prompt) {
        ControlHelpNotice.show(this.state.attachmentHelpPanelId, `Processing geospatial file: ${file.name}`, 'info', 3000);
        LOG.geospatial('Processing geospatial file', { name: file.name });

        try {
            const text = await file.text();

            if (file.name.endsWith('.geojson')) {
                const data = JSON.parse(text);
                this.events.emit('composer:geojson:loaded', { data });
                ControlHelpNotice.show(this.state.attachmentHelpPanelId, 'GeoJSON loaded.', 'ok');
                return { type: 'geojson', data, prompt };
            }

            ControlHelpNotice.show(this.state.attachmentHelpPanelId, `File type ${extension} support coming soon.`, 'info');
            return { type: 'unsupported', name: file.name, prompt };
        } catch (err) {
            LOG.error('GEOSPATIAL', 'File processing failed', { error: err.message });
            throw new Error(`Failed to process file: ${err.message}`);
        }
    }

    async _processDocument(file, prompt) {
        ControlHelpNotice.show(this.state.attachmentHelpPanelId, `Processing document: ${file.name}`, 'info', 3000);
        LOG.files('Processing document', { name: file.name });

        try {
            // Read file content
            const text = await file.text();
            return {
                type: 'document',
                name: file.name,
                size: file.size,
                content: text,
                prompt,
            };
        } catch (err) {
            LOG.error('FILES', 'Document processing failed', { error: err.message });
            throw new Error(`Failed to process document: ${err.message}`);
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // MEDIA CAPTURE
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    async _handleCamera(mode) {
        LOG.info('MEDIA', `${mode} capture requested`);
        ControlHelpNotice.show('cameraButtonHelp', `${mode} capture starting.`, 'info');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: mode === 'photo' || mode === 'video',
                audio: mode === 'video',
            });

            const video = document.createElement('video');
            video.srcObject = stream;
            video.play();

            // Show preview
            const modal = this._createCameraModal(video, stream, mode);
            document.body.appendChild(modal);

            LOG.media(`${mode} capture preview ready`);
        } catch (err) {
            ControlHelpNotice.show('cameraButtonHelp', 'Camera access denied.', 'bad');
            LOG.error('MEDIA', 'Camera access denied', { error: err.message });
        }
    }

    _createCameraModal(video, stream, mode) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="camera-modal">
                <video id="cameraPreview" autoplay playsinline></video>
                <div class="camera-controls">
                    <button class="capture-btn" id="captureBtn">
                        <i class="bi bi-camera"></i> Capture
                    </button>
                    <button class="cancel-btn" id="cancelCameraBtn">
                        <i class="bi bi-x-lg"></i> Cancel
                    </button>
                </div>
            </div>
        `;

        const preview = modal.querySelector('#cameraPreview');
        preview.srcObject = stream;

        const captureBtn = modal.querySelector('#captureBtn');
        captureBtn.addEventListener('click', () => {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            canvas.toBlob((blob) => {
                if (blob) {
                    const file = new File([blob], `capture_${Date.now()}.png`, { type: 'image/png' });
                    this.state.selectedFile = file;
                    if (this.elements.fileNameDisplay) {
                        this.elements.fileNameDisplay.textContent = file.name;
                    }
                    this.elements.filePreview?.classList.remove('is-hidden');
                    this.state.attachmentHelpPanelId = 'cameraButtonHelp';
                    ControlHelpNotice.show('cameraButtonHelp', 'Image captured and attached.', 'ok');
                    this.events.emit('composer:file:attached', {
                        name: file.name,
                        size: file.size,
                        type: 'image/png',
                    });
                }
                stream.getTracks().forEach(t => t.stop());
                modal.remove();
                ControlHelpNotice.show('cameraButtonHelp', 'Capture cancelled.', 'info');
            }, 'image/png');
        });

        const cancelBtn = modal.querySelector('#cancelCameraBtn');
        cancelBtn.addEventListener('click', () => {
            stream.getTracks().forEach(t => t.stop());
            modal.remove();
        });

        return modal;
    }

    async _handleAudio() {
        LOG.info('MEDIA', 'Audio recording requested');
        ControlHelpNotice.show('micButtonHelp', 'Audio recording starting.', 'info');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            const chunks = [];

            mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                const file = new File([blob], `recording_${Date.now()}.webm`, { type: 'audio/webm' });
                this.state.selectedFile = file;
                this.state.attachmentHelpPanelId = 'micButtonHelp';
                if (this.elements.fileNameDisplay) {
                    this.elements.fileNameDisplay.textContent = file.name;
                }
                this.elements.filePreview?.classList.remove('is-hidden');
                ControlHelpNotice.show('micButtonHelp', 'Audio recording attached.', 'ok');
                this.events.emit('composer:file:attached', {
                    name: file.name,
                    size: file.size,
                    type: 'audio/webm',
                });
            };

            mediaRecorder.start();
            ControlHelpNotice.show('micButtonHelp', 'Recording audio for 10 seconds.', 'info');

            setTimeout(() => {
                mediaRecorder.stop();
                stream.getTracks().forEach(t => t.stop());
            }, 10000);
        } catch (err) {
            ControlHelpNotice.show('micButtonHelp', 'Microphone access denied.', 'bad');
            LOG.error('MEDIA', 'Microphone access denied', { error: err.message });
        }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // TRANSCRIPT MANAGEMENT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    copyTranscript() {
        const container = document.querySelector('.messages-container');
        if (!container) {
            Toast.show('No transcript to copy', 'warn');
            return;
        }

        let text = 'GeoAlterSense Mission Transcript\n' + '═'.repeat(48) + '\n\n';
        const messages = container.querySelectorAll('.msg-group');

        messages.forEach(group => {
            const role = group.classList.contains('user') ? 'User' : 'AI Assistant';
            const bubble = group.querySelector('.msg-bubble');
            if (bubble && !group.id) {
                const content = bubble.dataset.rawText || bubble.textContent || '';
                text += `【${role}】\n${content}\n\n`;
            }
        });

        navigator.clipboard.writeText(text).then(() => {
            Toast.show('Transcript copied to clipboard', 'ok');
            LOG.composer('Transcript copied');
        }).catch(() => {
            Toast.show('Failed to copy transcript', 'bad');
        });
    }

    clearWorkstream() {
        Confirm.show(
            'Clear Workstream?',
            'All messages in this workstream will be permanently removed.',
            { okText: 'Clear', cancelText: 'Cancel', type: 'warn' }
        ).then(confirmed => {
            if (confirmed) {
                const container = document.querySelector('.messages-container');
                if (container) {
                    container.innerHTML = '';
                    this.state.transcript = [];
                    Toast.show('Workstream cleared', 'ok');
                    LOG.composer('Workstream cleared');
                    this.events.emit('composer:cleared');
                }
            }
        });
    }

    newWorkstream() {
        LOG.composer('Starting new workstream');
        this.clearWorkstream();
        this.events.emit('composer:new');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // UI HELPERS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    _updateSendButton(sending) {
        if (!this.elements.sendBtn) return;

        if (sending) {
            this.elements.sendBtn.disabled = true;
            this.elements.sendBtn.innerHTML = '<i class="bi bi-hourglass-split" aria-hidden="true"></i>';
            this.elements.sendBtn.setAttribute('aria-label', 'Processing...');
        } else {
            this.elements.sendBtn.disabled = false;
            this.elements.sendBtn.innerHTML = '<i class="bi bi-send-fill" aria-hidden="true"></i>';
            this.elements.sendBtn.setAttribute('aria-label', 'Send message');
        }
    }

    _setStatus(msg, type = '') {
        if (!this.elements.statusBar) return;
        this.elements.statusBar.className = `composer-status ${type}`;
        this.elements.statusBar.innerHTML = type === 'loading' ?
            `<span class="status-spinner" aria-hidden="true"></span> ${escHtml(msg)}` :
            escHtml(msg);
    }

    _getActiveMissionId() {
        // Get from global state or event
        return window.activeMissionId || null;
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // PUBLIC METHODS
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    setPrompt(text) {
        if (this.elements.prompt) {
            this.elements.prompt.value = text;
            this.elements.prompt.dispatchEvent(new Event('input'));
            this.elements.prompt.focus();
        }
    }

    getPrompt() {
        return this.elements.prompt?.value || '';
    }

    hasAttachment() {
        return this.state.selectedFile !== null;
    }

    getAttachment() {
        return this.state.selectedFile;
    }

    isSending() {
        return this.state.sending;
    }

    getTranscript() {
        return this.state.transcript;
    }

    clear() {
        this.state.transcript = [];
        if (this.elements.prompt) {
            this.elements.prompt.value = '';
            this.elements.prompt.dispatchEvent(new Event('input'));
        }
        this.removeFile();
        this.events.emit('composer:cleared');
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DESTROY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    destroy() {
        // Stop any ongoing operations
        this.stopGeneration();

        // Clear state
        this.state = {
            hasContent: false,
            charCount: 0,
            isActive: false,
            selectedFile: null,
            sending: false,
            queue: [],
            abortCtrl: null,
            transcript: [],
            maxChars: 8000,
            maxFileSize: 10 * 1024 * 1024,
        };

        LOG.composer('ComposerController destroyed');
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Telemetry.instrumentClass(ComposerController);
export default ComposerController;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// END OF FILE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
