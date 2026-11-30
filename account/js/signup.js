/**
 * @file signup.js
 * @description Provides Signup behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module signup
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Signup responsibility owned by this module.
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
class SignupHandler extends FormHandlerBase {
  #isInitialized = false;

  /**
   * Initializes the SignupHandler with an ApiClient instance.
   * @constructor
   * @param {ApiClient} [apiClient=window.apiClient] - The ApiClient instance for API interactions.
   * @throws {Error} If ApiClient is not initialized, invalid, or missing required methods.
   */
  constructor(apiClient = window.apiClient) {
    super('#signup-form', '#message-area', apiClient);
    this.#initialize();
  }

  /**
   * Sets up event listeners, pre-fills referrer code from URL, and ensures CSRF token readiness.
   * @async
   * @private
   */
  async #initialize() {
    window.traceAccountMethod?.('SignupHandler', '#initialize');
    if (this.#isInitialized) {
      console.warn('SignupHandler already initialized');
      return;
    }
    this.#isInitialized = true;

    try {
      // Ensure CSRF token is available
      await this._fetchCsrfToken();

      const formSelector = this._getFormSelector();
      const $form = $(formSelector);
      if (!$form.length) {
        console.warn('Signup form not found for selector:', formSelector);
        this._showMessage('warning', 'Signup form not found. Please check the page configuration.');
        return;
      }

      // Setup event listeners
      const handlers = [
        { event: 'submit', selector: formSelector, handler: e => this.#handleSubmit(e) }
      ];
      this._setupPasswordToggle('#toggle-password', '#password');
      this._setupPasswordToggle('#toggle-confirm-password', '#confirm-password');

      handlers.forEach(({ event, selector, handler }) => {
        $(document).off(event, selector).on(event, selector, async e => {
          try {
            await handler(e);
          } catch (error) {
            console.error(`Event handler for ${selector} (${event}) failed:`, error.message);
            this._showMessage('danger', `Action failed: ${error.message || 'Unknown error'}.`);
          }
        });
      });

      // Enable Bootstrap custom validation styles
      $form.on('submit', e => {
        if (!$form[0].checkValidity()) {
          e.preventDefault();
          e.stopPropagation();
          $form.addClass('was-validated');
        }
      });

      this.#populateReferrerCodeFromUrl();

      console.info('SignupHandler initialized successfully');
    } catch (error) {
      console.error('Initialization error:', error.message);
      this._showMessage('danger', 'Failed to initialize signup system. Please refresh the page.');
    }
  }

  /**
   * Populates the referrer code input field from the URL query parameter.
   * @private
   */
  #populateReferrerCodeFromUrl() {
    window.traceAccountMethod?.('SignupHandler', '#populateReferrerCodeFromUrl');
    const urlParams = new URLSearchParams(window.location.search);
    const referrerCode = urlParams.get('ref');
    const apiClient = this._getApiClient();
    if (referrerCode) {
      const sanitizedCode = apiClient._sanitizeHtml(referrerCode);
      const referrerCodeInput = document.getElementById('referrer-code');
      if (referrerCodeInput) {
        referrerCodeInput.value = sanitizedCode;
        console.info(`Referrer code '${sanitizedCode}' populated from URL.`);
      }
    }
  }

  /**
   * Validates form inputs before submission.
   * @param {object} data - Form data.
   * @param {string} data.username - The username input.
   * @param {string} data.email - The email input.
   * @param {string} data.password - The password input.
   * @param {string} data.confirmPassword - The confirm password input.
   * @param {string} [data.referrerCode] - Optional referrer code.
   * @returns {string|null} Error message if validation fails, null if valid.
   * @private
   */
  #validateForm({ username, email, password, confirmPassword, referrerCode }) {
    window.traceAccountMethod?.('SignupHandler', '#validateForm');
    if (!username || username.length < 3 || username.length > 50) {
      return 'Username must be 3-50 characters long.';
    }
    if (!/^[A-Za-z0-9_]+$/.test(username)) {
      return 'Username can only contain letters, numbers, and underscores.';
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (!password || password.length < 8 || password.length > 128) {
      return 'Password must be 8-128 characters long.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }
    if (referrerCode && !/^[A-Z0-9]{6,10}$/.test(referrerCode)) {
      return 'Referrer code must be 6-10 uppercase letters or numbers.';
    }
    return null;
  }

  /**
   * Handles social signup (placeholder for Google and Facebook).
   * @param {string} provider - The social signup provider ('google' or 'facebook').
   * @async
   * @private
   */
  async #handleSocialSignup(provider) {
    window.traceAccountMethod?.('SignupHandler', '#handleSocialSignup');
    this._showMessage('info', `Social signup with ${provider} is not implemented yet.`);
    console.info(`Attempted social signup with ${provider} (not implemented)`);
    // Placeholder for future OAuth integration
    // Example: Redirect to /auth/{provider}/signup or use a third-party library like Firebase
  }

  /**
   * Handles form submission, validates inputs, registers the user, and redirects to verification.
   * @param {Event} event - The form submission event.
   * @async
   * @private
   */
  async #handleSubmit(event) {
    window.traceAccountMethod?.('SignupHandler', '#handleSubmit');
    event.preventDefault();
    const formSelector = this._getFormSelector();
    const $form = $(formSelector);
    const $submitButton = $('#signup-submit').prop('disabled', true).html('<i class="fas fa-spinner fa-spin me-2"></i>Signing up...');

    const formData = {
      username: $('#username').val()?.trim() || '',
      email: $('#email').val()?.trim() || '',
      password: $('#password').val() || '',
      confirmPassword: $('#confirm-password').val() || '',
      referrerCode: $('#referrer-code').val()?.trim() || undefined,
    };

    // Client-side validation
    const validationError = this.#validateForm(formData);
    if (validationError) {
      $form.addClass('was-validated');
      this._showMessage('danger', validationError);
      $submitButton.prop('disabled', false).html('<i class="fas fa-user-plus me-2"></i>Sign Up');
      return;
    }

    try {
      const { username, email, password, referrerCode } = formData;
      const apiClient = this._getApiClient();
      await apiClient.register({
        username: apiClient._sanitizeHtml(username),
        email: apiClient._sanitizeHtml(email),
        password,
        referrer_code: referrerCode ? apiClient._sanitizeHtml(referrerCode) : undefined,
      });

      this._showMessage(
        'success',
        'Account created successfully! Please check your email to verify your account.'
      );
      console.info('Signup successful. Redirecting to verification.');

      const redirectTo = window.AccountRedirects.getReturnUrl();
      const verificationUrl = `/account/auth/verify-code/index.html?email=${encodeURIComponent(email)}&purpose=signup&redirect_to=${encodeURIComponent(redirectTo)}`;

      setTimeout(() => {
        window.location.assign(verificationUrl);
      }, 1500);
    } catch (error) {
      console.error(`Signup failed: ${error.message}`);
      this._showMessage('danger', error.message);
    } finally {
      $submitButton.prop('disabled', false).html('<i class="fas fa-user-plus me-2"></i>Sign Up');
    }
  }
}

window.instrumentAccountClass?.(SignupHandler);

/**
 * Initializes SignupHandler when the DOM is fully loaded.
 */
document.addEventListener('DOMContentLoaded', () => {
  try {
    new SignupHandler();
  } catch (error) {
    console.error('Failed to initialize SignupHandler:', error.message);
    const messageArea = document.getElementById('message-area');
    if (messageArea && window.apiClient && typeof window.apiClient.showMessage === 'function') {
      window.apiClient.showMessage('danger', 'Initialization failed. Please refresh the page.', 'message-area');
    } else {
      console.error('ApiClient is not available for error messaging');
      const fallbackMessage = document.createElement('div');
      fallbackMessage.className = 'alert alert-danger alert-dismissible fade show';
      fallbackMessage.setAttribute('role', 'alert');
      fallbackMessage.innerHTML = `
        Initialization failed. Please refresh the page.
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      `;
      messageArea?.appendChild(fallbackMessage) || alert('Initialization failed. Please refresh the page.');
    }
  }
});