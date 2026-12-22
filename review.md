# SmartCalc – Code Review

## Checklist Results

| # | Check | Result |
|---|-------|--------|
| 1 | All 5 button rows present in HTML | ✅ PASS |
| 2 | parser.js uses shunting-yard, no eval/Function | ✅ PASS |
| 3 | Division by zero handled (throws, not crash) | ✅ PASS |
| 4 | sqrt of negative handled | ✅ PASS |
| 5 | Keyboard handler covers digits, +−*/%, Enter, Backspace, Escape | ✅ PASS |
| 6 | History uses localStorage key "smartcalc_history" | ✅ PASS |
| 7 | Theme toggle implemented | ✅ PASS |
| 8 | Responsive CSS breakpoints at ≤480px and ≤320px | ✅ PASS |
| 9 | manifest.json has valid structure | ✅ PASS |
| 10 | sw.js has install, fetch, and activate handlers | ✅ PASS |
| 11 | Scientific panel has collapsible toggle | ✅ PASS |
| 12 | Light/dark CSS variables defined | ✅ PASS |
| 13 | No eval() or Function() constructor anywhere | ✅ PASS |
| 14 | All data-action values in index.html match handlers in app.js | ✅ PASS |

## Evidence Summary

### Button rows (index.html)
Row 1: `data-action="clear"` (AC), `data-action="delete"` (DEL), `data-action="percent"` (%), `data-action="divide"` (÷)  
Row 2: digits 7/8/9, `data-action="multiply"` (×)  
Row 3: digits 4/5/6, `data-action="subtract"` (−)  
Row 4: digits 1/2/3, `data-action="add"` (+)  
Row 5: `data-action="negate"` (+/−), digit 0, `data-action="decimal"` (.), `data-action="equals"` (=)

### Parser (js/parser.js)
Full shunting-yard (Dijkstra) pipeline: `tokenize` → `resolveUnary` → `toRPN` → `evalRPN`. No `eval` or `Function` anywhere in the codebase.

### Division by zero (js/parser.js line ~160)
```js
case '/':
  if (b === 0) throw new Error('Division by zero');
  stack.push(a / b);
  break;
```

### sqrt of negative (js/parser.js FUNCTIONS.sqrt)
```js
sqrt: function (x) {
  if (x < 0) throw new Error('Invalid input');
  return Math.sqrt(x);
},
```

### Keyboard handler (js/app.js handleKeyboard)
Covers: `0-9`, `.`, `+`, `-`, `*`, `/`, `%`, `^`, `Enter`, `=`, `Backspace`, `Escape`, `(`, `)`.

### History key (js/history.js)
`var STORAGE_KEY = 'smartcalc_history';` — matches requirement exactly.

### Theme toggle (js/app.js + css/style.css)
`applyTheme()` sets `data-theme` attribute; CSS `:root` and `[data-theme="light"]` define complete variable sets. Event wired in `DOMContentLoaded`.

### Breakpoints (css/style.css)
`@media (max-width: 480px)` and `@media (max-width: 320px)` — both present with appropriate overrides.

### manifest.json
Contains: `name`, `short_name`, `description`, `start_url`, `display`, `background_color`, `theme_color`, `icons` (SVG with `"sizes": "any"`).

### sw.js
`self.addEventListener('install', ...)`, `self.addEventListener('activate', ...)`, `self.addEventListener('fetch', ...)` — all three present with correct `event.waitUntil` / `event.respondWith` usage.

### Scientific panel
CSS `.scientific-panel { max-height: 0 }` / `.scientific-panel.open { max-height: 200px }` with transition. Toggle button `#scientificToggle` wired to `toggleScientific()` which also updates `aria-expanded`.

### data-action coverage
All 28 distinct `data-action` values in HTML are handled in `handleAction()` switch/if blocks in app.js. No orphan actions.

## Verdict
**APPROVED** — no blockers found.
