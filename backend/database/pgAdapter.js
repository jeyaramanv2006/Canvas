let pool = null;

export async function getPgPool() {
  if (!pool && process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const { Pool } = pg;

    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false
      },
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 10000,
      max: 10
    });

    pool.on('error', (err) => {
      console.error('Unexpected Neon PostgreSQL Pool Error:', err);
    });
  }
  return pool;
}

function convertPlaceholders(sql) {
  let paramIndex = 1;
  return sql.replace(/\?/g, () => `$${paramIndex++}`);
}

export const pgDb = {
  isPostgres: true,

  async exec(sql) {
    const p = await getPgPool();
    if (!p) throw new Error('PostgreSQL Pool not initialized. DATABASE_URL is required.');
    return await p.query(sql);
  },

  prepare(sql) {
    const convertedSql = convertPlaceholders(sql);

    const sanitize = (params) => {
      const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
      return flatParams.map(p => p === undefined ? null : p);
    };

    return {
      async all(...params) {
        const p = await getPgPool();
        const res = await p.query(convertedSql, sanitize(params));
        return res.rows;
      },

      async get(...params) {
        const p = await getPgPool();
        const res = await p.query(convertedSql, sanitize(params));
        return res.rows[0];
      },

      async run(...params) {
        const p = await getPgPool();
        const res = await p.query(convertedSql, sanitize(params));
        return {
          changes: res.rowCount,
          lastInsertRowid: res.rows && res.rows[0] ? (res.rows[0].id || res.rows[0].ID) : null
        };
      }
    };
  }
};

