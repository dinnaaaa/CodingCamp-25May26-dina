# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a zero-dependency, client-side SPA using plain HTML, CSS, and Vanilla JavaScript. The app records expense transactions, displays a running balance, and renders a lazy-loaded Chart.js pie chart. All state is persisted in `localStorage`. The implementation follows the MVC pattern defined in the design document.

## Tasks

- [x] 1. Set up project structure and static HTML skeleton
  - Create `index.html` at the project root with semantic HTML: `<header>`, `#balance-display`, `#expense-form`, `#transaction-list`, and `#chart-container` wrapping `<canvas id="pie-chart">`
  - Create `css/style.css` (empty placeholder) and `js/app.js` (empty placeholder) and link them from `index.html`
  - Add ARIA live regions and placeholder text for the empty-state message and chart placeholder
  - _Requirements: 6.1, 6.2, 7.4_

- [x] 2. Implement CSS layout and visual style
  - [x] 2.1 Define CSS custom properties for color palette, typography scale, and spacing scale
    - Declare all design tokens as CSS variables on `:root`
    - _Requirements: 7.1_

  - [x] 2.2 Implement responsive layout
    - CSS Grid two-column desktop layout (form + list left, chart right); single-column stack at ≤ 600 px
    - Ensure no horizontal scrollbars at 360 px and above
    - Ensure `#balance-display` appears before `#expense-form` and `#transaction-list` in both DOM order and visual layout
    - Add `:focus-visible` outline of at least 2 px with sufficient contrast (≥ 3:1)
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 3. Implement core data model and utility functions in `js/app.js`
  - [x] 3.1 Implement `validateForm(data)` and `formatCurrency(n)`
    - `validateForm` enforces: non-empty name ≤ 100 chars, amount parseable/finite/> 0/≤ 999,999,999.99, category one of `["Food", "Transport", "Fun"]`; returns `{ valid, errors: FieldError[] }`
    - `formatCurrency` returns locale-formatted string with currency symbol and exactly 2 decimal places; returns "0.00" with symbol for 0
    - _Requirements: 1.1, 1.3, 1.4, 3.1, 3.4_

  - [x]* 3.2 Write property test for `validateForm` — invalid inputs rejected (Property 2)
    - **Property 2: Invalid inputs are rejected and leave state unchanged**
    - **Validates: Requirements 1.3, 1.4**
    - Use `fast-check` with `fc.oneof(emptyNameArb, badAmountArb, nonNumericAmountArb)`; assert `valid === false` and at least one `FieldError` returned

  - [x]* 3.3 Write unit tests for `validateForm` and `formatCurrency`
    - Test boundary values: amount = 0.01, amount = 999,999,999.99, name exactly 100 chars
    - Test rejection: empty name, zero amount, negative amount, amount > 999,999,999.99, invalid category
    - Test `formatCurrency(0)` → "0.00" with symbol; `formatCurrency(1234.5)` → "1,234.50" with symbol
    - _Requirements: 1.1, 1.3, 1.4, 3.4_

- [x] 4. Implement localStorage persistence functions
  - [x] 4.1 Implement `loadFromLS()` and `saveToLS(txs)`
    - `loadFromLS` reads `"expense_transactions"` key; returns empty array if key absent, value is `null`, or JSON is malformed — no unhandled exceptions
    - `saveToLS` serializes the `Transaction[]` array to JSON and writes it; on write failure displays an error message to the user
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x]* 4.2 Write property test for serialization round-trip (Property 4)
    - **Property 4: Serialization round-trip preserves all transaction data**
    - **Validates: Requirements 5.1, 5.2, 5.3**
    - Use `fc.array(txArb)`; serialize with `JSON.stringify`, deserialize with `JSON.parse`; assert deep equality of all fields (`id`, `name`, `amount`, `category`, `createdAt`) and array length

  - [x]* 4.3 Write unit tests for `loadFromLS` and `saveToLS`
    - Test: key absent → empty array; value is `null` → empty array; malformed JSON → empty array
    - Test: `saveToLS` then `loadFromLS` returns equivalent data
    - _Requirements: 5.3, 5.4_

- [x] 5. Implement `renderList(txs)` and `renderBalance(txs)`
  - [x] 5.1 Implement `renderList(txs)`
    - Rebuild the `<ul>` DOM inside `#transaction-list`; each `<li>` shows item name, formatted amount, and category label, plus a delete button with accessible label
    - Display empty-state message when `txs` is empty
    - Render in reverse chronological order (most recent `createdAt` first)
    - _Requirements: 2.1, 2.2, 2.5, 2.6_

  - [x] 5.2 Implement `renderBalance(txs)`
    - Sum all `amount` fields and update `#balance-display` using `formatCurrency`; show "0.00" with symbol for empty list
    - _Requirements: 3.1, 3.4_

  - [x]* 5.3 Write property test for balance equals sum of amounts (Property 3)
    - **Property 3: Balance equals the sum of all transaction amounts**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
    - Use `fc.array(txArb)` (including empty); assert displayed balance equals `sum(amounts)` formatted to 2 decimal places with currency symbol

  - [x]* 5.4 Write property test for reverse chronological order (Property 8)
    - **Property 8: Transaction list renders in strict reverse chronological order**
    - **Validates: Requirements 2.3, 2.6**
    - Use `fc.array(txArb, {minLength:2})` with distinct `createdAt` timestamps; assert DOM order is reverse of ascending timestamp order

  - [x]* 5.5 Write unit tests for `renderList` and `renderBalance`
    - Test: empty array → empty-state message shown; `renderBalance([])` → "0.00" with symbol
    - _Requirements: 2.5, 3.4_

