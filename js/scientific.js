/**
 * Scientific math functions and domain validation utilities.
 * Keeps angle conversion, precision handling, and mathematical errors centralized.
 */

export const CONSTANTS = Object.freeze({
  pi: Math.PI,
  e: Math.E,
});

export const MAX_FACTORIAL_INPUT = 170;

/**
 * Custom error class for user-facing calculator errors.
 */
export class CalculatorError extends Error {
  constructor(message, code = 'CALC_ERROR') {
    super(message);
    this.name = 'CalculatorError';
    this.code = code;
  }
}

/**
 * Convert degrees to radians.
 * @param {number} degrees
 * @returns {number}
 */
export function degToRad(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Convert radians to degrees.
 * @param {number} radians
 * @returns {number}
 */
export function radToDeg(radians) {
  return (radians * 180) / Math.PI;
}

/**
 * Ensure a numeric result is finite (not NaN or Infinity).
 * @param {number} value
 * @returns {number}
 */
export function assertFinite(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new CalculatorError('Invalid mathematical result', 'INVALID_RESULT');
  }
  if (!Number.isFinite(value)) {
    throw new CalculatorError('Result is out of range', 'OVERFLOW');
  }
  return value;
}

/**
 * Snap near-zero floating point artifacts (e.g. 6.12e-17) to exact 0.
 * @param {number} value
 * @param {number} [epsilon=1e-12]
 * @returns {number}
 */
export function snapZero(value, epsilon = 1e-12) {
  return Math.abs(value) < epsilon ? 0 : value;
}

/**
 * Check if a trigonometric input in degrees or radians is at a tan() asymptote (90° + k*180°).
 * @param {number} value
 * @param {'DEG'|'RAD'} angleMode
 * @returns {boolean}
 */
function isTanAsymptote(value, angleMode) {
  const normalizedDeg = angleMode === 'DEG' ? value : radToDeg(value);
  const remainder = Math.abs((((normalizedDeg - 90) % 180) + 180) % 180);
  return remainder < 1e-10 || Math.abs(remainder - 180) < 1e-10;
}

/**
 * Compute factorial n! for non-negative integers up to 170.
 * @param {number} n
 * @returns {number}
 */
export function factorial(n) {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new CalculatorError(
      'Factorial requires a non-negative integer',
      'INVALID_FACTORIAL'
    );
  }
  if (n > MAX_FACTORIAL_INPUT) {
    throw new CalculatorError(
      `Factorial input must be ${MAX_FACTORIAL_INPUT} or less`,
      'OVERFLOW'
    );
  }
  let result = 1;
  for (let i = 2; i <= n; i += 1) {
    result *= i;
  }
  return assertFinite(result);
}

/**
 * Compute square root with negative input validation.
 * @param {number} x
 * @returns {number}
 */
export function sqrt(x) {
  if (x < 0) {
    throw new CalculatorError(
      'Square root requires a non-negative number',
      'INVALID_DOMAIN'
    );
  }
  return assertFinite(Math.sqrt(x));
}

/**
 * Compute reciprocal (1 / x) with zero guard.
 * @param {number} x
 * @returns {number}
 */
export function reciprocal(x) {
  if (x === 0) {
    throw new CalculatorError('Cannot divide by zero', 'DIV_ZERO');
  }
  return assertFinite(1 / x);
}

/**
 * Compute square (x^2).
 * @param {number} x
 * @returns {number}
 */
export function square(x) {
  return assertFinite(x * x);
}

/**
 * Evaluate a named scientific function.
 * @param {string} name
 * @param {number} arg
 * @param {'DEG'|'RAD'} [angleMode='DEG']
 * @returns {number}
 */
export function evaluateFunction(name, arg, angleMode = 'DEG') {
  const fn = name.toLowerCase();
  const toAngle = (val) => (angleMode === 'DEG' ? degToRad(val) : val);

  switch (fn) {
    case 'sin':
      return assertFinite(snapZero(Math.sin(toAngle(arg))));
    case 'cos':
      return assertFinite(snapZero(Math.cos(toAngle(arg))));
    case 'tan':
      if (isTanAsymptote(arg, angleMode)) {
        throw new CalculatorError('Undefined value (tangent asymptote)', 'INVALID_DOMAIN');
      }
      return assertFinite(snapZero(Math.tan(toAngle(arg))));
    case 'log':
      if (arg <= 0) {
        throw new CalculatorError('log() requires a positive number', 'INVALID_DOMAIN');
      }
      return assertFinite(Math.log10(arg));
    case 'ln':
      if (arg <= 0) {
        throw new CalculatorError('ln() requires a positive number', 'INVALID_DOMAIN');
      }
      return assertFinite(Math.log(arg));
    case 'sqrt':
      return sqrt(arg);
    case 'abs':
      return assertFinite(Math.abs(arg));
    default:
      throw new CalculatorError(`Unknown function "${name}"`, 'UNKNOWN_FUNCTION');
  }
}

export const SUPPORTED_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'log',
  'ln',
  'sqrt',
  'abs',
]);
