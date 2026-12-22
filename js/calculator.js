/**
 * Stateful calculator engine that manages expression editing,
 * input validation, live preview, repeated calculations, and error state.
 * Completely decoupled from DOM / UI code.
 */

import { autoCloseParentheses, evaluateExpression, formatResult } from './parser.js';
import { CalculatorError, reciprocal, sqrt, square } from './scientific.js';

const BINARY_OPERATORS = new Set(['+', '−', '×', '÷', '^', 'mod']);
const DISPLAY_OPERATOR_MAP = Object.freeze({
  '+': '+',
  '-': '−',
  '−': '−',
  '*': '×',
  '×': '×',
  '/': '÷',
  '÷': '÷',
  '^': '^',
  mod: ' mod ',
});

export class CalculatorEngine {
  /**
   * @param {{ angleMode?: 'DEG'|'RAD', precision?: number }} [options]
   */
  constructor(options = {}) {
    this.angleMode = options.angleMode || 'DEG';
    this.precision = options.precision || 12;
    this.reset();
  }

  /**
   * Reset calculator state to default.
   */
  reset() {
    this.expression = '';
    this.result = '0';
    this.rawResult = 0;
    this.preview = '';
    this.previousExpression = '';
    this.error = null;
    this.justEvaluated = false;
    this.lastOperation = null; // { operator: string, operand: string } for repeated '='
  }

  /**
   * Clear all state (C / Escape).
   * @returns {object} snapshot
   */
  clear() {
    this.reset();
    return this.getState();
  }

  /**
   * Set angle mode (DEG or RAD).
   * @param {'DEG'|'RAD'} mode
   * @returns {object} snapshot
   */
  setAngleMode(mode) {
    this.angleMode = mode === 'RAD' ? 'RAD' : 'DEG';
    this._updatePreview();
    return this.getState();
  }

  /**
   * Set decimal display precision.
   * @param {number} precision
   * @returns {object} snapshot
   */
  setPrecision(precision) {
    const clamped = Math.max(4, Math.min(12, Number(precision) || 12));
    this.precision = clamped;
    if (!this.error && this.expression === '' && this.justEvaluated) {
      this.result = formatResult(this.rawResult, this.precision);
    }
    this._updatePreview();
    return this.getState();
  }

  /**
   * Extract the current trailing number segment of the expression.
   * @returns {string}
   */
  _getCurrentNumberSegment() {
    const match = this.expression.match(/(\d*\.?\d*)$/);
    return match ? match[1] : '';
  }

  /**
   * Check if the expression ends with a binary operator.
   * @returns {boolean}
   */
  _endsWithBinaryOperator() {
    const trimmed = this.expression.trimEnd();
    if (!trimmed) return false;
    if (trimmed.endsWith('mod')) return true;
    const last = trimmed[trimmed.length - 1];
    return BINARY_OPERATORS.has(last);
  }

