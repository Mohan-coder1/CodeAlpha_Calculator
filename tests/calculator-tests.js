/**
 * Automated Test Suite for CodeAlpha Advanced Calculator
 * Run with: node tests/calculator-tests.js
 */

import { CalculatorEngine } from '../js/calculator.js';
import { evaluateExpression, formatResult } from '../js/parser.js';
import { CalculatorError, degToRad, factorial, radToDeg } from '../js/scientific.js';

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, name, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push({ name, detail });
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function assertClose(actual, expected, name, tolerance = 1e-9) {
  const diff = Math.abs(actual - expected);
  assert(
    diff <= tolerance,
    name,
    `expected ${expected}, received ${actual} (diff ${diff})`
  );
}

function assertEqual(actual, expected, name) {
  assert(actual === expected, name, `expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
}

function assertThrows(fn, name, expectedCode = null) {
  try {
    const val = fn();
    assert(false, name, `expected error to be thrown, but got ${val}`);
  } catch (err) {
    if (expectedCode) {
      assert(
        err instanceof CalculatorError && err.code === expectedCode,
        name,
        `expected error code "${expectedCode}", got "${err?.code || err?.message}"`
      );
    } else {
      assert(err instanceof CalculatorError, name, `got non-CalculatorError: ${err}`);
    }
  }
}

console.log('\n=== 1. Basic Arithmetic ===');
assertEqual(evaluateExpression('10 + 5'), 15, '10 + 5 = 15');
assertEqual(evaluateExpression('20 - 8'), 12, '20 - 8 = 12');
assertEqual(evaluateExpression('7 × 8'), 56, '7 × 8 = 56');
assertEqual(evaluateExpression('100 ÷ 4'), 25, '100 ÷ 4 = 25');
assertEqual(evaluateExpression('10 mod 3'), 1, '10 mod 3 = 1');

console.log('\n=== 2. Operator Precedence & Parentheses ===');
assertEqual(evaluateExpression('2 + 3 × 4'), 14, '2 + 3 × 4 = 14');
assertEqual(evaluateExpression('(2 + 3) × 4'), 20, '(2 + 3) × 4 = 20');
assertEqual(evaluateExpression('((10 - 2) ÷ 4) + 3 × (2 + 1)'), 11, 'Nested parentheses');
assertEqual(evaluateExpression('2^3^2'), 512, 'Right-associative exponentiation 2^(3^2) = 512');
assertEqual(evaluateExpression('2(3 + 4)'), 14, 'Implicit multiplication 2(3+4) = 14');
assertEqual(evaluateExpression('(2 + 3)(4 + 5)'), 45, 'Implicit multiplication (2+3)(4+5) = 45');

console.log('\n=== 3. Unary Minus, Negatives & Decimals ===');
assertEqual(evaluateExpression('-5 + 3'), -2, '-5 + 3 = -2');
assertEqual(evaluateExpression('5 × -3'), -15, '5 × -3 = -15');
assertEqual(evaluateExpression('-2^2'), -4, '-2^2 = -(2^2) = -4');
assertEqual(evaluateExpression('(-2)^2'), 4, '(-2)^2 = 4');
assertEqual(evaluateExpression('2^-3'), 0.125, '2^-3 = 0.125');
assertEqual(evaluateExpression('0.1 + 0.2'), 0.3, 'Floating point precision 0.1 + 0.2 = 0.3');
assertEqual(evaluateExpression('1.5 × 2.4'), 3.6, 'Decimal multiplication 1.5 × 2.4 = 3.6');
assertEqual(evaluateExpression('.5 + .25'), 0.75, 'Leading decimal .5 + .25 = 0.75');

console.log('\n=== 4. Percentage & Factorial ===');
assertEqual(evaluateExpression('50%'), 0.5, '50% = 0.5');
assertEqual(evaluateExpression('200 × 15%'), 30, '200 × 15% = 30');
assertEqual(evaluateExpression('0!'), 1, '0! = 1');
assertEqual(evaluateExpression('5!'), 120, '5! = 120');
assertEqual(factorial(6), 720, 'factorial(6) = 720');
assertEqual(evaluateExpression('(2 + 3)!'), 120, '(2 + 3)! = 120');

console.log('\n=== 5. Scientific Functions & Angle Modes ===');
assertClose(evaluateExpression('sin(30)', { angleMode: 'DEG' }), 0.5, 'sin(30°) = 0.5');
assertClose(evaluateExpression('cos(60)', { angleMode: 'DEG' }), 0.5, 'cos(60°) = 0.5');
assertEqual(evaluateExpression('cos(90)', { angleMode: 'DEG' }), 0, 'cos(90°) = 0 (snapped)');
assertClose(evaluateExpression('tan(45)', { angleMode: 'DEG' }), 1, 'tan(45°) = 1');
assertClose(evaluateExpression('sin(π/2)', { angleMode: 'RAD' }), 1, 'sin(π/2 rad) = 1');
assertClose(evaluateExpression('cos(π)', { angleMode: 'RAD' }), -1, 'cos(π rad) = -1');
assertClose(evaluateExpression('log(1000)'), 3, 'log(1000) = 3');
assertClose(evaluateExpression('ln(e)'), 1, 'ln(e) = 1');
assertEqual(evaluateExpression('sqrt(144)'), 12, 'sqrt(144) = 12');
assertEqual(evaluateExpression('√(81)'), 9, '√(81) = 9');
assertEqual(evaluateExpression('abs(-42)'), 42, 'abs(-42) = 42');
assertClose(evaluateExpression('2π'), 2 * Math.PI, '2π implicit multiplication');
assertClose(radToDeg(degToRad(180)), 180, 'deg/rad round-trip');

console.log('\n=== 6. Error Handling & Domain Validation ===');
assertThrows(() => evaluateExpression('10 ÷ 0'), 'Division by zero rejected', 'DIV_ZERO');
assertThrows(() => evaluateExpression('10 mod 0'), 'Modulo by zero rejected', 'MOD_ZERO');
assertThrows(() => evaluateExpression('   '), 'Empty expression rejected', 'EMPTY_EXPRESSION');
assertThrows(() => evaluateExpression('(2 + 3'), 'Unclosed parenthesis rejected', 'MISMATCHED_PARENS');
assertThrows(() => evaluateExpression('2 + 3)'), 'Extra closing parenthesis rejected', 'MISMATCHED_PARENS');
assertThrows(() => evaluateExpression('5 +'), 'Incomplete expression rejected', 'INCOMPLETE_EXPRESSION');
assertThrows(() => evaluateExpression('1.2.3'), 'Multiple decimal points rejected', 'INVALID_NUMBER');
assertThrows(() => evaluateExpression('sqrt(-9)'), 'Negative sqrt rejected', 'INVALID_DOMAIN');
assertThrows(() => evaluateExpression('log(0)'), 'log(0) rejected', 'INVALID_DOMAIN');
assertThrows(() => evaluateExpression('ln(-5)'), 'ln(-5) rejected', 'INVALID_DOMAIN');
assertThrows(() => evaluateExpression('tan(90)', { angleMode: 'DEG' }), 'tan(90°) asymptote rejected', 'INVALID_DOMAIN');
assertThrows(() => evaluateExpression('(-3)!'), 'Negative factorial rejected', 'INVALID_FACTORIAL');
assertThrows(() => evaluateExpression('2.5!'), 'Non-integer factorial rejected', 'INVALID_FACTORIAL');
assertThrows(() => evaluateExpression('171!'), 'Overflow factorial rejected', 'OVERFLOW');
assertThrows(() => evaluateExpression('10^500'), 'Extreme overflow rejected', 'OVERFLOW');
assertThrows(() => evaluateExpression('alert(1)'), 'Arbitrary JS rejected', 'UNKNOWN_TOKEN');

console.log('\n=== 7. Formatting ===');
assertEqual(formatResult(1234567), '1,234,567', 'Thousands separator formatting');
assertEqual(formatResult(1e15), '1e+15', 'Large number scientific formatting');
assertEqual(formatResult(1e-9), '1e-9', 'Small number scientific formatting');
assertEqual(formatResult(-0), '0', 'Negative zero normalized to 0');

console.log('\n=== 8. CalculatorEngine Stateful Flows ===');
const engine = new CalculatorEngine({ angleMode: 'DEG', precision: 12 });

// Repeated operator replacement
engine.inputDigit('5');
engine.inputOperator('+');
engine.inputOperator('*');
assertEqual(engine.getState().expression, '5×', 'Repeated operator replaces previous');

// Repeated decimal prevention
engine.clear();
engine.inputDigit('3');
engine.inputDecimal();
engine.inputDigit('1');
engine.inputDecimal();
engine.inputDigit('4');
assertEqual(engine.getState().expression, '3.14', 'Multiple decimals in one number prevented');

// Live preview
engine.inputOperator('+');
engine.inputDigit('2');
assertEqual(engine.getState().preview, '5.14', 'Live preview updates while typing');

// Evaluate & repeated equals
const evalRes = engine.evaluate();
assertEqual(evalRes.state.result, '5.14', 'Evaluate produces 5.14');
const repeat1 = engine.evaluate();
assertEqual(repeat1.state.result, '7.14', 'Repeated "=" adds 2 again -> 7.14');
const repeat2 = engine.evaluate();
assertEqual(repeat2.state.result, '9.14', 'Repeated "=" adds 2 again -> 9.14');

// Immediate unary ops
engine.clear();
engine.inputDigit('9');
const sqrtOut = engine.applyImmediateUnary('sqrt');
assertEqual(sqrtOut.state.result, '3', 'Immediate sqrt(9) = 3');
const sqOut = engine.applyImmediateUnary('square');
assertEqual(sqOut.state.result, '9', 'Immediate square(3) = 9');
const recOut = engine.applyImmediateUnary('reciprocal');
assertEqual(recOut.state.result, '0.111111111111', 'Immediate reciprocal(9) formatted');

// Sign toggle
engine.clear();
engine.inputDigit('4');
engine.inputDigit('2');
engine.toggleSign();
assertEqual(engine.getState().expression, '−42', 'Sign toggle negates number');
engine.toggleSign();
assertEqual(engine.getState().expression, '42', 'Sign toggle restores positive');

// Backspace removes function token cleanly
engine.clear();
engine.inputFunction('sin');
engine.backspace();
assertEqual(engine.getState().expression, '', 'Backspace removes full sin( token');

// Summary
console.log(`\n========================================`);
console.log(`Total tests: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log(`========================================\n`);

if (failed > 0) {
  console.error('Failures:', failures);
  process.exit(1);
}
