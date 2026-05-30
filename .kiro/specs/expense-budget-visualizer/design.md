# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a zero-dependency, client-side single-page application (SPA) built with plain HTML, CSS, and Vanilla JavaScript. It lets users record personal expense transactions, view a running total balance, and explore spending distribution through an interactive pie chart powered by Chart.js (loaded lazily from a CDN).

All state is persisted in the browser's `localStorage` under the key `"expense_transactions"`. There is no backend, no build step, and no package manager — the app opens directly as a local file in any modern browser.

### Key Design Goals

- **Zero build toolchain**: The app must work when opened as a `file://` URL.
- **Lazy CDN loading**: Chart.js is injected into the DOM only when the first transaction is added and the chart needs to render.
- **Single source of truth**: The in-memory `transactions` array is the canonical state; the DOM and localStorage are always derived from it.
- **Accessibility first**: Focus indicators, semantic HTML, and ARIA attributes are built in from the start.

---

## Architecture

The application follows a simple **Model → Controller → View** pattern without any framework:

```
┌─────────────────────────────────────────────────────────┐
│                        index.html                        │
│  (DOM structure, links css/style.css, js/app.js)        │
└──────────────────────┬──────────────────────────────────┘
                       │ loads
                       ▼
┌─────────────────────────────────────────────────────────┐
│                      js/app.js                           │
│                                                          │
│  ┌──────────────┐   ┌──────────────┐  ┌──────────────┐ │
│  │    Model     │   │  Controller  │  │     View     │ │
│  │              │   │              │  │              │ │
│  │ transactions │◄──│ addTx()      │─►│ renderList() │ │
│  │ []           │   │ deleteTx()   │  │ renderChart()│ │
│  │              │   │ loadFromLS() │  │ renderBal()  │ │
│  └──────────────┘   │ saveToLS()   │  └──────────────┘ │
│                      └──────────────┘                   │
└─────────────────────────────────────────────────────────┘
                       │ lazy inject
                       ▼
              Chart.js CDN <script>
```

### Data Flow

1. **App init**: `loadFromLS()` reads `localStorage["expense_transactions"]`, populates the `transactions` array, then calls all three render functions.
2. **Add transaction**: Form submit → validate → push to `transactions` → `saveToLS()` → re-render list, balance, chart.
3. **Delete transaction**: Click delete button → splice from `transactions` → `saveToLS()` (on failure: restore + show error) → re-render list, balance, chart.
4. **Chart lazy load**: Before the first `renderChart()` call that needs to draw segments, check if `window.Chart` exists; if not, inject a `<script>` tag pointing to the CDN and defer rendering until the script loads.

---

## Components and Interfaces

### 1. `index.html`

Single HTML file at the project root. Defines the semantic page structure:

| Element | Role |
|---|---|
| `<header>` | App title |
| `#balance-display` | Balance_Display — shows total spend |
| `#expense-form` | Input_Form — name, amount, category fields + submit button |
| `#transaction-list` | Transaction_List — `<ul>` of transaction entries |
| `#chart-container` | Wraps the `<canvas id="pie-chart">` and the placeholder text |

### 2. `css/style.css`

Single stylesheet. Defines:

- CSS custom properties (variables) for the color palette, typography scale, and spacing scale.
- Layout: CSS Grid for the two-column desktop layout (form + list on the left, chart on the right); single-column stack on narrow viewports (≤ 600 px).
- Focus indicators: `:focus-visible` outline of at least 2 px with sufficient contrast.
- No inline styles in HTML or JS that override typography, color, or spacing.

### 3. `js/app.js`

All application logic lives here. Public surface (module-level functions called from event listeners):

```
initApp()            — entry point, called on DOMContentLoaded
loadFromLS()         — reads + parses localStorage, returns Transaction[]
saveToLS(txs)        — serializes Transaction[] to localStorage
addTransaction(tx)   — validates, appends, persists, re-renders
deleteTransaction(id)— removes by id, persists, re-renders
renderList(txs)      — rebuilds the <ul> DOM
renderBalance(txs)   — updates #balance-display text
renderChart(txs)     — lazy-loads Chart.js if needed, draws/updates pie chart
validateForm(data)   — returns { valid: boolean, errors: FieldError[] }
formatCurrency(n)    — returns locale-formatted currency string
```

