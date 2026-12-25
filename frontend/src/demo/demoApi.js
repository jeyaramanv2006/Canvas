// In-memory mock implementation of mockApi used strictly when isDemoMode() is true.
// Never sends any HTTP request to Render or Neon.
import { getDemoStoreRaw, setDemoStoreRaw, getDemoUser } from './demoState';
import { createDemoSeed } from './demoData';

function getDemoStore() {
  let store = getDemoStoreRaw();
  if (!store) {
    store = createDemoSeed();
    setDemoStoreRaw(store);
  }
  return store;
}

function calculateCommissionSlab(amount) {
  const invoiced = Number(amount) || 0;
  const totalPayout = invoiced >= 500000 ? 2000 : invoiced >= 250000 ? 1000 : 0;
  return {
    rate: 0,
    totalPayout,
    formattedTotalPayout: `₹${totalPayout.toLocaleString('en-IN')}`
  };
}

let nextNumericId = 2000;
const genId = (prefix) => `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}-${nextNumericId++}`;

function formatCurrency(val) {
  const n = Number(val) || 0;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

const rawDemoApi = {
  clearCache() {},

  // Auth
  async login() {
    const user = getDemoUser();
    return { token: 'demo-local-session', user };
  },
  async getCurrentUser() {
    return getDemoUser();
  },
  async resetPassword() {
    return { status: 'SUCCESS', message: 'Demo mode: password reset simulated.' };
  },
  async resetUserPassword() {
    return { status: 'SUCCESS', message: 'Demo mode: password reset simulated.' };
  },

  // Users
  async getUsers() {
    return [...getDemoStore().users];
  },
  async createUser(userData) {
    const store = getDemoStore();
    const user = {
      id: nextNumericId++,
      username: userData.username || `user${nextNumericId}@${userData.role || 'cvs'}`,
      name: userData.name || 'Demo User',
      role: (userData.role || 'cvs').toLowerCase(),
      role_title: userData.role_title || userData.roleTitle || 'Demo Member',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: new Date().toISOString()
    };
    store.users.push(user);
    return { status: 'SUCCESS', message: `Created ${user.username} in Demo Mode (temporary).`, user };
  },
  async updateUserRole(userId, newRole, newRoleTitle) {
    const store = getDemoStore();
    const target = store.users.find(u => String(u.id) === String(userId));
    if (target) {
      target.role = newRole;
      target.role_title = newRoleTitle || target.role_title;
    }
    return { status: 'SUCCESS', user: target };
  },
  async deleteUser(userId) {
    const store = getDemoStore();
    store.users = store.users.filter(u => String(u.id) !== String(userId));
    return { status: 'SUCCESS' };
  },
  async pauseUser(userId) {
    const target = getDemoStore().users.find(u => String(u.id) === String(userId));
    if (target) target.status = 'PAUSED';
    return { status: 'SUCCESS' };
  },
  async resumeUser(userId) {
    const target = getDemoStore().users.find(u => String(u.id) === String(userId));
    if (target) target.status = 'ACTIVE';
    return { status: 'SUCCESS' };
  },
  async triggerPasswordReset() {
    return { status: 'SUCCESS', message: 'Demo mode: password reset flag simulated.' };
  },

  // Approvals
  async getPendingApprovals() {
    return getDemoStore().pendingApprovals.filter(a => a.status === 'PENDING');
  },
  async getMyApprovals() {
    return [...getDemoStore().myApprovals];
  },
  async markMyApprovalsSeen() {
    return { status: 'SUCCESS' };
  },
  async deleteMyApproval(actionId) {
    const store = getDemoStore();
    store.myApprovals = store.myApprovals.filter(a => String(a.id) !== String(actionId));
    return { status: 'SUCCESS' };
  },
  async clearDecidedMyApprovals() {
    const store = getDemoStore();
    store.myApprovals = store.myApprovals.filter(a => a.status === 'PENDING');
    return { status: 'SUCCESS' };
  },
  async decideApproval(actionId, decision) {
    const store = getDemoStore();
    const item = store.pendingApprovals.find(a => String(a.id) === String(actionId));
    if (item) item.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    return { status: 'SUCCESS' };
  },

  // Visits
  async getVisits(filters = {}) {
    const store = getDemoStore();
    const params = typeof filters === 'number' || typeof filters === 'string'
      ? { canvasser_id: filters }
      : (filters || {});
    return store.visits.filter(v => {
      if (params.canvasser_id && String(v.canvasser_id) !== String(params.canvasser_id)) return false;
      if (params.district && params.district !== 'all' && (v.district || '').toLowerCase() !== params.district.toLowerCase()) return false;
      if (params.interest_level && params.interest_level !== 'all' && v.interest_level !== params.interest_level) return false;
      if (params.outcome_status && params.outcome_status !== 'all' && v.outcome_status !== params.outcome_status) return false;
      if (params.search) {
        const q = params.search.toLowerCase();
        const hay = `${v.school_name} ${v.district} ${v.contact_person} ${v.canvasser_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },
  async getVisitById(id) {
    return getDemoStore().visits.find(v => String(v.id) === String(id)) || null;
  },
  async createVisit(visitData) {
    const store = getDemoStore();
    const user = getDemoUser();
    const newVisit = {
      id: nextNumericId++,
      canvasser_id: visitData.canvasser_id || user.id,
      canvasser_name: visitData.canvasser_name || user.name,
      outcome_status: 'Initial Visit',
      interest_level: 'Warm',
      discovery_status: visitData.is_from_master_db ? 'NOT_APPLICABLE' : 'PENDING_VERIFICATION',
      attachments: [],
      ...visitData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    store.visits.unshift(newVisit);
    return newVisit;
  },
  async addVisit(visitData, canvasserId, canvasserName) {
    return this.createVisit({ ...visitData, canvasser_id: canvasserId, canvasser_name: canvasserName });
  },
  async updateVisit(id, updateData) {
    const store = getDemoStore();
    const idx = store.visits.findIndex(v => String(v.id) === String(id));
    if (idx !== -1) {
      store.visits[idx] = { ...store.visits[idx], ...updateData, updated_at: new Date().toISOString() };
      return store.visits[idx];
    }
    return null;
  },
  async deleteVisit(id) {
    const store = getDemoStore();
    store.visits = store.visits.filter(v => String(v.id) !== String(id));
    return { status: 'SUCCESS' };
  },
  async verifySchoolDiscovery(visitId) {
    const store = getDemoStore();
    const v = store.visits.find(item => String(item.id) === String(visitId));
    if (v) {
      v.discovery_status = 'VERIFIED';
      v.is_from_master_db = true;
    }
    return { status: 'SUCCESS', visit: v };
  },
  async getSchoolHistory(schoolName) {
    const name = (schoolName || '').toLowerCase();
    return getDemoStore().visits.filter(v => (v.school_name || '').toLowerCase() === name);
  },

  // Master Schools
  async getMasterSchools(params = {}) {
    const store = getDemoStore();
    const q = (params.q || params.search || '').trim().toLowerCase();
    const district = (params.district || 'all').trim().toLowerCase();
    const filtered = store.masterSchools.filter(s => {
      if (district && district !== 'all' && (s.district || '').toLowerCase() !== district) return false;
      if (q && !`${s.school_name} ${s.district} ${s.area} ${s.block_or_cluster} ${s.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const limit = Number(params.limit) || filtered.length;
    return { schools: filtered.slice(0, limit), total: filtered.length };
  },
  async getAllMasterSchools(params = {}) {
    return (await this.getMasterSchools(params)).schools;
  },
  async getMasterSchoolById(id) {
    return getDemoStore().masterSchools.find(s => String(s.id) === String(id)) || null;
  },
  async getSchoolPortfolio(id) {
    const store = getDemoStore();
    const school = store.masterSchools.find(s => String(s.id) === String(id));
    const schoolName = (school?.school_name || '').toLowerCase();
    return {
      school,
      visits: store.visits.filter(v => (v.school_name || '').toLowerCase() === schoolName),
      invoices: store.invoices.filter(i => (i.school_name || '').toLowerCase() === schoolName),
      quotations: store.quotations.filter(q => (q.school_name || '').toLowerCase() === schoolName)
    };
  },
  async getSchoolDistricts() {
    const districts = [...new Set(getDemoStore().masterSchools.map(s => s.district).filter(Boolean))];
    return districts.sort();
  },
  async createMasterSchool(schoolData) {
    const store = getDemoStore();
    const created = { id: genId('DEMO-SCH'), status: 'ACTIVE', priority: 'Medium', ...schoolData };
    store.masterSchools.unshift(created);
    return created;
  },
  async updateMasterSchool(id, schoolData) {
    const store = getDemoStore();
    const idx = store.masterSchools.findIndex(s => String(s.id) === String(id));
    if (idx !== -1) store.masterSchools[idx] = { ...store.masterSchools[idx], ...schoolData };
    return store.masterSchools[idx] || null;
  },
  async deleteMasterSchool(id) {
    const store = getDemoStore();
    store.masterSchools = store.masterSchools.filter(s => String(s.id) !== String(id));
    return { status: 'SUCCESS' };
  },
  async exportMasterSchoolsCSV() {
    return { status: 'SUCCESS', message: 'CSV export is disabled in Demo Mode.' };
  },

  // Products
  async getProducts() {
    return [...getDemoStore().products];
  },
  async addProduct(data) {
    const prod = { id: nextNumericId++, ...data };
    getDemoStore().products.push(prod);
    return prod;
  },
  async updateProduct(id, data) {
    const store = getDemoStore();
    const idx = store.products.findIndex(p => String(p.id) === String(id));
    if (idx !== -1) store.products[idx] = { ...store.products[idx], ...data };
    return store.products[idx];
  },
  async deleteProduct(id) {
    const store = getDemoStore();
    store.products = store.products.filter(p => String(p.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  // Quotations / Proforma / Invoices
  async getQuotations() { return [...getDemoStore().quotations]; },
  async createQuotation(data) {
    const doc = { id: genId('DM-QT'), status: 'Draft', created_at: new Date().toISOString(), ...data };
    getDemoStore().quotations.unshift(doc);
    return doc;
  },
  async addQuotation(data, cid, cname) { return this.createQuotation({ ...data, canvasser_id: cid, canvasser_name: cname }); },
  async updateQuotation(id, data) {
    const store = getDemoStore();
    const idx = store.quotations.findIndex(q => String(q.id) === String(id));
    if (idx !== -1) store.quotations[idx] = { ...store.quotations[idx], ...data };
    return store.quotations[idx];
  },
  async deleteQuotation(id) {
    const store = getDemoStore();
    store.quotations = store.quotations.filter(q => String(q.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getProformaInvoices() { return [...getDemoStore().proformaInvoices]; },
  async createProformaInvoice(data) {
    const doc = { id: genId('DM-PI'), status: 'Draft', created_at: new Date().toISOString(), ...data };
    getDemoStore().proformaInvoices.unshift(doc);
    return doc;
  },
  async addProformaInvoice(data, cid, cname) { return this.createProformaInvoice({ ...data, canvasser_id: cid, canvasser_name: cname }); },
  async updateProformaInvoice(id, data) {
    const store = getDemoStore();
    const idx = store.proformaInvoices.findIndex(p => String(p.id) === String(id));
    if (idx !== -1) store.proformaInvoices[idx] = { ...store.proformaInvoices[idx], ...data };
    return store.proformaInvoices[idx];
  },
  async deleteProformaInvoice(id) {
    const store = getDemoStore();
    store.proformaInvoices = store.proformaInvoices.filter(p => String(p.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getInvoices() { return [...getDemoStore().invoices]; },
  async createInvoice(data) {
    const total = Number(data.total_amount) || 0;
    const doc = { id: genId('DM-INV'), status: 'Unpaid', paid_amount: 0, outstanding_balance: total, created_at: new Date().toISOString(), ...data };
    getDemoStore().invoices.unshift(doc);
    return doc;
  },
  async addInvoice(data, cid, cname) { return this.createInvoice({ ...data, canvasser_id: cid, canvasser_name: cname }); },
  async updateInvoice(id, data) {
    const store = getDemoStore();
    const idx = store.invoices.findIndex(i => String(i.id) === String(id));
    if (idx !== -1) store.invoices[idx] = { ...store.invoices[idx], ...data };
    return store.invoices[idx];
  },
  async deleteInvoice(id) {
    const store = getDemoStore();
    store.invoices = store.invoices.filter(i => String(i.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  // Payments
  async getPayments() { return [...getDemoStore().payments]; },
  async recordPayment(invoiceId, paymentData) {
    const store = getDemoStore();
    const amt = Number(paymentData.amount || paymentData.amount_paid) || 0;
    const inv = store.invoices.find(i => String(i.id) === String(invoiceId));
    if (inv) {
      inv.paid_amount = (Number(inv.paid_amount) || 0) + amt;
      inv.outstanding_balance = Math.max(0, (Number(inv.total_amount) || 0) - inv.paid_amount);
      inv.status = inv.outstanding_balance === 0 ? 'Paid' : 'Partially Paid';
    }
    const payment = {
      id: genId('DM-PAY'),
      invoice_id: invoiceId,
      school_name: inv?.school_name || paymentData.school_name || 'Demo School',
      amount: amt,
      amount_paid: amt,
      status: 'Completed',
      recorded_at: new Date().toISOString(),
      ...paymentData
    };
    store.payments.unshift(payment);
    return payment;
  },
  async updatePayment(id, data) {
    const store = getDemoStore();
    const idx = store.payments.findIndex(p => String(p.id) === String(id));
    if (idx !== -1) store.payments[idx] = { ...store.payments[idx], ...data };
    return store.payments[idx];
  },
  async deletePayment(id) {
    const store = getDemoStore();
    store.payments = store.payments.filter(p => String(p.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  // Clients, Vendors, Purchases, Payouts
  async getClients() { return [...getDemoStore().clients]; },
  async getClientById(id) { return getDemoStore().clients.find(c => String(c.id) === String(id)) || null; },
  async addClient(data) {
    const item = { id: genId('DEMO-CLI'), status: 'Active', ...data };
    getDemoStore().clients.unshift(item);
    return item;
  },
  async updateClient(id, data) {
    const store = getDemoStore();
    const idx = store.clients.findIndex(c => String(c.id) === String(id));
    if (idx !== -1) store.clients[idx] = { ...store.clients[idx], ...data };
    return store.clients[idx];
  },
  async deleteClient(id) {
    const store = getDemoStore();
    store.clients = store.clients.filter(c => String(c.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getVendors() { return [...getDemoStore().vendors]; },
  async getVendorById(id) { return getDemoStore().vendors.find(v => String(v.id) === String(id)) || null; },
  async addVendor(data) {
    const item = { id: genId('DEMO-VND'), status: 'Active', ...data };
    getDemoStore().vendors.unshift(item);
    return item;
  },
  async updateVendor(id, data) {
    const store = getDemoStore();
    const idx = store.vendors.findIndex(v => String(v.id) === String(id));
    if (idx !== -1) store.vendors[idx] = { ...store.vendors[idx], ...data };
    return store.vendors[idx];
  },
  async deleteVendor(id) {
    const store = getDemoStore();
    store.vendors = store.vendors.filter(v => String(v.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getPurchases() { return [...getDemoStore().purchases]; },
  async getPurchaseById(id) { return getDemoStore().purchases.find(p => String(p.id) === String(id)) || null; },
  async addPurchase(data) {
    const item = { id: genId('DM-PUR'), ...data };
    getDemoStore().purchases.unshift(item);
    return item;
  },
  async updatePurchase(id, data) {
    const store = getDemoStore();
    const idx = store.purchases.findIndex(p => String(p.id) === String(id));
    if (idx !== -1) store.purchases[idx] = { ...store.purchases[idx], ...data };
    return store.purchases[idx];
  },
  async deletePurchase(id) {
    const store = getDemoStore();
    store.purchases = store.purchases.filter(p => String(p.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getPayouts() { return [...getDemoStore().payouts]; },
  async getPayoutById(id) { return getDemoStore().payouts.find(p => String(p.id) === String(id)) || null; },
  async addPayout(data) {
    const item = { id: genId('DM-OUT'), ...data };
    getDemoStore().payouts.unshift(item);
    return item;
  },
  async updatePayout(id, data) {
    const store = getDemoStore();
    const idx = store.payouts.findIndex(p => String(p.id) === String(id));
    if (idx !== -1) store.payouts[idx] = { ...store.payouts[idx], ...data };
    return store.payouts[idx];
  },
  async deletePayout(id) {
    const store = getDemoStore();
    store.payouts = store.payouts.filter(p => String(p.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  // Expenses, Inventory, Letterheads, Logs
  async getRegularExpenses() { return [...getDemoStore().regularExpenses]; },
  async addRegularExpense(data) {
    const item = { id: genId('DM-EXP'), ...data };
    getDemoStore().regularExpenses.unshift(item);
    return item;
  },
  async updateRegularExpense(id, data) {
    const store = getDemoStore();
    const idx = store.regularExpenses.findIndex(e => String(e.id) === String(id));
    if (idx !== -1) store.regularExpenses[idx] = { ...store.regularExpenses[idx], ...data };
    return store.regularExpenses[idx];
  },
  async deleteRegularExpense(id) {
    const store = getDemoStore();
    store.regularExpenses = store.regularExpenses.filter(e => String(e.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getInventoryItems() { return [...getDemoStore().inventoryItems]; },
  async getInventoryStock() { return [...getDemoStore().inventoryItems]; },
  async getInventoryMovements(id) { return getDemoStore().inventoryMovements.filter(m => String(m.item_id) === String(id)); },
  async getAllInventoryMovements() { return [...getDemoStore().inventoryMovements]; },
  async addInventoryItem(data) {
    const item = { id: genId('DM-STK'), ...data, updated_at: new Date().toISOString() };
    getDemoStore().inventoryItems.unshift(item);
    return item;
  },
  async updateInventoryItem(id, data) {
    const store = getDemoStore();
    const idx = store.inventoryItems.findIndex(i => String(i.id) === String(id));
    if (idx !== -1) store.inventoryItems[idx] = { ...store.inventoryItems[idx], ...data, updated_at: new Date().toISOString() };
    return store.inventoryItems[idx];
  },
  async deleteInventoryItem(id) {
    const store = getDemoStore();
    store.inventoryItems = store.inventoryItems.filter(i => String(i.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getLetterheads() { return [...getDemoStore().letterheads]; },
  async addLetterhead(data) {
    const item = { id: genId('DM-LH'), created_at: new Date().toISOString(), ...data };
    getDemoStore().letterheads.unshift(item);
    return item;
  },
  async updateLetterhead(id, data) {
    const store = getDemoStore();
    const idx = store.letterheads.findIndex(l => String(l.id) === String(id));
    if (idx !== -1) store.letterheads[idx] = { ...store.letterheads[idx], ...data };
    return store.letterheads[idx];
  },
  async deleteLetterhead(id) {
    const store = getDemoStore();
    store.letterheads = store.letterheads.filter(l => String(l.id) !== String(id));
    return { status: 'SUCCESS' };
  },

  async getAuditLogs() { return [...getDemoStore().auditLogs]; },
  async getFinancialAuditLogs() { return [...getDemoStore().financialAuditLogs]; },

  // Analytics & KPIs
  async getCanvasserLeaderboard() {
    const store = getDemoStore();
    const canvassers = store.users.filter(u => u.role === 'cvs');
    const rankings = canvassers.map((u, idx) => {
      const myVisits = store.visits.filter(v => String(v.canvasser_id) === String(u.id));
      const myInvoices = store.invoices.filter(i => String(i.canvasser_id) === String(u.id));
      const totalInvoiced = myInvoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
      const wonOrders = myVisits.filter(v => v.outcome_status === 'Order Won').length;
      const slab = calculateCommissionSlab(totalInvoiced, 0);
      return {
        id: u.id,
        canvasser_id: u.id,
        name: u.name,
        username: u.username,
        totalVisits: myVisits.length,
        schoolsCanvassed: myVisits.length,
        wonOrders,
        invoicesConverted: myInvoices.length,
        totalInvoiced,
        commissionEarned: slab.totalPayout,
        payEarned: slab.totalPayout,
        conversionRate: myVisits.length > 0 ? Math.round((wonOrders / myVisits.length) * 100) : 0,
        rank: idx + 1
      };
    }).sort((a, b) => b.totalInvoiced - a.totalInvoiced).map((r, i) => ({ ...r, rank: i + 1 }));

    const teamTotalInvoiced = rankings.reduce((s, r) => s + r.totalInvoiced, 0);
    const teamTotalWon = rankings.reduce((s, r) => s + r.wonOrders, 0);
    const teamTotalVisits = rankings.reduce((s, r) => s + r.totalVisits, 0);
    const teamTotalPay = rankings.reduce((s, r) => s + r.commissionEarned, 0);

    return {
      rankings,
      teamStats: {
        teamTotalInvoiced,
        formattedTeamInvoiced: formatCurrency(teamTotalInvoiced),
        teamTotalWon,
        teamTotalVisits,
        teamTotalPay,
        formattedTeamTotalPay: `₹${teamTotalPay.toLocaleString('en-IN')}`,
        teamConversionRate: teamTotalVisits > 0 ? Math.round((teamTotalWon / teamTotalVisits) * 100) : 0,
        activeCanvassersCount: rankings.length
      },
      availableMonths: [],
      selectedMonth: ''
    };
  },

  async getDashboardStats() {
    const store = getDemoStore();
    const totalInvoiced = store.invoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const totalCollected = store.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return {
      totalVisits: store.visits.length,
      hotLeads: store.visits.filter(v => v.interest_level === 'Hot').length,
      warmLeads: store.visits.filter(v => v.interest_level === 'Warm').length,
      coldLeads: store.visits.filter(v => v.interest_level === 'Cold').length,
      ordersWon: store.visits.filter(v => v.outcome_status === 'Order Won').length,
      totalInvoiced,
      totalCollected,
      totalOutstanding: Math.max(0, totalInvoiced - totalCollected),
      masterSchoolsCount: store.masterSchools.length,
      pendingApprovalsCount: store.pendingApprovals.filter(a => a.status === 'PENDING').length
    };
  },

  async getCFOAnalytics() {
    const store = getDemoStore();
    const totalInvoiced = store.invoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const totalCollected = store.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalOutstanding = Math.max(0, totalInvoiced - totalCollected);
    const grossProfit = Math.round(totalInvoiced * 0.36);
    return {
      summary: {
        totalInvoiced,
        totalCollected,
        totalOutstanding,
        grossProfit,
        grossProfitMargin: 36,
        collectionRate: totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0,
        dsoDays: 24,
        overdueCount: 1,
        overdueAmount: 185000,
        invoicesCount: store.invoices.length,
        quotationsCount: store.quotations.length,
        paymentsCount: store.payments.length
      },
      agingBuckets: [
        { bucket: '0-30 Days', amount: 118000, count: 1 },
        { bucket: '31-60 Days', amount: 185000, count: 1 },
        { bucket: '61-90 Days', amount: 0, count: 0 },
        { bucket: '90+ Days', amount: 0, count: 0 }
      ],
      monthlyTrend: [
        { month: 'Jan', sales: 2.1, collections: 1.9, target: 2.5 },
        { month: 'Feb', sales: 2.8, collections: 2.4, target: 2.8 },
        { month: 'Mar', sales: 3.4, collections: 3.0, target: 3.2 },
        { month: 'Apr', sales: 2.9, collections: 2.5, target: 3.0 },
        { month: 'May', sales: 3.8, collections: 3.2, target: 3.5 },
        { month: 'Jun', sales: Number((totalInvoiced / 100000).toFixed(2)), collections: Number((totalCollected / 100000).toFixed(2)), target: 4.0 }
      ]
    };
  },

  async getCEODashboardHubData() {
    const store = getDemoStore();
    const totalInvoiced = store.invoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const totalCollected = store.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const totalReceivables = Math.max(0, totalInvoiced - totalCollected);
    const grossProfit = Math.round(totalInvoiced * 0.36);
    const netProfit = Math.round(totalInvoiced * 0.22);
    const estCOGS = Math.round(totalInvoiced * 0.52);
    const ordersWon = store.visits.filter(v => v.outcome_status === 'Order Won').length;
    const overdueInvoices = store.invoices.filter(i => i.status === 'Unpaid');
    const overdueAmount = overdueInvoices.reduce((s, i) => s + (Number(i.outstanding_balance ?? i.total_amount) || 0), 0);
    const visitedCount = new Set(store.visits.map(v => v.school_name)).size;
    return {
      finance: {
        totalInvoiced,
        totalCollected,
        totalReceivables,
        grossProfit,
        netProfit,
        collectionRate: totalInvoiced > 0 ? ((totalCollected / totalInvoiced) * 100).toFixed(1) : '0',
        commissionsPayable: Math.round(totalInvoiced * 0.03),
        estimatedCOGS: estCOGS,
        grossMarginPct: '48.0',
        netMarginPct: '21.6',
        agingBuckets: {
          current: { label: '0 - 30 Days', amount: Math.round(totalReceivables * 0.65), count: 1 },
          days31_60: { label: '31 - 60 Days', amount: Math.round(totalReceivables * 0.35), count: 1 },
          days61_90: { label: '61 - 90 Days', amount: 0, count: 0 },
          days90Plus: { label: '90+ Days', amount: 0, count: 0 }
        },
        overdueCount: overdueInvoices.length,
        overdueAmount,
        recentPayments: store.payments.slice(0, 5)
      },
      operations: {
        totalOrders: ordersWon,
        totalVisits: store.visits.length,
        ordersWon,
        sampleSentCount: store.visits.filter(v => (v.outcome_status || '').toLowerCase().includes('sample')).length,
        quoteGivenCount: store.visits.filter(v => (v.outcome_status || '').toLowerCase().includes('quote')).length,
        activeInvoices: store.invoices.length,
        overdueFollowUpsCount: 0,
        overdueFollowUps: []
      },
      inventory: {
        productsCatalogCount: store.products.length,
        categories: ['Apparel', 'Hosiery', 'Footwear', 'Accessories', 'Bags'],
        demandDistribution: [
          { product: 'Classic Cotton Uniform Set', count: 14 },
          { product: 'Combed Cotton School Socks', count: 18 },
          { product: 'Canvas Sports Shoes', count: 10 },
          { product: 'Crest School Belt', count: 9 },
          { product: 'Woven School Tie', count: 7 },
          { product: 'Ergonomic School Backpack', count: 6 }
        ],
        products: store.products
      },
      customers: {
        masterSchoolsTotal: store.masterSchools.length,
        visitedCount,
        penetrationRate: store.masterSchools.length > 0 ? ((visitedCount / store.masterSchools.length) * 100).toFixed(1) : '0',
        topCustomers: store.invoices.slice(0, 6).map(i => ({
          name: i.school_name || 'Demo School',
          district: i.district || 'Chennai',
          totalBilled: Number(i.total_amount) || 0,
          totalPaid: Number(i.paid_amount) || 0,
          outstanding: Number(i.outstanding_balance) || 0
        }))
      },
      procurement: {
        estCOGS,
        cogsRatio: '52%',
        avgMarginPerUnit: '48%',
        topCategories: ['Apparel', 'Hosiery', 'Footwear', 'Accessories']
      },
      marketing: {
        totalVisits: store.visits.length,
        hotLeads: store.visits.filter(v => v.interest_level === 'Hot').length,
        warmLeads: store.visits.filter(v => v.interest_level === 'Warm').length,
        coldLeads: store.visits.filter(v => v.interest_level === 'Cold').length,
        leadConversionRate: store.visits.length > 0 ? Math.round((ordersWon / store.visits.length) * 100) : 0,
        campaigns: [
          { id: 1, name: 'Academic Term Outreach (Demo)', status: 'Active', roi: '4.6x ROI', target: 'CBSE & ICSE Schools', leads: 18 },
          { id: 2, name: 'Regional Uniform Drive (Demo)', status: 'Active', roi: '3.9x ROI', target: 'State Board Schools', leads: 12 }
        ],
        estCAC: '₹1,200 / School',
        estROI: '4.2x'
      },
      people: {
        totalUsers: store.users.length,
        activeUsers: store.users.filter(u => u.status === 'ACTIVE').length,
        canvassersCount: store.users.filter(u => u.role === 'cvs').length,
        canvasserRoster: []
      },
      management: {
        pendingApprovalsCount: store.pendingApprovals.filter(a => a.status === 'PENDING').length,
        pendingApprovals: store.pendingApprovals.filter(a => a.status === 'PENDING'),
        overdueInvoicesCount: 1,
        overdueInvoices: store.invoices.filter(i => i.status === 'Unpaid'),
        alertsCount: 1
      },
      reporting: {
        monthlyTrend: [
          { month: 'Jun', billed: Math.round(totalInvoiced * 0.18), collected: Math.round(totalCollected * 0.18), visits: 8 },
          { month: 'Jul', billed: Math.round(totalInvoiced * 0.24), collected: Math.round(totalCollected * 0.22), visits: 12 },
          { month: 'Aug', billed: Math.round(totalInvoiced * 0.34), collected: Math.round(totalCollected * 0.36), visits: 16 },
          { month: 'Sep', billed: Math.round(totalInvoiced * 0.24), collected: Math.round(totalCollected * 0.24), visits: 10 }
        ],
        summary: {
          totalBilled: totalInvoiced,
          totalCollected,
          totalOutstanding: totalReceivables,
          grossProfit,
          netProfit,
          visitsTotal: store.visits.length
        }
      }
    };
  },

  async getCEOExecutiveMIS() {
    return await this.getCEODashboardHubData();
  },

  async getFinancialStats(userId) {
    const store = getDemoStore();
    const userInvoices = userId
      ? store.invoices.filter(i => String(i.canvasser_id) === String(userId))
      : store.invoices;
    const totalInvoiced = userInvoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const totalCollected = userInvoices.reduce((s, i) => s + (Number(i.paid_amount) || 0), 0);
    const slab = calculateCommissionSlab(totalInvoiced, 0);
    return { totalInvoiced, totalCollected, totalOutstanding: Math.max(0, totalInvoiced - totalCollected), ...slab };
  },

  async getRoleSpecificKPIs(currentUser) {
    const store = getDemoStore();
    const user = currentUser || getDemoUser();
    const isCvs = (user.role || '').toLowerCase() === 'cvs';
    const userVisits = isCvs ? store.visits.filter(v => String(v.canvasser_id) === String(user.id)) : store.visits;
    const userInvoices = isCvs ? store.invoices.filter(i => String(i.canvasser_id) === String(user.id)) : store.invoices;
    const totalVisits = userVisits.length;
    const wonVisits = userVisits.filter(v => v.outcome_status === 'Order Won').length;
    const totalInvoiced = userInvoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
    const totalCollected = userInvoices.reduce((s, i) => s + (Number(i.paid_amount) || 0), 0);
    const slab = calculateCommissionSlab(totalInvoiced, 0);
    const pendingFollowUps = userVisits.filter(v => v.outcome_status === 'Follow-Up Required' || v.outcome_status === 'Sample Sent').length;
    return {
      school_visits: { formatted: String(totalVisits), raw: totalVisits, trend: `${totalVisits} Field Visits` },
      orders_won: { formatted: String(wonVisits), raw: wonVisits, trend: `${wonVisits} Closed Deals` },
      open_leads: { formatted: String(pendingFollowUps), raw: pendingFollowUps, trend: 'Active Pipeline' },
      sample_sent: { formatted: String(userVisits.filter(v => v.outcome_status === 'Sample Sent').length), raw: 1, trend: 'Awaiting Response' },
      team_size: { formatted: String(store.users.filter(u => u.role === 'cvs').length), raw: store.users.filter(u => u.role === 'cvs').length, trend: 'Field Team' },
      invoices_credited: { formatted: formatCurrency(totalInvoiced), raw: totalInvoiced, trend: `${userInvoices.length} Invoices` },
      commission_earned: { formatted: slab.formattedTotalPayout || `₹${Math.round(slab.totalPayout).toLocaleString('en-IN')}`, raw: slab.totalPayout, trend: 'Slab Payout' },
      commission_slab: { formatted: `${slab.rate.toFixed(2)}% Tier`, raw: slab.rate, trend: 'Demo Tier' },
      team_rank: { formatted: '#1', raw: 1, trend: 'Leaderboard Position' },
      revenue: { formatted: formatCurrency(totalInvoiced), raw: totalInvoiced, trend: 'Total Sales' },
      gross_profit: { formatted: formatCurrency(totalInvoiced * 0.36), raw: totalInvoiced * 0.36, trend: '36% Margin' },
      gp_percent: { formatted: '36.0%', raw: 36, trend: 'Healthy' },
      collection: { formatted: formatCurrency(totalCollected), raw: totalCollected, trend: 'Collected' },
      collection_rate: { formatted: formatCurrency(totalCollected), raw: totalCollected, trend: `${totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0}% of Sales` },
      receivables: { formatted: formatCurrency(Math.max(0, totalInvoiced - totalCollected)), raw: Math.max(0, totalInvoiced - totalCollected), trend: 'Outstanding' },
      overdue: { formatted: formatCurrency(185000), raw: 185000, trend: '1 Overdue Invoice (Demo)' },
      conversion: { formatted: `${totalVisits > 0 ? Math.round((wonVisits / totalVisits) * 100) : 0}%`, raw: totalVisits > 0 ? Math.round((wonVisits / totalVisits) * 100) : 0, trend: 'Visits → Won' }
    };
  },

  async sendEmail() {
    return { status: 'SUCCESS', message: 'Demo mode: email sending is simulated (no real email sent).' };
  },
  async uploadImage({ image }) {
    return { url: image || '', fileId: genId('demo-img'), message: 'Demo mode: local preview only.' };
  },
  async getMarketingCollateral() {
    return [
      { id: 1, title: 'Sample School Catalog 2026-27 (Demo)', type: 'Brochure PDF', size: '2.1 MB' }
    ];
  }
};

// Safety net: any unimplemented method returns a safe empty resolved promise in Demo Mode
export const demoApi = new Proxy(rawDemoApi, {
  get(target, prop) {
    if (prop === 'then' || typeof prop === 'symbol') return undefined;
    if (prop in target) return target[prop];
    return async () => [];
  }
});
