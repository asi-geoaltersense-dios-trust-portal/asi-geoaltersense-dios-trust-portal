/**
 * ============================================================================
 * Cursor - AABAB Shared Human-Like Cursor Engine
 * Version: 1.3.0 • June 2026
 * Author: Stephen Karitu • Arybit Technologies • https://arybit.co.ke
 *
 * Responsibilities:
 * -----------------
 * • Provide a single, shared, high-fidelity cursor instance across the entire
 *   AABAB browser agent ecosystem.
 * • Create and manage a visually prominent custom cursor overlay.
 * • Execute natural, human-like movements using randomized quadratic Bézier curves.
 * • Ensure smooth, frame-accurate positioning with realistic acceleration.
 * • Serve as the centralized low-level pointer simulation layer.
 * • Support coding agent visual feedback and status indicators.
 * • Provide visual feedback for code generation, review, testing, and deployment.
 *
 * Design:
 * -------
 * • Strict singleton pattern — only one cursor exists per document context.
 * • Fully self-contained, no external dependencies.
 * • Optimized for visual realism in autonomous agent demonstrations.
 * • Enhanced with coding action visual feedback.
 * • Supports multiple visual states for different coding operations.
 * ============================================================================
 */

import { Telemetry } from './Telemetry.js';

class Cursor {
  constructor() {
    this.cursorElement = null;
    this.currentX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
    this.currentY = typeof window !== 'undefined' ? window.innerHeight / 2 : 0;
    this.isVisible = true;
    this.isInitialized = false;
    this.moveQueue = [];
    this.isMoving = false;
    this.codingMode = false;
    this.codingState = 'idle'; // idle, generating, reviewing, testing, deploying, success, error
    this.codingColor = 'rgba(147, 51, 234, 0.85)'; // Purple for coding mode
    this.defaultColor = 'rgba(0, 120, 255, 0.85)';
    this.codingStates = {
      idle: { color: 'rgba(147, 51, 234, 0.85)', size: 16, glow: 'rgba(147, 51, 234, 0.6)' },
      generating: { color: 'rgba(147, 51, 234, 0.95)', size: 18, glow: 'rgba(147, 51, 234, 0.8)' },
      reviewing: { color: 'rgba(59, 130, 246, 0.95)', size: 17, glow: 'rgba(59, 130, 246, 0.8)' },
      testing: { color: 'rgba(16, 185, 129, 0.95)', size: 17, glow: 'rgba(16, 185, 129, 0.8)' },
      deploying: { color: 'rgba(245, 158, 11, 0.95)', size: 18, glow: 'rgba(245, 158, 11, 0.8)' },
      success: { color: 'rgba(34, 197, 94, 0.95)', size: 16, glow: 'rgba(34, 197, 94, 0.8)' },
      error: { color: 'rgba(239, 68, 68, 0.95)', size: 16, glow: 'rgba(239, 68, 68, 0.8)' }
    };

    this.config = {
      size: 14,
      codingSize: 16,
      color: 'rgba(0, 120, 255, 0.85)',
      glowColor: 'rgba(0, 120, 255, 0.6)',
      codingGlowColor: 'rgba(147, 51, 234, 0.6)',
      animationDuration: '0.12s',
      pulseDuration: 2000,
      rippleDuration: 500,
      defaultSteps: 45,
      minDuration: 400,
      maxDuration: 800,
      codingMode: false
    };

    // Lazy initialization: Cursor is created only when first moved/used
  }

