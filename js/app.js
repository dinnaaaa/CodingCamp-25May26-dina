// js/app.js — Expense & Budget Visualizer application logic

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** @type {string[]} */
const VALID_CATEGORIES = ["Food", "Transport", "Fun"];

const MAX_AMOUNT = 999_999_999.99;
const MAX_NAME_LENGTH = 100;

// ---------------------------------------------------------------------------
// Utility: formatCurrency(n)
// ---------------------------------------------------------------------------

/**
 * Returns a locale-formatted currency string with the local currency symbol
 * and exactly 2 decimal places.
 *
 * formatCurrency(0)      → e.g. "$0.00"
 * formatCurrency(1234.5) → e.g. "$1,234.50"
 *
 * Works as a file:// URL with no build step (uses browser Intl API).
 *
 * @param {number} n
 * @returns {string}
 */
function formatCurrency(n) {
  // Treat non-finite / NaN as 0
  const value = (typeof n === "number" && isFinite(n)) ? n : 0;

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: getCurrencyCode(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Resolves the user's local currency code from the browser locale.
 * Falls back to "USD" if the locale cannot be resolved.
 *
 * @returns {string}
 */
function getCurrencyCode() {
  try {
    // Attempt to derive currency from the browser's locale
    const locale = navigator.language || "en-US";
    // Use Intl.NumberFormat to detect the currency for the locale region
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "USD", // placeholder — we only want the resolved locale
    }).resolvedOptions();
    // Map common locale regions to their currencies
    const region = locale.split("-")[1] || locale.toUpperCase();
    const regionCurrencyMap = {
      US: "USD", GB: "GBP", EU: "EUR", DE: "EUR", FR: "EUR", IT: "EUR",
      ES: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", PT: "EUR", FI: "EUR",
      IE: "EUR", GR: "EUR", LU: "EUR", MT: "EUR", CY: "EUR", SK: "EUR",
      SI: "EUR", EE: "EUR", LV: "EUR", LT: "EUR", JP: "JPY", CN: "CNY",
      AU: "AUD", CA: "CAD", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK",
      NZ: "NZD", SG: "SGD", HK: "HKD", KR: "KRW", IN: "INR", BR: "BRL",
      MX: "MXN", ZA: "ZAR", RU: "RUB", TR: "TRY", PL: "PLN", CZ: "CZK",
      HU: "HUF", RO: "RON", HR: "HRK", BG: "BGN",
    };
    return regionCurrencyMap[region] || "USD";
  } catch (_) {
    return "USD";
  }
}

// ---------------------------------------------------------------------------
// Utility: validateForm(data)
// ---------------------------------------------------------------------------

/**
 * @typedef {Object} FieldError
 * @property {"name"|"amount"|"category"} field
 * @property {string} message
 */

/**
 * Validates raw form data before creating a transaction.
 *
 * Rules:
 *  - name: non-empty after trim; max 100 characters
 *  - amount: parseable as a finite number; > 0; ≤ 999,999,999.99
 *  - category: must be one of ["Food", "Transport", "Fun"]
 *
 * @param {{ name: string, amount: string|number, category: string }} data
 * @returns {{ valid: boolean, errors: FieldError[] }}
 */
