/**
 * @file IntelligentSim.js
 * @description Provides Intelligentsim behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module IntelligentSim
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Intelligentsim responsibility owned by this module.
 *
 * @exports
 * IntelligentSim
 *
 * @dependencies
 * - ./Telemetry.js
 * - ./AARABBrainConnector.js
 * - ./Cursor.js
 * - ./FSQConfig.js
 * - ./CodeExtractor.js
 * - ./Orchestrator.js
 * - ./SemanticCache.js
 * - ./VisionEnhancer.js
 *
 * @sideEffects
 * May read browser state, register event handlers, update the DOM, or call network services.
 *
 * @security
 * Validate untrusted input and preserve authentication, authorization, and sensitive-data boundaries.
 */
/*!
 * ============================================================================
 * IntelligentSim — AABAB Autonomous Browser Agent
 * Version: 4.0.0 • June 2026
 * Author: Stephen Karitu • Arybit Technologies • https://arybit.co.ke
 *
 * Enhanced with:
 * - Code Generation from Page Analysis (CodeExtractor)
 * - Multi-stage Workflow Engine (Orchestrator)
 * - Semantic Action Cache (SemanticCache)
 * - Vision Enhancement (VisionEnhancer)
 * - Learning & Feedback System (FeedbackSystem)
 * ============================================================================
 */

import { Telemetry } from './Telemetry.js';
import { brainConnector } from './AARABBrainConnector.js';
import { cursor } from './Cursor.js';
import { config } from './FSQConfig.js';
import { getCodeExtractor } from './CodeExtractor.js';
import { getOrchestrator } from './Orchestrator.js';
import { getSemanticCache } from './SemanticCache.js';
import { getVisionEnhancer } from './VisionEnhancer.js';
import { getFeedbackSystem } from './FeedbackSystem.js';

/**
 * @description Coordinates the IntelligentSim browser-side responsibility.
 *
 * @class
 * @returns {void}
 */
export class IntelligentSim {
  constructor(options = {}) {
    const doc = options.document || document;
    const location = doc.location ? doc.location.href : 'detached or cross-origin document';
    console.log(`%c[IntelligentSim] 🧠 Agent constructor called.`, 'color: #ffcb6b; font-weight: bold;');
    console.log(`   - Target Document: ${location}`);
    
    // Sanitize options for logging
    const safeOptions = { ...options };
    if (safeOptions.document) safeOptions.document = '[Document]';
    if (safeOptions.surface) safeOptions.surface = '[IframeElement]';
    console.log(`   - Options:`, safeOptions);

    this.config = Object.freeze({
      showCursor: true,
      cursorColor: 'rgba(0,120,255,0.85)',
      cursorSize: 14,
      analysisInterval: options.analysisInterval || config.ANALYSIS_INTERVAL || 6000,
      logActions: true,
      maxRetries: 3,
      actionTimeout: 30000,
      codingEnabled: options.codingEnabled !== undefined ? options.codingEnabled : config.CODING_ENABLED,
      visionEnabled: options.visionEnabled !== undefined ? options.visionEnabled : true,
      learningEnabled: options.learningEnabled !== undefined ? options.learningEnabled : true,
      cacheEnabled: options.cacheEnabled !== undefined ? options.cacheEnabled : true,
      workflowEnabled: options.workflowEnabled !== undefined ? options.workflowEnabled : true,
      ...options
    });

    this.isRunning = false;
    this.isPaused = false;
    this.profile = (options.profile || config.DEFAULT_PROFILE || 'omnis').toLowerCase();
    this.extractedData = [];
    this.actionHistory = [];
    this.lastUrl = null;
    this.consecutiveFailures = 0;
    this.maxConsecutiveFailures = 3;
    this.codingActions = [];
    this.codingResults = [];
    
    // ============================================================
    // INITIALIZE ALL COMPONENTS
    // ============================================================
    
    // 1. Semantic Cache - Short-term memory
    this.semanticCache = getSemanticCache({
      debug: this.config.logActions,
      maxSize: 100,
      ttl: 60000
    });
    
    // 2. Vision Enhancer - Visual understanding
    this.visionEnhancer = getVisionEnhancer({
      debug: this.config.logActions,
      captureQuality: 0.5,
      maxCaptureSize: 1024,
      visionModel: options.visionModel || 'llava:13b'
    });
    
    // 3. Code Extractor - DOM to code generation
    this.codeExtractor = getCodeExtractor({
      debug: this.config.logActions,
      codingAgent: typeof window !== 'undefined' ? window.arybit?.coding : null,
      brainConnector: null // Will be set after brain initialization
    });
    
    // 4. Feedback System - Learning & improvement
    this.feedbackSystem = getFeedbackSystem({
      debug: this.config.logActions,
      autoLearn: this.config.learningEnabled,
      maxLogSize: 10000
    });
    
    // 5. Orchestrator - Multi-step workflows
    this.orchestrator = getOrchestrator({
      debug: this.config.logActions,
      agent: this,
      brainConnector: null, // Will be set after brain initialization
      maxSteps: 20,
      maxRetries: 3
    });
    
    // Brain interface with all integrations
    this.brain = {
      decide: async (payload) => {
        // Check for coding-specific payload
        if (this.config.codingEnabled && this._isCodingPayload(payload)) {
          return this._handleCodingDecision(payload);
        }
        return brainConnector.decide(payload, this.profile);
      },
      setProfile: (p) => { 
        this.profile = (p || config.DEFAULT_PROFILE || 'omnis').toLowerCase(); 
        brainConnector.setProfile(this.profile); 
      },
      clearCache: () => brainConnector.clearCache(),
      getMetrics: () => brainConnector.getMetrics(),
      executeCodingAction: (action, params) => brainConnector.executeCodingAction(action, params)
    };
    
    // Set brain on dependent components
    this.codeExtractor.brainConnector = this.brain;
    this.orchestrator.brainConnector = this.brain;
    
    if (options.aarabProxyUrl || options.aarabBrainEndpoint) {
      brainConnector.configure({
        proxyUrl: options.aarabProxyUrl,
        endpoint: options.aarabBrainEndpoint,
        profile: this.profile,
        codingEnabled: this.config.codingEnabled
      });
    }
    
    this.cursor = cursor;
    this.doc = doc;
    this.surface = options.surface || null;
    
    // Retrieve task from URL or localStorage
    const urlParams = new URLSearchParams(this.doc.location?.search || '');
    let storedTask = null;
    try {
      storedTask = localStorage.getItem('aarab_current_task');
    } catch (e) {
      console.warn('[AABAB] localStorage access blocked:', e);
    }
    this.task = urlParams.get('aarab_task') || storedTask || 'Analyze this page';
    console.log(`   - Initial Task: "${this.task}"`);

    this._initOverlay();
    
    // Initialize coding agent if enabled
    if (this.config.codingEnabled) {
      console.log('[IntelligentSim] Coding Agent integration enabled');
      this._initCodingSupport();
    }
    
    // Initialize vision if enabled
    if (this.config.visionEnabled) {
      console.log('[IntelligentSim] Vision enhancement enabled');
    }
    
    // Log component status
    console.log('[IntelligentSim] Components initialized:', {
      cache: this.config.cacheEnabled,
      vision: this.config.visionEnabled,
      coding: this.config.codingEnabled,
      learning: this.config.learningEnabled,
      workflow: this.config.workflowEnabled
    });
  }

