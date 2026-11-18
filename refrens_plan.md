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
* **Goal**: Upgrade Proforma and Tax Invoice views with full Refrens column set and 3-dots action menus.
* **Deliverables**:
  1. Summary accordion cards (`Proforma Invoice Summary`, `Invoice Summary`) with financial KPIs (Total Value, Overdue, Paid, Unpaid) and collapsible toggle.
  2. Proforma Invoices: 20-column table + 4 row shortcuts + 21-action popover + expandable line items drawer.
  3. Tax Invoices: 26-column table + 5 row shortcuts + 18-action popover + expandable line items drawer + E-way / IRN metadata display.
  4. Dedicated sticky right action column (`w-[170px]`, `min-w-[170px]`, `z-20`) with solid hover background matching row state and zero overlap.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all 10 API integration tests passing; line items expander, quick preview, and modals fully functional.

### Batch 5: Payment Receipts (Sales Inward) [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Align inward payment receipts with Refrens layout (PDF Pages 10–11 & 18).
* **Deliverables**:
  1. `> Payment Receipt Summary` accordion + financial status distribution cards (Total Collected, Settled, Pending Clearance, Cancelled/Bounced).
  2. 12-column Refrens Payment Receipts Table (`Date`, `#`, `+`, `Receipt #`, `Billed To`, `Amount Received`, `Status` [Settled, Pending Clearance, Cancelled], `Payment Mode` [NEFT/RTGS/UPI/Cash], `Receipt Email` [Email Delivered badge], `Tags`, `Tax Name`, and sticky `Actions`).
  3. 4 Direct Row Shortcuts: Quick Preview (Eye), Open Full View (ExternalLink), Download PDF (Download), More (`...`).
  4. 9-Action Popover Menu on `...` (PDF Page 11): Quick Preview, Open Full Document, Edit Receipt, Download PDF, Send Email, Send WhatsApp, View Client Statement, View Ledger Statement, Delete Receipt.
  5. Expandable Linked Invoices Row (`colSpan={13}`) displaying linked invoice number, date, total, payment received, remaining balance, and invoice status.
  6. Floating bulk actions bar when receipts are selected (Receipts Selected, Export CSV, Send Receipts, Clear Selection).
  7. Empty state fallback when no receipts match filters.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend test suites passing (10 API integration tests + Role approvals + Master schools governance); dedicated sticky action column prevents overlap.

### Batch 6: Purchases & Expenses: Vendors & Suppliers [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Vendor directory with tax profiling and supplier statements (PDF Pages 11–13).
* **Deliverables**:
  1. Backend table `vendors` in SQLite (`canvas.db`) and PostgreSQL (`pgAdapter.js`) with 8 initial supplier accounts seeded (including `EBI fashion` and `ACTIVE FOOT MART` directly from the Refrens specification).
  2. REST API endpoints: `GET /api/financials/vendors`, `GET /api/financials/vendors/:id`, `POST`, `PUT`, `DELETE` with automatic sequential numbering (`VND-0001`, `VND-0002`...).
  3. Frontend API client methods in `mockApi.js` (`getVendors`, `getVendorById`, `addVendor`, `updateVendor`, `deleteVendor`) with cache invalidation.
  4. 10-Column Refrens Vendors Table (PDF Page 12) with multi-selection checkboxes, avatar initial badge, business name & metadata subtitle, phone with click-to-call, email with click-to-copy, country (`IN`), vendor currency (`INR`), status (`Active` / `Archived`), last comm date, and dedicated sticky right actions column.
  5. 4 Direct Row Shortcuts: View Vendor (Eye), View Trust Score (ShieldCheck), Edit Vendor (Edit2), Archive Vendor (Archive), and More (`...`).
  6. 13-Action Popover Menu matching PDF Page 13: View Vendor, Link Contact, Edit, Archive, Vendor Statement, Ledger Statement, View Party Transaction Report, Activity History, See All Invoices, See All Quotations, Create Expenditure, Create Purchase Order, Remove as Vendor.
  7. View Vendor Slide-Over Drawer (PDF Page 12 - "on clicking view vendor") with 3 tabs:
     - `Vendor Details`: Avatar card + 3-box metadata (Unique Key, Alias, Created On) + 3 collapsible accordions (`Tax Information` [GSTIN, PAN, Client Type, GST State], `Custom Fields`, `Address`).
     - `Contacts`: Primary supplier representative card with direct Call, WhatsApp, and Email triggers + secondary supply desk.
     - `Purchases`: 3 summary KPI cards (Total Purchases, Total Paid, Outstanding Balance) + linked purchase bills table.
  8. Floating Add / Edit Vendor Modal with comprehensive profile and tax fields.
  9. Top search bar, status filter (`All`, `Active`, `Archived`), and bulk action bar with CSV export.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend test suites passing (10 API integration tests + Role approvals + Master schools governance); live DB seeded with 8 verified suppliers.

