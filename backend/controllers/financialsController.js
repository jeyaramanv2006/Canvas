import nodemailer from 'nodemailer';
import { db } from '../database/db.js';

// [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
export const HIDE_REFRENS_FOR_PRESENTATION = false;

function extractDocumentId(req) {
  const rawId = req.params.id || req.params[0] || req.body?.id || req.query?.id || '';
  try {
    return decodeURIComponent(rawId);
  } catch (e) {
    return rawId;
  }
}

async function logFinancialAudit({ entityType, entityId, action, summary = '', user = null, createdAt = null }) {
  try {
    const id = `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    if (createdAt) {
      await db.prepare(`
        INSERT INTO financial_audit_logs (
          id, entity_type, entity_id, action, summary, actor_id, actor_name, actor_role, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        String(entityType || ''),
        String(entityId || ''),
        String(action || ''),
        String(summary || ''),
        user?.id ? Number(user.id) : null,
        user?.name || 'System',
        user?.role || '',
        createdAt
      );
    } else {
      await db.prepare(`
        INSERT INTO financial_audit_logs (
          id, entity_type, entity_id, action, summary, actor_id, actor_name, actor_role
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        String(entityType || ''),
        String(entityId || ''),
        String(action || ''),
        String(summary || ''),
        user?.id ? Number(user.id) : null,
        user?.name || 'System',
        user?.role || ''
      );
    }
  } catch (err) {
    console.error('[Financial Audit] Non-fatal log error:', err.message);
  }
}

let auditBaselineSynced = false;
async function ensureFinancialAuditBaseline() {
  if (auditBaselineSynced) return;
  try {
    const existingLogs = await db.prepare('SELECT entity_type, entity_id FROM financial_audit_logs').all();
    const seen = new Set((existingLogs || []).map(r => `${r.entity_type}:${r.entity_id}`));

    const seedFrom = async (rows, entityType, buildRow) => {
      for (const r of (rows || [])) {
        const key = `${entityType}:${r.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const entry = buildRow(r);
        await logFinancialAudit({
          entityType,
          entityId: r.id,
          action: 'CREATE',
          summary: entry.summary,
          user: { name: entry.actorName || 'System', role: entry.actorRole || '' },
          createdAt: entry.createdAt || null
        });
      }
    };

    const [quotes, proformas, invoices, payments, vendors, bills, letterheads] = await Promise.all([
      db.prepare('SELECT id, school_name, grand_total, canvasser_name, created_at FROM quotations').all(),
      db.prepare('SELECT id, school_name, grand_total, canvasser_name, created_at FROM proforma_invoices').all(),
      db.prepare('SELECT id, school_name, grand_total, canvasser_name, created_at FROM invoices').all(),
      db.prepare('SELECT id, invoice_id, school_name, amount, recorded_by_name, recorded_by_role, recorded_at FROM payments').all(),
      db.prepare('SELECT id, name, gstin, created_at FROM vendors').all(),
      db.prepare('SELECT id, invoice_number, vendor_name, amount, created_at FROM purchase_bills').all(),
      db.prepare('SELECT id, ref_no, to_name, subject, created_by, created_at FROM letterheads').all()
    ]);

    await seedFrom(quotes, 'quotation', r => ({
      summary: `Created quotation ${r.id} for ${r.school_name} (₹${Number(r.grand_total || 0).toFixed(2)})`,
      actorName: r.canvasser_name || 'System',
      createdAt: r.created_at
    }));
    await seedFrom(proformas, 'proforma', r => ({
      summary: `Created proforma ${r.id} for ${r.school_name} (₹${Number(r.grand_total || 0).toFixed(2)})`,
      actorName: r.canvasser_name || 'System',
      createdAt: r.created_at
    }));
    await seedFrom(invoices, 'invoice', r => ({
      summary: `Created tax invoice ${r.id} for ${r.school_name} (₹${Number(r.grand_total || 0).toFixed(2)})`,
      actorName: r.canvasser_name || 'System',
      createdAt: r.created_at
    }));
    await seedFrom(payments, 'payment', r => ({
      summary: `Recorded payment ${r.id} of ₹${Number(r.amount || 0).toFixed(2)} for invoice ${r.invoice_id} (${r.school_name})`,
      actorName: r.recorded_by_name || 'System',
      actorRole: r.recorded_by_role || '',
      createdAt: r.recorded_at
    }));
    await seedFrom(vendors, 'vendor', r => ({
      summary: `Created vendor ${r.name}${r.gstin ? ` (GSTIN: ${r.gstin})` : ''}`,
      actorName: 'System',
      createdAt: r.created_at
    }));
    await seedFrom(bills, 'purchase', r => ({
      summary: `Created purchase bill ${r.invoice_number || r.id} for ${r.vendor_name} (₹${Number(r.amount || 0).toFixed(2)})`,
      actorName: 'System',
      createdAt: r.created_at
    }));
    await seedFrom(letterheads, 'letterhead', r => ({
      summary: `Created letterhead ${r.ref_no || r.id}${r.to_name ? ` for ${r.to_name}` : ''}${r.subject ? ` — ${r.subject}` : ''}`,
      actorName: r.created_by || 'System',
      createdAt: r.created_at
    }));

    auditBaselineSynced = true;
  } catch (err) {
    console.error('[Financial Audit] Baseline backfill warning:', err.message);
  }
}

