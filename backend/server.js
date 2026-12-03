import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB } from './database/db.js';
import { authenticateToken, requireAdmin, requireCEO } from './middleware/auth.js';
import * as authController from './controllers/authController.js';
import * as visitsController from './controllers/visitsController.js';
import * as auditController from './controllers/auditController.js';
import * as dashboardController from './controllers/dashboardController.js';
import * as financialsController from './controllers/financialsController.js';
import * as userManagementController from './controllers/userManagementController.js';
import * as masterSchoolsController from './controllers/masterSchoolsController.js';
import * as uploadController from './controllers/uploadController.js';
import * as assistantController from './controllers/assistantController.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize database schema and seeds (SQLite or PostgreSQL / Neon)
await initDB();

// Middlewares
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Murugan Canvass API Backend', timestamp: new Date().toISOString() });
});

// ── Authentication Endpoints ─────────────────────────────────────────────────
app.post('/api/login', authController.login);
app.post('/api/auth/login', authController.login);
app.get('/api/auth/me', authenticateToken, authController.getCurrentUser);
app.post('/api/auth/reset-password', authenticateToken, authController.resetUserPassword);

// ── Strict Role-Based User Management & Approval Workflow ────────────────────
app.get('/api/users', authenticateToken, userManagementController.getUsers);
app.post('/api/users', authenticateToken, requireAdmin, userManagementController.createUser);
app.put('/api/users/:id/role', authenticateToken, requireAdmin, userManagementController.updateUserRole);
app.delete('/api/users/:id', authenticateToken, requireAdmin, userManagementController.deleteUser);
app.post('/api/users/:id/pause', authenticateToken, requireAdmin, userManagementController.pauseUser);
app.post('/api/users/:id/resume', authenticateToken, requireAdmin, userManagementController.resumeUser);
app.post('/api/users/:id/reset-password', authenticateToken, requireAdmin, userManagementController.triggerPasswordReset);

// CEO Pending Approval Queue & Submitter Notifications
app.get('/api/approvals', authenticateToken, requireCEO, userManagementController.getPendingApprovals);
app.get('/api/approvals/my', authenticateToken, requireAdmin, userManagementController.getMyApprovals);
app.post('/api/approvals/my/mark-seen', authenticateToken, requireAdmin, userManagementController.markMyApprovalsSeen);
app.delete('/api/approvals/my/:id', authenticateToken, requireAdmin, userManagementController.deleteMyApproval);
app.delete('/api/approvals/my', authenticateToken, requireAdmin, userManagementController.clearDecidedMyApprovals);
app.post('/api/approvals/:id/decide', authenticateToken, requireCEO, userManagementController.decideApproval);
app.post('/api/approvals/:id/decision', authenticateToken, requireCEO, userManagementController.decideApproval);

// ── Visits Endpoints (Canvasser & Admin with Audit Trail) ─────────────────────
app.get('/api/visits', authenticateToken, visitsController.getVisits);
app.get('/api/visits/:id', authenticateToken, visitsController.getVisitById);
app.post('/api/visits', authenticateToken, visitsController.createVisit);
app.put('/api/visits/:id', authenticateToken, visitsController.updateVisit);
app.patch('/api/visits/:id', authenticateToken, visitsController.updateVisit);
app.delete('/api/visits/:id', authenticateToken, visitsController.deleteVisit);
app.post('/api/visits/:id/verify-discovery', authenticateToken, requireAdmin, visitsController.verifySchoolDiscovery);

// Aliases for Admin specific visit routes
app.get('/api/admin/visits', authenticateToken, requireAdmin, visitsController.getVisits);
app.put('/api/admin/visits/:id', authenticateToken, requireAdmin, visitsController.updateVisit);
app.delete('/api/admin/visits/:id', authenticateToken, requireAdmin, visitsController.deleteVisit);
app.post('/api/admin/visits/:id/verify-discovery', authenticateToken, requireAdmin, visitsController.verifySchoolDiscovery);

// ── Cloud Image & Attachment Upload (ImageKit.io) ────────────────────────────
app.post('/api/upload/image', authenticateToken, uploadController.uploadImage);

// ── Audit Logs Endpoints (Admin Access) ───────────────────────────────────────
app.get('/api/audit-logs', authenticateToken, auditController.getAuditLogs);

// ── Analytics & Leaderboard Endpoints ─────────────────────────────────────────
app.get('/api/admin/dashboard', authenticateToken, dashboardController.getDashboardStats);
app.get('/api/dashboard/stats', authenticateToken, dashboardController.getDashboardStats);
app.get('/api/admin/team', authenticateToken, dashboardController.getCanvasserLeaderboard);
app.get('/api/leaderboard', authenticateToken, dashboardController.getCanvasserLeaderboard);
app.get('/api/ceo/executive-mis', authenticateToken, dashboardController.getCEOExecutiveMIS);
app.get('/api/ceo/mis', authenticateToken, dashboardController.getCEOExecutiveMIS);

