/**
 * UI rendering, modals, toast notifications, clipboard helpers, and theme manager.
 * Uses safe DOM methods (textContent / createElement) — never raw innerHTML injection.
 */

const THEMES = ['midnight', 'aurora', 'light'];
const THEME_LABELS = Object.freeze({
  midnight: 'Midnight Dark',
  aurora: 'Cyber Aurora',
  light: 'Light Frost',
});

export class CalculatorUI {
  constructor() {
    this.el = {
      root: document.documentElement,
      previousExpr: document.getElementById('previous-expression'),
      expressionDisplay: document.getElementById('expression-display'),
      resultDisplay: document.getElementById('result-display'),
      previewDisplay: document.getElementById('preview-display'),
      errorBanner: document.getElementById('error-banner'),
      errorText: document.getElementById('error-text'),
      modeBadge: document.getElementById('mode-badge'),
      angleBadge: document.getElementById('angle-badge'),
      angleIndicator: document.getElementById('angle-indicator'),
      scientificPanel: document.getElementById('scientific-panel'),
      quickRow: document.querySelector('.quick-row'),
      historyPanel: document.getElementById('history-panel'),
      historyList: document.getElementById('history-list'),
      historyEmpty: document.getElementById('history-empty'),
      historyCount: document.getElementById('history-count'),
      clearHistoryBtn: document.getElementById('btn-clear-history'),
      historyToggleBtn: document.getElementById('btn-history-toggle'),
      modeButtons: Array.from(document.querySelectorAll('.mode-btn[data-mode]')),
      angleOptButtons: Array.from(document.querySelectorAll('.angle-opt[data-angle]')),
      themePills: Array.from(document.querySelectorAll('.theme-pill[data-select-theme]')),
      themeBtn: document.getElementById('btn-theme'),
      themeIcons: Array.from(document.querySelectorAll('.theme-icon[data-theme-icon]')),
      precisionSlider: document.getElementById('setting-precision'),
      precisionValue: document.getElementById('precision-value'),
      previewToggle: document.getElementById('setting-preview'),
      toastContainer: document.getElementById('toast-container'),
      srAnnouncer: document.getElementById('sr-announcer'),
    };
    this.lastFocusedBeforeModal = null;
  }

  /**
   * Render calculator display state.
   * @param {object} state
   * @param {{ showPreview?: boolean }} [settings]
   */
  renderState(state, settings = { showPreview: true }) {
    this.el.previousExpr.textContent = state.previousExpression || '';
    this.el.expressionDisplay.textContent = state.expression || '';

    const displayResult = state.error ? 'Error' : state.result;
    this.el.resultDisplay.textContent = displayResult;
    this.el.resultDisplay.classList.toggle('is-error', Boolean(state.error));
    this.el.resultDisplay.classList.toggle(
      'is-compact',
      displayResult.length > 13
    );

    // Live preview
    if (settings.showPreview && state.preview && !state.error && state.expression) {
      this.el.previewDisplay.textContent = state.preview;
    } else {
      this.el.previewDisplay.textContent = '';
    }

    // Inline error banner
    if (state.error) {
      this.el.errorBanner.hidden = false;
      this.el.errorText.textContent = state.error;
      this.announce(`Error: ${state.error}`);
    } else {
      this.el.errorBanner.hidden = true;
      this.el.errorText.textContent = '';
    }

    // Angle badges
    this.el.angleBadge.textContent = state.angleMode;
    this.el.angleIndicator.textContent = state.angleMode;
    this.el.angleOptButtons.forEach((btn) => {
      const active = btn.dataset.angle === state.angleMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  /**
   * Toggle between Standard and Scientific layout.
   * @param {'standard'|'scientific'} mode
   */
  renderMode(mode) {
    const isSci = mode === 'scientific';
    this.el.scientificPanel.hidden = !isSci;
    this.el.quickRow.hidden = isSci;
    this.el.modeBadge.textContent = isSci ? 'SCIENTIFIC' : 'STANDARD';

    this.el.modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  /**
   * Apply and reflect the active theme.
   * @param {string} theme
   */
  applyTheme(theme) {
    const validTheme = THEMES.includes(theme) ? theme : 'midnight';
    this.el.root.setAttribute('data-theme', validTheme);
    this.el.themePills.forEach((pill) => {
      const active = pill.dataset.selectTheme === validTheme;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', String(active));
    });
    this.el.themeIcons.forEach((icon) => {
      icon.toggleAttribute('hidden', icon.dataset.themeIcon !== validTheme);
    });
    if (this.el.themeBtn) {
      const label = this.getThemeLabel(validTheme);
      this.el.themeBtn.setAttribute('aria-label', `Switch color theme (current: ${label})`);
      this.el.themeBtn.title = `Theme: ${label} — click to switch`;
    }
    return validTheme;
  }

  /**
   * Return the next theme in the cycle.
   * @param {string} current
   * @returns {string}
   */
  getNextTheme(current) {
    const idx = THEMES.indexOf(current);
    return THEMES[(idx + 1) % THEMES.length];
  }

  /**
   * Get human-friendly theme name.
   * @param {string} theme
   * @returns {string}
   */
  getThemeLabel(theme) {
    return THEME_LABELS[theme] || theme;
  }

  /**
   * Sync settings modal controls with stored settings.
   * @param {{ precision: number, showPreview: boolean, theme: string }} settings
   */
  syncSettingsControls(settings) {
    this.el.precisionSlider.value = String(settings.precision);
    this.el.precisionValue.textContent = `${settings.precision} digits`;
    this.el.previewToggle.checked = Boolean(settings.showPreview);
    this.applyTheme(settings.theme);
  }

  /**
   * Render the history list safely using DOM nodes.
   * @param {Array<{id: string, expression: string, result: string, angleMode?: string}>} items
   * @param {{ onReuse: Function, onDelete: Function }} callbacks
   */
  renderHistory(items, { onReuse, onDelete }) {
    this.el.historyCount.textContent = String(items.length);
    this.el.clearHistoryBtn.disabled = items.length === 0;
    this.el.historyEmpty.hidden = items.length > 0;
    this.el.historyList.innerHTML = '';

    const fragment = document.createDocumentFragment();
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'history-item';
      row.setAttribute('role', 'listitem');

      const reuseBtn = document.createElement('button');
      reuseBtn.type = 'button';
      reuseBtn.className = 'history-item-btn';
      reuseBtn.title = `Reuse ${item.expression}`;
      reuseBtn.setAttribute('aria-label', `Reuse calculation ${item.expression} equals ${item.result}`);
      reuseBtn.addEventListener('click', () => onReuse(item));

      const exprEl = document.createElement('span');
      exprEl.className = 'history-expr';
      exprEl.textContent = `${item.expression} =`;

      const resEl = document.createElement('span');
      resEl.className = 'history-res';
      resEl.textContent = item.result;

      reuseBtn.appendChild(exprEl);
      reuseBtn.appendChild(resEl);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'history-delete-btn';
      deleteBtn.setAttribute('aria-label', `Remove ${item.expression} from history`);
      deleteBtn.title = 'Remove entry';
      deleteBtn.textContent = '×';
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onDelete(item.id);
      });

      row.appendChild(reuseBtn);
      row.appendChild(deleteBtn);
      fragment.appendChild(row);
    });

    this.el.historyList.appendChild(fragment);
  }

