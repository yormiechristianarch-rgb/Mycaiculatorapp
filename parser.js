/**
 * parser.js – Safe math expression evaluator
 * Uses the shunting-yard algorithm (Dijkstra, 1961).
 * Never uses eval() or the Function() constructor.
 *
 * Exposed on window as: window.evaluateExpression(expr) -> number
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Constants                                                            */
  /* ------------------------------------------------------------------ */
  var CONSTANTS = {
    pi: Math.PI,
    e: Math.E
  };

  /* operator table: precedence, right-associative flag */
  var OPERATORS = {
    '+': { prec: 1, right: false },
    '-': { prec: 1, right: false },
    '*': { prec: 2, right: false },
    '/': { prec: 2, right: false },
    '^': { prec: 3, right: true }
  };

  /* supported functions */
  var FUNCTIONS = {
    sqrt: function (x) {
      if (x < 0) throw new Error('Invalid input');
      return Math.sqrt(x);
    },
    sin: function (x) { return Math.sin(x); },
    cos: function (x) { return Math.cos(x); },
    tan: function (x) { return Math.tan(x); },
    log: function (x) {
      if (x <= 0) throw new Error('Invalid input');
      return Math.log10(x);
    },
    ln: function (x) {
      if (x <= 0) throw new Error('Invalid input');
      return Math.log(x);
    },
    abs: function (x) { return Math.abs(x); }
  };

  /* ------------------------------------------------------------------ */
  /* Tokenizer                                                            */
  /* ------------------------------------------------------------------ */
  /**
   * Converts an expression string into an array of tokens.
   * Token types: 'number', 'constant', 'function', 'operator', 'lparen', 'rparen', 'comma'
   */
  function tokenize(expr) {
    var tokens = [];
    var i = 0;
    var len = expr.length;

    while (i < len) {
      var ch = expr[i];

      /* skip whitespace */
      if (ch === ' ' || ch === '\t' || ch === '\n') {
        i++;
        continue;
      }

      /* number literal (integer or decimal) */
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var numStr = '';
        while (i < len && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
          numStr += expr[i];
          i++;
        }
        var numVal = parseFloat(numStr);
        if (isNaN(numVal)) throw new Error('Invalid number: ' + numStr);
        tokens.push({ type: 'number', value: numVal });
        continue;
      }

      /* identifier: function name or constant */
      if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
        var ident = '';
        while (i < len && ((expr[i] >= 'a' && expr[i] <= 'z') || (expr[i] >= 'A' && expr[i] <= 'Z') || expr[i] === '_' || (expr[i] >= '0' && expr[i] <= '9'))) {
          ident += expr[i];
          i++;
        }
        if (CONSTANTS.hasOwnProperty(ident)) {
          tokens.push({ type: 'number', value: CONSTANTS[ident] });
        } else if (FUNCTIONS.hasOwnProperty(ident)) {
          tokens.push({ type: 'function', value: ident });
        } else {
          throw new Error('Unknown identifier: ' + ident);
        }
        continue;
      }

      /* parentheses */
      if (ch === '(') { tokens.push({ type: 'lparen' }); i++; continue; }
      if (ch === ')') { tokens.push({ type: 'rparen' }); i++; continue; }

      /* comma (function argument separator – treated as low-prec binary op later,
         but we don't use multi-arg functions here, so just skip) */
      if (ch === ',') { tokens.push({ type: 'comma' }); i++; continue; }

      /* operators */
      if (OPERATORS.hasOwnProperty(ch)) {
        tokens.push({ type: 'operator', value: ch });
        i++;
        continue;
      }

      throw new Error('Unknown character: ' + ch);
    }

    return tokens;
  }

  /* ------------------------------------------------------------------ */
  /* Unary minus resolution                                               */
  /* ------------------------------------------------------------------ */
  /**
   * Converts unary '-' tokens to a special 'unary_minus' operator.
   * A '-' is unary when it appears:
   *   - at the start of the token list
   *   - after another operator, lparen, or comma
   */
  function resolveUnary(tokens) {
    var result = [];
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.type === 'operator' && tok.value === '-') {
        var prev = result.length > 0 ? result[result.length - 1] : null;
        var isUnary = !prev ||
          prev.type === 'operator' ||
          prev.type === 'unary_minus' ||
          prev.type === 'lparen' ||
          prev.type === 'comma';
        if (isUnary) {
          result.push({ type: 'unary_minus' });
          continue;
        }
      }
      result.push(tok);
    }
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Shunting-yard → RPN                                                 */
  /* ------------------------------------------------------------------ */
  function toRPN(tokens) {
    var output = [];
    var opStack = [];

    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];

      if (tok.type === 'number') {
        output.push(tok);

      } else if (tok.type === 'function') {
        opStack.push(tok);

      } else if (tok.type === 'comma') {
        /* pop until lparen */
        while (opStack.length > 0 && opStack[opStack.length - 1].type !== 'lparen') {
          output.push(opStack.pop());
        }
        if (opStack.length === 0) throw new Error('Mismatched parentheses');

      } else if (tok.type === 'operator') {
        var op = OPERATORS[tok.value];
        while (opStack.length > 0) {
          var top = opStack[opStack.length - 1];
          if (top.type === 'unary_minus') {
            output.push(opStack.pop());
          } else if (top.type === 'operator') {
            var topOp = OPERATORS[top.value];
            if (topOp.prec > op.prec || (topOp.prec === op.prec && !op.right)) {
              output.push(opStack.pop());
            } else {
              break;
            }
          } else {
            break;
          }
        }
        opStack.push(tok);

      } else if (tok.type === 'unary_minus') {
        opStack.push(tok);

      } else if (tok.type === 'lparen') {
        opStack.push(tok);

      } else if (tok.type === 'rparen') {
        while (opStack.length > 0 && opStack[opStack.length - 1].type !== 'lparen') {
          output.push(opStack.pop());
        }
        if (opStack.length === 0) throw new Error('Mismatched parentheses');
        opStack.pop(); /* discard lparen */
        if (opStack.length > 0 && opStack[opStack.length - 1].type === 'function') {
          output.push(opStack.pop());
        }
      }
    }

    while (opStack.length > 0) {
      var remaining = opStack.pop();
      if (remaining.type === 'lparen' || remaining.type === 'rparen') {
        throw new Error('Mismatched parentheses');
      }
      output.push(remaining);
    }

    return output;
  }

  /* ------------------------------------------------------------------ */
  /* RPN evaluation                                                       */
  /* ------------------------------------------------------------------ */
  function evalRPN(rpn) {
    var stack = [];

    for (var i = 0; i < rpn.length; i++) {
      var tok = rpn[i];

      if (tok.type === 'number') {
        stack.push(tok.value);

      } else if (tok.type === 'unary_minus') {
        if (stack.length < 1) throw new Error('Invalid expression');
        stack.push(-stack.pop());

      } else if (tok.type === 'operator') {
        if (stack.length < 2) throw new Error('Invalid expression');
        var b = stack.pop();
        var a = stack.pop();
        switch (tok.value) {
          case '+': stack.push(a + b); break;
          case '-': stack.push(a - b); break;
          case '*': stack.push(a * b); break;
          case '/':
            if (b === 0) throw new Error('Division by zero');
            stack.push(a / b);
            break;
          case '^': stack.push(Math.pow(a, b)); break;
          default: throw new Error('Unknown operator: ' + tok.value);
        }

      } else if (tok.type === 'function') {
        if (stack.length < 1) throw new Error('Invalid expression');
        var arg = stack.pop();
        var fn = FUNCTIONS[tok.value];
        if (!fn) throw new Error('Unknown function: ' + tok.value);
        stack.push(fn(arg));
      }
    }

    if (stack.length !== 1) throw new Error('Invalid expression');
    return stack[0];
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                           */
  /* ------------------------------------------------------------------ */
  /**
   * Evaluates a math expression string safely.
   * @param {string} expr
   * @returns {number}
   * @throws {Error} with descriptive message
   */
  function evaluateExpression(expr) {
    if (typeof expr !== 'string') throw new Error('Expression must be a string');
    var trimmed = expr.trim();
    if (!trimmed) throw new Error('Empty expression');

    var tokens = tokenize(trimmed);
    tokens = resolveUnary(tokens);
    var rpn = toRPN(tokens);
    var result = evalRPN(rpn);

    if (!isFinite(result)) {
      if (isNaN(result)) throw new Error('Invalid input');
      throw new Error('Result is infinite');
    }
    return result;
  }

  window.evaluateExpression = evaluateExpression;

}());
