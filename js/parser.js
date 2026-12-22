/**
 * Safe mathematical expression parser and evaluator.
 * Uses tokenization + Shunting Yard algorithm + RPN stack evaluation.
 * NEVER uses eval() or Function().
 */

import {
  CONSTANTS,
  CalculatorError,
  SUPPORTED_FUNCTIONS,
  assertFinite,
  evaluateFunction,
  factorial,
} from './scientific.js';

const OPERATOR_INFO = Object.freeze({
  '+': { precedence: 2, associativity: 'left', arity: 2 },
  '-': { precedence: 2, associativity: 'left', arity: 2 },
  '*': { precedence: 3, associativity: 'left', arity: 2 },
  '/': { precedence: 3, associativity: 'left', arity: 2 },
  mod: { precedence: 3, associativity: 'left', arity: 2 },
  'u-': { precedence: 4, associativity: 'right', arity: 1, unary: true },
  'u+': { precedence: 4, associativity: 'right', arity: 1, unary: true },
  '^': { precedence: 5, associativity: 'right', arity: 2 },
  '!': { precedence: 6, associativity: 'left', arity: 1, postfix: true },
  '%': { precedence: 6, associativity: 'left', arity: 1, postfix: true },
});

/**
 * Normalize display symbols into canonical parser characters.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeExpression(raw) {
  return String(raw)
    .replace(/\u00d7/g, '*') // ×
    .replace(/\u00f7/g, '/') // ÷
    .replace(/\u2212/g, '-') // −
    .replace(/\u03c0/g, 'π') // π
    .replace(/\u221a/g, 'sqrt') // √
    .replace(/,/g, '')
    .trim();
}

/**
 * Check if a token ends a value (allowing implicit multiplication before the next value).
 * @param {object|null} token
 * @returns {boolean}
 */
function endsValue(token) {
  if (!token) return false;
  return (
    token.type === 'number' ||
    token.type === 'constant' ||
    token.type === 'rparen' ||
    (token.type === 'operator' && OPERATOR_INFO[token.value]?.postfix)
  );
}

/**
 * Check if a token starts a value (allowing implicit multiplication after the previous value).
 * @param {object} token
 * @returns {boolean}
 */
function startsValue(token) {
  return (
    token.type === 'number' ||
    token.type === 'constant' ||
    token.type === 'function' ||
    token.type === 'lparen'
  );
}

/**
 * Tokenize a normalized mathematical expression.
 * @param {string} expression
 * @returns {Array<{type: string, value: string|number}>}
 */
export function tokenize(expression) {
  const input = normalizeExpression(expression);
  if (!input) {
    throw new CalculatorError('Enter an expression', 'EMPTY_EXPRESSION');
  }

  const rawTokens = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    // Number (integer, decimal, or scientific notation like 1.5e-4)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;

      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') {
          dotCount += 1;
          if (dotCount > 1) {
            throw new CalculatorError('Invalid number format (multiple decimal points)', 'INVALID_NUMBER');
          }
        }
        numStr += input[i];
        i += 1;
      }

      if (numStr === '.') {
        throw new CalculatorError('Invalid decimal point', 'INVALID_NUMBER');
      }

      // Optional scientific notation exponent (e.g., 1.2e-5 or 3E+8)
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        const next = input[i + 1];
        const nextAfterSign = input[i + 2];
        const hasExponentDigits =
          (next && /[0-9]/.test(next)) ||
          ((next === '+' || next === '-') && nextAfterSign && /[0-9]/.test(nextAfterSign));

        if (hasExponentDigits) {
          numStr += input[i];
          i += 1;
          if (input[i] === '+' || input[i] === '-') {
            numStr += input[i];
            i += 1;
          }
          while (i < input.length && /[0-9]/.test(input[i])) {
            numStr += input[i];
            i += 1;
          }
        }
      }

      const numericValue = Number(numStr);
      if (Number.isNaN(numericValue)) {
        throw new CalculatorError(`Invalid number "${numStr}"`, 'INVALID_NUMBER');
      }
      rawTokens.push({ type: 'number', value: numericValue });
      continue;
    }

    // Pi symbol constant
    if (ch === 'π') {
      rawTokens.push({ type: 'constant', value: 'pi' });
      i += 1;
      continue;
    }

    // Parentheses
    if (ch === '(') {
      rawTokens.push({ type: 'lparen', value: '(' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      rawTokens.push({ type: 'rparen', value: ')' });
      i += 1;
      continue;
    }

    // Identifiers: functions (sin, cos, tan, log, ln, sqrt, abs), constants (pi, e), or 'mod'
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z]/.test(input[i])) {
        ident += input[i];
        i += 1;
      }
      const lower = ident.toLowerCase();

      if (SUPPORTED_FUNCTIONS.has(lower)) {
        rawTokens.push({ type: 'function', value: lower });
      } else if (lower === 'pi' || lower === 'e') {
        rawTokens.push({ type: 'constant', value: lower });
      } else if (lower === 'mod') {
        rawTokens.push({ type: 'operator', value: 'mod' });
      } else {
        throw new CalculatorError(`Unknown identifier "${ident}"`, 'UNKNOWN_TOKEN');
      }
      continue;
    }

    // Single-character operators
    if (['+', '-', '*', '/', '^', '!', '%'].includes(ch)) {
      rawTokens.push({ type: 'operator', value: ch });
      i += 1;
      continue;
    }

    throw new CalculatorError(`Unsupported character "${ch}"`, 'UNSUPPORTED_TOKEN');
  }

  // Insert implicit multiplication and disambiguate unary + / -
  const tokens = [];
  for (let idx = 0; idx < rawTokens.length; idx += 1) {
    const token = rawTokens[idx];
    const prev = tokens.length > 0 ? tokens[tokens.length - 1] : null;

    if (prev && endsValue(prev) && startsValue(token)) {
      tokens.push({ type: 'operator', value: '*' });
    }

    if (token.type === 'operator' && (token.value === '-' || token.value === '+')) {
      const isUnary =
        !prev ||
        prev.type === 'lparen' ||
        (prev.type === 'operator' && !OPERATOR_INFO[prev.value]?.postfix);

      if (isUnary) {
        tokens.push({
          type: 'operator',
          value: token.value === '-' ? 'u-' : 'u+',
        });
        continue;
      }
    }

    tokens.push(token);
  }

  return tokens;
}

