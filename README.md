# CodeAlpha Advanced Calculator

A modern, accessible, portfolio-grade **Standard & Scientific Calculator Web Application** built with pure **HTML5**, **Advanced CSS3**, and **Vanilla JavaScript (ES6+)** — zero frameworks, zero `eval()`, zero backend required.

Developed for the **CodeAlpha Frontend Development Internship (Task 2 – Build a Calculator)**.

---

## Project Overview

CodeAlpha Advanced Calculator goes beyond a basic tutorial calculator by pairing a **safe Shunting Yard mathematical expression parser** with a **glassmorphic SaaS-inspired interface**, full keyboard navigation, persistent calculation history, customizable themes, and an automated Node.js test suite.

## Project Objectives

- Build a fast, accurate, offline-friendly calculator using pure web standards.
- Eliminate unsafe JavaScript execution (`eval()` / `Function()`) through proper tokenization and parsing.
- Deliver a responsive, accessible UI across desktop, tablet, and mobile viewports.
- Structure code into clean, modular ES6+ files with strict separation between math logic and UI rendering.

## Main Features

- **Standard Mode**: Addition (`+`), subtraction (`−`), multiplication (`×`), division (`÷`), percentages (`%`), decimals, negative numbers, parentheses, square root (`√x`), square (`x²`), reciprocal (`1/x`), and sign toggle (`±`).
- **Live Expression & Preview**: Displays your full expression alongside a real-time evaluated preview before pressing `=`.
- **Calculation History**: Stores up to 60 recent calculations in `localStorage`. Click any entry to reload it, delete individual entries, or clear all with a custom confirmation dialog.
- **Persistent Settings**: Remembers your chosen theme, calculator mode, angle unit (`DEG`/`RAD`), decimal precision, and live preview preference.
- **Clipboard Integration**: One-click or `Ctrl+C` result copy with subtle toast notifications.

## Advanced Features

- **Safe Shunting Yard Parser** (`js/parser.js`):
  - Full operator precedence (`()`, `!`/`%`, `^`, unary `−`, `×`/`÷`/`mod`, `+`/`−`).
  - Right-associative exponentiation (`2^3^2 = 512`).
  - Correct unary minus precedence (`-2^2 = -4`, `(-2)^2 = 4`, `2^-3 = 0.125`).
  - Implicit multiplication (`2(3+4) = 14`, `(2+3)(4+5) = 45`, `2π`, `2sin(30)`).
  - Floating-point noise cleanup (`0.1 + 0.2 = 0.3`, `cos(90°) = 0`).
  - Domain validation preventing `NaN`, `Infinity`, division by zero, negative square roots, invalid logs, tangent asymptotes, and factorial overflows.
- **Scientific Calculator Mode**: `sin()`, `cos()`, `tan()`, `log()` (base 10), `ln()`, `sqrt()`, `abs()`, power (`xʸ`), factorial (`n!`), modulo (`mod`), constants `π` and `e`, plus `DEG`/`RAD` toggle.
- **Repeated Equals**: Pressing `=` repeatedly repeats the last binary operation (e.g., `5 + 2 = 7`, `= 9`, `= 11`).
- **Three Glassmorphic Themes**: **Midnight** (default deep navy dark), **Cyber Aurora**, and **Light Frost**.
- **Accessibility**: Semantic HTML, ARIA labels, `aria-live` result and error announcements, visible focus rings, icon + text errors, arrow-key keypad navigation, and `prefers-reduced-motion` support.

## Technologies Used

- **HTML5** — Semantic structure and ARIA accessibility attributes.
- **CSS3** — CSS Custom Properties (theming), Grid, Flexbox, glassmorphism (`backdrop-filter`), responsive media queries.
- **Vanilla JavaScript (ES6+)** — Native ES modules, Shunting Yard parser, `localStorage` persistence.
- **Node.js** *(optional, tests only)* — Zero-dependency automated test runner.

## Application Architecture