  /**
   * Initializes the custom cursor overlay and appends it to the document body.
   * Safe to call multiple times — idempotent.
   * @param {number} [startX] - Initial X position
   * @param {number} [startY] - Initial Y position
   */
  init(startX, startY) {
    if (this.cursorElement) return;

    if (startX !== undefined && startY !== undefined) {
      this.currentX = startX;
      this.currentY = startY;
    }

    this.cursorElement = document.createElement('div');
    this.cursorElement.className = 'aabab-cursor';
    
    const size = this.config.codingMode ? this.config.codingSize : this.config.size;
    const color = this.config.codingMode ? this.config.codingColor : this.config.color;
    const glowColor = this.config.codingMode ? this.config.codingGlowColor : this.config.glowColor;
    
    Object.assign(this.cursorElement.style, {
      width: `${size}px`,
      height: `${size}px`,
      background: color,
      borderRadius: '50%',
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: 9999999,
      left: '0',
      top: '0',
      transform: 'translate(-50%, -50%)',
      boxShadow: `0 0 16px 4px ${glowColor},
                  0 0 8px 2px ${glowColor} inset`,
      transition: `transform ${this.config.animationDuration} cubic-bezier(0.2, 0.8, 0.4, 1),
                  background 0.3s ease,
                  width 0.3s ease,
                  height 0.3s ease,
                  box-shadow 0.3s ease`,
      willChange: 'transform',
      opacity: '1'
    });

    // Pulse animation
    this.cursorElement.style.animation = 'aabab-cursor-pulse 2s infinite alternate';

    // Inject keyframe animation
    if (!document.getElementById('aabab-cursor-style')) {
      const style = document.createElement('style');
      style.id = 'aabab-cursor-style';
      style.textContent = `
        @keyframes aabab-cursor-pulse {
          from { 
            box-shadow: 0 0 16px 4px ${glowColor}, 0 0 8px 2px ${glowColor} inset; 
          }
          to { 
            box-shadow: 0 0 24px 8px ${glowColor}, 0 0 12px 4px ${glowColor} inset; 
          }
        }
        @keyframes aabab-cursor-coding-pulse {
          from { 
            box-shadow: 0 0 20px 6px rgba(147, 51, 234, 0.6), 0 0 12px 4px rgba(147, 51, 234, 0.4) inset;
            transform: translate(-50%, -50%) scale(1);
          }
          to { 
            box-shadow: 0 0 32px 12px rgba(147, 51, 234, 0.8), 0 0 16px 6px rgba(147, 51, 234, 0.6) inset;
            transform: translate(-50%, -50%) scale(1.15);
          }
        }
        @keyframes aabab-cursor-generating {
          0% { box-shadow: 0 0 20px 6px rgba(147, 51, 234, 0.6), 0 0 12px 4px rgba(147, 51, 234, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(147, 51, 234, 0.9), 0 0 20px 8px rgba(147, 51, 234, 0.6) inset; transform: translate(-50%, -50%) scale(1.2); }
          100% { box-shadow: 0 0 20px 6px rgba(147, 51, 234, 0.6), 0 0 12px 4px rgba(147, 51, 234, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-reviewing {
          0% { box-shadow: 0 0 20px 6px rgba(59, 130, 246, 0.6), 0 0 12px 4px rgba(59, 130, 246, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(59, 130, 246, 0.9), 0 0 20px 8px rgba(59, 130, 246, 0.6) inset; transform: translate(-50%, -50%) scale(1.2); }
          100% { box-shadow: 0 0 20px 6px rgba(59, 130, 246, 0.6), 0 0 12px 4px rgba(59, 130, 246, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-testing {
          0% { box-shadow: 0 0 20px 6px rgba(16, 185, 129, 0.6), 0 0 12px 4px rgba(16, 185, 129, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(16, 185, 129, 0.9), 0 0 20px 8px rgba(16, 185, 129, 0.6) inset; transform: translate(-50%, -50%) scale(1.2); }
          100% { box-shadow: 0 0 20px 6px rgba(16, 185, 129, 0.6), 0 0 12px 4px rgba(16, 185, 129, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-deploying {
          0% { box-shadow: 0 0 20px 6px rgba(245, 158, 11, 0.6), 0 0 12px 4px rgba(245, 158, 11, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(245, 158, 11, 0.9), 0 0 20px 8px rgba(245, 158, 11, 0.6) inset; transform: translate(-50%, -50%) scale(1.2); }
          100% { box-shadow: 0 0 20px 6px rgba(245, 158, 11, 0.6), 0 0 12px 4px rgba(245, 158, 11, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-success {
          0% { box-shadow: 0 0 20px 6px rgba(34, 197, 94, 0.6), 0 0 12px 4px rgba(34, 197, 94, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(34, 197, 94, 0.9), 0 0 20px 8px rgba(34, 197, 94, 0.6) inset; transform: translate(-50%, -50%) scale(1.3); }
          100% { box-shadow: 0 0 20px 6px rgba(34, 197, 94, 0.6), 0 0 12px 4px rgba(34, 197, 94, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-error {
          0% { box-shadow: 0 0 20px 6px rgba(239, 68, 68, 0.6), 0 0 12px 4px rgba(239, 68, 68, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
          50% { box-shadow: 0 0 40px 16px rgba(239, 68, 68, 0.9), 0 0 20px 8px rgba(239, 68, 68, 0.6) inset; transform: translate(-50%, -50%) scale(0.8); }
          100% { box-shadow: 0 0 20px 6px rgba(239, 68, 68, 0.6), 0 0 12px 4px rgba(239, 68, 68, 0.4) inset; transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-click {
          0% { transform: translate(-50%, -50%) scale(1); }
          50% { transform: translate(-50%, -50%) scale(0.8); }
          100% { transform: translate(-50%, -50%) scale(1); }
        }
        @keyframes aabab-cursor-code-click {
          0% { transform: translate(-50%, -50%) scale(1); }
          50% { transform: translate(-50%, -50%) scale(0.7) rotate(5deg); }
          100% { transform: translate(-50%, -50%) scale(1); }
        }
        .aabab-cursor-clicking {
          animation: aabab-cursor-click 0.15s ease-in-out !important;
        }
        .aabab-cursor-coding-click {
          animation: aabab-cursor-code-click 0.2s ease-in-out !important;
        }
        .aabab-cursor-coding-mode {
          animation: aabab-cursor-coding-pulse 1.5s ease-in-out infinite alternate !important;
        }
        .aabab-cursor-generating {
          animation: aabab-cursor-generating 1.2s ease-in-out infinite alternate !important;
        }
        .aabab-cursor-reviewing {
          animation: aabab-cursor-reviewing 1.2s ease-in-out infinite alternate !important;
        }
        .aabab-cursor-testing {
          animation: aabab-cursor-testing 1.2s ease-in-out infinite alternate !important;
        }
        .aabab-cursor-deploying {
          animation: aabab-cursor-deploying 1.2s ease-in-out infinite alternate !important;
        }
        .aabab-cursor-success {
          animation: aabab-cursor-success 0.8s ease-in-out 1 !important;
        }
        .aabab-cursor-error {
          animation: aabab-cursor-error 0.8s ease-in-out 1 !important;
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(this.cursorElement);
    this.isInitialized = true;
    this.isVisible = true;

    // Initial position
    this.move(this.currentX, this.currentY);
  }

  /**
   * Instantly reposition the cursor.
   * @param {number} x - Target x-coordinate (page space)
   * @param {number} y - Target y-coordinate (page space)
   */
  move(x, y) {
    if (!this.cursorElement) {
      this.init(x, y);
      return;
    }

    this.cursorElement.style.transform = `translate(${x}px, ${y}px)`;
    this.currentX = x;
    this.currentY = y;
  }

  /**
   * Smoothly animate the cursor to a target position using a randomized
   * quadratic Bézier curve for organic, human-like motion.
   *
   * @param {number} targetX - Destination x-coordinate
   * @param {number} targetY - Destination y-coordinate
   * @param {number} [durationMs] - Total movement duration (auto-calculated if not provided)
   * @param {number} [steps] - Granularity of animation steps
   * @returns {Promise<void>} Resolves when movement completes
   */
  moveSmooth(targetX, targetY, durationMs = null, steps = null) {
    return new Promise(resolve => {
      if (!this.cursorElement) {
        this.init(targetX, targetY);
        resolve();
        return;
      }

      // Queue movement if currently moving
      if (this.isMoving) {
        this.moveQueue.push({ targetX, targetY, durationMs, steps, resolve });
        return;
      }

      this.isMoving = true;
      this._executeSmoothMove(targetX, targetY, durationMs, steps, resolve);
    });
  }

  /**
   * Execute a smooth move (internal)
   */
  _executeSmoothMove(targetX, targetY, durationMs, steps, resolve) {
    const startX = this.currentX;
    const startY = this.currentY;

    // Distance-based duration
    const distance = Math.hypot(targetX - startX, targetY - startY);
    const baseDuration = durationMs || Math.min(this.config.maxDuration, Math.max(this.config.minDuration, distance / 1.5));
    const stepCount = steps || Math.min(60, Math.max(20, Math.ceil(baseDuration / 15)));
    const intervalMs = baseDuration / stepCount;

    // Random control point offset - more organic in coding mode
    const maxOffset = Math.max(80, distance * (this.config.codingMode ? 0.45 : 0.35));
    const offsetX = (Math.random() - 0.5) * maxOffset;
    const offsetY = (Math.random() - 0.5) * maxOffset;

    const cpX = (startX + targetX) / 2 + offsetX;
    const cpY = (startY + targetY) / 2 + offsetY;

    let step = 0;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    const animate = () => {
      const now = performance.now();
      const delta = (now - lastFrameTime) / intervalMs;
      lastFrameTime = now;

      step += delta;
      const t = Math.min(step / stepCount, 1);

      // Ease in-out cubic
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      // Quadratic Bézier
      const x = Math.round(
        (1 - ease) ** 2 * startX +
        2 * (1 - ease) * ease * cpX +
        ease ** 2 * targetX
      );
      const y = Math.round(
        (1 - ease) ** 2 * startY +
        2 * (1 - ease) * ease * cpY +
        ease ** 2 * targetY
      );

      this.move(x, y);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        this.move(targetX, targetY);
        this.isMoving = false;
        
        // Process next in queue
        if (this.moveQueue.length > 0) {
          const next = this.moveQueue.shift();
          this._executeSmoothMove(next.targetX, next.targetY, next.durationMs, next.steps, next.resolve);
        }
        
        resolve();
      }
    };

    requestAnimationFrame(animate);
  }

  /**
   * Click animation - visual feedback for clicks
   * @param {number} x - Screen X coordinate
   * @param {number} y - Screen Y coordinate
   * @param {boolean} [isCoding] - Whether this is a coding action click
   * @returns {Promise<void>}
   */
  async click(x, y, isCoding = false) {
    if (!this.cursorElement) {
      this.init(x, y);
    }

    // Move to click position if not already there
    const threshold = 10;
    if (Math.abs(this.currentX - x) > threshold || Math.abs(this.currentY - y) > threshold) {
      await this.moveSmooth(x, y, 300);
    }

    // Click animation
    if (isCoding || this.config.codingMode) {
      this.cursorElement.classList.add('aabab-cursor-coding-click');
      await new Promise(r => setTimeout(r, 200));
      this.cursorElement.classList.remove('aabab-cursor-coding-click');
    } else {
      this.cursorElement.classList.add('aabab-cursor-clicking');
      await new Promise(r => setTimeout(r, 150));
      this.cursorElement.classList.remove('aabab-cursor-clicking');
    }

    // Trigger ripple with appropriate color
    const rippleColor = isCoding || this.config.codingMode ? this.config.codingColor : this.config.color;
    this.triggerActivityPulse(x, y, rippleColor);
  }

  /**
   * Hide the cursor
   */
  hide() {
    if (this.cursorElement) {
      this.cursorElement.style.opacity = '0';
      this.isVisible = false;
    }
  }

  /**
   * Show the cursor
   */
  show() {
    if (this.cursorElement) {
      this.cursorElement.style.opacity = '1';
      this.isVisible = true;
    }
  }

  /**
   * Toggle cursor visibility
   * @returns {boolean} New visibility state
   */
  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
    return this.isVisible;
  }

  /**
   * Set cursor color
   * @param {string} color - CSS color value
   */
  setColor(color) {
    this.config.color = color;
    this.defaultColor = color;
    if (this.cursorElement && !this.config.codingMode) {
      this.cursorElement.style.background = color;
      // Update glow
      this.cursorElement.style.boxShadow = `0 0 16px 4px ${color}66, 0 0 8px 2px ${color}66 inset`;
    }
  }

  /**
   * Set cursor size
   * @param {number} size - Size in pixels
   */
  setSize(size) {
    this.config.size = size;
    if (this.cursorElement && !this.config.codingMode) {
      this.cursorElement.style.width = `${size}px`;
      this.cursorElement.style.height = `${size}px`;
    }
  }

  /**
   * Enable coding mode - changes cursor appearance for coding actions
   * @param {boolean} enabled - Enable or disable coding mode
   * @param {string} [color] - Custom color for coding mode
   */
  setCodingMode(enabled, color = null) {
    this.config.codingMode = enabled;
    
    if (color) {
      this.config.codingColor = color;
    }
    
    if (this.cursorElement) {
      const size = enabled ? this.config.codingSize : this.config.size;
      const colorToUse = enabled ? this.config.codingColor : this.config.color;
      const glowColor = enabled ? this.config.codingGlowColor : this.config.glowColor;
      
      this.cursorElement.style.width = `${size}px`;
      this.cursorElement.style.height = `${size}px`;
      this.cursorElement.style.background = colorToUse;
      this.cursorElement.style.boxShadow = `0 0 16px 4px ${glowColor}, 0 0 8px 2px ${glowColor} inset`;
      
      // Add/remove coding class
      if (enabled) {
        this.cursorElement.classList.add('aabab-cursor-coding-mode');
        this.cursorElement.style.animation = 'aabab-cursor-coding-pulse 1.5s ease-in-out infinite alternate';
      } else {
        this.cursorElement.classList.remove('aabab-cursor-coding-mode');
        this.cursorElement.style.animation = 'aabab-cursor-pulse 2s infinite alternate';
        this.codingState = 'idle';
      }
    }
  }

  /**
   * Set coding state with appropriate visual feedback
   * @param {string} state - 'idle', 'generating', 'reviewing', 'testing', 'deploying', 'success', 'error'
   * @param {number} [duration] - Duration to show the state in ms
   * @returns {Promise<void>}
   */
  async setCodingState(state, duration = null) {
    const states = this.codingStates;
    if (!states[state]) {
      console.warn(`[Cursor] Unknown coding state: ${state}`);
      return;
    }

    this.codingState = state;
    const config = states[state];
    
    if (!this.cursorElement) {
      this.init(window.innerWidth / 2, window.innerHeight / 2);
    }

    // Update cursor appearance
    this.cursorElement.style.background = config.color;
    this.cursorElement.style.width = `${config.size}px`;
    this.cursorElement.style.height = `${config.size}px`;
    this.cursorElement.style.boxShadow = `0 0 20px 6px ${config.glow}, 0 0 12px 4px ${config.glow} inset`;

    // Remove all animation classes
    this.cursorElement.classList.remove(
      'aabab-cursor-coding-mode',
      'aabab-cursor-generating',
      'aabab-cursor-reviewing',
      'aabab-cursor-testing',
      'aabab-cursor-deploying',
      'aabab-cursor-success',
      'aabab-cursor-error'
    );

    // Add appropriate animation class
    if (state === 'idle') {
      this.cursorElement.style.animation = 'aabab-cursor-pulse 2s infinite alternate';
    } else if (state === 'generating') {
      this.cursorElement.classList.add('aabab-cursor-generating');
    } else if (state === 'reviewing') {
      this.cursorElement.classList.add('aabab-cursor-reviewing');
    } else if (state === 'testing') {
      this.cursorElement.classList.add('aabab-cursor-testing');
    } else if (state === 'deploying') {
      this.cursorElement.classList.add('aabab-cursor-deploying');
    } else if (state === 'success') {
      this.cursorElement.classList.add('aabab-cursor-success');
    } else if (state === 'error') {
      this.cursorElement.classList.add('aabab-cursor-error');
    }

    // If duration provided, revert to idle after
    if (duration && duration > 0) {
      await new Promise(resolve => setTimeout(resolve, duration));
      if (this.codingState === state) {
        await this.setCodingState('idle');
      }
    }
  }

  /**
   * Get current coding state
   * @returns {string}
   */
  getCodingState() {
    return this.codingState;
  }

  /**
   * Check if coding mode is active
   * @returns {boolean}
   */
  isCodingMode() {
    return this.config.codingMode;
  }

  /**
   * Clean up — remove cursor from DOM
   */
  destroy() {
    if (this.cursorElement && this.cursorElement.parentNode) {
      this.cursorElement.parentNode.removeChild(this.cursorElement);
      this.cursorElement = null;
    }
    this.isInitialized = false;
    this.moveQueue = [];
    this.isMoving = false;
    this.config.codingMode = false;
    this.codingState = 'idle';
  }

  /**
   * Triggers a visual ripple/pulse effect at the specified coordinates.
   * @param {number} x - Screen X coordinate
   * @param {number} y - Screen Y coordinate
   * @param {string} [color] - Ripple color (defaults to cursor color)
   * @param {string} [type] - Ripple type: 'standard', 'coding', 'success', 'error'
   */
  triggerActivityPulse(x, y, color = null, type = 'standard') {
    if (!document.body) return;

    if (!this.cursorElement) {
      this.init(x, y);
    }

    let rippleColor = color || this.config.color;
    let rippleSize = 20;
    let borderWidth = 2;
    let duration = this.config.rippleDuration;
    
    // Different pulse types for different actions
    switch (type) {
      case 'coding':
        rippleColor = color || this.config.codingColor;
        rippleSize = 30;
        borderWidth = 3;
        duration = 600;
        break;
      case 'success':
        rippleColor = '#22c55e';
        rippleSize = 25;
        borderWidth = 3;
        duration = 500;
        break;
      case 'error':
        rippleColor = '#ef4444';
        rippleSize = 25;
        borderWidth = 3;
        duration = 500;
        break;
      case 'generating':
        rippleColor = color || this.codingStates.generating.color;
        rippleSize = 35;
        borderWidth = 3;
        duration = 700;
        break;
      case 'reviewing':
        rippleColor = color || this.codingStates.reviewing.color;
        rippleSize = 30;
        borderWidth = 3;
        duration = 600;
        break;
      case 'testing':
        rippleColor = color || this.codingStates.testing.color;
        rippleSize = 30;
        borderWidth = 3;
        duration = 600;
        break;
      case 'deploying':
        rippleColor = color || this.codingStates.deploying.color;
        rippleSize = 35;
        borderWidth = 3;
        duration = 700;
        break;
      case 'standard':
      default:
        rippleSize = 20;
        borderWidth = 2;
        duration = this.config.rippleDuration;
        break;
    }

    const ripple = document.createElement('div');
    Object.assign(ripple.style, {
      position: 'fixed',
      left: `${x}px`,
      top: `${y}px`,
      width: `${rippleSize}px`,
      height: `${rippleSize}px`,
      borderRadius: '50%',
      border: `${borderWidth}px solid ${rippleColor}`,
      background: 'transparent',
      transform: 'translate(-50%, -50%) scale(0.5)',
      pointerEvents: 'none',
      zIndex: 9999999,
      boxSizing: 'border-box',
      opacity: '1'
    });

    document.body.appendChild(ripple);

    const animation = ripple.animate([
      { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 1, borderWidth: `${borderWidth}px` },
      { transform: 'translate(-50%, -50%) scale(2.5)', opacity: 0, borderWidth: '0px' }
    ], {
      duration: duration,
      easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
    });

    animation.onfinish = () => {
      if (ripple.parentNode) {
        ripple.parentNode.removeChild(ripple);
      }
    };
  }

  /**
   * Create a trail effect following the cursor
   * @param {number} count - Number of trail dots
   * @param {number} duration - Trail duration in ms
   * @param {string} [color] - Trail color (defaults to cursor color)
   */
  createTrail(count = 5, duration = 500, color = null) {
    if (!this.cursorElement) return;

    const trailColor = color || (this.config.codingMode ? this.config.codingColor : this.config.color);
    const trail = [];
    let trailIndex = 0;

    const createDot = (x, y) => {
      const dot = document.createElement('div');
      const size = this.config.codingMode ? this.config.codingSize * 0.4 : this.config.size * 0.4;
      Object.assign(dot.style, {
        position: 'fixed',
        left: `${x}px`,
        top: `${y}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        background: trailColor,
        pointerEvents: 'none',
        zIndex: 9999998,
        transform: 'translate(-50%, -50%)',
        opacity: '0.6',
        transition: `opacity ${duration}ms ease-out, background 0.3s ease`
      });
      document.body.appendChild(dot);
      return dot;
    };

    // Create initial trail dots
    for (let i = 0; i < count; i++) {
      const dot = createDot(this.currentX, this.currentY);
      trail.push({ dot, x: this.currentX, y: this.currentY });
    }

    // Update trail position
    let trailInterval = setInterval(() => {
      if (!this.cursorElement) {
        clearInterval(trailInterval);
        return;
      }

      const idx = trailIndex % count;
      const dot = trail[idx].dot;
      dot.style.left = `${this.currentX}px`;
      dot.style.top = `${this.currentY}px`;
      dot.style.opacity = '0.6';
      
      // Fade older dots
      trail.forEach((t, i) => {
        const age = (i - idx + count) % count;
        const opacity = 0.6 * (1 - age / count);
        t.dot.style.opacity = String(opacity);
      });

      trailIndex++;
    }, 50);

    // Return cleanup function
    return () => {
      clearInterval(trailInterval);
      trail.forEach(t => {
        if (t.dot.parentNode) {
          t.dot.parentNode.removeChild(t.dot);
        }
      });
    };
  }

  /**
   * Animate typing effect - cursor pulses while typing
   * @param {number} duration - How long to animate
   */
  async animateTyping(duration = 1000) {
    if (!this.cursorElement) return;

    const originalSize = parseInt(this.cursorElement.style.width) || this.config.size;
    const smallerSize = originalSize * 0.6;
    const interval = 100;
    const steps = duration / interval;

    for (let i = 0; i < steps; i++) {
      const size = i % 2 === 0 ? smallerSize : originalSize;
      this.cursorElement.style.width = `${size}px`;
      this.cursorElement.style.height = `${size}px`;
      await new Promise(r => setTimeout(r, interval));
    }

    // Reset to original size
    this.cursorElement.style.width = `${originalSize}px`;
    this.cursorElement.style.height = `${originalSize}px`;
  }

  /**
   * Get current cursor position
   * @returns {Object} {x, y}
   */
  getPosition() {
    return { x: this.currentX, y: this.currentY };
  }

  /**
   * Check if cursor is initialized
   * @returns {boolean}
   */
  isInitialized() {
    return this.isInitialized;
  }

  /**
   * Check if cursor is visible
   * @returns {boolean}
   */
  isVisible() {
    return this.isVisible;
  }

  /**
   * Check if cursor is currently moving
   * @returns {boolean}
   */
  isMoving() {
    return this.isMoving;
  }

  /**
   * Get cursor configuration
   * @returns {Object} Current configuration
   */
  getConfig() {
    return {
      ...this.config,
      codingMode: this.config.codingMode,
      codingState: this.codingState,
      currentPosition: this.getPosition()
    };
  }

  /**
   * Reset cursor to center of screen
   */
  resetToCenter() {
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    this.move(x, y);
    return { x, y };
  }

  /**
   * Create a specific visual effect for code generation
   * @param {number} x - Screen X coordinate
   * @param {number} y - Screen Y coordinate
   * @param {string} [status] - 'generating', 'reviewing', 'testing', 'deploying', 'complete', 'error'
   * @param {number} [duration] - Duration to show the effect in ms
   */
  async codeEffect(x, y, status = 'generating', duration = 2000) {
    if (!this.cursorElement) return;

    // Map status to state
    const stateMap = {
      'generating': 'generating',
      'reviewing': 'reviewing',
      'testing': 'testing',
      'deploying': 'deploying',
      'complete': 'success',
      'success': 'success',
      'error': 'error'
    };

    const state = stateMap[status] || 'generating';
    
    // Set cursor state
    await this.setCodingState(state, duration);
    
    // Trigger pulse
    const pulseType = state === 'success' ? 'success' : 
                      state === 'error' ? 'error' : 
                      status;
    const color = this.codingStates[state]?.color || this.config.codingColor;
    this.triggerActivityPulse(x, y, color, pulseType);
    
    // If this is a terminal state, reset after duration
    if (state === 'success' || state === 'error') {
      setTimeout(() => {
        if (this.codingState === state) {
          this.setCodingState('idle');
        }
      }, duration);
    }
  }

  /**
   * Show a status indicator near the cursor
   * @param {string} text - Status text to display
   * @param {string} [color] - Color of the status indicator
   * @param {number} [duration] - Duration to show in ms
   * @returns {Promise<void>}
   */
  async showStatus(text, color = null, duration = 2000) {
    if (!this.cursorElement) return;

    const statusEl = document.createElement('div');
    const colorToUse = color || (this.config.codingMode ? this.config.codingColor : this.config.color);
    
    Object.assign(statusEl.style, {
      position: 'fixed',
      left: `${this.currentX + 20}px`,
      top: `${this.currentY - 20}px`,
      padding: '4px 12px',
      background: 'rgba(0, 0, 0, 0.85)',
      color: '#fff',
      borderRadius: '6px',
      fontSize: '12px',
      fontFamily: '"Inter", system-ui, sans-serif',
      fontWeight: '500',
      pointerEvents: 'none',
      zIndex: 9999998,
      border: `2px solid ${colorToUse}`,
      boxShadow: `0 4px 12px rgba(0,0,0,0.3), 0 0 20px ${colorToUse}33`,
      opacity: '0',
      transform: 'translateY(10px)',
      transition: 'opacity 0.2s ease, transform 0.2s ease',
      whiteSpace: 'nowrap'
    });

    statusEl.textContent = text;
    document.body.appendChild(statusEl);

    // Animate in
    await new Promise(r => setTimeout(r, 50));
    statusEl.style.opacity = '1';
    statusEl.style.transform = 'translateY(0)';

    // Wait duration
    await new Promise(r => setTimeout(r, duration));

    // Animate out
    statusEl.style.opacity = '0';
    statusEl.style.transform = 'translateY(-10px)';
    
    setTimeout(() => {
      if (statusEl.parentNode) {
        statusEl.parentNode.removeChild(statusEl);
      }
    }, 300);
  }
}

/**
 * Singleton instance — imported and shared across IntelligentSim, UIManager, etc.
 */
Telemetry.instrumentClass(Cursor);
export const cursor = new Cursor();

// Expose globally for debugging
if (typeof window !== 'undefined') {
  window.AABABCursor = cursor;
}

export default cursor;