  /* ---------------------------------------------
   * ENHANCED PAGE ANALYSIS WITH VISION & CACHE
   * --------------------------------------------- */
  
  /**
   * Analyze page with vision enhancement and cache
   */
  async analyzePageEnhanced() {
    this.updateThought('Scanning page structure and content...');
    
    try {
      // Get standard analysis
      const analysis = this.analyzePage();
      
      // Check cache for this URL
      const cacheKey = `page_analysis:${analysis.url}`;
      let enhancedAnalysis = analysis;
      
      if (this.config.cacheEnabled) {
        const cached = this.semanticCache.get(
          document.body,
          { action: 'page_analysis', url: analysis.url }
        );
        if (cached) {
          this.updateThought('📦 Using cached page analysis');
          return cached;
        }
      }
      
      // Add vision enhancement if enabled
      if (this.config.visionEnabled) {
        this.updateThought('👁️ Enhancing with vision analysis...');
        try {
          const visionData = await this.visionEnhancer.enhanceSnapshot(analysis);
          enhancedAnalysis.vision = visionData.vision;
          enhancedAnalysis.visual_description = visionData.vision?.description || '';
        } catch (error) {
          console.warn('[IntelligentSim] Vision enhancement failed:', error);
        }
      }
      
      // Store in cache
      if (this.config.cacheEnabled) {
        this.semanticCache.set(
          document.body,
          { action: 'page_analysis', url: analysis.url },
          enhancedAnalysis
        );
      }
      
      return enhancedAnalysis;
    } catch (err) {
      console.error('[AABAB IntelligentSim] Failed to analyze page', err);
      const safeUrl = (this.doc && this.doc.location) ? this.doc.location.href : 'about:blank';
      return { url: safeUrl, title: '', contentSummary: '', interactiveElements: [] };
    }
  }

  /* ---------------------------------------------
   * ENHANCED INSTRUCTION EXECUTION WITH CACHE
   * --------------------------------------------- */
  
  /**
   * Execute an instruction with caching and learning
   */
  async executeInstruction(instruction) {
    const startTime = Date.now();
    const targetDescription = instruction.target || instruction.targetDescription;
    
    // Check cache first
    if (this.config.cacheEnabled && targetDescription) {
      const cacheKey = this.semanticCache.generateKey(
        this.doc.querySelector(targetDescription) || document.body,
        instruction
      );
      
      const cached = this.semanticCache.get(
        this.doc.querySelector(targetDescription) || document.body,
        instruction
      );
      
      if (cached) {
        this.log('Cache hit for', instruction.action);
        this.feedbackSystem.logAction(instruction, {
          element: targetDescription,
          url: this.doc.location?.href
        }, {
          success: true,
          latency: Date.now() - startTime,
          cached: true
        });
        return cached;
      }
    }
    
    // Execute the instruction
    let result = null;
    let success = false;
    let error = null;
    
    try {
      // Check if this is a coding action
      if (this.config.codingEnabled && this._isCodingAction(instruction.action)) {
        result = await this._handleCodingInstruction(instruction);
        success = result?.success !== false;
      } else {
        result = await this._executeInstruction(instruction, this.doc, this.doc.defaultView);
        success = result !== false;
      }
    } catch (err) {
      error = err.message;
      success = false;
      console.error(`[IntelligentSim] Error executing ${instruction.action}:`, err);
    }
    
    const latency = Date.now() - startTime;
    
    // Log the action
    if (this.config.learningEnabled) {
      this.feedbackSystem.logAction(instruction, {
        element: targetDescription,
        url: this.doc.location?.href
      }, {
        success: success,
        latency: latency,
        error: error,
        result: result
      });
    }
    
    // Cache if successful
    if (this.config.cacheEnabled && success && targetDescription) {
      const targetEl = this.doc.querySelector(targetDescription);
      if (targetEl) {
        this.semanticCache.recordSuccess(targetEl, instruction, result);
      }
    }
    
    return result;
  }

  /* ---------------------------------------------
   * WORKFLOW ORCHESTRATION
   * --------------------------------------------- */
  
