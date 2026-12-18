<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <meta name="description"
        content="J3FFTECH Smart Calculator - a responsive calculator with scientific functions and calculation history.">

    <title>Smart Calculator | J3FFTECH</title>

    <link rel="icon" type="image/png" href="assets/images/favicon.png">
    <link rel="apple-touch-icon" href="assets/images/favicon.png">

    <link rel="stylesheet" href="assets/css/style.css">
</head>

<body>

    <main class="app-shell">

        <!-- HEADER -->
        <header class="topbar">

            <div class="brand-section">
                <a class="brand" href="index.php" aria-label="J3FFTECH home">
                    <img src="assets/images/horizontal_logo_noBG.png" alt="J3FFTECH" class="brand-logo">
                </a>

                <div class="brand-title">
                    <h1>Smart <span class="accent">Calculator</span></h1>
                </div>
            </div>

            <div class="mode-switch" role="group" aria-label="Calculator mode">
                <button class="mode-button active" data-mode="basic" type="button">Basic</button>
                <button class="mode-button" data-mode="scientific" type="button">Scientific</button>
            </div>

        </header>


        <!-- PAGE HEADING -->
        <section class="page-heading"></section>


        <!-- CALCULATOR AND HISTORY -->
        <section class="calculator-layout">

            <!-- CALCULATOR -->
            <section class="calculator-card" aria-label="Calculator">

                <!-- DISPLAY -->
                <div class="display-panel">

                    <div class="display-topline">
                        <span id="modeLabel">BASIC CALCULATOR</span>
                        <span id="memoryIndicator" class="memory-indicator" hidden>M</span>
                    </div>

                    <div id="expression" class="expression" aria-live="polite"></div>

                    <div id="display" class="display" aria-live="polite" aria-label="Calculator display">0</div>

                    <div id="statusMessage" class="status-message" aria-live="polite">
                        Ready
                    </div>

                </div>


                <!-- MOBILE NAVIGATION -->
                <div class="mobile-view-switch">

                    <button class="mobile-view-button active" data-mobile-view="calculator" type="button"
                        aria-label="Calculator view" title="Calculator">

                        ▦

                    </button>

                    <button class="mobile-view-button" data-mobile-view="history" type="button"
                        aria-label="History view" title="History">

                        ◷

                    </button>

                </div>


                <!-- MEMORY BUTTONS -->
                <div class="memory-row">

                    <button class="key key-small" data-action="memory-clear" type="button">MC</button>
                    <button class="key key-small" data-action="memory-recall" type="button">MR</button>
                    <button class="key key-small" data-action="memory-add" type="button">M+</button>
                    <button class="key key-small" data-action="memory-subtract" type="button">M−</button>

                </div>


                <!-- SCIENTIFIC BUTTONS -->
                <div class="scientific-keys" id="scientificKeys" hidden>

                    <button class="key key-function" data-function="sin" type="button">sin</button>
                    <button class="key key-function" data-function="cos" type="button">cos</button>
                    <button class="key key-function" data-function="tan" type="button">tan</button>
                    <button class="key key-function" data-function="log" type="button">log</button>
                    <button class="key key-function" data-function="ln" type="button">ln</button>
                    <button class="key key-function" data-function="sqrt" type="button">√</button>

                    <button class="key key-function" data-function="square" type="button">x²</button>
                    <button class="key key-function" data-function="cube" type="button">x³</button>
                    <button class="key key-function" data-function="reciprocal" type="button">1/x</button>
                    <button class="key key-function" data-function="pi" type="button">π</button>
                    <button class="key key-function" data-function="open-paren" type="button">(</button>
                    <button class="key key-function" data-function="close-paren" type="button">)</button>

                </div>


                <!-- KEYPAD -->
                <div class="keypad">

                    <button class="key key-utility" data-action="clear" type="button">AC</button>
                    <button class="key key-utility" data-action="backspace" type="button">⌫</button>
                    <button class="key key-utility" data-action="percent" type="button">%</button>
                    <button class="key key-operator" data-operator="÷" type="button">÷</button>

                    <button class="key" data-number="7" type="button">7</button>
                    <button class="key" data-number="8" type="button">8</button>
                    <button class="key" data-number="9" type="button">9</button>
                    <button class="key key-operator" data-operator="×" type="button">×</button>

                    <button class="key" data-number="4" type="button">4</button>
                    <button class="key" data-number="5" type="button">5</button>
                    <button class="key" data-number="6" type="button">6</button>
                    <button class="key key-operator" data-operator="−" type="button">−</button>

                    <button class="key" data-number="1" type="button">1</button>
                    <button class="key" data-number="2" type="button">2</button>
                    <button class="key" data-number="3" type="button">3</button>
                    <button class="key key-operator" data-operator="+" type="button">+</button>

                    <button class="key key-utility" data-action="sign" type="button">+/−</button>
                    <button class="key" data-number="0" type="button">0</button>
                    <button class="key" data-action="decimal" type="button">.</button>
                    <button class="key key-equals" data-action="equals" type="button">=</button>

                </div>


                <!-- CALCULATOR FOOTER -->
                <div class="calculator-footer">

                    <span><kbd>Enter</kbd> calculate</span>
                    <span><kbd>Esc</kbd> clear</span>

                    <button class="text-button" id="copyResult" type="button">
                        Copy result
                    </button>

                </div>

            </section>


            <!-- HISTORY -->
            <aside class="history-card">

                <div class="history-heading">

                    <div>
                        <p class="eyebrow">YOUR RECENT WORK</p>
                        <h2>History</h2>
                    </div>

                    <button class="text-button danger-text" id="clearHistory" type="button">
                        Clear
                    </button>

                </div>

                <div id="historyList" class="history-list">

                    <p class="empty-history">
                        Your calculations will appear here.
                    </p>

                </div>

                <p class="history-note">
                    History is saved in this browser on this device.
                </p>

            </aside>

        </section>


        <!-- FOOTER -->
        <footer class="footer">

            <span>
                Developed by:
                <a href="https://www.j3fftech.com" target="_self">
                    www.j3fftech.com
                </a>
            </span>

            <span>© 2026 Smart Calculator. All rights reserved.</span>

        </footer>

    </main>

    <script src="assets/js/calculator.js"></script>

</body>

</html>