/**
 * app.js – SmartCalc main application logic
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* State                                                                */
  /* ------------------------------------------------------------------ */
  var state = {
    currentExpression: '',
    displayResult: '0',
    justEvaluated: false,   /* true right after pressing = */
    lastResult: null
  };

  /* ------------------------------------------------------------------ */
  /* DOM refs                                                             */
  /* ------------------------------------------------------------------ */
  var elExpr        = null;
  var elResult      = null;
  var elBtnGrid     = null;
  var elScientific  = null;
  var elSciToggle   = null;
  var elHistPanel   = null;
  var elHistList    = null;
  var elHistEmpty   = null;
  var elHistBackdrop= null;
  var elThemeToggle  = null;
  var elHistToggle   = null;
  var elClearHist    = null;
  var elHistBackBtn  = null;

  /* ------------------------------------------------------------------ */
  /* Number formatting                                                    */
  /* ------------------------------------------------------------------ */
  function formatNumber(num) {
    if (typeof num !== 'number' || !isFinite(num)) return String(num);
    /* toPrecision(10) then parseFloat strips trailing zeros */
    return String(parseFloat(num.toPrecision(10)));
  }

  /* ------------------------------------------------------------------ */
  /* Display update                                                       */
  /* ------------------------------------------------------------------ */
  function updateDisplay() {
    elExpr.textContent = state.currentExpression;

    /* Show live result while typing */
    if (!state.justEvaluated && state.currentExpression) {
      try {
        var live = window.evaluateExpression(state.currentExpression);
        elResult.textContent = formatNumber(live);
        elResult.classList.remove('error');
      } catch (e) {
        /* expression incomplete – keep last shown value or blank */
        elResult.classList.remove('error');
      }
    } else if (!state.currentExpression) {
      elResult.textContent = '0';
      elResult.classList.remove('error');
    }
  }

  function setResult(text, isError) {
    elResult.textContent = text;
    if (isError) {
      elResult.classList.add('error');
    } else {
      elResult.classList.remove('error');
    }
  }

  /* ------------------------------------------------------------------ */
  /* History rendering                                                    */
  /* ------------------------------------------------------------------ */
  function renderHistory() {
    var items = window.HistoryManager.getAll();
    elHistList.innerHTML = '';

    if (items.length === 0) {
      elHistEmpty.classList.remove('hidden');
      return;
    }

    elHistEmpty.classList.add('hidden');

    items.forEach(function (entry) {
      var li = document.createElement('li');
      li.className = 'history-item';
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('aria-label', entry.expression + ' equals ' + entry.result);

      var date = new Date(entry.timestamp);
      var timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      li.innerHTML =
        '<div class="history-expr">' + escapeHtml(entry.expression) + '</div>' +
        '<div class="history-result">= ' + escapeHtml(entry.result) + '</div>' +
        '<div class="history-time">' + escapeHtml(timeStr) + '</div>';

      li.addEventListener('click', function () {
        restoreFromHistory(entry.expression, entry.result);
      });

      li.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          restoreFromHistory(entry.expression, entry.result);
        }
      });

      elHistList.appendChild(li);
    });
  }

  function restoreFromHistory(expression, result) {
    state.currentExpression = result !== undefined ? String(result) : expression;
    state.displayResult = state.currentExpression;
    state.justEvaluated = true;
    state.lastResult = parseFloat(state.currentExpression);
    elExpr.textContent = expression + ' =';
    setResult(state.currentExpression, false);
    closeHistory();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ------------------------------------------------------------------ */
  /* History panel open / close                                           */
  /* ------------------------------------------------------------------ */
  function openHistory() {
    elHistPanel.classList.add('open');
    elHistBackdrop.classList.add('visible');
    elHistPanel.setAttribute('aria-hidden', 'false');
    elHistBackdrop.setAttribute('aria-hidden', 'false');
    renderHistory();
    /* Push a state so Android hardware back button triggers popstate */
    window.history.pushState({ panel: 'history' }, '');
  }

  function closeHistory() {
    elHistPanel.classList.remove('open');
    elHistBackdrop.classList.remove('visible');
    elHistPanel.setAttribute('aria-hidden', 'true');
    elHistBackdrop.setAttribute('aria-hidden', 'true');
  }

  function toggleHistory() {
    if (elHistPanel.classList.contains('open')) {
      closeHistory();
    } else {
      openHistory();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Theme                                                                */
  /* ------------------------------------------------------------------ */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('smartcalc_theme', theme); } catch (e) {}
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'light' ? 'dark' : 'light');
  }

  /* ------------------------------------------------------------------ */
  /* Scientific panel                                                     */
  /* ------------------------------------------------------------------ */
  function toggleScientific() {
    var isOpen = elScientific.classList.contains('open');
    elScientific.classList.toggle('open');
    elSciToggle.setAttribute('aria-expanded', String(!isOpen));
    elScientific.setAttribute('aria-hidden', String(isOpen));
    elSciToggle.textContent = isOpen ? 'Scientific ▾' : 'Scientific ▴';
  }

  /* ------------------------------------------------------------------ */
  /* Action handlers                                                      */
  /* ------------------------------------------------------------------ */
  function handleAction(action, value) {
    /* After = was pressed, pressing a digit starts fresh;
       pressing an operator continues from the result */
    if (state.justEvaluated) {
      var continuingOps = ['add', 'subtract', 'multiply', 'divide', 'power', 'percent'];
      if (continuingOps.indexOf(action) !== -1) {
        /* carry result forward */
        state.currentExpression = String(state.lastResult !== null ? formatNumber(state.lastResult) : '0');
        state.justEvaluated = false;
      } else if (action !== 'clear' && action !== 'delete') {
        /* fresh start */
        state.currentExpression = '';
        state.justEvaluated = false;
      } else {
        state.justEvaluated = false;
      }
    }

    switch (action) {
      case 'digit':
        state.currentExpression += String(value);
        break;

      case 'decimal': {
        /* find the last operator position to determine current segment */
        var lastOpIdx = Math.max(
          state.currentExpression.lastIndexOf('+'),
          state.currentExpression.lastIndexOf('-'),
          state.currentExpression.lastIndexOf('*'),
          state.currentExpression.lastIndexOf('/'),
          state.currentExpression.lastIndexOf('(')
        );
        var segment = state.currentExpression.slice(lastOpIdx + 1);
        if (segment.indexOf('.') === -1) {
          /* if segment is empty, prepend 0 */
          if (!segment || segment === '-') {
            state.currentExpression += '0';
          }
          state.currentExpression += '.';
        }
        break;
      }

      case 'clear':
        state.currentExpression = '';
        state.displayResult = '0';
        state.lastResult = null;
        setResult('0', false);
        elExpr.textContent = '';
        return; /* early return – display already set */

      case 'delete':
        state.currentExpression = state.currentExpression.slice(0, -1);
        break;

      case 'percent':
        state.currentExpression += '/100';
        break;

      case 'negate':
        if (state.currentExpression === '' || state.currentExpression === '0') {
          state.currentExpression = '-';
        } else if (state.currentExpression.charAt(0) === '-') {
          state.currentExpression = state.currentExpression.slice(1);
        } else {
          state.currentExpression = '-(' + state.currentExpression + ')';
        }
        break;

      case 'add':
        state.currentExpression += '+';
        break;

      case 'subtract':
        state.currentExpression += '-';
        break;

      case 'multiply':
        state.currentExpression += '*';
        break;

      case 'divide':
        state.currentExpression += '/';
        break;

      case 'equals': {
        if (!state.currentExpression) return;
        try {
          var result = window.evaluateExpression(state.currentExpression);
          var formatted = formatNumber(result);
          var exprForHistory = state.currentExpression;
          /* update display */
          elExpr.textContent = exprForHistory + ' =';
          setResult(formatted, false);
          /* save to history */
          window.HistoryManager.add(exprForHistory, formatted);
          /* re-render if panel is already open */
          if (elHistPanel.classList.contains('open')) { renderHistory(); }
          state.lastResult = result;
          state.currentExpression = formatted;
          state.justEvaluated = true;
          return;
        } catch (e) {
          setResult('Error', true);
          state.justEvaluated = false;
          return;
        }
      }

      case 'square':
        state.currentExpression += '^2';
        break;

      case 'sqrt':
        state.currentExpression += 'sqrt(';
        break;

      case 'power':
        state.currentExpression += '^';
        break;

      case 'inverse':
        if (state.currentExpression) {
          state.currentExpression = '1/(' + state.currentExpression + ')';
        } else {
          state.currentExpression = '1/(';
        }
        break;

      case 'sin':
        state.currentExpression += 'sin(';
        break;

      case 'cos':
        state.currentExpression += 'cos(';
        break;

      case 'tan':
        state.currentExpression += 'tan(';
        break;

      case 'log':
        state.currentExpression += 'log(';
        break;

      case 'ln':
        state.currentExpression += 'ln(';
        break;

      case 'pi':
        state.currentExpression += 'pi';
        break;

      case 'euler':
        state.currentExpression += 'e';
        break;

      case 'open-paren':
        state.currentExpression += '(';
        break;

      case 'close-paren':
        state.currentExpression += ')';
        break;

      case 'abs':
        state.currentExpression += 'abs(';
        break;

      default:
        break;
    }

    updateDisplay();
  }

  /* ------------------------------------------------------------------ */
  /* Keyboard handler                                                     */
  /* ------------------------------------------------------------------ */
  function handleKeyboard(e) {
    /* Ignore when focus is inside an input (none here, but safety) */
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    var key = e.key;

    if (key >= '0' && key <= '9') {
      e.preventDefault();
      handleAction('digit', key);
    } else if (key === '.') {
      e.preventDefault();
      handleAction('decimal');
    } else if (key === '+') {
      e.preventDefault();
      handleAction('add');
    } else if (key === '-') {
      e.preventDefault();
      handleAction('subtract');
    } else if (key === '*') {
      e.preventDefault();
      handleAction('multiply');
    } else if (key === '/') {
      e.preventDefault();
      handleAction('divide');
    } else if (key === '%') {
      e.preventDefault();
      handleAction('percent');
    } else if (key === '^') {
      e.preventDefault();
      handleAction('power');
    } else if (key === 'Enter' || key === '=') {
      e.preventDefault();
      handleAction('equals');
    } else if (key === 'Backspace') {
      e.preventDefault();
      handleAction('delete');
    } else if (key === 'Escape') {
      e.preventDefault();
      if (elHistPanel && elHistPanel.classList.contains('open')) {
        closeHistory();
      } else {
        handleAction('clear');
      }
    } else if (key === '(') {
      e.preventDefault();
      handleAction('open-paren');
    } else if (key === ')') {
      e.preventDefault();
      handleAction('close-paren');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Event delegation on button grids                                     */
  /* ------------------------------------------------------------------ */
  function onGridClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var value  = btn.getAttribute('data-value') || '';
    handleAction(action, value);
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                 */
  /* ------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', function () {
    /* cache DOM refs */
    elExpr         = document.getElementById('displayExpression');
    elResult       = document.getElementById('displayResult');
    elBtnGrid      = document.getElementById('btnGrid');
    elScientific   = document.getElementById('scientificPanel');
    elSciToggle    = document.getElementById('scientificToggle');
    elHistPanel    = document.getElementById('historyPanel');
    elHistList     = document.getElementById('historyList');
    elHistEmpty    = document.getElementById('historyEmpty');
    elHistBackdrop = document.getElementById('historyBackdrop');
    elThemeToggle  = document.getElementById('themeToggle');
    elHistToggle   = document.getElementById('historyToggle');
    elClearHist    = document.getElementById('clearHistoryBtn');
    elHistBackBtn  = document.getElementById('historyBackBtn');

    /* apply saved theme */
    var savedTheme = 'dark';
    try { savedTheme = localStorage.getItem('smartcalc_theme') || 'dark'; } catch (e) {}
    applyTheme(savedTheme);

    /* button grid event delegation */
    elBtnGrid.addEventListener('click', onGridClick);

    /* scientific grid event delegation */
    elScientific.addEventListener('click', onGridClick);

    /* scientific toggle */
    elSciToggle.addEventListener('click', toggleScientific);

    /* keyboard */
    document.addEventListener('keydown', handleKeyboard);

    /* theme toggle */
    elThemeToggle.addEventListener('click', toggleTheme);

    /* history toggle */
    elHistToggle.addEventListener('click', toggleHistory);

    /* close history via backdrop click */
    elHistBackdrop.addEventListener('click', closeHistory);

    /* clear history */
    elClearHist.addEventListener('click', function () {
      window.HistoryManager.clear();
      renderHistory();
    });

    /* back button inside history panel */
    elHistBackBtn.addEventListener('click', closeHistory);

    /* Android hardware back button / browser back: close panel if open */
    window.addEventListener('popstate', function (e) {
      if (elHistPanel.classList.contains('open')) {
        closeHistory();
      }
    });

    /* initial render */
    renderHistory();
  });

}());
