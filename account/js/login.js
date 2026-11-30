/**
 * @file login.js
 * @description Provides Login behavior for the GeoAlterSense DIOS trust portal.
 *
 * @module login
 *
 * @author Arybit Super Intelligence Energy Core (ASI Energy Core)
 * @version 14.1.2
 * @since 1.0.0
 *
 * @architecture
 * Browser-side portal module within the GeoAlterSense DIOS trust portal.
 *
 * @responsibility
 * Implements the Login responsibility owned by this module.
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
class LoginHandler extends FormHandlerBase {
  #isInitialized = false;
  #retryLimit = 3; // Maximum retry attempts for CSRF token
  #retryDelay = 1000; // Base delay for retries (ms)
  #csrfFetchInProgress = false; // Prevent concurrent CSRF fetches

  /**
   * Initializes the LoginHandler with an ApiClient instance.
   * @constructor
   * @param {ApiClient} [apiClient=window.apiClient] - The ApiClient instance for API interactions.
   * @throws {Error} If ApiClient is not initialized, invalid, or missing required methods.
   */
  constructor(apiClient = window.apiClient) {
    super('#login-form', '#message-area', apiClient);
    this.#initialize();
  }

  /**
   * Sets up event listeners, pre-fills email, toggles password visibility, and ensures CSRF token readiness.
   * @async
   * @private
   */
  async #initialize() {
    window.traceAccountMethod?.('LoginHandler', '#initialize');
    if (this.#isInitialized) {
      console.warn('LoginHandler already initialized');
      return;
    }
    this.#isInitialized = true;

    try {
      // Ensure CSRF token is available
      await this._fetchCsrfToken();

      const formSelector = this._getFormSelector();
      const $form = $(formSelector);
      if (!$form.length) {
        console.warn('Login form not found for selector:', formSelector);
        this._showMessage('warning', 'Login form not found. Please check the page configuration.');
        return;
      }

      // Pre-fill email from localStorage if "remember me" is enabled
      let rememberMeEmail = null;
      try {
        rememberMeEmail = localStorage.getItem('remember_me_email');
      } catch {
        // The saved email is optional; storage can be disabled by the browser.
      }
      if (rememberMeEmail) {
        $('#email').val(this._getApiClient()._sanitizeHtml(rememberMeEmail));
        $('#remember-me').prop('checked', true);
      }

      // Setup event listeners
      const handlers = [
        { event: 'submit', selector: formSelector, handler: e => this.#handleSubmit(e) },
        { event: 'click', selector: '#toggle-password', handler: (e) => this.#togglePasswordVisibility(e) },
        { event: 'submit', selector: '#2fa-form', handler: e => this.#handle2FASubmit(e) },
        { event: 'click', selector: '#google-login', handler: () => this.#handleSocialLogin('google') },
        { event: 'click', selector: '#facebook-login', handler: () => this.#handleSocialLogin('facebook') },
      ];

      handlers.forEach(({ event, selector, handler }) => {
        $(document).off(event, selector).on(event, selector, async e => {
          try {
            await handler(e);
          } catch (error) {
            console.error(`Event handler for ${selector} (${event}) failed:`, error.message, error.stack);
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

      console.info('LoginHandler initialized successfully');
    } catch (error) {
      console.error('Initialization error:', error.message, error.stack);
      this._showMessage('danger', 'Failed to initialize login system. Please refresh the page.');
    }
  }

  /**
   * Validates form inputs before submission.
   * @param {object} data - Form data.
   * @param {string} data.email - The email input.
   * @param {string} data.password - The password input.
   * @returns {string|null} Error message if validation fails, null if valid.
   * @private
   */
  #validateForm({ email, password }) {
    window.traceAccountMethod?.('LoginHandler', '#validateForm');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (!password || password.length < 8 || password.length > 128) {
      return 'Password must be between 8 and 128 characters.';
    }
    return null;
  }

  /**
   * Toggles password visibility.
   * @param {Event} event - The click event.
   * @private
   */
  #togglePasswordVisibility(event) {
    window.traceAccountMethod?.('LoginHandler', '#togglePasswordVisibility');
    const $button = $(event.currentTarget);
    const $input = $('#password');
    const isVisible = $input.attr('type') === 'text';
    $input.attr('type', isVisible ? 'password' : 'text');
    $button.find('i').toggleClass('fa-eye fa-eye-slash');
    $button.attr('aria-label', isVisible ? 'Show password' : 'Hide password');
    console.debug(`Password visibility toggled: ${isVisible ? 'hidden' : 'visible'}`);
  }

  /**
   * Handles social login (placeholder for Google and Facebook).
   * @param {string} provider - The social login provider ('google' or 'facebook').
   * @async
   * @private
   */
  async #handleSocialLogin(provider) {
    window.traceAccountMethod?.('LoginHandler', '#handleSocialLogin');
    this._showMessage('info', `Social login with ${provider} is not implemented yet.`);
    console.info(`Attempted social login with ${provider} (not implemented)`);
    // Placeholder for future OAuth integration
    // Example: Redirect to /auth/{provider}/login or use a third-party library like Firebase
  }

  /**
   * Handles form submission, validates inputs, authenticates the user, and redirects.
   * @param {Event} event - The form submission event.
   * @async
   * @private
   */
  async #handleSubmit(event) {
    window.traceAccountMethod?.('LoginHandler', '#handleSubmit');
    event.preventDefault();
    const formSelector = this._getFormSelector();
    const $form = $(formSelector);
    const $submitButton = $('#login-submit').prop('disabled', true).html('<i class="fas fa-spinner fa-spin me-2"></i>Logging in...');

    const apiClient = this._getApiClient();
    const formData = {
      email: $('#email').val()?.trim() || '',
      password: $('#password').val() || '',
      remember: $('#remember-me').is(':checked'),
    };

    // Client-side validation
    const validationError = this.#validateForm(formData);
    if (validationError) {
      $form.addClass('was-validated');
      this._showMessage('danger', validationError);
      $submitButton.prop('disabled', false).html('<i class="fas fa-sign-in-alt me-2"></i>Log In');
      return;
    }

    try {
      const { email, password, remember } = formData;
      const loginResponse = await apiClient.login(email, password, remember);
 
      const returnUrl = window.AccountRedirects.getReturnUrl();

      if (loginResponse && loginResponse.status === 'verification_required') {
        let vUrl = `/account/auth/verify-code/index.html?email=${encodeURIComponent(loginResponse.email || email)}&purpose=signup`;
        vUrl += `&redirect_to=${encodeURIComponent(returnUrl)}`;
        window.location.href = vUrl;
        return;
      }

      if (loginResponse && loginResponse.success) {
        // Handle "remember me"
        try {
          if (remember) {
            localStorage.setItem('remember_me_email', email);
          } else {
            localStorage.removeItem('remember_me_email');
          }
        } catch {
          this._showMessage('warning', 'Login succeeded, but this browser could not save the remember-me preference.');
        }

        const redirectUrl = window.AccountRedirects.getReturnUrl({
          isAdmin: apiClient.boolify(loginResponse.user?.is_admin),
        });

        this._showMessage('success', 'Login successful! Redirecting...');
        console.info('Login successful. Redirecting.');

        // Delay redirect for user feedback
        setTimeout(() => {
          window.location.assign(redirectUrl);
        }, 1500);
      } else {
        // This case handles scenarios where the request itself didn't throw but the API returned success: false
        const err = loginResponse.error;
        const msg = (typeof err === 'object') ? (err.message || JSON.stringify(err)) : (err || 'Login failed due to an unknown API issue.');
        throw new Error(msg);
      }

    } catch (error) {
      // The ApiClient shows the primary error message. We only add special handling here
      // for the "Account unverified" case to redirect the user.
      if (error.message.toLowerCase().includes('account unverified')) {
        const verificationCode = error.responseJSON?.verification_code;
        let verificationUrl = `/account/auth/verify-code/index.html?email=${encodeURIComponent(formData.email)}&purpose=signup`;
        if (verificationCode) {
          verificationUrl += `&code=${verificationCode}`;
        }
        verificationUrl += `&redirect_to=${encodeURIComponent(window.AccountRedirects.getReturnUrl())}`;
        this._showMessage('warning', 'Your account is not verified. Redirecting you to the verification page...');

        // Delay redirect for user feedback
        setTimeout(() => {
          window.location.assign(verificationUrl);
        }, 2000);
      } else {
        this._showMessage('danger', error.message);
      }
    } finally {
      $submitButton.prop('disabled', false).html('<i class="fas fa-sign-in-alt me-2"></i>Log In');
    }
  }

  /**
   * Handles the submission of the 2FA verification form.
   * @param {Event} event - The form submission event.
   * @private
   */
  async #handle2FASubmit(event) {
    window.traceAccountMethod?.('LoginHandler', '#handle2FASubmit');
    event.preventDefault();
    const $form = $(event.target);
    const $submitButton = $form.find('button[type="submit"]');
    const originalButtonText = $submitButton.html();
    $submitButton.prop('disabled', true).find('.spinner-border').removeClass('d-none');

    const code = $('#2fa-code').val();
    const tempToken = sessionStorage.getItem('2fa_temp_token');

    if (!/^\d{6}$/.test(code)) {
      this._showMessage('danger', 'Please enter a valid 6-digit code.', '2fa-message-area');
      $submitButton.prop('disabled', false).find('.spinner-border').addClass('d-none');
      return;
    }

    try {
      const loginResponse = await this._getApiClient().verify2faLogin(code, tempToken);
      this._showMessage('success', 'Verification successful! Redirecting...', '2fa-message-area');
      sessionStorage.removeItem('2fa_temp_token');
      const redirectUrl = window.AccountRedirects.getReturnUrl({
        isAdmin: this._getApiClient().boolify(loginResponse.user?.is_admin),
      });
      setTimeout(() => {
        window.location.assign(redirectUrl);
      }, 1500);
    } catch (error) {
      this._showMessage('danger', error.message || 'Verification failed. Please try again.', '2fa-message-area');
      $submitButton.prop('disabled', false).find('.spinner-border').addClass('d-none');
    }
  }
}

window.instrumentAccountClass?.(LoginHandler);

/**
 * Initializes LoginHandler when the DOM is fully loaded.
 */
document.addEventListener('DOMContentLoaded', () => {
  try {
    new LoginHandler();
  } catch (error) {
    console.error('Failed to initialize LoginHandler:', error.message, error.stack); 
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