```
index.html
   └── js/app.js                # Entry point & event orchestration
         ├── js/calculator.js   # Stateful expression & editing engine
         │     ├── js/parser.js       # Tokenizer, Shunting Yard, RPN evaluator, formatter
         │     └── js/scientific.js   # Trig, logs, factorial, DEG/RAD, domain guards
         ├── js/history.js      # History CRUD & deduplication
         ├── js/storage.js      # Safe localStorage wrapper with in-memory fallback
         ├── js/keyboard.js     # Keyboard mapping, key flash & arrow navigation
         └── js/ui.js           # Safe DOM rendering, modals, toasts, clipboard, themes
```

## Folder Structure

```
CodeAlpha_Calculator/
├── index.html
├── css/
│   ├── themes.css
│   ├── style.css
│   ├── calculator.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── calculator.js
│   ├── parser.js
│   ├── scientific.js
│   ├── history.js
│   ├── storage.js
│   ├── keyboard.js
│   └── ui.js
├── assets/
│   └── icons/
│       └── logo.svg
├── tests/
│   └── calculator-tests.js
├── README.md
└── .gitignore
```

## Installation & Running Locally

Because the application uses native ES modules (`type="module"`), serve it over HTTP rather than opening `index.html` directly via `file://`.

```bash
# Clone the repository
git clone https://github.com/<your-username>/CodeAlpha_Calculator.git
cd CodeAlpha_Calculator

# Option 1: Using Python
python -m http.server 8000

# Option 2: Using Node.js (npx)
npx serve .
```

Then open `http://localhost:8000` (or the URL printed in your terminal). You can also use the **Live Server** extension in VS Code.

## Calculator Operation Guide

- **Percentages (`%`)**: Postfix operator that divides the preceding number by 100 (e.g., `50% = 0.5`, `200 × 15% = 30`).
- **Modulo (`mod`)**: Available in Scientific mode for remainder division (e.g., `10 mod 3 = 1`).
- **Angle Mode (`DEG` / `RAD`)**: Applies to `sin`, `cos`, and `tan`. Switch via the topbar pill or inside Settings.
- **Restore Previous**: Click the muted previous expression above the main result, or click any saved item in the History panel.
- **History Persistence**: All calculations are stored locally in your browser's `localStorage`.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `0–9`, `.` | Enter digits and decimal point |
| `+`, `-`, `*`, `/` | Basic arithmetic operators |
| `Enter` or `=` | Evaluate expression |
| `Backspace` / `Delete` | Remove last character or function token |
| `Esc` | Close open dialog or clear calculator |
| `(`, `)` | Parentheses |
| `^`, `%`, `!` | Power, percentage, factorial |
| `s`, `c`, `t`, `l`, `n` | `sin(`, `cos(`, `tan(`, `log(`, `ln(` |
| `p`, `e` | Constants `π` and `e` |
| `Ctrl+C` / `Cmd+C` | Copy current result |
| `↑` `↓` `←` `→` | Navigate between keypad buttons |
| `?` | Open keyboard shortcuts modal |

## Screenshots

> Add screenshots of your deployed app here (for example: `docs/desktop-midnight.png`, `docs/scientific-aurora.png`, `docs/mobile-light.png`).

## Testing Instructions

Run the zero-dependency automated test suite with Node.js:

```bash
node tests/calculator-tests.js
```

It validates 70 test cases covering basic arithmetic, operator precedence, implicit multiplication, unary minus, decimals, floating-point precision, percentages, factorials, scientific functions (`DEG` & `RAD`), error handling, result formatting, and stateful `CalculatorEngine` flows.

## Git & GitHub Pages Deployment

```bash
# Initialize repository and commit
git init
git add .
git commit -m "feat: build CodeAlpha Advanced Calculator web application"
git branch -M main
git remote add origin https://github.com/<your-username>/CodeAlpha_Calculator.git
git push -u origin main
```

To deploy on **GitHub Pages**:
1. Open your repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose branch `main` and folder `/ (root)`, then click **Save**.
5. Because all asset paths are relative (`./css/...`, `./js/...`, `./assets/...`), the site works immediately at `https://<your-username>.github.io/CodeAlpha_Calculator/`.

## Future Improvements

- Memory registers (`MC`, `MR`, `M+`, `M-`).
- Graphing mode for single-variable functions `f(x)`.
- Export calculation history as CSV or JSON.
- Unit converter tab (length, weight, temperature, currency).

## Acknowledgement

Developed as **Task 2 – Build a Calculator** for the **CodeAlpha Frontend Development Internship**.
