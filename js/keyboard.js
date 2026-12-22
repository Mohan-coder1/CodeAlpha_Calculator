/**
 * Keyboard input handler with visual key feedback and arrow-key focus navigation.
 */

export function initKeyboard({ onAction, onCopy, onOpenShortcuts, onCloseModal, ui }) {
  /**
   * Move keyboard focus across visible calculator keys using arrow keys.
   * @param {'ArrowUp'|'ArrowDown'|'ArrowLeft'|'ArrowRight'} direction
   * @returns {boolean}
   */
  function navigateKeys(direction) {
    const active = document.activeElement;
    if (!active || !active.classList.contains('key')) return false;

    const visibleKeys = Array.from(document.querySelectorAll('.key')).filter(
      (btn) => btn.offsetParent !== null
    );
    const currentIndex = visibleKeys.indexOf(active);
    if (currentIndex === -1) return false;

    const rect = active.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (direction === 'ArrowLeft' || direction === 'ArrowRight') {
      const step = direction === 'ArrowRight' ? 1 : -1;
      const next = visibleKeys[(currentIndex + step + visibleKeys.length) % visibleKeys.length];
      next.focus();
      return true;
    }

    // For Up/Down, find the nearest button visually above or below
    let best = null;
    let bestScore = Infinity;

    visibleKeys.forEach((btn) => {
      if (btn === active) return;
      const r = btn.getBoundingClientRect();
      const bx = r.left + r.width / 2;
      const by = r.top + r.height / 2;
      const dy = by - cy;
      const dx = Math.abs(bx - cx);

      const validDir = direction === 'ArrowDown' ? dy > 10 : dy < -10;
      if (!validDir) return;

      const score = Math.abs(dy) * 1.4 + dx;
      if (score < bestScore) {
        bestScore = score;
        best = btn;
      }
    });

    if (best) {
      best.focus();
      return true;
    }
    return false;
  }

  function handleKeydown(event) {
    const { key, ctrlKey, metaKey, altKey } = event;
    const targetTag = event.target?.tagName?.toLowerCase();
    const isInputField = targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

    // Close open modal on Escape
    if (key === 'Escape') {
      if (onCloseModal()) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      ui.flashKey('[data-action="clear"]');
      onAction('clear');
      return;
    }

    // Don't hijack typing when user is adjusting an input inside settings modal
    if (isInputField) return;
    if (document.querySelector('.modal-backdrop:not([hidden])')) return;

    // Copy result shortcut (Ctrl+C / Cmd+C) when no text is selected
    if ((ctrlKey || metaKey) && key.toLowerCase() === 'c') {
      const hasSelection = String(window.getSelection?.() || '').length > 0;
      if (!hasSelection) {
        event.preventDefault();
        onCopy();
      }
      return;
    }

    if (ctrlKey || metaKey || altKey) return;

    // Arrow key navigation when a key is focused
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      if (navigateKeys(key)) {
        event.preventDefault();
      }
      return;
    }

    // Help / Shortcuts modal
    if (key === '?') {
      event.preventDefault();
      onOpenShortcuts();
      return;
    }

    // Digits
    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      ui.flashKey(`[data-action="digit"][data-value="${key}"]`);
      onAction('digit', key);
      return;
    }

    // Decimal
    if (key === '.') {
      event.preventDefault();
      ui.flashKey('[data-action="decimal"]');
      onAction('decimal');
      return;
    }

    // Binary operators
    if (['+', '-', '*', '/', '^'].includes(key)) {
      event.preventDefault();
      ui.flashKey(`[data-action="operator"][data-value="${key}"]`);
      onAction('operator', key);
      return;
    }

    // Parentheses
    if (key === '(' || key === ')') {
      event.preventDefault();
      ui.flashKey(`[data-action="paren"][data-value="${key}"]`);
      onAction('paren', key);
      return;
    }

    // Postfix operators
    if (key === '%' || key === '!') {
      event.preventDefault();
      ui.flashKey(`[data-action="postfix"][data-value="${key}"]`);
      onAction('postfix', key);
      return;
    }

    // Evaluate
    if (key === 'Enter' || key === '=') {
      event.preventDefault();
      if (event.repeat) return;
      ui.flashKey('[data-action="evaluate"]');
      onAction('evaluate');
      return;
    }

    // Backspace / Delete
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      ui.flashKey('[data-action="backspace"]');
      onAction('backspace');
      return;
    }

    // Scientific shortcuts
    const lower = key.toLowerCase();
    const sciMap = {
      s: { action: 'fn', value: 'sin' },
      c: { action: 'fn', value: 'cos' },
      t: { action: 'fn', value: 'tan' },
      l: { action: 'fn', value: 'log' },
      n: { action: 'fn', value: 'ln' },
      p: { action: 'constant', value: 'π' },
      e: { action: 'constant', value: 'e' },
    };

    if (sciMap[lower]) {
      event.preventDefault();
      const { action, value } = sciMap[lower];
      ui.flashKey(`[data-action="${action}"][data-value="${value}"]`);
      onAction(action, value);
    }
  }

  document.addEventListener('keydown', handleKeydown);
  return () => document.removeEventListener('keydown', handleKeydown);
}
