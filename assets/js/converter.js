(() => {
    "use strict";

    /* ========================================
       SHARED TOOLS
    ======================================== */

    // Measurements and Money use the same number input, display and two-way conversion.

    function parseNumber(text) {

        const normalized = text.trim().replace(/−/g, "-");
        const isGrouped = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(normalized);
        const plain = isGrouped ? normalized.replace(/,/g, "") : normalized;

        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(plain)) {
            throw new Error("Enter a number such as 1250.5");
        }

        return Number(plain);
    }

    // Calculations keep full precision. Only the display is rounded:
    // to the given decimals from 1 upward, and to 6 digits below 1. Without decimals, nothing is rounded away.
    function formatNumber(number, decimals) {

        if (!Number.isFinite(number)) {
            throw new Error("This number is too large to convert.");
        }

        // Removes the sign of zero, and the last digits that calculations cannot keep exact.
        number = Number.isInteger(number) ? number + 0 : Number(number.toPrecision(15));

        const size = Math.abs(number);
        const digits = decimals === undefined ? 15 : 6;

        if (size >= 1e21 || (size > 0 && size < 1e-6)) {
            return String(Number(number.toPrecision(digits)));
        }

        return number.toLocaleString("en-US", size >= 1 && decimals !== undefined
            ? { maximumFractionDigits: decimals }
            : { maximumSignificantDigits: digits });
    }

    async function copyText(text) {
        try {

            await navigator.clipboard.writeText(text);

            return `Copied ${text}`;

        } catch (_) {

            return "Copy is unavailable in this browser context.";
        }
    }

    // Connects two number fields. The field typed in last keeps its number, and the other one shows the result.
    // convert(value, isReverse) returns the result, or null while no rate is available. Its errors are shown.
    // symbols() returns the symbols of the upper and the lower field.
    function connectFields({ id, copyId, clearId, decimals, convert, symbols }) {

        const upper = document.getElementById(`${id}ValueFrom`);
        const lower = document.getElementById(`${id}ValueTo`);
        const status = document.getElementById(`${id}Status`);
        const copyButton = document.getElementById(copyId);

        let source = upper;

        const getOutput = () => source === upper ? lower : upper;
        const removeSeparators = text => text.replace(/,/g, "");

        // A result stays hidden from view, because the field shows it. Screen readers still announce it.
        function setStatus(message, { isError = false, isVisible = true } = {}) {
            status.textContent = message;
            status.classList.toggle("is-error", isError);
            status.classList.toggle("visually-hidden", !isVisible);
            source.setAttribute("aria-invalid", String(isError));
            getOutput().setAttribute("aria-invalid", "false");
        }

        function showResult(text) {

            const output = getOutput();

            // Separators would disturb typing.
            output.value = document.activeElement === output ? removeSeparators(text) : text;
            copyButton.disabled = text === "";
        }

        function update() {

            try {

                const isReverse = source === lower;
                const value = source.value.trim() === "" ? null : parseNumber(source.value);
                const result = value === null ? null : convert(value, isReverse);

                if (result === null) {
                    showResult("");
                    setStatus("", { isVisible: false });
                    return;
                }

                const shown = formatNumber(result, decimals);
                const [from, to] = isReverse ? symbols().reverse() : symbols();
                const output = getOutput();

                showResult(shown);

                // A number that is too long for its field is also written below.
                setStatus(`${formatNumber(value)} ${from} = ${shown} ${to}`,
                    { isVisible: output.scrollWidth > output.clientWidth });

            } catch (error) {
                showResult("");
                setStatus(error.message, { isError: true });
            }
        }

        [upper, lower].forEach(field => {

            field.addEventListener("input", () => {
                source = field;
                update();
            });

            field.addEventListener("focus", () => {
                // Typed text is never changed. Removing the comma of "1,5" would turn it into 15.
                if (field === getOutput()) field.value = removeSeparators(field.value);
            });

            field.addEventListener("blur", update);
        });

        document.getElementById(clearId).addEventListener("click", () => {

            source = upper;
            upper.value = "";
            update();
            upper.focus();
        });

        copyButton.addEventListener("click", async () => {
            setStatus(await copyText(removeSeparators(getOutput().value)));
        });

        return { upper, lower, update };
    }

    // Shows the value of one source unit, such as "1 Hour = 60 Minutes".
    function showRate(id, from, value, to) {
        document.getElementById(`${id}RateFrom`).textContent = from;
        document.getElementById(`${id}RateTo`).textContent = `${value} ${to}`.trim();
    }

    window.ConverterTools = Object.freeze({ formatNumber, connectFields, showRate });


    /* ========================================
       1. UNITS
    ======================================== */

    // A factor is the size of one unit in the base unit of its category.
    // Factors are the exact international definitions. Temperature uses formulas instead.
    // Each unit: [id, name, symbol, factor]

    const categories = {
        length: {
            name: "Length and distance",
            from: "km",
            to: "mi",
            groups: {
                "Metric": [
                    ["mm", "Millimeters", "mm", 0.001],
                    ["cm", "Centimeters", "cm", 0.01],
                    ["m", "Meters", "m", 1],
                    ["km", "Kilometers", "km", 1000]
                ],
                "US and Imperial": [
                    ["in", "Inches", "in", 0.0254],
                    ["ft", "Feet", "ft", 0.3048],
                    ["yd", "Yards", "yd", 0.9144],
                    ["mi", "Miles", "mi", 1609.344]
                ],
                "Navigation": [
                    ["nmi", "Nautical miles", "nmi", 1852]
                ]
            }
        },
        mass: {
            name: "Weight and mass",
            from: "kg",
            to: "lb",
            note: "A US ton is 2,000 pounds. An Imperial ton is 2,240 pounds. A metric ton is 1,000 kilograms.",
            groups: {
                "Metric": [
                    ["mg", "Milligrams", "mg", 0.001],
                    ["g", "Grams", "g", 1],
                    ["kg", "Kilograms", "kg", 1000],
                    ["t", "Metric tons", "t", 1000000]
                ],
                "US and Imperial": [
                    ["oz", "Ounces", "oz", 28.349523125],
                    ["lb", "Pounds", "lb", 453.59237],
                    ["st", "Stones", "st", 6350.29318],
                    ["us-ton", "US tons (short)", "US ton", 907184.74],
                    ["imp-ton", "Imperial tons (long)", "Imp ton", 1016046.9088]
                ]
            }
        },
        temperature: {
            name: "Temperature",
            from: "c",
            to: "f",
            note: "Temperature scales start at different points, so the value above is only valid for 1 degree.",
            groups: {
                "Temperature": [
                    ["c", "Celsius", "°C"],
                    ["f", "Fahrenheit", "°F"],
                    ["k", "Kelvin", "K"]
                ]
            }
        },
        area: {
            name: "Area",
            from: "m2",
            to: "ft2",
            groups: {
                "Metric": [
                    ["cm2", "Square centimeters", "cm²", 0.0001],
                    ["m2", "Square meters", "m²", 1],
                    ["ha", "Hectares", "ha", 10000],
                    ["km2", "Square kilometers", "km²", 1000000]
                ],
                "US and Imperial": [
                    ["in2", "Square inches", "in²", 0.00064516],
                    ["ft2", "Square feet", "ft²", 0.09290304],
                    ["yd2", "Square yards", "yd²", 0.83612736],
                    ["ac", "Acres", "ac", 4046.8564224],
                    ["mi2", "Square miles", "mi²", 2589988.110336]
                ]
            }
        },
        volume: {
            name: "Volume",
            from: "l",
            to: "us-gal",
            note: "US and Imperial units with the same name have different sizes. An Imperial gallon is about 20% larger than a US gallon.",
            groups: {
                "Metric": [
                    ["ml", "Milliliters", "mL", 1],
                    ["l", "Liters", "L", 1000],
                    ["m3", "Cubic meters", "m³", 1000000]
                ],
                "US": [
                    ["us-tsp", "US teaspoons", "US tsp", 4.92892159375],
                    ["us-tbsp", "US tablespoons", "US tbsp", 14.78676478125],
                    ["us-floz", "US fluid ounces", "US fl oz", 29.5735295625],
                    ["us-cup", "US cups", "US cup", 236.5882365],
                    ["us-pt", "US pints", "US pt", 473.176473],
                    ["us-qt", "US quarts", "US qt", 946.352946],
                    ["us-gal", "US gallons", "US gal", 3785.411784]
                ],
                "Imperial": [
                    ["imp-floz", "Imperial fluid ounces", "Imp fl oz", 28.4130625],
                    ["imp-pt", "Imperial pints", "Imp pt", 568.26125],
                    ["imp-qt", "Imperial quarts", "Imp qt", 1136.5225],
                    ["imp-gal", "Imperial gallons", "Imp gal", 4546.09]
                ],
                "Cubic": [
                    ["in3", "Cubic inches", "in³", 16.387064],
                    ["ft3", "Cubic feet", "ft³", 28316.846592]
                ]
            }
        },
        speed: {
            name: "Speed",
            from: "kmh",
            to: "mph",
            groups: {
                "Metric": [
                    ["ms", "Meters per second", "m/s", 3600],
                    ["kmh", "Kilometers per hour", "km/h", 1000]
                ],
                "US and Imperial": [
                    ["fts", "Feet per second", "ft/s", 1097.28],
                    ["mph", "Miles per hour", "mph", 1609.344]
                ],
                "Navigation": [
                    ["kn", "Knots", "kn", 1852]
                ]
            }
        },
        time: {
            name: "Time",
            from: "h",
            to: "min",
            note: "A year is counted as 365 days.",
            groups: {
                "Time": [
                    ["ms", "Milliseconds", "ms", 0.001],
                    ["s", "Seconds", "s", 1],
                    ["min", "Minutes", "min", 60],
                    ["h", "Hours", "h", 3600],
                    ["d", "Days", "d", 86400],
                    ["wk", "Weeks", "wk", 604800],
                    ["yr", "Years (365 days)", "yr", 31536000]
                ]
            }
        },
        storage: {
            name: "Digital storage",
            from: "gb",
            to: "gib",
            note: "Decimal units count in steps of 1,000 (1 kB = 1,000 bytes). Binary units count in steps of 1,024 (1 KiB = 1,024 bytes).",
            groups: {
                "Basic": [
                    ["bit", "Bits", "bit", 0.125],
                    ["byte", "Bytes", "B", 1]
                ],
                "Decimal (1,000)": [
                    ["kb", "Kilobytes", "kB", 1e3],
                    ["mb", "Megabytes", "MB", 1e6],
                    ["gb", "Gigabytes", "GB", 1e9],
                    ["tb", "Terabytes", "TB", 1e12],
                    ["pb", "Petabytes", "PB", 1e15]
                ],
                "Binary (1,024)": [
                    ["kib", "Kibibytes", "KiB", 1024],
                    ["mib", "Mebibytes", "MiB", 1024 ** 2],
                    ["gib", "Gibibytes", "GiB", 1024 ** 3],
                    ["tib", "Tebibytes", "TiB", 1024 ** 4],
                    ["pib", "Pebibytes", "PiB", 1024 ** 5]
                ]
            }
        }
    };


    /* ========================================
       2. CONVERSION
    ======================================== */

    const toCelsius = {
        c: value => value,
        f: value => (value - 32) * 5 / 9,
        k: value => value - 273.15
    };

    const fromCelsius = {
        c: value => value,
        f: value => value * 9 / 5 + 32,
        k: value => value + 273.15
    };

    // Absolute zero in each unit.
    const lowestTemperature = { c: -273.15, f: -459.67, k: 0 };

    function convertTemperature(value, from, to) {

        if (value < lowestTemperature[from]) {
            throw new Error("This is below absolute zero, the lowest possible temperature.");
        }

        if (from === to) return value;

        // Rounding removes the tiny remainders of the additions, such as 5.7e-14.
        return Number(fromCelsius[to](toCelsius[from](value)).toFixed(9));
    }

    function convert(value, categoryId, from, to) {

        if (categoryId === "temperature") {
            return convertTemperature(value, from.id, to.id);
        }

        if (value < 0) {
            throw new Error("Enter zero or a positive number for this measurement.");
        }

        if (from.id === to.id) return value;

        return value * from.factor / to.factor;
    }


    /* ========================================
       3. DISPLAY
    ======================================== */

    const categorySelect = document.getElementById("converterCategory");
    const fromSelect = document.getElementById("converterFrom");
    const toSelect = document.getElementById("converterTo");
    const note = document.getElementById("converterNote");

    const fields = connectFields({
        id: "converter",
        copyId: "copyConversion",
        clearId: "clearConversion",
        decimals: 4,
        symbols: () => [findUnit(fromSelect.value).symbol, findUnit(toSelect.value).symbol],
        convert: (value, isReverse) => {

            const from = findUnit(fromSelect.value);
            const to = findUnit(toSelect.value);

            return isReverse
                ? convert(value, categorySelect.value, to, from)
                : convert(value, categorySelect.value, from, to);
        }
    });

    function findUnit(unitId) {

        const units = Object.values(categories[categorySelect.value].groups).flat();
        const [id, name, symbol, factor] = units.find(unit => unit[0] === unitId);

        return { id, name, symbol, factor };
    }

    // "Square feet" becomes "Square foot", and "Miles per hour" becomes "Mile per hour".
    function getSingular(name) {

        if (categorySelect.value === "temperature") return name;

        return name
            .replace(/feet/i, word => word[0] + "oot")
            .replace(/inches/i, word => word.slice(0, -2))
            .replace(/([a-z])s\b/, "$1");
    }

    function updateAll() {

        const from = findUnit(fromSelect.value);
        const to = findUnit(toSelect.value);
        const rate = convert(1, categorySelect.value, from, to);

        showRate("converter", `1 ${getSingular(from.name)} =`, formatNumber(rate, 6),
            rate === 1 ? getSingular(to.name) : to.name);

        fields.update();
    }

    function fillUnits(select, groups) {

        select.replaceChildren(...Object.entries(groups).map(([label, units]) => {

            const group = document.createElement("optgroup");

            group.label = label;
            group.append(...units.map(([id, name, symbol]) => new Option(`${name} (${symbol})`, id)));

            return group;
        }));
    }

    function selectCategory() {

        const category = categories[categorySelect.value];

        fillUnits(fromSelect, category.groups);
        fillUnits(toSelect, category.groups);

        fromSelect.value = category.from;
        toSelect.value = category.to;

        note.textContent = category.note || "";
        note.hidden = !category.note;

        // The number keyboard of some phones has no minus key, and only temperatures can be negative.
        fields.upper.inputMode = categorySelect.value === "temperature" ? "text" : "decimal";
        fields.lower.inputMode = fields.upper.inputMode;

        updateAll();
    }


    /* ========================================
       4. EVENTS
    ======================================== */

    const typeButtons = document.querySelectorAll("[data-converter]");

    typeButtons.forEach(button => {

        button.addEventListener("click", () => {

            typeButtons.forEach(item => {

                const isSelected = item === button;

                item.classList.toggle("active", isSelected);
                item.setAttribute("aria-pressed", String(isSelected));
                document.getElementById(item.dataset.converter).hidden = !isSelected;
            });
        });
    });

    categorySelect.addEventListener("change", selectCategory);
    fromSelect.addEventListener("change", updateAll);
    toSelect.addEventListener("change", updateAll);

    document.getElementById("swapUnits").addEventListener("click", () => {

        [fromSelect.value, toSelect.value] = [toSelect.value, fromSelect.value];

        updateAll();
    });


    /* ========================================
       5. INITIALIZE CONVERTER
    ======================================== */

    categorySelect.append(
        ...Object.entries(categories).map(([id, category]) => new Option(category.name, id))
    );

    selectCategory();

})();