### Batch 7: Purchases & Expenses: Vendor Bills & Grouped Items [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Vendor bill register supporting grouped line items (e.g., Men/Women sections) matching Refrens PDF Pages 13–15 & Page 16.
* **Deliverables**:
  1. Backend table `purchase_bills` in SQLite (`canvas.db`) and PostgreSQL (`pgAdapter.js`) with 28 columns (`id`, `invoice_number`, `vendor_id`, `vendor_name`, `expense_date`, `due_date`, `payment_date`, `amount`, `amount_paid`, `due_amount`, `subtotal`, `tax_total`, `tax_name`, `status`, `expenditure_type`, `petty_expenditure`, `acceptance_status`, `email_status`, `reverse_charge`, `acknowledged`, `workflow_name`, `current_assignee`, `current_stage`, `current_status`, `scanned_documents`, `tags`, `groups`, `notes`).
  2. Automatic sequential bill generator (`#A00001`, `#A00002`...) and seeded historical records (`A00001` ACTIVE FOOT MART ₹49,980 with WOMENS & MENS shoe groups matching PDF Page 14 down to the exact rupee; `A00002` EBI fashion ₹85,004.72 matching PDF Pages 15–16; `A00003` Arvind Mills Ltd ₹124,500).
  3. REST API endpoints: `GET /api/financials/purchases`, `GET /api/financials/purchases/:id`, `POST /api/financials/purchases`, `PUT /api/financials/purchases/:id`, `DELETE /api/financials/purchases/:id` (with soft delete to status `Deleted` and `force=true` hard delete).
  4. Frontend API client methods in `mockApi.js` (`getPurchases`, `getPurchaseById`, `addPurchase`, `updatePurchase`, `deletePurchase`) with multi-layer session cache invalidation.
  5. Top sub-tab bar and filters bar (PDF Page 16): `Status: All`, `Vendor: All`, `Contact: All`, `Date Range: All`, `Expenditure Type: All` (`Regular`, `Petty`, `Recurring`), `Acknowledgement Status: All` (`Acknowledged`, `Pending`).
  6. 26-column Refrens table (PDF Pages 13 & 16) with multi-selection checkboxes, `#`, `Expense Date`, `+ Expand Line Items`, `Invoice #`, `Vendor`, `Amount`, `Status` (with `Due on <date>` underneath), `Payment Date`, `Expenditure ID` (`#A00001` + `Created on...`), `Created At`, `Acknowledged`, `Petty Expenditure`, `Acceptance Status`, `Email Vendor`, `Reverse Charge`, `Sub Total`, `Expenditure Amount in INR`, `Tags`, `Scanned Documents`, `Workflow Name`, `Current Assignee`, `Current Stage`, `Current Status`, `Tax Name`, and dedicated sticky right `Actions` column (`w-[170px] min-w-[170px] z-20`) with shadow elevation.
  7. **Item Grouping Engine** (PDF Page 14): Expandable row drawer (`colSpan={26}`) rendering categorized item sections (`WOMENS`, `MENS`) with individual sizes, quantities, rates, amounts, IGST%, individual section subtotals row, and grand summary bar.
  8. 4 Direct Row Shortcuts: Quick Preview (Eye), Open Full View (ExternalLink), Edit (Edit2), Payment/History (Clock).
  9. 15-Action Popover Menu matching PDF Page 15: Quick Preview, Open, Edit, Mark Paid, Duplicate, Send for Approval, Copy Link, Download, Send Email, Send Whatsapp, Send Payment Receipt, Remove Payment, Delete, Cancel, Convert to New Document.
  10. Quick Preview Slide-Over Drawer (PDF Page 14) with status badge, purchase header, side-by-side purple cards (`Billed By: ACTIVE FOOT MART`, `Billed To: MURUGAN ENTERPRISES`), supply location lines, full grouped items breakdown table with section subtotals, and right-aligned financial totals box (Amount ₹47,600.00, IGST ₹2,380.00, Total ₹49,980.00, Paid [₹25,390.00], Due ₹24,590.00).
  11. Floating Add / Edit Expense Modal with interactive Item Grouping Engine Builder.
  12. Floating bulk selection bar with CSV export and batch action support.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend test suites pass 100%; database seeded with exact PDF Page 14 bill `A00001` and PDF Page 15 `A00002`; quick preview drawer and inline line-item drawer render grouped calculations perfectly.

