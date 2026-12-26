# Canvas — Field Sales Automation (SFA) & Light ERP / Billing

A full-stack **canvassing tracker, CRM, and light ERP** that manages field canvassers as users, captures their canvassing activity in real time, and feeds that data directly into **sales, quotations, invoicing, purchase bills, vendor management, and inventory tracking**.

## Architecture

```text
┌──────────────────────────┐       REST (JWT Auth)      ┌──────────────────────────────┐
│   React 19 + Vite 8 SPA  │ ◄────────────────────────► │   Express 4 API Server       │
│   Tailwind + Recharts    │                            │   RBAC + Audit Diff Engine   │
│   pdfmake (Client PDF)   │                            │   Billing + Stock Ledger     │
└──────────────────────────┘                            └──────────────┬───────────────┘
                                                                       │
                                                       ┌───────────────┴───────────────┐
                                                       ▼                               ▼
                                               Neon PostgreSQL                  ImageKit / SMTP
                                                 (Required)                       (Optional)
```

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router v6, Tailwind CSS 3, Framer Motion, Recharts, Lucide React, `pdfmake`
- **Backend:** Node.js (ES Modules), Express 4, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`
- **Database:** Neon PostgreSQL via `pg` *(originally bridged through `pgAdapter.js` and migrated completely to PostgreSQL)*
- **Optional Integrations:** ImageKit (field photo uploads), Nodemailer (SMTP document dispatch)

## Core Capabilities

- **Canvasser Management & Field Tracking:** Manage canvassers as scoped user accounts, log visits and follow-ups against a centralized customer/institution catalog, attach field photos, and monitor performance.
- **Visit-to-Billing Pipeline:** Turn canvassing activity directly into Quotations, Proforma Invoices, Tax Invoices, and Payment Receipts with GST-compliant PDF generation in the browser via `pdfmake`.
- **Purchase Bills, Vendors & Inventory:** Manage vendor profiles, record purchase bills, and maintain a digital stock ledger with item-level inventory movements.
- **Role-Based Access & Approvals:** Scoped access for `Executive` (ceo, cfo, cco, cso), `admin/manager`, and `canvasser` (cvs) roles, with CEO maker-checker approval queues for sensitive user and master-record changes.
- **Field-Level Audit Trail:** The audit section records actor, role, timestamp, and before/after values on every visit update.
- **Executive MIS & Analytics:** Aggregated revenue, receivables aging brackets, commission calculations, and monthly velocity trends across dynamic client-side time scopes.

## Engineering & Performance Highlights

- **Smart Indexing & Debounced Search:** Multi-strategy PostgreSQL indexing (composite, partial, functional, and trigram) paired with debounced, bounded search queries keeps lookups fast as data scales.
- **On-Demand Data Fetching:** List views return lightweight summaries and counts first, deferring heavy detail payloads until a user actually opens a record so screens render faster.
- **Layered Caching & Response Compression:** Gzip HTTP compression, in-memory server caching with `304` ETag revalidation, and targeted client-side cache invalidation cut redundant network traffic.
- **Serverless-Ready Database Lifecycle:** Short idle pool timeouts and lightweight production startup checks reduce cold-start latency and unnecessary database compute usage.
- **Client-Offloaded PDFs & Lean Storage:** Generates vector PDFs in the browser to keep server CPU free, and blocks raw Base64 media from bloating the database.

## Prerequisites

- Node.js and `npm`
- A PostgreSQL connection string (Neon PostgreSQL) — the backend exits immediately if `DATABASE_URL` is unset (`backend/database/db.js`).

## Quick Start

1. **Install dependencies:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Set `DATABASE_URL` and `JWT_SECRET` in `backend/.env`. `frontend/.env` defaults to `VITE_API_URL=http://localhost:5000/api`.

3. **Run backend and frontend** (in separate terminals):
   ```bash
   # Terminal 1 — API server (http://localhost:5000)
   cd backend && npm run dev

   # Terminal 2 — Vite dev server
   cd frontend && npm run dev
   ```
   From the repo root, you can also run `npm run start:backend` and `npm run dev`.

4. **Verify the API is running:**
   ```bash
   curl http://localhost:5000/api/health
   ```
   Expected response:
   ```json
   {
     "status": "ok",
     "service": "Canvas API Backend",
     "timestamp": "2026-12-26T00:00:00.000Z"
   }
   ```

5. **Run backend tests:**
   ```bash
   cd backend && npm test
   ```

## Environment Variables

| Variable | File | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `backend/.env` | Yes | Neon PostgreSQL connection string |
| `PORT` | `backend/.env` | No | API server port (defaults to `5000`) |
| `JWT_SECRET` | `backend/.env` | Yes (prod) | Secret for signing JWT bearer tokens |
| `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT` | `backend/.env` | No | ImageKit cloud uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME` | `backend/.env` | No | Email delivery via Nodemailer |
| `VITE_API_URL` | `frontend/.env` | Yes | Backend API base URL (must include `/api`) |