/**
 * Convert tokenized infix expression to Reverse Polish Notation (RPN) using Shunting Yard.
 * @param {Array<{type: string, value: string|number}>} tokens
 * @returns {Array<{type: string, value: string|number}>}
 */
export function toRPN(tokens) {
  const output = [];
  const opStack = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];

    if (token.type === 'number' || token.type === 'constant') {
      output.push(token);
      continue;
    }

    if (token.type === 'function') {
      opStack.push(token);
      continue;
    }

    if (token.type === 'operator') {
      const currentOp = OPERATOR_INFO[token.value];
      if (!currentOp) {
        throw new CalculatorError(`Unknown operator "${token.value}"`, 'UNKNOWN_OPERATOR');
      }

      if (currentOp.postfix) {
        output.push(token);
        continue;
      }

      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (top.type === 'lparen') break;

        if (top.type === 'function') {
          output.push(opStack.pop());
          continue;
        }

        const topOp = OPERATOR_INFO[top.value];
        if (!topOp) break;

        // Special math precedence: 2^-3 evaluates as 2^(-3), while -2^2 evaluates as -(2^2)
        const unaryAfterCaret = currentOp.unary && top.value === '^';
        if (unaryAfterCaret) break;

        const higherPrecedence = topOp.precedence > currentOp.precedence;
        const equalPrecedenceLeft =
          topOp.precedence === currentOp.precedence && currentOp.associativity === 'left';

        if (higherPrecedence || equalPrecedenceLeft) {
          output.push(opStack.pop());
        } else {
          break;
        }
      }

      opStack.push(token);
      continue;
    }

    if (token.type === 'lparen') {
      opStack.push(token);
      continue;
    }

    if (token.type === 'rparen') {
      let matched = false;
      while (opStack.length > 0) {
        const top = opStack.pop();
        if (top.type === 'lparen') {
          matched = true;
          break;
        }
        output.push(top);
      }

      if (!matched) {
        throw new CalculatorError('Mismatched parentheses', 'MISMATCHED_PARENS');
      }

      if (opStack.length > 0 && opStack[opStack.length - 1].type === 'function') {
        output.push(opStack.pop());
      }
      continue;
    }
  }

  while (opStack.length > 0) {
    const top = opStack.pop();
    if (top.type === 'lparen' || top.type === 'rparen') {
      throw new CalculatorError('Mismatched parentheses', 'MISMATCHED_PARENS');
    }
    output.push(top);
  }

  return output;
}

/**
 * Evaluate an RPN queue into a finite numeric result.
 * @param {Array<{type: string, value: string|number}>} rpn
 * @param {'DEG'|'RAD'} angleMode
 * @returns {number}
 */
