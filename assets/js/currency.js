(() => {
    "use strict";

    const { formatNumber, connectFields, showRate } = window.ConverterTools;

    const RATES_URL = "https://open.er-api.com/v6/latest/USD";
    const CACHE_KEY = "smartCalculatorRates";
    const MINUTE = 60 * 1000;
    const REQUEST_TIMEOUT = 15 * 1000;
    const RETRY_DELAY = 5 * MINUTE;

    // The service asks for a pause of 20 minutes after too many requests.
    const RATE_LIMIT_DELAY = 20 * MINUTE;

    // When the service publishes later than planned, ask again at most once an hour.
    const LATE_UPDATE_DELAY = 60 * MINUTE;

    // The service publishes daily. Times far outside that schedule are refused.
    const DAY = 24 * 60 * MINUTE;
    const LONGEST_SCHEDULE = 7 * DAY;

    // Names that some browsers do not know, because these codes are new or not in the ISO list.
    const extraNames = {
        CLF: "Chilean Unit of Account (UF)",
        CNH: "Chinese Yuan (offshore)",
        FOK: "Faroese Króna",
        GGP: "Guernsey Pound",
        IMP: "Isle of Man Pound",
        JEP: "Jersey Pound",
        KID: "Kiribati Dollar",
        SLE: "Sierra Leonean Leone",
        TVD: "Tuvaluan Dollar",
        XCG: "Caribbean Guilder",
        ZWG: "Zimbabwe Gold"
    };

    const converter = document.getElementById("converter");
    const money = document.getElementById("money");
    const ratesStatus = document.getElementById("ratesStatus");


    /* ========================================
       1. EXCHANGE RATES
    ======================================== */

    // saved: { updated, next, fetched, rates }. Times are in milliseconds. Rates are units for one US dollar.
    let saved = readCache();
    let isActive = false;
    let isLoading = false;
    let isFromCache = true;
    let failure = "";
    let isRateLimited = false;
    let retryAt = 0;
    let timer;

    // Accepts only complete data with real numbers. Everything else is refused.
    function checkRates(data) {

        const times = [data?.updated, data?.next, data?.fetched];
        const entries = Object.entries(data?.rates ?? {});

        const isValid = times.every(time => Number.isFinite(time) && time > 0) &&
            data.next > data.updated &&
            data.next - data.updated <= LONGEST_SCHEDULE &&
            data.updated <= Date.now() + DAY &&
            data.rates.USD === 1 &&
            entries.length > 1 &&
            entries.every(([code, rate]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && rate > 0);

        if (!isValid) {
            throw new Error("Invalid exchange rates.");
        }

        return data;
    }

    function readCache() {
        try {
            return checkRates(JSON.parse(localStorage.getItem(CACHE_KEY)));

        } catch (_) {
            return null;
        }
    }

    function writeCache() {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(saved));

        } catch (_) {
            // Without browser storage, the rates stay available until the page is closed.
        }
    }

    function isOutdated() {
        return Date.now() >= saved.next;
    }

    function wasJustFetched() {
        const age = Date.now() - saved.fetched;

        return age >= 0 && age < LATE_UPDATE_DELAY;
    }

    function isRefreshDue() {
        return !saved || (isOutdated() && !wasJustFetched());
    }

    async function requestRates() {

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

        try {

            const response = await fetch(RATES_URL, {
                credentials: "omit",
                referrerPolicy: "no-referrer",
                signal: controller.signal
            });

            isRateLimited = response.status === 429;

            if (!response.ok) {
                throw new Error("The exchange rate service did not answer.");
            }

            const answer = await response.json();

            if (answer?.result !== "success" || answer.base_code !== "USD") {
                throw new Error("Unexpected answer from the exchange rate service.");
            }

            return checkRates({
                updated: answer.time_last_update_unix * 1000,
                next: answer.time_next_update_unix * 1000,
                fetched: Date.now(),
                rates: answer.rates
            });

        } finally {
            clearTimeout(timeout);
        }
    }

    // Loads all rates in one request, and only when new ones are due.
    async function refreshRates() {

        if (!isActive || isLoading || !isRefreshDue() || Date.now() < retryAt) {
            scheduleRefresh();
            updateAll();
            return;
        }

        isLoading = true;
        isRateLimited = false;
        failure = "";
        updateAll();

        try {

            saved = await requestRates();
            isFromCache = false;
            writeCache();

        } catch (_) {

            failure = navigator.onLine === false
                ? "You are offline."
                : "New rates could not be loaded.";

            retryAt = Date.now() + (isRateLimited ? RATE_LIMIT_DELAY : RETRY_DELAY);
        }

        isLoading = false;
        scheduleRefresh();
        updateAll();
    }

    function scheduleRefresh() {

        clearTimeout(timer);

        if (!isActive || isLoading) return;

        const nextUpdate = saved ? Math.max(saved.next, isOutdated() ? saved.fetched + LATE_UPDATE_DELAY : 0) : 0;
        const delay = Math.max(nextUpdate, retryAt) - Date.now();

        // Long timers are split, because browsers limit them and pause them in the background.
        timer = setTimeout(refreshRates, Math.min(Math.max(delay, MINUTE), LATE_UPDATE_DELAY));
    }


    /* ========================================
       2. CURRENCY NAMES AND FLAGS
    ======================================== */

    const displayNames = typeof Intl.DisplayNames === "function"
        ? new Intl.DisplayNames(["en"], { type: "currency", fallback: "none" })
        : null;

    // Windows has no flag symbols and would show two letters instead. Flags are left out there.
    const canShowFlags = (() => {

        const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

        if (!context) return false;

        context.font = "20px sans-serif";
        context.fillText("🇰🇷", 0, 20);

        const { data } = context.getImageData(0, 0, 40, 30);

        return data.some((value, index) => index % 4 === 0 && Math.abs(value - data[index + 2]) > 40);
    })();

    function getName(code) {
        return extraNames[code] ?? displayNames?.of(code) ?? code;
    }

    // The first two letters of most currency codes are the country. Codes with X belong to several countries.
    function getFlag(code) {

        if (!canShowFlags || code.startsWith("X") || code === "ANG") return "";

        const letters = [...code.slice(0, 2)].map(letter => 0x1F1E6 + letter.charCodeAt(0) - 65);

        return String.fromCodePoint(...letters) + " ";
    }

    function getLabel(code) {
        return `${getFlag(code)}${code} – ${getName(code)}`;
    }


    /* ========================================
       3. SEARCHABLE CURRENCY LIST
    ======================================== */

    function createPicker(id, code) {

        const input = document.getElementById(id);
        const list = document.getElementById(`${id}List`);

        let matches = [];
        let activeIndex = -1;

        function setActive(index) {

            activeIndex = index;

            [...list.children].forEach((item, position) => {
                item.classList.toggle("active", position === index);
            });

            const item = matches.length ? list.children[index] : null;

            if (!item) {
                input.removeAttribute("aria-activedescendant");
                return;
            }

            input.setAttribute("aria-activedescendant", item.id);

            // Moves only the list. The page stays where it is.
            if (item.offsetTop < list.scrollTop) {
                list.scrollTop = item.offsetTop;

            } else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
                list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
            }
        }

        function open(search) {

            if (!saved) return;

            const words = search.toLowerCase().split(/\s+/).filter(Boolean);

            matches = Object.keys(saved.rates)
                .filter(item => {
                    const text = `${item} ${getName(item)}`.toLowerCase();
                    return words.every(word => text.includes(word));
                })
                .sort((first, second) => first.localeCompare(second));

            // An exact code comes first.
            const exact = matches.indexOf(search.trim().toUpperCase());
            if (exact > 0) matches.unshift(...matches.splice(exact, 1));

            list.replaceChildren(...matches.map(item => {

                const option = document.createElement("li");

                option.id = `${id}-${item}`;
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", String(item === code));
                option.dataset.code = item;
                option.textContent = getLabel(item);

                return option;
            }));

            if (!matches.length) {

                const empty = document.createElement("li");

                empty.className = "picker-empty";
                empty.setAttribute("role", "option");
                empty.setAttribute("aria-disabled", "true");
                empty.textContent = "No currency found";

                list.append(empty);
            }

            list.hidden = false;
            input.setAttribute("aria-expanded", "true");

            setActive(search ? 0 : Math.max(matches.indexOf(code), 0));
        }

        function close() {
            list.hidden = true;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
            input.value = getLabel(code);
            selectText();
        }

        // The next typed letter then starts a new search instead of extending the name.
        function selectText() {
            if (document.activeElement === input) input.select();
        }

        function select(newCode) {
            code = newCode;
            close();
            updateConversion();
        }

        input.addEventListener("focus", () => {
            open("");
            input.select();
        });

        input.addEventListener("click", () => {
            if (list.hidden) {
                open("");
                input.select();
            }
        });

        input.addEventListener("input", () => open(input.value));
        input.addEventListener("blur", close);

        input.addEventListener("keydown", event => {

            if (event.key === "ArrowDown" || event.key === "ArrowUp") {

                event.preventDefault();

                if (list.hidden) {
                    open("");
                    selectText();

                } else if (matches.length) {
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    setActive((activeIndex + step + matches.length) % matches.length);
                }

            } else if (event.key === "Enter" && !list.hidden) {

                event.preventDefault();

                if (matches.length) select(matches[activeIndex]);

            } else if (event.key === "Escape" && !list.hidden) {

                event.preventDefault();
                close();
            }
        });

        // Pressing the list keeps the focus in the field, so the list stays open until the choice is made.
        list.addEventListener("mousedown", event => event.preventDefault());

        list.addEventListener("click", event => {

            const option = event.target.closest("[data-code]");

            if (option) select(option.dataset.code);
        });

        close();

        return {
            get code() { return code; },
            select,
            setEnabled(isEnabled) { input.disabled = !isEnabled; }
        };
    }


    /* ========================================
       4. DISPLAY
    ======================================== */

    const from = createPicker("currencyFrom", "KRW");
    const to = createPicker("currencyTo", "PHP");

    // Both rates are for one US dollar, so their ratio converts between any two currencies.
    function getRate(fromCode, toCode) {

        if (fromCode === toCode) return 1;

        const rate = saved.rates[toCode] / saved.rates[fromCode];

        if (!Number.isFinite(rate)) {
            throw new Error("There is no rate for this currency at the moment.");
        }

        return rate;
    }

    const fields = connectFields({
        id: "currency",
        copyId: "copyCurrency",
        clearId: "clearCurrency",
        decimals: 2,
        symbols: () => [from.code, to.code],
        convert: (amount, isReverse) => {

            if (!saved) return null;

            if (amount < 0) {
                throw new Error("Enter zero or a positive amount.");
            }

            return amount * (isReverse ? getRate(to.code, from.code) : getRate(from.code, to.code));
        }
    });

    function updateConversion() {

        let rate = "–";

        try {
            if (saved) rate = formatNumber(getRate(from.code, to.code), 4);

        } catch (_) {
            // The message below the fields explains the missing rate.
        }

        showRate("currency", `1 ${getName(from.code)} =`, rate, getName(to.code));

        fields.update();
    }

    function updateRatesStatus() {

        ratesStatus.classList.toggle("is-warning", saved ? isOutdated() : failure !== "");

        if (!saved) {

            ratesStatus.textContent = failure
                ? `${failure} No saved rates are available yet. Trying again automatically.`
                : "Loading exchange rates…";

            return;
        }

        const time = new Date(saved.updated).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
        let state = isFromCache ? "Saved rates, still current." : "Current rates.";

        if (isOutdated()) {

            state = isLoading ? "Outdated saved rates. Loading new rates…"
                : failure ? `Outdated saved rates. ${failure}`
                : "Outdated rates. The service has not published newer rates yet.";
        }

        ratesStatus.textContent = `${state} Last updated: ${time}, your local time.`;
    }

    function updateAll() {
        from.setEnabled(saved !== null);
        to.setEnabled(saved !== null);

        updateRatesStatus();
        updateConversion();
    }


    /* ========================================
       5. EVENTS
    ======================================== */

    document.getElementById("swapCurrencies").addEventListener("click", () => {

        const previous = from.code;

        from.select(to.code);
        to.select(previous);
    });

    // No request is sent before the visitor opens Money. The other scripts have already changed the view.
    document.querySelectorAll("[data-mode], [data-converter]").forEach(button => {

        button.addEventListener("click", () => {
            isActive = !converter.hidden && !money.hidden;
            refreshRates();
        });
    });

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshRates();
    });

    window.addEventListener("online", () => {
        if (!isRateLimited) retryAt = 0;
        refreshRates();
    });

    updateAll();

})();
