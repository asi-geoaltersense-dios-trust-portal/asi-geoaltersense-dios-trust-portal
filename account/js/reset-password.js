/**
 * @file reset-password.js
 * @description Provides Reset Password behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module reset-password
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Reset Password responsibility owned by this module.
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
class ResetPasswordHandler extends FormHandlerBase {
  #isInitialized = false;
  #retryLimit = 3; // Maximum retry attempts for CSRF token
  #retryDelay = 1000; // Base delay for retries (ms)

  /**
   * Initializes the ResetPasswordHandler with an ApiClient instance.
   * @constructor
   * @param {ApiClient} [apiClient=window.apiClient] - The ApiClient instance for API interactions.
   * @throws {Error} If ApiClient is not initialized, invalid, or missing required methods.
   */
  constructor(apiClient = window.apiClient) {
    super('#reset-password-form', '#message-area', apiClient);
    this.#initialize();
  }

  /**
   * Sets up event listeners, checks for reset email in localStorage, and ensures CSRF token readiness.
   * @async
   * @private
   */
  async #initialize() {
    window.traceAccountMethod?.('ResetPasswordHandler', '#initialize');
    if (this.#isInitialized) {
      console.warn('ResetPasswordHandler already initialized');
      return;
    }
    this.#isInitialized = true;

    try {
      await this._fetchCsrfToken();

      const urlParams = new URLSearchParams(window.location.search);
      const email = urlParams.get('email');
      const code = urlParams.get('code');

      // V9.9.4: Pre-fill the code from the URL parameter if it exists.
      if (code) $('#code').val(code);

      const formSelector = this._getFormSelector();
      const $form = $(formSelector);
      if (!$form.length) {
        console.warn('Reset password form not found for selector:', formSelector);
        this._showMessage('danger', 'Reset password form not found. Please check the page configuration.');
        return;
      }

      const handlers = [
        { event: 'submit', selector: formSelector, handler: e => this.#handleSubmit(e, email, code) }
      ];
      this._setupPasswordToggle('#toggle-new-password', '#new-password');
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

      $form.on('submit', e => {
        if (!$form[0].checkValidity()) {
          e.preventDefault();
          e.stopPropagation();
          $form.addClass('was-validated');
        }
      });

      console.info('ResetPasswordHandler initialized successfully');
    } catch (error) {
      console.error('Initialization error:', error.message);
      this._showMessage('danger', 'Failed to initialize password reset system. Please refresh the page.');
    }
  }

  /**
   * Validates form inputs before submission.
   * @param {object} data - Form data.
   * @param {string} data.newPassword - The new password input.
   * @param {string} data.confirmPassword - The confirm password input.
   * @param {string} data.code - The verification code input.
   * @returns {string|null} Error message if validation fails, null if valid.
   * @private
   */
  #validateForm({ newPassword, confirmPassword, code }) {
    window.traceAccountMethod?.('ResetPasswordHandler', '#validateForm');
    if (!newPassword || !confirmPassword) {
      return 'Please fill in all password fields.';
    }
    if (newPassword !== confirmPassword) {
      return 'Passwords do not match.';
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return 'Password must be 8-128 characters long.';
    }
    if (!code || !/^\d{6}$/.test(code)) {
      return 'Verification code must be exactly 6 digits.';
    }
    return null;
  }

  /**
   * Handles form submission, validates inputs, resets the password, and redirects to login.
   * @param {Event} event - The form submission event.
   * @param {string} email - The email address from URL parameters.
   * @param {string} code - The verification code from URL parameters.
   * @async
   * @private
   */
  async #handleSubmit(event, email, code) {
    window.traceAccountMethod?.('ResetPasswordHandler', '#handleSubmit');
    event.preventDefault();
    const formSelector = this._getFormSelector();
    const $form = $(formSelector);
    const $submitButton = $('#reset-submit')
      .prop('disabled', true)
      .html('<i class="fas fa-spinner fa-spin me-2"></i>Resetting...');

    const apiClient = this._getApiClient();
    const formData = {
      newPassword: $('#new-password').val() || '',
      confirmPassword: $('#confirm-password').val() || '',
      code: apiClient._sanitizeHtml(code || $('#code').val()?.trim() || ''),
    };

    const validationError = this.#validateForm(formData);
    if (validationError) {
      $form.addClass('was-validated');
      this._showMessage('danger', validationError);
      $submitButton.prop('disabled', false).html('<i class="fas fa-lock me-2"></i>Update Password');
      return;
    }

    try {
      if (!email) {
        throw new Error('Email address is missing. Request a new password reset code.');
      }

      await apiClient.resetPassword(
        formData.code,
        email,
        formData.newPassword
      );

      const redirectTo = window.AccountRedirects.getReturnUrl();
      this._showMessage('success', 'Password reset successfully! Redirecting to login...');
      console.info('Password reset successful. Redirecting to login.');
      setTimeout(() => {
        window.location.assign(
          `/account/auth/login/index.html?redirect_to=${encodeURIComponent(redirectTo)}`
        );
      }, 1500);
    } catch (error) {
      console.error('Password reset failed:', error.message);
      const errorMessage = error.responseJSON?.error?.message ||
        error.responseJSON?.error ||
        error.message ||
        'Invalid or expired code';
      this._showMessage('danger', `Password reset failed: ${errorMessage}.`);
    } finally {
      $submitButton.prop('disabled', false).html('<i class="fas fa-lock me-2"></i>Update Password');
    }
  }
}

window.instrumentAccountClass?.(ResetPasswordHandler);

/**
 * Initializes ResetPasswordHandler when the DOM is fully loaded.
 */
document.addEventListener('DOMContentLoaded', () => {
  try {
    new ResetPasswordHandler();
  } catch (error) {
    console.error('Failed to initialize ResetPasswordHandler:', error.message);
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