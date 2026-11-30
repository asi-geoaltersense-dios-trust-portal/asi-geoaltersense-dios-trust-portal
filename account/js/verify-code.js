/**
 * @file verify-code.js
 * @description Provides Verify Code behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module verify-code
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Verify Code responsibility owned by this module.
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
class VerifyCodeHandler extends FormHandlerBase {
  #isInitialized = false;
  #retryLimit = 3; // Maximum retry attempts for CSRF token
  #retryDelay = 1000; // Base delay for retries (ms)

  /**
   * Initializes the VerifyCodeHandler with an ApiClient instance.
   * @constructor
   * @param {ApiClient} [apiClient=window.apiClient] - The ApiClient instance for API interactions.
   * @throws {Error} If ApiClient is not initialized, invalid, or missing required methods.
   */
  constructor(apiClient = window.apiClient) {
    super('#verify-code-form', '#message-area', apiClient);
    this.#initialize();
  }

  /**
   * Sets up event listeners, pre-fills form fields, and ensures CSRF token readiness.
   * @async
   * @private
   */
  async #initialize() {
    window.traceAccountMethod?.('VerifyCodeHandler', '#initialize');
    if (this.#isInitialized) {
      console.warn('VerifyCodeHandler already initialized');
      return;
    }
    this.#isInitialized = true;

    try {
      // Ensure CSRF token is available
      await this._fetchCsrfToken();

      const formSelector = this._getFormSelector();
      const $form = $(formSelector);
      if (!$form.length) {
        console.warn('Verify code form not found for selector:', formSelector);
        this._showMessage('warning', 'Verify code form not found. Please check the page configuration.');
        return;
      }

      // Pre-fill email and purpose from URL parameters or localStorage
      const urlParams = new URLSearchParams(window.location.search);
      const apiClient = this._getApiClient();
      const emailFromUrl = urlParams.get('email');
      const purposeFromUrl = urlParams.get('purpose');

      if (emailFromUrl) {
        $('#email').val(emailFromUrl);
      } else {
        const rememberMeEmail = localStorage.getItem('remember_me_email');
        if (rememberMeEmail) {
          $('#email').val(apiClient._sanitizeHtml(rememberMeEmail));
        }
      }

      if (purposeFromUrl && ['signup', 'password_reset'].includes(purposeFromUrl)) {
        $('#purpose').val(apiClient._sanitizeHtml(purposeFromUrl));
        console.debug(`Pre-filled purpose from URL: ${purposeFromUrl}`);
      }

      // Setup event listeners
      $form.off('submit').on('submit', async event => {
        try {
          await this.#handleSubmit(event);
        } catch (error) {
          console.error('Form submission handler failed:', error.message);
          this._showMessage('danger', `Unexpected error during verification: ${error.message || 'Unknown error'}.`);
        }
      });

      // Enable Bootstrap custom validation styles
      $form.on('submit', e => {
        if (!$form[0].checkValidity()) {
          e.preventDefault();
          e.stopPropagation();
          $form.addClass('was-validated');
        }
      });

      console.info('VerifyCodeHandler initialized successfully');
    } catch (error) {
      console.error('Initialization error:', error.message);
      this._showMessage('danger', 'Failed to initialize verification system. Please refresh the page.');
    }
  }

  /**
   * Validates form inputs before submission.
   * @param {object} data - Form data.
   * @param {string} data.email - The email input.
   * @param {string} data.code - The verification code input.
   * @param {string} data.purpose - The verification purpose ('signup' or 'password_reset').
   * @returns {string|null} Error message if validation fails, null if valid.
   * @private
   */
  #validateForm({ email, code, purpose }) {
    window.traceAccountMethod?.('VerifyCodeHandler', '#validateForm');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (!code || !/^\d{6}$/.test(code)) {
      return 'Verification code must be exactly 6 digits.';
    }
    if (!purpose || !['signup', 'password_reset'].includes(purpose)) {
      return 'Please select a valid verification purpose.';
    }
    return null;
  }

  /**
   * Handles form submission, validates inputs, verifies the code, and redirects based on purpose.
   * @param {Event} event - The form submission event.
   * @async
   * @private
   */
  async #handleSubmit(event) {
    window.traceAccountMethod?.('VerifyCodeHandler', '#handleSubmit');
    event.preventDefault();
    const formSelector = this._getFormSelector();
    const $form = $(formSelector);
    const $submitButton = $('#verify-submit').prop('disabled', true).html('<i class="fas fa-spinner fa-spin me-2"></i>Verifying...');

    const apiClient = this._getApiClient();
    const formData = {
      email: $('#email').val()?.trim() || '',
      code: $('#code').val()?.trim() || '',
      purpose: $('#purpose').val()?.trim() || '',
    };

    // Client-side validation
    const validationError = this.#validateForm(formData);
    if (validationError) {
      $form.addClass('was-validated');
      this._showMessage('danger', validationError);
      $submitButton.prop('disabled', false).html('<i class="fas fa-check-circle me-2"></i>Verify Code');
      return;
    }

    try {
      const { email, code, purpose } = formData;
      await apiClient.verifyCode(
        apiClient._sanitizeHtml(email),
        apiClient._sanitizeHtml(code),
        apiClient._sanitizeHtml(purpose)
      );
      const redirectTo = window.AccountRedirects.getReturnUrl();

      if (purpose === 'password_reset') {
        this._showMessage('success', 'Verification successful! Redirecting to reset password...');
        console.info('Password reset code verified. Redirecting to choose a new password.');
        setTimeout(() => {
          window.location.assign(
            `/account/auth/new-password/index.html?email=${encodeURIComponent(email)}` +
            `&code=${encodeURIComponent(code)}&redirect_to=${encodeURIComponent(redirectTo)}`
          );
        }, 1500);
      } else { // Handles 'signup'
        const loginUrl = `/account/auth/login/index.html?redirect_to=${encodeURIComponent(redirectTo)}`;

        this._showMessage('success', 'Account verified successfully! Redirecting to login...');
        console.info('Account verified. Redirecting to login.');

        setTimeout(() => {
          window.location.assign(loginUrl);
        }, 1500);
      }
    } catch (error) {
      console.error(`Verification failed: ${error.message}`);
      this._showMessage('danger', error.message || 'Verification failed. Please try again.');
    } finally {
      $submitButton.prop('disabled', false).html('<i class="fas fa-check-circle me-2"></i>Verify Code');
    }
  }
}

window.instrumentAccountClass?.(VerifyCodeHandler);

/**
 * Initializes VerifyCodeHandler when the DOM is fully loaded.
 */
document.addEventListener('DOMContentLoaded', () => {
  try {
    new VerifyCodeHandler();
  } catch (error) {
    console.error('Failed to initialize VerifyCodeHandler:', error.message);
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