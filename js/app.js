/**
 * CodeAlpha Advanced Calculator — Application Entry Point.
 * Wires CalculatorEngine, HistoryManager, Storage, Keyboard, and UI together.
 */

import { CalculatorEngine } from './calculator.js';
import { HistoryManager } from './history.js';
import { initKeyboard } from './keyboard.js';
import { STORAGE_KEYS, loadFromStorage, saveToStorage } from './storage.js';
import { CalculatorUI } from './ui.js';

const DEFAULT_SETTINGS = {
  theme: 'midnight',
  mode: 'standard',
  angleMode: 'DEG',
  precision: 12,
  showPreview: true,
};

function bootstrap() {
  const savedSettings = loadFromStorage(STORAGE_KEYS.SETTINGS, {});
  const settings = { ...DEFAULT_SETTINGS, ...savedSettings };

  const engine = new CalculatorEngine({
    angleMode: settings.angleMode,
    precision: settings.precision,
  });
  const history = new HistoryManager();
  const ui = new CalculatorUI();

  function persistSettings() {
    saveToStorage(STORAGE_KEYS.SETTINGS, settings);
  }

  function refreshDisplay() {
    ui.renderState(engine.getState(), { showPreview: settings.showPreview });
  }

  function refreshHistory() {
    ui.renderHistory(history.getAll(), {
      onReuse: (item) => {
        engine.loadExpression(item.expression);
        refreshDisplay();
        ui.showToast('Expression loaded from history');
      },
      onDelete: (id) => {
        history.remove(id);
        refreshHistory();
        ui.showToast('History entry removed');
      },
    });
  }

  function handleAction(action, value) {
    switch (action) {
      case 'digit':
        engine.inputDigit(value);
        break;
      case 'decimal':
        engine.inputDecimal();
        break;
      case 'operator':
        engine.inputOperator(value);
        break;
      case 'paren':
        engine.inputParenthesis(value);
        break;
      case 'fn':
        engine.inputFunction(value);
        break;
      case 'constant':
        engine.inputConstant(value);
        break;
      case 'postfix':
        engine.inputPostfix(value);
        break;
      case 'sign':
        engine.toggleSign();
        break;
      case 'backspace':
        engine.backspace();
        break;
      case 'clear':
        engine.clear();
        ui.announce('Cleared');
        break;
      case 'unary': {
        const { entry } = engine.applyImmediateUnary(value);
        if (entry) {
          history.add({ ...entry, angleMode: settings.angleMode });
          refreshHistory();
          ui.announce(`Result: ${entry.result}`);
        }
        break;
      }
      case 'evaluate': {
        const { entry } = engine.evaluate();
        if (entry) {
          history.add({ ...entry, angleMode: settings.angleMode });
          refreshHistory();
          ui.announce(`Result: ${entry.result}`);
        }
        break;
      }
      default:
        break;
    }

    refreshDisplay();
  }

  async function handleCopy() {
    const state = engine.getState();
    const valueToCopy = state.error ? '' : state.result;
    if (!valueToCopy) {
      ui.showToast('Nothing to copy', 'error');
      return;
    }
    const ok = await ui.copyToClipboard(valueToCopy);
    if (ok) {
      ui.showToast(`Copied ${valueToCopy}`, 'success');
    } else {
      ui.showToast('Unable to copy to clipboard', 'error');
    }
  }

  function setMode(mode) {
    settings.mode = mode === 'scientific' ? 'scientific' : 'standard';
    ui.renderMode(settings.mode);
    persistSettings();
    ui.announce(`${settings.mode} mode activated`);
  }

  function setAngleMode(mode) {
    settings.angleMode = mode === 'RAD' ? 'RAD' : 'DEG';
    engine.setAngleMode(settings.angleMode);
    persistSettings();
    refreshDisplay();
    ui.showToast(`Angle mode: ${settings.angleMode}`);
  }

  function setTheme(theme) {
    settings.theme = ui.applyTheme(theme);
    persistSettings();
    ui.showToast(`Theme: ${ui.getThemeLabel(settings.theme)}`);
  }

  // Event delegation for calculator keypad buttons
  document.getElementById('calculator-card').addEventListener('click', (event) => {
    const key = event.target.closest('.key');
    if (!key) return;
    handleAction(key.dataset.action, key.dataset.value);
    // Avoid lingering focus after mouse clicks so Enter only evaluates once via keyboard handler
    if (event.detail > 0) key.blur();
  });

  // Restore previous expression on click
  document.getElementById('previous-expression').addEventListener('click', () => {
    const prev = engine.getState().previousExpression;
    if (!prev) return;
    engine.loadExpression(prev);
    refreshDisplay();
    ui.showToast('Previous expression restored');
  });

  // Mode switcher
  document.querySelectorAll('.mode-btn[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  // Angle toggle (topbar pill)
  document.getElementById('btn-angle-toggle').addEventListener('click', () => {
    setAngleMode(settings.angleMode === 'DEG' ? 'RAD' : 'DEG');
  });

  // Angle options (settings modal)
  document.querySelectorAll('.angle-opt[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => setAngleMode(btn.dataset.angle));
  });

  // Theme cycle button (topbar)
  document.getElementById('btn-theme').addEventListener('click', () => {
    setTheme(ui.getNextTheme(settings.theme));
  });

  // Theme pills (settings modal)
  document.querySelectorAll('.theme-pill[data-select-theme]').forEach((pill) => {
    pill.addEventListener('click', () => setTheme(pill.dataset.selectTheme));
  });

  // Precision slider
  const precisionSlider = document.getElementById('setting-precision');
  precisionSlider.addEventListener('input', () => {
    const val = Number(precisionSlider.value);
    settings.precision = val;
    document.getElementById('precision-value').textContent = `${val} digits`;
    engine.setPrecision(val);
    persistSettings();
    refreshDisplay();
  });

  // Live preview toggle
  const previewToggle = document.getElementById('setting-preview');
  previewToggle.addEventListener('change', () => {
    settings.showPreview = previewToggle.checked;
    persistSettings();
    refreshDisplay();
  });

  // Copy button
  document.getElementById('btn-copy').addEventListener('click', handleCopy);

  // Mobile history toggle
  document.getElementById('btn-history-toggle').addEventListener('click', () => {
    ui.toggleHistoryPanel();
  });

  // Modals: open triggers
  document.getElementById('btn-shortcuts').addEventListener('click', () => {
    ui.openModal('modal-shortcuts');
  });
  document.getElementById('btn-settings').addEventListener('click', () => {
    ui.syncSettingsControls(settings);
    ui.openModal('modal-settings');
  });
  document.getElementById('btn-clear-history').addEventListener('click', () => {
    if (history.count() === 0) return;
    ui.openModal('modal-confirm-clear');
  });
  document.getElementById('btn-confirm-clear-history').addEventListener('click', () => {
    history.clear();
    refreshHistory();
    ui.closeModal('modal-confirm-clear');
    ui.showToast('Calculation history cleared', 'success');
  });

  // Modals: close triggers & backdrop clicks
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => ui.closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) ui.closeModal(backdrop.id);
    });
  });

  // Keyboard support
  initKeyboard({
    onAction: handleAction,
    onCopy: handleCopy,
    onOpenShortcuts: () => ui.openModal('modal-shortcuts'),
    onCloseModal: () => ui.closeAnyOpenModal(),
    ui,
  });

  // Initial render
  ui.applyTheme(settings.theme);
  ui.renderMode(settings.mode);
  ui.syncSettingsControls(settings);
  refreshDisplay();
  refreshHistory();
}

document.addEventListener('DOMContentLoaded', bootstrap);