- [x] 6. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement `addTransaction(tx)` and `deleteTransaction(id)` controller functions
  - [x] 7.1 Implement `addTransaction(tx)`
    - Validate via `validateForm`; if invalid, render inline errors adjacent to offending fields and return without adding
    - Enforce 1000-transaction limit: if `transactions.length >= 1000`, display error message and return
    - Generate UUID v4 `id` and ISO 8601 `createdAt`; push to `transactions`; call `saveToLS`; call `renderList`, `renderBalance`, `renderChart`; reset form fields (name → "", amount → "", category → "Food")
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 5.1, 5.6_

  - [x]* 7.2 Write property test for valid transaction addition grows list by one (Property 1)
    - **Property 1: Valid transaction addition grows the list by exactly one**
    - **Validates: Requirements 1.2, 2.3, 2.6**
    - Use `fc.array(txArb, {maxLength:999})` and `fc.record(...)` for a valid tx; assert list length is N+1 and new tx is present at the top of the rendered list

  - [x]* 7.3 Write property test for transaction count limit enforced (Property 6)
    - **Property 6: Transaction count limit is enforced**
    - **Validates: Requirements 5.6**
    - Use `fc.array(txArb, {minLength:1000, maxLength:1000})`; attempt add; assert list still has exactly 1000 entries and error message is present in DOM

  - [x]* 7.4 Write property test for form resets after successful submission (Property 7)
    - **Property 7: Form resets to default state after successful submission**
    - **Validates: Requirements 1.5**
    - Use `fc.record({name: fc.string({minLength:1}), amount: fc.float({min:0.01, max:999999999.99}), category: fc.constantFrom("Food","Transport","Fun")})`; after successful add assert name field = "", amount field = "", category = "Food"

  - [x] 7.5 Implement `deleteTransaction(id)`
    - Splice matching transaction from `transactions`; call `saveToLS`; on failure restore entry and display error message; call `renderList`, `renderBalance`, `renderChart`
    - If `id` not found, leave list unchanged
    - _Requirements: 2.4, 5.2, 5.5_

  - [x]* 7.6 Write unit tests for `addTransaction` and `deleteTransaction`
    - Test: delete non-existent id → list unchanged
    - Test: add when count = 1000 → rejected with error message
    - Test: `localStorage` write failure on delete → entry restored and error shown
    - _Requirements: 2.4, 5.5, 5.6_

- [x] 8. Implement `renderChart(txs)` with lazy Chart.js CDN loading
  - [x] 8.1 Implement chart data derivation (category totals)
    - Reduce `txs` to `CategoryTotals`; include only categories with total strictly > 0; exclude non-positive amounts
    - _Requirements: 4.1, 4.8_

  - [x]* 8.2 Write property test for pie chart segments reflect positive-amount category totals (Property 5)
    - **Property 5: Pie chart segments reflect only positive-amount category totals**
    - **Validates: Requirements 4.1, 4.8**
    - Use `fc.array(fc.record({...amount: fc.float()}))` with mixed positive/non-positive amounts; assert chart data contains only positive-total categories with correct proportions

  - [x] 8.3 Implement lazy Chart.js CDN injection and chart rendering
    - Check `window.Chart`; if absent, inject `<script src="https://cdn.jsdelivr.net/npm/chart.js">` into `<head>` and defer rendering until `onload`
    - On first render create `chartInstance`; on subsequent calls mutate `chartInstance.data` and call `chartInstance.update()` (no full re-create)
    - Show placeholder text "No data to display" when `txs` is empty or all amounts are non-positive
    - On CDN load failure, show error message in `#chart-container`; rest of app continues normally
    - Include legend mapping category labels to segment colors
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [x]* 8.4 Write unit tests for chart data derivation
    - Test: empty list → no segments; all non-positive amounts → no segments
    - Test: single category → one segment at 100%; two categories → proportional segments
    - _Requirements: 4.1, 4.8_

- [x] 9. Implement `initApp()` entry point and wire all event listeners
  - [x] 9.1 Implement `initApp()` and form submit handler
    - Call `loadFromLS()` on `DOMContentLoaded`; populate `transactions`; call `renderList`, `renderBalance`, `renderChart`
    - Attach submit listener on `#expense-form`; call `addTransaction` with form field values
    - Attach delegated click listener on `#transaction-list` for delete buttons; call `deleteTransaction` with the transaction `id`
    - _Requirements: 1.2, 2.3, 2.4, 5.3, 6.4_

  - [x]* 9.2 Write integration tests for full add/delete/persist flow
    - Test: add transaction → appears in list, balance updates, chart updates
    - Test: reload (re-call `loadFromLS`) → transactions restored from localStorage
    - Test: delete transaction → removed from list, balance updates
    - _Requirements: 1.2, 2.4, 3.2, 3.3, 5.1, 5.2, 5.3_

- [x] 10. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests use `fast-check` with a minimum of 100 iterations per property; tag format: `// Feature: expense-budget-visualizer, Property N: <property_text>`
- Unit tests validate specific examples and edge cases; property tests validate universal correctness properties
- The app must work as a `file://` URL with no build step — avoid any module bundler or Node.js-only APIs in `index.html`, `css/style.css`, and `js/app.js`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "3.3", "4.2", "4.3"] },
    { "id": 3, "tasks": ["5.1", "5.2"] },
    { "id": 4, "tasks": ["5.3", "5.4", "5.5", "7.1", "8.1"] },
    { "id": 5, "tasks": ["7.2", "7.3", "7.4", "7.5", "8.2", "8.3"] },
    { "id": 6, "tasks": ["7.6", "8.4", "9.1"] },
    { "id": 7, "tasks": ["9.2"] }
  ]
}
```
