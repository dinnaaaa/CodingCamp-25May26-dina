# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses by category, view a running total balance, and visualize spending distribution through an interactive pie chart. The application runs entirely in the browser using HTML, CSS, and Vanilla JavaScript, with all data persisted via the browser's Local Storage API. No backend server or build toolchain is required.

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, and a category.
- **Category**: A classification label for a transaction. Supported values are: Food, Transport, Fun.
- **Transaction_List**: The scrollable UI component that displays all saved transactions.
- **Input_Form**: The HTML form through which the user enters a new transaction.
- **Balance_Display**: The UI element at the top of the page that shows the sum of all transaction amounts.
- **Pie_Chart**: The visual chart component that shows spending distribution by category.
- **Local_Storage**: The browser's `localStorage` API used to persist transaction data client-side.
- **Chart_Library**: Chart.js (loaded via CDN) used to render the Pie_Chart.

---

## Requirements

### Requirement 1: Transaction Input

**User Story:** As a user, I want to enter expense details through a form, so that I can record my spending quickly.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for item name (maximum 100 characters), a numeric field for amount (maximum value 999,999,999.99), and a dropdown selector for category with exactly three options: Food, Transport, Fun.
2. WHEN the user submits the Input_Form with all fields filled and a positive amount, THE App SHALL add the transaction to the Transaction_List and persist it to Local_Storage.
3. IF the user submits the Input_Form with any field empty, THEN THE Input_Form SHALL display a validation error message adjacent to the invalid field and SHALL NOT add the transaction.
4. IF the user submits the Input_Form with an amount that is not a positive number or exceeds 999,999,999.99, THEN THE Input_Form SHALL display a validation error message adjacent to the amount field and SHALL NOT add the transaction.
5. WHEN a transaction is successfully added, THE Input_Form SHALL reset the item name field to empty, the amount field to empty, and the category dropdown to its first option (Food).

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded expenses in a list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display each transaction's item name, amount formatted as a currency value with 2 decimal places and the local currency symbol, and category label.
2. THE Transaction_List SHALL be scrollable when the number of transactions exceeds the visible area.
3. WHEN the App loads, THE Transaction_List SHALL render all transactions previously persisted in Local_Storage, displayed in reverse chronological order (most recent first).
4. WHEN the user clicks the delete control on a transaction entry and the operation succeeds, THE App SHALL remove that transaction from both the Transaction_List and Local_Storage. IF the Local_Storage write fails, THE App SHALL restore the entry to the Transaction_List and display an error message to the user.
5. WHILE the Transaction_List contains no transactions, THE App SHALL display an empty-state message indicating no expenses have been recorded.
6. THE Transaction_List SHALL display transactions in reverse chronological order by the date and time they were recorded, with the most recently added transaction appearing first.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending at a glance, so that I can monitor my overall budget.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of all transaction amounts formatted as a currency value with the local currency symbol and exactly 2 decimal places.
2. WHEN a transaction is added, THE Balance_Display SHALL update to reflect the new total within 1 second.
3. WHEN a transaction is deleted, THE Balance_Display SHALL update to reflect the new total within 1 second.
4. WHEN the Transaction_List contains no transactions, THE Balance_Display SHALL display exactly "0.00" with the local currency symbol.

---

### Requirement 4: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Pie_Chart SHALL display one segment per category whose sum of transaction amounts is greater than zero, sized proportionally to that category's total amount relative to the sum of all displayed categories.
2. WHEN a transaction is added, THE Pie_Chart SHALL update automatically to reflect the new spending distribution within 1 second.
3. WHEN a transaction is deleted, THE Pie_Chart SHALL update automatically to reflect the revised spending distribution within 1 second.
4. WHEN the first transaction is added and the Pie_Chart needs to be rendered for the first time, THE App SHALL load the Chart_Library from a public CDN at that point.
5. THE App SHALL NOT load the Chart_Library before at least one transaction exists and the Pie_Chart needs to be rendered.
6. WHILE the Transaction_List contains no transactions, THE Pie_Chart SHALL display a visible text placeholder message (e.g., "No data to display") instead of an empty chart.
7. THE Pie_Chart SHALL include a legend that maps each category label to its corresponding chart segment color.
8. Transactions with non-positive amounts SHALL be excluded from the Pie_Chart calculation and SHALL NOT contribute to any category segment.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my expense data to be saved between browser sessions, so that I do not lose my records when I close the tab.

#### Acceptance Criteria

1. WHEN a transaction is added, THE App SHALL serialize the full transaction list as a JSON array and write it to Local_Storage under the key `"expense_transactions"`.
2. WHEN a transaction is deleted, THE App SHALL serialize the updated transaction list as a JSON array and write it to Local_Storage under the key `"expense_transactions"`.
3. WHEN the App initializes, THE App SHALL read the value at key `"expense_transactions"` from Local_Storage and restore all previously saved transactions in their original recorded order.
4. IF Local_Storage is unavailable or the value at `"expense_transactions"` cannot be parsed as a JSON array, THEN THE App SHALL initialize with an empty transaction list and SHALL NOT throw an unhandled error.
5. IF a Local_Storage write operation fails (e.g., quota exceeded), THEN THE App SHALL display an error message to the user and SHALL NOT silently discard the failure.
6. THE App SHALL enforce a maximum of 1000 transactions in the transaction list. IF the user attempts to add a transaction when 1000 transactions already exist, THE App SHALL display an error message and SHALL NOT add the transaction.

---

### Requirement 6: File and Project Structure

**User Story:** As a developer, I want the project to follow a clean folder structure, so that the codebase is easy to navigate and maintain.

#### Acceptance Criteria

1. THE App SHALL be structured with exactly one HTML file at the project root, exactly one CSS file inside a `css/` directory, and exactly one JavaScript file inside a `js/` directory.
2. IF more than one HTML file exists in the project root, THE App SHALL NOT load or function correctly as a local file.
3. THE App SHALL load the Chart_Library from a public CDN and SHALL NOT require a local build step or package manager.
4. THE App SHALL function correctly when opened directly as a local file in the current stable release of Chrome, Firefox, Edge, and Safari without a web server, meaning all UI components render, transactions can be added and deleted, the balance updates, and the chart displays.

---

### Requirement 7: Responsive and Accessible UI

**User Story:** As a user, I want the interface to be clean and readable on different screen sizes, so that I can use the app comfortably on desktop or laptop.

#### Acceptance Criteria

1. THE App SHALL apply a consistent visual style using a single CSS file that defines typography, color palette, spacing, and layout. No component-level inline styles SHALL override the CSS file's typography, color, or spacing rules.
2. THE App SHALL render without horizontal scrollbars on viewport widths of 360px and above.
3. THE Input_Form fields and interactive controls SHALL have visible focus indicators with at least a 2px outline and a contrast ratio of at least 3:1 against the adjacent background color.
4. THE Balance_Display SHALL appear before the Input_Form and Transaction_List in both DOM order and visual top-to-bottom layout at all supported viewport widths of 360px and above.