// ── Master Schools Institutional Catalog (SQLite) ───────────────────────────
app.get('/api/master-schools', authenticateToken, masterSchoolsController.getMasterSchools);
app.get('/api/master-schools/export', authenticateToken, masterSchoolsController.exportMasterSchoolsCSV);
app.get('/api/master-schools/districts', authenticateToken, masterSchoolsController.getSchoolDistricts);
app.get('/api/master-schools/:id/portfolio', authenticateToken, masterSchoolsController.getSchoolPortfolio);
app.get('/api/master-schools/:id', authenticateToken, masterSchoolsController.getMasterSchoolById);
app.post('/api/master-schools', authenticateToken, requireAdmin, masterSchoolsController.createMasterSchool);
app.put('/api/master-schools/:id', authenticateToken, requireAdmin, masterSchoolsController.updateMasterSchool);
app.delete('/api/master-schools/:id', authenticateToken, requireAdmin, masterSchoolsController.deleteMasterSchool);

// ── Financials: Products, Quotations, Proforma Invoices, Invoices, Payments ─
app.get('/api/products', authenticateToken, financialsController.getProducts);
app.post('/api/products', authenticateToken, requireAdmin, financialsController.createProduct);
app.put('/api/products/:id', authenticateToken, requireAdmin, financialsController.updateProduct);
app.delete('/api/products/:id', authenticateToken, requireAdmin, financialsController.deleteProduct);

// Quotations
app.get('/api/quotations', authenticateToken, financialsController.getQuotations);
app.post('/api/quotations', authenticateToken, financialsController.createQuotation);
app.put(['/api/quotations/:id', '/api/quotations/*'], authenticateToken, financialsController.updateQuotation);
app.delete(['/api/quotations/:id', '/api/quotations/*'], authenticateToken, financialsController.deleteQuotation);

// Proforma Invoices
app.get('/api/proforma-invoices', authenticateToken, financialsController.getProformaInvoices);
app.post('/api/proforma-invoices', authenticateToken, financialsController.createProformaInvoice);
app.put(['/api/proforma-invoices/:id', '/api/proforma-invoices/*'], authenticateToken, financialsController.updateProformaInvoice);
app.delete(['/api/proforma-invoices/:id', '/api/proforma-invoices/*'], authenticateToken, financialsController.deleteProformaInvoice);

// Invoices
app.get('/api/invoices', authenticateToken, financialsController.getInvoices);
app.post('/api/invoices', authenticateToken, financialsController.createInvoice);
app.put(['/api/invoices/:id', '/api/invoices/*'], authenticateToken, financialsController.updateInvoice);
app.delete(['/api/invoices/:id', '/api/invoices/*'], authenticateToken, financialsController.deleteInvoice);

// Payments & CFO Analytics
app.post(['/api/invoices/:id/payment', '/api/invoices/*/payment'], authenticateToken, financialsController.recordPayment);
app.post('/api/payments', authenticateToken, financialsController.recordPayment);
app.put(['/api/payments/:id', '/api/payments/*'], authenticateToken, financialsController.updatePayment);
app.delete(['/api/payments/:id', '/api/payments/*'], authenticateToken, financialsController.deletePayment);
app.get('/api/payments', authenticateToken, financialsController.getPayments);
app.get('/api/cfo/analytics', authenticateToken, financialsController.getCFOAnalytics);

// Clients & Prospects (Batch 3 Refrens CRM)
app.get('/api/clients', authenticateToken, financialsController.getClients);
app.get(['/api/clients/:id', '/api/clients/*'], authenticateToken, financialsController.getClientById);
app.post('/api/clients', authenticateToken, financialsController.createClient);
app.put(['/api/clients/:id', '/api/clients/*'], authenticateToken, financialsController.updateClient);
app.delete(['/api/clients/:id', '/api/clients/*'], authenticateToken, financialsController.deleteClient);

// Vendors & Suppliers (Batch 6 Refrens Purchases Suite)
app.get(['/api/financials/vendors', '/api/vendors'], authenticateToken, financialsController.getVendors);
app.get(['/api/financials/vendors/:id', '/api/financials/vendors/*', '/api/vendors/:id', '/api/vendors/*'], authenticateToken, financialsController.getVendorById);
app.post(['/api/financials/vendors', '/api/vendors'], authenticateToken, financialsController.createVendor);
app.put(['/api/financials/vendors/:id', '/api/financials/vendors/*', '/api/vendors/:id', '/api/vendors/*'], authenticateToken, financialsController.updateVendor);
app.delete(['/api/financials/vendors/:id', '/api/financials/vendors/*', '/api/vendors/:id', '/api/vendors/*'], authenticateToken, financialsController.deleteVendor);

