// Synthetic fictional dataset generator for Client-Side Demo Mode.
// Contains ZERO real school names, staff names, emails, phone numbers, or production figures.

function daysFromToday(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

function isoDaysAgo(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return d.toISOString();
}

export function createDemoSeed() {
  const users = [
    {
      id: 901,
      username: 'demo@ceo',
      name: 'Arjun Nair (Demo)',
      role: 'ceo',
      role_title: 'Chief Executive Officer',
      roleTitle: 'Chief Executive Officer',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: isoDaysAgo(180)
    },
    {
      id: 902,
      username: 'demo@admin',
      name: 'Priya Menon (Demo)',
      role: 'admin',
      role_title: 'Admin Executive',
      roleTitle: 'Admin Executive',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: isoDaysAgo(160)
    },
    {
      id: 903,
      username: 'demo@cvs',
      name: 'Karthik Raj (Demo)',
      role: 'cvs',
      role_title: 'Senior Field Executive',
      roleTitle: 'Senior Field Executive',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: isoDaysAgo(140)
    },
    {
      id: 904,
      username: 'meera@cvs',
      name: 'Meera Das (Demo)',
      role: 'cvs',
      role_title: 'Field Sales Executive',
      roleTitle: 'Field Sales Executive',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: isoDaysAgo(95)
    },
    {
      id: 905,
      username: 'vikram@cvs',
      name: 'Vikram Iyer (Demo)',
      role: 'cvs',
      role_title: 'Field Sales Executive',
      roleTitle: 'Field Sales Executive',
      status: 'ACTIVE',
      requires_password_reset: false,
      created_at: isoDaysAgo(70)
    }
  ];

  const masterSchools = [
    { id: 'DEMO-SCH-001', school_name: 'Sunrise Public Academy', district: 'Chennai', block_or_cluster: 'Central Zone', zone: 'North', board: 'CBSE', area: 'Lakeview Road', student_strength: 1240, contact_person: 'Dr. Anita Rao', phone: '+91 90000 00101', priority: 'High', status: 'ACTIVE' },
    { id: 'DEMO-SCH-002', school_name: 'Riverdale International School', district: 'Coimbatore', block_or_cluster: 'West Cluster', zone: 'West', board: 'ICSE', area: 'Maple Avenue', student_strength: 980, contact_person: 'Mr. Sanjay Verma', phone: '+91 90000 00102', priority: 'High', status: 'ACTIVE' },
    { id: 'DEMO-SCH-003', school_name: 'Oakwood Vidya Kendra', district: 'Madurai', block_or_cluster: 'East Block', zone: 'South', board: 'State Board', area: 'Garden Street', student_strength: 1560, contact_person: 'Mrs. Lakshmi Sen', phone: '+91 90000 00103', priority: 'Medium', status: 'ACTIVE' },
    { id: 'DEMO-SCH-004', school_name: 'Cedar Grove Matriculation School', district: 'Tiruchirappalli', block_or_cluster: 'Riverfront', zone: 'Central', board: 'Matriculation', area: 'Station Road', student_strength: 820, contact_person: 'Mr. Deepak Pillai', phone: '+91 90000 00104', priority: 'Medium', status: 'ACTIVE' },
    { id: 'DEMO-SCH-005', school_name: 'Bluebell Heritage Academy', district: 'Salem', block_or_cluster: 'Hillside', zone: 'West', board: 'CBSE', area: 'Park Enclave', student_strength: 640, contact_person: 'Ms. Kavya Bose', phone: '+91 90000 00105', priority: 'Low', status: 'ACTIVE' },
    { id: 'DEMO-SCH-006', school_name: 'Silverline Scholars School', district: 'Erode', block_or_cluster: 'Market Zone', zone: 'West', board: 'CBSE', area: 'Ring Road', student_strength: 1100, contact_person: 'Mr. Rajesh Kapoor', phone: '+91 90000 00106', priority: 'High', status: 'ACTIVE' },
    { id: 'DEMO-SCH-007', school_name: 'Greenfield Global School', district: 'Vellore', block_or_cluster: 'Campus Area', zone: 'North', board: 'IGCSE', area: 'College Lane', student_strength: 730, contact_person: 'Dr. Nina Mathew', phone: '+91 90000 00107', priority: 'Medium', status: 'ACTIVE' },
    { id: 'DEMO-SCH-008', school_name: 'Horizon Model High School', district: 'Tirunelveli', block_or_cluster: 'South Block', zone: 'South', board: 'State Board', area: 'Temple View Rd', student_strength: 900, contact_person: 'Mr. Rohit Sharma', phone: '+91 90000 00108', priority: 'Medium', status: 'ACTIVE' }
  ];

  const products = [
    { id: 1, name: 'Classic Cotton Uniform Set', category: 'Apparel', unit_price: 495, unit: 'set', hsn: '620342', gst_rate: 12 },
    { id: 2, name: 'Combed Cotton School Socks', category: 'Hosiery', unit_price: 42, unit: 'pair', hsn: '611595', gst_rate: 5 },
    { id: 3, name: 'Canvas Sports Shoes', category: 'Footwear', unit_price: 380, unit: 'pair', hsn: '640411', gst_rate: 5 },
    { id: 4, name: 'Crest School Belt', category: 'Accessories', unit_price: 58, unit: 'pcs', hsn: '392690', gst_rate: 18 },
    { id: 5, name: 'Woven School Tie', category: 'Accessories', unit_price: 45, unit: 'pcs', hsn: '621510', gst_rate: 12 },
    { id: 6, name: 'Ergonomic School Backpack', category: 'Bags', unit_price: 340, unit: 'pcs', hsn: '420212', gst_rate: 18 }
  ];

  const visits = [
    {
      id: 1001,
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)',
      school_name: 'Sunrise Public Academy',
      master_school_id: 'DEMO-SCH-001',
      is_from_master_db: true,
      district: 'Chennai',
      institution_type: 'CBSE',
      contact_person: 'Dr. Anita Rao',
      phone: '+91 90000 00101',
      student_strength: 1240,
      product_interests: ['Classic Cotton Uniform Set', 'Combed Cotton School Socks'],
      interest_level: 'Hot',
      outcome_status: 'Order Won',
      follow_up_date: daysFromToday(3),
      notes: 'Annual uniform tender confirmed for upcoming term.',
      discovery_status: 'NOT_APPLICABLE',
      attachments: [],
      created_at: isoDaysAgo(2),
      updated_at: isoDaysAgo(1)
    },
    {
      id: 1002,
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)',
      school_name: 'Riverdale International School',
      master_school_id: 'DEMO-SCH-002',
      is_from_master_db: true,
      district: 'Coimbatore',
      institution_type: 'ICSE',
      contact_person: 'Mr. Sanjay Verma',
      phone: '+91 90000 00102',
      student_strength: 980,
      product_interests: ['Canvas Sports Shoes', 'Combed Cotton School Socks'],
      interest_level: 'Hot',
      outcome_status: 'Quotation Sent',
      follow_up_date: daysFromToday(1),
      notes: 'Principal reviewing size breakdown and delivery schedule.',
      discovery_status: 'NOT_APPLICABLE',
      attachments: [],
      created_at: isoDaysAgo(5),
      updated_at: isoDaysAgo(2)
    },
    {
      id: 1003,
      canvasser_id: 904,
      canvasser_name: 'Meera Das (Demo)',
      school_name: 'Oakwood Vidya Kendra',
      master_school_id: 'DEMO-SCH-003',
      is_from_master_db: true,
      district: 'Madurai',
      institution_type: 'State Board',
      contact_person: 'Mrs. Lakshmi Sen',
      phone: '+91 90000 00103',
      student_strength: 1560,
      product_interests: ['Crest School Belt', 'Woven School Tie'],
      interest_level: 'Warm',
      outcome_status: 'Sample Sent',
      follow_up_date: daysFromToday(4),
      notes: 'Sample pack delivered to management office.',
      discovery_status: 'NOT_APPLICABLE',
      attachments: [],
      created_at: isoDaysAgo(8),
      updated_at: isoDaysAgo(4)
    },
    {
      id: 1004,
      canvasser_id: 905,
      canvasser_name: 'Vikram Iyer (Demo)',
      school_name: 'Silverline Scholars School',
      master_school_id: 'DEMO-SCH-006',
      is_from_master_db: true,
      district: 'Erode',
      institution_type: 'CBSE',
      contact_person: 'Mr. Rajesh Kapoor',
      phone: '+91 90000 00106',
      student_strength: 1100,
      product_interests: ['Ergonomic School Backpack', 'Classic Cotton Uniform Set'],
      interest_level: 'Hot',
      outcome_status: 'Order Won',
      follow_up_date: daysFromToday(7),
      notes: 'First batch dispatched; balance scheduled next week.',
      discovery_status: 'NOT_APPLICABLE',
      attachments: [],
      created_at: isoDaysAgo(12),
      updated_at: isoDaysAgo(6)
    },
    {
      id: 1005,
      canvasser_id: 904,
      canvasser_name: 'Meera Das (Demo)',
      school_name: 'Maple Leaf Learning Center',
      master_school_id: null,
      is_from_master_db: false,
      district: 'Salem',
      institution_type: 'Matriculation',
      contact_person: 'Mr. Arun Joseph',
      phone: '+91 90000 00109',
      student_strength: 420,
      product_interests: ['Combed Cotton School Socks'],
      interest_level: 'Warm',
      outcome_status: 'Follow-Up Required',
      follow_up_date: daysFromToday(2),
      notes: 'New school discovery submitted for admin verification.',
      discovery_status: 'PENDING_VERIFICATION',
      attachments: [],
      created_at: isoDaysAgo(3),
      updated_at: isoDaysAgo(3)
    },
    {
      id: 1006,
      canvasser_id: 905,
      canvasser_name: 'Vikram Iyer (Demo)',
      school_name: 'Greenfield Global School',
      master_school_id: 'DEMO-SCH-007',
      is_from_master_db: true,
      district: 'Vellore',
      institution_type: 'IGCSE',
      contact_person: 'Dr. Nina Mathew',
      phone: '+91 90000 00107',
      student_strength: 730,
      product_interests: ['Canvas Sports Shoes'],
      interest_level: 'Cold',
      outcome_status: 'Initial Visit',
      follow_up_date: daysFromToday(14),
      notes: 'Already contracted for current quarter; revisit next term.',
      discovery_status: 'NOT_APPLICABLE',
      attachments: [],
      created_at: isoDaysAgo(18),
      updated_at: isoDaysAgo(18)
    }
  ];

  const clients = [
    { id: 'DEMO-CLI-01', name: 'Sunrise Public Academy', phone: '+91 90000 00101', email: 'accounts@sunrise-demo.example', district: 'Chennai', state: 'Tamil Nadu', gstin: '33DEMO0001A1Z5', address: '12 Lakeview Road, Chennai', status: 'Active' },
    { id: 'DEMO-CLI-02', name: 'Riverdale International School', phone: '+91 90000 00102', email: 'office@riverdale-demo.example', district: 'Coimbatore', state: 'Tamil Nadu', gstin: '33DEMO0002B1Z2', address: '48 Maple Avenue, Coimbatore', status: 'Active' },
    { id: 'DEMO-CLI-03', name: 'Oakwood Vidya Kendra', phone: '+91 90000 00103', email: 'admin@oakwood-demo.example', district: 'Madurai', state: 'Tamil Nadu', gstin: '33DEMO0003C1Z9', address: '7 Garden Street, Madurai', status: 'Active' },
    { id: 'DEMO-CLI-04', name: 'Silverline Scholars School', phone: '+91 90000 00106', email: 'finance@silverline-demo.example', district: 'Erode', state: 'Tamil Nadu', gstin: '33DEMO0004D1Z4', address: '91 Ring Road, Erode', status: 'Active' }
  ];

  const vendors = [
    { id: 'DEMO-VND-01', name: 'Summit Textiles (Demo)', industry: 'Uniform Fabrics', phone: '+91 90000 00201', email: 'sales@summit-demo.example', country: 'IN', currency: 'INR', status: 'Active', lastComm: daysFromToday(-4) },
    { id: 'DEMO-VND-02', name: 'Stride Footwear Co (Demo)', industry: 'School Footwear', phone: '+91 90000 00202', email: 'orders@stride-demo.example', country: 'IN', currency: 'INR', status: 'Active', lastComm: daysFromToday(-9) }
  ];

  const quotations = [
    {
      id: 'DM-QT-101',
      school_name: 'Riverdale International School',
      district: 'Coimbatore',
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)',
      status: 'Sent',
      total_amount: 148500,
      doc_date: daysFromToday(-6),
      due_date: daysFromToday(10),
      created_at: isoDaysAgo(6),
      items: [{ description: 'Canvas Sports Shoes', hsn: '640411', quantity: 300, unit: 'pair', rate: 380, gstRate: 5, amount: 114000, total: 119700 }],
      tags: ['Demo']
    },
    {
      id: 'DM-QT-102',
      school_name: 'Oakwood Vidya Kendra',
      district: 'Madurai',
      canvasser_id: 904,
      canvasser_name: 'Meera Das (Demo)',
      status: 'Draft',
      total_amount: 82600,
      doc_date: daysFromToday(-3),
      due_date: daysFromToday(14),
      created_at: isoDaysAgo(3),
      items: [{ description: 'Crest School Belt', hsn: '392690', quantity: 700, unit: 'pcs', rate: 58, gstRate: 18, amount: 40600, total: 47908 }],
      tags: ['Demo']
    }
  ];

  const proformaInvoices = [
    {
      id: 'DM-PI-201',
      school_name: 'Sunrise Public Academy',
      district: 'Chennai',
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)',
      status: 'Approved',
      total_amount: 247500,
      paid_amount: 120000,
      outstanding_balance: 127500,
      doc_date: daysFromToday(-14),
      created_at: isoDaysAgo(14),
      items: [{ description: 'Classic Cotton Uniform Set', hsn: '620342', quantity: 500, unit: 'set', rate: 495, gstRate: 12, amount: 247500, total: 277200 }],
      tags: ['Demo']
    }
  ];

  const invoices = [
    {
      id: 'DM-INV-301',
      school_name: 'Sunrise Public Academy',
      district: 'Chennai',
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)',
      status: 'Paid',
      total_amount: 312000,
      paid_amount: 312000,
      outstanding_balance: 0,
      doc_date: daysFromToday(-22),
      due_date: daysFromToday(-7),
      created_at: isoDaysAgo(22),
      items: [{ description: 'Classic Cotton Uniform Set', hsn: '620342', quantity: 560, unit: 'set', rate: 495, gstRate: 12, amount: 277200, total: 310464 }],
      tags: ['Demo']
    },
    {
      id: 'DM-INV-302',
      school_name: 'Silverline Scholars School',
      district: 'Erode',
      canvasser_id: 905,
      canvasser_name: 'Vikram Iyer (Demo)',
      status: 'Partially Paid',
      total_amount: 268000,
      paid_amount: 150000,
      outstanding_balance: 118000,
      doc_date: daysFromToday(-15),
      due_date: daysFromToday(5),
      created_at: isoDaysAgo(15),
      items: [{ description: 'Ergonomic School Backpack', hsn: '420212', quantity: 600, unit: 'pcs', rate: 340, gstRate: 18, amount: 204000, total: 240720 }],
      tags: ['Demo']
    },
    {
      id: 'DM-INV-303',
      school_name: 'Oakwood Vidya Kendra',
      district: 'Madurai',
      canvasser_id: 904,
      canvasser_name: 'Meera Das (Demo)',
      status: 'Unpaid',
      total_amount: 185000,
      paid_amount: 0,
      outstanding_balance: 185000,
      doc_date: daysFromToday(-40),
      due_date: daysFromToday(-10),
      created_at: isoDaysAgo(40),
      items: [{ description: 'Combed Cotton School Socks', hsn: '611595', quantity: 2000, unit: 'pair', rate: 42, gstRate: 5, amount: 84000, total: 88200 }],
      tags: ['Demo']
    }
  ];

  const payments = [
    {
      id: 'DM-PAY-401',
      invoice_id: 'DM-INV-301',
      school_name: 'Sunrise Public Academy',
      amount: 312000,
      amount_paid: 312000,
      payment_mode: 'Bank Transfer',
      payment_type: 'Invoice Payment',
      reference_no: 'DEMO-NEFT-001',
      status: 'Completed',
      payment_date: daysFromToday(-16),
      recorded_at: isoDaysAgo(16),
      canvasser_id: 903,
      canvasser_name: 'Karthik Raj (Demo)'
    },
    {
      id: 'DM-PAY-402',
      invoice_id: 'DM-INV-302',
      school_name: 'Silverline Scholars School',
      amount: 150000,
      amount_paid: 150000,
      payment_mode: 'UPI / NEFT',
      payment_type: 'Invoice Payment',
      reference_no: 'DEMO-NEFT-002',
      status: 'Completed',
      payment_date: daysFromToday(-10),
      recorded_at: isoDaysAgo(10),
      canvasser_id: 905,
      canvasser_name: 'Vikram Iyer (Demo)'
    }
  ];

  const purchases = [
    {
      id: 'DM-PUR-501',
      invoice_number: 'SUMMIT-26-011',
      vendor_id: 'DEMO-VND-01',
      vendor_name: 'Summit Textiles (Demo)',
      expense_date: daysFromToday(-20),
      due_date: daysFromToday(10),
      amount: 145000,
      amount_paid: 90000,
      due_amount: 55000,
      status: 'Part Paid',
      tags: ['Demo', 'Fabric'],
      notes: 'Sample fabric purchase bill for demo preview.'
    }
  ];

  const payouts = [
    {
      id: 'DM-OUT-601',
      receipt_no: 'DM-OUT-601',
      vendor_id: 'DEMO-VND-01',
      vendor_name: 'Summit Textiles (Demo)',
      date: daysFromToday(-14),
      amount: 90000,
      type: 'Payout',
      status: 'Settled',
      payment_mode: 'Bank Transfer',
      reference_no: 'DEMO-PAYOUT-001',
      notes: 'Partial settlement for sample textile batch.'
    }
  ];

  const regularExpenses = [
    {
      id: 'DM-EXP-701',
      expense_date: daysFromToday(-3),
      category: 'Field Travel',
      employee_name: 'Karthik Raj (Demo)',
      petrol_amount: 1200,
      food_amount: 450,
      delivery_charges: 800,
      sampling_charges: 0,
      total_amount: 2450,
      notes: 'District field visit reimbursement (demo entry).',
      other_expenses: '[]',
      attachments: '[]'
    }
  ];

  const inventoryItems = [
    { id: 'DM-STK-01', name: 'Classic Cotton Uniform Set', sku: 'UNI-DEMO-01', category: 'Apparel', quantity: 420, reorder_level: 100, unit: 'set', unit_cost: 320, updated_at: isoDaysAgo(2) },
    { id: 'DM-STK-02', name: 'Combed Cotton School Socks', sku: 'SCK-DEMO-02', category: 'Hosiery', quantity: 1850, reorder_level: 300, unit: 'pair', unit_cost: 24, updated_at: isoDaysAgo(4) },
    { id: 'DM-STK-03', name: 'Canvas Sports Shoes', sku: 'SHO-DEMO-03', category: 'Footwear', quantity: 65, reorder_level: 120, unit: 'pair', unit_cost: 230, updated_at: isoDaysAgo(1) }
  ];

  const inventoryMovements = [
    { id: 1, item_id: 'DM-STK-01', item_name: 'Classic Cotton Uniform Set', type: 'IN', quantity: 500, reference: 'DM-PUR-501', actor_name: 'Priya Menon (Demo)', actor_role: 'admin', created_at: isoDaysAgo(12) },
    { id: 2, item_id: 'DM-STK-01', item_name: 'Classic Cotton Uniform Set', type: 'OUT', quantity: 80, reference: 'DM-INV-301', actor_name: 'Priya Menon (Demo)', actor_role: 'admin', created_at: isoDaysAgo(5) }
  ];

  const letterheads = [
    {
      id: 'DM-LH-01',
      ref_no: 'DEMO/LH/2026/001',
      letter_date: daysFromToday(-7),
      from_company: 'Demo Uniforms & Apparel Co.',
      from_address_line1: '100 Commerce Park',
      from_address_line2: 'Sample City - 600001',
      from_phone: '+91 90000 00000',
      from_email: 'hello@demo-company.example',
      to_name: 'The Principal, Sunrise Public Academy',
      to_address: '12 Lakeview Road, Chennai',
      subject: 'Annual School Uniform Supply Proposal',
      salutation: 'Respected Sir / Madam,',
      body: 'Thank you for meeting with our field team. This sample letterhead illustrates how proposals and formal correspondence appear inside the platform.',
      closing: 'Yours faithfully,',
      signatory_name: 'Authorized Signatory (Demo)',
      signatory_title: 'For DEMO UNIFORMS CO.',
      created_at: isoDaysAgo(7)
    }
  ];

  const pendingApprovals = [
    {
      id: 1,
      action_type: 'CREATE',
      requested_by_id: 902,
      requested_by_name: 'Priya Menon (Demo)',
      requested_by_role: 'admin',
      target_user_data: JSON.stringify({ name: 'Rohan Kulkarni (Demo)', username: 'rohan@cvs', role: 'cvs', role_title: 'Field Sales Executive' }),
      status: 'PENDING',
      created_at: isoDaysAgo(1)
    }
  ];

  const auditLogs = [
    { id: 1, actor_id: 903, actor_name: 'Karthik Raj (Demo)', actor_role: 'cvs', action: 'CREATE', visit_id: 1001, school_name: 'Sunrise Public Academy', changed_fields: JSON.stringify([{ field: 'Outcome', from: 'None', to: 'Order Won' }]), timestamp: isoDaysAgo(2) },
    { id: 2, actor_id: 902, actor_name: 'Priya Menon (Demo)', actor_role: 'admin', action: 'UPDATE', visit_id: 1004, school_name: 'Silverline Scholars School', changed_fields: JSON.stringify([{ field: 'Invoice Status', from: 'Unpaid', to: 'Partially Paid' }]), timestamp: isoDaysAgo(6) }
  ];

  const financialAuditLogs = [
    { id: 1, entity_type: 'invoice', entity_id: 'DM-INV-301', actor_name: 'Priya Menon (Demo)', action: 'PAYMENT_RECORDED', details: 'Recorded ₹3,12,000 payment (Demo)', created_at: isoDaysAgo(16) }
  ];

  return {
    users,
    masterSchools,
    products,
    visits,
    clients,
    vendors,
    quotations,
    proformaInvoices,
    invoices,
    payments,
    purchases,
    payouts,
    regularExpenses,
    inventoryItems,
    inventoryMovements,
    letterheads,
    pendingApprovals,
    myApprovals: pendingApprovals.slice(),
    auditLogs,
    financialAuditLogs
  };
}