### 4. Chart.js Integration

- CDN URL: `https://cdn.jsdelivr.net/npm/chart.js`
- Loaded by dynamically appending `<script src="...">` to `<head>` on first render need.
- A module-level `chartInstance` variable holds the `Chart` object; on subsequent updates `chartInstance.data` is mutated and `chartInstance.update()` is called (no full re-create).
- If the CDN load fails, the chart container shows an error message; the rest of the app continues to function.

---

## Data Models

### Transaction

```js
/**
 * @typedef {Object} Transaction
 * @property {string}  id        — UUID v4 generated at creation time
 * @property {string}  name      — Item name (1–100 chars, trimmed)
 * @property {number}  amount    — Positive number, max 999_999_999.99
 * @property {string}  category  — One of: "Food" | "Transport" | "Fun"
 * @property {string}  createdAt — ISO 8601 timestamp (Date.toISOString())
 */
```

### FieldError

```js
/**
 * @typedef {Object} FieldError
 * @property {string} field   — "name" | "amount" | "category"
 * @property {string} message — Human-readable validation message
 */
```

### LocalStorage Schema

```
Key:   "expense_transactions"
Value: JSON array of Transaction objects, ordered oldest-first
       (the UI reverses this for display)
```

### Category Totals (derived, not stored)

```js
/**
 * @typedef {Object} CategoryTotals
 * @property {number} Food
 * @property {number} Transport
 * @property {number} Fun
 */
// Computed by reducing the transactions array; only categories with total > 0
// are passed to Chart.js as segments.
```

### Validation Rules

| Field | Rule |
|---|---|
| `name` | Non-empty after trim; max 100 characters |
| `amount` | Parseable as a finite number; > 0; ≤ 999,999,999.99 |
| `category` | Must be one of `["Food", "Transport", "Fun"]` |
| Transaction count | Must be < 1000 before adding |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid transaction addition grows the list by exactly one

*For any* transaction list of length N (where N < 1000) and any valid transaction object (non-empty name ≤ 100 chars, positive amount ≤ 999,999,999.99, valid category), adding that transaction must result in a list of length N + 1, with the new transaction present and the list rendered in reverse chronological order.

**Validates: Requirements 1.2, 2.3, 2.6**

---

### Property 2: Invalid inputs are rejected and leave state unchanged

*For any* combination of form inputs where at least one field is empty, the amount is non-positive, the amount exceeds 999,999,999.99, or the amount is non-numeric, submitting the form must leave the transaction list at the same length with the same contents, and must produce at least one validation error message in the DOM adjacent to the offending field.

**Validates: Requirements 1.3, 1.4**

---

### Property 3: Balance equals the sum of all transaction amounts

*For any* transaction list (including the empty list), the value displayed in Balance_Display must equal the arithmetic sum of all `amount` fields in the list, formatted to exactly 2 decimal places with the local currency symbol. For an empty list the displayed value must be "0.00" with the currency symbol.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

---

### Property 4: Serialization round-trip preserves all transaction data

*For any* array of Transaction objects, serializing it to a JSON string and then deserializing that string must produce an array that is deeply equal to the original — all fields (`id`, `name`, `amount`, `category`, `createdAt`) must be preserved exactly, and the array length must be unchanged.

**Validates: Requirements 5.1, 5.2, 5.3**

---

### Property 5: Pie chart segments reflect only positive-amount category totals

*For any* transaction list (including lists with non-positive amounts), the chart data passed to Chart.js must contain exactly the categories whose summed `amount` values are strictly greater than zero, each with a data value proportional to that category's total divided by the grand total of all included categories. Transactions with non-positive amounts must contribute zero to every category segment.

**Validates: Requirements 4.1, 4.8**

---

### Property 6: Transaction count limit is enforced

*For any* transaction list of exactly 1000 transactions, attempting to add one more transaction must leave the list at exactly 1000 entries and must display an error message to the user.

**Validates: Requirements 5.6**

---

### Property 7: Form resets to default state after successful submission

*For any* valid transaction submission, after the transaction is successfully added the item name field must be empty, the amount field must be empty, and the category dropdown must be set to its first option ("Food").

**Validates: Requirements 1.5**

---

### Property 8: Transaction list renders in strict reverse chronological order