  /**
   * Append a digit (0-9).
   * @param {string} digit
   * @returns {object}
   */
  inputDigit(digit) {
    if (!/^[0-9]$/.test(digit)) return this.getState();
    this.error = null;

    if (this.justEvaluated) {
      this.expression = '';
      this.previousExpression = '';
      this.lastOperation = null;
      this.justEvaluated = false;
    }

    // Avoid leading double zeros like "00" at the start of a number segment
    const segment = this._getCurrentNumberSegment();
    if (segment === '0' && digit === '0') {
      return this.getState();
    }
    if (segment === '0' && digit !== '0') {
      this.expression = this.expression.slice(0, -1) + digit;
    } else {
      this.expression += digit;
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Append a decimal point while preventing multiple decimals in the same number.
   * @returns {object}
   */
  inputDecimal() {
    this.error = null;

    if (this.justEvaluated) {
      this.expression = '0.';
      this.previousExpression = '';
      this.lastOperation = null;
      this.justEvaluated = false;
      this._updatePreview();
      return this.getState();
    }

    const segment = this._getCurrentNumberSegment();
    if (segment.includes('.')) {
      return this.getState();
    }

    const lastChar = this.expression.slice(-1);
    if (!this.expression || BINARY_OPERATORS.has(lastChar) || lastChar === '(' || lastChar === ' ') {
      this.expression += '0.';
    } else if (lastChar === ')' || lastChar === 'π' || lastChar === 'e' || lastChar === '!' || lastChar === '%') {
      this.expression += '×0.';
    } else {
      this.expression += '.';
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Append a binary operator (+, -, *, /, ^, mod) with repeated-operator protection.
   * @param {string} rawOp
   * @returns {object}
   */
  inputOperator(rawOp) {
    const op = DISPLAY_OPERATOR_MAP[rawOp];
    if (!op) return this.getState();
    this.error = null;

    // Allow starting with unary minus
    if (!this.expression) {
      if (op === '−') {
        this.expression = '−';
        this.justEvaluated = false;
      } else if (this.justEvaluated) {
        this.expression = String(this.rawResult) + op;
        this.justEvaluated = false;
      } else {
        this.expression = '0' + op;
      }
      this._updatePreview();
      return this.getState();
    }

    if (this.justEvaluated) {
      this.expression = String(this.rawResult) + op;
      this.justEvaluated = false;
      this.lastOperation = null;
      this._updatePreview();
      return this.getState();
    }

    // Replace trailing operator to prevent accidental duplicates like "5 + × 3"
    const trimmed = this.expression.trimEnd();
    if (trimmed.endsWith('mod')) {
      this.expression = trimmed.slice(0, -3).trimEnd() + op;
    } else if (BINARY_OPERATORS.has(trimmed[trimmed.length - 1])) {
      // Allow unary minus right after ^ or (
      if (trimmed[trimmed.length - 1] === '^' && op === '−') {
        this.expression += '−';
      } else if (trimmed.length === 1 && trimmed === '−') {
        // Don't replace lone leading unary minus with another operator
        if (op === '−') return this.getState();
        this.expression = '0' + op;
      } else {
        this.expression = trimmed.slice(0, -1) + op;
      }
    } else if (trimmed.endsWith('(')) {
      if (op === '−') {
        this.expression += '−';
      }
    } else {
      this.expression += op;
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Append a parenthesis '(' or ')'.
   * @param {'('|')'} paren
   * @returns {object}
   */
  inputParenthesis(paren) {
    this.error = null;
    if (this.justEvaluated) {
      this.expression = paren === '(' ? '(' : String(this.rawResult);
      this.previousExpression = '';
      this.justEvaluated = false;
      this._updatePreview();
      return this.getState();
    }

    if (paren === '(') {
      this.expression += '(';
    } else {
      const openCount = (this.expression.match(/\(/g) || []).length;
      const closeCount = (this.expression.match(/\)/g) || []).length;
      if (openCount > closeCount && !this._endsWithBinaryOperator() && !this.expression.endsWith('(')) {
        this.expression += ')';
      }
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Append a scientific function call, e.g., sin(, cos(, tan(, log(, ln(, sqrt(.
   * @param {string} fnName
   * @returns {object}
   */
  inputFunction(fnName) {
    const allowed = ['sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'abs'];
    if (!allowed.includes(fnName)) return this.getState();
    this.error = null;

    if (this.justEvaluated) {
      const prev = String(this.rawResult);
      this.expression = `${fnName}(${prev})`;
      this.justEvaluated = false;
      this._updatePreview();
      return this.getState();
    }

    this.expression += `${fnName}(`;
    this._updatePreview();
    return this.getState();
  }

  /**
   * Append a mathematical constant (π or e).
   * @param {'π'|'e'} symbol
   * @returns {object}
   */
  inputConstant(symbol) {
    if (symbol !== 'π' && symbol !== 'e') return this.getState();
    this.error = null;

    if (this.justEvaluated) {
      this.expression = symbol;
      this.previousExpression = '';
      this.justEvaluated = false;
    } else {
      this.expression += symbol;
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Append postfix operator '%' or '!'.
   * @param {'%'|'!'} symbol
   * @returns {object}
   */
  inputPostfix(symbol) {
    if (symbol !== '%' && symbol !== '!') return this.getState();
    this.error = null;

    if (this.justEvaluated) {
      this.expression = String(this.rawResult) + symbol;
      this.justEvaluated = false;
      this._updatePreview();
      return this.getState();
    }

    const trimmed = this.expression.trimEnd();
    if (!trimmed || this._endsWithBinaryOperator() || trimmed.endsWith('(')) {
      return this.getState();
    }
    this.expression += symbol;
    this._updatePreview();
    return this.getState();
  }

  /**
   * Toggle the sign of the current expression or last number segment.
   * @returns {object}
   */
  toggleSign() {
    this.error = null;

    if (this.justEvaluated) {
      const negated = this.rawResult === 0 ? 0 : -this.rawResult;
      this.rawResult = negated;
      this.result = formatResult(negated, this.precision);
      this.expression = String(negated).replace('-', '−');
      this.justEvaluated = false;
      this._updatePreview();
      return this.getState();
    }

    if (!this.expression) {
      this.expression = '−';
      return this.getState();
    }

    if (this.expression === '−') {
      this.expression = '';
      return this.getState();
    }

    // Check if the expression ends with a wrapped negative like (−5)
    const wrappedMatch = this.expression.match(/\(−([^()]+)\)$/);
    if (wrappedMatch) {
      this.expression = this.expression.slice(0, -wrappedMatch[0].length) + wrappedMatch[1];
      this._updatePreview();
      return this.getState();
    }

    // Match the last numeric term
    const numMatch = this.expression.match(/(\d*\.?\d+)$/);
    if (numMatch) {
      const before = this.expression.slice(0, -numMatch[1].length);
      if (before === '−') {
        this.expression = numMatch[1];
      } else if (before === '') {
        this.expression = '−' + numMatch[1];
      } else if (before.endsWith('−')) {
        this.expression = before.slice(0, -1) + numMatch[1];
      } else {
        this.expression = `${before}(−${numMatch[1]})`;
      }
      this._updatePreview();
      return this.getState();
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Apply an immediate unary action to the current value: 'sqrt', 'square', or 'reciprocal'.
   * @param {'sqrt'|'square'|'reciprocal'} action
   * @returns {{ state: object, entry?: { expression: string, result: string, rawResult: number } }}
   */
  applyImmediateUnary(action) {
    this.error = null;
    try {
      let currentVal;
      let labelExpr;

      if (this.expression) {
        currentVal = evaluateExpression(this.expression, {
          angleMode: this.angleMode,
          autoClose: true,
        });
        labelExpr = this.expression;
      } else {
        currentVal = this.rawResult;
        labelExpr = formatResult(currentVal, this.precision).replace(/,/g, '');
      }

      let nextVal;
      let displayExpr;
      if (action === 'sqrt') {
        nextVal = sqrt(currentVal);
        displayExpr = `√(${labelExpr})`;
      } else if (action === 'square') {
        nextVal = square(currentVal);
        displayExpr = `(${labelExpr})²`;
      } else if (action === 'reciprocal') {
        nextVal = reciprocal(currentVal);
        displayExpr = `1/(${labelExpr})`;
      } else {
        return { state: this.getState() };
      }

      const formatted = formatResult(nextVal, this.precision);
      this.previousExpression = displayExpr;
      this.expression = '';
      this.rawResult = nextVal;
      this.result = formatted;
      this.preview = '';
      this.justEvaluated = true;
      this.lastOperation = null;

      return {
        state: this.getState(),
        entry: {
          expression: displayExpr,
          result: formatted,
          rawResult: nextVal,
        },
      };
    } catch (err) {
      this._handleError(err);
      return { state: this.getState() };
    }
  }

  /**
   * Delete the last character or function token (Backspace / Del).
   * @returns {object}
   */
  backspace() {
    this.error = null;

    if (this.justEvaluated) {
      this.expression = '';
      this.preview = '';
      this.justEvaluated = false;
      return this.getState();
    }

    if (!this.expression) return this.getState();

    // Remove trailing ' mod '
    if (this.expression.endsWith(' mod ')) {
      this.expression = this.expression.slice(0, -5);
    } else {
      // Remove trailing function call like 'sin('
      const fnMatch = this.expression.match(/(sin|cos|tan|log|ln|sqrt|abs)\($/);
      if (fnMatch) {
        this.expression = this.expression.slice(0, -fnMatch[0].length);
      } else {
        this.expression = this.expression.slice(0, -1);
      }
    }

    this._updatePreview();
    return this.getState();
  }

  /**
   * Evaluate the current expression (or repeat the last operation on repeated '=').
   * @returns {{ state: object, entry?: { expression: string, result: string, rawResult: number } }}
   */
  evaluate() {
    this.error = null;

    // Support repeated equals (e.g. 5 + 2 = 7, = 9, = 11)
    if (this.justEvaluated && this.lastOperation && !this.expression) {
      const repeatedExpr = `${this.rawResult}${this.lastOperation.operator}${this.lastOperation.operand}`;
      try {
        const value = evaluateExpression(repeatedExpr, { angleMode: this.angleMode });
        const formatted = formatResult(value, this.precision);
        this.previousExpression = repeatedExpr.replace(/\*/g, '×').replace(/\//g, '÷');
        this.rawResult = value;
        this.result = formatted;
        this.preview = '';
        return {
          state: this.getState(),
          entry: {
            expression: this.previousExpression,
            result: formatted,
            rawResult: value,
          },
        };
      } catch (err) {
        this._handleError(err);
        return { state: this.getState() };
      }
    }

    if (!this.expression.trim()) {
      return { state: this.getState() };
    }

    const exprToEvaluate = autoCloseParentheses(this.expression);
    try {
      const value = evaluateExpression(exprToEvaluate, {
        angleMode: this.angleMode,
        autoClose: false,
      });
      const formatted = formatResult(value, this.precision);

      // Capture last simple binary operation for repeated '='
      const repeatMatch = exprToEvaluate.match(/([+−×÷^])\s*(\d*\.?\d+)$/);
      if (repeatMatch) {
        this.lastOperation = {
          operator: repeatMatch[1],
          operand: repeatMatch[2],
        };
      } else {
        this.lastOperation = null;
      }

      this.previousExpression = exprToEvaluate;
      this.rawResult = value;
      this.result = formatted;
      this.expression = '';
      this.preview = '';
      this.justEvaluated = true;

      return {
        state: this.getState(),
        entry: {
          expression: exprToEvaluate,
          result: formatted,
          rawResult: value,
        },
      };
    } catch (err) {
      this._handleError(err);
      return { state: this.getState() };
    }
  }

  /**
   * Load a previous expression (e.g., from history panel).
   * @param {string} expression
   * @returns {object}
   */
  loadExpression(expression) {
    this.error = null;
    this.expression = String(expression || '');
    this.justEvaluated = false;
    this.lastOperation = null;
    this._updatePreview();
    return this.getState();
  }

  /**
   * Load a numeric result into the expression.
   * @param {string} resultText
   * @returns {object}
   */
  loadResult(resultText) {
    this.error = null;
    const cleaned = String(resultText || '0').replace(/,/g, '').replace(/-/g, '−');
    this.expression = cleaned;
    this.justEvaluated = false;
    this.lastOperation = null;
    this._updatePreview();
    return this.getState();
  }

  /**
   * Compute live preview silently without showing errors while the user is still typing.
   */
  _updatePreview() {
    if (!this.expression.trim()) {
      this.preview = '';
      return;
    }

    // Don't preview lone trailing binary operators
    if (this._endsWithBinaryOperator() || this.expression.endsWith('(')) {
      this.preview = '';
      return;
    }

    try {
      const value = evaluateExpression(this.expression, {
        angleMode: this.angleMode,
        autoClose: true,
      });
      this.preview = formatResult(value, this.precision);
    } catch {
      this.preview = '';
    }
  }

  /**
   * Store a friendly error message.
   * @param {Error} err
   */
  _handleError(err) {
    this.error =
      err instanceof CalculatorError
        ? err.message
        : 'Unable to calculate expression';
    this.preview = '';
    this.justEvaluated = false;
  }

  /**
   * Return an immutable snapshot of the current calculator state for rendering.
   */
  getState() {
    return {
      expression: this.expression,
      result: this.result,
      rawResult: this.rawResult,
      preview: this.preview,
      previousExpression: this.previousExpression,
      error: this.error,
      angleMode: this.angleMode,
      precision: this.precision,
      justEvaluated: this.justEvaluated,
    };
  }
}