  /**
   * Execute a multi-step workflow
   */
  async executeWorkflow(goal, options = {}) {
    if (!this.config.workflowEnabled) {
      console.warn('[IntelligentSim] Workflow execution disabled');
      return { success: false, error: 'Workflow execution disabled' };
    }
    
    this.updateThought(`🔄 Executing workflow: ${goal}`);
    
    try {
      const result = await this.orchestrator.execute(goal, {
        ...options,
        agent: this,
        context: {
          currentUrl: this.doc.location?.href,
          snapshot: this.analyzePage(),
          profile: this.profile
        }
      });
      
      if (result.success) {
        this.updateThought(`✅ Workflow completed: ${goal}`);
      } else {
        this.updateThought(`❌ Workflow failed: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      console.error('[IntelligentSim] Workflow execution failed:', error);
      return { success: false, error: error.message };
    }
  }

  /* ---------------------------------------------
   * CODE GENERATION FROM PAGE ANALYSIS
   * --------------------------------------------- */
  
  /**
   * Generate code from page element
   */
  async generateCodeFromPage(selector, options = {}) {
    if (!this.config.codingEnabled) {
      return { success: false, error: 'Coding agent disabled' };
    }
    
    const target = typeof selector === 'string' 
      ? this.doc.querySelector(selector) 
      : selector;
    
    if (!target) {
      return { success: false, error: `Element not found: ${selector}` };
    }
    
    this.updateThought('💻 Generating code from page element...');
    
    try {
      const extraction = await this.codeExtractor.extract(
        target,
        options.extractionType || 'card',
        {
          enhanceWithBrain: true,
          codeExtractor: this.codeExtractor
        }
      );
      
      if (extraction.success === false) {
        return { success: false, error: extraction.error || 'Extraction failed' };
      }
      
      // Generate project from extraction
      const project = await this.codeExtractor.generateProjectFromExtraction(
        extraction,
        {
          projectName: options.projectName || `extracted-${Date.now()}`,
          language: options.language || 'html',
          framework: options.framework || '',
          author: options.author || 'AARAB Agent'
        }
      );
      
      this.updateThought(`✅ Code generated from page: ${project.project_name}`);
      
      return project;
    } catch (error) {
      console.error('[IntelligentSim] Code generation failed:', error);
      return { success: false, error: error.message };
    }
  }

  /* ---------------------------------------------
   * MAIN THINKING LOOP - ENHANCED
   * --------------------------------------------- */
  
  async thinkAndAct() {
    if (!this.isRunning || this.isPaused) return;

    if (document.visibilityState !== 'visible') {
      console.warn('[AABAB Agent] UI not stable — waiting');
      setTimeout(() => this.thinkAndAct(), 1000);
      return;
    }

    if (window.__AARAB_UI_BLOCKED === true) {
      setTimeout(() => this.thinkAndAct(), 800);
      return;
    }

    this.updateThought('Analyzing context & consulting Brain...');
    if (this.config.logActions) console.log('%c[AABAB Agent] Analyzing page...', 'color:#00BFFF; font-weight:bold');

    // Enhanced analysis with vision
    const analysis = await this.analyzePageEnhanced();
    
    console.log('[AABAB DEBUG] Enhanced page snapshot:', {
      pageAvailable: Boolean(analysis.url),
      interactiveCount: analysis.interactiveElements?.length || 0,
      hasVision: Boolean(analysis.vision),
    });

    // Detect successful form submission
    if (this.lastUrl && analysis.url !== this.lastUrl) {
      if (/login|signup|register|signin/i.test(this.lastUrl) && 
          !/login|signup|register|signin/i.test(analysis.url)) {
        console.log('%c[AABAB Agent] Auth success detected (URL change). Stopping loop.', 'color:#32CD32');
        this.updateThought('✅ Authentication Successful');
        this.stop();
        return;
      }
    }
    this.lastUrl = analysis.url;

    const payload = {
      dom_snapshot: analysis,
      execution_surface: this.surface ? 'iframe:target' : 'main',
      surface_origin: this.doc.location?.origin || 'unknown',
      coding_request: this.config.codingEnabled && this._isCodingPayload({ dom_snapshot: analysis }),
      vision_available: this.config.visionEnabled && !!analysis.vision,
      learning_stats: this.config.learningEnabled ? this.feedbackSystem.getStats() : null
    };

    console.log('[AABAB BRAIN] About to call decide() with enhanced payload');

    this.extractedData.push({
      url: analysis.url,
      title: analysis.title,
      contentSummary: analysis.contentSummary,
      elementCount: analysis.interactiveElements?.length || 0,
      hasVision: !!analysis.vision,
      timestamp: new Date().toISOString()
    });
    if (this.extractedData.length > 20) this.extractedData.shift();

    const brainResponse = await this.brain.decide(payload);
    console.log('[AABAB CRITICAL] Brain response received:', Telemetry.summarize(brainResponse));

    let instructions = [];
    if (brainResponse.ok && brainResponse.actions) {
      this.updateThought(`Received ${brainResponse.actions.length} instructions.`);
      this.showBrainJSON(brainResponse.actions);
      console.log('%c[AABAB Agent] Brain response OK.', 'color: #a5d6a7', {
        instructionCount: Array.isArray(brainResponse.actions) ? brainResponse.actions.length : 0,
      });
      instructions = Array.isArray(brainResponse.actions) ? brainResponse.actions : [];
    } else {
      this.updateThought('No clear instructions. Waiting...');
      console.warn('[AABAB Agent] Brain response not OK or no actions received.', {
        response: Telemetry.summarize(brainResponse),
      });
    }

    if (instructions.length === 0) {
      console.warn('[AABAB DEBUG] Brain gave no actions → forcing test login sequence');
      instructions = [
        { action: 'type', targetDescription: 'email or username', value: 'veritas@example.com' },
        { action: 'type', targetDescription: 'password', value: 'TestPass123!' },
        { action: 'click', targetDescription: 'log in' }
      ];
    }

    let execDoc = null;
    let execWin = null;
    if (!this.surface) {
      execDoc = this.doc;
      execWin = execDoc.defaultView || window;
    }

    let successCount = 0;
    let failureCount = 0;

    for (const instr of instructions) {
      if (!this.isRunning || this.isPaused) break;

      // Handle coding-specific actions
      if (this.config.codingEnabled && this._isCodingAction(instr.action)) {
        await this._handleCodingInstruction(instr);
        successCount++;
        continue;
      }

      // Use enhanced execution with caching
      const result = await this.executeInstruction(instr);
      if (result && result.success !== false) {
        successCount++;
        this.actionHistory.push({ ...instr, success: true, timestamp: Date.now() });
      } else {
        failureCount++;
        this.actionHistory.push({ ...instr, success: false, timestamp: Date.now() });
        // Log failure for learning
        if (this.config.learningEnabled) {
          this.feedbackSystem.logCorrection(instr, { action: 'skip', reason: 'failed' }, {
            element: instr.target || instr.targetDescription,
            url: this.doc.location?.href
          });
        }
      }

      if (this.actionHistory.length > 50) this.actionHistory.shift();
      await new Promise(r => setTimeout(r, 3000));
    }

    // Track consecutive failures
    if (failureCount > successCount) {
      this.consecutiveFailures++;
    } else {
      this.consecutiveFailures = 0;
    }

    // Stop if too many consecutive failures
    if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
      console.warn(`[AABAB Agent] Too many consecutive failures (${this.consecutiveFailures}). Stopping.`);
      this.updateThought(`⚠️ Stopped after ${this.consecutiveFailures} failures`);
      this.stop();
      return;
    }

    setTimeout(() => this.thinkAndAct(), this.config.analysisInterval + Math.random() * 4000);
  }

  /* ---------------------------------------------
   * PAGE ANALYSIS (Original)
   * --------------------------------------------- */
  analyzePage() {
    this.updateThought('Scanning page structure and content...');
    try {
      const title = this.doc.title || '';
      const mainText = Array.from(this.doc.querySelectorAll('p,h1,h2,h3,li,article'))
        .map(el => el.innerText.trim())
        .filter(t => t.length > 10)
        .slice(0, 20)
        .join(' | ');

      const interactiveElements = Array.from(
        this.doc.querySelectorAll('button,a,input,textarea,select,[role="button"],[onclick]')
      ).filter(el => {
        if (el.id === 'launchAgent' || 
            el.closest('.aarab-browser-agent') || 
            el.closest('#aarab-agent-runtime') || 
            el.closest('#aarab-thought-overlay')) {
          return false;
        }

        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && 
               this.doc.defaultView.getComputedStyle(el).visibility !== 'hidden';
      }).map(el => {
        let label = (el.textContent || el.placeholder || el.value || el.ariaLabel || el.id || '').trim();
        if (!label && ['input', 'textarea', 'select'].includes(el.tagName.toLowerCase())) {
          const prev = el.previousElementSibling;
          if (prev && (prev.tagName === 'LABEL' || prev.tagName === 'SPAN' || prev.tagName === 'DIV' || prev.tagName === 'P')) {
            label = prev.textContent.trim();
          } else if (el.parentElement && el.parentElement.tagName === 'LABEL') {
            label = el.parentElement.textContent.replace(el.value, '').trim();
          }
        }
        return {
          tag: el.tagName.toLowerCase(),
          type: el.type || '',
          label: label.substring(0, 100),
          name: el.name || el.id || ''
        };
      });

      console.log('[AABAB IntelligentSim] Page analysis complete.', { title, elements: interactiveElements.length });
      return {
        url: (this.doc && this.doc.location) ? this.doc.location.href : 'about:blank',
        title,
        contentSummary: mainText || 'No significant text content',
        interactiveElements
      };
    } catch (err) {
      console.error('[AABAB IntelligentSim] Failed to analyze page', err);
      const safeUrl = (this.doc && this.doc.location) ? this.doc.location.href : 'about:blank';
      return { url: safeUrl, title: '', contentSummary: '', interactiveElements: [] };
    }
  }

  /* ---------------------------------------------
   * INSTRUCTION EXECUTION (Original)
   * --------------------------------------------- */
  async _executeInstruction(instr, execDoc, execWin) {
    const targetDescription = instr.target || instr.targetDescription;

    switch (instr.action) {
      case 'read':
        await new Promise(r => setTimeout(r, instr.params?.duration || instr.duration || 3000));
        return true;

      case 'scroll':
        const scrollAmount = parseInt(instr.params?.value || instr.value || 500, 10);
        if (execWin) {
          execWin.scrollBy({ top: scrollAmount, behavior: 'smooth' });
        } else {
          execDoc.documentElement.scrollTop += scrollAmount;
        }
        await new Promise(r => setTimeout(r, 1000));
        return true;

      case 'wait':
        await new Promise(r => setTimeout(r, instr.params?.duration || instr.duration || 2000));
        return true;

      case 'click':
      case 'type':
        if (!targetDescription) {
          console.warn(`[AABAB Agent] Instruction for "${instr.action}" is missing a target.`, {
            instruction: Telemetry.summarize(instr),
          });
          return false;
        }

        let targetEl = null;

        // Direct CSS selector match
        try {
          if (/[\[.#]/.test(targetDescription)) {
            const direct = execDoc.querySelector(targetDescription);
            if (direct) {
              const rect = direct.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0 && execWin.getComputedStyle(direct).visibility !== 'hidden') {
                console.log('[AABAB Agent] Direct selector matched.', {
                  target: Telemetry.summarize(targetDescription),
                });
                targetEl = direct;
              }
            }
          }

          // Submit button fallback
          if (!targetEl && instr.action === 'click' && 
              (targetDescription.includes('submit') || targetDescription.includes('login'))) {
            targetEl = execDoc.querySelector('button[type="submit"], input[type="submit"], button[name*="login"], input[name*="login"]');
            if (targetEl) console.log('[AABAB Agent] Fallback submit button found.');
          }
        } catch (e) { /* ignore */ }

        // Semantic type target
        if (!targetEl && instr.action === 'type') {
          targetEl = this._resolveTypeTarget(targetDescription, execDoc);
          if (targetEl) {
            console.log('[AABAB Agent] Semantic target matched.', {
              target: Telemetry.summarize(targetDescription),
            });
          } else {
            console.warn('[AABAB Agent] Semantic target resolution failed.', {
              target: Telemetry.summarize(targetDescription),
            });
          }
        }

        // Fallback: keyword matching
        if (!targetEl) {
          const description = targetDescription.toLowerCase();
          const keywords = description.replace(/button|labeled|input|field|click|type|'/g, '').trim().split(/\s+/).filter(w => w.length > 2);

          const candidates = Array.from(execDoc.querySelectorAll('button, a, input, textarea, select, label, [role="button"], [tabindex], [onclick]'))
            .filter(el => {
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0 || execWin.getComputedStyle(el).visibility === 'hidden') return false;
              const elText = (el.textContent + ' ' + (el.placeholder || '') + ' ' + (el.name || '') + ' ' + (el.ariaLabel || '') + ' ' + (el.id || '') + ' ' + (el.value || '') + ' ' + (el.type || '')).toLowerCase();
              return keywords.length === 0 || keywords.some(kw => elText.includes(kw));
            });

          if (candidates.length > 0) {
            candidates.sort((a, b) => {
              const priorityTags = ['button', 'a', 'input', 'select', 'textarea', 'label'];
              const scoreA = priorityTags.includes(a.tagName.toLowerCase()) ? 2 : 0;
              const scoreB = priorityTags.includes(b.tagName.toLowerCase()) ? 2 : 0;
              if (scoreA !== scoreB) return scoreB - scoreA;
              const rectA = a.getBoundingClientRect();
              const rectB = b.getBoundingClientRect();
              return (rectA.width * rectA.height) - (rectB.width * rectB.height);
            });
            targetEl = candidates[0];
          }
        }

        if (targetEl) {
          console.log('[AABAB DEBUG] Target element state:', {
            tag: targetEl.tagName,
            type: targetEl.type,
            disabled: targetEl.disabled,
            offsetWidth: targetEl.offsetWidth,
            offsetHeight: targetEl.offsetHeight,
            isVisible: targetEl.offsetParent !== null,
            computedDisplay: execWin.getComputedStyle(targetEl).display,
            boundingRect: targetEl.getBoundingClientRect()
          });

          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          await new Promise(r => setTimeout(r, 600));

          const coords = this.getCenterCoordinates(targetEl);
          const offset = this._getFrameOffset();

          await this.cursor.moveSmooth(coords.x + offset.x, coords.y + offset.y);
          
          return new Promise(resolve => {
            this.hoverAt(coords.x, coords.y);
            const actionDelay = instr.params?.duration || (400 + Math.random() * 600);
            setTimeout(() => {
              if (instr.action === 'click') {
                this.clickAt(coords.x, coords.y, execDoc);
                resolve(true);
              } else if (instr.action === 'type') {
                const val = instr.params?.value || instr.value || '';
                this.typeText(targetEl, val).then(() => {
                  resolve(true);
                });
              } else {
                resolve(true);
              }
            }, actionDelay);
          });
        } else {
          console.warn(`[AABAB Agent] Could not find target for "${instr.action}".`, {
            target: Telemetry.summarize(targetDescription),
          });
          return false;
        }

      default:
        console.warn(`[AABAB Agent] Unknown action: ${instr.action}`);
        return false;
    }
  }

  /* ---------------------------------------------
   * CODING AGENT INTEGRATION (Enhanced)
   * --------------------------------------------- */
  
  _isCodingPayload(payload) {
    if (!payload || typeof payload !== 'object') return false;
    
    if (payload.coding_request || payload._coding_request) return true;
    
    if (payload.dom_snapshot) {
      const snapshot = payload.dom_snapshot;
      const text = JSON.stringify(snapshot).toLowerCase();
      const codingKeywords = ['code', 'generate', 'review', 'test', 'deploy', 'php', 'javascript', 'python', 'function', 'class'];
      return codingKeywords.some(kw => text.includes(kw));
    }
    
    if (this.task) {
      const taskLower = this.task.toLowerCase();
      const codingKeywords = ['generate code', 'create function', 'write class', 'deploy', 'test code', 'review code'];
      return codingKeywords.some(kw => taskLower.includes(kw));
    }
    
    return false;
  }

  _isCodingAction(action) {
    if (!action) return false;
    const codingActions = ['generate_code', 'review_code', 'run_tests', 'deploy', 'create_project', 'code_generated', 'code_reviewed', 'tests_run', 'deployed', 'project_created'];
    return codingActions.includes(action);
  }

  async _handleCodingDecision(payload) {
    console.log('[IntelligentSim] Processing coding decision');
    this.updateThought('🧑‍💻 Processing coding request...');
    
    try {
      const intent = this._extractCodingIntent(payload);
      let result = null;
      
      switch (intent.action) {
        case 'generate':
          result = await this.brain.executeCodingAction('generateCode', {
            project_id: intent.project_id || 1,
            requirements: intent.requirements || this.task,
            context: intent.context || {}
          });
          break;
          
        case 'review':
          result = await this.brain.executeCodingAction('reviewCode', {
            code_id: intent.code_id
          });
          break;
          
        case 'test':
          result = await this.brain.executeCodingAction('runTests', {
            code_id: intent.code_id
          });
          break;
          
        case 'deploy':
          result = await this.brain.executeCodingAction('deployCode', {
            code_id: intent.code_id,
            environment: intent.environment || 'staging'
          });
          break;
          
        case 'create_project':
          result = await this.brain.executeCodingAction('createProject', {
            name: intent.name || 'AARAB-Coded-Project',
            description: intent.description || 'Generated by AARAB Agent',
            language: intent.language || 'php',
            framework: intent.framework || 'laravel'
          });
          break;
          
        case 'generate_from_page':
          // New: Generate code from current page element
          result = await this.generateCodeFromPage(
            intent.selector || 'body',
            {
              extractionType: intent.type || 'card',
              projectName: intent.name || `page-extracted-${Date.now()}`,
              language: intent.language || 'html',
              framework: intent.framework || ''
            }
          );
          break;
          
        default:
          return this.brain.decide(payload, this.profile);
      }
      
      const instructions = this._formatCodingResultAsInstructions(result, intent);
      
      this.codingResults.push({
        timestamp: Date.now(),
        intent: intent,
        result: result,
        success: result && result.success
      });
      
      if (this.codingResults.length > 20) this.codingResults.shift();
      
      this.updateThought('✅ Coding action completed');
      
      return {
        ok: true,
        actions: instructions,
        confidence: 0.9,
        coding: true,
        coding_result: result,
        metadata: {
          coding_action: intent.action,
          coding_success: result && result.success
        }
      };
      
    } catch (error) {
      console.error('[IntelligentSim] Coding decision failed:', error);
      this.updateThought('❌ Coding action failed');
      
      return {
        ok: false,
        actions: [],
        confidence: 0,
        error: error.message,
        coding: true
      };
    }
  }

  _extractCodingIntent(payload) {
    const intent = {
      action: 'generate',
      project_id: 1,
      requirements: this.task || '',
      context: {}
    };
    
    if (payload.dom_snapshot) {
      const snapshot = payload.dom_snapshot;
      const text = JSON.stringify(snapshot).toLowerCase();
      
      if (text.includes('review')) intent.action = 'review';
      else if (text.includes('test')) intent.action = 'test';
      else if (text.includes('deploy')) intent.action = 'deploy';
      else if (text.includes('project')) intent.action = 'create_project';
      else if (text.includes('from page') || text.includes('extract')) intent.action = 'generate_from_page';
      else if (text.includes('generate') || text.includes('create')) intent.action = 'generate';
      
      const projectMatch = text.match(/project[_\s]+id[:\s]+(\d+)/i);
      if (projectMatch) intent.project_id = parseInt(projectMatch[1]);
      
      const codeMatch = text.match(/code[_\s]+id[:\s]+(\d+)/i);
      if (codeMatch) intent.code_id = parseInt(codeMatch[1]);
      
      const envMatch = text.match(/environment[:\s]+(\w+)/i);
      if (envMatch) intent.environment = envMatch[1];
      
      const reqMatch = text.match(/requirements[:\s]+([^\n]+)/i);
      if (reqMatch) intent.requirements = reqMatch[1];
      
      const selectorMatch = text.match(/selector[:\s]+([^\n]+)/i);
      if (selectorMatch) intent.selector = selectorMatch[1];
      
      const typeMatch = text.match(/type[:\s]+(\w+)/i);
      if (typeMatch) intent.type = typeMatch[1];
    }
    
    if (this.task) {
      const taskLower = this.task.toLowerCase();
      if (taskLower.includes('generate') || taskLower.includes('write') || taskLower.includes('create')) {
        if (taskLower.includes('function') || taskLower.includes('class') || taskLower.includes('code')) {
          intent.action = 'generate';
          intent.requirements = this.task;
        }
        if (taskLower.includes('from page') || taskLower.includes('extract')) {
          intent.action = 'generate_from_page';
        }
      }
    }
    
    return intent;
  }

  _formatCodingResultAsInstructions(result, intent) {
    const instructions = [];
    
    if (!result || !result.success) {
      instructions.push({
        action: 'status',
        description: `Coding action failed: ${result?.error || 'Unknown error'}`,
        success: false
      });
      return instructions;
    }
    
    switch (intent.action) {
      case 'generate':
        instructions.push({
          action: 'code_generated',
          description: `Generated code successfully (ID: ${result.code_id})`,
          code_id: result.code_id,
          code: result.code,
          file_path: result.file_path,
          success: true
        });
        break;
        
      case 'review':
        instructions.push({
          action: 'code_reviewed',
          description: `Review complete: ${result.status || 'approved'}`,
          review_id: result.review_id,
          score_quality: result.score_quality,
          score_security: result.score_security,
          findings: result.findings,
          success: true
        });
        break;
        
      case 'test':
        instructions.push({
          action: 'tests_run',
          description: `Tests: ${result.passed}/${result.passed + result.failed} passed`,
          passed: result.passed,
          failed: result.failed,
          coverage: result.coverage,
          success: result.status === 'passed'
        });
        break;
        
      case 'deploy':
        instructions.push({
          action: 'deployed',
          description: `Deployed to ${result.environment} (${result.version_tag})`,
          deployment_id: result.deployment_id,
          environment: result.environment,
          version: result.version_tag,
          url: result.url,
          success: true
        });
        break;
        
      case 'create_project':
        instructions.push({
          action: 'project_created',
          description: `Project "${result.name}" created (ID: ${result.project_id})`,
          project_id: result.project_id,
          name: result.name,
          language: result.language,
          framework: result.framework,
          success: true
        });
        break;
        
      case 'generate_from_page':
        instructions.push({
          action: 'code_generated_from_page',
          description: `Generated project "${result.project_name}" from page element`,
          project_id: result.project_id,
          project_name: result.project_name,
          files: result.files,
          success: true
        });
        break;
    }
    
    return instructions;
  }

  async _handleCodingInstruction(instr) {
    console.log(`[IntelligentSim] Handling coding action: ${instr.action}`);
    this.updateThought(`💻 ${instr.description || 'Executing coding action...'}`);
    
    try {
      let result = null;
      
      if (instr.coding_result) {
        this.codingActions.push(instr);
        this.updateThought(`✅ ${instr.description || 'Coding action completed'}`);
        return instr.coding_result;
      }
      
      switch (instr.action) {
        case 'generate_code':
          result = await this.brain.executeCodingAction('generateCode', {
            project_id: instr.project_id || 1,
            requirements: instr.requirements || this.task,
            context: instr.context || {}
          });
          break;
          
        case 'review_code':
          result = await this.brain.executeCodingAction('reviewCode', {
            code_id: instr.code_id
          });
          break;
          
        case 'run_tests':
          result = await this.brain.executeCodingAction('runTests', {
            code_id: instr.code_id
          });
          break;
          
        case 'deploy':
          result = await this.brain.executeCodingAction('deployCode', {
            code_id: instr.code_id,
            environment: instr.environment || 'staging'
          });
          break;
          
        case 'create_project':
          result = await this.brain.executeCodingAction('createProject', {
            name: instr.name || 'AARAB-Coded-Project',
            description: instr.description || 'Generated by AARAB Agent',
            language: instr.language || 'php',
            framework: instr.framework || 'laravel'
          });
          break;
          
        case 'code_generated_from_page':
          result = await this.generateCodeFromPage(
            instr.selector || 'body',
            {
              extractionType: instr.type || 'card',
              projectName: instr.project_name || `page-extracted-${Date.now()}`,
              language: instr.language || 'html',
              framework: instr.framework || ''
            }
          );
          break;
          
        default:
          console.warn(`[IntelligentSim] Unknown coding action: ${instr.action}`);
          return null;
      }
      
      if (result && result.success) {
        this.updateThought(`✅ ${this._getCodingSuccessMessage(instr.action, result)}`);
        this.codingActions.push({ ...instr, coding_result: result, success: true });
      } else {
        this.updateThought(`❌ ${instr.action} failed: ${result?.error || 'Unknown error'}`);
        this.codingActions.push({ ...instr, coding_result: result, success: false });
      }
      
      return result;
      
    } catch (error) {
      console.error(`[IntelligentSim] Coding instruction failed:`, error);
      this.updateThought(`❌ Coding action failed: ${error.message}`);
      this.codingActions.push({ ...instr, success: false, error: error.message });
      return null;
    }
  }

  _getCodingSuccessMessage(action, result) {
    switch (action) {
      case 'generate_code':
        return `Code generated (ID: ${result.code_id})`;
      case 'review_code':
        return `Review complete: ${result.status || 'approved'}`;
      case 'run_tests':
        return `Tests: ${result.passed}/${result.passed + result.failed} passed`;
      case 'deploy':
        return `Deployed to ${result.environment} (${result.version_tag})`;
      case 'create_project':
        return `Project "${result.name}" created (ID: ${result.project_id})`;
      case 'code_generated_from_page':
        return `Project "${result.project_name}" created from page`;
      default:
        return 'Coding action completed';
    }
  }

  /* ---------------------------------------------
   * CURSOR & ELEMENT HELPERS (Original)
   * --------------------------------------------- */
  _getFrameOffset() {
    let x = 0, y = 0;
    if (this.surface) {
      try {
        const rect = this.surface.getBoundingClientRect();
        return { x: rect.left, y: rect.top };
      } catch (e) { /* ignore */ }
    }
    try {
      if (this.doc !== document && this.doc.defaultView && 
          (this.doc.defaultView.frameElement || 
           (this.doc.defaultView.parent && this.doc.defaultView.parent !== this.doc.defaultView))) {
        const rect = this.doc.defaultView.frameElement.getBoundingClientRect();
        x = rect.left;
        y = rect.top;
      }
    } catch (e) { /* ignore cross-origin restrictions */ }
    return { x, y };
  }

  hoverAt(x, y) {
    const el = this.doc.elementFromPoint(x, y);
    if (!el) return;
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: x, clientY: y }));
    setTimeout(() => el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })), 400 + Math.random() * 800);
  }

  clickAt(x, y, doc = this.doc) {
    const el = doc.elementFromPoint(x, y);
    if (!el) return;

    el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });

    const rect = el.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2;
    const clientY = rect.top + rect.height / 2;

    [
      ['pointerdown',   {isPrimary: true, pointerType: 'mouse'}],
      ['mousedown',     {}],
      ['pointerup',     {isPrimary: true, pointerType: 'mouse'}],
      ['mouseup',       {}],
      ['click',         {}],
      ['pointercancel', {}]
    ].forEach(([type, extra]) => {
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: doc.defaultView,
        detail: 1,
        screenX: clientX + (doc.defaultView.screenX || 0),
        screenY: clientY + (doc.defaultView.screenY || 0),
        clientX, clientY,
        button: 0,
        buttons: 1,
        ...extra
      }));
    });

    if (typeof el.click === 'function') {
      el.click();
    }
  }

  _setElementValue(element, value) {
    if (!element) return;
    const proto = element.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) descriptor.set.call(element, value);
    else element.value = value;
  }

  _scoreTypeTarget(el, keywords) {
    const textParts = [];
    textParts.push(el.placeholder || '', el.name || '', el.id || '', el.getAttribute('aria-label') || '');
    if (el.labels && el.labels.length > 0) {
      textParts.push(Array.from(el.labels).map(l => l.textContent || '').join(' '));
    }
    if (el.id) {
      const explicit = this.doc.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicit) textParts.push(explicit.textContent || '');
    }
    textParts.push(el.closest('label')?.textContent || '');

    const haystack = textParts.join(' ').toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) score += 3;
    }
    if ((/user|name/.test(haystack)) && keywords.some(kw => /user|name/.test(kw))) score += 4;
    if ((/mail|email/.test(haystack)) && keywords.some(kw => /mail|email/.test(kw))) score += 4;
    if ((/pass/.test(haystack)) && keywords.some(kw => /pass/.test(kw))) score += 4;

    if (el.type === 'submit') score += 5;
    if (keywords.some(kw => (el.textContent || el.value || '').toLowerCase().trim() === kw)) score += 10;

    const type = (el.type || '').toLowerCase();
    if (type === 'hidden' || el.disabled || el.readOnly) score -= 100;
    if (['text', 'email', 'password', 'search', 'tel', 'url'].includes(type) || el.tagName === 'TEXTAREA') score += 2;
    return score;
  }

  _resolveTypeTarget(targetDescription, doc = this.doc) {
    const description = (targetDescription || '').toLowerCase();
    let el = null;

    if (description.includes('email') || description.includes('user') || description.includes('login')) {
      el = doc.querySelector([
        'input[name="email" i]',
        'input[name="username" i]',
        'input[name="user" i]',
        'input[id="email" i]',
        'input[id="username" i]',
        'input[autocomplete="email"]',
        'input[placeholder*="email" i]',
        'input[placeholder*="user" i]',
        'input[type="email"]'
      ].join(', '));
    }

    if (!el && (description.includes('pass') || description.includes('password'))) {
      el = doc.querySelector([
        'input[name="password" i]',
        'input[name="pass" i]',
        'input[id="password" i]',
        'input[id="pass" i]',
        'input[autocomplete="current-password"]',
        'input[autocomplete="new-password"]',
        'input[type="password"]',
        'input[placeholder*="pass" i]'
      ].join(', '));
    }

    if (description.includes('otp') || description.includes('code') || description.includes('verification')) {
      el = doc.querySelector([
        'input[name="otp" i]',
        'input[name="code" i]',
        'input[name="verification_code" i]',
        'input[autocomplete="one-time-code"]',
        'input[placeholder*="otp" i]',
        'input[placeholder*="code" i]',
        'input[id*="otp" i]',
        'input[id*="code" i]'
      ].join(', '));
    }

    if (el) return el;

    const keywords = description
      .replace(/button|labeled|input|field|click|type|'|"|the|a|an|choose|enter/g, ' ')
      .split(/\s+/)
      .map(w => w.trim())
      .filter(w => w.length > 1);

    const fillable = Array.from(
      doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, [contenteditable="true"], [role="textbox"]')
    ).filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && doc.defaultView.getComputedStyle(el).visibility !== 'hidden';
    });

    if (fillable.length === 0) return null;

    const ranked = fillable
      .map(el => ({ el, score: this._scoreTypeTarget(el, keywords) }))
      .sort((a, b) => b.score - a.score);

    return ranked[0].score > -50 ? ranked[0].el : fillable[0];
  }

  async typeText(element, text) {
    if (!element) return;

    element.focus();
    element.value = '';
    element.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    element.dispatchEvent(new InputEvent('change', { bubbles: true, composed: true }));

    let success = false;
    for (const char of text) {
      const before = new InputEvent('beforeinput', {
        bubbles: true, cancelable: true, composed: true,
        data: char, inputType: 'insertText'
      });

      if (element.dispatchEvent(before) === false) {
        console.warn('[AARAB] beforeinput canceled for char', char);
        break;
      }

      const sel = element.ownerDocument.getSelection();
      if (sel && sel.rangeCount) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(element.ownerDocument.createTextNode(char));
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }

      element.value += char;
      element.dispatchEvent(new InputEvent('input', {
        bubbles: true, composed: true, data: char, inputType: 'insertText'
      }));

      await new Promise(r => setTimeout(r, 50 + Math.random() * 120));
      success = true;
    }

    if (!success || element.value !== text) {
      console.warn('[AARAB] Falling back to direct descriptor set');
      const proto = Object.getPrototypeOf(element);
      const desc = Object.getOwnPropertyDescriptor(proto, 'value') || 
                   Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      if (desc?.set) {
        desc.set.call(element, text);
      } else {
        element.value = text;
      }
      element.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      element.dispatchEvent(new InputEvent('change', { bubbles: true, composed: true }));
    }

    element.dispatchEvent(new Event('blur', { bubbles: true }));
    console.log('[AARAB] Field update completed.', {
      inputType: element.type || element.tagName?.toLowerCase(),
    });
  }

  getCenterCoordinates(element) {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 + (Math.random() - 0.5) * 20,
      y: rect.top + rect.height / 2 + (Math.random() - 0.5) * 20
    };
  }

  /* ---------------------------------------------
   * UI OVERLAY (Original)
   * --------------------------------------------- */
  _initOverlay() {
    if (this.doc.getElementById('aarab-thought-overlay')) return;

    this.overlay = this.doc.createElement('div');
    this.overlay.id = 'aarab-thought-overlay';
    Object.assign(this.overlay.style, {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      width: '340px',
      padding: '0',
      background: 'rgba(15, 23, 42, 0.95)',
      color: '#e2e8f0',
      borderRadius: '12px',
      fontFamily: '"Inter", system-ui, sans-serif',
      fontSize: '13px',
      zIndex: '2147483647',
      boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
      backdropFilter: 'blur(8px)',
      border: '1px solid rgba(255,255,255,0.1)',
      transition: 'all 0.3s ease',
      pointerEvents: 'none',
      lineHeight: '1.5',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    });
    
    this.overlay.innerHTML = `
      <div style="background:rgba(0,0,0,0.2); padding:10px 16px; border-bottom:1px solid rgba(255,255,255,0.05); display:flex; align-items:center; gap:10px; pointer-events:auto;">
        <div style="width:8px; height:8px; background:#38bdf8; border-radius:50%; box-shadow:0 0 8px #38bdf8;"></div>
        <strong style="color:#38bdf8; font-size:13px; letter-spacing:0.5px;">AARAB</strong>
        
        <div style="margin-left:auto; display:flex; gap:4px; background:rgba(0,0,0,0.3); padding:2px; border-radius:6px;">
           <button id="aarab-tab-brain" style="background:rgba(56, 189, 248, 0.15); color:#38bdf8; border:none; border-radius:4px; font-size:10px; font-weight:600; padding:4px 10px; cursor:pointer; transition:all 0.2s;">Brain</button>
           <button id="aarab-tab-net" style="background:transparent; color:#94a3b8; border:none; border-radius:4px; font-size:10px; font-weight:600; padding:4px 10px; cursor:pointer; transition:all 0.2s;">Network</button>
        </div>
        <button id="aarab-stop-btn" style="margin-left:8px; background:rgba(239,68,68,0.15); color:#fca5a5; border:1px solid rgba(239,68,68,0.3); border-radius:4px; font-size:10px; padding:4px 8px; cursor:pointer; transition:all 0.2s;">STOP</button>
      </div>
      
      <div style="padding:16px; min-height:100px; pointer-events:auto;">
        <div id="aarab-view-brain">
            <div id="aarab-thought-content" style="opacity:0.9; font-size:13px; margin-bottom:12px;">Initializing neural link...</div>
            <div style="display:flex; gap:8px; font-size:11px; color:#64748b;">
                <span>Status: <span id="aarab-status-val" style="color:#a5d6a7;">Active</span></span>
                <span>•</span>
                <span>Task: <span id="aarab-task-val" style="color:#e2e8f0; max-width:150px; display:inline-block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; vertical-align:bottom;">${this.task}</span></span>
            </div>
        </div>

        <div id="aarab-view-net" style="display:none;">
            <div id="aarab-json-log" style="background:rgba(0,0,0,0.3); padding:10px; border-radius:6px; font-family:'Menlo', monospace; font-size:10px; color:#a5d6a7; height:180px; overflow-y:auto; white-space:pre-wrap; border:1px solid rgba(255,255,255,0.05); scrollbar-width:thin;">Waiting for instructions...</div>
        </div>
      </div>
    `;
    
    const stopBtn = this.overlay.querySelector('#aarab-stop-btn');
    const tabBrain = this.overlay.querySelector('#aarab-tab-brain');
    const tabNet = this.overlay.querySelector('#aarab-tab-net');
    const viewBrain = this.overlay.querySelector('#aarab-view-brain');
    const viewNet = this.overlay.querySelector('#aarab-view-net');

    if (stopBtn) {
      stopBtn.onclick = () => {
        console.log('[AARAB UI] Stop button clicked');
        this.stop();
        this.updateThought('🛑 Agent Stopped by User');
      };
    }

    const switchTab = (tab) => {
      console.log('[AARAB UI] Switching tab to:', tab);
      if (tab === 'brain') {
        tabBrain.style.background = 'rgba(56, 189, 248, 0.15)';
        tabBrain.style.color = '#38bdf8';
        tabNet.style.background = 'transparent';
        tabNet.style.color = '#94a3b8';
        viewBrain.style.display = 'block';
        viewNet.style.display = 'none';
      } else {
        tabNet.style.background = 'rgba(56, 189, 248, 0.15)';
        tabNet.style.color = '#38bdf8';
        tabBrain.style.background = 'transparent';
        tabBrain.style.color = '#94a3b8';
        viewNet.style.display = 'block';
        viewBrain.style.display = 'none';
      }
    };

    if (tabBrain) tabBrain.onclick = () => switchTab('brain');
    if (tabNet) tabNet.onclick = () => switchTab('net');

    if (this.doc.body) this.doc.body.appendChild(this.overlay);
    else this.doc.addEventListener('DOMContentLoaded', () => this.doc.body.appendChild(this.overlay));
  }

  updateThought(text) {
    const el = this.overlay ? this.overlay.querySelector('#aarab-thought-content') : null;
    if (el) {
      el.textContent = text;
      el.style.color = '#fff';
      setTimeout(() => el.style.color = '#e2e8f0', 300);
    }
  }

  showBrainJSON(data) {
    const logEl = this.overlay ? this.overlay.querySelector('#aarab-json-log') : null;
    if (logEl) {
      logEl.textContent = JSON.stringify(data, null, 2);
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  /* ---------------------------------------------
   * CODING SUPPORT IN OVERLAY
   * --------------------------------------------- */
  _initCodingSupport() {
    const overlay = this.overlay;
    if (!overlay) return;
    
    const header = overlay.querySelector('div:first-child');
    if (!header) return;
    
    if (overlay.querySelector('#aarab-tab-coding')) return;
    
    const codingTab = document.createElement('button');
    codingTab.id = 'aarab-tab-coding';
    codingTab.style.cssText = `
      background: transparent;
      color: #94a3b8;
      border: none;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
      transition: all 0.2s;
    `;
    codingTab.textContent = '💻 Code';
    
    const stopBtn = overlay.querySelector('#aarab-stop-btn');
    if (stopBtn) {
      header.insertBefore(codingTab, stopBtn);
    } else {
      header.appendChild(codingTab);
    }
    
    const viewContainer = overlay.querySelector('div[style*="padding:16px"]');
    if (viewContainer) {
      const codingView = document.createElement('div');
      codingView.id = 'aarab-view-coding';
      codingView.style.display = 'none';
      codingView.innerHTML = `
        <div style="background:rgba(0,0,0,0.3); padding:10px; border-radius:6px; font-family:'Menlo', monospace; font-size:10px; color:#a5d6a7; height:180px; overflow-y:auto; white-space:pre-wrap; border:1px solid rgba(255,255,255,0.05); scrollbar-width:thin;">
          <div style="color:#64748b; text-align:center; padding:40px 0;">
            <div style="font-size:24px; margin-bottom:12px;">💻</div>
            Coding Agent ready.<br>
            Use "generate code", "review code", or "deploy" in your task.<br>
            <span style="color:#38bdf8;">New: "extract from page" to generate code from any element!</span>
          </div>
          <div id="coding-status" style="color:#a5d6a7; padding:8px; border-top:1px solid rgba(255,255,255,0.05);"></div>
        </div>
      `;
      viewContainer.appendChild(codingView);
      
      codingTab.onclick = () => {
        this._switchTab('coding');
      };
    }
  }

  _switchTab(tab) {
    const overlay = this.overlay;
    if (!overlay) return;
    
    const tabs = {
      brain: overlay.querySelector('#aarab-tab-brain'),
      net: overlay.querySelector('#aarab-tab-net'),
      coding: overlay.querySelector('#aarab-tab-coding')
    };
    
    const views = {
      brain: overlay.querySelector('#aarab-view-brain'),
      net: overlay.querySelector('#aarab-view-net'),
      coding: overlay.querySelector('#aarab-view-coding')
    };
    
    Object.entries(tabs).forEach(([key, el]) => {
      if (!el) return;
      if (key === tab) {
        el.style.background = 'rgba(56, 189, 248, 0.15)';
        el.style.color = '#38bdf8';
      } else {
        el.style.background = 'transparent';
        el.style.color = '#94a3b8';
      }
    });
    
    Object.entries(views).forEach(([key, el]) => {
      if (el) {
        el.style.display = key === tab ? 'block' : 'none';
      }
    });
  }

  log(message, data = null) {
    if (this.config.logActions) {
      console.log('[IntelligentSim] Diagnostic event.', Telemetry.summarize({ message, data }));
    }
  }

  /* ---------------------------------------------
   * LIFECYCLE METHODS
   * --------------------------------------------- */
  async start() {
    console.log(`%c[IntelligentSim] 🚀 start() invoked.`, 'color: #89ddff; font-weight: bold;');
    console.log(`   - isRunning: ${this.isRunning}`);
    console.log(`   - Document readyState: ${this.doc.readyState}`);

    await new Promise(resolve => {
      if (this.doc.readyState === 'complete') return resolve();
      this.doc.addEventListener('readystatechange', () => {
        if (this.doc.readyState === 'complete') resolve();
      }, { once: true });
    });

    if (this.doc.defaultView && this.doc.defaultView.__AABAB_AGENT_STARTED__) {
      console.warn('[IntelligentSim] Agent start blocked: Global lock active.');
      return;
    }
    if (this.doc.defaultView) this.doc.defaultView.__AABAB_AGENT_STARTED__ = true;

    if (this.isRunning) return;

    this.isRunning = true;
    this.isPaused = false;
    if (this.config.logActions) {
      console.log('%c[AABAB Agent] ✅ INTELLIGENTSIM STARTED. Beginning think/act loop.', 'color:#32CD32; font-weight:bold; font-size: 1.1em;');
    }
    this.thinkAndAct();
  }

  pause() {
    this.isPaused = true;
    if (this.config.logActions) console.log('%c[AABAB Agent] ⏸️ Agent Paused.', 'color:#ffa500; font-weight:bold');
  }

  resume() {
    this.isPaused = false;
    if (this.config.logActions) console.log('%c[AABAB Agent] ▶️ Agent Resumed.', 'color:#32CD32; font-weight:bold');
    this.thinkAndAct();
  }

  stop() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.config.logActions) console.log('%c[AABAB Agent] 🛑 Agent Stopped.', 'color:#f44336; font-weight:bold');
  }

  destroy() {
    this.stop();
    if (this.doc.defaultView) {
      delete this.doc.defaultView.AABAB_AGENT_INSTANCE;
      delete this.doc.defaultView.__AABAB_AGENT_STARTED__;
    }
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
      this.overlay = null;
    }
  }

  setProfile(profile) {
    this.profile = (profile || config.DEFAULT_PROFILE || 'omnis').toLowerCase();
    this.brain.setProfile(this.profile);
  }

  getActionHistory() {
    return this.actionHistory;
  }

  getExtractedData() {
    return this.extractedData;
  }

  getCodingActions() {
    return this.codingActions;
  }

  getCodingResults() {
    return this.codingResults;
  }

  getLearningStats() {
    return this.feedbackSystem.getStats();
  }

  getLearningReport(options = {}) {
    return this.feedbackSystem.generateReport(options);
  }

  getCacheStats() {
    return this.semanticCache.getStats();
  }

  getVisionStats() {
    return this.visionEnhancer.getStats();
  }

  getOrchestratorStatus() {
    return this.orchestrator.getStatus();
  }

  /**
   * Bootstrap agent inside a given document context.
   */
  static bootstrapInDocument(doc, surface = null, options = {}) {
    console.log('%c[IntelligentSim] Bootstrapping agent inside target document...', 'color: #89ddff');

    if (doc.defaultView?.AABAB_AGENT_INSTANCE) {
      return doc.defaultView.AABAB_AGENT_INSTANCE;
    }

    ['click', 'mousedown', 'keydown', 'keypress', 'input', 'keyup', 'change', 'touchstart'].forEach(eventType => {
      doc.addEventListener(eventType, (e) => {
        console.log(`[AABAB DEBUG] Iframe ${eventType} detected.`, {
          targetType: e.target?.tagName?.toLowerCase() || 'unknown',
        });
      }, { capture: true, passive: true });
    });

    const agent = new IntelligentSim({
      showCursor: options.showCursor !== false,
      logActions: options.logActions !== false,
      document: doc,
      surface,
      profile: options.profile,
      aarabBrainEndpoint: options.aarabBrainEndpoint,
      aarabProxyUrl: options.aarabProxyUrl,
      analysisInterval: options.analysisInterval,
      codingEnabled: options.codingEnabled !== undefined ? options.codingEnabled : config.CODING_ENABLED,
      visionEnabled: options.visionEnabled !== undefined ? options.visionEnabled : true,
      learningEnabled: options.learningEnabled !== undefined ? options.learningEnabled : true,
      cacheEnabled: options.cacheEnabled !== undefined ? options.cacheEnabled : true,
      workflowEnabled: options.workflowEnabled !== undefined ? options.workflowEnabled : true
    });

    doc.defaultView.AABAB_AGENT_INSTANCE = agent;

    try {
      if (doc.defaultView.parent !== doc.defaultView) {
        doc.defaultView.parent.postMessage({ type: 'agent_ready', profiles: 20 }, '*');
      }
    } catch (_) { /* cross-origin parent */ }

    if (options.autoStart === true) {
      agent.start();
    }

    return agent;
  }
}

// Export default instance
Telemetry.instrumentClass(IntelligentSim);
export default IntelligentSim;

// Auto-initialize if window load event is available
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('load', () => {
    if (!window.IntelligentSim) {
      window.IntelligentSim = IntelligentSim;
    }
  });
}
