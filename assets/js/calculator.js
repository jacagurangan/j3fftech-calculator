
(() => {
    "use strict";

    /* ========================================
       1. ELEMENT REFERENCES
    ======================================== */

    const display = document.getElementById("display");
    const expression = document.getElementById("expression");
    const statusMessage = document.getElementById("statusMessage");
    const historyList = document.getElementById("historyList");
    const scientificKeys = document.getElementById("scientificKeys");
    const modeLabel = document.getElementById("modeLabel");
    const memoryIndicator = document.getElementById("memoryIndicator");

    const mobileViewButtons = document.querySelectorAll("[data-mobile-view]");


    /* ========================================
       2. CALCULATOR STATE
    ======================================== */

    let current = "0";
    let storedExpression = "";
    let justCalculated = false;
    let memory = 0;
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

            return Array.isArray(saved) ? saved : [];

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
            setStatus("Browser storage is unavailable.");
        }
    }


    /* ========================================
       4. DISPLAY FUNCTIONS
    ======================================== */

    function setStatus(message) {
        statusMessage.textContent = message;
    }

    function updateDisplay() {
        display.textContent = current;
        expression.textContent = storedExpression;
        memoryIndicator.hidden = memory === 0;
    }

    function formatNumber(number) {
        if (!Number.isFinite(number)) {
            throw new Error("Result is not a finite number.");
        }

        if (Math.abs(number) > 1e15) {
            return number.toExponential(8);
        }

        const rounded = Number(number.toPrecision(12));

        return String(rounded);
    }


    /* ========================================
       5. INPUT FUNCTIONS
    ======================================== */

    function appendNumber(number) {

        if (justCalculated) {
            current = "0";
            storedExpression = "";
            justCalculated = false;
        }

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

        if (justCalculated) {
            current = "0";
            storedExpression = "";
            justCalculated = false;
        }

        const lastNumber = current.split(/[+\-×÷()]/).pop();

        if (!lastNumber.includes(".")) {
            current += ".";
        }

        updateDisplay();
    }

    function appendOperator(operator) {

        if (current === "Error") return;

        if (justCalculated) {
            justCalculated = false;
        }

        if (/[+\-×÷]$/.test(current)) {
            current = current.slice(0, -1) + operator;

        } else {
            current += operator;
        }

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

        if (justCalculated || current === "Error") {
            clearAll();
            return;
        }

        current = current.length > 1
            ? current.slice(0, -1)
            : "0";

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

            let value = multiplyDivide();

            while (
                peek() &&
                (peek().type === "+" || peek().type === "-")
            ) {

                const operator = take().type;

                const right = multiplyDivide();

                value = operator === "+"
                    ? value + right
                    : value - right;
            }

            return value;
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

        try {

            const original = current;

            const result = formatNumber(evaluate(current));

            storedExpression = original + " =";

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

            setStatus(error.message || "Unable to calculate.");
        }
    }


    /* ========================================
       10. SCIENTIFIC FUNCTIONS
    ======================================== */

    function applyFunction(name) {

        try {

            let value;

            if (name === "pi") {

                if (justCalculated) {
                    current = "0";
                    justCalculated = false;
                }

                current = current === "0"
                    ? String(Math.PI)
                    : current + String(Math.PI);

                updateDisplay();
                return;
            }

            if (name === "open-paren" || name === "close-paren") {

                if (justCalculated) {
                    current = "0";
                    justCalculated = false;
                }

                if (name === "open-paren") {
                    current = current === "0"
                        ? "("
                        : current + "(";

                } else {
                    current += ")";
                }

                updateDisplay();
                return;
            }

            value = evaluate(current);

            const angle = value * Math.PI / 180;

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

            storedExpression = name + "(" + current + ")";

            current = formatNumber(value);
            justCalculated = true;

            setStatus("Scientific function applied");

            updateDisplay();

        } catch (error) {

            setStatus(error.message || "Invalid operation.");
        }
    }


    /* ========================================
       11. PERCENTAGE
    ======================================== */

    function applyPercent() {

        try {

            current = formatNumber(evaluate(current) / 100);

            justCalculated = true;

            setStatus("Percentage applied");

            updateDisplay();

        } catch (error) {

            setStatus(error.message);
        }
    }


    /* ========================================
       12. CHANGE SIGN
    ======================================== */

    function changeSign() {

        if (current === "0" || current === "Error") {
            return;
        }

        if (justCalculated) {

            current = formatNumber(-Number(current));

        } else if (current.startsWith("-")) {

            current = current.slice(1);

        } else {

            current = "-" + current;
        }

        updateDisplay();
    }


    /* ========================================
       13. MEMORY FUNCTIONS
    ======================================== */

    function memoryAction(action) {

        try {

            if (action === "memory-clear") {
                memory = 0;
            }

            if (action === "memory-recall") {
                current = formatNumber(memory);
                justCalculated = true;
            }

            if (action === "memory-add") {
                memory += evaluate(current);
            }

            if (action === "memory-subtract") {
                memory -= evaluate(current);
            }

            setStatus(
                action === "memory-clear"
                    ? "Memory cleared"
                    : "Memory updated"
            );

            updateDisplay();

        } catch (error) {

            setStatus(error.message);
        }
    }


    /* ========================================
       14. RENDER HISTORY
    ======================================== */

    function renderHistory() {

        historyList.innerHTML = "";

        if (!history.length) {

            const empty = document.createElement("p");

            empty.className = "empty-history";
            empty.textContent = "Your calculations will appear here.";

            historyList.appendChild(empty);

            return;
        }

        history.forEach((item) => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "history-item";

            const equation = document.createElement("span");

            equation.className = "history-equation";
            equation.textContent = item.equation + " =";

            const result = document.createElement("span");

            result.className = "history-result";
            result.textContent = item.result;

            button.append(equation, result);

            button.addEventListener("click", () => {

                current = item.result;
                storedExpression = item.equation + " =";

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

    document.querySelectorAll(".mode-button").forEach(button => {

        button.addEventListener("click", () => {

            mode = button.dataset.mode;

            document.querySelectorAll(".mode-button").forEach(item => {

                item.classList.toggle(
                    "active",
                    item === button
                );

            });

            scientificKeys.hidden = mode !== "scientific";

            modeLabel.textContent = mode === "scientific"
                ? "SCIENTIFIC CALCULATOR"
                : "BASIC CALCULATOR";

        });

    });


    /* ========================================
       21. CLEAR HISTORY
    ======================================== */

    document.getElementById("clearHistory").addEventListener("click", () => {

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

            setStatus("Copy is unavailable in this browser context.");
        }

    });


    /* ========================================
       23. KEYBOARD SUPPORT
    ======================================== */

    document.addEventListener("keydown", event => {

        if (event.ctrlKey || event.metaKey || event.altKey) {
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