function validateForm(data) {
  /** @type {FieldError[]} */
  const errors = [];

  // --- name ---
  const name = (typeof data.name === "string" ? data.name : String(data.name ?? "")).trim();
  if (name.length === 0) {
    errors.push({ field: "name", message: "Item name is required." });
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.push({
      field: "name",
      message: `Item name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    });
  }

  // --- amount ---
  const rawAmount = data.amount;
  const parsedAmount = typeof rawAmount === "number" ? rawAmount : parseFloat(rawAmount);

  if (rawAmount === "" || rawAmount === null || rawAmount === undefined) {
    errors.push({ field: "amount", message: "Amount is required." });
  } else if (!isFinite(parsedAmount) || isNaN(parsedAmount)) {
    errors.push({ field: "amount", message: "Amount must be a valid number." });
  } else if (parsedAmount <= 0) {
    errors.push({ field: "amount", message: "Amount must be greater than zero." });
  } else if (parsedAmount > MAX_AMOUNT) {
    errors.push({
      field: "amount",
      message: `Amount must not exceed ${formatCurrency(MAX_AMOUNT)}.`,
    });
  }

  // --- category ---
  const category = typeof data.category === "string" ? data.category : String(data.category ?? "");
  if (!VALID_CATEGORIES.includes(category)) {
    errors.push({
      field: "category",
      message: `Category must be one of: ${VALID_CATEGORIES.join(", ")}.`,
    });
  }

  return { valid: errors.length === 0, errors };
}

// ---------------------------------------------------------------------------
// Persistence: loadFromLS() and saveToLS(txs)
// ---------------------------------------------------------------------------

/** @type {string} */
const LS_KEY = "expense_transactions";

/**
 * Reads the transaction list from localStorage.
 *
 * Returns an empty array if:
 *  - the key is absent
 *  - the stored value is null
 *  - the stored value is malformed JSON
 *
 * Never throws an unhandled exception.
 *
 * @returns {Transaction[]}
 */
function loadFromLS() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    // Key absent or explicitly stored as null
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw);
    // Guard against non-array values (e.g. a JSON object or primitive)
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch (_) {
    // JSON.parse threw (malformed JSON) or localStorage access threw
    return [];
  }
}

/**
 * Serializes the transaction array to JSON and writes it to localStorage
 * under the key `"expense_transactions"`.
 *
 * If the write fails (e.g. quota exceeded), displays an error message to the
 * user in the DOM via the `#form-error` element. Never uses `alert()`.
 *
 * @param {Transaction[]} txs
 * @returns {boolean} `true` on success, `false` on failure
 */
function saveToLS(txs) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(txs));
    return true;
  } catch (err) {
    // Display error in the DOM — never use alert()
    const errorEl = document.getElementById("form-error");
    if (errorEl) {
      errorEl.textContent =
        "Unable to save data: storage quota exceeded or storage is unavailable. " +
        "Your changes may not persist after a page reload.";
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// View: renderBalance(txs)
// ---------------------------------------------------------------------------

/**
 * Sums all `amount` fields in the transaction array and updates the
 * `#balance-amount` element with the formatted currency string.
 *
 * For an empty array, displays `formatCurrency(0)` (e.g. "$0.00").
 *
 * @param {Transaction[]} txs
 * @returns {void}
 */
function renderBalance(txs) {
  const sum = txs.reduce((acc, tx) => acc + tx.amount, 0);
  const el = document.getElementById("balance-amount");
  if (el) {
    el.textContent = formatCurrency(sum);
  }
}

// ---------------------------------------------------------------------------
// View: renderList(txs)
// ---------------------------------------------------------------------------

/**
 * Rebuilds the transaction list DOM inside `#transaction-list`.
 *
 * Behaviour:
 *  - Sorts `txs` by `createdAt` descending (most recent first).
 *  - Clears and repopulates `<ul id="transaction-ul">` with one `<li>` per transaction.
 *  - Each `<li>` shows: item name, formatted amount, category label, and a delete button
 *    with an accessible `aria-label` of "Delete [item name]".
 *  - When `txs` is empty, hides the `<ul>` and shows `#empty-state`.
 *  - When `txs` is non-empty, shows the `<ul>` and hides `#empty-state`.
 *
 * Requirements: 2.1, 2.2, 2.5, 2.6
 *
 * @param {Transaction[]} txs
 */
function renderList(txs) {
  const ul = document.getElementById("transaction-ul");
  const emptyState = document.getElementById("empty-state");

  if (!ul || !emptyState) return;

  // Sort a copy in reverse chronological order (most recent createdAt first)
  const sorted = txs.slice().sort((a, b) => {
    // ISO 8601 strings compare lexicographically, which matches chronological order
    if (a.createdAt < b.createdAt) return 1;
    if (a.createdAt > b.createdAt) return -1;
    return 0;
  });

  // Clear existing list items
  ul.innerHTML = "";

  if (sorted.length === 0) {
    // Show empty-state message, hide the list
    ul.hidden = true;
    emptyState.hidden = false;
    return;
  }

  // Hide empty-state, show the list
  ul.hidden = false;
  emptyState.hidden = true;

  // Build one <li> per transaction
  sorted.forEach((tx) => {
    const li = document.createElement("li");
    li.className = "transaction-item";
    li.dataset.id = tx.id;

    // Item name
    const nameSpan = document.createElement("span");
    nameSpan.className = "tx-name";
    nameSpan.textContent = tx.name;

    // Formatted amount
    const amountSpan = document.createElement("span");
    amountSpan.className = "tx-amount";
    amountSpan.textContent = formatCurrency(tx.amount);

    // Category label
    const categorySpan = document.createElement("span");
    categorySpan.className = "tx-category";
    categorySpan.textContent = tx.category;

    // Delete button with accessible label
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "tx-delete";
    deleteBtn.dataset.id = tx.id;
    deleteBtn.setAttribute("aria-label", `Delete ${tx.name}`);
    deleteBtn.textContent = "Delete";

    li.appendChild(nameSpan);
    li.appendChild(amountSpan);
    li.appendChild(categorySpan);
    li.appendChild(deleteBtn);

    ul.appendChild(li);
  });
}

// ---------------------------------------------------------------------------
// View / Utility: getCategoryTotals(txs)
// ---------------------------------------------------------------------------

/**
 * @typedef {Object} CategoryTotals
 * @property {number} [Food]
 * @property {number} [Transport]
 * @property {number} [Fun]
 */

/**
 * Reduces a transaction array to an object of category totals.
 *
 * Rules:
 *  - Transactions with amount <= 0 are excluded from all calculations.
 *  - Only categories whose summed amount is strictly > 0 appear in the result.
 *  - Returns a plain object (not an array), e.g. { Food: 25.50, Fun: 10.00 }.
 *
 * Requirements: 4.1, 4.8
 *
 * @param {Transaction[]} txs
 * @returns {CategoryTotals}
 */
function getCategoryTotals(txs) {
  // Accumulate totals, skipping non-positive amounts
  const totals = txs.reduce((acc, tx) => {
    if (tx.amount > 0) {
      acc[tx.category] = (acc[tx.category] || 0) + tx.amount;
    }
    return acc;
  }, /** @type {CategoryTotals} */ ({}));

  // Remove any category whose total is not strictly > 0
  // (guards against floating-point edge cases producing 0 or negative sums)
  Object.keys(totals).forEach((cat) => {
    if (totals[cat] <= 0) {
      delete totals[cat];
    }
  });

  return totals;
}

// ---------------------------------------------------------------------------
// Module-level state
// ---------------------------------------------------------------------------

/** @type {Transaction[]} */
let transactions = [];

/** @type {import('chart.js').Chart|null} */
let chartInstance = null;

// ---------------------------------------------------------------------------
// View: renderChart(txs)
// ---------------------------------------------------------------------------

/**
 * Category-to-color mapping for the pie chart segments and legend.
 * Requirements: 4.7
 */
const CATEGORY_COLORS = {
  Food: "#FF6384",
  Transport: "#36A2EB",
  Fun: "#FFCE56",
};

/**
 * Renders (or updates) the spending pie chart using Chart.js.
 *
 * Behaviour:
 *  - Calls getCategoryTotals(txs) to derive per-category sums.
 *  - If no categories have a positive total: shows #chart-placeholder, hides
 *    <canvas id="pie-chart">, and returns early.
 *  - If window.Chart is not yet defined: injects a <script> tag pointing to
 *    the Chart.js CDN into <head>, defers rendering until the script's onload
 *    fires, and sets onerror to display an error message in #chart-container.
 *  - On first render (chartInstance === null): creates a new Chart instance.
 *  - On subsequent renders: mutates chartInstance.data and calls
 *    chartInstance.update() — no full re-create.
 *  - Hides #chart-placeholder and shows <canvas id="pie-chart"> when data
 *    is available.
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7
 *
 * @param {Transaction[]} txs
 * @returns {void}
 */
function renderChart(txs) {
  const totals = getCategoryTotals(txs);
  const categories = Object.keys(totals);

  const placeholder = document.getElementById("chart-placeholder");
  const canvas = document.getElementById("pie-chart");
  const container = document.getElementById("chart-container");

  // No positive-total categories — show placeholder, hide canvas
  if (categories.length === 0) {
    if (placeholder) {
      placeholder.hidden = false;
      placeholder.textContent = "No data to display.";
    }
    if (canvas) canvas.hidden = true;
    return;
  }

  // Lazy-load Chart.js from CDN if not yet available
  if (typeof window.Chart === "undefined") {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/chart.js";

    script.onload = function () {
      // Re-invoke now that Chart.js is available
      renderChart(txs);
    };

    script.onerror = function () {
      // Show error in chart container; rest of app continues normally
      if (container) {
        // Remove any existing CDN-error message before inserting a new one
        const existing = container.querySelector(".chart-cdn-error");
        if (existing) existing.remove();

        const errorMsg = document.createElement("p");
        errorMsg.className = "chart-cdn-error";
        errorMsg.textContent =
          "Unable to load the chart library. Please check your internet connection.";
        container.appendChild(errorMsg);
      }
    };

    document.head.appendChild(script);
    return; // Rendering deferred until onload
  }

  // Build parallel arrays for Chart.js
  const labels = categories;
  const data = categories.map((cat) => totals[cat]);
  const backgroundColors = categories.map((cat) => CATEGORY_COLORS[cat] || "#CCCCCC");

  if (chartInstance === null) {
    // First render — create a new Chart instance
    chartInstance = new window.Chart(canvas, {
      type: "pie",
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: backgroundColors,
          },
        ],
      },
      options: {
        plugins: {
          legend: {
            display: true,
            position: "bottom",
          },
        },
        responsive: true,
        maintainAspectRatio: true,
      },
    });
  } else {
    // Subsequent renders — mutate existing instance and update
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.data.datasets[0].backgroundColor = backgroundColors;
    chartInstance.update();
  }

  // Show canvas, hide placeholder
  if (placeholder) placeholder.hidden = true;
  if (canvas) canvas.hidden = false;
}

// ---------------------------------------------------------------------------
// Controller: addTransaction(formData)
// ---------------------------------------------------------------------------

/**
 * Validates form data, enforces the 1000-transaction limit, creates a new
 * Transaction, persists it, and re-renders all views.
 *
 * Steps:
 *  1. Clear any previous inline errors.
 *  2. Validate via validateForm(); on failure, render inline errors and return.
 *  3. Enforce 1000-transaction limit; on breach, show #form-error and return.
 *  4. Generate UUID v4 id and ISO 8601 createdAt.
 *  5. Push to transactions; call saveToLS(); re-render list, balance, chart.
 *  6. Reset form fields to defaults.
 *
 * Requirements: 1.2, 1.3, 1.4, 1.5, 5.1, 5.6
 *
 * @param {{ name: string, amount: string, category: string }} formData
 * @returns {void}
 */
function addTransaction(formData) {
  // 1. Clear previous errors
  const nameError = document.getElementById("name-error");
  const amountError = document.getElementById("amount-error");
  const categoryError = document.getElementById("category-error");
  const formError = document.getElementById("form-error");

  if (nameError) nameError.textContent = "";
  if (amountError) amountError.textContent = "";
  if (categoryError) categoryError.textContent = "";
  if (formError) formError.textContent = "";

  // 2. Validate form data
  const { valid, errors } = validateForm(formData);
  if (!valid) {
    errors.forEach(({ field, message }) => {
      if (field === "name" && nameError) {
        nameError.textContent = message;
      } else if (field === "amount" && amountError) {
        amountError.textContent = message;
      } else if (field === "category" && categoryError) {
        categoryError.textContent = message;
      }
    });
    return;
  }

  // 3. Enforce 1000-transaction limit
  if (transactions.length >= 1000) {
    if (formError) {
      formError.textContent =
        "Transaction limit reached. You cannot add more than 1000 transactions.";
    }
    return;
  }

  // 4. Build the new transaction object
  /** @type {Transaction} */
  const newTx = {
    id: crypto.randomUUID(),
    name: formData.name.trim(),
    amount: parseFloat(formData.amount),
    category: formData.category,
    createdAt: new Date().toISOString(),
  };

  // 5. Persist and re-render
  transactions.push(newTx);
  saveToLS(transactions);
  renderList(transactions);
  renderBalance(transactions);
  renderChart(transactions);

  // 6. Reset form fields to defaults
  const nameField = document.getElementById("item-name");
  const amountField = document.getElementById("item-amount");
  const categoryField = document.getElementById("item-category");

  if (nameField) nameField.value = "";
  if (amountField) amountField.value = "";
  if (categoryField) categoryField.value = "Food";
}

// ---------------------------------------------------------------------------
// Controller: deleteTransaction(id)
// ---------------------------------------------------------------------------

/**
 * Removes the transaction with the given `id` from the `transactions` array,
 * persists the updated list, and re-renders all views.
 *
 * Steps:
 *  1. Find the index of the transaction whose `id` matches the argument.
 *  2. If not found, return immediately without changing anything.
 *  3. Splice the transaction out of `transactions`.
 *  4. Call `saveToLS(transactions)`.
 *     - On failure (returns `false`): restore the removed entry at its original
 *       index and display an error message in `#form-error`.
 *     - On success: call `renderList`, `renderBalance`, `renderChart`.
 *
 * Requirements: 2.4, 5.2, 5.5
 *
 * @param {string} id — The UUID of the transaction to delete.
 * @returns {void}
 */
function deleteTransaction(id) {
  // 1. Find the index of the matching transaction
  const index = transactions.findIndex((tx) => tx.id === id);

  // 2. If not found, leave the list unchanged
  if (index === -1) {
    return;
  }

  // 3. Remove the transaction from the array
  const [removed] = transactions.splice(index, 1);

  // 4. Persist the updated list
  const saved = saveToLS(transactions);

  if (!saved) {
    // Restore the removed entry at its original position
    transactions.splice(index, 0, removed);

    // Display error message in #form-error
    const formError = document.getElementById("form-error");
    if (formError) {
      formError.textContent =
        "Unable to delete transaction: storage quota exceeded or storage is unavailable.";
    }
    return;
  }

  // Re-render all views on success
  renderList(transactions);
  renderBalance(transactions);
  renderChart(transactions);
}

// ---------------------------------------------------------------------------
// Entry point: initApp()
// ---------------------------------------------------------------------------

/**
 * Initialises the application:
 *  1. Loads persisted transactions from localStorage.
 *  2. Renders the initial list, balance, and chart.
 *  3. Attaches the form submit listener to `#expense-form`.
 *  4. Attaches a delegated click listener to `#transaction-list` for delete
 *     buttons (elements with class `tx-delete` and a `data-id` attribute).
 *
 * Requirements: 1.2, 2.3, 2.4, 5.3, 6.4
 *
 * @returns {void}
 */
function initApp() {
  // 1. Restore persisted transactions
  transactions = loadFromLS();

  // 2. Initial render
  renderList(transactions);
  renderBalance(transactions);
  renderChart(transactions);

  // 3. Form submit — add a new transaction
  const form = document.getElementById("expense-form");
  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      const name     = document.getElementById("item-name")?.value ?? "";
      const amount   = document.getElementById("item-amount")?.value ?? "";
      const category = document.getElementById("item-category")?.value ?? "";

      addTransaction({ name, amount, category });
    });
  }

  // 4. Delegated click on the transaction list container — delete a transaction
  const listContainer = document.getElementById("transaction-list");
  if (listContainer) {
    listContainer.addEventListener("click", function (event) {
      const target = /** @type {HTMLElement} */ (event.target);
      if (target.classList.contains("tx-delete") && target.dataset.id) {
        deleteTransaction(target.dataset.id);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", initApp);
