
(() => {
    "use strict";

    /* ========================================
       1. ELEMENT REFERENCES
    ======================================== */

    const display = document.getElementById("display");
    const expression = document.getElementById("expression");
    const statusMessage = document.getElementById("statusMessage");
    const historyList = document.getElementById("historyList");
    const emptyHistory = document.getElementById("emptyHistory");
    const clearHistoryButton = document.getElementById("clearHistory");
    const scientificKeys = document.getElementById("scientificKeys");
    const calculatorLayout = document.getElementById("calculatorLayout");
    const converter = document.getElementById("converter");
    const modeLabel = document.getElementById("modeLabel");
    const memoryIndicator = document.getElementById("memoryIndicator");

    const mobileViewButtons = document.querySelectorAll("[data-mobile-view]");


    /* ========================================
       2. CALCULATOR STATE
    ======================================== */

    let current = "0";
    let storedExpression = "";
    let justCalculated = false;
    const emptySum = { value: 0, error: 0 };
    let memory = emptySum;
    let mode = "basic";
    let history = loadHistory();


    /* ========================================
       3. HISTORY STORAGE
    ======================================== */

    function loadHistory() {
        try {
            const saved = JSON.parse(
                localStorage.getItem("smartCalculatorHistory") || "[]"
            );

            // Stored data can be changed outside the calculator, so use only complete entries.
            return Array.isArray(saved)
                ? saved.filter(item =>
                    typeof item?.equation === "string" &&
                    typeof item?.result === "string" &&
                    /^-?\d+(\.\d+)?(e[+-]\d+)?$/.test(item.result)
                ).slice(0, 30)
                : [];

        } catch (_) {
            return [];
        }
    }

    function saveHistory() {
        try {
            localStorage.setItem(
                "smartCalculatorHistory",
                JSON.stringify(history.slice(0, 30))
            );

        } catch (_) {
            setStatus("Browser storage is unavailable.", true);
        }
    }


    /* ========================================
       4. DISPLAY FUNCTIONS
    ======================================== */

    function setStatus(message, isError = false) {
        statusMessage.textContent = message;
        statusMessage.classList.toggle("is-error", isError);
    }

    // Adds spaces around the operators. A minus sign before a number stays attached to it.
    function formatExpression(text) {
        return text
            .replace(/(^|[^e(])([+−×÷])/g, "$1 $2 ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function updateDisplay() {
        display.textContent = current;
        expression.textContent = storedExpression;
        memoryIndicator.hidden = memory.value === 0;
    }

    function formatNumber(number) {
        if (!Number.isFinite(number)) {
            throw new Error("Result is not a finite number.");
        }

        if (Math.abs(number) > 1e15) {
            return number.toExponential(8);
        }

        // Rounding removes binary artifacts such as 0.30000000000000004.
        // Large numbers keep 15 digits, so that whole numbers stay exact.
        const digits = Math.abs(number) >= 1e11 ? 15 : 12;
        const rounded = Number(number.toPrecision(digits));

        return String(rounded);
    }


    /* ========================================
       5. INPUT FUNCTIONS
    ======================================== */

    // The next input after a result starts a new calculation.
    function startNewEntry() {

        if (!justCalculated) return;

        current = "0";
        storedExpression = "";
        justCalculated = false;
    }

    function appendNumber(number) {

        startNewEntry();

        if (current === "0") {
            current = number;

        } else if (current === "-0") {
            current = "-" + number;

        } else {
            current += number;
        }

        setStatus("Ready");
        updateDisplay();
    }

    function appendDecimal() {

        startNewEntry();

        const lastNumber = current.split(/[+\-−×÷()]/).pop();

        if (!lastNumber.includes(".")) {
            current += ".";
        }

        updateDisplay();
    }

    function appendOperator(operator) {

        // The result becomes the first number of the next calculation.
        storedExpression = "";
        justCalculated = false;

        // A minus after an operator is the sign of the next number: 6×-2.
        // Every other operator replaces the one before it.
        current = operator === "−" && /[+−×÷]-?$/.test(current)
            ? current.replace(/-?$/, "-")
            : current.replace(/[+\-−×÷]+$/, "") + operator;

        setStatus("Ready");
        updateDisplay();
    }


    /* ========================================
       6. CLEAR AND BACKSPACE
    ======================================== */

    function clearAll() {
        current = "0";
        storedExpression = "";
        justCalculated = false;

        setStatus("Ready");
        updateDisplay();
    }

    function backspace() {

        if (justCalculated) {
            clearAll();
            return;
        }

        // A number such as 1e-7 is removed as a whole, because a part of it is another number.
        current = current.replace(/[\d.]+e[+-]\d+$|.$/, "") || "0";

        if (current === "-") {
            current = "0";
        }

        updateDisplay();
    }


    /* ========================================
       7. TOKENIZER
    ======================================== */

    function tokenize(input) {

        const normalized = input
            .replace(/×/g, "*")
            .replace(/÷/g, "/")
            .replace(/−/g, "-")
            .replace(/\s+/g, "");

        const tokens = [];

        let i = 0;

        while (i < normalized.length) {

            const rest = normalized.slice(i);

            const numberMatch = rest.match(
                /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i
            );

            if (numberMatch) {

                tokens.push({
                    type: "number",
                    value: Number(numberMatch[0])
                });

                i += numberMatch[0].length;
                continue;
            }

            if (rest[0] === "π") {

                tokens.push({
                    type: "number",
                    value: Math.PI
                });

                i++;
                continue;
            }

            const char = normalized[i];

            if ("+-*/()".includes(char)) {

                tokens.push({
                    type: char,
                    value: char
                });

                i++;
                continue;
            }

            throw new Error("Invalid character in expression.");
        }

        return tokens;
    }


    /* ========================================
       8. EXPRESSION PARSER
    ======================================== */

    // Whole numbers are exact. Other binary numbers carry a small rounding error.
    function roundingError(number) {
        return Number.isInteger(number) ? 0 : Math.abs(number) * Number.EPSILON;
    }

    // Adds a number and tracks the possible rounding error.
    // A result that is not larger than this error is zero: 0.1 + 0.2 − 0.3 = 0.
    function addToSum(sum, number) {

        const value = sum.value + number;

        if (!Number.isFinite(value)) {
            throw new Error("Result is not a finite number.");
        }

        const error = sum.error + roundingError(number) + roundingError(value);

        return Math.abs(value) <= error
            ? emptySum
            : { value, error };
    }

    // Recursive-descent parser.
    // Evaluates arithmetic without using eval().

    function evaluate(input) {

        const tokens = tokenize(input);

        let position = 0;

        const peek = () => tokens[position];

        const take = () => tokens[position++];


        function primary() {

            const token = take();

            if (!token) {
                throw new Error("Incomplete expression.");
            }

            if (token.type === "number") {
                return token.value;
            }

            if (token.type === "+" || token.type === "-") {

                const value = primary();

                return token.type === "-" ? -value : value;
            }

            if (token.type === "(") {

                const value = addSub();

                if (!peek() || take().type !== ")") {
                    throw new Error("Missing closing parenthesis.");
                }

                return value;
            }

            throw new Error("Invalid expression.");
        }


        function multiplyDivide() {

            let value = primary();

            while (
                peek() &&
                (peek().type === "*" || peek().type === "/")
            ) {

                const operator = take().type;

                const right = primary();

                if (operator === "/" && right === 0) {
                    throw new Error("Cannot divide by zero.");
                }

                value = operator === "*"
                    ? value * right
                    : value / right;
            }

            return value;
        }


        function addSub() {

            let sum = addToSum(emptySum, multiplyDivide());

            while (
                peek() &&
                (peek().type === "+" || peek().type === "-")
            ) {

                const operator = take().type;

                const right = multiplyDivide();

                sum = addToSum(sum, operator === "+" ? right : -right);
            }

            return sum.value;
        }


        if (!tokens.length) {
            throw new Error("Enter a calculation first.");
        }

        const result = addSub();

        if (position !== tokens.length) {
            throw new Error("Check your expression.");
        }

        return result;
    }


    /* ========================================
       9. CALCULATION
    ======================================== */

    function calculate() {

        // Pressing equals again keeps the finished calculation as it is.
        if (justCalculated) return;

        try {

            const original = current;

            const result = formatNumber(evaluate(current));

            storedExpression = formatExpression(original) + " =";

            current = result;
            justCalculated = true;

            setStatus("Calculation complete");

            history.unshift({
                equation: original,
                result,
                time: Date.now()
            });

            history = history.slice(0, 30);

            saveHistory();
            renderHistory();
            updateDisplay();

        } catch (error) {

            setStatus(error.message || "Unable to calculate.", true);
        }
    }


    /* ========================================
       10. SCIENTIFIC FUNCTIONS
    ======================================== */

    const functionLabels = {
        sin: input => `sin(${input}°)`,
        cos: input => `cos(${input}°)`,
        tan: input => `tan(${input}°)`,
        log: input => `log(${input})`,
        ln: input => `ln(${input})`,
        sqrt: input => `√(${input})`,
        square: input => `(${input})²`,
        cube: input => `(${input})³`,
        reciprocal: input => `1 ÷ (${input})`
    };

    function applyFunction(name) {

        try {

            let value;

            if (name === "pi") {

                startNewEntry();

                // After a complete value, pi multiplies it: 2 and pi give 2×π.
                if (current === "0") {
                    current = "π";

                } else {
                    current += /[\d.)π]$/.test(current) ? "×π" : "π";
                }

                setStatus("Ready");
                updateDisplay();
                return;
            }

            if (name === "open-paren" || name === "close-paren") {

                startNewEntry();

                if (name === "open-paren") {
                    current = current === "0"
                        ? "("
                        : current + "(";

                } else {
                    current += ")";
                }

                setStatus("Ready");
                updateDisplay();
                return;
            }

            value = evaluate(current);

            const angle = (value % 360) * Math.PI / 180;

            switch (name) {

                case "sin":
                    value = Math.sin(angle);
                    break;

                case "cos":
                    value = Math.cos(angle);
                    break;

                case "tan":

                    if (Math.abs(Math.cos(angle)) < 1e-12) {
                        throw new Error(
                            "Tangent is undefined at this angle."
                        );
                    }

                    value = Math.tan(angle);
                    break;

                case "log":

                    if (value <= 0) {
                        throw new Error(
                            "Log requires a positive number."
                        );
                    }

                    value = Math.log10(value);
                    break;

                case "ln":

                    if (value <= 0) {
                        throw new Error(
                            "Ln requires a positive number."
                        );
                    }

                    value = Math.log(value);
                    break;

                case "sqrt":

                    if (value < 0) {
                        throw new Error(
                            "Square root requires a non-negative number."
                        );
                    }

                    value = Math.sqrt(value);
                    break;

                case "square":
                    value = value ** 2;
                    break;

                case "cube":
                    value = value ** 3;
                    break;

                case "reciprocal":

                    if (value === 0) {
                        throw new Error("Cannot divide by zero.");
                    }

                    value = 1 / value;
                    break;

                default:
                    return;
            }

            // sin(180°) and cos(90°) are exactly zero, but binary numbers leave a tiny remainder.
            if (["sin", "cos", "tan"].includes(name) && Math.abs(angle) > 1 && Math.abs(value) < 1e-15) {
                value = 0;
            }

            const label = functionLabels[name](formatExpression(current));

            current = formatNumber(value);
            storedExpression = label + " =";
            justCalculated = true;

            setStatus("Scientific function applied");

            updateDisplay();

        } catch (error) {

            setStatus(error.message || "Invalid operation.", true);
        }
    }


    /* ========================================
       11. PERCENTAGE
    ======================================== */

    function applyPercent() {

        try {

            const original = current;

            current = formatNumber(evaluate(current) / 100);

            storedExpression = `(${formatExpression(original)}) ÷ 100 =`;
            justCalculated = true;

            setStatus("Percentage applied");

            updateDisplay();

        } catch (error) {

            setStatus(error.message, true);
        }
    }


    /* ========================================
       12. CHANGE SIGN
    ======================================== */

    // Finds where the last number, or the last group in parentheses, begins.
    function findLastValueStart() {

        if (!current.endsWith(")")) {
            return current.search(/(?:(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|π)$/);
        }

        let depth = 0;

        for (let i = current.length - 1; i >= 0; i--) {

            if (current[i] === ")") depth++;
            if (current[i] === "(") depth--;
            if (depth === 0) return i;
        }

        return -1;
    }

    // Changes the sign of the last value: 5+3 becomes 5+-3.
    // A sign is "-". The subtraction operator is "−".
    function changeSign() {

        const start = findLastValueStart();

        if (current === "0" || start === -1) {
            return;
        }

        const before = current.slice(0, start);
        const value = current.slice(start);

        // Without an operator before the value, the sign would become a subtraction.
        if (/[\d.)π]$/.test(before)) {
            return;
        }

        current = before.endsWith("-")
            ? before.slice(0, -1) + value
            : before + "-" + value;

        if (justCalculated) {
            storedExpression = "";
        }

        updateDisplay();
    }


    /* ========================================
       13. MEMORY FUNCTIONS
    ======================================== */

    function memoryAction(action) {

        try {

            if (action === "memory-clear") {
                memory = emptySum;
            }

            if (action === "memory-recall") {

                const recalled = formatNumber(memory.value);

                // After an operator, memory is the next number of the calculation.
                if (!justCalculated && /[+\-−×÷(]$/.test(current)) {
                    current += recalled;

                } else {
                    current = recalled;
                    storedExpression = "";
                    justCalculated = true;
                }
            }

            if (action === "memory-add") {
                memory = addToSum(memory, evaluate(current));
            }

            if (action === "memory-subtract") {
                memory = addToSum(memory, -evaluate(current));
            }

            const messages = {
                "memory-clear": "Memory cleared",
                "memory-recall": "Memory recalled"
            };

            setStatus(messages[action] || "Memory updated");

            updateDisplay();

        } catch (error) {

            setStatus(error.message, true);
        }
    }


    /* ========================================
       14. RENDER HISTORY
    ======================================== */

    function renderHistory() {

        historyList.replaceChildren();

        emptyHistory.hidden = history.length > 0;
        clearHistoryButton.hidden = history.length === 0;

        history.forEach((item) => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "history-item";

            const equation = document.createElement("span");

            equation.className = "history-equation";
            equation.textContent = formatExpression(item.equation) + " =";

            const result = document.createElement("span");

            result.className = "history-result";
            result.textContent = item.result;

            button.append(equation, result);

            button.addEventListener("click", () => {

                current = item.result;
                storedExpression = formatExpression(item.equation) + " =";

                justCalculated = true;

                setStatus("Loaded from history");

                updateDisplay();
            });

            historyList.appendChild(button);
        });
    }


    /* ========================================
       15. MOBILE VIEW SWITCHING
    ======================================== */

    mobileViewButtons.forEach(button => {

        button.addEventListener("click", () => {

            const selectedView = button.dataset.mobileView;

            const showHistory = selectedView === "history";

            document.body.classList.toggle(
                "mobile-history-active",
                showHistory
            );

            mobileViewButtons.forEach(viewButton => {

                const isActive = viewButton === button;

                viewButton.classList.toggle("active", isActive);

                viewButton.setAttribute(
                    "aria-pressed",
                    String(isActive)
                );
            });

        });

    });


    /* ========================================
       16. NUMBER BUTTON EVENTS
    ======================================== */

    document.querySelectorAll("[data-number]").forEach(button => {

        button.addEventListener("click", () => {
            appendNumber(button.dataset.number);
        });

    });


    /* ========================================
       17. OPERATOR BUTTON EVENTS
    ======================================== */

    document.querySelectorAll("[data-operator]").forEach(button => {

        button.addEventListener("click", () => {
            appendOperator(button.dataset.operator);
        });

    });


    /* ========================================
       18. ACTION BUTTON EVENTS
    ======================================== */

    document.querySelectorAll("[data-action]").forEach(button => {

        button.addEventListener("click", () => {

            const action = button.dataset.action;

            if (action.startsWith("memory-")) {
                memoryAction(action);
                return;
            }

            switch (action) {

                case "clear":
                    clearAll();
                    break;

                case "backspace":
                    backspace();
                    break;

                case "decimal":
                    appendDecimal();
                    break;

                case "equals":
                    calculate();
                    break;

                case "percent":
                    applyPercent();
                    break;

                case "sign":
                    changeSign();
                    break;
            }

        });

    });


    /* ========================================
       19. SCIENTIFIC BUTTON EVENTS
    ======================================== */

    document.querySelectorAll("[data-function]").forEach(button => {

        button.addEventListener("click", () => {
            applyFunction(button.dataset.function);
        });

    });


    /* ========================================
       20. MODE SWITCHING
    ======================================== */

    function isCalculatorMode() {
        return mode === "basic" || mode === "scientific";
    }

    document.querySelectorAll("[data-mode]").forEach(button => {

        button.addEventListener("click", () => {

            mode = button.dataset.mode;

            document.querySelectorAll("[data-mode]").forEach(item => {

                item.classList.toggle(
                    "active",
                    item === button
                );

                item.setAttribute(
                    "aria-pressed",
                    String(item === button)
                );

            });

            calculatorLayout.hidden = !isCalculatorMode();
            converter.hidden = mode !== "converter";
            scientificKeys.hidden = mode !== "scientific";

            modeLabel.textContent = mode === "scientific"
                ? "SCIENTIFIC CALCULATOR"
                : "BASIC CALCULATOR";

        });

    });


    /* ========================================
       21. CLEAR HISTORY
    ======================================== */

    clearHistoryButton.addEventListener("click", () => {

        history = [];

        saveHistory();
        renderHistory();

        setStatus("History cleared");
    });


    /* ========================================
       22. COPY RESULT
    ======================================== */

    document.getElementById("copyResult").addEventListener("click", async () => {

        try {

            await navigator.clipboard.writeText(current);

            setStatus("Result copied");

        } catch (_) {

            setStatus("Copy is unavailable in this browser context.", true);
        }

    });


    /* ========================================
       23. KEYBOARD SUPPORT
    ======================================== */

    // A mouse click does not move the focus to a key, so Enter still calculates afterwards.
    document.querySelector(".app-shell").addEventListener("mousedown", event => {

        if (event.target.closest("button, a")) {
            event.preventDefault();
        }

    });

    document.addEventListener("keydown", event => {

        // In the converter mode, keys belong to the fields.
        if (!isCalculatorMode() || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        // Enter activates a button or link that was reached with the Tab key.
        if (event.key === "Enter" && event.target.closest("button, a")) {
            return;
        }

        if (/^\d$/.test(event.key)) {
            appendNumber(event.key);

        } else if (event.key === ".") {
            appendDecimal();

        } else if (event.key === "+") {
            appendOperator("+");

        } else if (event.key === "-") {
            appendOperator("−");

        } else if (event.key === "*") {
            appendOperator("×");

        } else if (event.key === "/") {

            event.preventDefault();

            appendOperator("÷");

        } else if (event.key === "Enter" || event.key === "=") {

            event.preventDefault();

            calculate();

        } else if (event.key === "Backspace") {

            backspace();

        } else if (event.key === "Escape") {

            clearAll();

        } else if (event.key === "%") {

            applyPercent();

        } else if (event.key === "(") {

            applyFunction("open-paren");

        } else if (event.key === ")") {

            applyFunction("close-paren");
        }

    });


    /* ========================================
       24. THEME INITIALIZATION
    ======================================== */

    try {

        if (
            localStorage.getItem("smartCalculatorTheme") === "light"
        ) {
            document.body.classList.add("light-theme");
        }

    } catch (_) {}


    /* ========================================
       25. INITIALIZE CALCULATOR
    ======================================== */

    renderHistory();
    updateDisplay();

})();
