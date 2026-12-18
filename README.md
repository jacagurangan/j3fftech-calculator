# J3FFTECH Smart Calculator

A responsive calculator project developed by **J3FFTECH**, built using HTML, CSS, and vanilla JavaScript, with PHP-compatible local hosting.

Calculations run entirely in the browser. No database or PHP backend is required.

## Features

- Basic arithmetic: addition, subtraction, multiplication, and division
- Scientific mode: sin, cos, tan (degrees), log, ln, square root, square, cube, reciprocal, pi, and parentheses
- Keyboard input
- Calculation history saved in browser local storage
- Memory controls: MC, MR, M+, M-
- Percentage and sign toggle
- Copy result
- Responsive layout
- Dark and light themes
- Restricted recursive-descent arithmetic parser instead of `eval()`

## ⚙️ How It Works

The J3FFTECH Smart Calculator uses JavaScript to process mathematical expressions, perform calculations, and display results.

Instead of simply calculating expressions from left to right, it uses a tokenizer and parser to handle mathematical operator precedence correctly.

### 1. User Input

The user enters a mathematical expression using the calculator buttons or keyboard.

Example:

`5 + 10 × 2`

The calculator collects the input and prepares it for processing.

### 2. Expression Normalization

Before processing, the calculator normalizes the expression.

It converts display symbols into standard mathematical operators:

- `×` becomes `*`
- `÷` becomes `/`
- `−` becomes `-`

It also removes unnecessary whitespace.

### 3. Tokenization

The normalized expression is separated into individual tokens.

For example:

`5 + 10 * 2`

Becomes:

```javascript
[
    { type: "number", value: 5 },
    { type: "operator", value: "+" },
    { type: "number", value: 10 },
    { type: "operator", value: "*" },
    { type: "number", value: 2 }
]
```

Each token is stored in an array so the parser can process it.

### 4. Parsing and Operator Precedence

The parser reads the tokens and evaluates the expression according to mathematical operator precedence.

For example:

`5 + 10 × 2`

Multiplication is performed first:

`5 + 20 = 25`

The parser also handles parentheses and unary signs.

### 5. Calculation and Result Display

After successfully parsing the expression, the calculator produces the result and updates the display.

It also handles invalid expressions and calculation errors.

### 6. Calculation History

Previous calculations are stored in the browser's local storage.

This allows users to revisit previous calculations even after refreshing the page.

### 7. Calculator Modes

The application provides two modes:

- **Basic Mode** – For everyday mathematical calculations.
- **Scientific Mode** – For more advanced mathematical operations.

The interface also supports theme switching.

## 🛠️ Technologies Used

- HTML5
- CSS3
- JavaScript (Vanilla JavaScript)
- PHP-compatible local hosting
- Browser Local Storage

## 🚀 Run on XAMPP

1. Copy the `smart_calculator` folder into `C:\xampp\htdocs\`.
2. Start Apache in the XAMPP Control Panel.
3. Open `http://localhost/smart_calculator/` in your browser.

No MySQL database is required.

## 📝 Notes

- Calculation history and theme preference are stored in the current browser using local storage.
- Trigonometric functions use degrees.
- The calculator uses a restricted parser rather than JavaScript's `eval()`.
- This is a portfolio/demo calculator, not a certified financial or scientific instrument.

## 👨‍💻 Developer

**J3FFTECH**

Website: https://www.j3fftech.com/

Live Demo: https://calculator.j3fftech.com/

© 2026 J3FFTECH. All rights reserved.