  /**
   * Toggle history panel visibility on mobile viewports.
   */
  toggleHistoryPanel() {
    const collapsed = this.el.historyPanel.classList.toggle('is-collapsed');
    this.el.historyToggleBtn.setAttribute('aria-expanded', String(!collapsed));
  }

  /**
   * Visually flash a calculator key button for keyboard feedback.
   * @param {string} keySelector
   */
  flashKey(keySelector) {
    const btn = document.querySelector(keySelector);
    if (!btn) return;
    btn.classList.remove('is-pressed');
    void btn.offsetWidth; // Reflow so repeated fast presses retrigger animation
    btn.classList.add('is-pressed');
    window.setTimeout(() => btn.classList.remove('is-pressed'), 130);
  }

  /**
   * Open a modal dialog by ID.
   * @param {string} id
   */
  openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    this.lastFocusedBeforeModal = document.activeElement;
    modal.hidden = false;
    const focusTarget = modal.querySelector('button, input');
    if (focusTarget) focusTarget.focus();
  }

  /**
   * Close a modal dialog by ID.
   * @param {string} id
   */
  closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (this.lastFocusedBeforeModal && typeof this.lastFocusedBeforeModal.focus === 'function') {
      this.lastFocusedBeforeModal.focus();
      this.lastFocusedBeforeModal = null;
    }
  }

  /**
   * Close any currently open modal.
   * @returns {boolean} true if a modal was closed
   */
  closeAnyOpenModal() {
    const openModal = document.querySelector('.modal-backdrop:not([hidden])');
    if (!openModal) return false;
    this.closeModal(openModal.id);
    return true;
  }

  /**
   * Display a subtle toast notification.
   * @param {string} message
   * @param {'info'|'success'|'error'} [variant='info']
   */
  showToast(message, variant = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;

    const dot = document.createElement('span');
    dot.className = 'toast-dot';
    dot.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.textContent = message;

    toast.appendChild(dot);
    toast.appendChild(text);
    this.el.toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 220);
    }, 2200);
  }

  /**
   * Announce a message to screen readers.
   * @param {string} message
   */
  announce(message) {
    this.el.srAnnouncer.textContent = '';
    window.setTimeout(() => {
      this.el.srAnnouncer.textContent = message;
    }, 20);
  }

  /**
   * Copy text to clipboard with safe fallback.
   * @param {string} text
   * @returns {Promise<boolean>}
   */
  async copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }
}