### Batch 8: Payout Receipts & Final Integration [STATUS: IMPLEMENTED & TESTED]
* **Goal**: Complete outward payment register and end-to-end reconciliation matching Refrens PDF Pages 15–16.
* **Deliverables**:
  1. Backend table `payout_receipts` in SQLite (`canvas.db`) and PostgreSQL (`pgAdapter.js`) with schema (`id`, `receipt_no`, `date`, `vendor_id`, `vendor_name`, `amount`, `type`, `status`, `payment_mode`, `reference_no`, `email_status`, `tax_name`, `notes`, `tags`, `linked_purchases`, timestamps).
  2. Seeded historical records matching PDF Page 15: `A00002` (ACTIVE FOOT MART, Nov 16, 2026, ₹25,390.00, Settled, linked to Bill `A00001`), `A00001` (EBI fashion, Feb 24, 2026, ₹85,004.72, Advance, linked to Bill `A00002`).
  3. REST API endpoints: `GET /api/financials/payouts`, `GET /api/financials/payouts/:id`, `POST /api/financials/payouts`, `PUT /api/financials/payouts/:id`, `DELETE /api/financials/payouts/:id`.
  4. **End-to-End Reconciliation Engine**: Auto-generation of sequential `#A00001` vouchers, live balance deduction on linked purchase bills (updating `amount_paid`, `due_amount`, `status`, and `payment_date`), and full balance reversal upon voucher deletion.
  5. Frontend API client methods in `mockApi.js` (`getPayouts`, `getPayoutById`, `addPayout`, `updatePayout`, `deletePayout`) with multi-layer session cache invalidation across payouts, purchases, and vendors.
  6. Sub-tabs and filter bar (PDF Page 16): `Overview`, `Active`, `Deleted`; `Filters: Active`, `Status: All` (`All`, `Settled`, `Advance`, `Cancelled`), `Vendor: All`, `Contact: All`, `Date Range: All`, `Reset`, `Save as Report`, and `Download CSV`.
  7. Collapsible accordion: `> Payout Receipt Summary` with 4 KPI cards (Total Disbursed, Settled Payouts, Advance Payouts, Cancelled/Pending).
  8. 12-Column Refrens Table (PDF Page 15 & 16) with multi-selection checkboxes, `#`, `Date`, `+ Expand Purchases`, `Receipt No`, `Vendor / Client`, `Amount`, `Type`, `Status` (Settled/Advance badges), `Email Vendor` (`Not Sent (Send)` trigger), `Tax Name` (`GST`), and dedicated sticky right `Actions` column (`w-[170px] min-w-[170px] z-20`) with shadow elevation.
  9. Expandable linked purchases drawer (`colSpan={12}`) displaying allocated bill breakdown table (Bill #, Bill Date, Vendor Invoice #, Total Bill Amount, Allocated in this Payout, Remaining Due, Bill Status) and direct shortcut to view the linked bill.
  10. 4 Direct Row Shortcuts: Quick Preview (Eye), Open Full View (ExternalLink), Edit (Edit2), More (`...`).
  11. 9-Action Popover Menu matching PDF Page 16: Quick Preview, Open, Edit, Download, Send Email, Send Whatsapp, View Vendor Statement, View Ledger Statement, Delete.
  12. Quick Preview Slide-Over Drawer for Payouts with voucher metadata, side-by-side purple cards (`Paid To: ACTIVE FOOT MART` and `Paid By: MURUGAN ENTERPRISES`), linked purchases allocation table, total disbursed box, and authorized signatory seal.
  13. Floating Add / Edit Payout Modal with live vendor picker and one-click purchase bill allocation.
  14. Floating bulk selection bar with CSV export and batch mark-settled action.
* **Verification**: `npm run build` in `frontend` passes with 0 errors; all backend test suites pass 100%; database seeded with exact PDF Page 15 records; creation and deletion tests verify automated reconciliation with purchase bills down to the exact rupee.