// Purchases & Expenses Register & Grouped Items (Batch 7 Refrens Purchases Suite)
app.get(['/api/financials/purchases', '/api/purchases'], authenticateToken, financialsController.getPurchases);
app.get(['/api/financials/purchases/:id', '/api/financials/purchases/*', '/api/purchases/:id', '/api/purchases/*'], authenticateToken, financialsController.getPurchaseById);
app.post(['/api/financials/purchases', '/api/purchases'], authenticateToken, financialsController.createPurchase);
app.put(['/api/financials/purchases/:id', '/api/financials/purchases/*', '/api/purchases/:id', '/api/purchases/*'], authenticateToken, financialsController.updatePurchase);
app.delete(['/api/financials/purchases/:id', '/api/financials/purchases/*', '/api/purchases/:id', '/api/purchases/*'], authenticateToken, financialsController.deletePurchase);

// Payout Receipts & Reconciliation (Batch 8 Refrens Payouts Suite)
app.get(['/api/financials/payouts', '/api/payouts'], authenticateToken, financialsController.getPayouts);
app.get(['/api/financials/payouts/:id', '/api/financials/payouts/*', '/api/payouts/:id', '/api/payouts/*'], authenticateToken, financialsController.getPayoutById);
app.post(['/api/financials/payouts', '/api/payouts'], authenticateToken, financialsController.createPayout);
app.put(['/api/financials/payouts/:id', '/api/financials/payouts/*', '/api/payouts/:id', '/api/payouts/*'], authenticateToken, financialsController.updatePayout);
app.delete(['/api/financials/payouts/:id', '/api/financials/payouts/*', '/api/payouts/:id', '/api/payouts/*'], authenticateToken, financialsController.deletePayout);

// Regular Expenses (Canvasser Field Petrol / Food / Other Logs)
app.get(['/api/financials/regular-expenses', '/api/regular-expenses'], authenticateToken, financialsController.getRegularExpenses);
app.post(['/api/financials/regular-expenses', '/api/regular-expenses'], authenticateToken, financialsController.createRegularExpense);
app.put(['/api/financials/regular-expenses/:id', '/api/regular-expenses/:id'], authenticateToken, financialsController.updateRegularExpense);
app.delete(['/api/financials/regular-expenses/:id', '/api/regular-expenses/:id'], authenticateToken, financialsController.deleteRegularExpense);

// Inventory Items (Virtual Digital Stock Ledger)
app.get(['/api/financials/inventory', '/api/inventory'], authenticateToken, financialsController.getInventoryItems);
app.get(['/api/financials/inventory/movements', '/api/inventory/movements'], authenticateToken, financialsController.getAllInventoryMovements);
app.get(['/api/financials/inventory/:id/movements', '/api/inventory/:id/movements'], authenticateToken, financialsController.getInventoryMovements);
app.post(['/api/financials/inventory', '/api/inventory'], authenticateToken, financialsController.createInventoryItem);
app.put(['/api/financials/inventory/:id', '/api/inventory/:id'], authenticateToken, financialsController.updateInventoryItem);
app.delete(['/api/financials/inventory/:id', '/api/inventory/:id'], authenticateToken, financialsController.deleteInventoryItem);

// Direct SMTP Email Sending
app.post(['/api/financials/send-email', '/api/send-email'], authenticateToken, financialsController.sendDocumentEmail);

// Financial Audit Logs
app.get(['/api/financials/audit-logs', '/api/audit-logs'], authenticateToken, financialsController.getFinancialAuditLogs);

// Official Letterheads
app.get('/api/letterheads', authenticateToken, financialsController.getLetterheads);
app.post('/api/letterheads', authenticateToken, financialsController.createLetterhead);
app.put('/api/letterheads/:id', authenticateToken, financialsController.updateLetterhead);
app.delete('/api/letterheads/:id', authenticateToken, financialsController.deleteLetterhead);

// ── AI Assistant (Gemini Streaming & Text-to-SQL) ───────────────────────────
app.post('/api/assistant/chat-stream', authenticateToken, assistantController.streamChat);

// ── Error Handling Middleware ────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      error: 'Uploaded photo or data is too large. Please select a smaller image or compress it before attaching.',
      details: err.message
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Malformed request data sent to server.',
      details: err.message
    });
  }
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    details: err.message
  });
});

const isMainModule = process.argv[1] && (process.argv[1].endsWith('server.js') || process.argv[1].includes('server.js'));

if (isMainModule && process.env.NODE_ENV !== 'test') {
  const server = app.listen(PORT, () => {
    console.log(`🚀 Murugan Canvass Backend Server running on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`⚠️ Port ${PORT} is already in use by another process.`);
      console.error(`Please stop any running server instances or free port ${PORT}.`);
    } else {
      console.error('Server error:', err);
    }
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

export default app;