*For any* array of transactions with distinct `createdAt` timestamps, the rendered Transaction_List must display them in the reverse of ascending timestamp order — the transaction with the latest `createdAt` must appear first in the DOM.

**Validates: Requirements 2.3, 2.6**

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Form submitted with empty field | Inline validation error adjacent to the offending field; form not submitted |
| Amount ≤ 0 or > 999,999,999.99 | Inline validation error on the amount field; form not submitted |
| 1000 transactions already exist | Error message displayed; transaction not added |
| `localStorage` unavailable on init | App initializes with empty list; no unhandled exception |
| `localStorage` value unparseable | App initializes with empty list; no unhandled exception |
| `localStorage` write fails (quota) | Error message displayed to user; in-memory state rolled back for delete; transaction not silently lost |
| Chart.js CDN load fails | Error message shown in chart container; rest of app continues normally |

All error messages are rendered in the DOM (not `alert()`), are associated with their context via `aria-live` regions or adjacent `<span>` elements, and are cleared when the relevant action succeeds.

---

## Testing Strategy

### Unit Tests (example-based)

Focus on specific behaviors and edge cases:

- `validateForm` rejects empty name, zero amount, negative amount, amount > 999,999,999.99, invalid category.
- `validateForm` accepts boundary values: amount = 0.01, amount = 999,999,999.99.
- `formatCurrency` formats 0 as "0.00" with currency symbol, formats 1234.5 as "1,234.50" (locale-dependent).
- `loadFromLS` returns empty array when key is absent, when value is `null`, when value is malformed JSON.
- `saveToLS` serializes correctly; calling `loadFromLS` after `saveToLS` returns equivalent data.
- `renderList` shows empty-state message when passed an empty array.
- `renderBalance` shows "0.00" with currency symbol when passed an empty array.
- Deleting a transaction that does not exist leaves the list unchanged.
- Adding a transaction when count = 1000 is rejected with an error message.

### Property-Based Tests

Property-based testing is applicable here because the core logic (validation, serialization, balance calculation, chart data derivation, list ordering) consists of pure or near-pure functions whose correctness must hold across a wide input space.

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (JavaScript property-based testing library).

**Configuration**: Each property test runs a minimum of **100 iterations**.

**Tag format**: `// Feature: expense-budget-visualizer, Property N: <property_text>`

| Property | Test description | fast-check arbitraries |
|---|---|---|
| P1: Valid addition grows list | Generate list (0–999 items) + valid tx → assert length N+1 and tx present in reverse-chron order | `fc.array(txArb, {maxLength:999})`, `fc.record(...)` |
| P2: Invalid inputs rejected | Generate form data with ≥1 invalid field → assert list unchanged and error message present | `fc.oneof(emptyNameArb, badAmountArb, nonNumericAmountArb)` |
| P3: Balance = sum of amounts | Generate arbitrary tx list (including empty) → assert `renderBalance` output equals `sum(amounts)` formatted to 2dp | `fc.array(txArb)` |
| P4: Serialization round-trip | Generate arbitrary tx array → serialize to JSON → deserialize → assert deep equal to original | `fc.array(txArb)` |
| P5: Chart segments = positive categories | Generate tx list with mixed positive/non-positive amounts → assert chart data contains only positive-total categories with correct proportions | `fc.array(fc.record({...amount: fc.float()}))` |
| P6: 1000-transaction limit enforced | Generate list of exactly 1000 txs → attempt add → assert list still 1000 and error shown | `fc.array(txArb, {minLength:1000, maxLength:1000})` |
| P7: Form resets after submit | Generate valid tx → submit → assert name="", amount="", category="Food" | `fc.record({name: fc.string({minLength:1}), amount: fc.float({min:0.01, max:999999999.99}), category: fc.constantFrom("Food","Transport","Fun")})` |
| P8: Reverse chronological order | Generate tx list with distinct timestamps → renderList → assert DOM order is reverse of ascending timestamp order | `fc.array(txArb, {minLength:2})` |

### Integration / Smoke Tests

- Open `index.html` in Chrome, Firefox, Edge, Safari as a `file://` URL — verify all UI components render.
- Add a transaction → verify it appears in the list, balance updates, chart renders.
- Reload the page → verify transactions are restored from localStorage.
- Delete a transaction → verify it is removed from list and balance updates.
- Fill localStorage to quota → verify error message appears without crash.
