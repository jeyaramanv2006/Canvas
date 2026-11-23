# Refrens Enterprise Invoicing & Financials Architecture Plan (`refrens_plan.md`)

This document is the persistent blueprint for reverse-engineering and integrating the Refrens Financials & Invoicing suite into Canvas, based on the 18-page reference specification (`refrens tables`).

---

## 1. Scope Boundary & Core Directives

> [!IMPORTANT]
> **Strict Scope Boundary**:
> * Only the **Invoicing and Financials** section is within scope.
> * Never modify canvasser visits, master schools directory, user management, approval workflows, or dashboard core logic outside of the financials views.
> * Preserve all existing Canvas business logic: `canvasser_id` attribution, school linkage, commission calculations, and sequential numbering (`ME-QTN-...`, `ME-INV-...`).
> * Execute work in isolated, verifiable batches.

---

## 2. Global Architecture & Navigation Clumping

The suite is structured into two primary expandable/collapsible sidebar modules:

```
├── 🧾 Sales & Invoices [v]
│   ├── Clients & Prospects       (PDF Pages 1–4)
│   ├── Quotation & Estimates     (PDF Pages 4–5, 17) [Priority 1: Real Canvas Data]
│   ├── Proforma Invoices         (PDF Pages 6–7, 17)
│   ├── Tax Invoices              (PDF Pages 8–10, 17)
│   └── Payment Receipts          (PDF Pages 10–11, 18)
│
└── 🛒 Purchases & Expenses [v]
    ├── Vendors & Suppliers       (PDF Pages 11–13)
    ├── Purchases & Expenses      (PDF Pages 13–15, 16) [With Item Grouping: e.g. Men/Women]
    └── Payout Receipts           (PDF Pages 15–16)
```

---

## 3. Detailed PDF Feature Breakdown (Pages 1 – 18)