export async function getFinancialAuditLogs(req, res) {
  try {
    await ensureFinancialAuditBaseline();
    const entityType = req.query?.entity_type ? String(req.query.entity_type).trim() : '';
    let rows;
    if (entityType && entityType !== 'all') {
      rows = await db.prepare(
        'SELECT * FROM financial_audit_logs WHERE entity_type = ? ORDER BY created_at DESC LIMIT 300'
      ).all(entityType);
    } else {
      rows = await db.prepare(
        'SELECT * FROM financial_audit_logs ORDER BY created_at DESC LIMIT 300'
      ).all();
    }
    return res.json(rows || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
// ── Products ─────────────────────────────────────────────────────────────
export async function getProducts(req, res) {
  try {
    const products = await db.prepare('SELECT * FROM products ORDER BY id ASC').all();
    return res.json(products || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createProduct(req, res) {
  try {
    const { name, category, unit_price, unit, hsn, gst_rate = 18.0 } = req.body;
    if (!name || !unit_price || !unit) {
      return res.status(400).json({ error: 'Name, unit_price, and unit are required' });
    }

    const stmt = db.prepare(`
      INSERT INTO products (name, category, unit_price, unit, hsn, gst_rate)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = await stmt.run(name, category || 'General', Number(unit_price), unit, hsn || '611595', Number(gst_rate));
    const latestProd = await db.prepare('SELECT id FROM products ORDER BY id DESC LIMIT 1').get();
    const prodId = result.lastInsertRowid || (latestProd ? latestProd.id : 1);
    const newProduct = await db.prepare('SELECT * FROM products WHERE id = ?').get(Number(prodId));
    return res.status(201).json(newProduct);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateProduct(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, category, unit_price, unit, hsn, gst_rate } = req.body;
    await db.prepare(`
      UPDATE products SET
        name = COALESCE(?, name),
        category = COALESCE(?, category),
        unit_price = COALESCE(?, unit_price),
        unit = COALESCE(?, unit),
        hsn = COALESCE(?, hsn),
        gst_rate = COALESCE(?, gst_rate)
      WHERE id = ?
    `).run(name, category, unit_price !== undefined ? Number(unit_price) : null, unit, hsn, gst_rate !== undefined ? Number(gst_rate) : null, id);

    const updated = await db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteProduct(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    await db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Document Sequencing Helpers ──────────────────────────────────────────────
export function getFYCode(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;
  const year = validDate.getFullYear();
  const month = validDate.getMonth(); // 0 = Jan ... 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

export function formatSequenceId(index, prefix = 'A') {
  return `${prefix}${String(index).padStart(5, '0')}`;
}

export async function generateNextSequentialId(tableName, customPrefix = null, dateStr = null) {
  try {
    const fy = getFYCode(dateStr);
    let systemPrefix = customPrefix;

    if (!systemPrefix) {
      if (tableName === 'quotations') systemPrefix = `ME-QTN-${fy}`;
      else if (tableName === 'proforma_invoices') systemPrefix = `ME-PR-INV-${fy}`;
      else if (tableName === 'invoices') systemPrefix = `ME-TX-INV-${fy}`;
      else if (tableName === 'payments') systemPrefix = `ME-RCPT-${fy}`;
      else if (tableName === 'purchase_bills') systemPrefix = `ME-BLL-${fy}`;
      else systemPrefix = `ME-DOC-${fy}`;
    }

    // If custom prefix is a legacy single-character prefix e.g. 'A'
    if (/^[A-Z]$/i.test(systemPrefix)) {
      const rows = await db.prepare(`SELECT id FROM ${tableName}`).all();
      let maxSeq = 0;
      const regex = new RegExp(`^${systemPrefix}(\\d+)$`, 'i');
      (rows || []).forEach(r => {
        if (r && r.id) {
          const match = r.id.match(regex);
          if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxSeq) maxSeq = num;
          }
        }
      });
      return formatSequenceId(maxSeq + 1, systemPrefix);
    }

    // Company format: e.g. ME-QTN-26-27/0001
    const rows = await db.prepare(`SELECT id FROM ${tableName} WHERE id LIKE ?`).all(`${systemPrefix}/%`);
    let maxSeq = 0;
    const regex = new RegExp(`^${systemPrefix.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}/(\\d+)$`, 'i');
    (rows || []).forEach(r => {
      if (r && r.id) {
        const match = r.id.match(regex);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
    });

    return `${systemPrefix}/${String(maxSeq + 1).padStart(4, '0')}`;
  } catch (err) {
    console.error(`Error generating sequence for ${tableName}:`, err);
    return `ME-0001`;
  }
}

export async function resequenceDocumentTable(tableName, prefix = 'A') {
  try {
    // Sort all records chronologically
    const rows = await db.prepare(`SELECT id, created_at FROM ${tableName} ORDER BY created_at ASC, id ASC`).all();
    if (!rows || rows.length === 0) return;

    // Track ID mappings for updating foreign keys
    const idMap = [];
    rows.forEach((row, idx) => {
      const targetId = formatSequenceId(idx + 1, prefix);
      if (row.id !== targetId) {
        idMap.push({ oldId: row.id, newId: targetId });
      }
    });

    if (idMap.length === 0) return;

    // Phase 1: Set temporary IDs to avoid collisions
    for (const m of idMap) {
      const tempId = `__TMP_${m.newId}_${Date.now()}_${Math.random()}`;
      await db.prepare(`UPDATE ${tableName} SET id = ? WHERE id = ?`).run(tempId, m.oldId);
      m.tempId = tempId;
    }

    // Phase 2: Set final sequential target IDs and update linked foreign keys
    for (const m of idMap) {
      await db.prepare(`UPDATE ${tableName} SET id = ? WHERE id = ?`).run(m.newId, m.tempId);

      // Cascading foreign keys updates
      if (tableName === 'quotations') {
        try {
          await db.prepare(`UPDATE invoices SET quotation_id = ? WHERE quotation_id = ?`).run(m.newId, m.oldId);
          await db.prepare(`UPDATE proforma_invoices SET quotation_id = ? WHERE quotation_id = ?`).run(m.newId, m.oldId);
        } catch (fkErr) { }
      } else if (tableName === 'proforma_invoices') {
        try {
          await db.prepare(`UPDATE invoices SET proforma_id = ? WHERE proforma_id = ?`).run(m.newId, m.oldId);
        } catch (fkErr) { }
      } else if (tableName === 'invoices') {
        try {
          await db.prepare(`UPDATE payments SET invoice_id = ? WHERE invoice_id = ?`).run(m.newId, m.oldId);
        } catch (fkErr) { }
      }
    }
  } catch (err) {
    console.error(`Error during re-sequencing for ${tableName}:`, err);
  }
}

// ── Shared Sales Document PDF/Editable Metadata Helpers ──────────────────
const SALES_META_NUMERIC_KEYS = ['extra_charges', 'delivery_charges', 'round_up'];
const SALES_META_BOOL_KEYS = ['hide_bank_details', 'is_inter_state'];

function extractSalesMeta(body = {}) {
  const docDateVal = body.doc_date !== undefined ? body.doc_date : (body.date !== undefined ? body.date : null);
  const dueDateVal = body.due_date !== undefined ? body.due_date : (body.valid_until !== undefined ? body.valid_until : null);
  return {
    address: body.address || '',
    gstin: body.gstin || '',
    doc_date: docDateVal ? String(docDateVal).trim() : null,
    due_date: dueDateVal ? String(dueDateVal).trim() : null,
    country_of_supply: body.country_of_supply || 'India',
    place_of_supply: body.place_of_supply || 'Tamil Nadu (33)',
    extra_charges: Number(body.extra_charges || 0),
    delivery_charges: Number(body.delivery_charges || 0),
    round_up: Number(body.round_up || 0),
    terms_and_conditions: body.terms_and_conditions !== undefined ? body.terms_and_conditions : null,
    hide_bank_details: body.hide_bank_details ? 1 : 0,
    is_inter_state: body.is_inter_state !== undefined && body.is_inter_state !== null ? (body.is_inter_state ? 1 : 0) : null
  };
}

function appendSalesMetaUpdates(body, updates, params, includeDueDate = false) {
  if (body.address !== undefined) { updates.push('address = ?'); params.push(body.address); }
  if (body.gstin !== undefined) { updates.push('gstin = ?'); params.push(body.gstin); }
  if (body.doc_date !== undefined || body.date !== undefined) {
    const val = body.doc_date !== undefined ? body.doc_date : body.date;
    updates.push('doc_date = ?');
    params.push(val ? String(val).trim() : null);
  }
  if (includeDueDate && (body.due_date !== undefined || body.valid_until !== undefined)) {
    const val = body.due_date !== undefined ? body.due_date : body.valid_until;
    updates.push('due_date = ?');
    params.push(val ? String(val).trim() : null);
  }
  if (body.country_of_supply !== undefined) { updates.push('country_of_supply = ?'); params.push(body.country_of_supply); }
  if (body.place_of_supply !== undefined) { updates.push('place_of_supply = ?'); params.push(body.place_of_supply); }
  if (body.terms_and_conditions !== undefined) { updates.push('terms_and_conditions = ?'); params.push(body.terms_and_conditions); }
  for (const key of SALES_META_NUMERIC_KEYS) {
    if (body[key] !== undefined) { updates.push(`${key} = ?`); params.push(Number(body[key]) || 0); }
  }
  for (const key of SALES_META_BOOL_KEYS) {
    if (body[key] !== undefined) {
      updates.push(`${key} = ?`);
      params.push(body[key] === null ? null : (body[key] ? 1 : 0));
    }
  }
}

// ── Quotations ───────────────────────────────────────────────────────────
export async function getQuotations(req, res) {
  try {
    const user = req.user;
    let query = 'SELECT * FROM quotations WHERE 1=1';
    // [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
    if (HIDE_REFRENS_FOR_PRESENTATION) {
      query += " AND canvasser_name != 'Refrens Import' AND id NOT LIKE 'A%'";
    }
    const params = [];

    if (['canvasser', 'cvs'].includes(user.role)) {
      query += ' AND canvasser_id = ?';
      params.push(user.id);
    }
    query += ' ORDER BY created_at ASC, id ASC';

    const rows = await db.prepare(query).all(...params);
    return res.json((rows || []).map(r => ({
      ...r,
      items: typeof r.items === 'string' ? JSON.parse(r.items || '[]') : (r.items || []),
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || [])
    })));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createQuotation(req, res) {
  try {
    const user = req.user;
    const body = req.body;
    const id = body.id || (await generateNextSequentialId('quotations'));

    const meta = extractSalesMeta(body);
    const stmt = db.prepare(`
      INSERT INTO quotations (
        id, visit_id, canvasser_id, canvasser_name, school_name,
        district, contact_person, phone, items, subtotal,
        tax_amount, discount_amount, grand_total, status, tags, created_at,
        address, gstin, doc_date, due_date, country_of_supply, place_of_supply,
        extra_charges, delivery_charges, round_up, terms_and_conditions, hide_bank_details, is_inter_state
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = body.created_at || new Date().toISOString();
    const canvasserId = (body.canvasser_id !== undefined && body.canvasser_id !== null && body.canvasser_id !== '') ? Number(body.canvasser_id) : user.id;
    const canvasserName = body.canvasser_name || user.name || 'Sales Representative';

    await stmt.run(
      id,
      body.visit_id ? Number(body.visit_id) : null,
      canvasserId,
      canvasserName,
      body.school_name,
      body.district || '',
      body.contact_person || '',
      body.phone || '',
      JSON.stringify(body.items || []),
      Number(body.subtotal || 0),
      Number(body.tax_amount || 0),
      Number(body.discount_amount || 0),
      Number(body.grand_total || 0),
      body.status || 'Sent',
      JSON.stringify(body.tags || []),
      now,
      meta.address,
      meta.gstin,
      meta.doc_date,
      meta.due_date,
      meta.country_of_supply,
      meta.place_of_supply,
      meta.extra_charges,
      meta.delivery_charges,
      meta.round_up,
      meta.terms_and_conditions,
      meta.hide_bank_details,
      meta.is_inter_state
    );

    // If linked to a visit, auto-update visit outcome to "Quote Given" and add audit log
    if (body.visit_id) {
      await db.prepare("UPDATE visits SET outcome_status = 'Quote Given', updated_at = ? WHERE id = ?").run(now, Number(body.visit_id));
      await db.prepare(`
        INSERT INTO audit_logs (visit_id, actor_id, actor_name, actor_role, action, changed_fields, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        Number(body.visit_id),
        user.id,
        user.name,
        ['canvasser', 'cvs'].includes(user.role) ? 'Canvasser' : 'Admin',
        'UPDATE',
        JSON.stringify([{ field: 'Outcome Status', from: 'Previous', to: 'Quote Given (Linked to ' + id + ')' }]),
        now
      );
    }

    const created = await db.prepare('SELECT * FROM quotations WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'quotation',
      entityId: id,
      action: 'CREATE',
      summary: `Created Quotation for ${body.school_name || 'Client'} (₹${Number(body.grand_total || 0).toLocaleString('en-IN')})`,
      user: req.user
    });
    return res.status(201).json({
      ...created,
      items: JSON.parse(created.items || '[]'),
      tags: typeof created.tags === 'string' ? JSON.parse(created.tags || '[]') : (created.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateQuotation(req, res) {
  try {
    const id = extractDocumentId(req);
    const body = req.body;

    const updates = [];
    const params = [];

    if (body.canvasser_id !== undefined) { updates.push('canvasser_id = ?'); params.push(body.canvasser_id ? Number(body.canvasser_id) : 99); }
    if (body.canvasser_name !== undefined) { updates.push('canvasser_name = ?'); params.push(body.canvasser_name); }
    if (body.school_name !== undefined) { updates.push('school_name = ?'); params.push(body.school_name); }
    if (body.district !== undefined) { updates.push('district = ?'); params.push(body.district); }
    if (body.contact_person !== undefined) { updates.push('contact_person = ?'); params.push(body.contact_person); }
    if (body.phone !== undefined) { updates.push('phone = ?'); params.push(body.phone); }
    if (body.items !== undefined) { updates.push('items = ?'); params.push(typeof body.items === 'string' ? body.items : JSON.stringify(body.items)); }
    if (body.subtotal !== undefined) { updates.push('subtotal = ?'); params.push(Number(body.subtotal)); }
    if (body.tax_amount !== undefined) { updates.push('tax_amount = ?'); params.push(Number(body.tax_amount)); }
    if (body.discount_amount !== undefined) { updates.push('discount_amount = ?'); params.push(Number(body.discount_amount)); }
    if (body.grand_total !== undefined) { updates.push('grand_total = ?'); params.push(Number(body.grand_total)); }
    if (body.status !== undefined) { updates.push('status = ?'); params.push(body.status); }
    if (body.tags !== undefined) { updates.push('tags = ?'); params.push(typeof body.tags === 'string' ? body.tags : JSON.stringify(body.tags)); }
    appendSalesMetaUpdates(body, updates, params, true);

    if (updates.length > 0) {
      params.push(id);
      await db.prepare(`UPDATE quotations SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    const updated = await db.prepare('SELECT * FROM quotations WHERE id = ?').get(id);
    if (!updated) {
      return res.status(404).json({ error: 'Quotation not found: ' + id });
    }
    await logFinancialAudit({
      entityType: 'quotation',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated Quotation for ${updated.school_name || 'Client'} (₹${Number(updated.grand_total || 0).toLocaleString('en-IN')})`,
      user: req.user
    });
    return res.json({
      ...updated,
      items: typeof updated.items === 'string' ? JSON.parse(updated.items || '[]') : (updated.items || []),
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteQuotation(req, res) {
  try {
    const id = extractDocumentId(req);
    const existing = await db.prepare('SELECT school_name FROM quotations WHERE id = ?').get(id);
    await db.prepare('DELETE FROM quotations WHERE id = ?').run(id);
    await logFinancialAudit({
      entityType: 'quotation',
      entityId: id,
      action: 'DELETE',
      summary: `Deleted Quotation${existing?.school_name ? ` for ${existing.school_name}` : ''}`,
      user: req.user
    });

    return res.json({ success: true, message: 'Quotation deleted' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Proforma Invoices ───────────────────────────────────────────────────
export async function getProformaInvoices(req, res) {
  try {
    const user = req.user;
    let query = 'SELECT * FROM proforma_invoices WHERE 1=1';
    // [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
    if (HIDE_REFRENS_FOR_PRESENTATION) {
      query += " AND canvasser_name != 'Refrens Import' AND id NOT LIKE 'A%'";
    }
    const params = [];

    if (['canvasser', 'cvs'].includes(user.role)) {
      query += ' WHERE canvasser_id = ?';
      params.push(user.id);
    }
    query += ' ORDER BY created_at ASC, id ASC';

    const rows = await db.prepare(query).all(...params);
    return res.json((rows || []).map(r => ({
      ...r,
      items: typeof r.items === 'string' ? JSON.parse(r.items || '[]') : (r.items || []),
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || [])
    })));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

function normalizeDueDateAndStatus(dueDateRaw, statusRaw, isPaid = false) {
  let dueDate = dueDateRaw || null;
  let status = statusRaw || 'Pending';

  if (dueDate && typeof dueDate === 'string') {
    const trimmed = dueDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      dueDate = trimmed;
    } else {
      const parsed = new Date(trimmed);
      if (!isNaN(parsed.getTime())) {
        dueDate = parsed.toISOString().split('T')[0];
      }
    }
  }

  if (status === 'Overdue' && dueDate) {
    const dueTime = new Date(dueDate).getTime();
    const todayStart = new Date().setHours(0, 0, 0, 0);
    if (dueTime >= todayStart) {
      status = 'Pending';
    }
  }

  if (isPaid) {
    status = 'Paid';
  }

  return { dueDate, status };
}

export async function createProformaInvoice(req, res) {
  try {
    const user = req.user;
    const body = req.body;
    const id = body.id || (await generateNextSequentialId('proforma_invoices'));
    const now = body.created_at || new Date().toISOString();

    const canvasserId = (body.canvasser_id !== undefined && body.canvasser_id !== null && body.canvasser_id !== '') ? Number(body.canvasser_id) : user.id;
    const canvasserName = body.canvasser_name || user.name || 'Sales Representative';

    const normalized = normalizeDueDateAndStatus(body.due_date, body.status, (body.status || '').toLowerCase() === 'paid');
    const meta = extractSalesMeta(body);
    const profGrandTotal = Number(body.grand_total || 0);
    const profPaidAmount = Number(body.paid_amount || 0);
    const profOutstanding = body.outstanding_balance !== undefined
      ? Number(body.outstanding_balance)
      : Math.max(0, profGrandTotal - profPaidAmount);

    await db.prepare(`
      INSERT INTO proforma_invoices (
        id, quotation_id, visit_id, canvasser_id, canvasser_name,
        school_name, district, contact_person, phone, items,
        subtotal, tax_amount, discount_amount, grand_total,
        status, payment_status, due_date, tags, created_at,
        paid_amount, outstanding_balance,
        address, gstin, doc_date, country_of_supply, place_of_supply,
        extra_charges, delivery_charges, round_up, terms_and_conditions, hide_bank_details, is_inter_state
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.quotation_id || null,
      body.visit_id ? Number(body.visit_id) : null,
      canvasserId,
      canvasserName,
      body.school_name,
      body.district || '',
      body.contact_person || '',
      body.phone || '',
      JSON.stringify(body.items || []),
      Number(body.subtotal || 0),
      Number(body.tax_amount || 0),
      Number(body.discount_amount || 0),
      profGrandTotal,
      normalized.status,
      body.payment_status || 'Unpaid',
      normalized.dueDate,
      JSON.stringify(body.tags || []),
      now,
      profPaidAmount,
      profOutstanding,
      meta.address,
      meta.gstin,
      meta.doc_date,
      meta.country_of_supply,
      meta.place_of_supply,
      meta.extra_charges,
      meta.delivery_charges,
      meta.round_up,
      meta.terms_and_conditions,
      meta.hide_bank_details,
      meta.is_inter_state
    );

    const created = await db.prepare('SELECT * FROM proforma_invoices WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'proforma',
      entityId: id,
      action: 'CREATE',
      summary: `Created Proforma for ${body.school_name || 'Client'} (₹${profGrandTotal.toLocaleString('en-IN')})`,
      user: req.user
    });
    return res.status(201).json({
      ...created,
      items: JSON.parse(created.items || '[]'),
      tags: typeof created.tags === 'string' ? JSON.parse(created.tags || '[]') : (created.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateProformaInvoice(req, res) {
  try {
    const id = extractDocumentId(req);
    const body = req.body;

    const updates = [];
    const params = [];

    const normalized = normalizeDueDateAndStatus(
      body.due_date,
      body.status,
      (body.status || body.payment_status || '').toLowerCase() === 'paid'
    );

    if (body.canvasser_id !== undefined) { updates.push('canvasser_id = ?'); params.push(body.canvasser_id ? Number(body.canvasser_id) : 99); }
    if (body.canvasser_name !== undefined) { updates.push('canvasser_name = ?'); params.push(body.canvasser_name); }
    if (body.quotation_id !== undefined) { updates.push('quotation_id = ?'); params.push(body.quotation_id); }
    if (body.school_name !== undefined) { updates.push('school_name = ?'); params.push(body.school_name); }
    if (body.district !== undefined) { updates.push('district = ?'); params.push(body.district); }
    if (body.contact_person !== undefined) { updates.push('contact_person = ?'); params.push(body.contact_person); }
    if (body.phone !== undefined) { updates.push('phone = ?'); params.push(body.phone); }
    if (body.items !== undefined) { updates.push('items = ?'); params.push(typeof body.items === 'string' ? body.items : JSON.stringify(body.items)); }
    if (body.subtotal !== undefined) { updates.push('subtotal = ?'); params.push(Number(body.subtotal)); }
    if (body.tax_amount !== undefined) { updates.push('tax_amount = ?'); params.push(Number(body.tax_amount)); }
    if (body.discount_amount !== undefined) { updates.push('discount_amount = ?'); params.push(Number(body.discount_amount)); }
    if (body.grand_total !== undefined) { updates.push('grand_total = ?'); params.push(Number(body.grand_total)); }
    if (body.status !== undefined) { updates.push('status = ?'); params.push(normalized.status); }
    if (body.payment_status !== undefined) { updates.push('payment_status = ?'); params.push(body.payment_status); }
    else if (body.status !== undefined) { updates.push('payment_status = ?'); params.push(normalized.status); }
    if (body.due_date !== undefined) { updates.push('due_date = ?'); params.push(normalized.dueDate); }
    if (body.paid_amount !== undefined) { updates.push('paid_amount = ?'); params.push(Number(body.paid_amount) || 0); }
    if (body.outstanding_balance !== undefined) {
      updates.push('outstanding_balance = ?');
      params.push(Number(body.outstanding_balance) || 0);
    } else if (body.paid_amount !== undefined || body.grand_total !== undefined) {
      const pfRow = await db.prepare('SELECT grand_total, paid_amount FROM proforma_invoices WHERE id = ?').get(id);
      if (pfRow) {
        const gt = body.grand_total !== undefined ? Number(body.grand_total) : Number(pfRow.grand_total || 0);
        const pa = body.paid_amount !== undefined ? Number(body.paid_amount) : Number(pfRow.paid_amount || 0);
        updates.push('outstanding_balance = ?');
        params.push(Math.max(0, gt - pa));
      }
    }
    if (body.tags !== undefined) { updates.push('tags = ?'); params.push(typeof body.tags === 'string' ? body.tags : JSON.stringify(body.tags)); }
    appendSalesMetaUpdates(body, updates, params, false);

    if (updates.length > 0) {
      params.push(id);
      await db.prepare(`UPDATE proforma_invoices SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    const updated = await db.prepare('SELECT * FROM proforma_invoices WHERE id = ?').get(id);
    if (!updated) {
      return res.status(404).json({ error: 'Proforma Invoice not found: ' + id });
    }
    await logFinancialAudit({
      entityType: 'proforma',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated Proforma for ${updated.school_name || 'Client'} (₹${Number(updated.grand_total || 0).toLocaleString('en-IN')})`,
      user: req.user
    });
    return res.json({
      ...updated,
      items: typeof updated.items === 'string' ? JSON.parse(updated.items || '[]') : (updated.items || []),
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteProformaInvoice(req, res) {
  try {
    const id = extractDocumentId(req);
    const existing = await db.prepare('SELECT school_name FROM proforma_invoices WHERE id = ?').get(id);
    await db.prepare('DELETE FROM proforma_invoices WHERE id = ?').run(id);
    await logFinancialAudit({
      entityType: 'proforma',
      entityId: id,
      action: 'DELETE',
      summary: `Deleted Proforma${existing?.school_name ? ` for ${existing.school_name}` : ''}`,
      user: req.user
    });

    return res.json({ success: true, message: 'Proforma Invoice deleted' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Invoices ─────────────────────────────────────────────────────────────
export async function getInvoices(req, res) {
  try {
    const user = req.user;
    let query = 'SELECT * FROM invoices WHERE 1=1';
    // [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
    if (HIDE_REFRENS_FOR_PRESENTATION) {
      query += " AND canvasser_name != 'Refrens Import' AND id NOT LIKE 'A%'";
    }
    const params = [];

    if (['canvasser', 'cvs'].includes(user.role)) {
      query += ' WHERE canvasser_id = ?';
      params.push(user.id);
    }
    query += ' ORDER BY created_at ASC, id ASC';

    const rows = await db.prepare(query).all(...params);
    return res.json((rows || []).map(r => ({
      ...r,
      items: typeof r.items === 'string' ? JSON.parse(r.items || '[]') : (r.items || []),
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || [])
    })));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createInvoice(req, res) {
  try {
    const user = req.user;
    const body = req.body;
    const id = body.id || (await generateNextSequentialId('invoices'));
    const now = body.created_at || new Date().toISOString();

    const grandTotal = Number(body.grand_total || 0);
    const paidAmount = Number(body.paid_amount || 0);
    const outstanding = Math.max(0, grandTotal - paidAmount);
    const rawPaymentStatus = body.status || body.payment_status || (outstanding === 0 ? 'Fully Paid' : paidAmount > 0 ? 'Partially Paid' : 'Unpaid');

    const normalized = normalizeDueDateAndStatus(body.due_date, rawPaymentStatus, outstanding === 0 || rawPaymentStatus === 'Paid' || rawPaymentStatus === 'Fully Paid');
    const paymentStatus = normalized.status;

    const canvasserId = (body.canvasser_id !== undefined && body.canvasser_id !== null && body.canvasser_id !== '') ? Number(body.canvasser_id) : user.id;
    const canvasserName = body.canvasser_name || user.name || 'Sales Representative';
    const meta = extractSalesMeta(body);

    await db.prepare(`
      INSERT INTO invoices (
        id, quotation_id, proforma_id, visit_id, canvasser_id, canvasser_name,
        school_name, district, contact_person, phone, items,
        subtotal, tax_amount, discount_amount, grand_total,
        paid_amount, outstanding_balance, payment_status, due_date, tags, created_at,
        address, gstin, doc_date, country_of_supply, place_of_supply,
        extra_charges, delivery_charges, round_up, terms_and_conditions, hide_bank_details, is_inter_state
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      body.quotation_id || null,
      body.proforma_id || null,
      body.visit_id ? Number(body.visit_id) : null,
      canvasserId,
      canvasserName,
      body.school_name,
      body.district || '',
      body.contact_person || '',
      body.phone || '',
      JSON.stringify(body.items || []),
      Number(body.subtotal || 0),
      Number(body.tax_amount || 0),
      Number(body.discount_amount || 0),
      grandTotal,
      paidAmount,
      outstanding,
      paymentStatus,
      normalized.dueDate,
      JSON.stringify(body.tags || []),
      now,
      meta.address,
      meta.gstin,
      meta.doc_date,
      meta.country_of_supply,
      meta.place_of_supply,
      meta.extra_charges,
      meta.delivery_charges,
      meta.round_up,
      meta.terms_and_conditions,
      meta.hide_bank_details,
      meta.is_inter_state
    );

    // If linked to a visit, auto-update visit outcome to "Won"
    if (body.visit_id) {
      await db.prepare("UPDATE visits SET outcome_status = 'Won', updated_at = ? WHERE id = ?").run(now, Number(body.visit_id));
      await db.prepare(`
        INSERT INTO audit_logs (visit_id, actor_id, actor_name, actor_role, action, changed_fields, timestamp)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        Number(body.visit_id),
        user.id,
        user.name,
        ['canvasser', 'cvs'].includes(user.role) ? 'Canvasser' : 'Admin',
        'UPDATE',
        JSON.stringify([{ field: 'Outcome Status', from: 'Previous', to: 'Won (Converted to ' + id + ')' }]),
        now
      );
    }

    const created = await db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'invoice',
      entityId: id,
      action: 'CREATE',
      summary: `Created Tax Invoice for ${body.school_name || 'Client'} (₹${grandTotal.toLocaleString('en-IN')})`,
      user: req.user
    });
    await syncInventoryFromLineItems(body.items || [], 1, 'sale', {
      referenceId: id,
      partyName: body.school_name || 'Client',
      movementDate: body.date || new Date().toISOString().slice(0, 10),
      actorName: user?.name || 'System',
      actorRole: user?.role || ''
    });
    return res.status(201).json({
      ...created,
      items: JSON.parse(created.items || '[]'),
      tags: typeof created.tags === 'string' ? JSON.parse(created.tags || '[]') : (created.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateInvoice(req, res) {
  try {
    const id = extractDocumentId(req);
    const body = req.body;
    const prevInv = await db.prepare('SELECT items FROM invoices WHERE id = ?').get(id);

    const updates = [];
    const params = [];

    const normalized = normalizeDueDateAndStatus(
      body.due_date,
      body.status || body.payment_status,
      (body.status || body.payment_status || '').toLowerCase() === 'paid' || (body.status || body.payment_status || '').toLowerCase() === 'fully paid'
    );

    if (body.canvasser_id !== undefined) { updates.push('canvasser_id = ?'); params.push(body.canvasser_id ? Number(body.canvasser_id) : 99); }
    if (body.canvasser_name !== undefined) { updates.push('canvasser_name = ?'); params.push(body.canvasser_name); }
    if (body.quotation_id !== undefined) { updates.push('quotation_id = ?'); params.push(body.quotation_id); }
    if (body.proforma_id !== undefined) { updates.push('proforma_id = ?'); params.push(body.proforma_id); }
    if (body.school_name !== undefined) { updates.push('school_name = ?'); params.push(body.school_name); }
    if (body.district !== undefined) { updates.push('district = ?'); params.push(body.district); }
    if (body.contact_person !== undefined) { updates.push('contact_person = ?'); params.push(body.contact_person); }
    if (body.phone !== undefined) { updates.push('phone = ?'); params.push(body.phone); }
    if (body.items !== undefined) { updates.push('items = ?'); params.push(typeof body.items === 'string' ? body.items : JSON.stringify(body.items)); }
    if (body.subtotal !== undefined) { updates.push('subtotal = ?'); params.push(Number(body.subtotal)); }
    if (body.tax_amount !== undefined) { updates.push('tax_amount = ?'); params.push(Number(body.tax_amount)); }
    if (body.discount_amount !== undefined) { updates.push('discount_amount = ?'); params.push(Number(body.discount_amount)); }
    if (body.grand_total !== undefined) { updates.push('grand_total = ?'); params.push(Number(body.grand_total)); }
    if (body.paid_amount !== undefined) { updates.push('paid_amount = ?'); params.push(Number(body.paid_amount)); }
    if (body.outstanding_balance !== undefined) { updates.push('outstanding_balance = ?'); params.push(Number(body.outstanding_balance)); }
    if (body.payment_status !== undefined) { updates.push('payment_status = ?'); params.push(normalized.status); }
    else if (body.status !== undefined) { updates.push('payment_status = ?'); params.push(normalized.status); }
    if (body.due_date !== undefined) { updates.push('due_date = ?'); params.push(normalized.dueDate); }
    if (body.tags !== undefined) { updates.push('tags = ?'); params.push(typeof body.tags === 'string' ? body.tags : JSON.stringify(body.tags)); }
    appendSalesMetaUpdates(body, updates, params, false);

    // If grand_total or paid_amount were provided and outstanding wasn't explicitly set, calculate it
    if ((body.grand_total !== undefined || body.paid_amount !== undefined) && body.outstanding_balance === undefined) {
      const inv = await db.prepare('SELECT grand_total, paid_amount FROM invoices WHERE id = ?').get(id);
      if (inv) {
        const gt = body.grand_total !== undefined ? Number(body.grand_total) : Number(inv.grand_total || 0);
        const pa = body.paid_amount !== undefined ? Number(body.paid_amount) : Number(inv.paid_amount || 0);
        const outstanding = Math.max(0, gt - pa);
        const status = outstanding === 0 ? 'Fully Paid' : pa > 0 ? 'Partially Paid' : 'Unpaid';
        updates.push('outstanding_balance = ?');
        params.push(outstanding);
        if (body.payment_status === undefined) {
          updates.push('payment_status = ?');
          params.push(status);
        }
      }
    }

    if (updates.length > 0) {
      params.push(id);
      await db.prepare(`UPDATE invoices SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    const updated = await db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
    if (!updated) {
      return res.status(404).json({ error: 'Invoice not found: ' + id });
    }
    await logFinancialAudit({
      entityType: 'invoice',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated Tax Invoice for ${updated.school_name || 'Client'} (₹${Number(updated.grand_total || 0).toLocaleString('en-IN')})`,
      user: req.user
    });
    if (body.items !== undefined) {
      if (prevInv?.items) {
        await syncInventoryFromLineItems(prevInv.items, -1, 'sale', {
          referenceId: id,
          partyName: prevInv.school_name || 'Client',
          movementDate: new Date().toISOString().slice(0, 10),
          notes: 'Invoice edited (previous stock reversed)',
          actorName: req.user?.name || 'System',
          actorRole: req.user?.role || ''
        });
      }
      await syncInventoryFromLineItems(body.items, 1, 'sale', {
        referenceId: id,
        partyName: body.school_name || prevInv?.school_name || 'Client',
        movementDate: body.date || new Date().toISOString().slice(0, 10),
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    return res.json({
      ...updated,
      items: typeof updated.items === 'string' ? JSON.parse(updated.items || '[]') : (updated.items || []),
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteInvoice(req, res) {
  try {
    const id = extractDocumentId(req);
    const existingInv = await db.prepare('SELECT items, school_name FROM invoices WHERE id = ?').get(id);
    await db.prepare('DELETE FROM payments WHERE invoice_id = ?').run(id);
    await db.prepare('DELETE FROM invoices WHERE id = ?').run(id);
    await logFinancialAudit({
      entityType: 'invoice',
      entityId: id,
      action: 'DELETE',
      summary: `Deleted Tax Invoice${existingInv?.school_name ? ` for ${existingInv.school_name}` : ''}`,
      user: req.user
    });
    if (existingInv?.items) {
      await syncInventoryFromLineItems(existingInv.items, -1, 'sale', {
        referenceId: id,
        partyName: existingInv.school_name || 'Client',
        movementDate: new Date().toISOString().slice(0, 10),
        notes: 'Invoice deleted (stock restored)',
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }

    return res.json({ success: true, message: 'Invoice deleted' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Payments & Receipts ─────────────────────────────────────────────────
function isPaymentSettledStatus(status) {
  const s = String(status || '').trim();
  return !['Payment To Be Made', 'Cancelled', 'Bounced'].includes(s);
}

async function applyDocPaymentTotals(targetTable, docId, paidAmount, grandTotal, fallbackStatus = null) {
  const outstanding = Math.max(0, Number(grandTotal || 0) - Number(paidAmount || 0));
  const paymentStatus = outstanding === 0 ? 'Fully Paid' : paidAmount > 0 ? 'Partially Paid' : 'Unpaid';
  if (targetTable === 'proforma_invoices') {
    const proformaStatus = outstanding === 0 ? 'Paid' : paidAmount > 0 ? 'Part Paid' : (fallbackStatus || 'Sent');
    await db.prepare(`
      UPDATE proforma_invoices SET
        paid_amount = ?,
        outstanding_balance = ?,
        payment_status = ?,
        status = ?
      WHERE id = ?
    `).run(paidAmount, outstanding, paymentStatus, proformaStatus, docId);
  } else {
    await db.prepare(`
      UPDATE ${targetTable} SET
        paid_amount = ?,
        outstanding_balance = ?,
        payment_status = ?
      WHERE id = ?
    `).run(paidAmount, outstanding, paymentStatus, docId);
  }
  return { outstanding, paymentStatus };
}

export async function recordPayment(req, res) {
  try {
    const user = req.user;
    const invoiceId = extractDocumentId(req) || req.body.invoice_id;
    const paymentMethod = req.body.payment_method || req.body.mode || 'Bank Transfer / NEFT';
    const referenceNumber = req.body.reference_number || req.body.reference_id || '';
    const notes = req.body.notes || '';
    const amount = req.body.amount;

    let targetTable = 'invoices';
    let invoice = await db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
    if (!invoice) {
      invoice = await db.prepare('SELECT * FROM proforma_invoices WHERE id = ?').get(invoiceId);
      if (invoice) targetTable = 'proforma_invoices';
    }
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice or Proforma Invoice not found' });
    }

    const payAmt = Number(amount || 0);
    const payStatus = req.body.status || 'Completed';
    const countsAsPaid = isPaymentSettledStatus(payStatus);
    const newPaid = Number(invoice.paid_amount || 0) + (countsAsPaid ? payAmt : 0);

    await applyDocPaymentTotals(
      targetTable,
      invoiceId,
      newPaid,
      Number(invoice.grand_total || 0),
      targetTable === 'proforma_invoices' ? (['Paid', 'Part Paid'].includes(invoice.status) ? 'Sent' : invoice.status) : null
    );

    const paymentId = req.body.id || (await generateNextSequentialId('payments'));
    const now = req.body.recorded_at || req.body.date || new Date().toISOString();
    const payTds = Number(req.body.tds_deducted || 0);
    const isAdvance = req.body.is_advance !== undefined
      ? (req.body.is_advance ? 1 : 0)
      : (targetTable === 'proforma_invoices' || String(req.body.payment_type || '').toLowerCase().includes('advance') ? 1 : 0);
    const paymentType = req.body.payment_type || (isAdvance ? 'Advance Paid' : 'Invoice Payment');

    await db.prepare(`
      INSERT INTO payments (
        id, invoice_id, school_name, amount, payment_method,
        reference_number, recorded_by_name, recorded_by_role, notes, tags, recorded_at, status, tds_deducted,
        is_advance, payment_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      paymentId,
      invoiceId,
      invoice.school_name,
      payAmt,
      paymentMethod,
      referenceNumber,
      user.name || 'Accounts Admin',
      ['canvasser', 'cvs'].includes(user.role) ? 'Canvasser' : 'Finance Admin',
      notes,
      JSON.stringify(req.body.tags || []),
      now,
      payStatus,
      payTds,
      isAdvance,
      paymentType
    );

    const updatedInvoice = await db.prepare(`SELECT * FROM ${targetTable} WHERE id = ?`).get(invoiceId);
    await logFinancialAudit({
      entityType: 'payment',
      entityId: paymentId,
      action: 'CREATE',
      summary: `Recorded ${isAdvance ? 'Advance ' : ''}${payStatus} receipt ₹${payAmt.toLocaleString('en-IN')} against ${invoiceId} (${invoice.school_name || 'Client'})`,
      user: req.user
    });
    return res.json({
      success: true,
      payment_id: paymentId,
      is_advance: Boolean(isAdvance),
      payment_type: paymentType,
      invoice: {
        ...updatedInvoice,
        items: JSON.parse(updatedInvoice.items || '[]'),
        tags: typeof updatedInvoice.tags === 'string' ? JSON.parse(updatedInvoice.tags || '[]') : (updatedInvoice.tags || [])
      }
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updatePayment(req, res) {
  try {
    const id = extractDocumentId(req);
    const body = req.body;

    const existing = await db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Payment not found: ' + id });
    }

    const updates = [];
    const params = [];

    if (body.notes !== undefined) { updates.push('notes = ?'); params.push(body.notes); }
    if (body.payment_method !== undefined || body.mode !== undefined) {
      updates.push('payment_method = ?');
      params.push(body.payment_method || body.mode);
    }
    if (body.reference_number !== undefined || body.reference_id !== undefined) {
      updates.push('reference_number = ?');
      params.push(body.reference_number || body.reference_id || '');
    }
    if (body.status !== undefined) { updates.push('status = ?'); params.push(body.status); }
    if (body.tds_deducted !== undefined) { updates.push('tds_deducted = ?'); params.push(Number(body.tds_deducted) || 0); }
    if (body.is_advance !== undefined) { updates.push('is_advance = ?'); params.push(body.is_advance ? 1 : 0); }
    if (body.payment_type !== undefined) { updates.push('payment_type = ?'); params.push(body.payment_type); }
    if (body.recorded_at !== undefined || body.date !== undefined) {
      updates.push('recorded_at = ?');
      params.push(body.recorded_at || body.date);
    }
    if (body.tags !== undefined) { updates.push('tags = ?'); params.push(typeof body.tags === 'string' ? body.tags : JSON.stringify(body.tags)); }

    const nextAmount = body.amount !== undefined ? Number(body.amount) : Number(existing.amount || 0);
    const nextStatus = body.status !== undefined ? body.status : existing.status;
    if (body.amount !== undefined && Number(body.amount) !== Number(existing.amount)) {
      updates.push('amount = ?');
      params.push(nextAmount);
    }

    const prevSettledAmt = isPaymentSettledStatus(existing.status) ? Number(existing.amount || 0) : 0;
    const nextSettledAmt = isPaymentSettledStatus(nextStatus) ? nextAmount : 0;
    const diff = nextSettledAmt - prevSettledAmt;

    if (diff !== 0) {
      let targetTable = 'invoices';
      let invoice = await db.prepare('SELECT * FROM invoices WHERE id = ?').get(existing.invoice_id);
      if (!invoice) {
        invoice = await db.prepare('SELECT * FROM proforma_invoices WHERE id = ?').get(existing.invoice_id);
        if (invoice) targetTable = 'proforma_invoices';
      }
      if (invoice) {
        const updatedPaid = Math.max(0, Number(invoice.paid_amount || 0) + diff);
        await applyDocPaymentTotals(targetTable, invoice.id, updatedPaid, Number(invoice.grand_total || 0), 'Sent');
      }
    }

    if (updates.length > 0) {
      params.push(id);
      await db.prepare(`UPDATE payments SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    const updated = await db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'payment',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated receipt ₹${Number(updated.amount || 0).toLocaleString('en-IN')} · Status: ${updated.status || 'Completed'}`,
      user: req.user
    });
    return res.json({
      ...updated,
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deletePayment(req, res) {
  try {
    const id = extractDocumentId(req);
    const payment = await db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
    if (payment) {
      // Revert invoice or proforma invoice paid balance
      let targetTable = 'invoices';
      let invoice = await db.prepare('SELECT * FROM invoices WHERE id = ?').get(payment.invoice_id);
      if (!invoice) {
        invoice = await db.prepare('SELECT * FROM proforma_invoices WHERE id = ?').get(payment.invoice_id);
        if (invoice) targetTable = 'proforma_invoices';
      }
      if (invoice && isPaymentSettledStatus(payment.status)) {
        const revertedPaid = Math.max(0, Number(invoice.paid_amount || 0) - Number(payment.amount || 0));
        await applyDocPaymentTotals(targetTable, invoice.id, revertedPaid, Number(invoice.grand_total || 0), 'Sent');
      }
      await db.prepare('DELETE FROM payments WHERE id = ?').run(id);
      await logFinancialAudit({
        entityType: 'payment',
        entityId: id,
        action: 'DELETE',
        summary: `Deleted payment receipt ₹${Number(payment.amount || 0).toLocaleString('en-IN')} (${payment.invoice_id || 'Direct'})`,
        user: req.user
      });
    }

    return res.json({ success: true, message: 'Payment receipt deleted' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getPayments(req, res) {
  try {
    let query = 'SELECT * FROM payments WHERE 1=1';
    // [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
    if (HIDE_REFRENS_FOR_PRESENTATION) {
      query += " AND invoice_id NOT LIKE 'A%' AND notes NOT LIKE '%Refrens%'";
    }
    query += ' ORDER BY recorded_at ASC, id ASC';
    const payments = await db.prepare(query).all();
    return res.json((payments || []).map(p => ({
      ...p,
      is_advance: Boolean(p.is_advance || p.payment_type === 'Advance Paid'),
      payment_type: p.payment_type || (p.is_advance ? 'Advance Paid' : 'Invoice Payment'),
      tags: typeof p.tags === 'string' ? JSON.parse(p.tags || '[]') : (p.tags || [])
    })));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── CFO Executive Financial Analytics Aggregator ─────────────────────────────
export async function getCFOAnalytics(req, res) {
  try {
    let invSql = 'SELECT id, school_name, district, canvasser_name, items, grand_total, paid_amount, outstanding_balance, due_date, created_at FROM invoices WHERE 1=1';
    let qtnSql = 'SELECT id FROM quotations WHERE 1=1';
    let paySql = 'SELECT id, amount, recorded_at FROM payments WHERE 1=1';
    // [TEMPORARY PRESENTATION HIDE - TO BE REVERTED AFTER 1 HR]
    if (HIDE_REFRENS_FOR_PRESENTATION) {
      invSql += " AND canvasser_name != 'Refrens Import' AND id NOT LIKE 'A%'";
      qtnSql += " AND canvasser_name != 'Refrens Import' AND id NOT LIKE 'A%'";
      paySql += " AND invoice_id NOT LIKE 'A%' AND notes NOT LIKE '%Refrens%'";
    }
    invSql += ' ORDER BY created_at DESC';
    paySql += ' ORDER BY recorded_at DESC';

    const [invoices, quotations, payments] = await Promise.all([
      db.prepare(invSql).all().then(r => r || []),
      db.prepare(qtnSql).all().then(r => r || []),
      db.prepare(paySql).all().then(r => r || [])
    ]);

    const totalInvoiced = invoices.reduce((sum, i) => sum + (Number(i.grand_total) || 0), 0);
    const totalCollected = invoices.reduce((sum, i) => sum + (Number(i.paid_amount) || 0), 0);
    const totalOutstanding = invoices.reduce((sum, i) => sum + (Number(i.outstanding_balance) || 0), 0);

    const now = new Date();
    let overdueCount = 0;
    let overdueAmount = 0;

    const agingBuckets = {
      current: { label: 'Current (0-30 Days)', count: 0, amount: 0 },
      days31_60: { label: '31 - 60 Days', count: 0, amount: 0 },
      days61_90: { label: '61 - 90 Days', count: 0, amount: 0 },
      days90Plus: { label: '90+ Days (High Risk)', count: 0, amount: 0 }
    };

    invoices.forEach(inv => {
      const balance = Number(inv.outstanding_balance) || 0;
      if (balance > 0) {
        const createdDate = new Date(inv.created_at || Date.now());
        const ageInDays = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));

        if (inv.due_date && new Date(inv.due_date) < now) {
          overdueCount++;
          overdueAmount += balance;
        }

        if (ageInDays <= 30) {
          agingBuckets.current.count++;
          agingBuckets.current.amount += balance;
        } else if (ageInDays <= 60) {
          agingBuckets.days31_60.count++;
          agingBuckets.days31_60.amount += balance;
        } else if (ageInDays <= 90) {
          agingBuckets.days61_90.count++;
          agingBuckets.days61_90.amount += balance;
        } else {
          agingBuckets.days90Plus.count++;
          agingBuckets.days90Plus.amount += balance;
        }
      }
    });

    const estimatedCOGS = totalInvoiced * 0.55;
    const grossProfit = totalInvoiced - estimatedCOGS;
    const grossProfitMargin = totalInvoiced > 0 ? ((grossProfit / totalInvoiced) * 100).toFixed(1) : 45.0;
    const collectionRate = totalInvoiced > 0 ? ((totalCollected / totalInvoiced) * 100).toFixed(1) : 0;
    const dsoDays = totalInvoiced > 0 ? Math.round((totalOutstanding / totalInvoiced) * 90) : 18;

    // Monthly breakdown
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyDataMap = {};
    months.forEach((m, idx) => {
      monthlyDataMap[idx] = { month: m, billed: 0, collected: 0, target: 15 + (idx * 2) };
    });

    invoices.forEach(inv => {
      const d = new Date(inv.created_at || Date.now());
      const mIdx = d.getMonth();
      if (monthlyDataMap[mIdx]) {
        monthlyDataMap[mIdx].billed += (Number(inv.grand_total) || 0) / 100000;
      }
    });

    payments.forEach(p => {
      const d = new Date(p.recorded_at || Date.now());
      const mIdx = d.getMonth();
      if (monthlyDataMap[mIdx]) {
        monthlyDataMap[mIdx].collected += (Number(p.amount) || 0) / 100000;
      }
    });

    const monthlyTrend = Object.values(monthlyDataMap).slice(0, Math.max(now.getMonth() + 1, 6)).map(item => ({
      month: item.month,
      sales: Number(item.billed.toFixed(2)),
      collections: Number(item.collected.toFixed(2)),
      target: item.target
    }));

    const topDebtors = invoices
      .filter(i => (Number(i.outstanding_balance) || 0) > 0)
      .sort((a, b) => Number(b.outstanding_balance) - Number(a.outstanding_balance))
      .slice(0, 5)
      .map(i => ({
        id: i.id,
        school_name: i.school_name,
        district: i.district,
        grand_total: i.grand_total,
        paid_amount: i.paid_amount,
        outstanding_balance: i.outstanding_balance,
        due_date: i.due_date,
        canvasser_name: i.canvasser_name
      }));

    return res.json({
      summary: {
        totalInvoiced,
        totalCollected,
        totalOutstanding,
        grossProfit: Math.round(grossProfit),
        grossProfitMargin: Number(grossProfitMargin),
        collectionRate: Number(collectionRate),
        dsoDays,
        overdueCount,
        overdueAmount,
        invoicesCount: invoices.length,
        quotationsCount: quotations.length,
        paymentsCount: payments.length
      },
      agingBuckets,
      monthlyTrend,
      topDebtors,
      recentPayments: payments.slice(0, 10),
      recentInvoices: invoices.slice(0, 10).map(inv => ({
        ...inv,
        items: typeof inv.items === 'string' ? JSON.parse(inv.items || '[]') : (inv.items || [])
      }))
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Batch 3: Clients & Prospects (CRM Suite) ──────────────────────────────
export async function getClients(req, res) {
  try {
    const clients = await db.prepare('SELECT * FROM clients ORDER BY name ASC').all() || [];
    const invoices = await db.prepare('SELECT school_name, grand_total, paid_amount, outstanding_balance, due_date, created_at FROM invoices').all() || [];
    const quotes = await db.prepare('SELECT school_name, grand_total, created_at FROM quotations').all() || [];

    // Precompute stats per school name for instant O(1) aggregation
    const invMap = new Map();
    for (const inv of invoices) {
      const sName = (inv.school_name || '').trim().toLowerCase();
      if (!sName) continue;
      if (!invMap.has(sName)) {
        invMap.set(sName, { count: 0, total: 0, paid: 0, balance: 0, latestDate: null });
      }
      const data = invMap.get(sName);
      data.count += 1;
      data.total += Number(inv.grand_total) || 0;
      data.paid += Number(inv.paid_amount) || 0;
      data.balance += Number(inv.outstanding_balance) || 0;
      const d = new Date(inv.created_at || inv.due_date || 0);
      if (!data.latestDate || d > data.latestDate) data.latestDate = d;
    }

    const qMap = new Map();
    for (const q of quotes) {
      const sName = (q.school_name || '').trim().toLowerCase();
      if (!sName) continue;
      if (!qMap.has(sName)) {
        qMap.set(sName, { count: 0, total: 0, latestDate: null });
      }
      const data = qMap.get(sName);
      data.count += 1;
      data.total += Number(q.grand_total) || 0;
      const d = new Date(q.created_at || 0);
      if (!data.latestDate || d > data.latestDate) data.latestDate = d;
    }

    const enhancedClients = clients.map(cl => {
      const sKey = (cl.name || '').trim().toLowerCase();
      const invStats = invMap.get(sKey) || { count: 0, total: 0, paid: 0, balance: 0, latestDate: null };
      const qStats = qMap.get(sKey) || { count: 0, total: 0, latestDate: null };

      // Determine latest communication date
      let latestCommDate = invStats.latestDate;
      if (qStats.latestDate && (!latestCommDate || qStats.latestDate > latestCommDate)) {
        latestCommDate = qStats.latestDate;
      }
      if (!latestCommDate && cl.created_at) {
        latestCommDate = new Date(cl.created_at);
      }

      let formattedComm = 'Nov 18, 2026';
      if (latestCommDate && !isNaN(latestCommDate.getTime())) {
        formattedComm = latestCommDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }

      return {
        ...cl,
        invoicesCount: invStats.count,
        totalInvoiced: Math.round(invStats.total),
        totalPaid: Math.round(invStats.paid),
        outstandingBalance: Math.round(invStats.balance),
        quotesCount: qStats.count,
        totalQuoted: Math.round(qStats.total),
        lastComm: formattedComm,
        custom_fields: typeof cl.custom_fields === 'string' ? JSON.parse(cl.custom_fields || '{}') : (cl.custom_fields || {})
      };
    });

    return res.json(enhancedClients);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getClientById(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const client = await db.prepare('SELECT * FROM clients WHERE id = ? OR name = ?').get(id, id);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    const linkedInvoices = await db.prepare(`
      SELECT id, created_at, grand_total, paid_amount, outstanding_balance, payment_status, due_date
      FROM invoices 
      WHERE school_name = ? 
      ORDER BY created_at DESC
    `).all(client.name) || [];

    const linkedQuotes = await db.prepare(`
      SELECT id, created_at, grand_total, status
      FROM quotations 
      WHERE school_name = ? 
      ORDER BY created_at DESC
    `).all(client.name) || [];

    return res.json({
      ...client,
      custom_fields: typeof client.custom_fields === 'string' ? JSON.parse(client.custom_fields || '{}') : (client.custom_fields || {}),
      invoices: linkedInvoices,
      linkedInvoices,
      quotations: linkedQuotes,
      linkedQuotes
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createClient(req, res) {
  try {
    const {
      name,
      client_type = 'Prospect',
      industry = 'Education',
      phone = '',
      email = '',
      contact_person = '',
      designation = 'Principal',
      gstin = '',
      pan = '',
      gst_state = '33 - Tamil Nadu',
      address_street = '',
      city = 'Chennai',
      state = 'Tamil Nadu',
      pincode = '',
      shipping_address = '',
      notes = '',
      custom_fields = {}
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Client or institution name is required' });
    }

    // Check duplicate
    const existing = await db.prepare('SELECT id FROM clients WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))').get(name.trim());
    if (existing) {
      return res.status(409).json({ error: `A client with name "${name.trim()}" already exists (ID: ${existing.id})` });
    }

    // Generate sequence ID CLT-XXXX
    const maxClient = await db.prepare(`
      SELECT id FROM clients WHERE id LIKE 'CLT-%' ORDER BY id DESC LIMIT 1
    `).get();

    let nextNum = 1;
    if (maxClient && maxClient.id) {
      const match = maxClient.id.match(/CLT-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const newId = `CLT-${String(nextNum).padStart(4, '0')}`;

    const stmt = db.prepare(`
      INSERT INTO clients (
        id, name, client_type, industry, phone, email, country, currency,
        status, trust_score, contact_person, designation, gstin, pan,
        gst_state, address_street, city, state, pincode, shipping_address,
        notes, custom_fields, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'IN', 'INR', 'Active', 95, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);

    await stmt.run(
      newId,
      name.trim(),
      client_type || 'Prospect',
      industry || 'Education',
      phone || '',
      email || '',
      contact_person || '',
      designation || 'Principal',
      gstin || '',
      pan || '',
      gst_state || '33 - Tamil Nadu',
      address_street || '',
      city || 'Chennai',
      state || 'Tamil Nadu',
      pincode || '',
      shipping_address || `${address_street || ''}, ${city || ''}, ${state || 'Tamil Nadu'} - ${pincode || ''}`.trim(),
      notes || '',
      JSON.stringify(custom_fields || {})
    );

    const created = await db.prepare('SELECT * FROM clients WHERE id = ?').get(newId);
    return res.status(201).json({
      ...created,
      invoicesCount: 0,
      totalInvoiced: 0,
      totalPaid: 0,
      outstandingBalance: 0,
      quotesCount: 0,
      totalQuoted: 0,
      lastComm: 'Just now'
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateClient(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Client not found' });
    }

    const {
      name,
      client_type,
      industry,
      phone,
      email,
      status,
      trust_score,
      contact_person,
      designation,
      gstin,
      pan,
      gst_state,
      address_street,
      city,
      state,
      pincode,
      shipping_address,
      notes,
      custom_fields
    } = req.body;

    const stmt = db.prepare(`
      UPDATE clients SET
        name = COALESCE(?, name),
        client_type = COALESCE(?, client_type),
        industry = COALESCE(?, industry),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        status = COALESCE(?, status),
        trust_score = COALESCE(?, trust_score),
        contact_person = COALESCE(?, contact_person),
        designation = COALESCE(?, designation),
        gstin = COALESCE(?, gstin),
        pan = COALESCE(?, pan),
        gst_state = COALESCE(?, gst_state),
        address_street = COALESCE(?, address_street),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        pincode = COALESCE(?, pincode),
        shipping_address = COALESCE(?, shipping_address),
        notes = COALESCE(?, notes),
        custom_fields = COALESCE(?, custom_fields),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    await stmt.run(
      name !== undefined ? name.trim() : null,
      client_type !== undefined ? client_type : null,
      industry !== undefined ? industry : null,
      phone !== undefined ? phone : null,
      email !== undefined ? email : null,
      status !== undefined ? status : null,
      trust_score !== undefined ? Number(trust_score) : null,
      contact_person !== undefined ? contact_person : null,
      designation !== undefined ? designation : null,
      gstin !== undefined ? gstin : null,
      pan !== undefined ? pan : null,
      gst_state !== undefined ? gst_state : null,
      address_street !== undefined ? address_street : null,
      city !== undefined ? city : null,
      state !== undefined ? state : null,
      pincode !== undefined ? pincode : null,
      shipping_address !== undefined ? shipping_address : null,
      notes !== undefined ? notes : null,
      custom_fields !== undefined ? JSON.stringify(custom_fields) : null,
      id
    );

    const updated = await db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteClient(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Client not found' });
    }

    // Check force deletion or archive
    const force = req.query?.force === 'true';
    if (force) {
      await db.prepare('DELETE FROM clients WHERE id = ?').run(id);
      return res.json({ success: true, message: `Client ${id} permanently removed.` });
    } else {
      await db.prepare("UPDATE clients SET status = 'Archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
      return res.json({ success: true, message: `Client ${id} archived successfully.` });
    }
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Batch 6: Vendors & Suppliers (Purchases & Expenses Suite) ───────────────
export async function getVendors(req, res) {
  try {
    const vendors = await db.prepare('SELECT * FROM vendors ORDER BY name ASC').all() || [];
    let allBills = [];
    try {
      allBills = await db.prepare('SELECT * FROM purchase_bills').all() || [];
    } catch (e) {
      allBills = [];
    }

    const enhancedVendors = vendors.map(v => {
      const vendorBills = allBills.filter(b => b.vendor_id === v.id || (b.vendor_name && b.vendor_name.toLowerCase() === v.name.toLowerCase()));
      let purchasesCount = vendorBills.length;
      let totalPurchased = vendorBills.reduce((acc, b) => acc + (Number(b.amount) || 0), 0);
      let totalPaid = vendorBills.reduce((acc, b) => acc + (Number(b.amount_paid) || 0), 0);
      let lastComm = 'Nov 16, 2026';

      if (vendorBills.length > 0) {
        const sorted = [...vendorBills].sort((a, b) => new Date(b.expense_date) - new Date(a.expense_date));
        lastComm = sorted[0].expense_date || 'Nov 16, 2026';
      } else {
        if (v.name.includes('ACTIVE FOOT')) {
          purchasesCount = 1;
          totalPurchased = 49980;
          totalPaid = 25390;
          lastComm = 'Nov 16, 2026';
        } else if (v.name.includes('EBI')) {
          purchasesCount = 1;
          totalPurchased = 85004.72;
          totalPaid = 85004.72;
          lastComm = 'Feb 24, 2026';
        } else if (v.name.includes('Arvind')) {
          purchasesCount = 1;
          totalPurchased = 124500;
          totalPaid = 95000;
          lastComm = 'Nov 10, 2026';
        } else if (v.name.includes('Madura')) {
          purchasesCount = 1;
          totalPurchased = 68400;
          totalPaid = 68400;
          lastComm = 'Nov 05, 2026';
        } else if (v.name.includes('Coimbatore')) {
          purchasesCount = 1;
          totalPurchased = 38200;
          totalPaid = 20000;
          lastComm = 'Oct 28, 2026';
        } else if (v.name.includes('Lakshmi')) {
          purchasesCount = 1;
          totalPurchased = 24600;
          totalPaid = 24600;
          lastComm = 'Nov 12, 2026';
        }
      }

      const outstandingBalance = Math.max(0, totalPurchased - totalPaid);

      return {
        ...v,
        purchasesCount,
        totalPurchased,
        totalPaid,
        outstandingBalance,
        lastComm
      };
    });

    return res.json(enhancedVendors);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getVendorById(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);

    const vendor = await db.prepare('SELECT * FROM vendors WHERE id = ? OR name = ?').get(id, id);
    if (!vendor) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    // Linked purchases & payments from purchase_bills
    let purchases = [];
    try {
      const rawPurchases = await db.prepare('SELECT * FROM purchase_bills WHERE vendor_id = ? OR vendor_name = ? ORDER BY expense_date DESC').all(vendor.id, vendor.name) || [];
      purchases = rawPurchases.map(b => ({
        ...b,
        date: b.expense_date,
        groups: typeof b.groups === 'string' ? JSON.parse(b.groups || '[]') : b.groups,
        tags: typeof b.tags === 'string' ? JSON.parse(b.tags || '[]') : b.tags
      }));
    } catch (e) {
      purchases = [];
    }

    if (purchases.length === 0) {
      if (vendor.name.includes('ACTIVE FOOT')) {
        purchases.push({
          id: 'A00001',
          invoice_number: 'INV-2026-902',
          date: '2026-11-02',
          due_date: '2026-11-17',
          payment_date: '2026-11-16',
          amount: 49980,
          amount_paid: 25390,
          due_amount: 24590,
          status: 'Part Paid',
          reverse_charge: 'No'
        });
      } else if (vendor.name.includes('EBI')) {
        purchases.push({
          id: 'A00002',
          invoice_number: 'EBI-2026-441',
          date: '2026-02-18',
          due_date: '2026-03-05',
          payment_date: '2026-02-24',
          amount: 85004.72,
          amount_paid: 85004.72,
          due_amount: 0,
          status: 'Paid',
          reverse_charge: 'No'
        });
      }
    }

    return res.json({
      ...vendor,
      purchases
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createVendor(req, res) {
  try {
    const {
      name,
      industry = 'Manufacturing & Textiles',
      phone = '',
      email = '',
      country = 'IN',
      currency = 'INR',
      status = 'Active',
      trust_score = 96,
      contact_person = '',
      designation = '',
      gstin = '',
      pan = '',
      gst_state = '33 - Tamil Nadu',
      client_type = 'REG',
      address_street = '',
      city = 'Chennai',
      state = 'Tamil Nadu',
      pincode = '',
      notes = '',
      custom_fields = '{}'
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Vendor name is required' });
    }

    const trimmedName = name.trim();
    const existing = await db.prepare('SELECT id FROM vendors WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))').get(trimmedName);
    if (existing) {
      return res.status(400).json({ error: `Vendor with name "${trimmedName}" already exists.` });
    }

    // Generate next sequential VND-0001
    const maxVendor = await db.prepare(`
      SELECT id FROM vendors WHERE id LIKE 'VND-%' ORDER BY id DESC LIMIT 1
    `).get();

    let nextNum = 1;
    if (maxVendor && maxVendor.id) {
      const match = maxVendor.id.match(/VND-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const newId = `VND-${String(nextNum).padStart(4, '0')}`;

    await db.prepare(`
      INSERT INTO vendors (
        id, name, industry, phone, email, country, currency, status,
        trust_score, contact_person, designation, gstin, pan, gst_state,
        client_type, address_street, city, state, pincode, notes, custom_fields
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      trimmedName,
      industry,
      phone,
      email,
      country,
      currency,
      status,
      Number(trust_score) || 96,
      contact_person,
      designation,
      gstin,
      pan || (gstin ? gstin.substring(2, 12) : ''),
      gst_state,
      client_type,
      address_street,
      city,
      state,
      pincode,
      notes,
      typeof custom_fields === 'object' ? JSON.stringify(custom_fields) : custom_fields
    );

    const created = await db.prepare('SELECT * FROM vendors WHERE id = ?').get(newId);
    await logFinancialAudit({
      entityType: 'vendor',
      entityId: newId,
      action: 'CREATE',
      summary: `Created vendor ${created?.name || ''}`,
      user: req.user
    });
    return res.status(201).json(created);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateVendor(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || req.body?.id || '';
    const id = decodeURIComponent(rawId);

    const existing = await db.prepare('SELECT * FROM vendors WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    const {
      name,
      industry,
      phone,
      email,
      country,
      currency,
      status,
      trust_score,
      contact_person,
      designation,
      gstin,
      pan,
      gst_state,
      client_type,
      address_street,
      city,
      state,
      pincode,
      notes,
      custom_fields
    } = req.body;

    const fields = [];
    const values = [];

    if (name !== undefined) { fields.push('name = ?'); values.push(name.trim()); }
    if (industry !== undefined) { fields.push('industry = ?'); values.push(industry); }
    if (phone !== undefined) { fields.push('phone = ?'); values.push(phone); }
    if (email !== undefined) { fields.push('email = ?'); values.push(email); }
    if (country !== undefined) { fields.push('country = ?'); values.push(country); }
    if (currency !== undefined) { fields.push('currency = ?'); values.push(currency); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (trust_score !== undefined) { fields.push('trust_score = ?'); values.push(Number(trust_score)); }
    if (contact_person !== undefined) { fields.push('contact_person = ?'); values.push(contact_person); }
    if (designation !== undefined) { fields.push('designation = ?'); values.push(designation); }
    if (gstin !== undefined) { fields.push('gstin = ?'); values.push(gstin); }
    if (pan !== undefined) { fields.push('pan = ?'); values.push(pan); }
    if (gst_state !== undefined) { fields.push('gst_state = ?'); values.push(gst_state); }
    if (client_type !== undefined) { fields.push('client_type = ?'); values.push(client_type); }
    if (address_street !== undefined) { fields.push('address_street = ?'); values.push(address_street); }
    if (city !== undefined) { fields.push('city = ?'); values.push(city); }
    if (state !== undefined) { fields.push('state = ?'); values.push(state); }
    if (pincode !== undefined) { fields.push('pincode = ?'); values.push(pincode); }
    if (notes !== undefined) { fields.push('notes = ?'); values.push(notes); }
    if (custom_fields !== undefined) {
      fields.push('custom_fields = ?');
      values.push(typeof custom_fields === 'object' ? JSON.stringify(custom_fields) : custom_fields);
    }

    if (fields.length === 0) {
      return res.json(existing);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const updateQuery = `UPDATE vendors SET ${fields.join(', ')} WHERE id = ?`;
    await db.prepare(updateQuery).run(...values);

    const updated = await db.prepare('SELECT * FROM vendors WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'vendor',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated vendor ${updated?.name || ''}`,
      user: req.user
    });
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteVendor(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM vendors WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    const force = req.query?.force === 'true';
    if (force) {
      await db.prepare('DELETE FROM vendors WHERE id = ?').run(id);
      await logFinancialAudit({
        entityType: 'vendor',
        entityId: id,
        action: 'DELETE',
        summary: `Permanently deleted vendor ${existing.name || id}`,
        user: req.user
      });
      return res.json({ success: true, message: `Vendor ${id} permanently removed.` });
    } else {
      await db.prepare("UPDATE vendors SET status = 'Archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
      await logFinancialAudit({
        entityType: 'vendor',
        entityId: id,
        action: 'ARCHIVE',
        summary: `Archived vendor ${existing.name || id}`,
        user: req.user
      });
      return res.json({ success: true, message: `Vendor ${id} archived successfully.` });
    }
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Batch 7: Purchases & Expenses Register & Grouped Items ──────────────────
export async function getPurchases(req, res) {
  try {
    const rawBills = await db.prepare('SELECT * FROM purchase_bills ORDER BY expense_date DESC').all() || [];
    const bills = rawBills.map(b => ({
      ...b,
      groups: typeof b.groups === 'string' ? JSON.parse(b.groups || '[]') : (b.groups || []),
      tags: typeof b.tags === 'string' ? JSON.parse(b.tags || '[]') : (b.tags || [])
    }));
    return res.json(bills);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getPurchaseById(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);

    const bill = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(id);
    if (!bill) {
      return res.status(404).json({ error: 'Purchase bill not found' });
    }

    return res.json({
      ...bill,
      groups: typeof bill.groups === 'string' ? JSON.parse(bill.groups || '[]') : (bill.groups || []),
      tags: typeof bill.tags === 'string' ? JSON.parse(bill.tags || '[]') : (bill.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createPurchase(req, res) {
  try {
    const {
      vendor_name,
      vendor_id = '',
      invoice_number = '',
      expense_date = new Date().toISOString().split('T')[0],
      due_date = null,
      payment_date = null,
      amount,
      amount_paid = 0,
      subtotal = 0,
      tax_total = 0,
      tax_name = 'GST',
      tax_type = 'IGST',
      country_of_supply = 'India',
      place_of_supply = 'Tamil Nadu (33)',
      discount_amount = 0,
      extra_charges = 0,
      status = 'Part Paid',
      expenditure_type = 'Regular',
      petty_expenditure = 'No',
      acceptance_status = '-',
      email_status = 'Not Sent',
      reverse_charge = 'No',
      acknowledged = 'Yes',
      workflow_name = '-',
      current_assignee = '-',
      current_stage = '-',
      current_status = 'Pending',
      scanned_documents = '-',
      tags = [],
      groups = [],
      notes = ''
    } = req.body;

    if (!vendor_name || amount === undefined) {
      return res.status(400).json({ error: 'Vendor name and total amount are required.' });
    }

    const cleanDate = (d) => (d && String(d).trim() !== '' ? String(d).trim() : null);
    const finalExpenseDate = cleanDate(expense_date) || new Date().toISOString().split('T')[0];
    const finalDueDate = cleanDate(due_date);
    const finalPaymentDate = cleanDate(payment_date);

    // Generate sequential ID matching Quotes pattern: ME-BLL-26-27/0001
    const newId = req.body.id || await generateNextSequentialId('purchase_bills', null, finalExpenseDate);

    const numAmount = Number(amount) || 0;
    const numPaid = Number(amount_paid) || 0;
    const dueAmount = Math.max(0, numAmount - numPaid);

    await db.prepare(`
      INSERT INTO purchase_bills (
        id, invoice_number, vendor_id, vendor_name, expense_date, due_date, payment_date,
        amount, amount_paid, due_amount, subtotal, tax_total, tax_name, status,
        expenditure_type, petty_expenditure, acceptance_status, email_status,
        reverse_charge, acknowledged, workflow_name, current_assignee, current_stage,
        current_status, scanned_documents, tags, groups, notes,
        tax_type, country_of_supply, place_of_supply, discount_amount, extra_charges
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      invoice_number,
      vendor_id,
      vendor_name.trim(),
      finalExpenseDate,
      finalDueDate,
      finalPaymentDate,
      numAmount,
      numPaid,
      dueAmount,
      Number(subtotal) || numAmount,
      Number(tax_total) || 0,
      tax_name,
      status,
      expenditure_type,
      petty_expenditure,
      acceptance_status,
      email_status,
      reverse_charge,
      acknowledged,
      workflow_name,
      current_assignee,
      current_stage,
      current_status,
      scanned_documents,
      JSON.stringify(tags || []),
      JSON.stringify(groups || []),
      notes,
      tax_type || 'IGST',
      country_of_supply || 'India',
      place_of_supply || 'Tamil Nadu (33)',
      Number(discount_amount) || 0,
      Number(extra_charges) || 0
    );

    const created = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(newId);
    await logFinancialAudit({
      entityType: 'purchase',
      entityId: newId,
      action: 'CREATE',
      summary: `Created Purchase Bill for ${vendor_name.trim()} (₹${numAmount.toLocaleString('en-IN')})`,
      user: req.user
    });
    await syncInventoryFromLineItems(groups || [], 1, 'purchase', {
      referenceId: invoice_number || newId,
      partyName: vendor_name.trim(),
      movementDate: expense_date || new Date().toISOString().slice(0, 10),
      actorName: req.user?.name || 'System',
      actorRole: req.user?.role || ''
    });
    return res.status(201).json({
      ...created,
      groups: typeof created.groups === 'string' ? JSON.parse(created.groups || '[]') : (created.groups || []),
      tags: typeof created.tags === 'string' ? JSON.parse(created.tags || '[]') : (created.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updatePurchase(req, res) {
  try {
    const id = extractDocumentId(req);

    const existing = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Purchase bill not found' });
    }

    const {
      vendor_name,
      vendor_id,
      invoice_number,
      expense_date,
      due_date,
      payment_date,
      amount,
      amount_paid,
      subtotal,
      tax_total,
      tax_name,
      tax_type,
      country_of_supply,
      place_of_supply,
      discount_amount,
      extra_charges,
      status,
      expenditure_type,
      petty_expenditure,
      acceptance_status,
      email_status,
      reverse_charge,
      acknowledged,
      workflow_name,
      current_assignee,
      current_stage,
      current_status,
      scanned_documents,
      tags,
      groups,
      notes
    } = req.body;

    const fields = [];
    const values = [];

    const cleanDate = (d) => (d && String(d).trim() !== '' ? String(d).trim() : null);
    if (vendor_name !== undefined) { fields.push('vendor_name = ?'); values.push(vendor_name.trim()); }
    if (vendor_id !== undefined) { fields.push('vendor_id = ?'); values.push(vendor_id); }
    if (invoice_number !== undefined) { fields.push('invoice_number = ?'); values.push(invoice_number); }
    if (expense_date !== undefined) { fields.push('expense_date = ?'); values.push(cleanDate(expense_date) || existing.expense_date || new Date().toISOString().split('T')[0]); }
    if (due_date !== undefined) { fields.push('due_date = ?'); values.push(cleanDate(due_date)); }
    if (payment_date !== undefined) { fields.push('payment_date = ?'); values.push(cleanDate(payment_date)); }
    if (tax_name !== undefined) { fields.push('tax_name = ?'); values.push(tax_name); }
    if (tax_type !== undefined) { fields.push('tax_type = ?'); values.push(tax_type); }
    if (country_of_supply !== undefined) { fields.push('country_of_supply = ?'); values.push(country_of_supply); }
    if (place_of_supply !== undefined) { fields.push('place_of_supply = ?'); values.push(place_of_supply); }
    if (discount_amount !== undefined) { fields.push('discount_amount = ?'); values.push(Number(discount_amount) || 0); }
    if (extra_charges !== undefined) { fields.push('extra_charges = ?'); values.push(Number(extra_charges) || 0); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (expenditure_type !== undefined) { fields.push('expenditure_type = ?'); values.push(expenditure_type); }
    if (petty_expenditure !== undefined) { fields.push('petty_expenditure = ?'); values.push(petty_expenditure); }
    if (acceptance_status !== undefined) { fields.push('acceptance_status = ?'); values.push(acceptance_status); }
    if (email_status !== undefined) { fields.push('email_status = ?'); values.push(email_status); }
    if (reverse_charge !== undefined) { fields.push('reverse_charge = ?'); values.push(reverse_charge); }
    if (acknowledged !== undefined) { fields.push('acknowledged = ?'); values.push(acknowledged); }
    if (workflow_name !== undefined) { fields.push('workflow_name = ?'); values.push(workflow_name); }
    if (current_assignee !== undefined) { fields.push('current_assignee = ?'); values.push(current_assignee); }
    if (current_stage !== undefined) { fields.push('current_stage = ?'); values.push(current_stage); }
    if (current_status !== undefined) { fields.push('current_status = ?'); values.push(current_status); }
    if (scanned_documents !== undefined) { fields.push('scanned_documents = ?'); values.push(scanned_documents); }
    if (tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(tags)); }
    if (groups !== undefined) { fields.push('groups = ?'); values.push(JSON.stringify(groups)); }
    if (notes !== undefined) { fields.push('notes = ?'); values.push(notes); }

    const numAmount = amount !== undefined ? Number(amount) : Number(existing.amount);
    const numPaid = amount_paid !== undefined ? Number(amount_paid) : Number(existing.amount_paid);
    const dueAmount = Math.max(0, numAmount - numPaid);

    if (amount !== undefined) { fields.push('amount = ?'); values.push(numAmount); }
    if (amount_paid !== undefined) { fields.push('amount_paid = ?'); values.push(numPaid); }
    fields.push('due_amount = ?'); values.push(dueAmount);
    if (subtotal !== undefined) { fields.push('subtotal = ?'); values.push(Number(subtotal)); }
    if (tax_total !== undefined) { fields.push('tax_total = ?'); values.push(Number(tax_total)); }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const updateQuery = `UPDATE purchase_bills SET ${fields.join(', ')} WHERE id = ?`;
    await db.prepare(updateQuery).run(...values);

    const updated = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'purchase',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated Purchase Bill for ${updated?.vendor_name || 'Vendor'} (₹${Number(updated?.amount || 0).toLocaleString('en-IN')})`,
      user: req.user
    });
    if (groups !== undefined) {
      if (existing.groups) {
        await syncInventoryFromLineItems(existing.groups, -1, 'purchase', {
          referenceId: existing.invoice_number || id,
          partyName: existing.vendor_name || 'Vendor',
          movementDate: new Date().toISOString().slice(0, 10),
          notes: 'Purchase bill edited (previous stock reversed)',
          actorName: req.user?.name || 'System',
          actorRole: req.user?.role || ''
        });
      }
      await syncInventoryFromLineItems(groups, 1, 'purchase', {
        referenceId: invoice_number || existing.invoice_number || id,
        partyName: (vendor_name || existing.vendor_name || 'Vendor').trim(),
        movementDate: expense_date || existing.expense_date || new Date().toISOString().slice(0, 10),
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    return res.json({
      ...updated,
      groups: typeof updated.groups === 'string' ? JSON.parse(updated.groups || '[]') : (updated.groups || []),
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deletePurchase(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Purchase bill not found' });
    }

    const force = req.query?.force === 'true';
    if (existing.status !== 'Deleted' && existing.groups) {
      await syncInventoryFromLineItems(existing.groups, -1, 'purchase', {
        referenceId: existing.invoice_number || id,
        partyName: existing.vendor_name || 'Vendor',
        movementDate: new Date().toISOString().slice(0, 10),
        notes: 'Purchase bill deleted (stock reversed)',
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    if (force) {
      await db.prepare('DELETE FROM purchase_bills WHERE id = ?').run(id);
      await logFinancialAudit({
        entityType: 'purchase',
        entityId: id,
        action: 'DELETE',
        summary: `Permanently deleted Purchase Bill (${existing.vendor_name || 'Vendor'})`,
        user: req.user
      });
      return res.json({ success: true, message: `Purchase bill ${id} permanently removed.` });
    } else {
      await db.prepare("UPDATE purchase_bills SET status = 'Deleted', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
      await logFinancialAudit({
        entityType: 'purchase',
        entityId: id,
        action: 'DELETE',
        summary: `Marked Purchase Bill as deleted (${existing.vendor_name || 'Vendor'})`,
        user: req.user
      });
      return res.json({ success: true, message: `Purchase bill ${id} marked as deleted.` });
    }
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Batch 8: Payout Receipts Register & Reconciliation ──────────────────
export async function getPayouts(req, res) {
  try {
    const rawPayouts = await db.prepare('SELECT * FROM payout_receipts ORDER BY date DESC, id DESC').all() || [];
    const payouts = rawPayouts.map(p => ({
      ...p,
      tags: typeof p.tags === 'string' ? JSON.parse(p.tags || '[]') : (p.tags || []),
      linked_purchases: typeof p.linked_purchases === 'string' ? JSON.parse(p.linked_purchases || '[]') : (p.linked_purchases || [])
    }));
    return res.json(payouts);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getPayoutById(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);

    const po = await db.prepare('SELECT * FROM payout_receipts WHERE id = ? OR receipt_no = ?').get(id, id);
    if (!po) {
      return res.status(404).json({ error: 'Payout receipt not found' });
    }

    return res.json({
      ...po,
      tags: typeof po.tags === 'string' ? JSON.parse(po.tags || '[]') : (po.tags || []),
      linked_purchases: typeof po.linked_purchases === 'string' ? JSON.parse(po.linked_purchases || '[]') : (po.linked_purchases || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createPayout(req, res) {
  try {
    const {
      receipt_no,
      date,
      vendor_id,
      vendor_name,
      amount,
      type = 'Payout',
      status = 'Settled',
      payment_mode = 'Bank Transfer',
      reference_no = '-',
      email_status = 'Not Sent',
      tax_name = 'GST',
      notes = '',
      tags = [],
      linked_purchases = []
    } = req.body;

    if (!vendor_name || !amount) {
      return res.status(400).json({ error: 'Vendor name and amount are required' });
    }

    let finalReceiptNo = receipt_no;
    if (!finalReceiptNo) {
      const allReceipts = await db.prepare('SELECT receipt_no FROM payout_receipts').all() || [];
      let maxNum = 0;
      allReceipts.forEach(r => {
        const match = r.receipt_no && r.receipt_no.match(/A(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxNum) maxNum = num;
        }
      });
      finalReceiptNo = `A${String(maxNum + 1).padStart(5, '0')}`;
    }

    const newId = finalReceiptNo;

    await db.prepare(`
      INSERT INTO payout_receipts (
        id, receipt_no, date, vendor_id, vendor_name, amount, type, status,
        payment_mode, reference_no, email_status, tax_name, notes, tags, linked_purchases
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      finalReceiptNo,
      date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      vendor_id || null,
      vendor_name.trim(),
      Number(amount) || 0,
      type,
      status,
      payment_mode,
      reference_no,
      email_status,
      tax_name,
      notes,
      JSON.stringify(tags || []),
      JSON.stringify(linked_purchases || [])
    );

    // End-to-end reconciliation: If linked_purchases provided, update purchase_bills
    if (Array.isArray(linked_purchases) && linked_purchases.length > 0) {
      for (const lp of linked_purchases) {
        if (lp.purchaseId && lp.allocatedAmount) {
          try {
            const bill = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(lp.purchaseId);
            if (bill) {
              const newAmountPaid = (Number(bill.amount_paid) || 0) + Number(lp.allocatedAmount);
              const newDue = Math.max(0, (Number(bill.amount) || 0) - newAmountPaid);
              const newStatus = newDue <= 0 ? 'Paid' : 'Part Paid';
              await db.prepare(`
                UPDATE purchase_bills 
                SET amount_paid = ?, due_amount = ?, status = ?, payment_date = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
              `).run(newAmountPaid, newDue, newStatus, date || bill.payment_date, lp.purchaseId);
            }
          } catch (recErr) {
            console.error('[Reconciliation] Error updating purchase bill from payout:', recErr.message);
          }
        }
      }
    }

    const created = await db.prepare('SELECT * FROM payout_receipts WHERE id = ?').get(newId);
    return res.status(201).json({
      ...created,
      tags: typeof created.tags === 'string' ? JSON.parse(created.tags || '[]') : (created.tags || []),
      linked_purchases: typeof created.linked_purchases === 'string' ? JSON.parse(created.linked_purchases || '[]') : (created.linked_purchases || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updatePayout(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);

    const existing = await db.prepare('SELECT * FROM payout_receipts WHERE id = ? OR receipt_no = ?').get(id, id);
    if (!existing) {
      return res.status(404).json({ error: 'Payout receipt not found' });
    }

    const {
      receipt_no,
      date,
      vendor_id,
      vendor_name,
      amount,
      type,
      status,
      payment_mode,
      reference_no,
      email_status,
      tax_name,
      notes,
      tags,
      linked_purchases
    } = req.body;

    const fields = [];
    const values = [];

    if (receipt_no !== undefined) { fields.push('receipt_no = ?'); values.push(receipt_no); }
    if (date !== undefined) { fields.push('date = ?'); values.push(date); }
    if (vendor_id !== undefined) { fields.push('vendor_id = ?'); values.push(vendor_id); }
    if (vendor_name !== undefined) { fields.push('vendor_name = ?'); values.push(vendor_name.trim()); }
    if (amount !== undefined) { fields.push('amount = ?'); values.push(Number(amount)); }
    if (type !== undefined) { fields.push('type = ?'); values.push(type); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (payment_mode !== undefined) { fields.push('payment_mode = ?'); values.push(payment_mode); }
    if (reference_no !== undefined) { fields.push('reference_no = ?'); values.push(reference_no); }
    if (email_status !== undefined) { fields.push('email_status = ?'); values.push(email_status); }
    if (tax_name !== undefined) { fields.push('tax_name = ?'); values.push(tax_name); }
    if (notes !== undefined) { fields.push('notes = ?'); values.push(notes); }
    if (tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(tags)); }
    if (linked_purchases !== undefined) { fields.push('linked_purchases = ?'); values.push(JSON.stringify(linked_purchases)); }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(existing.id);

    const updateQuery = `UPDATE payout_receipts SET ${fields.join(', ')} WHERE id = ?`;
    await db.prepare(updateQuery).run(...values);

    const updated = await db.prepare('SELECT * FROM payout_receipts WHERE id = ?').get(existing.id);
    return res.json({
      ...updated,
      tags: typeof updated.tags === 'string' ? JSON.parse(updated.tags || '[]') : (updated.tags || []),
      linked_purchases: typeof updated.linked_purchases === 'string' ? JSON.parse(updated.linked_purchases || '[]') : (updated.linked_purchases || [])
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deletePayout(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);

    const existing = await db.prepare('SELECT * FROM payout_receipts WHERE id = ? OR receipt_no = ?').get(id, id);
    if (!existing) {
      return res.status(404).json({ error: 'Payout receipt not found' });
    }

    const force = req.query?.force === 'true';

    // Reverse allocated amounts on linked purchase bills
    try {
      const linked = typeof existing.linked_purchases === 'string' ? JSON.parse(existing.linked_purchases || '[]') : (existing.linked_purchases || []);
      for (const lp of linked) {
        if (lp.purchaseId && lp.allocatedAmount) {
          const bill = await db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(lp.purchaseId);
          if (bill) {
            const restoredPaid = Math.max(0, (Number(bill.amount_paid) || 0) - Number(lp.allocatedAmount));
            const restoredDue = Math.max(0, (Number(bill.amount) || 0) - restoredPaid);
            const restoredStatus = restoredDue >= (Number(bill.amount) || 0) ? 'Unpaid' : (restoredDue > 0 ? 'Part Paid' : 'Paid');
            await db.prepare('UPDATE purchase_bills SET amount_paid = ?, due_amount = ?, status = ? WHERE id = ?')
              .run(restoredPaid, restoredDue, restoredStatus, lp.purchaseId);
          }
        }
      }
    } catch (revErr) {
      console.error('[Reconciliation] Error reverting purchase bill from payout deletion:', revErr.message);
    }

    if (force) {
      await db.prepare('DELETE FROM payout_receipts WHERE id = ?').run(existing.id);
      return res.json({ success: true, message: `Payout receipt ${existing.receipt_no} permanently removed.` });
    } else {
      await db.prepare("UPDATE payout_receipts SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(existing.id);
      return res.json({ success: true, message: `Payout receipt ${existing.receipt_no} marked as cancelled.` });
    }
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Inventory Auto-Sync Helper (Purchase & Tax Invoice Stock Ledger) ──────────
async function recordInventoryMovement({
  inventoryId,
  itemName,
  direction,
  quantity,
  balanceAfter,
  sourceType,
  referenceId = '',
  partyName = '',
  notes = '',
  movementDate = '',
  actorName = 'System',
  actorRole = ''
}) {
  try {
    const movId = `MOV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    await db.prepare(`
      INSERT INTO inventory_movements (
        id, inventory_id, item_name, direction, quantity, balance_after,
        source_type, reference_id, party_name, notes, movement_date, actor_name, actor_role
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      movId,
      inventoryId,
      itemName,
      direction,
      Math.abs(Number(quantity) || 0),
      Number(balanceAfter) || 0,
      sourceType,
      referenceId || '',
      partyName || '',
      notes || '',
      movementDate || new Date().toISOString().slice(0, 10),
      actorName || 'System',
      actorRole || ''
    );
  } catch (err) {
    console.error('[Inventory Movement] Non-fatal log error:', err.message);
  }
}

async function syncInventoryFromLineItems(rawItemsOrGroups, deltaSign, mode, meta = {}) {
  try {
    let parsed = rawItemsOrGroups;
    if (typeof parsed === 'string') {
      try { parsed = JSON.parse(parsed || '[]'); } catch { parsed = []; }
    }
    if (!Array.isArray(parsed) || parsed.length === 0) return;

    // Flatten grouped items (e.g. [{ name, items: [...] }] or flat items)
    const flatItems = [];
    for (const entry of parsed) {
      if (entry && Array.isArray(entry.items)) {
        for (const sub of entry.items) flatItems.push(sub);
      } else if (entry) {
        flatItems.push(entry);
      }
    }

    for (const it of flatItems) {
      const name = String(it.name || it.description || it.item_name || '').trim();
      const rawQty = Math.max(0, Number(it.quantity ?? it.qty ?? 0));
      const qty = rawQty * deltaSign;
      if (!name || qty === 0) continue;

      let existing = null;
      if (it.inventory_id) {
        existing = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(it.inventory_id);
      }
      if (!existing) {
        existing = await db.prepare('SELECT * FROM inventory_items WHERE LOWER(name) = LOWER(?) LIMIT 1').get(name);
      }

      if (existing) {
        const curPurchased = Number(existing.purchased_qty || 0);
        const curSold = Number(existing.sold_qty || 0);
        const curOpening = Number(existing.opening_stock || 0);
        const nextPurchased = mode === 'purchase' ? Math.max(0, curPurchased + qty) : curPurchased;
        const nextSold = mode === 'sale' ? Math.max(0, curSold + qty) : curSold;
        const nextStock = curOpening + nextPurchased - nextSold;

        await db.prepare(`
          UPDATE inventory_items
          SET purchased_qty = ?, sold_qty = ?, current_stock = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(nextPurchased, nextSold, nextStock, existing.id);

        const direction = deltaSign > 0
          ? (mode === 'purchase' ? 'IN' : 'OUT')
          : (mode === 'purchase' ? 'OUT' : 'IN');
        const sourceType = deltaSign > 0
          ? (mode === 'purchase' ? 'PURCHASE' : 'INVOICE')
          : 'REVERSAL';

        await recordInventoryMovement({
          inventoryId: existing.id,
          itemName: existing.name,
          direction,
          quantity: rawQty,
          balanceAfter: nextStock,
          sourceType,
          referenceId: meta.referenceId || '',
          partyName: meta.partyName || '',
          notes: meta.notes || (mode === 'purchase' ? 'Stock received via Purchase Bill' : 'Stock dispatched via Tax Invoice'),
          movementDate: meta.movementDate || new Date().toISOString().slice(0, 10),
          actorName: meta.actorName || 'System',
          actorRole: meta.actorRole || ''
        });
      } else if (deltaSign > 0) {
        // Auto-register new item into virtual inventory
        const newId = `INV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
        const purchasedQty = mode === 'purchase' ? qty : 0;
        const soldQty = mode === 'sale' ? qty : 0;
        const currentStock = purchasedQty - soldQty;
        const rate = Number(it.unit_rate ?? it.rate ?? 0) || 0;

        await db.prepare(`
          INSERT INTO inventory_items (
            id, name, sku, category, hsn, unit, gst_rate,
            purchase_price, sale_price, opening_stock, purchased_qty, sold_qty, current_stock, reorder_level
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          newId,
          name,
          '',
          it.category || 'General',
          it.hsn || '',
          it.unit || 'pcs',
          Number(it.gst_rate ?? it.gstRate ?? 5),
          mode === 'purchase' ? rate : 0,
          mode === 'sale' ? rate : 0,
          0,
          purchasedQty,
          soldQty,
          currentStock,
          10
        );

        await recordInventoryMovement({
          inventoryId: newId,
          itemName: name,
          direction: mode === 'purchase' ? 'IN' : 'OUT',
          quantity: rawQty,
          balanceAfter: currentStock,
          sourceType: mode === 'purchase' ? 'PURCHASE' : 'INVOICE',
          referenceId: meta.referenceId || '',
          partyName: meta.partyName || '',
          notes: meta.notes || (mode === 'purchase' ? 'Auto-registered & received via Purchase Bill' : 'Auto-registered & dispatched via Tax Invoice'),
          movementDate: meta.movementDate || new Date().toISOString().slice(0, 10),
          actorName: meta.actorName || 'System',
          actorRole: meta.actorRole || ''
        });
      }
    }
  } catch (err) {
    console.error('[Inventory Sync] Non-fatal error:', err.message);
  }
}

// ── Regular Expenses (Canvasser Field Petrol / Food / Other Logs) ─────────────
export async function getRegularExpenses(req, res) {
  try {
    const user = req.user;
    const { canvasser_id, category, from, to } = req.query || {};
    const isCanvasserOnly = ['canvasser', 'cvs'].includes(String(user?.role || '').toLowerCase());

    let query = 'SELECT * FROM regular_expenses WHERE 1=1';
    const params = [];

    if (isCanvasserOnly) {
      query += ' AND canvasser_id = ?';
      params.push(user.id);
    } else if (canvasser_id && canvasser_id !== 'all') {
      query += ' AND canvasser_id = ?';
      params.push(Number(canvasser_id));
    }

    if (category && category !== 'all') {
      query += ' AND LOWER(category) = LOWER(?)';
      params.push(category);
    }
    if (from) {
      query += ' AND expense_date >= ?';
      params.push(from);
    }
    if (to) {
      query += ' AND expense_date <= ?';
      params.push(to);
    }

    query += ' ORDER BY expense_date DESC, created_at DESC';
    const rows = await db.prepare(query).all(...params);
    const parsedRows = (rows || []).map(r => ({
      ...r,
      petrol_amount: Number(r.petrol_amount || 0),
      food_amount: Number(r.food_amount || 0),
      delivery_charges: Number(r.delivery_charges || 0),
      sampling_charges: Number(r.sampling_charges || 0),
      linked_invoice_id: r.linked_invoice_id || '',
      other_expenses: typeof r.other_expenses === 'string' ? (() => { try { return JSON.parse(r.other_expenses || '[]'); } catch { return []; } })() : (r.other_expenses || []),
      attachments: typeof r.attachments === 'string' ? (() => { try { return JSON.parse(r.attachments || '[]'); } catch { return []; } })() : (r.attachments || [])
    }));
    return res.json(parsedRows);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createRegularExpense(req, res) {
  try {
    const user = req.user;
    const isAdminOrCeo = ['admin', 'ceo'].includes(String(user?.role || '').toLowerCase());
    let {
      expense_date,
      category = 'Daily Log',
      amount,
      petrol_amount = 0,
      food_amount = 0,
      delivery_charges = 0,
      sampling_charges = 0,
      linked_invoice_id = '',
      other_expenses = [],
      attachments = [],
      notes = '',
      district = ''
    } = req.body;

    if (!expense_date) {
      return res.status(400).json({ error: 'Valid expense_date is required.' });
    }

    let parsedOthers = Array.isArray(other_expenses) ? other_expenses : [];
    if (typeof other_expenses === 'string') {
      try { parsedOthers = JSON.parse(other_expenses); } catch { parsedOthers = []; }
    }
    const othersSum = parsedOthers.reduce((s, itm) => s + (Number(itm?.amount) || 0), 0);

    let numPetrol = Number(petrol_amount || 0);
    let numFood = Number(food_amount || 0);
    const numDelivery = isAdminOrCeo ? Math.max(0, Number(delivery_charges || 0)) : 0;
    const numSampling = isAdminOrCeo ? Math.max(0, Number(sampling_charges || 0)) : 0;
    const cleanLinkedInvoiceId = isAdminOrCeo && linked_invoice_id ? String(linked_invoice_id).trim() : '';

    // Legacy single category fallback
    if (numPetrol === 0 && numFood === 0 && numDelivery === 0 && numSampling === 0 && othersSum === 0 && amount) {
      const numAmt = Number(amount);
      if (category === 'Petrol') numPetrol = numAmt;
      else if (category === 'Food') numFood = numAmt;
      else if (numAmt > 0) {
        parsedOthers = [{ id: 'oth_1', name: category || 'Other', amount: numAmt }];
      }
    }

    const totalAmount = numPetrol + numFood + numDelivery + numSampling + othersSum;
    if (totalAmount <= 0) {
      return res.status(400).json({ error: 'Please enter at least one expense amount.' });
    }

    const id = `REG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const canvasserId = req.body.canvasser_id ? Number(req.body.canvasser_id) : user.id;
    const canvasserName = req.body.canvasser_name || user.name || 'Canvasser';

    const attachmentsStr = typeof attachments === 'string' ? attachments : JSON.stringify(attachments || []);
    const othersStr = JSON.stringify(parsedOthers);

    await db.prepare(`
      INSERT INTO regular_expenses (
        id, canvasser_id, canvasser_name, expense_date, category, amount,
        petrol_amount, food_amount, delivery_charges, sampling_charges, linked_invoice_id,
        other_expenses, attachments, notes, district
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, canvasserId, canvasserName, expense_date, category, totalAmount,
      numPetrol, numFood, numDelivery, numSampling, cleanLinkedInvoiceId,
      othersStr, attachmentsStr, notes, district
    );

    const created = await db.prepare('SELECT * FROM regular_expenses WHERE id = ?').get(id);
    if (created) {
      created.petrol_amount = Number(created.petrol_amount || 0);
      created.food_amount = Number(created.food_amount || 0);
      created.delivery_charges = Number(created.delivery_charges || 0);
      created.sampling_charges = Number(created.sampling_charges || 0);
      created.linked_invoice_id = created.linked_invoice_id || '';
      try { created.other_expenses = JSON.parse(created.other_expenses || '[]'); } catch { created.other_expenses = []; }
      try { created.attachments = JSON.parse(created.attachments || '[]'); } catch { created.attachments = []; }
    }
    return res.status(201).json(created);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateRegularExpense(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM regular_expenses WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Expense record not found.' });

    const isCanvasserOnly = ['canvasser', 'cvs'].includes(String(req.user?.role || '').toLowerCase());
    const isAdminOrCeo = ['admin', 'ceo'].includes(String(req.user?.role || '').toLowerCase());
    if (isCanvasserOnly && Number(existing.canvasser_id) !== Number(req.user?.id)) {
      return res.status(403).json({ error: 'Access denied: You can only edit your own expense logs.' });
    }

    let {
      expense_date,
      category,
      amount,
      petrol_amount,
      food_amount,
      delivery_charges,
      sampling_charges,
      linked_invoice_id,
      other_expenses,
      attachments,
      notes,
      district
    } = req.body;

    let parsedOthers = other_expenses !== undefined
      ? (Array.isArray(other_expenses) ? other_expenses : (() => { try { return JSON.parse(other_expenses); } catch { return []; } })())
      : (() => { try { return JSON.parse(existing.other_expenses || '[]'); } catch { return []; } })();

    const numPetrol = petrol_amount !== undefined ? Number(petrol_amount || 0) : Number(existing.petrol_amount || 0);
    const numFood = food_amount !== undefined ? Number(food_amount || 0) : Number(existing.food_amount || 0);
    const numDelivery = isAdminOrCeo && delivery_charges !== undefined
      ? Math.max(0, Number(delivery_charges || 0))
      : Number(existing.delivery_charges || 0);
    const numSampling = isAdminOrCeo && sampling_charges !== undefined
      ? Math.max(0, Number(sampling_charges || 0))
      : Number(existing.sampling_charges || 0);
    const cleanLinkedInvoiceId = isAdminOrCeo && linked_invoice_id !== undefined
      ? String(linked_invoice_id || '').trim()
      : (existing.linked_invoice_id || '');
    const othersSum = parsedOthers.reduce((s, itm) => s + (Number(itm?.amount) || 0), 0);
    const totalAmount = (numPetrol + numFood + numDelivery + numSampling + othersSum) > 0
      ? (numPetrol + numFood + numDelivery + numSampling + othersSum)
      : (amount !== undefined ? Number(amount) : existing.amount);

    const attachmentsStr = attachments !== undefined
      ? (typeof attachments === 'string' ? attachments : JSON.stringify(attachments || []))
      : existing.attachments;
    const othersStr = JSON.stringify(parsedOthers);

    await db.prepare(`
      UPDATE regular_expenses
      SET expense_date = ?, category = ?, amount = ?, petrol_amount = ?, food_amount = ?,
          delivery_charges = ?, sampling_charges = ?, linked_invoice_id = ?,
          other_expenses = ?, attachments = ?, notes = ?, district = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      expense_date ?? existing.expense_date,
      category ?? existing.category,
      totalAmount,
      numPetrol,
      numFood,
      numDelivery,
      numSampling,
      cleanLinkedInvoiceId,
      othersStr,
      attachmentsStr,
      notes !== undefined ? notes : existing.notes,
      district !== undefined ? district : existing.district,
      id
    );

    const updated = await db.prepare('SELECT * FROM regular_expenses WHERE id = ?').get(id);
    if (updated) {
      updated.petrol_amount = Number(updated.petrol_amount || 0);
      updated.food_amount = Number(updated.food_amount || 0);
      updated.delivery_charges = Number(updated.delivery_charges || 0);
      updated.sampling_charges = Number(updated.sampling_charges || 0);
      updated.linked_invoice_id = updated.linked_invoice_id || '';
      try { updated.other_expenses = JSON.parse(updated.other_expenses || '[]'); } catch { updated.other_expenses = []; }
      try { updated.attachments = JSON.parse(updated.attachments || '[]'); } catch { updated.attachments = []; }
    }
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteRegularExpense(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT id, canvasser_id FROM regular_expenses WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Expense record not found.' });

    const isCanvasserOnly = ['canvasser', 'cvs'].includes(String(req.user?.role || '').toLowerCase());
    if (isCanvasserOnly && Number(existing.canvasser_id) !== Number(req.user?.id)) {
      return res.status(403).json({ error: 'Access denied: You can only delete your own expense logs.' });
    }

    await db.prepare('DELETE FROM regular_expenses WHERE id = ?').run(id);
    return res.json({ success: true, id });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Inventory Items (Virtual Digital Stock Ledger) ────────────────────────────
export async function getInventoryItems(req, res) {
  try {
    const rows = await db.prepare('SELECT * FROM inventory_items ORDER BY updated_at DESC, name ASC').all();
    return res.json(rows || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getAllInventoryMovements(req, res) {
  try {
    let rows = await db.prepare(
      'SELECT * FROM inventory_movements ORDER BY created_at DESC, movement_date DESC'
    ).all();
    if (!rows || rows.length === 0) {
      const items = await db.prepare('SELECT * FROM inventory_items').all();
      const today = new Date().toISOString().slice(0, 10);
      for (const item of (items || [])) {
        const currentStock = Number(item.opening_stock || 0) + Number(item.purchased_qty || 0) - Number(item.sold_qty || 0);
        if (Number(item.opening_stock || 0) !== 0 || currentStock !== 0) {
          const mvId = `MV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          await db.prepare(`
            INSERT INTO inventory_movements (
              id, inventory_id, item_name, direction, quantity, balance_after, source_type, reference_id, party_name, notes, movement_date, actor_name, actor_role
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            mvId,
            item.id,
            item.name,
            'IN',
            Math.abs(currentStock),
            currentStock,
            'opening',
            item.sku || item.id,
            'Inventory Baseline',
            'Initial stock baseline recorded in audit ledger',
            item.created_at ? String(item.created_at).slice(0, 10) : today,
            'System',
            ''
          );
        }
      }
      rows = await db.prepare(
        'SELECT * FROM inventory_movements ORDER BY created_at DESC, movement_date DESC'
      ).all();
    }
    return res.json(rows || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function getInventoryMovements(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const rows = await db.prepare(
      'SELECT * FROM inventory_movements WHERE inventory_id = ? ORDER BY movement_date DESC, created_at DESC'
    ).all(id);
    return res.json(rows || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createInventoryItem(req, res) {
  try {
    const {
      name,
      sku = '',
      category = 'General',
      hsn = '',
      unit = 'pcs',
      gst_rate = 5,
      purchase_price = 0,
      sale_price = 0,
      opening_stock = 0,
      reorder_level = 10,
      notes = ''
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Item name is required.' });
    }

    const id = `INV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const numOpening = Number(opening_stock) || 0;

    await db.prepare(`
      INSERT INTO inventory_items (
        id, name, sku, category, hsn, unit, gst_rate,
        purchase_price, sale_price, opening_stock, purchased_qty, sold_qty, current_stock, reorder_level, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
    `).run(
      id, name.trim(), sku, category, hsn, unit, Number(gst_rate) || 0,
      Number(purchase_price) || 0, Number(sale_price) || 0, numOpening, numOpening, Number(reorder_level) || 10, notes
    );

    const created = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id);
    if (numOpening > 0) {
      await recordInventoryMovement({
        inventoryId: id,
        itemName: name.trim(),
        direction: 'IN',
        quantity: numOpening,
        balanceAfter: numOpening,
        sourceType: 'OPENING',
        referenceId: id,
        partyName: 'Opening Stock',
        notes: 'Initial opening stock balance',
        movementDate: new Date().toISOString().slice(0, 10),
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    return res.status(201).json(created);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateInventoryItem(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Inventory item not found.' });

    const b = req.body;
    const openingStock = b.opening_stock !== undefined ? Number(b.opening_stock) : Number(existing.opening_stock || 0);
    const purchasedQty = b.purchased_qty !== undefined ? Number(b.purchased_qty) : Number(existing.purchased_qty || 0);
    const soldQty = b.sold_qty !== undefined ? Number(b.sold_qty) : Number(existing.sold_qty || 0);
    const currentStock = b.current_stock !== undefined ? Number(b.current_stock) : (openingStock + purchasedQty - soldQty);

    await db.prepare(`
      UPDATE inventory_items
      SET name = ?, sku = ?, category = ?, hsn = ?, unit = ?, gst_rate = ?,
          purchase_price = ?, sale_price = ?, opening_stock = ?, purchased_qty = ?,
          sold_qty = ?, current_stock = ?, reorder_level = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.name !== undefined ? b.name.trim() : existing.name,
      b.sku !== undefined ? b.sku : existing.sku,
      b.category !== undefined ? b.category : existing.category,
      b.hsn !== undefined ? b.hsn : existing.hsn,
      b.unit !== undefined ? b.unit : existing.unit,
      b.gst_rate !== undefined ? Number(b.gst_rate) : Number(existing.gst_rate),
      b.purchase_price !== undefined ? Number(b.purchase_price) : Number(existing.purchase_price),
      b.sale_price !== undefined ? Number(b.sale_price) : Number(existing.sale_price),
      openingStock,
      purchasedQty,
      soldQty,
      currentStock,
      b.reorder_level !== undefined ? Number(b.reorder_level) : Number(existing.reorder_level),
      b.notes !== undefined ? b.notes : existing.notes,
      id
    );

    const updated = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id);
    const prevStock = Number(existing.current_stock || 0);
    if (currentStock !== prevStock) {
      const diff = currentStock - prevStock;
      await recordInventoryMovement({
        inventoryId: id,
        itemName: updated.name,
        direction: diff > 0 ? 'IN' : 'OUT',
        quantity: Math.abs(diff),
        balanceAfter: currentStock,
        sourceType: 'MANUAL_ADJUST',
        referenceId: id,
        partyName: 'Manual Stock Adjustment',
        notes: b.notes || 'Stock balance updated manually',
        movementDate: new Date().toISOString().slice(0, 10),
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteInventoryItem(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id);
    await db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id);
    if (existing) {
      await recordInventoryMovement({
        inventoryId: id,
        itemName: existing.name,
        direction: 'OUT',
        quantity: Math.abs(Number(existing.current_stock || 0)),
        balanceAfter: 0,
        sourceType: 'MANUAL_DELETE',
        referenceId: id,
        partyName: 'Catalog Item Deleted',
        notes: 'Inventory item deleted',
        movementDate: new Date().toISOString().slice(0, 10),
        actorName: req.user?.name || 'System',
        actorRole: req.user?.role || ''
      });
    }
    return res.json({ success: true, id });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Official Letterheads CRUD ─────────────────────────────────────────────────
export async function getLetterheads(req, res) {
  try {
    const rows = await db.prepare('SELECT * FROM letterheads ORDER BY updated_at DESC, created_at DESC').all();
    return res.json(rows || []);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function createLetterhead(req, res) {
  try {
    const b = req.body || {};
    const id = `LH-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    let refNo = (b.ref_no || '').trim();
    if (!refNo) {
      const existing = await db.prepare('SELECT COUNT(*) as cnt FROM letterheads').get();
      const nextNum = String((Number(existing?.cnt) || 0) + 1).padStart(4, '0');
      refNo = `ME-LH-26-27/${nextNum}`;
    }

    await db.prepare(`
      INSERT INTO letterheads (
        id, ref_no, letter_date, from_company, from_address_line1, from_address_line2,
        from_phone, from_email, to_school_id, to_name, to_address, subject,
        salutation, body, closing, signatory_name, signatory_title, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      refNo,
      b.letter_date || new Date().toISOString().slice(0, 10),
      b.from_company || 'MURUGAN ENTERPRISES',
      b.from_address_line1 || '36/4 Ambasamudram to Tenkasi main road',
      b.from_address_line2 || 'Alwarkurichi, 627412',
      b.from_phone || '9025268869',
      b.from_email || 'muruganenterprises08@gmail.com',
      b.to_school_id || '',
      b.to_name || '',
      b.to_address || '',
      b.subject || '',
      b.salutation || 'Respected Sir / Madam,',
      b.body || '',
      b.closing || 'Yours faithfully,',
      b.signatory_name || '',
      b.signatory_title || 'For MURUGAN ENTERPRISES',
      b.created_by || req.user?.name || ''
    );

    const created = await db.prepare('SELECT * FROM letterheads WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'letterhead',
      entityId: id,
      action: 'CREATE',
      summary: `Created Letterhead ${b.ref_no || id}${b.subject ? ` · ${b.subject}` : ''}`,
      user: req.user
    });
    return res.status(201).json(created);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function updateLetterhead(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT * FROM letterheads WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Letterhead not found.' });

    const b = req.body || {};
    await db.prepare(`
      UPDATE letterheads
      SET ref_no = ?, letter_date = ?, from_company = ?, from_address_line1 = ?,
          from_address_line2 = ?, from_phone = ?, from_email = ?, to_school_id = ?,
          to_name = ?, to_address = ?, subject = ?, salutation = ?, body = ?,
          closing = ?, signatory_name = ?, signatory_title = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      b.ref_no !== undefined ? b.ref_no : existing.ref_no,
      b.letter_date !== undefined ? b.letter_date : existing.letter_date,
      b.from_company !== undefined ? b.from_company : existing.from_company,
      b.from_address_line1 !== undefined ? b.from_address_line1 : existing.from_address_line1,
      b.from_address_line2 !== undefined ? b.from_address_line2 : existing.from_address_line2,
      b.from_phone !== undefined ? b.from_phone : existing.from_phone,
      b.from_email !== undefined ? b.from_email : existing.from_email,
      b.to_school_id !== undefined ? b.to_school_id : existing.to_school_id,
      b.to_name !== undefined ? b.to_name : existing.to_name,
      b.to_address !== undefined ? b.to_address : existing.to_address,
      b.subject !== undefined ? b.subject : existing.subject,
      b.salutation !== undefined ? b.salutation : existing.salutation,
      b.body !== undefined ? b.body : existing.body,
      b.closing !== undefined ? b.closing : existing.closing,
      b.signatory_name !== undefined ? b.signatory_name : existing.signatory_name,
      b.signatory_title !== undefined ? b.signatory_title : existing.signatory_title,
      id
    );

    const updated = await db.prepare('SELECT * FROM letterheads WHERE id = ?').get(id);
    await logFinancialAudit({
      entityType: 'letterhead',
      entityId: id,
      action: 'UPDATE',
      summary: `Updated Letterhead ${updated?.ref_no || id}${updated?.subject ? ` · ${updated.subject}` : ''}`,
      user: req.user
    });
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export async function deleteLetterhead(req, res) {
  try {
    const rawId = req.params.id || req.params[0] || '';
    const id = decodeURIComponent(rawId);
    const existing = await db.prepare('SELECT ref_no, subject FROM letterheads WHERE id = ?').get(id);
    await db.prepare('DELETE FROM letterheads WHERE id = ?').run(id);
    await logFinancialAudit({
      entityType: 'letterhead',
      entityId: id,
      action: 'DELETE',
      summary: `Deleted Letterhead ${existing?.ref_no || id}${existing?.subject ? ` · ${existing.subject}` : ''}`,
      user: req.user
    });
    return res.json({ success: true, id });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── Direct SMTP Email Dispatch (PDF Attachment) ─────────────────────────────
export async function sendDocumentEmail(req, res) {
  try {
    const { to, subject, body, pdfBase64, filename, docType, docId } = req.body || {};
    if (!to || !String(to).includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid recipient email address.' });
    }

    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    if (!smtpUser || !smtpPass) {
      return res.status(400).json({
        error: 'SMTP is not configured on the server. Set SMTP_USER and SMTP_PASS (Google App Password) in backend/.env.'
      });
    }

    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const fromName = process.env.SMTP_FROM_NAME || 'MURUGAN ENTERPRISES';
    const resendApiKey = process.env.RESEND_API_KEY;

    const attachments = [];
    if (pdfBase64) {
      const cleanB64 = String(pdfBase64).replace(/^data:application\/pdf;base64,/, '');
      attachments.push({
        filename: filename || 'Document.pdf',
        content: Buffer.from(cleanB64, 'base64'),
        contentType: 'application/pdf'
      });
    }

    let messageId = null;

    if (resendApiKey) {
      const resendFrom = process.env.RESEND_FROM || `${fromName} <onboarding@resend.dev>`;
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [String(to).trim()],
          reply_to: smtpUser || undefined,
          subject: subject || 'Document from MURUGAN ENTERPRISES',
          text: body || 'Please find the attached document.',
          attachments: attachments.map(a => ({
            filename: a.filename,
            content: a.content.toString('base64')
          }))
        })
      });
      const resendData = await resendRes.json().catch(() => ({}));
      if (!resendRes.ok) {
        throw new Error(resendData?.message || resendData?.error || `Resend HTTP ${resendRes.status}`);
      }
      messageId = resendData?.id || null;
    } else {
      const sendViaPort = async (port) => {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: port === 465,
          requireTLS: port === 587,
          family: 4,
          connectionTimeout: 12000,
          greetingTimeout: 12000,
          socketTimeout: 20000,
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });
        return await transporter.sendMail({
          from: `"${fromName}" <${smtpUser}>`,
          to: String(to).trim(),
          subject: subject || 'Document from MURUGAN ENTERPRISES',
          text: body || 'Please find the attached document.',
          attachments
        });
      };

      try {
        const info = await sendViaPort(smtpPort);
        messageId = info.messageId;
      } catch (primaryErr) {
        const msg = String(primaryErr?.message || '').toLowerCase();
        const isTimeoutOrConn = msg.includes('timeout') || msg.includes('etimedout') || msg.includes('econnrefused') || msg.includes('esocket');
        if (smtpPort === 465 && isTimeoutOrConn) {
          try {
            const info587 = await sendViaPort(587);
            messageId = info587.messageId;
          } catch (fallbackErr) {
            throw new Error(
              `SMTP connection timed out on ports 465 and 587 (${fallbackErr.message}). Render Free Tier blocks outbound SMTP ports; set RESEND_API_KEY (HTTPS port 443) or upgrade Render.`
            );
          }
        } else {
          throw primaryErr;
        }
      }
    }

    if (docType === 'purchase' && docId) {
      try {
        await db.prepare("UPDATE purchase_bills SET email_status = 'Sent' WHERE id = ?").run(docId);
      } catch (_) {}
    } else if (docType === 'payout' && docId) {
      try {
        await db.prepare("UPDATE payout_receipts SET email_status = 'Sent' WHERE id = ?").run(docId);
      } catch (_) {}
    }

    if (docType && docId) {
      const entityMap = { quote: 'quotation', proforma: 'proforma', invoice: 'invoice', payment: 'payment', purchase: 'purchase' };
      await logFinancialAudit({
        entityType: entityMap[docType] || docType,
        entityId: docId,
        action: 'SEND_EMAIL',
        summary: `Emailed PDF to ${String(to).trim()}`,
        user: req.user
      });
    }

    return res.json({ success: true, messageId });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to send email via SMTP.' });
  }
}
