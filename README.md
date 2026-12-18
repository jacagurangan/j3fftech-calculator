# Smart Calculator

A responsive calculator personal project for JeffTechSolutions. Built with PHP-compatible local hosting, HTML, CSS, and vanilla JavaScript. No database or PHP backend is required because calculations run in the browser.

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
- Arithmetic parser uses a restricted recursive-descent parser instead of `eval()`

## Run on XAMPP

1. Copy the `smart_calculator` folder into `C:\xampp\htdocs\`.
2. Start Apache in the XAMPP Control Panel.
3. Open `http://localhost/smart_calculator/` in your browser.

No MySQL database is needed.

## Notes

- Calculation history and theme preference are stored in the current browser using local storage.
- Trigonometric functions use degrees.
- This is a portfolio/demo calculator, not a certified financial or scientific instrument.
