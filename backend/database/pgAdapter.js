import bcrypt from 'bcryptjs';
import { loadAndParseSchoolsFromCSVs } from './seedSchools.js';

let pool = null;

export async function getPgPool() {
  if (!pool && process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const { Pool } = pg;

    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false
      }
    });

    pool.on('error', (err) => {
      console.error('Unexpected Supabase PostgreSQL Pool Error:', err);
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

  console.log('🔗 Connecting to Supabase PostgreSQL...');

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

  await seedPgData(p);
  try {
    const existingQuotes = await p.query('SELECT 1 FROM quotations LIMIT 1');
    if (existingQuotes.rows.length === 0) {
      const { seedRefrensData } = await import('./seedRefrens.js');
      await seedRefrensData(pgDb);

      // Unlink Gokul from historical Refrens records in Postgres
      try {
        const sysUserRes = await p.query('SELECT id FROM users WHERE id = 99');
        if (sysUserRes.rows.length === 0) {
          await p.query(`
            INSERT INTO users (id, username, email, password_hash, name, role, role_title, status)
            VALUES (99, 'refrens@system', 'refrens@murugan.com', 'SYSTEM_ACCOUNT', 'Refrens Import', 'system', 'Historical Refrens Data', 'ACTIVE')
            ON CONFLICT (id) DO NOTHING
          `);
        }
        for (const tbl of ['quotations', 'proforma_invoices', 'invoices']) {
          await p.query(`
            UPDATE ${tbl} 
            SET canvasser_id = 99, canvasser_name = 'Refrens Import' 
            WHERE (id LIKE 'A%' OR tags LIKE '%Refrens Import%') 
              AND (canvasser_id = 1 OR canvasser_name = 'Gokul')
          `);
        }
      } catch (ulErr) {
        console.warn('Postgres Refrens Gokul unlink notice:', ulErr.message);
      }
    }
  } catch (err) {
    console.warn('Refrens seed on Postgres skipped/errored:', err.message);
  }
  console.log('✅ Supabase PostgreSQL schema initialized and verified.');
}

async function seedPgData(p) {
  const defaultPasswordHash = bcrypt.hashSync('password', 10);

  // 1. Purge legacy soft-deleted user records so they are completely erased from the database
  try {
    await p.query("DELETE FROM users WHERE status = 'DELETED'");
    await p.query("DELETE FROM pending_user_actions WHERE target_user_id IS NOT NULL AND status = 'PENDING' AND target_user_id NOT IN (SELECT id FROM users)");
  } catch (err) {
    console.warn("Could not clean up legacy deleted users:", err.message);
  }

  // 2. Check if users table already has data
  const userCountRes = await p.query('SELECT COUNT(*) as count FROM users');
  const userCount = Number(userCountRes.rows[0]?.count || 0);

  if (userCount === 0) {
    // Only seed initial users if database is brand new and completely empty
    const seedUsers = [
      { id: 10, username: 'sudhan@ceo', email: 'sudhan@murugan.com', name: 'Sudhan', role: 'ceo', role_title: 'Chief Executive Officer' },
      { id: 11, username: 'abhishek@cfo', email: 'abhishek@murugan.com', name: 'Abhishek', role: 'cfo', role_title: 'Chief Financial Officer' },
      { id: 12, username: 'varshini@cco', email: 'varshini@murugan.com', name: 'Varshini', role: 'cco', role_title: 'Chief Coordinating Officer' },
      { id: 13, username: 'shamita@cso', email: 'shamita@murugan.com', name: 'Shamita', role: 'cso', role_title: 'Chief Strategy Officer' },
      { id: 4, username: 'admin@admin', email: 'admin@murugan.com', name: 'Admin', role: 'admin', role_title: 'Admin Executive' },
      { id: 1, username: 'gokul@cvs', email: 'gokul@murugan.com', name: 'Gokul', role: 'cvs', role_title: 'Senior Canvasser' }
    ];

    for (const u of seedUsers) {
      await p.query(
        `INSERT INTO users (id, username, email, password_hash, name, role, role_title, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
         ON CONFLICT (id) DO NOTHING`,
        [u.id, u.username, u.email, defaultPasswordHash, u.name, u.role, u.role_title]
      );
    }
  } else {
    // Ensure essential management accounts exist if missing
    const essentialUsers = [
      { id: 10, username: 'sudhan@ceo', email: 'sudhan@murugan.com', name: 'Sudhan', role: 'ceo', role_title: 'Chief Executive Officer' },
      { id: 4, username: 'admin@admin', email: 'admin@murugan.com', name: 'Admin', role: 'admin', role_title: 'Admin Executive' },
      { id: 13, username: 'shamita@cso', email: 'shamita@murugan.com', name: 'Shamita', role: 'cso', role_title: 'Chief Strategy Officer' }
    ];
    for (const u of essentialUsers) {
      const existing = await p.query('SELECT id FROM users WHERE username = $1', [u.username]);
      if (existing.rows.length === 0) {
        await p.query(
          `INSERT INTO users (username, email, password_hash, name, role, role_title, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
           ON CONFLICT DO NOTHING`,
          [u.username, u.email, defaultPasswordHash, u.name, u.role, u.role_title]
        );
      }
    }
  }

  // Auto-migrate usernames from @canvasser to @cvs on PostgreSQL/Neon
  try {
    await p.query(`
      UPDATE users 
      SET username = REPLACE(username, '@canvasser', '@cvs')
      WHERE username LIKE '%@canvasser';
      UPDATE users 
      SET username = REPLACE(username, '@adminexec', '@admin')
      WHERE username LIKE '%@adminexec';
    `);

    // Auto-migrate discovery & financial columns for PostgreSQL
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

  // 2. Seed Master Schools Catalog (2,561 Schools)
  const countRes = await p.query('SELECT COUNT(*) as count FROM master_schools');
  const currentCount = parseInt(countRes.rows[0].count, 10) || 0;

  if (currentCount < 2500) {
    console.log(`📥 Seeding 2,561 Master Schools into Supabase PostgreSQL...`);
    const schools = loadAndParseSchoolsFromCSVs();
    
    const batchSize = 200;
    for (let i = 0; i < schools.length; i += batchSize) {
      const batch = schools.slice(i, i + batchSize);
      const valueStrings = [];
      const values = [];
      let valIdx = 1;

      for (const s of batch) {
        valueStrings.push(`($${valIdx}, $${valIdx+1}, $${valIdx+2}, $${valIdx+3}, $${valIdx+4}, $${valIdx+5}, $${valIdx+6}, $${valIdx+7}, $${valIdx+8}, $${valIdx+9}, $${valIdx+10}, 'ACTIVE')`);
        values.push(
          s.id,
          s.school_name,
          s.district,
          s.block_or_cluster || null,
          s.zone || null,
          s.board || null,
          s.area || null,
          s.student_strength || null,
          s.contact_person || null,
          s.phone || null,
          s.priority || 'Medium'
        );
        valIdx += 11;
      }

      if (valueStrings.length > 0) {
        const insertSql = `
          INSERT INTO master_schools (
            id, school_name, district, block_or_cluster, zone, board, area,
            student_strength, contact_person, phone, priority, status
          ) VALUES ${valueStrings.join(', ')}
          ON CONFLICT (id) DO NOTHING
        `;
        await p.query(insertSql, values);
      }
    }
    console.log(`🎉 Master Schools seeding to Supabase complete.`);
  }

  // 3. Seed Products
  const prodRes = await p.query('SELECT COUNT(*) as count FROM products');
  if (parseInt(prodRes.rows[0].count, 10) === 0) {
    const products = [
      ['Socks (Cotton Combed)', 'Hosiery', 38.00, 'pair', '611595', 18.0],
      ['School Uniform (Shirt + Trouser/Skirt)', 'Apparel', 480.00, 'set', '620342', 18.0],
      ['School Belts with Metal Crest', 'Accessories', 55.00, 'pcs', '392690', 18.0],
      ['School Tie (Sublimation Crest)', 'Accessories', 42.00, 'pcs', '621510', 18.0],
      ['Sports Shoes (Non-marking Rubber Sole)', 'Footwear', 360.00, 'pair', '640411', 18.0],
      ['School Backpack / College Bags', 'Bags', 310.00, 'pcs', '420212', 18.0],
      ['Track Pants with Side Stripes', 'Sportswear', 210.00, 'pcs', '610343', 18.0]
    ];
    for (const prod of products) {
      await p.query(
        'INSERT INTO products (name, category, unit_price, unit, hsn, gst_rate) VALUES ($1, $2, $3, $4, $5, $6)',
        prod
      );
    }
  }
}