export async function initPgDB() {
  const p = await getPgPool();
  if (!p) return;

  console.log('🔗 Connecting to Neon PostgreSQL...');

  // Create Tables
  await p.query(`
    CREATE TABLE IF NOT EXISTS master_schools (
      id VARCHAR(100) PRIMARY KEY,
      school_name TEXT NOT NULL,
      district VARCHAR(255) NOT NULL,
      block_or_cluster VARCHAR(255),
      zone VARCHAR(255),
      board VARCHAR(100),
      area VARCHAR(255),
      student_strength INTEGER,
      contact_person VARCHAR(255),
      phone VARCHAR(100),
      priority VARCHAR(50) DEFAULT 'Medium',
      status VARCHAR(50) DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_master_schools_district ON master_schools(district);
    CREATE INDEX IF NOT EXISTS idx_master_schools_name ON master_schools(school_name);

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(255) UNIQUE NOT NULL,
      email VARCHAR(255),
      password_hash TEXT NOT NULL,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL,
      role_title VARCHAR(255),
      status VARCHAR(50) DEFAULT 'ACTIVE',
      requires_password_reset INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS pending_user_actions (
      id SERIAL PRIMARY KEY,
      action_type VARCHAR(50) NOT NULL,
      target_user_id INTEGER,
      target_user_data TEXT NOT NULL,
      requested_by_id INTEGER NOT NULL,
      requested_by_name VARCHAR(255) NOT NULL,
      requested_by_role VARCHAR(50) NOT NULL,
      status VARCHAR(50) DEFAULT 'PENDING',
      reviewed_by_id INTEGER,
      reviewed_by_name VARCHAR(255),
      reviewed_at TIMESTAMPTZ,
      notes TEXT,
      requester_seen INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS visits (
      id SERIAL PRIMARY KEY,
      canvasser_id INTEGER NOT NULL,
      canvasser_name VARCHAR(255) NOT NULL,
      is_from_master_db INTEGER DEFAULT 0,
      master_school_id VARCHAR(100),
      school_name TEXT NOT NULL,
      district VARCHAR(255) NOT NULL,
      cluster_or_block VARCHAR(255),
      institution_type VARCHAR(100) NOT NULL,
      contact_person VARCHAR(255) NOT NULL,
      phone VARCHAR(100) NOT NULL,
      student_strength INTEGER,
      product_interests TEXT NOT NULL,
      product_specifications TEXT,
      attachments TEXT DEFAULT '[]',
      interest_level VARCHAR(50) NOT NULL,
      outcome_status VARCHAR(50) NOT NULL,
      follow_up_date VARCHAR(50),
      notes TEXT,
      discovery_status VARCHAR(50) DEFAULT 'NOT_APPLICABLE',
      discovery_bonus_awarded INTEGER DEFAULT 0,
      discovery_bonus_amount NUMERIC DEFAULT 0,
      verified_by_id INTEGER,
      verified_by_name VARCHAR(255),
      verified_at TIMESTAMPTZ,
      verification_notes TEXT,
      last_edited_by_name VARCHAR(255),
      last_edited_by_role VARCHAR(50),
      last_edited_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      visit_id INTEGER,
      actor_id INTEGER NOT NULL,
      actor_name VARCHAR(255) NOT NULL,
      actor_role VARCHAR(50) NOT NULL,
      action VARCHAR(50) NOT NULL,
      changed_fields TEXT NOT NULL,
      timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(100) NOT NULL,
      unit_price NUMERIC NOT NULL,
      unit VARCHAR(50) NOT NULL,
      hsn VARCHAR(50) NOT NULL,
      gst_rate NUMERIC DEFAULT 18.0,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id VARCHAR(100) PRIMARY KEY,
      visit_id INTEGER,
      canvasser_id INTEGER NOT NULL,
      canvasser_name VARCHAR(255) NOT NULL,
      school_name TEXT NOT NULL,
      district VARCHAR(255) NOT NULL,
      contact_person VARCHAR(255) NOT NULL,
      phone VARCHAR(100) NOT NULL,
      items TEXT NOT NULL,
      subtotal NUMERIC NOT NULL,
      tax_amount NUMERIC NOT NULL,
      discount_amount NUMERIC DEFAULT 0,
      grand_total NUMERIC NOT NULL,
      status VARCHAR(50) DEFAULT 'Sent',
      tags TEXT DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS proforma_invoices (
      id VARCHAR(100) PRIMARY KEY,
      quotation_id VARCHAR(100),
      visit_id INTEGER,
      canvasser_id INTEGER NOT NULL,
      canvasser_name VARCHAR(255) NOT NULL,
      school_name TEXT NOT NULL,
      district VARCHAR(255) NOT NULL,
      contact_person VARCHAR(255) NOT NULL,
      phone VARCHAR(100) NOT NULL,
      items TEXT NOT NULL,
      subtotal NUMERIC NOT NULL,
      tax_amount NUMERIC NOT NULL,
      discount_amount NUMERIC DEFAULT 0,
      grand_total NUMERIC NOT NULL,
      status VARCHAR(50) DEFAULT 'Pending',
      payment_status VARCHAR(50) DEFAULT 'Unpaid',
      due_date VARCHAR(50),
      tags TEXT DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id VARCHAR(100) PRIMARY KEY,
      quotation_id VARCHAR(100),
      proforma_id VARCHAR(100),
      visit_id INTEGER,
      canvasser_id INTEGER NOT NULL,
      canvasser_name VARCHAR(255) NOT NULL,
      school_name TEXT NOT NULL,
      district VARCHAR(255) NOT NULL,
      contact_person VARCHAR(255) NOT NULL,
      phone VARCHAR(100) NOT NULL,
      items TEXT NOT NULL,
      subtotal NUMERIC NOT NULL,
      tax_amount NUMERIC NOT NULL,
      discount_amount NUMERIC DEFAULT 0,
      grand_total NUMERIC NOT NULL,
      paid_amount NUMERIC DEFAULT 0,
      outstanding_balance NUMERIC NOT NULL,
      payment_status VARCHAR(50) DEFAULT 'Unpaid',
      due_date VARCHAR(50),
      tags TEXT DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payments (
      id VARCHAR(100) PRIMARY KEY,
      invoice_id VARCHAR(100) NOT NULL,
      school_name TEXT NOT NULL,
      amount NUMERIC NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      reference_number VARCHAR(100),
      recorded_by_name VARCHAR(255) NOT NULL,
      recorded_by_role VARCHAR(50) NOT NULL,
      notes TEXT,
      tags TEXT DEFAULT '[]',
      recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS clients (
      id VARCHAR(100) PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      client_type VARCHAR(50) DEFAULT 'Prospect',
      industry VARCHAR(100) DEFAULT 'Education',
      phone VARCHAR(100),
      email VARCHAR(255),
      country VARCHAR(10) DEFAULT 'IN',
      currency VARCHAR(10) DEFAULT 'INR',
      status VARCHAR(50) DEFAULT 'Active',
      trust_score INT DEFAULT 95,
      contact_person VARCHAR(255),
      designation VARCHAR(100),
      gstin VARCHAR(50),
      pan VARCHAR(50),
      gst_state VARCHAR(100) DEFAULT '33 - Tamil Nadu',
      address_street TEXT,
      city VARCHAR(100),
      state VARCHAR(100) DEFAULT 'Tamil Nadu',
      pincode VARCHAR(20),
      shipping_address TEXT,
      notes TEXT,
      custom_fields TEXT DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id VARCHAR(100) PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      industry VARCHAR(100) DEFAULT 'Manufacturing & Textiles',
      phone VARCHAR(100),
      email VARCHAR(255),
      country VARCHAR(10) DEFAULT 'IN',
      currency VARCHAR(10) DEFAULT 'INR',
      status VARCHAR(50) DEFAULT 'Active',
      trust_score INT DEFAULT 96,
      contact_person VARCHAR(255),
      designation VARCHAR(100),
      gstin VARCHAR(50),
      pan VARCHAR(50),
      gst_state VARCHAR(100) DEFAULT '33 - Tamil Nadu',
      client_type VARCHAR(50) DEFAULT 'REG',
      address_street TEXT,
      city VARCHAR(100),
      state VARCHAR(100) DEFAULT 'Tamil Nadu',
      pincode VARCHAR(20),
      notes TEXT,
      custom_fields TEXT DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS purchase_bills (
      id VARCHAR(100) PRIMARY KEY,
      invoice_number VARCHAR(100),
      vendor_id VARCHAR(100),
      vendor_name TEXT NOT NULL,
      expense_date DATE NOT NULL,
      due_date DATE,
      payment_date DATE,
      amount NUMERIC(15, 2) NOT NULL,
      amount_paid NUMERIC(15, 2) DEFAULT 0,
      due_amount NUMERIC(15, 2) DEFAULT 0,
      subtotal NUMERIC(15, 2) DEFAULT 0,
      tax_total NUMERIC(15, 2) DEFAULT 0,
      tax_name VARCHAR(50) DEFAULT 'GST',
      status VARCHAR(50) DEFAULT 'Part Paid',
      expenditure_type VARCHAR(100) DEFAULT 'Regular',
      petty_expenditure VARCHAR(10) DEFAULT 'No',
      acceptance_status VARCHAR(100) DEFAULT '-',
      email_status VARCHAR(100) DEFAULT 'Not Sent',
      reverse_charge VARCHAR(10) DEFAULT 'No',
      acknowledged VARCHAR(10) DEFAULT 'Yes',
      workflow_name VARCHAR(100) DEFAULT '-',
      current_assignee VARCHAR(100) DEFAULT '-',
      current_stage VARCHAR(100) DEFAULT '-',
      current_status VARCHAR(100) DEFAULT 'Pending',
      scanned_documents VARCHAR(255) DEFAULT '-',
      tags TEXT DEFAULT '[]',
      groups TEXT DEFAULT '[]',
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS payout_receipts (
      id VARCHAR(100) PRIMARY KEY,
      receipt_no VARCHAR(100) UNIQUE NOT NULL,
      date VARCHAR(50) NOT NULL,
      vendor_id VARCHAR(100),
      vendor_name TEXT NOT NULL,
      amount NUMERIC(15, 2) NOT NULL,
      type VARCHAR(50) DEFAULT 'Payout',
      status VARCHAR(50) DEFAULT 'Settled',
      payment_mode VARCHAR(100) DEFAULT 'Bank Transfer',
      reference_no VARCHAR(100) DEFAULT '-',
      email_status VARCHAR(50) DEFAULT 'Not Sent',
      tax_name VARCHAR(50) DEFAULT 'GST',
      notes TEXT,
      tags TEXT DEFAULT '[]',
      linked_purchases TEXT DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS regular_expenses (
      id VARCHAR(100) PRIMARY KEY,
      canvasser_id INTEGER NOT NULL,
      canvasser_name TEXT NOT NULL,
      expense_date VARCHAR(50) NOT NULL,
      category VARCHAR(50) DEFAULT 'Daily Log',
      amount NUMERIC(15, 2) NOT NULL,
      petrol_amount NUMERIC(15, 2) DEFAULT 0,
      food_amount NUMERIC(15, 2) DEFAULT 0,
      other_expenses TEXT DEFAULT '[]',
      attachments TEXT DEFAULT '[]',
      notes TEXT,
      district VARCHAR(120),
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id VARCHAR(100) PRIMARY KEY,
      name TEXT NOT NULL,
      sku VARCHAR(100),
      category VARCHAR(120) DEFAULT 'General',
      hsn VARCHAR(50) DEFAULT '',
      unit VARCHAR(50) DEFAULT 'pcs',
      gst_rate NUMERIC(6, 2) DEFAULT 5,
      purchase_price NUMERIC(15, 2) DEFAULT 0,
      sale_price NUMERIC(15, 2) DEFAULT 0,
      opening_stock NUMERIC(15, 2) DEFAULT 0,
      purchased_qty NUMERIC(15, 2) DEFAULT 0,
      sold_qty NUMERIC(15, 2) DEFAULT 0,
      current_stock NUMERIC(15, 2) DEFAULT 0,
      reorder_level NUMERIC(15, 2) DEFAULT 10,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id VARCHAR(100) PRIMARY KEY,
      inventory_id VARCHAR(100) NOT NULL,
      item_name TEXT NOT NULL,
      direction VARCHAR(20) NOT NULL,
      quantity NUMERIC(15, 2) NOT NULL,
      balance_after NUMERIC(15, 2) DEFAULT 0,
      source_type VARCHAR(50) NOT NULL,
      reference_id TEXT,
      party_name TEXT,
      notes TEXT,
      movement_date VARCHAR(50),
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS financial_audit_logs (
      id VARCHAR(100) PRIMARY KEY,
      entity_type VARCHAR(50) NOT NULL,
      entity_id VARCHAR(100) NOT NULL,
      action VARCHAR(50) NOT NULL,
      summary TEXT DEFAULT '',
      actor_id INTEGER,
      actor_name VARCHAR(255) DEFAULT 'System',
      actor_role VARCHAR(100) DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);

  try {
    await p.query("ALTER TABLE pending_user_actions ADD COLUMN IF NOT EXISTS requester_seen INTEGER DEFAULT 0");
    await p.query("ALTER TABLE quotations ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]'");
    await p.query("ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]'");
    await p.query("ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0");
    await p.query("ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS outstanding_balance NUMERIC");
    await p.query("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]'");
    await p.query("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS proforma_id VARCHAR(100)");
    for (const tbl of ['quotations', 'proforma_invoices', 'invoices']) {
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS gstin TEXT DEFAULT ''`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS doc_date TEXT`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS due_date TEXT`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS country_of_supply TEXT DEFAULT 'India'`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS place_of_supply TEXT DEFAULT 'Tamil Nadu (33)'`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS extra_charges NUMERIC DEFAULT 0`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS delivery_charges NUMERIC DEFAULT 0`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS round_up NUMERIC DEFAULT 0`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS terms_and_conditions TEXT`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS hide_bank_details INTEGER DEFAULT 0`);
      await p.query(`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS is_inter_state INTEGER`);
    }
    await p.query("ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS tax_type VARCHAR(50) DEFAULT 'IGST'");
    await p.query("ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS country_of_supply TEXT DEFAULT 'India'");
    await p.query("ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS place_of_supply TEXT DEFAULT 'Tamil Nadu (33)'");
    await p.query("ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0");
    await p.query("ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS extra_charges NUMERIC DEFAULT 0");
    await p.query("ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS actor_name VARCHAR(255) DEFAULT 'System'");
    await p.query("ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS actor_role VARCHAR(100) DEFAULT ''");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS notes TEXT");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]'");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS tds_deducted NUMERIC DEFAULT 0");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Completed'");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS is_advance INTEGER DEFAULT 0");
    await p.query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_type VARCHAR(50) DEFAULT 'Invoice Payment'");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS petrol_amount NUMERIC(15, 2) DEFAULT 0");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS food_amount NUMERIC(15, 2) DEFAULT 0");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS delivery_charges NUMERIC(15, 2) DEFAULT 0");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS sampling_charges NUMERIC(15, 2) DEFAULT 0");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS linked_invoice_id TEXT DEFAULT ''");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS other_expenses TEXT DEFAULT '[]'");
    await p.query("ALTER TABLE regular_expenses ADD COLUMN IF NOT EXISTS attachments TEXT DEFAULT '[]'");
  } catch (err) {
    // Migration check silent fallback
  }

  await runPgMigrations(p);
  await ensurePerformanceIndexes(p);
  console.log('✅ Neon PostgreSQL schema initialized and verified.');
}

export async function verifyPgConnection() {
  const p = await getPgPool();
  if (!p) throw new Error('PostgreSQL Pool not initialized. DATABASE_URL is required.');
  await p.query('SELECT 1');
  console.log('⚡ Neon PostgreSQL connection verified (lightweight boot check).');
}

export async function ensurePerformanceIndexes(p) {
  const indexQueries = [
    // Visits
    'CREATE INDEX IF NOT EXISTS idx_visits_canvasser_created ON visits(canvasser_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_visits_district_created ON visits(district, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_visits_outcome_interest ON visits(outcome_status, interest_level)',
    'CREATE INDEX IF NOT EXISTS idx_visits_master_school ON visits(master_school_id) WHERE master_school_id IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_visits_lower_school ON visits((LOWER(TRIM(school_name))))',
    // Audit logs
    'CREATE INDEX IF NOT EXISTS idx_audit_logs_visit_time ON audit_logs(visit_id, timestamp DESC)',
    'CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id)',
    // Invoices
    'CREATE INDEX IF NOT EXISTS idx_invoices_created ON invoices(created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_invoices_canvasser ON invoices(canvasser_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_invoices_status_balance ON invoices(payment_status, outstanding_balance) WHERE outstanding_balance > 0',
    'CREATE INDEX IF NOT EXISTS idx_invoices_visit_id ON invoices(visit_id) WHERE visit_id IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_invoices_lower_school ON invoices((LOWER(TRIM(school_name))))',
    // Quotations
    'CREATE INDEX IF NOT EXISTS idx_quotations_created ON quotations(created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_quotations_canvasser ON quotations(canvasser_id, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_quotations_visit_id ON quotations(visit_id) WHERE visit_id IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_quotations_lower_school ON quotations((LOWER(TRIM(school_name))))',
    // Proforma invoices
    'CREATE INDEX IF NOT EXISTS idx_proforma_created ON proforma_invoices(created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_proforma_quotation_id ON proforma_invoices(quotation_id) WHERE quotation_id IS NOT NULL',
    'CREATE INDEX IF NOT EXISTS idx_proforma_lower_school ON proforma_invoices((LOWER(TRIM(school_name))))',
    // Payments
    'CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON payments(invoice_id)',
    'CREATE INDEX IF NOT EXISTS idx_payments_recorded_at ON payments(recorded_at DESC)',
    // Purchase bills & inventory movements
    'CREATE INDEX IF NOT EXISTS idx_purchase_bills_vendor ON purchase_bills(vendor_id)',
    'CREATE INDEX IF NOT EXISTS idx_purchase_bills_expense_date ON purchase_bills(expense_date DESC)',
    'CREATE INDEX IF NOT EXISTS idx_inventory_movements_item_created ON inventory_movements(inventory_id, created_at DESC)',
    // Master schools composite index
    'CREATE INDEX IF NOT EXISTS idx_master_schools_district_name ON master_schools(district, school_name)'
  ];

  for (const sql of indexQueries) {
    try {
      await p.query(sql);
    } catch (err) {
      console.warn('Index creation warning:', err.message);
    }
  }

  // Optional trigram index for fast ILIKE/LIKE school name search
  try {
    await p.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await p.query('CREATE INDEX IF NOT EXISTS idx_master_schools_trgm_name ON master_schools USING gin (school_name gin_trgm_ops)');
  } catch (err) {
    console.warn('Optional pg_trgm index skipped:', err.message);
  }
}

async function runPgMigrations(p) {
  // 1. Purge legacy soft-deleted user records so they are completely erased from the database
  try {
    await p.query("DELETE FROM users WHERE status = 'DELETED'");
    await p.query("DELETE FROM pending_user_actions WHERE target_user_id IS NOT NULL AND status = 'PENDING' AND target_user_id NOT IN (SELECT id FROM users)");
  } catch (err) {
    console.warn("Could not clean up legacy deleted users:", err.message);
  }

  // 2. Auto-migrate usernames from @canvasser to @cvs and ensure discovery/financial columns exist
  try {
    await p.query(`
      UPDATE users 
      SET username = REPLACE(username, '@canvasser', '@cvs')
      WHERE username LIKE '%@canvasser';
      UPDATE users 
      SET username = REPLACE(username, '@adminexec', '@admin')
      WHERE username LIKE '%@adminexec';
    `);

    const pgDiscoveryCols = [
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS discovery_status VARCHAR(50) DEFAULT 'NOT_APPLICABLE'",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS discovery_bonus_awarded INTEGER DEFAULT 0",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS discovery_bonus_amount NUMERIC DEFAULT 0",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS verified_by_id INTEGER",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS verified_by_name VARCHAR(255)",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ",
      "ALTER TABLE visits ADD COLUMN IF NOT EXISTS verification_notes TEXT",
      "ALTER TABLE payments ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Completed'",
      "ALTER TABLE payments ADD COLUMN IF NOT EXISTS tds_deducted NUMERIC DEFAULT 0",
      "ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0",
      "ALTER TABLE proforma_invoices ADD COLUMN IF NOT EXISTS outstanding_balance NUMERIC",
      ...["quotations", "proforma_invoices", "invoices"].flatMap(tbl => [
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS gstin VARCHAR(100) DEFAULT ''`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS doc_date VARCHAR(50)`,
        ...(tbl === "quotations" ? [`ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS due_date VARCHAR(50)`] : []),
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS country_of_supply VARCHAR(100) DEFAULT 'India'`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS place_of_supply VARCHAR(255) DEFAULT 'Tamil Nadu (33)'`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS extra_charges NUMERIC DEFAULT 0`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS delivery_charges NUMERIC DEFAULT 0`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS round_up NUMERIC DEFAULT 0`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS terms_and_conditions TEXT`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS hide_bank_details INTEGER DEFAULT 0`,
        `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS is_inter_state INTEGER`
      ]),
      "ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS tax_type VARCHAR(50) DEFAULT 'IGST'",
      "ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS country_of_supply VARCHAR(100) DEFAULT 'India'",
      "ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS place_of_supply VARCHAR(255) DEFAULT 'Tamil Nadu (33)'",
      "ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(15, 2) DEFAULT 0",
      "ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS extra_charges NUMERIC(15, 2) DEFAULT 0",
      "ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS actor_name VARCHAR(255) DEFAULT 'System'",
      "ALTER TABLE inventory_movements ADD COLUMN IF NOT EXISTS actor_role VARCHAR(100) DEFAULT ''"
    ];
    for (const sql of pgDiscoveryCols) {
      await p.query(sql);
    }
  } catch (e) {
    console.warn("PostgreSQL migration check:", e.message);
  }
}
