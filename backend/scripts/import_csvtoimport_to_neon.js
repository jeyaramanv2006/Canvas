/**
 * Standalone importer for ONLY the client CSV files inside notes/csvtoimport/.
 * Never inserts synthetic users, test visits, or sample data.
 *
 * Usage:
 *   node backend/scripts/import_csvtoimport_to_neon.js --dry-run
 *   DATABASE_URL="postgres://..." node backend/scripts/import_csvtoimport_to_neon.js --commit
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseCSV, parseDate } from '../database/seedRefrens.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CSV_DIR = path.resolve(__dirname, '../../notes/csvtoimport');

const args = process.argv.slice(2);
const isCommit = args.includes('--commit');
const dbUrlArg = args.find(a => a.startsWith('--url='));
const DATABASE_URL = dbUrlArg ? dbUrlArg.slice(6) : process.env.DATABASE_URL;

function num(v, fallback = 0) {
  if (v === undefined || v === null || v === '') return fallback;
  const cleaned = String(v).replace(/,/g, '').trim();
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseFriendlyDate(str) {
  if (!str || !String(str).trim()) return new Date().toISOString().split('T')[0];
  const s = String(str).trim();
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(s)) return parseDate(s);
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  return s;
}

function readCsvFile(filename) {
  const fullPath = path.join(CSV_DIR, filename);
  if (!fs.existsSync(fullPath)) return [];
  const raw = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '');
  return parseCSV(raw);
}

function mapStateName(codeOrName) {
  const s = String(codeOrName || '').trim();
  if (s === '33' || s.toLowerCase().includes('tamil')) return 'Tamil Nadu (33)';
  if (s === '24' || s.toLowerCase().includes('gujarat')) return 'Gujarat (24)';
  if (s === '09' || s.toLowerCase().includes('uttar')) return 'Uttar Pradesh (09)';
  return s || 'Tamil Nadu (33)';
}

function aggregateSalesDocs(rows, type) {
  const docs = new Map();
  for (const r of rows) {
    const id = String(type === 'invoice' ? (r.invoiceNumber || r.voucherNumber || '') : (r.voucherNumber || r.invoiceNumber || '')).trim();
    if (!id) continue;

    if (!docs.has(id)) {
      const extra = num(r['additionalCharges.Extra Charges']) + num(r['additionalCharges.EXTRA CHARGES']) + num(r['additionalCharges.EXTRA CHARGES ']) + num(r['additionalCharges.P & F ']);
      const delivery = num(r['additionalCharges.DELIVERY']) + num(r['additionalCharges.DELIVERY CHARGES']) + num(r['additionalCharges.DELIVERY CHARGES ']) + num(r['additionalCharges.FREIGHT CHARGES ']) + num(r['extraTotalFields.DELIVERY CHARGES']);
      const roundUp = num(r['additionalCharges.Round Up']);
      const rawStatus = String(r.status || 'UNPAID').toUpperCase();
      const paidAmt = num(r.paidAmount, 0);
      const dueAmt = num(r.dueAmount, 0);

      let status = 'Sent';
      let paymentStatus = 'Unpaid';
      if (type === 'quote') {
        status = rawStatus === 'PAID' ? 'Accepted' : 'Sent';
      } else if (type === 'proforma') {
        status = rawStatus === 'PAID' ? 'Paid' : rawStatus === 'PARTIAL' || paidAmt > 0 ? 'Part Paid' : 'Pending';
        paymentStatus = rawStatus === 'PAID' ? 'Fully Paid' : (rawStatus === 'PARTIAL' || paidAmt > 0) ? 'Partially Paid' : 'Unpaid';
      } else {
        paymentStatus = rawStatus === 'PAID' ? 'Fully Paid' : (rawStatus === 'PARTIAL' || paidAmt > 0) ? 'Partially Paid' : 'Unpaid';
        status = paymentStatus;
      }

      const stateCode = String(r.placeOfSupply || r.clientStateCode || '33').trim();
      const isInterState = stateCode !== '' && stateCode !== '33' && !stateCode.toLowerCase().includes('tamil') ? 1 : 0;

      docs.set(id, {
        id,
        school_name: String(r.clientName || 'Client').trim(),
        district: String(r.clientCity || r.clientState || 'Tamil Nadu').trim(),
        contact_person: String(r.clientPhone || '').trim(),
        phone: String(r.clientPhone || '').trim(),
        address: [r.clientStreet, r.clientCity, r.clientState, r.clientPincode].filter(Boolean).join(', '),
        gstin: String(r.clientGstin || '').trim(),
        doc_date: parseFriendlyDate(r.voucherDate),
        due_date: r.dueDate ? parseFriendlyDate(r.dueDate) : null,
        country_of_supply: r.clientCountry || 'India',
        place_of_supply: mapStateName(r.placeOfSupply || r.clientState),
        extra_charges: extra,
        delivery_charges: delivery,
        round_up: roundUp,
        discount_amount: num(r.discountOnTotal, 0),
        terms_and_conditions: r.terms ? JSON.stringify(String(r.terms).split(',').map(s => s.trim()).filter(Boolean)) : null,
        is_inter_state: isInterState,
        paid_amount: paidAmt,
        due_amount: dueAmt,
        status,
        payment_status: paymentStatus,
        created_at: parseFriendlyDate(r.voucherDate) + 'T10:00:00.000Z',
        items: [],
        subtotal: 0,
        tax_amount: 0,
        grand_total: 0
      });
    }

    const d = docs.get(id);
    const qty = num(r.quantity, 1);
    const rate = num(r.rate, 0);
    const amt = num(r.amount, qty * rate);
    const tax = num(r.totalTax, 0);
    const tot = num(r.totalAmount, amt + tax);

    d.items.push({
      id: d.items.length + 1,
      name: r.lineItem || 'Item',
      description: r.description || '',
      size: r['items.SIZE'] || r['items.Size'] || r['items.SIZE '] || '',
      quantity: qty,
      unit: String(r.unit || 'PRS').toLowerCase(),
      rate,
      unit_rate: rate,
      taxable_amount: amt,
      gst_rate: num(r.taxRate, 5),
      cgst: num(r.cgst, 0),
      sgst: num(r.sgst, 0),
      igst: num(r.igst, 0),
      tax_amount: tax,
      total: tot,
      hsn: r.hsn || ''
    });

    d.subtotal += amt;
    d.tax_amount += tax;
    d.grand_total += tot;
  }

  for (const d of docs.values()) {
    const computedTotal = Math.round((d.subtotal - d.discount_amount + d.tax_amount + d.extra_charges + d.delivery_charges + d.round_up) * 100) / 100;
    if (d.grand_total === 0 || Math.abs(computedTotal - d.grand_total) > 0.01) {
      d.grand_total = Math.max(0, computedTotal);
    }
    if (d.payment_status === 'Fully Paid' && d.paid_amount === 0) {
      d.paid_amount = d.grand_total;
    }
    d.outstanding_balance = d.due_amount > 0 ? d.due_amount : Math.max(0, d.grand_total - d.paid_amount);
  }
  return Array.from(docs.values());
}

function buildPayloads() {
  const vendorRows = readCsvFile('Vendors.csv').map((r, i) => ({
    id: r['Unique Key'] || `VND-CSV-${i + 1}`,
    name: String(r.Name || '').trim(),
    industry: r.Industry || 'Manufacturing & Textiles',
    phone: r.Phone && r.Phone !== '-' ? r.Phone : '',
    email: r.Email || '',
    country: r.Country || 'IN',
    currency: r['Vendor Currency'] || 'INR',
    status: r.Status && r.Status !== '-' ? r.Status : 'Active',
    gstin: r.GSTIN || '',
    pan: r.Pan || '',
    gst_state: `${r['GST State Code'] || '33'} - ${r.State || 'Tamil Nadu'}`.trim(),
    client_type: r['Client Tax Type'] && r['Client Tax Type'] !== '-' ? r['Client Tax Type'] : 'REG',
    address_street: r.Street || '',
    city: r.City || '',
    state: r.State || 'Tamil Nadu',
    pincode: r['Postal Code'] || '',
    created_at: r['Created On'] ? parseFriendlyDate(r['Created On']) + 'T10:00:00.000Z' : new Date().toISOString()
  })).filter(v => v.name);

  const inventoryRows = readCsvFile('items.csv').map((r, i) => {
    const stock = num(r['Stock in Hand'] || r['Total Stock'], 0);
    return {
      id: r.SKU ? `INV-${r.SKU}` : `INV-CSV-${i + 1}`,
      name: String(r.item || '').trim(),
      sku: r.SKU || '',
      category: r.Category || 'General',
      hsn: r['HSN/SAC'] || '',
      unit: r.Unit || 'PRS',
      gst_rate: num(r['Tax Rate(in %)'], 5),
      purchase_price: num(r['Buying Price'], 0),
      sale_price: num(r['Selling Price'], 0),
      opening_stock: stock,
      purchased_qty: num(r['Total Purchase Quantity'], 0),
      sold_qty: num(r['Total Sold Quantity'], 0),
      current_stock: stock,
      reorder_level: num(r['Reorder Point'], 10),
      notes: r.Description || ''
    };
  }).filter(it => it.name);

  const quotations = aggregateSalesDocs(readCsvFile('quotation.csv'), 'quote');
  const proformas = aggregateSalesDocs(readCsvFile('proformainv.csv'), 'proforma');
  const invoices = aggregateSalesDocs(readCsvFile('invoice.csv'), 'invoice');

  const paymentReceipts = readCsvFile('Payment Receipts.csv').map(r => {
    const id = String(r['Payment Receipt'] || '').trim();
    const amount = num(r.Amount, 0);
    const unsettled = num(r['Unsettled Amount'], 0);
    const status = String(r.Status || 'SETTLED').toUpperCase();
    const isAdvance = status === 'ADVANCE' || unsettled > 0 ? 1 : 0;
    const billedTo = String(r['Billed To'] || '').trim();
    const matchedInv = invoices.find(x => x.school_name.toLowerCase() === billedTo.toLowerCase())
      || proformas.find(x => x.school_name.toLowerCase() === billedTo.toLowerCase());
    return {
      id,
      invoice_id: matchedInv ? matchedInv.id : id,
      school_name: billedTo || 'Client',
      amount,
      payment_method: 'Bank Transfer / NEFT',
      reference_number: id,
      status: status === 'CANCELLED' ? 'Cancelled' : 'Completed',
      is_advance: isAdvance,
      payment_type: isAdvance ? 'Advance Paid' : 'Invoice Payment',
      notes: `Imported client receipt (${status})`,
      recorded_at: parseFriendlyDate(r.Date) + 'T12:00:00.000Z'
    };
  }).filter(p => p.id);

  // Expenditure / Purchase Bills grouped by voucherNumber/expenseNumber
  const expMap = new Map();
  for (const r of readCsvFile('expenditure.csv')) {
    const id = String(r.voucherNumber || r.expenseNumber || '').trim();
    if (!id) continue;
    if (!expMap.has(id)) {
      const statusRaw = String(r.status || 'UNPAID').toUpperCase();
      const status = statusRaw === 'PAID' ? 'Paid' : statusRaw === 'PARTIAL' ? 'Part Paid' : 'Pending';
      const paid = num(r.paidAmount, 0);
      const due = num(r.dueAmount, 0);
      expMap.set(id, {
        id,
        invoice_number: r.invoiceNumber || id,
        vendor_name: String(r.clientName || 'Vendor').trim(),
        expense_date: parseFriendlyDate(r.voucherDate),
        due_date: r.dueDate ? parseFriendlyDate(r.dueDate) : null,
        amount: 0,
        amount_paid: paid,
        due_amount: due,
        subtotal: 0,
        tax_total: 0,
        status,
        tax_type: num(r.igst, 0) > 0 ? 'IGST' : 'CGST_SGST',
        place_of_supply: mapStateName(r.placeOfSupply || r.clientState),
        discount_amount: num(r.discountOnTotal, 0),
        notes: r.notes || '',
        items: []
      });
    }
    const b = expMap.get(id);
    const qty = num(r.quantity, 1);
    const rate = num(r.rate, 0);
    const amt = num(r.amount, qty * rate);
    const tax = num(r.totalTax, 0);
    const tot = num(r.totalAmount, amt + tax);
    b.items.push({
      description: r.lineItem || 'Item',
      item_description: r.description || '',
      size: r['items.SIZE '] || '',
      hsn: r.hsn || '',
      gstRate: num(r.taxRate, 5),
      quantity: qty,
      unit: String(r.unit || 'PRS').toUpperCase(),
      rate,
      amount: amt,
      taxAmount: tax,
      total: tot,
      itc_eligibility: r.ledgerName || 'Ineligible (Others)'
    });
    b.subtotal += amt;
    b.tax_total += tax;
    b.amount += tot;
  }
  const purchaseBills = Array.from(expMap.values()).map(b => ({
    ...b,
    groups: JSON.stringify([{ name: 'ITEMS', items: b.items }]),
    due_amount: b.due_amount || Math.max(0, b.amount - b.amount_paid)
  }));

  const payoutReceipts = readCsvFile('Payout Records.csv').map(r => {
    const id = String(r['Receipt No.'] || '').trim();
    const statusRaw = String(r.Status || 'SETTLED').toUpperCase();
    return {
      id,
      receipt_no: id,
      date: parseFriendlyDate(r.Date),
      vendor_name: String(r['Vendor / Client'] || '').trim(),
      amount: num(r.Amount, 0),
      type: r.Type || 'Payout',
      status: statusRaw === 'ADVANCE' ? 'Advance' : statusRaw === 'SETTLED' ? 'Settled' : statusRaw,
      payment_mode: 'Bank Transfer',
      reference_no: id,
      tax_name: r['Tax Name'] || 'GST'
    };
  }).filter(pr => pr.id);

  return {
    vendors: vendorRows,
    inventory_items: inventoryRows,
    quotations,
    proforma_invoices: proformas,
    invoices,
    payments: paymentReceipts,
    purchase_bills: purchaseBills,
    payout_receipts: payoutReceipts
  };
}

async function main() {
  const data = buildPayloads();
  console.log('Parsed CSV summary from notes/csvtoimport (ONLY client CSV files):');
  for (const [k, list] of Object.entries(data)) {
    console.log(`  - ${k}: ${list.length} record(s)`);
  }

  if (!isCommit) {
    console.log('\nDry-run mode complete. No database changes were made.');
    console.log('To commit ONLY these records to Neon DB, run:');
    console.log('  DATABASE_URL="<your-neon-postgres-url>" node backend/scripts/import_csvtoimport_to_neon.js --commit');
    return;
  }

  if (!DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is required with --commit.');
    process.exit(1);
  }

  const pgPath = fs.existsSync(path.resolve(__dirname, '../node_modules/pg/esm/index.mjs'))
    ? path.resolve(__dirname, '../node_modules/pg/esm/index.mjs')
    : 'pg';
  const { default: pg } = await import(pgPath.startsWith('C:') || pgPath.startsWith('/') ? `file://${pgPath}` : pgPath);
  const pool = new pg.Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Ensure Refrens Import system user exists (id = 99)
    await client.query(`
      INSERT INTO users (id, username, email, password_hash, name, role, role_title, status)
      VALUES (99, 'refrens@system', 'refrens@murugan.com', 'SYSTEM_ACCOUNT', 'Refrens Import', 'system', 'Historical Refrens Data', 'ACTIVE')
      ON CONFLICT (id) DO NOTHING
    `);

    // Ensure target columns exist on Neon without triggering seeders
    await client.query("ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0");
    await client.query("ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS outstanding_balance NUMERIC");
    await client.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS is_advance INTEGER DEFAULT 0");
    await client.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_type VARCHAR(50) DEFAULT 'Invoice Payment'");
    await client.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Completed'");
    await client.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS tds_deducted NUMERIC DEFAULT 0");
    await client.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS notes TEXT");

    for (const v of data.vendors) {
      await client.query(
        `INSERT INTO vendors (id, name, industry, phone, email, country, currency, status, gstin, pan, gst_state, client_type, address_street, city, state, pincode, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         ON CONFLICT (name) DO UPDATE SET gstin=EXCLUDED.gstin, pan=EXCLUDED.pan, city=EXCLUDED.city, state=EXCLUDED.state, updated_at=CURRENT_TIMESTAMP`,
        [v.id, v.name, v.industry, v.phone, v.email, v.country, v.currency, v.status, v.gstin, v.pan, v.gst_state, v.client_type, v.address_street, v.city, v.state, v.pincode, v.created_at]
      );
    }

    for (const it of data.inventory_items) {
      await client.query(
        `INSERT INTO inventory_items (id, name, sku, category, hsn, unit, gst_rate, purchase_price, sale_price, opening_stock, purchased_qty, sold_qty, current_stock, reorder_level, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, hsn=EXCLUDED.hsn, purchase_price=EXCLUDED.purchase_price, sale_price=EXCLUDED.sale_price, current_stock=EXCLUDED.current_stock, updated_at=CURRENT_TIMESTAMP`,
        [it.id, it.name, it.sku, it.category, it.hsn, it.unit, it.gst_rate, it.purchase_price, it.sale_price, it.opening_stock, it.purchased_qty, it.sold_qty, it.current_stock, it.reorder_level, it.notes]
      );
    }

    for (const q of data.quotations) {
      await client.query(
        `INSERT INTO quotations (id, canvasser_id, canvasser_name, school_name, district, contact_person, phone, items, subtotal, tax_amount, discount_amount, grand_total, status, tags, created_at, address, gstin, doc_date, due_date, country_of_supply, place_of_supply, extra_charges, delivery_charges, round_up, terms_and_conditions, is_inter_state)
         VALUES ($1,99,'Refrens Import',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'[]',$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         ON CONFLICT (id) DO UPDATE SET canvasser_id=99, canvasser_name='Refrens Import', items=EXCLUDED.items, subtotal=EXCLUDED.subtotal, tax_amount=EXCLUDED.tax_amount, grand_total=EXCLUDED.grand_total, status=EXCLUDED.status`,
        [q.id, q.school_name, q.district, q.contact_person, q.phone, JSON.stringify(q.items), q.subtotal, q.tax_amount, q.discount_amount, q.grand_total, q.status, q.created_at, q.address, q.gstin, q.doc_date, q.due_date, q.country_of_supply, q.place_of_supply, q.extra_charges, q.delivery_charges, q.round_up, q.terms_and_conditions, q.is_inter_state]
      );
    }

    for (const p of data.proforma_invoices) {
      await client.query(
        `INSERT INTO proforma_invoices (id, canvasser_id, canvasser_name, school_name, district, contact_person, phone, items, subtotal, tax_amount, discount_amount, grand_total, paid_amount, outstanding_balance, status, payment_status, due_date, tags, created_at, address, gstin, doc_date, country_of_supply, place_of_supply, extra_charges, delivery_charges, round_up, terms_and_conditions, is_inter_state)
         VALUES ($1,99,'Refrens Import',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'[]',$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
         ON CONFLICT (id) DO UPDATE SET canvasser_id=99, canvasser_name='Refrens Import', items=EXCLUDED.items, subtotal=EXCLUDED.subtotal, tax_amount=EXCLUDED.tax_amount, grand_total=EXCLUDED.grand_total, paid_amount=EXCLUDED.paid_amount, outstanding_balance=EXCLUDED.outstanding_balance, status=EXCLUDED.status, payment_status=EXCLUDED.payment_status`,
        [p.id, p.school_name, p.district, p.contact_person, p.phone, JSON.stringify(p.items), p.subtotal, p.tax_amount, p.discount_amount, p.grand_total, p.paid_amount, p.outstanding_balance, p.status, p.payment_status, p.due_date, p.created_at, p.address, p.gstin, p.doc_date, p.country_of_supply, p.place_of_supply, p.extra_charges, p.delivery_charges, p.round_up, p.terms_and_conditions, p.is_inter_state]
      );
    }

    for (const inv of data.invoices) {
      await client.query(
        `INSERT INTO invoices (id, canvasser_id, canvasser_name, school_name, district, contact_person, phone, items, subtotal, tax_amount, discount_amount, grand_total, paid_amount, outstanding_balance, payment_status, due_date, tags, created_at, address, gstin, doc_date, country_of_supply, place_of_supply, extra_charges, delivery_charges, round_up, terms_and_conditions, is_inter_state)
         VALUES ($1,99,'Refrens Import',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'[]',$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
         ON CONFLICT (id) DO UPDATE SET canvasser_id=99, canvasser_name='Refrens Import', items=EXCLUDED.items, subtotal=EXCLUDED.subtotal, tax_amount=EXCLUDED.tax_amount, grand_total=EXCLUDED.grand_total, paid_amount=EXCLUDED.paid_amount, outstanding_balance=EXCLUDED.outstanding_balance, payment_status=EXCLUDED.payment_status`,
        [inv.id, inv.school_name, inv.district, inv.contact_person, inv.phone, JSON.stringify(inv.items), inv.subtotal, inv.tax_amount, inv.discount_amount, inv.grand_total, inv.paid_amount, inv.outstanding_balance, inv.payment_status, inv.due_date, inv.created_at, inv.address, inv.gstin, inv.doc_date, inv.country_of_supply, inv.place_of_supply, inv.extra_charges, inv.delivery_charges, inv.round_up, inv.terms_and_conditions, inv.is_inter_state]
      );
    }

    for (const pm of data.payments) {
      await client.query(
        `INSERT INTO payments (id, invoice_id, school_name, amount, payment_method, reference_number, recorded_by_name, recorded_by_role, notes, status, is_advance, payment_type, tags, recorded_at)
         VALUES ($1,$2,$3,$4,$5,$6,'Murugan Enterprises','Finance Admin',$7,$8,$9,$10,'[]',$11)
         ON CONFLICT (id) DO UPDATE SET amount=EXCLUDED.amount, status=EXCLUDED.status, is_advance=EXCLUDED.is_advance, payment_type=EXCLUDED.payment_type`,
        [pm.id, pm.invoice_id, pm.school_name, pm.amount, pm.payment_method, pm.reference_number, pm.notes, pm.status, pm.is_advance, pm.payment_type, pm.recorded_at]
      );
    }

    for (const pb of data.purchase_bills) {
      await client.query(
        `INSERT INTO purchase_bills (id, invoice_number, vendor_name, expense_date, due_date, amount, amount_paid, due_amount, subtotal, tax_total, status, tax_type, place_of_supply, discount_amount, groups, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (id) DO UPDATE SET amount=EXCLUDED.amount, subtotal=EXCLUDED.subtotal, tax_total=EXCLUDED.tax_total, groups=EXCLUDED.groups, status=EXCLUDED.status`,
        [pb.id, pb.invoice_number, pb.vendor_name, pb.expense_date, pb.due_date, pb.amount, pb.amount_paid, pb.due_amount, pb.subtotal, pb.tax_total, pb.status, pb.tax_type, pb.place_of_supply, pb.discount_amount, pb.groups, pb.notes]
      );
    }

    for (const pr of data.payout_receipts) {
      await client.query(
        `INSERT INTO payout_receipts (id, receipt_no, date, vendor_name, amount, type, status, payment_mode, reference_no, tax_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET amount=EXCLUDED.amount, status=EXCLUDED.status`,
        [pr.id, pr.receipt_no, pr.date, pr.vendor_name, pr.amount, pr.type, pr.status, pr.payment_mode, pr.reference_no, pr.tax_name]
      );
    }

    await client.query('COMMIT');
    console.log('\n✅ Successfully committed ONLY notes/csvtoimport CSV data to Neon DB.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Neon import failed (rolled back safely):', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
