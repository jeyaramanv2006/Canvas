import { db } from '../database/db.js';

let schoolsCache = null;
let schoolsCacheTime = 0;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute cache to prevent repeatedly pulling 2,610 rows over Neon

export function invalidateSchoolsCache() {
  schoolsCache = null;
  schoolsCacheTime = 0;
}

// ── GET /api/master-schools ──────────────────────────────────────────────────
export async function getMasterSchools(req, res) {
  try {
    const { q, district, zone, board, limit, page = 1 } = req.query;
    const parsedLimit = limit === 'all' || !limit ? 10000 : parseInt(limit, 10);
    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parsedLimit;

    const isUnfilteredAll = !q && (!district || district.toLowerCase() === 'all') && (!zone || zone.toLowerCase() === 'all') && (!board || board.toLowerCase() === 'all') && (limit === 'all' || !limit);
    if (isUnfilteredAll && schoolsCache && (Date.now() - schoolsCacheTime < CACHE_TTL_MS)) {
      const etag = `W/"schools-${schoolsCacheTime}-${schoolsCache.length}"`;
      res.set('ETag', etag);
      res.set('Cache-Control', 'no-cache');
      if (req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }
      return res.json({
        total: schoolsCache.length,
        page: 1,
        limit: parsedLimit,
        totalPages: 1,
        schools: schoolsCache
      });
    }

    let whereClauses = ["status = 'ACTIVE'"];
    let params = [];

    if (q && q.trim()) {
      whereClauses.push("(LOWER(school_name) LIKE ? OR LOWER(COALESCE(area, '')) LIKE ? OR LOWER(COALESCE(block_or_cluster, '')) LIKE ? OR LOWER(id) LIKE ?)");
      const term = `%${q.trim().toLowerCase()}%`;
      params.push(term, term, term, term);
    }

    if (district && district.trim().toLowerCase() !== 'all' && district.trim()) {
      whereClauses.push("LOWER(district) = LOWER(?)");
      params.push(district.trim());
    }

    if (zone && zone.trim().toLowerCase() !== 'all' && zone.trim()) {
      whereClauses.push("LOWER(zone) = LOWER(?)");
      params.push(zone.trim());
    }

    if (board && board.trim().toLowerCase() !== 'all' && board.trim()) {
      whereClauses.push("LOWER(board) LIKE LOWER(?)");
      params.push(`%${board.trim()}%`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Count total matching
    const countRow = await db.prepare(`SELECT COUNT(*) as total FROM master_schools ${whereSql}`).get(...params);
    const total = countRow ? Number(countRow.total) : 0;

    // Fetch paginated rows
    const queryParams = [...params, parsedLimit, offset];
    const schools = await db.prepare(`
      SELECT * FROM master_schools 
      ${whereSql}
      ORDER BY district ASC, school_name ASC
      LIMIT ? OFFSET ?
    `).all(...queryParams);

    if (isUnfilteredAll && schools) {
      schoolsCache = schools;
      schoolsCacheTime = Date.now();
    }

    return res.json({
      total,
      page: parseInt(page, 10),
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
      schools: schools || []
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── GET /api/master-schools/export ──────────────────────────────────────────
export async function exportMasterSchoolsCSV(req, res) {
  try {
    const schools = await db.prepare(`
      SELECT id, school_name, district, block_or_cluster, zone, board, area, student_strength, contact_person, phone, priority, status, created_at, updated_at 
      FROM master_schools 
      WHERE status = 'ACTIVE'
      ORDER BY district ASC, school_name ASC
    `).all();

    // Helper to escape CSV values
    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'ID',
      'School Name',
      'District',
      'Block or Cluster',
      'Zone',
      'Board',
      'Area',
      'Student Strength',
      'Contact Person',
      'Phone',
      'Priority',
      'Status',
      'Created At',
      'Updated At'
    ];

    const csvRows = [headers.map(escapeCsv).join(',')];

    for (const s of (schools || [])) {
      csvRows.push([
        escapeCsv(s.id),
        escapeCsv(s.school_name),
        escapeCsv(s.district),
        escapeCsv(s.block_or_cluster),
        escapeCsv(s.zone),
        escapeCsv(s.board),
        escapeCsv(s.area),
        escapeCsv(s.student_strength ? s.student_strength : '-'),
        escapeCsv(s.contact_person && s.contact_person.trim() ? s.contact_person.trim() : '-'),
        escapeCsv(s.phone && s.phone.trim() ? s.phone.trim() : '-'),
        escapeCsv(s.priority),
        escapeCsv(s.status),
        escapeCsv(s.created_at),
        escapeCsv(s.updated_at)
      ].join(','));
    }

    const csvContent = csvRows.join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="master_schools_catalog.csv"');
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error('exportMasterSchoolsCSV error:', error);
    return res.status(500).json({ error: error.message });
  }
}

// ── GET /api/master-schools/districts ────────────────────────────────────────
export async function getSchoolDistricts(req, res) {
  try {
    const rows = await db.prepare(`
      SELECT DISTINCT district FROM master_schools WHERE district IS NOT NULL AND district != '' ORDER BY district ASC
    `).all();
    return res.json((rows || []).map(r => r.district));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── GET /api/master-schools/:id ─────────────────────────────────────────────
export async function getMasterSchoolById(req, res) {
  try {
    const school = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(req.params.id);
    if (!school) {
      return res.status(404).json({ error: 'School not found in master database' });
    }
    return res.json(school);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── GET /api/master-schools/:id/portfolio ───────────────────────────────────
export async function getSchoolPortfolio(req, res) {
  try {
    const schoolId = req.params.id;
    let school = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(schoolId);
    if (!school) {
      school = await db.prepare('SELECT * FROM master_schools WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?)) LIMIT 1').get(schoolId);
    }
    if (!school) {
      school = await db.prepare('SELECT * FROM master_schools WHERE LOWER(school_name) LIKE ? LIMIT 1').get(`%${schoolId.toLowerCase().trim()}%`);
    }
    if (!school) {
      // Fallback from visits, quotations, or invoices if school was created on-the-fly
      const v = await db.prepare('SELECT school_name, district, contact_person, phone FROM visits WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?)) LIMIT 1').get(schoolId);
      const q = !v ? await db.prepare('SELECT school_name, district, contact_person, phone FROM quotations WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?)) LIMIT 1').get(schoolId) : null;
      const inv = (!v && !q) ? await db.prepare('SELECT school_name, district, contact_person, phone FROM invoices WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?)) LIMIT 1').get(schoolId) : null;
      const fallback = v || q || inv;
      if (fallback) {
        school = {
          id: schoolId,
          school_name: fallback.school_name,
          district: fallback.district || 'Tamil Nadu',
          contact_person: fallback.contact_person || 'Principal',
          phone: fallback.phone || '-',
          board: 'State Board',
          status: 'Active',
          priority: 'High'
        };
      }
    }
    if (!school) {
      return res.status(404).json({ error: 'School not found in master database' });
    }

    // 1. Fetch visits associated with this school
    const visitsRaw = await db.prepare(`
      SELECT * FROM visits 
      WHERE master_school_id = ? 
         OR (LOWER(TRIM(school_name)) = LOWER(TRIM(?)) AND LOWER(TRIM(district)) = LOWER(TRIM(?)))
         OR LOWER(TRIM(school_name)) = LOWER(TRIM(?))
      ORDER BY created_at DESC
    `).all(school.id, school.school_name, school.district, school.school_name);

    const visitIds = (visitsRaw || []).map(v => v.id);

    // Fetch audit logs for these visits
    let auditLogsByVisit = {};
    if (visitIds.length > 0) {
      const placeholders = visitIds.map(() => '?').join(',');
      const logs = await db.prepare(`
        SELECT * FROM audit_logs WHERE visit_id IN (${placeholders}) ORDER BY timestamp ASC
      `).all(...visitIds);
      (logs || []).forEach(log => {
        if (!auditLogsByVisit[log.visit_id]) auditLogsByVisit[log.visit_id] = [];
        auditLogsByVisit[log.visit_id].push(log);
      });
    }

    const safeJsonParse = (val, fallback = []) => {
      if (!val) return fallback;
      if (typeof val !== 'string') return Array.isArray(val) || typeof val === 'object' ? val : fallback;
      try { return JSON.parse(val); } catch { return fallback; }
    };

    const visits = (visitsRaw || []).map(row => ({
      ...row,
      is_from_master_db: Boolean(row.is_from_master_db),
      product_interests: safeJsonParse(row.product_interests, ['Socks']),
      attachments: safeJsonParse(row.attachments, []),
      discovery_status: row.discovery_status || (row.is_from_master_db ? 'NOT_APPLICABLE' : 'PENDING_VERIFICATION'),
      discovery_bonus_awarded: Boolean(row.discovery_bonus_awarded),
      discovery_bonus_amount: Number(row.discovery_bonus_amount) || 0,
      edit_history: (auditLogsByVisit[row.id] || []).map(log => ({
        id: `EDT-${log.id}`,
        editor_name: log.actor_name,
        editor_role: log.actor_role,
        action: log.action,
        timestamp: log.timestamp,
        changes: safeJsonParse(log.changed_fields, [])
      }))
    }));

    // 2. Fetch quotations
    let quotesRaw = [];
    if (visitIds.length > 0) {
      const vPlaceholders = visitIds.map(() => '?').join(',');
      quotesRaw = await db.prepare(`
        SELECT * FROM quotations 
        WHERE visit_id IN (${vPlaceholders}) 
           OR LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY created_at DESC
      `).all(...visitIds, school.school_name);
    } else {
      quotesRaw = await db.prepare(`
        SELECT * FROM quotations 
        WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY created_at DESC
      `).all(school.school_name);
    }

    const quotations = (quotesRaw || []).map(q => ({
      ...q,
      items: safeJsonParse(q.items, [])
    }));

    // 3. Fetch invoices
    let invoicesRaw = [];
    if (visitIds.length > 0) {
      const vPlaceholders = visitIds.map(() => '?').join(',');
      invoicesRaw = await db.prepare(`
        SELECT * FROM invoices 
        WHERE visit_id IN (${vPlaceholders}) 
           OR LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY created_at DESC
      `).all(...visitIds, school.school_name);
    } else {
      invoicesRaw = await db.prepare(`
        SELECT * FROM invoices 
        WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY created_at DESC
      `).all(school.school_name);
    }

    const invoices = (invoicesRaw || []).map(inv => ({
      ...inv,
      items: safeJsonParse(inv.items, [])
    }));

    // 4. Fetch payments
    const invoiceIds = invoices.map(i => i.id);
    let payments = [];
    if (invoiceIds.length > 0) {
      const invPlaceholders = invoiceIds.map(() => '?').join(',');
      payments = await db.prepare(`
        SELECT * FROM payments 
        WHERE invoice_id IN (${invPlaceholders}) 
           OR LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY recorded_at DESC
      `).all(...invoiceIds, school.school_name);
    } else {
      payments = await db.prepare(`
        SELECT * FROM payments 
        WHERE LOWER(TRIM(school_name)) = LOWER(TRIM(?))
        ORDER BY recorded_at DESC
      `).all(school.school_name);
    }

    // 5. Aggregate metrics
    const canvassersSet = new Set();
    visits.forEach(v => {
      if (v.canvasser_name) canvassersSet.add(v.canvasser_name);
    });

    const quotationsValue = quotations.reduce((sum, q) => sum + (Number(q.grand_total) || 0), 0);
    const invoicedValue = invoices.reduce((sum, inv) => sum + (Number(inv.grand_total) || 0), 0);
    const paidAmount = invoices.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0);
    const outstandingBalance = invoices.reduce((sum, inv) => sum + (Number(inv.outstanding_balance) || 0), 0);

    const metrics = {
      totalVisits: visits.length,
      uniqueCanvassers: Array.from(canvassersSet),
      totalQuotations: quotations.length,
      quotationsValue,
      totalInvoices: invoices.length,
      invoicedValue,
      paidAmount,
      outstandingBalance,
      lastVisitDate: visits.length > 0 ? visits[0].created_at : null,
      latestInterestLevel: visits.length > 0 ? visits[0].interest_level : 'None',
      latestOutcomeStatus: visits.length > 0 ? visits[0].outcome_status : 'Uncontacted'
    };

    return res.json({
      school,
      metrics,
      visits,
      quotations,
      invoices,
      payments
    });
  } catch (error) {
    console.error('getSchoolPortfolio error:', error);
    return res.status(500).json({ error: error.message });
  }
}

// ── POST /api/master-schools ────────────────────────────────────────────────
export async function createMasterSchool(req, res) {
  try {
    const { school_name, district, block_or_cluster, zone, board, area, student_strength, contact_person, phone, priority } = req.body;

    if (!school_name || !district) {
      return res.status(400).json({ error: 'School Name and District are required' });
    }

    const distCode = (district || 'SCH').replace(/[^A-Za-z]/g, '').substring(0, 3).toUpperCase() || 'SCH';
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newId = `SCH-${distCode}-${randomSuffix}`;

    const schoolData = {
      id: newId,
      school_name: school_name.trim(),
      district: district.trim(),
      block_or_cluster: (block_or_cluster || 'General Block').trim(),
      zone: (zone || 'Tamil Nadu').trim(),
      board: (board || 'Matriculation').trim(),
      area: (area || '').trim(),
      student_strength: parseInt(student_strength, 10) || null,
      contact_person: contact_person ? contact_person.trim() : null,
      phone: phone ? phone.trim() : null,
      priority: priority || 'Medium'
    };

    // If CEO, insert directly
    if (String(req.user?.role || '').toLowerCase() === 'ceo') {
      await db.prepare(`
        INSERT INTO master_schools 
        (id, school_name, district, block_or_cluster, zone, board, area, student_strength, contact_person, phone, priority, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
      `).run(
        schoolData.id,
        schoolData.school_name,
        schoolData.district,
        schoolData.block_or_cluster,
        schoolData.zone,
        schoolData.board,
        schoolData.area,
        schoolData.student_strength,
        schoolData.contact_person,
        schoolData.phone,
        schoolData.priority
      );

      invalidateSchoolsCache();
      const created = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(schoolData.id);
      return res.status(201).json({
        success: true,
        message: 'School added directly to Master Catalog by CEO',
        school: created,
        requiresApproval: false
      });
    }

    // If Admin, stage in Pending Approvals for CEO Review
    const stmt = db.prepare(`
      INSERT INTO pending_user_actions 
      (action_type, target_user_id, target_user_data, requested_by_id, requested_by_name, requested_by_role, status)
      VALUES (?, NULL, ?, ?, ?, ?, 'PENDING')
    `);

    const result = await stmt.run(
      'SCHOOL_CREATE',
      JSON.stringify(schoolData),
      req.user.id,
      req.user.name || 'Admin',
      req.user.role || 'admin'
    );

    const latestAction = await db.prepare('SELECT id FROM pending_user_actions ORDER BY id DESC LIMIT 1').get();
    const approvalId = result.lastInsertRowid || (latestAction ? latestAction.id : 1);

    return res.status(202).json({
      success: true,
      message: 'School creation request submitted to CEO for approval',
      approvalId: Number(approvalId),
      requiresApproval: true,
      school: schoolData
    });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── PUT /api/master-schools/:id ─────────────────────────────────────────────
export async function updateMasterSchool(req, res) {
  try {
    const id = req.params.id;
    const existing = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'School not found in master database' });
    }

    const { school_name, district, block_or_cluster, zone, board, area, student_strength, contact_person, phone, priority, status } = req.body;

    const updatedData = {
      id,
      school_name: school_name !== undefined ? school_name.trim() : existing.school_name,
      district: district !== undefined ? district.trim() : existing.district,
      block_or_cluster: block_or_cluster !== undefined ? block_or_cluster.trim() : existing.block_or_cluster,
      zone: zone !== undefined ? zone.trim() : existing.zone,
      board: board !== undefined ? board.trim() : existing.board,
      area: area !== undefined ? area.trim() : existing.area,
      student_strength: (student_strength !== undefined && student_strength !== '' && student_strength !== null)
        ? (parseInt(student_strength, 10) || null)
        : existing.student_strength,
      contact_person: contact_person !== undefined ? contact_person.trim() : existing.contact_person,
      phone: phone !== undefined ? phone.trim() : existing.phone,
      priority: priority !== undefined ? priority : existing.priority,
      status: status !== undefined ? status : existing.status,
      previous: existing
    };

    // If CEO, update directly
    if (String(req.user?.role || '').toLowerCase() === 'ceo') {
      await db.prepare(`
        UPDATE master_schools SET
          school_name = ?,
          district = ?,
          block_or_cluster = ?,
          zone = ?,
          board = ?,
          area = ?,
          student_strength = ?,
          contact_person = ?,
          phone = ?,
          priority = ?,
          status = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        updatedData.school_name,
        updatedData.district,
        updatedData.block_or_cluster,
        updatedData.zone,
        updatedData.board,
        updatedData.area,
        updatedData.student_strength,
        updatedData.contact_person,
        updatedData.phone,
        updatedData.priority,
        updatedData.status,
        id
      );

      invalidateSchoolsCache();
      const school = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(id);
      return res.json({
        success: true,
        message: 'School updated directly by CEO',
        school,
        requiresApproval: false
      });
    }

    // If Admin, submit for CEO Approval
    const stmt = db.prepare(`
      INSERT INTO pending_user_actions 
      (action_type, target_user_id, target_user_data, requested_by_id, requested_by_name, requested_by_role, status)
      VALUES (?, NULL, ?, ?, ?, ?, 'PENDING')
    `);

    const result = await stmt.run(
      'SCHOOL_EDIT',
      JSON.stringify(updatedData),
      req.user.id,
      req.user.name || 'Admin',
      req.user.role || 'admin'
    );

    const latestAction = await db.prepare('SELECT id FROM pending_user_actions ORDER BY id DESC LIMIT 1').get();
    const approvalId = result.lastInsertRowid || (latestAction ? latestAction.id : 1);

    return res.status(202).json({
      success: true,
      message: 'School modification request submitted to CEO for approval',
      approvalId: Number(approvalId),
      requiresApproval: true,
      school: updatedData
    });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// ── DELETE /api/master-schools/:id ──────────────────────────────────────────
export async function deleteMasterSchool(req, res) {
  try {
    const id = req.params.id;
    const existing = await db.prepare('SELECT * FROM master_schools WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'School not found in master database' });
    }

    // If CEO, delete directly
    if (String(req.user?.role || '').toLowerCase() === 'ceo') {
      await db.prepare('DELETE FROM master_schools WHERE id = ?').run(id);
      invalidateSchoolsCache();
      return res.json({
        success: true,
        message: `School "${existing.school_name}" deleted directly by CEO`,
        deletedId: id,
        requiresApproval: false
      });
    }

    // If Admin, submit for CEO Approval
    const stmt = db.prepare(`
      INSERT INTO pending_user_actions 
      (action_type, target_user_id, target_user_data, requested_by_id, requested_by_name, requested_by_role, status)
      VALUES (?, NULL, ?, ?, ?, ?, 'PENDING')
    `);

    const result = await stmt.run(
      'SCHOOL_DELETE',
      JSON.stringify({ id, school_name: existing.school_name, district: existing.district }),
      req.user.id,
      req.user.name || 'Admin',
      req.user.role || 'admin'
    );

    const latestAction = await db.prepare('SELECT id FROM pending_user_actions ORDER BY id DESC LIMIT 1').get();
    const approvalId = result.lastInsertRowid || (latestAction ? latestAction.id : 1);

    return res.status(202).json({
      success: true,
      message: `School deletion request for "${existing.school_name}" submitted to CEO for approval`,
      approvalId: Number(approvalId),
      requiresApproval: true
    });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