### Page 1–4: Clients & Prospects (CRM Suite)
* **Table Columns**: Checkbox, Avatar/Logo, Client Name, Client Type (`Prospect` / `Client`), Industry, Phone, Email, Country (`IN`), Currency (`INR`), Status (`Active` / `Churned`), Last Comm, Actions.
* **Inline Actions**: View Client, View Trust Score, Edit, Archive, More (`...`).
* **View Client Drawer (Page 2–4)**:
  * Header: Organization Name, `View Statement` button, Edit, Close.
  * Tabs: `Client Details`, `Contacts`, `Invoices`.
  * Overview: Email (copyable), Address (copyable), Unique Key, Alias, Created On date.
  * Accordion Sections:
    1. `Tax Information`: GSTIN, PAN, Client Type (Regular), GST State (e.g., 33).
    2. `Custom Fields`
    3. `Address`: Street, City, State, Pincode.
    4. `Shipping Details`
    5. `Attachments`
  * Linked Invoices Tab (Page 3): Filters dropdown, table of linked invoices (Date, Invoice #, Currency, Amount, Status badge).

### Page 4–5 & Page 17: Quotations & Estimates
* **Sub-tabs (Page 17)**: `Overview`, `Manage Clients`, `Active`, `Deleted`, `Tag-wise Report`.
* **Top Filters Row**: `Status: All`, `Client: All`, `Contact: All`, `Date Range: All`.
* **Quick KPI Cards**: Total Value Quoted, Quotations Sent, Client Viewed / Seen, Ready for Invoicing.
* **Table Columns**: Checkbox, `#`, `Date`, `+ Expand Line Items`, `Quotation #`, `Quoted To`, `Amount`, `Status` (Sent, Seen, Accepted, Pending, Invoiced), `Payment Date`, `Acceptance Status`, `Quotation Email` (Sending, Delivered, Opened), `Reverse Charge`, `Sub Total`, `Quotation Amount (INR)`, `Tags` (+ Add Tags), `Workflow Name`, `Current Assignee`, `Current Stage`, `Current Status`, `Tax Name`, `Actions`.
* **3-Dots Action Menu (Page 5)**:
  1. Quick Preview (Slide-over drawer using Canvas preview system)
  2. Open / View Document
  3. Edit
  4. Duplicate / Clone
  5. Send for Approval
  6. Copy Quotation Link
  7. Download PDF
  8. Send Email / Whatsapp
  9. Send Reminder by Email / Whatsapp
  10. Convert to Tax Invoice
  11. Convert to Proforma Invoice
  12. Generate Delivery Challan
  13. Convert to Sales Order
  14. Convert to Purchase Order
  15. Delete

### Page 6–7 & Page 17: Proforma Invoices
* **Sub-tabs (Page 17)**: `Overview`, `Suggested`, `Manage Clients`, `Scanned Documents`, `Online Payments`, `Active`, `Recurring`, `Deleted`, `Client Report`.
* **Filters Row**: `Status: All`, `Client: All`, `Contact: All`, `Date Range: All`.
* **Summary Accordion**: `> Proforma Invoice Summary`.
* **Table Columns**: Date, `+ Expand Line Items`, Proforma Invoice #, Billed To, Amount, Status (`Part Paid`, `Overdue`, `Paid`), Payment Date, Acceptance Status, Proforma Email Tracking, Reverse Charge, Sub Total, Proforma Invoice Amount, Tags, Workflow, Assignee, Status, Tax Name, Actions.
* **3-Dots Action Menu (Page 7)**:
  Quick Preview, Open, Edit, Record Payment, Mark Paid, Duplicate, Send for Approval, Copy Link, Download, Send Email/Whatsapp, Send Reminders, Send Payment Receipt, Create Credit Note, Create Debit Note, Remove Payment, View Quotation, Convert to Invoice, Convert to Purchase Order, Generate Delivery Challan, Delete, Cancel, Convert to New Document.

### Page 8–10 & Page 17: Tax Invoices
* **Sub-tabs (Page 17)**: `Overview`, `Suggested`, `Manage Clients`, `Scanned Documents`, `Online Payments`, `Active`, `Recurring`, `Deleted`, `Client Report`.
* **Filters Row**: `Status: All`, `Client: All`, `Contact: All`, `Date Range: All`.
* **Summary Accordion**: `> Invoice Summary`.
* **Table Columns**: Date, `+ Expand Line Items`, Invoice #, Billed To, Amount, Status (`Unpaid`, `Paid`, `Part Paid`), Payment Date, Acceptance Status, E-invoice Details, E-invoice Ack No, E-invoice Ack Date, E-way Bill No, E-way Bill Date, Invoice Email Tracking, Reverse Charge, Sub Total, Invoice Amount in INR, Tags, Scanned Documents, Workflow, Assignee, Tax Name, Actions.
* **3-Dots Action Menu (Page 9–10)**:
  Quick Preview, Open, Edit, Record Payment, Mark Paid, Duplicate, Send for Approval, Copy Invoice Link, Download, Send Email/Whatsapp, Send Reminders, Create Credit Note, Create Debit Note, GSTR-1 Category, Convert to Purchase Order, Generate Delivery Challan, Delete, Cancel, Convert to New Document.

### Page 10–11 & Page 18: Payment Receipts (Sales Inward)
* **Sub-tabs (Page 18)**: `Overview`, `Active`, `Deleted (New)`, `Tag-wise Report`.
* **Filters Row**: `Status: All`, `Client: All`, `Contact: All`, `Date Range: All`.
* **Table Columns**: Date, `+ Expand Invoices`, Payment Receipt #, Billed To, Amount, Status (`Settled`, `Cancelled`), Payment Receipt Email, Tax Name, Actions.
* **3-Dots Action Menu (Page 11)**:
  Quick Preview, Open, Edit, Download, Send Email, Send Whatsapp, View Client Statement, View Ledger Statement, Delete.

### Page 11–13: Vendors & Suppliers
* **Top Filters Bar (Page 12)**: `All`, `Active`, `Archived`, `Vendor Ageing Report`, `Vendor Outstanding Report`.
* **Table Columns**: Checkbox, Avatar/Logo, Vendor Name, Industry, Phone, Email, Country (`IN`), Vendor Currency (`INR`), Status (`Active`), Last Comm, Actions.
* **Actions**: View Vendor, View Trust Score, Edit, Archive, More (`...`).
* **View Vendor Drawer (Page 12)**:
  * Header: Vendor Name, `View Statement`, Edit, Close.
  * Tabs: `Vendor Details`, `Contacts`, `Purchases`.
  * Overview: Address, Unique Key, Alias, Created On date.
  * Accordion Sections: `Tax Information` (GSTIN, PAN, Client Type, GST State), `Custom Fields`, `Address`.
* **3-Dots Action Menu (Page 13)**:
  View Vendor, Link Contact, Edit, Archive, Vendor Statement, Ledger Statement, View Party Transaction Report, Activity History, See All Invoices, See All Quotations, Create Expenditure, Create Purchase Order, Remove as Vendor.

### Page 13–15 & Page 16: Purchases & Expenses (Vendor Bills Register)
* **Sub-tabs (Page 16)**: `Overview`, `Suggested`, `Manage Vendors`, `Scanned Documents`, `Active`, `Recurring`, `Deleted`, `Vendor Report`, `Tag-wise Report`, `Project-wise P&L`.
* **Filters Row**: `Status: All`, `Vendor: All`, `Contact: All`, `Date Range: All`, `Expenditure Type: All`, `Acknowledgement Status: All`.
* **Table Columns**: Expense Date, `+ Expand Line Items`, Invoice #, Vendor, Amount, Status (`Part Paid`, `Overdue`, `Paid`), Payment Date, Expenditure ID (`#A00001 Created on...`), Created At, Acknowledged, Petty Expenditure, Acceptance Status, Email Vendor, Reverse Charge, Sub Total, Expenditure Amount in INR, Tags, Scanned Documents, Workflow, Assignee, Tax Name, Actions.
* **Item Grouping Feature (PDF Page 14)**:
  * Critical Requirement: Grouped items (e.g. `WOMENS` group containing items, followed by `MENS` group containing items, each with individual size/qty/rates and group subtotals).
* **3-Dots Action Menu (Page 15)**:
  Quick Preview, Open, Edit, Mark Paid, Duplicate, Send for Approval, Copy Purchases and Expenses Link, Download, Send Email/Whatsapp, Send Payment Receipt, Remove Payment, Delete, Cancel, Convert to New Document.

### Page 15–16: Payout Receipts (Vendor Outward)
* **Sub-tabs (Page 16)**: `Overview`, `Active`, `Deleted`.
* **Filters Row**: `Status: All`, `Vendor: All`, `Contact: All`, `Date Range: All`.
* **Table Columns**: Date, `+ Expand Purchases`, Receipt No, Vendor / Client, Amount, Type (`Payout`), Status (`Settled`, `Advance`), Email Vendor (`Not Sent (Send)`), Tax Name, Actions.
* **3-Dots Action Menu (Page 16)**:
  Quick Preview, Open, Edit, Download, Send Email, Send Whatsapp, View Vendor Statement, View Ledger Statement, Delete.

---

## 4. Execution Batches (Staged Roadmap)

```mermaid
flowchart TD
    B1["Batch 1: Shell & Navigation Architecture"] --> B2["Batch 2: Quotations Module (Refrens UI + Backend)"]
    B2 --> B3["Batch 3: Clients & Prospects (CRM Suite)"]
    B3 --> B4["Batch 4: Proforma & Tax Invoices Enhancement"]
    B4 --> B5["Batch 5: Payment Receipts (Sales Inward)"]
    B5 --> B6["Batch 6: Vendors & Suppliers"]
    B6 --> B7["Batch 7: Purchases & Expenses (With Item Grouping)"]
    B7 --> B8["Batch 8: Payout Receipts & Final Integration"]
```

### Batch 1: Shell & Navigation Architecture [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Establish the two-column Refrens layout within `InvoicingModule.jsx` without breaking any existing functionality.
* **Deliverables**:
  1. Collapsible left sidebar with the two parent dropdowns:
     * `🧾 Sales & Invoices` (Clients, Quotations, Proforma, Invoices, Payment Receipts)
     * `🛒 Purchases & Expenses` (Vendors, Purchases & Expenses, Payout Receipts)
  2. Standardized Refrens header with breadcrumbs (`Sales & Invoices / ...`), top search bar, and sync button.
  3. Top sub-tab bar and filter dropdown bar (PDF pages 16–18) dynamically rendering per active module.
* **Verification**: `npm run build` in `frontend` passes; seamless tab switching across all 8 sub-views; all backend test suites passing.

### Batch 2: Quotations Module Overhaul [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Full Refrens UI table and actions for Quotations, powered by live Canvas database data.
* **Deliverables**:
  1. Quick KPI summary cards (Total Quoted, Sent, Viewed, Ready for Invoicing) with dynamic calculations.
  2. 20-column Refrens Quotations table with selection checkboxes, sorting, status badges, payment terms, acceptance status, email delivery indicators, reverse charge, subtotal, INR formatting, tags, workflow, assignee, stage, and tax columns.
  3. Inline `+` expandable row line items breakdown table with HSN/SAC, sizes, rates, discounts, GST rates, place of supply, and terms.
  4. 3-dots actions menu popover with all 15 Refrens actions (Quick Preview, Open Full View, Edit, Duplicate, Send for Approval, Copy Quotation Link, Download PDF, Send Email, Send WhatsApp, Send Reminder, Convert to Invoice, Convert to Proforma, Delivery Challan, Sales Order, Delete).
  5. Quick preview slide-over right drawer (PDF Page 5) rendering complete Murugan Enterprises header, client info, itemized table, tax computation, and authorized signatory seal.
  6. Floating bulk actions bar when rows are selected (Export CSV, Bulk Reminders, Deselect).
  7. Floating feedback toast notification system.
  8. Navigation icons: exact 1:1 match to Refrens sidebar screenshot (`SalesInvoicesIcon` and `PurchasesExpensesIcon`).
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend test suites passing (10 API integration tests + Role approvals + Master schools governance).

### Batch 3: Clients & Prospects (CRM Suite) [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Client directory with detailed profile drawer and linked invoice history (PDF Pages 1–4).
* **Deliverables**:
  1. Backend table `clients` in SQLite (`canvas.db`) and PostgreSQL adapter (`pgAdapter.js`) with 30 seeded institutional accounts from existing invoices, quotes, and master schools.
  2. API endpoints: `GET /api/clients`, `GET /api/clients/:id`, `POST /api/clients`, `PUT /api/clients/:id`, `DELETE /api/clients/:id` with dynamic live calculations (`invoicesCount`, `totalInvoiced`, `totalPaid`, `outstandingBalance`, `quotesCount`, `totalQuoted`, `lastComm`).
  3. Frontend API client methods in `mockApi.js` (`getClients`, `getClientById`, `addClient`, `updateClient`, `deleteClient`) with cache invalidation.
  4. 12-column Refrens CRM Table (PDF Page 1) with multi-selection checkbox, avatar initials, client name & metadata subtitle, Client/Prospect badges, Industry, Phone with click-to-call, Email with click-to-copy, Country `IN`, Currency `INR`, Status pill, Trust Score badge (95% Excellent with shield icon), Last Communication date, and sticky right Actions column.
  5. 5 Row Action Shortcuts: Eye (View Profile Drawer), ExternalLink (Open Linked Invoices/Quotes Tab), Edit (Edit Client Modal), Copy (Duplicate/Copy Profile Details), and 3-dots More Actions popover (View Profile, View Statement, Create Quotation, Create Tax Invoice, Archive Client, Delete Client).
  6. Top search bar, Client Type filter (`All`, `Client`, `Prospect`), Status filter (`All`, `Active`, `Archived`, `Churned`), Bulk selection bar with CSV Export, and `+ Add Client` primary button.
  7. View Client Slide-Over Drawer (PDF Pages 2–4) with 3 tabs:
     * `Client Details`: Quick info boxes (Email, Phone, Unique Key, Created On) + 4 collapsible accordions (`Tax Information`, `Billing Address`, `Shipping Details`, `Custom Fields & Account Notes`).
     * `Contacts`: Primary institutional contact card with direct Call, WhatsApp, and Email triggers + secondary Accounts & Finance desk.
     * `Invoices & Quotations`: 4 financial KPI metric cards + linked Tax Invoices table and Quotations table.
  8. Floating Add / Edit Client Modal with form fields for Name, Relationship Type, Industry, Contact, Designation, Phone, Email, GSTIN, PAN, GST State, Street Address, City, State, Pincode, and Notes.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend integration test suites passing (10 API integration tests + Role approvals + Master schools governance); live DB seeded with 30 verified clients; CRUD operations verified via node CLI.

### Batch 4: Proforma Invoices & Tax Invoices Enhancement [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Upgrade Proforma and Tax Invoice views with full Refrens column set, 3-dots action menus, and modal parity.
* **Deliverables**:
  1. Summary accordion cards (`Proforma Invoice Summary`, `Invoice Summary`) with dynamic calculation from live records.
  2. Expanded line items breakdown drawer.
  3. E-invoice & E-way bill metadata display and actions.
  4. 3-dots actions menu with portal rendering and edge detection.
* **Verification**: `npm run build` passes; full parity in `InvoiceDocumentModal` for document status, payment status, paid amount, tags, and canvasser.

### Batch 5: Payment Receipts (Sales Inward) [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Align inward payment receipts with Refrens layout.
* **Deliverables**:
  1. Payment receipts register with status (`Completed`, `Pending Verification`, `Reconciled`) and email tracking badges.
  2. `+ Expand Invoices` drawer showing linked invoice details.
  3. 3-dots action menu with portal rendering.
  4. Edit Payment modal with live invoice balance adjustment and tag management.
* **Verification**: Record and edit payment, verify receipt view, verify automatic invoice balance adjustment.

### Batch 6: Purchases & Expenses: Vendors & Suppliers [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Vendor directory with tax profiling and supplier statements.
* **Deliverables**:
  1. Backend table `vendors` in SQLite and PostgreSQL.
  2. API endpoints: `GET /api/financials/vendors`, `POST`, `PUT`, `DELETE`.
  3. Vendors table with `All`, `Active`, `Archived` filter bar and sticky actions with scroll-persistent border.
  4. View Vendor Slide-Over Drawer with `Tax Information` (GSTIN, PAN, State), `Custom Fields`, `Address`, and linked purchases tab.
  5. Add/Edit Vendor modal with Country, Currency, and Status controls.
* **Verification**: Create and edit vendor, verify drawer display and tax details.

### Batch 7: Purchases & Expenses: Vendor Bills & Grouped Items [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Vendor bill register supporting grouped line items (e.g., Men/Women sections).
* **Deliverables**:
  1. Backend table `purchase_bills` in SQLite and PostgreSQL.
  2. API endpoints: `GET /api/financials/purchases`, `POST`, `PUT`, `DELETE`.
  3. Comprehensive table with sub-tabs and filter bar (PDF page 16).
  4. **Item Grouping Engine**: Support categorized item sections (e.g., `WOMENS`, `MENS`) with individual sizes, quantities, rates, and section subtotals in both the expanded drawer and Quick Preview slide-over.
  5. 3-dots action menu and tag management.
* **Verification**: Add and edit bill with grouped line items (Men/Women), verify subtotal calculations, dynamic outflow graph, and preview drawer.

### Batch 8: Payout Receipts & Final Integration [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Complete outward payment register and end-to-end reconciliation.
* **Deliverables**:
  1. Backend table `payout_receipts` in SQLite and PostgreSQL.
  2. API endpoints: `GET /api/financials/payouts`, `POST`, `PUT`, `DELETE`.
  3. Payout receipts register with `+ Expand Purchases`, Payout Type (`Bill Settlement` vs `Vendor Advance`), and advance/settled status.
  4. 3-dots action menu (Vendor statement, ledger, delete) with portal rendering.
  5. Dynamic Payout outflow charts and summary accordions.
  6. Comprehensive audit check across SQLite, PostgreSQL, and frontend build.
* **Verification**: Record and edit payout against a bill, check balance reduction, run full test suite with 100% passing tests.

---

## 5. External Integration Requirements (Third-Party Inputs Needed)

The financial suite is built with clean fallbacks for offline and browser-assisted operation. The following 4 features require external credentials, accounts, or gateways for full cloud-level background automation:

1. **Direct SMTP Email Dispatch (`Send Email`)**
   - *Current Behavior*: Launches local email client via `mailto:` with pre-populated subjects and billing bodies.
   - *External Inputs Needed*: External SMTP provider (e.g., AWS SES, SendGrid, Resend, or Google Workspace SMTP relay) with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` added to `backend/.env`.

2. **WhatsApp Automation (`Send WhatsApp`)**
   - *Current Behavior*: Opens `https://wa.me/{phone}?text={encoded_message}` in a new tab with pre-formatted document details.
   - *External Inputs Needed*: Meta WhatsApp Business Cloud API developer credentials (`WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_ACCESS_TOKEN`) and approved WhatsApp message templates.

3. **Government E-Invoice IRN & E-Way Bill Generation**
   - *Current Behavior*: Records internal invoice status and allows manual reference numbers/dates.
   - *External Inputs Needed*: Direct integration with the NIC GST E-Invoice API or an authorized GST Suvidha Provider (GSP), requiring active corporate GSTIN, GSP Client ID, Client Secret, API Username, Password, and digital authentication tokens.

4. **Instant Bank Disbursal (`API Banking Payouts`)**
   - *Current Behavior*: Records the internal payout voucher and reconciles linked purchase invoices.
   - *External Inputs Needed*: Corporate API Banking account (e.g., RazorpayX, Cashfree Payouts, or ICICI CIB Corporate Banking API) with live API keys (`BANK_API_KEY`, `BANK_API_SECRET`), disbursal account number, and webhook secrets.