export function evaluateRPN(rpn, angleMode = 'DEG') {
  const stack = [];

  for (let i = 0; i < rpn.length; i += 1) {
    const token = rpn[i];

    if (token.type === 'number') {
      stack.push(token.value);
      continue;
    }

    if (token.type === 'constant') {
      stack.push(CONSTANTS[token.value]);
      continue;
    }

    if (token.type === 'function') {
      if (stack.length < 1) {
        throw new CalculatorError(`Missing argument for ${token.value}()`, 'MISSING_ARG');
      }
      const arg = stack.pop();
      stack.push(evaluateFunction(token.value, arg, angleMode));
      continue;
    }

    if (token.type === 'operator') {
      const info = OPERATOR_INFO[token.value];
      if (!info) {
        throw new CalculatorError(`Unknown operator "${token.value}"`, 'UNKNOWN_OPERATOR');
      }

      if (info.arity === 1) {
        if (stack.length < 1) {
          throw new CalculatorError('Incomplete expression', 'INCOMPLETE_EXPRESSION');
        }
        const a = stack.pop();
        if (token.value === 'u-') stack.push(assertFinite(-a));
        else if (token.value === 'u+') stack.push(assertFinite(+a));
        else if (token.value === '!') stack.push(factorial(a));
        else if (token.value === '%') stack.push(assertFinite(a / 100));
        continue;
      }

      if (stack.length < 2) {
        throw new CalculatorError('Incomplete expression', 'INCOMPLETE_EXPRESSION');
      }
      const b = stack.pop();
      const a = stack.pop();

      switch (token.value) {
        case '+':
          stack.push(assertFinite(a + b));
          break;
        case '-':
          stack.push(assertFinite(a - b));
          break;
        case '*':
          stack.push(assertFinite(a * b));
          break;
        case '/':
          if (b === 0) {
            throw new CalculatorError('Cannot divide by zero', 'DIV_ZERO');
          }
          stack.push(assertFinite(a / b));
          break;
        case 'mod':
          if (b === 0) {
            throw new CalculatorError('Cannot modulo by zero', 'MOD_ZERO');
          }
          stack.push(assertFinite(a % b));
          break;
        case '^': {
          const power = Math.pow(a, b);
          if (Number.isNaN(power)) {
            throw new CalculatorError('Invalid power operation', 'INVALID_DOMAIN');
          }
          stack.push(assertFinite(power));
          break;
        }
        default:
          throw new CalculatorError(`Unsupported operator "${token.value}"`, 'UNKNOWN_OPERATOR');
      }
    }
  }

  if (stack.length !== 1) {
    throw new CalculatorError('Invalid expression', 'INVALID_EXPRESSION');
  }

  return cleanFloatingPoint(assertFinite(stack[0]));
}

/**
 * Clean up binary floating-point representation noise (e.g. 0.1 + 0.2 -> 0.3).
 * @param {number} value
 * @returns {number}
 */
export function cleanFloatingPoint(value) {
  if (value === 0) return 0; // Normalize -0 to 0
  const abs = Math.abs(value);
  if (abs >= 1e15 || abs < 1e-10) {
    return Number(value.toPrecision(12));
  }
  return Number(parseFloat(value.toPrecision(12)));
}

/**
 * Auto-close unmatched open parentheses for live preview evaluation.
 * @param {string} expr
 * @returns {string}
 */
export function autoCloseParentheses(expr) {
  let openCount = 0;
  for (let i = 0; i < expr.length; i += 1) {
    if (expr[i] === '(') openCount += 1;
    else if (expr[i] === ')' && openCount > 0) openCount -= 1;
  }
  return openCount > 0 ? expr + ')'.repeat(openCount) : expr;
}

/**
 * Safely parse and evaluate a mathematical expression.
 * @param {string} expression
 * @param {{ angleMode?: 'DEG'|'RAD', autoClose?: boolean }} [options]
 * @returns {number}
 */
export function evaluateExpression(expression, options = {}) {
  const { angleMode = 'DEG', autoClose = false } = options;
  const prepared = autoClose ? autoCloseParentheses(expression) : expression;
  const tokens = tokenize(prepared);
  const rpn = toRPN(tokens);
  return evaluateRPN(rpn, angleMode);
}

/**
 * Format a numeric result for clean display without losing accuracy.
 * Uses scientific notation for very large or very small magnitudes.
 * @param {number} value
 * @param {number} [precision=12]
 * @returns {string}
 */
export function formatResult(value, precision = 12) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Error';
  }
  const cleaned = value === 0 ? 0 : value;
  const abs = Math.abs(cleaned);

  if (abs !== 0 && (abs >= 1e12 || abs < 1e-7)) {
    const expStr = cleaned.toExponential(Math.min(precision - 1, 8));
    // Trim trailing zeros in the mantissa
    return expStr.replace(/\.?0+e/, 'e');
  }

  const fixed = parseFloat(cleaned.toPrecision(precision));
  const [intPart, decPart] = String(fixed).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}
