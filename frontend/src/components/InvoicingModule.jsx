import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip
} from 'recharts';
import { mockApi } from '../mockApi';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import AestheticSelect from './AestheticSelect';
import { cn } from '../lib/utils';
import {
  FileText,
  Receipt,
  CreditCard,
  TrendingUp,
  PlusCircle,
  Printer,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  Filter,
  DollarSign,
  ArrowRight,
  Plus,
  Minus,
  X,
  Eye,
  Edit2,
  Copy,
  Trash2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Download,
  Tag,
  BarChart3,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  AlertCircle,
  RefreshCw,
  ShoppingCart,
  ShoppingBag,
  Users,
  Building2,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  RotateCcw,
  Sparkles,
  CheckCheck,
  MoreVertical,
  MoreHorizontal,
  Send,
  MessageCircle,
  Bell,
  BellRing,
  Share2,
  FileSpreadsheet,
  PhoneCall,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  FilePlus2,
  FilePlus,
  FileMinus,
  XCircle,
  Truck,
  Archive,
  Link2,
  FileCheck,
  ArrowLeftRight
} from 'lucide-react';

// ── Refrens Navigation Section Icons (1:1 Exact Match to Refrens UI Screenshot) ─
function SalesInvoicesIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <line x1="12" y1="7.5" x2="12" y2="16.5" />
      <path d="M14 9.5a1.8 1.8 0 0 0-1.8-1.5c-1.1 0-1.7.7-1.7 1.6 0 1.5 3.5 1.2 3.5 3.1 0 1.1-.9 1.8-2 1.8a2 2 0 0 1-1.9-1.5" />
    </svg>
  );
}

function PurchasesExpensesIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" />
      <circle cx="9.5" cy="17" r="1.1" fill="currentColor" />
      <circle cx="15.5" cy="17" r="1.1" fill="currentColor" />
      <path d="M6.5 6.5h1.8l1.4 6.2h6.6l1.2-4.8H8.8" />
    </svg>
  );
}

// ── Quote Line Item Parser & Normalizer (Handles both Canvas and Refrens Data) ────
function parseQuoteItems(itemsField) {
  let parsed = [];
  try {
    if (Array.isArray(itemsField)) {
      parsed = itemsField;
    } else if (typeof itemsField === 'string') {
      parsed = JSON.parse(itemsField);
    }
  } catch {
    parsed = [];
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [
      {
        id: 'li-1',
        description: 'Annual Student Portal ERP & Maintenance License',
        hsnSac: '998313',
        qty: 1,
        unit: 'Nos',
        rate: 1000,
        discountPercent: 0,
        gstRate: 18,
        amount: 1180,
        size: 'Standard'
      }
    ];
  }
  return parsed.map((it, idx) => {
    const desc = it.description || it.name || it.product_name || `Item #${idx + 1}`;
    const hsn = it.hsnSac || it.hsn_sac || it.code || '6115';
    const qty = Number(it.qty ?? it.quantity ?? 1);
    const unit = it.unit || 'Nos';
    const rate = Number(it.rate ?? it.unit_price ?? it.price ?? 0);
    const discountPercent = Number(it.discountPercent ?? it.discount_percent ?? 0);
    const gstRate = Number(it.gstRate ?? it.gst_rate ?? it.tax_rate ?? 18);
    const baseAmount = qty * rate * (1 - discountPercent / 100);
    const total = Number(it.amount ?? it.total ?? (baseAmount * (1 + gstRate / 100)));
    const size = it.size || it.spec || '-';
    return {
      id: it.id || `li-${idx + 1}`,
      description: desc,
      hsnSac: hsn,
      qty,
      unit,
      rate,
      discountPercent,
      gstRate,
      amount: total,
      baseAmount,
      size
    };
  });
}

// ── Initial Mock Data for Purchases & Expenses Suite (Pre-Batch 6/7/8 Integration) ─
const INITIAL_VENDORS = [
  { id: 'VND-0001', name: 'ACTIVE FOOT MART', industry: 'Footwear & Uniforms', phone: '+91 98401 23456', email: 'sales@activefootmart.in', country: 'IN', currency: 'INR', status: 'Active', lastComm: 'Nov 16, 2026' },
  { id: 'VND-0002', name: 'EBI fashion', industry: 'socks manufacture', phone: '+91 91040 43036', email: 'care@refrens.com', country: 'IN', currency: 'INR', status: 'Active', lastComm: 'Feb 24, 2026' }
];

const INITIAL_PURCHASE_BILLS = [
  {
    id: 'A00001',
    invoiceNumber: 'INV-2026-902',
    vendorId: 'VND-0001',
    vendorName: 'ACTIVE FOOT MART',
    expenseDate: 'Nov 02, 2026',
    dueDate: 'Nov 17, 2026',
    paymentDate: 'Nov 16, 2026',
    amount: 49980.00,
    amountPaid: 25390.00,
    dueAmount: 24590.00,
    subtotal: 47600.00,
    taxTotal: 2380.00,
    taxName: 'GST',
    status: 'Part Paid',
    isOverdue: true,
    expenditureType: 'Regular',
    pettyExpenditure: 'No',
    acceptanceStatus: '-',
    emailStatus: 'Not Sent',
    reverseCharge: 'No',
    acknowledged: 'Yes',
    workflowName: '-',
    currentAssignee: '-',
    currentStage: '-',
    currentStatus: 'Pending',
    scannedDocuments: '-',
    tags: ['Footwear', 'Inventory'],
    notes: 'Refrens recreation sample bill with WOMENS and MENS shoes breakdown',
    groups: [
      {
        name: 'WOMENS',
        items: [
          { description: 'WOMENS SHOE', hsn: '6404', size: '5', gstRate: 5, quantity: 20, unit: 'PRS', rate: 280, amount: 5600.00, igst: 280.00, total: 5880.00 },
          { description: 'WOMENS SHOE', hsn: '6404', size: '6', gstRate: 5, quantity: 24, unit: 'PRS', rate: 280, amount: 6720.00, igst: 336.00, total: 7056.00 },
          { description: 'WOMENS SHOE', hsn: '6404', size: '7', gstRate: 5, quantity: 32, unit: 'PRS', rate: 280, amount: 8960.00, igst: 448.00, total: 9408.00 },
          { description: 'WOMENS SHOE', hsn: '6404', size: '8', gstRate: 5, quantity: 30, unit: 'PRS', rate: 280, amount: 8400.00, igst: 420.00, total: 8820.00 }
        ]
      },
      {
        name: 'MENS',
        items: [
          { description: 'MENS SHOE', hsn: '6404', size: '7', gstRate: 5, quantity: 4, unit: 'PRS', rate: 280, amount: 1120.00, igst: 56.00, total: 1176.00 },
          { description: 'MENS SHOE', hsn: '6404', size: '8', gstRate: 5, quantity: 9, unit: 'PRS', rate: 280, amount: 2520.00, igst: 126.00, total: 2646.00 },
          { description: 'MENS SHOE', hsn: '6404', size: '9', gstRate: 5, quantity: 19, unit: 'PRS', rate: 280, amount: 5320.00, igst: 266.00, total: 5586.00 },
          { description: 'MENS SHOE', hsn: '6404', size: '10', gstRate: 5, quantity: 23, unit: 'PRS', rate: 280, amount: 6440.00, igst: 322.00, total: 6762.00 },
          { description: 'MENS SHOE', hsn: '6404', size: '11', gstRate: 5, quantity: 9, unit: 'PRS', rate: 280, amount: 2520.00, igst: 126.00, total: 2646.00 }
        ]
      }
    ]
  },
  {
    id: 'A00002',
    invoiceNumber: 'EBI-2026-441',
    vendorId: 'VND-0002',
    vendorName: 'EBI fashion',
    expenseDate: 'Feb 18, 2026',
    dueDate: 'Mar 05, 2026',
    paymentDate: 'Feb 24, 2026',
    amount: 85004.72,
    amountPaid: 85004.72,
    dueAmount: 0.00,
    subtotal: 72037.90,
    taxTotal: 12966.82,
    taxName: 'GST',
    status: 'Paid',
    isOverdue: false,
    expenditureType: 'Regular',
    pettyExpenditure: 'No',
    acceptanceStatus: 'Accepted',
    emailStatus: 'Sent',
    reverseCharge: 'No',
    acknowledged: 'Yes',
    workflowName: '-',
    currentAssignee: '-',
    currentStage: '-',
    currentStatus: 'Approved',
    scannedDocuments: 'INV_EBI_441.pdf',
    tags: ['School Uniforms', 'Textiles'],
    notes: 'Complete standard uniform consignment for academic season',
    groups: [
      {
        name: 'PRIMARY UNIFORMS',
        items: [
          { description: 'Checked Cotton Shirts', hsn: '6205', size: '28', gstRate: 18, quantity: 150, unit: 'PCS', rate: 210, amount: 31500.00, igst: 5670.00, total: 37170.00 },
          { description: 'Navy Blue Skirts/Shorts', hsn: '6204', size: '26', gstRate: 18, quantity: 150, unit: 'PCS', rate: 190, amount: 28500.00, igst: 5130.00, total: 33630.00 }
        ]
      },
      {
        name: 'ACCESSORIES',
        items: [
          { description: 'Custom School Ties', hsn: '6215', size: 'Standard', gstRate: 18, quantity: 150, unit: 'PCS', rate: 45, amount: 6750.00, igst: 1215.00, total: 7965.00 },
          { description: 'Embroidered School Belt', hsn: '6217', size: '30', gstRate: 18, quantity: 150, unit: 'PCS', rate: 35.25, amount: 5287.90, igst: 951.82, total: 6239.72 }
        ]
      }
    ]
  },
  {
    id: 'A00003',
    invoiceNumber: 'AML-26-880',
    vendorId: 'VND-0003',
    vendorName: 'Arvind Mills Ltd',
    expenseDate: 'Oct 25, 2026',
    dueDate: 'Nov 20, 2026',
    paymentDate: 'Nov 10, 2026',
    amount: 124500.00,
    amountPaid: 95000.00,
    dueAmount: 29500.00,
    subtotal: 118571.43,
    taxTotal: 5928.57,
    taxName: 'GST',
    status: 'Part Paid',
    isOverdue: false,
    expenditureType: 'Regular',
    pettyExpenditure: 'No',
    acceptanceStatus: 'Accepted',
    emailStatus: 'Sent',
    reverseCharge: 'No',
    acknowledged: 'Yes',
    workflowName: '-',
    currentAssignee: '-',
    currentStage: '-',
    currentStatus: 'Pending',
    scannedDocuments: '-',
    tags: ['Raw Material', 'Fabric'],
    notes: 'Bulk fabric material roll delivery for tailoring division',
    groups: [
      {
        name: 'FABRICS',
        items: [
          { description: 'Poly-Cotton Shirting Fabric', hsn: '5208', size: 'MTR', gstRate: 5, quantity: 600, unit: 'MTR', rate: 115, amount: 69000.00, igst: 3450.00, total: 72450.00 },
          { description: 'Heavy Suiting Fabric Navy Blue', hsn: '5515', size: 'MTR', gstRate: 5, quantity: 300, unit: 'MTR', rate: 165.24, amount: 49571.43, igst: 2478.57, total: 52050.00 }
        ]
      }
    ]
  }
];

const INITIAL_PAYOUTS = [
  {
    id: 'A00002',
    receiptNo: 'A00002',
    date: 'Nov 16, 2026',
    vendorId: 'VND-0002',
    vendorName: 'ACTIVE FOOT MART',
    amount: 25390,
    type: 'Payout',
    status: 'Settled',
    paymentMode: 'Bank Transfer',
    referenceNo: 'AXIS-NEFT-99214481',
    emailVendor: 'Not Sent',
    taxName: 'GST',
    notes: 'Settlement payout against shoe inventory bill INV-2026-902',
    tags: ['Footwear', 'Batch-Settlement'],
    linkedPurchases: [
      {
        purchaseId: 'A00001',
        invoiceNumber: 'INV-2026-902',
        billDate: 'Nov 15, 2026',
        billAmount: 49980,
        allocatedAmount: 25390,
        remainingDue: 24590,
        billStatus: 'Part Paid'
      }
    ]
  },
  {
    id: 'A00001',
    receiptNo: 'A00001',
    date: 'Feb 24, 2026',
    vendorId: 'VND-0001',
    vendorName: 'EBI fashion',
    amount: 85004.72,
    type: 'Payout',
    status: 'Advance',
    paymentMode: 'NEFT',
    referenceNo: 'HDFC-NEFT-44109282',
    emailVendor: 'Not Sent',
    taxName: 'GST',
    notes: 'Advance payout disbursement for fabric and apparel run EBI-2026-081',
    tags: ['Advance', 'Fabric'],
    linkedPurchases: [
      {
        purchaseId: 'A00002',
        invoiceNumber: 'EBI-2026-081',
        billDate: 'Feb 23, 2026',
        billAmount: 85004.72,
        allocatedAmount: 85004.72,
        remainingDue: 0,
        billStatus: 'Paid'
      }
    ]
  }
];

// ── Dynamic Sub-Tabs Configuration per Refrens Specification (PDF Pages 16-18) ─────
const SUB_TABS_CONFIG = {
  quotes: [
    { id: 'overview', label: 'Overview' },
    { id: 'manage_clients', label: 'Manage Clients' },
    { id: 'active', label: 'Active' },
    { id: 'deleted', label: 'Deleted' },
    { id: 'tag_wise_report', label: 'Tag-wise Report' }
  ],
  proforma: [
    { id: 'overview', label: 'Overview' },
    { id: 'suggested', label: 'Suggested' },
    { id: 'manage_clients', label: 'Manage Clients' },
    { id: 'scanned_documents', label: 'Scanned Documents' },
    { id: 'online_payments', label: 'Online Payments' },
    { id: 'active', label: 'Active' },
    { id: 'recurring', label: 'Recurring' },
    { id: 'deleted', label: 'Deleted' },
    { id: 'client_report', label: 'Client Report' }
  ],
  invoices: [
    { id: 'overview', label: 'Overview' },
    { id: 'suggested', label: 'Suggested' },
    { id: 'manage_clients', label: 'Manage Clients' },
    { id: 'scanned_documents', label: 'Scanned Documents' },
    { id: 'online_payments', label: 'Online Payments' },
    { id: 'active', label: 'Active' },
    { id: 'recurring', label: 'Recurring' },
    { id: 'deleted', label: 'Deleted' },
    { id: 'client_report', label: 'Client Report' }
  ],
  payments: [
    { id: 'overview', label: 'Overview' },
    { id: 'active', label: 'Active' },
    { id: 'deleted', label: 'Deleted (New)' },
    { id: 'tag_wise_report', label: 'Tag-wise Report' }
  ],
  clients: [
    { id: 'overview', label: 'Overview' },
    { id: 'active', label: 'Active' },
    { id: 'archived', label: 'Archived' }
  ],
  vendors: [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'archived', label: 'Archived' },
    { id: 'vendor_report', label: 'Vendor Report' },
    { id: 'ageing_report', label: 'Vendor Ageing Report' },
    { id: 'outstanding_report', label: 'Vendor Outstanding Report' }
  ],
  purchases: [
    { id: 'overview', label: 'Overview' },
    { id: 'suggested', label: 'Suggested' },
    { id: 'manage_vendors', label: 'Manage Vendors' },
    { id: 'scanned_documents', label: 'Scanned Documents' },
    { id: 'active', label: 'Active' },
    { id: 'recurring', label: 'Recurring' },
    { id: 'deleted', label: 'Deleted' },
    { id: 'vendor_report', label: 'Vendor Report' },
    { id: 'tag_wise_report', label: 'Tag-wise Report' },
    { id: 'project_pnl', label: 'Project-wise P&L' }
  ],
  payouts: [
    { id: 'overview', label: 'Overview' },
    { id: 'active', label: 'Active' },
    { id: 'deleted', label: 'Deleted' }
  ]
};

// ── Refrens Style Interactive Financial Analytics Graph Component ───────────
function RefrensFinancialGraph({
  title,
  records,
  type,
  isOpen,
  onToggle,
  series1Label = 'Invoiced Amount',
  series2Label = 'Payment Received',
  series1Color = '#3B82F6',
  series2Color = '#10B981'
}) {
  const [frequency, setFrequency] = useState('Monthly'); // 'Monthly', 'Weekly', 'Quarterly', 'Daily'
  const [chartType, setChartType] = useState('Line Chart'); // 'Line Chart', 'Bar Chart', 'Scatter Plot'

  const chartData = useMemo(() => {
    if (!records || records.length === 0) return [];

    const items = records.map(r => {
      const rawDate = r.created_at || r.recorded_at || r.date || r.voucherDate || '';
      const d = new Date(rawDate);
      const validDate = isNaN(d.getTime()) ? new Date() : d;

      let s1 = 0;
      let s2 = 0;

      if (type === 'invoice') {
        s1 = Number(r.grand_total || 0);
        s2 = Number(r.paid_amount || (r.status === 'PAID' ? r.grand_total : 0));
      } else if (type === 'quote') {
        s1 = Number(r.grand_total || 0);
        s2 = ['Quotation Accepted', 'Accepted', 'Sent', 'Quotation Seen'].includes(r.status) ? Number(r.grand_total || 0) : 0;
      } else if (type === 'proforma') {
        s1 = Number(r.grand_total || 0);
        s2 = r.status === 'Paid' ? Number(r.grand_total || 0) : 0;
      } else if (type === 'payment') {
        s1 = Number(r.amount || 0);
        s2 = (r.notes && r.notes.includes('Cancelled')) ? 0 : Number(r.amount || 0);
      }

      return { date: validDate, s1, s2 };
    }).sort((a, b) => a.date - b.date);

    const buckets = new Map();

    items.forEach(item => {
      let key = '';
      let label = '';
      const y = item.date.getFullYear();
      const m = item.date.getMonth();
      const d = item.date.getDate();

      if (frequency === 'Monthly') {
        const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        key = `${y}-${String(m + 1).padStart(2, '0')}`;
        label = `${monthNames[m]} ${y}`;
      } else if (frequency === 'Weekly') {
        const startOfYear = new Date(y, 0, 1);
        const weekNum = Math.ceil((((item.date - startOfYear) / 86400000) + startOfYear.getDay() + 1) / 7);
        key = `${y}-W${weekNum}`;
        label = `W${weekNum} ${y}`;
      } else if (frequency === 'Quarterly') {
        const q = Math.floor(m / 3) + 1;
        key = `${y}-Q${q}`;
        label = `Q${q} ${y}`;
      } else if (frequency === 'Daily') {
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        label = `${d} ${monthNames[m]}`;
      }

      if (!buckets.has(key)) {
        buckets.set(key, { period: label, sortKey: key, series1: 0, series2: 0 });
      }
      const b = buckets.get(key);
      b.series1 += item.s1;
      b.series2 += item.s2;
    });

    return Array.from(buckets.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [records, type, frequency]);

  const formatYAxis = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(val % 100000 === 0 ? 0 : 1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  const frequencyOptions = [
    { id: 'Monthly', label: 'Monthly' },
    { id: 'Weekly', label: 'Weekly' },
    { id: 'Daily', label: 'Daily' },
    { id: 'Quarterly', label: 'Quarterly' }
  ];

  const chartTypeOptions = [
    { id: 'Line Chart', label: 'Line Chart' },
    { id: 'Bar Chart', label: 'Bar Chart' },
    { id: 'Scatter Plot', label: 'Scatter Plot' }
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
      <div className="bg-[#0f1118]/95 border border-white/20 p-3 rounded-2xl shadow-2xl text-xs space-y-1.5 z-50 backdrop-blur-2xl">
        <p className="font-black text-amber-300 pb-1 border-b border-white/10 uppercase tracking-wider font-mono">{label}</p>
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 font-mono">
            <span className="flex items-center gap-1.5" style={{ color: entry.color || entry.fill }}>
              <span className="w-2.5 h-2.5 rounded-full inline-block shadow-sm" style={{ backgroundColor: entry.color || entry.fill }} />
              <span className="font-bold">{entry.name}:</span>
            </span>
            <span className="font-black text-white">₹{Number(entry.value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl overflow-visible shadow-xl backdrop-blur-2xl transition-all relative">
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/25 to-transparent pointer-events-none" />

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 gap-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-3 text-left font-black text-sm text-white hover:text-amber-300 transition-colors cursor-pointer select-none"
        >
          <div className={cn(
            "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
            isOpen && "rotate-180 text-amber-400"
          )}>
            <ChevronDown className="w-4 h-4" />
          </div>
          <span className="tracking-tight">{title}</span>
        </button>

        {isOpen && (
          <div className="flex items-center gap-2.5 self-end sm:self-auto flex-wrap relative z-50">
            {/* Frequency Selector */}
            <div className="w-28 relative z-50">
              <AestheticSelect
                value={frequency}
                onChange={setFrequency}
                options={frequencyOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5"
              />
            </div>

            {/* Chart Type Selector */}
            <div className="w-32 relative z-50">
              <AestheticSelect
                value={chartType}
                onChange={setChartType}
                options={chartTypeOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5"
              />
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Chart Body */}
      {isOpen && (
        <div className="p-4 sm:p-5 pt-0 border-t border-white/[0.06] space-y-4">
          {chartData.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-xs">
              No financial entries recorded yet to plot graph.
            </div>
          ) : (
            <>
              <div className="w-full h-64 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'Bar Chart' ? (
                    <BarChart data={chartData} margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="period" stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <YAxis tickFormatter={formatYAxis} stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="series1" name={series1Label} fill={series1Color} radius={[6, 6, 0, 0]} maxBarSize={40} />
                      {series2Label && (
                        <Bar dataKey="series2" name={series2Label} fill={series2Color} radius={[6, 6, 0, 0]} maxBarSize={40} />
                      )}
                    </BarChart>
                  ) : chartType === 'Scatter Plot' ? (
                    <ScatterChart margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="period" stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <YAxis tickFormatter={formatYAxis} stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Scatter name={series1Label} data={chartData.map(d => ({ period: d.period, series1: d.series1, value: d.series1 }))} fill={series1Color} />
                      {series2Label && (
                        <Scatter name={series2Label} data={chartData.map(d => ({ period: d.period, series2: d.series2, value: d.series2 }))} fill={series2Color} />
                      )}
                    </ScatterChart>
                  ) : (
                    <LineChart data={chartData} margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="period" stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <YAxis tickFormatter={formatYAxis} stroke="#6B7280" tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 'bold' }} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Line
                        type="monotone"
                        dataKey="series1"
                        name={series1Label}
                        stroke={series1Color}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: series1Color, strokeWidth: 1, stroke: '#fff' }}
                        activeDot={{ r: 6 }}
                      />
                      {series2Label && (
                        <Line
                          type="monotone"
                          dataKey="series2"
                          name={series2Label}
                          stroke={series2Color}
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: series2Color, strokeWidth: 1, stroke: '#fff' }}
                          activeDot={{ r: 6 }}
                        />
                      )}
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>

              {/* Timeline Scrollbar/Brush Indicator as in Refrens screenshot */}
              <div className="w-full h-2.5 rounded-full bg-purple-500/15 border border-purple-500/25 flex items-center justify-between px-1">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
              </div>

              {/* Bottom Custom Legend matching Refrens */}
              <div className="flex items-center justify-center gap-6 pt-1 text-xs font-bold">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: series1Color }} />
                  <span className="text-gray-300">{series1Label}</span>
                </div>
                {series2Label && (
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: series2Color }} />
                    <span className="text-gray-300">{series2Label}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Indian Number to Words Helper ─────────────────────────────────────────────
function numberToWordsIndian(num) {
  const n = Math.round(Number(num) || 0);
  if (n <= 0) return 'Zero Rupees Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(val) {
    if (val < 20) return ones[val];
    const unit = val % 10;
    return tens[Math.floor(val / 10)] + (unit ? ' ' + ones[unit] : '');
  }

  function convertThreeDigits(val) {
    const hundred = Math.floor(val / 100);
    const rest = val % 100;
    let res = '';
    if (hundred > 0) res += ones[hundred] + ' Hundred';
    if (rest > 0) res += (res ? ' ' : '') + convertTwoDigits(rest);
    return res;
  }

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const remainder = n % 1000;

  const parts = [];
  if (crore > 0) parts.push(convertThreeDigits(crore) + ' Crore');
  if (lakh > 0) parts.push(convertTwoDigits(lakh) + ' Lakh');
  if (thousand > 0) parts.push(convertTwoDigits(thousand) + ' Thousand');
  if (remainder > 0) parts.push(convertThreeDigits(remainder));

  return (parts.join(' ') + ' Rupees Only').trim();
}

const PAY_MODE_OPTIONS = [
  { value: 'Bank Transfer (NEFT)', label: 'Bank Transfer / NEFT / RTGS' },
  { value: 'UPI (GPay / PhonePe)', label: 'UPI (GPay / PhonePe)' },
  { value: 'Cheque', label: 'Cheque' },
  { value: 'Cash', label: 'Cash' },
];

export default function InvoicingModule({ currentUser }) {
  // Tabs: 'quotes' | 'proforma' | 'invoices' | 'payments' | 'clients' | 'vendors' | 'purchases' | 'payouts'
  const [activeTab, setActiveTab] = useState('quotes');
  const [stats, setStats] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [proformaInvoices, setProformaInvoices] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Navigation State (Sales & Invoices + Purchases & Expenses)
  const [salesExpanded, setSalesExpanded] = useState(true);
  const [purchasesExpanded, setPurchasesExpanded] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState('overview');

  // Refrens Filter Bar Dropdown State (PDF Pages 16-18)
  const [filterClientVendor, setFilterClientVendor] = useState('All');
  const [filterContact, setFilterContact] = useState('All');
  const [filterDateRange, setFilterDateRange] = useState('All');
  const [filterExpenditureType, setFilterExpenditureType] = useState('All');
  const [filterAcknowledgement, setFilterAcknowledgement] = useState('All');

  // ── Batch 3: Clients & Prospects CRM State (PDF Pages 1-4) ──────────────
  const [clients, setClients] = useState([]);
  const [viewClientDrawerData, setViewClientDrawerData] = useState(null);
  const [clientDrawerTab, setClientDrawerTab] = useState('details'); // 'details' | 'contacts' | 'invoices'
  const [clientTaxAccordionOpen, setClientTaxAccordionOpen] = useState(true);
  const [clientAddressAccordionOpen, setClientAddressAccordionOpen] = useState(true);
  const [clientShippingAccordionOpen, setClientShippingAccordionOpen] = useState(false);
  const [clientCustomAccordionOpen, setClientCustomAccordionOpen] = useState(false);
  const [clientAttachmentsAccordionOpen, setClientAttachmentsAccordionOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [clientTypeFilter, setClientTypeFilter] = useState('All');
  const [clientStatusFilter, setClientStatusFilter] = useState('All');
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [selectedClientIds, setSelectedClientIds] = useState(new Set());
  const [activeActionMenuClientId, setActiveActionMenuClientId] = useState(null);
  const [clientFormData, setClientFormData] = useState({
    name: '',
    client_type: 'Prospect',
    industry: 'Education',
    phone: '',
    email: '',
    contact_person: '',
    designation: 'Principal',
    gstin: '',
    pan: '',
    gst_state: '33 - Tamil Nadu',
    address_street: '',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '',
    shipping_address: '',
    notes: ''
  });

  // ── Batch 6: Vendors & Suppliers State (PDF Pages 11-13) ──────────────────
  const [vendors, setVendors] = useState([]);
  const [viewVendorDrawerData, setViewVendorDrawerData] = useState(null);
  const [vendorDrawerTab, setVendorDrawerTab] = useState('details'); // 'details' | 'contacts' | 'purchases'
  const [vendorTaxAccordionOpen, setVendorTaxAccordionOpen] = useState(true);
  const [vendorCustomAccordionOpen, setVendorCustomAccordionOpen] = useState(false);
  const [vendorAddressAccordionOpen, setVendorAddressAccordionOpen] = useState(true);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [vendorStatusFilter, setVendorStatusFilter] = useState('All');
  const [vendorSearchTerm, setVendorSearchTerm] = useState('');
  const [selectedVendorIds, setSelectedVendorIds] = useState(new Set());
  const [activeActionMenuVendorId, setActiveActionMenuVendorId] = useState(null);
  const [vendorFormData, setVendorFormData] = useState({
    name: '',
    industry: 'Manufacturing & Textiles',
    phone: '',
    email: '',
    contact_person: '',
    designation: 'Commercial Manager',
    gstin: '',
    pan: '',
    gst_state: '33 - Tamil Nadu',
    client_type: 'REG',
    address_street: '',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '',
    notes: ''
  });

  // Computed Clients Directory from Database Invoices & Quotations
  const computedClients = useMemo(() => {
    const map = new Map();
    (invoices || []).forEach((inv) => {
      if (!inv.school_name) return;
      if (!map.has(inv.school_name)) {
        map.set(inv.school_name, {
          id: `CLT-${String(map.size + 1).padStart(4, '0')}`,
          name: inv.school_name,
          type: 'Client',
          client_type: 'Client',
          industry: 'Education',
          phone: inv.phone || '-',
          email: inv.contact_person ? `${inv.contact_person.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.in` : 'accounts@institution.in',
          country: 'IN',
          currency: 'INR',
          status: 'Active',
          trust_score: 96,
          lastComm: inv.created_at ? new Date(inv.created_at).toLocaleDateString('en-IN', { month: 'short', day: '2-digit', year: 'numeric' }) : 'Recent',
          totalInvoiced: 0,
          totalPaid: 0,
          invoicesCount: 0
        });
      }
      const c = map.get(inv.school_name);
      c.totalInvoiced += Number(inv.grand_total || 0);
      c.totalPaid += Number(inv.paid_amount || (inv.status === 'PAID' ? inv.grand_total : 0));
      c.invoicesCount += 1;
    });

    (quotations || []).forEach((q) => {
      if (!q.school_name) return;
      if (!map.has(q.school_name)) {
        map.set(q.school_name, {
          id: `CLT-${String(map.size + 1).padStart(4, '0')}`,
          name: q.school_name,
          type: 'Prospect',
          client_type: 'Prospect',
          industry: 'Education',
          phone: q.phone || '-',
          email: q.contact_person ? `${q.contact_person.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.in` : 'info@prospect.edu.in',
          country: 'IN',
          currency: 'INR',
          status: 'Active',
          trust_score: 94,
          lastComm: q.created_at ? new Date(q.created_at).toLocaleDateString('en-IN', { month: 'short', day: '2-digit', year: 'numeric' }) : 'Recent',
          totalInvoiced: 0,
          totalPaid: 0,
          invoicesCount: 0
        });
      }
    });

    return Array.from(map.values());
  }, [invoices, quotations]);

  // Combined Active Clients List (API First with In-Memory Fallback)
  const displayClients = useMemo(() => {
    if (clients && clients.length > 0) return clients;
    return computedClients;
  }, [clients, computedClients]);

  const filteredClients = useMemo(() => {
    return displayClients.filter(cl => {
      const cType = cl.client_type || cl.type || 'Prospect';
      if (clientTypeFilter !== 'All' && cType !== clientTypeFilter) return false;
      const cStatus = cl.status || 'Active';
      if (clientStatusFilter !== 'All' && cStatus !== clientStatusFilter) return false;
      if (clientSearchTerm.trim()) {
        const q = clientSearchTerm.toLowerCase();
        const matchName = (cl.name || '').toLowerCase().includes(q);
        const matchPhone = (cl.phone || '').toLowerCase().includes(q);
        const matchEmail = (cl.email || '').toLowerCase().includes(q);
        const matchContact = (cl.contact_person || '').toLowerCase().includes(q);
        const matchCity = (cl.city || '').toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchEmail && !matchContact && !matchCity) return false;
      }
      return true;
    });
  }, [displayClients, clientTypeFilter, clientStatusFilter, clientSearchTerm]);

  // ── Computed Vendors Directory (Batch 6 Purchases Suite) ──────────────────
  const displayVendors = useMemo(() => {
    if (vendors && vendors.length > 0) return vendors;
    return INITIAL_VENDORS;
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    return displayVendors.filter(v => {
      if (activeSubTab === 'active' && v.status !== 'Active') return false;
      if (activeSubTab === 'archived' && v.status !== 'Archived') return false;
      if (vendorStatusFilter !== 'All' && v.status !== vendorStatusFilter) return false;

      if (vendorSearchTerm.trim()) {
        const q = vendorSearchTerm.toLowerCase();
        const matchName = (v.name || '').toLowerCase().includes(q);
        const matchPhone = (v.phone || '').toLowerCase().includes(q);
        const matchEmail = (v.email || '').toLowerCase().includes(q);
        const matchContact = (v.contact_person || '').toLowerCase().includes(q);
        const matchIndustry = (v.industry || '').toLowerCase().includes(q);
        const matchCity = (v.city || '').toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchEmail && !matchContact && !matchIndustry && !matchCity) return false;
      }
      return true;
    });
  }, [displayVendors, activeSubTab, vendorStatusFilter, vendorSearchTerm]);

  // ── Computed Purchases Directory & Grouped Items (Batch 7 Purchases Suite) ─
  const displayPurchases = useMemo(() => {
    if (purchases && purchases.length > 0) {
      return purchases.map(b => {
        let groups = [];
        try {
          groups = typeof b.groups === 'string' ? JSON.parse(b.groups || '[]') : (b.groups || []);
        } catch (e) {
          groups = [];
        }
        let tags = [];
        try {
          tags = typeof b.tags === 'string' ? JSON.parse(b.tags || '[]') : (b.tags || []);
        } catch (e) {
          tags = [];
        }

        const amt = Number(b.amount || 0);
        const paid = Number(b.amount_paid ?? b.amountPaid ?? 0);
        const due = b.due_amount !== undefined ? Number(b.due_amount) : Math.max(0, amt - paid);

        return {
          id: b.id,
          invoiceNumber: b.invoice_number || b.invoiceNumber || '-',
          vendorId: b.vendor_id || b.vendorId || '',
          vendorName: b.vendor_name || b.vendorName || 'Supplier',
          expenseDate: b.expense_date || b.expenseDate || '-',
          dueDate: b.due_date || b.dueDate || '-',
          paymentDate: b.payment_date || b.paymentDate || '-',
          amount: amt,
          amountPaid: paid,
          dueAmount: due,
          subtotal: Number(b.subtotal || amt),
          taxTotal: Number(b.tax_total ?? b.taxTotal ?? 0),
          taxName: b.tax_name || b.taxName || 'GST',
          status: b.status || (due === 0 ? 'Paid' : paid > 0 ? 'Part Paid' : 'Pending'),
          isOverdue: Boolean(b.isOverdue || (b.status === 'Overdue') || (b.status === 'Part Paid' && b.due_date && new Date(b.due_date) < new Date())),
          expenditureType: b.expenditure_type || b.expenditureType || 'Regular',
          pettyExpenditure: b.petty_expenditure || b.pettyExpenditure || 'No',
          acceptanceStatus: b.acceptance_status || b.acceptanceStatus || '-',
          emailStatus: b.email_status || b.emailStatus || 'Not Sent',
          reverseCharge: b.reverse_charge || b.reverseCharge || 'No',
          acknowledged: b.acknowledged || 'Yes',
          workflowName: b.workflow_name || b.workflowName || '-',
          currentAssignee: b.current_assignee || b.currentAssignee || '-',
          currentStage: b.current_stage || b.currentStage || '-',
          currentStatus: b.current_status || b.currentStatus || 'Pending',
          scannedDocuments: b.scanned_documents || b.scannedDocuments || '-',
          tags,
          groups,
          notes: b.notes || ''
        };
      });
    }
    return INITIAL_PURCHASE_BILLS;
  }, [purchases]);

  const filteredPurchases = useMemo(() => {
    return displayPurchases.filter(pb => {
      // Sub-tabs filtering (Overview, Suggested, Manage Vendors, Scanned Documents, Active, Recurring, Deleted, Vendor Report, Tag-wise Report, Project-wise P&L)
      if (activeSubTab === 'active' && (pb.status === 'Deleted' || pb.status === 'Archived')) return false;
      if (activeSubTab === 'deleted' && pb.status !== 'Deleted') return false;
      if (activeSubTab === 'scanned_documents' && (!pb.scannedDocuments || pb.scannedDocuments === '-')) return false;
      if (activeSubTab === 'recurring' && pb.expenditureType !== 'Recurring') return false;

      // Status dropdown filter
      if (statusFilter !== 'All') {
        if (statusFilter === 'Overdue') {
          if (!pb.isOverdue && pb.status !== 'Overdue') return false;
        } else if (pb.status !== statusFilter) {
          return false;
        }
      }

      // Vendor filter
      if (filterClientVendor !== 'All' && pb.vendorName !== filterClientVendor) {
        return false;
      }

      // Expenditure Type filter
      if (purchaseExpenditureTypeFilter !== 'All' && pb.expenditureType !== purchaseExpenditureTypeFilter) {
        return false;
      }

      // Acknowledgement Status filter
      if (purchaseAcknowledgementFilter !== 'All' && pb.acknowledged !== purchaseAcknowledgementFilter) {
        return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const id = (pb.id || '').toLowerCase();
        const vendor = (pb.vendorName || '').toLowerCase();
        const invNum = (pb.invoiceNumber || '').toLowerCase();
        const tags = Array.isArray(pb.tags) ? pb.tags.join(' ').toLowerCase() : '';
        if (!id.includes(term) && !vendor.includes(term) && !invNum.includes(term) && !tags.includes(term)) {
          return false;
        }
      }

      return true;
    });
  }, [displayPurchases, activeSubTab, statusFilter, filterClientVendor, purchaseExpenditureTypeFilter, purchaseAcknowledgementFilter, searchTerm]);

  const purchaseMetrics = useMemo(() => {
    const totalAmount = displayPurchases.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const totalPaid = displayPurchases.reduce((acc, p) => acc + (Number(p.amountPaid) || 0), 0);
    const totalDue = displayPurchases.reduce((acc, p) => acc + (Number(p.dueAmount) || 0), 0);
    const totalOverdue = displayPurchases.filter(p => p.isOverdue || p.status === 'Overdue').reduce((acc, p) => acc + (Number(p.dueAmount || p.amount) || 0), 0);

    return {
      totalAmount,
      totalPaid,
      totalDue,
      totalOverdue,
      count: displayPurchases.length
    };
  }, [displayPurchases]);

  // ── Computed Payout Receipts Directory (Batch 8 Refrens Payouts Suite) ────
  const displayPayouts = useMemo(() => {
    if (payouts && payouts.length > 0) {
      return payouts.map(p => {
        let linkedPurchases = [];
        try {
          linkedPurchases = typeof p.linked_purchases === 'string' ? JSON.parse(p.linked_purchases || '[]') : (p.linked_purchases || []);
        } catch (e) {
          linkedPurchases = [];
        }
        let tags = [];
        try {
          tags = typeof p.tags === 'string' ? JSON.parse(p.tags || '[]') : (p.tags || []);
        } catch (e) {
          tags = [];
        }
        return {
          id: p.id,
          receiptNo: p.receipt_no || p.id,
          date: p.date,
          vendorId: p.vendor_id,
          vendorName: p.vendor_name,
          amount: Number(p.amount) || 0,
          type: p.type || 'Payout',
          status: p.status || 'Settled',
          paymentMode: p.payment_mode || 'Bank Transfer',
          referenceNo: p.reference_no || '-',
          emailVendor: p.email_status || 'Not Sent',
          taxName: p.tax_name || 'GST',
          notes: p.notes || '',
          tags,
          linkedPurchases
        };
      });
    }
    return INITIAL_PAYOUTS;
  }, [payouts]);

  const filteredPayouts = useMemo(() => {
    return displayPayouts.filter(po => {
      // Sub-tabs filtering: Overview, Active, Deleted
      if (activeSubTab === 'active' && (po.status === 'Cancelled' || po.status === 'Deleted')) return false;
      if (activeSubTab === 'deleted' && po.status !== 'Cancelled' && po.status !== 'Deleted') return false;

      // Status dropdown filter
      if (statusFilter !== 'All' && po.status !== statusFilter) return false;

      // Vendor filter
      if (filterClientVendor !== 'All' && po.vendorName !== filterClientVendor && po.vendorId !== filterClientVendor) {
        return false;
      }

      // Search term
      if (searchTerm && searchTerm.trim() !== '') {
        const q = searchTerm.toLowerCase();
        const match =
          (po.receiptNo && po.receiptNo.toLowerCase().includes(q)) ||
          (po.vendorName && po.vendorName.toLowerCase().includes(q)) ||
          (po.referenceNo && po.referenceNo.toLowerCase().includes(q)) ||
          (po.status && po.status.toLowerCase().includes(q)) ||
          (po.amount && po.amount.toString().includes(q));
        if (!match) return false;
      }

      return true;
    });
  }, [displayPayouts, activeSubTab, statusFilter, filterClientVendor, searchTerm]);

  const payoutMetrics = useMemo(() => {
    const totalAmount = displayPayouts.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const settledAmount = displayPayouts.filter(p => p.status === 'Settled').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const advanceAmount = displayPayouts.filter(p => p.status === 'Advance').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const cancelledAmount = displayPayouts.filter(p => p.status === 'Cancelled' || p.status === 'Deleted').reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

    return {
      totalAmount,
      settledAmount,
      advanceAmount,
      cancelledAmount,
      totalCount: displayPayouts.length,
      settledCount: displayPayouts.filter(p => p.status === 'Settled').length,
      advanceCount: displayPayouts.filter(p => p.status === 'Advance').length
    };
  }, [displayPayouts]);

  const toggleSelectAllPayouts = () => {
    if (selectedPayoutIds.size === filteredPayouts.length && filteredPayouts.length > 0) {
      setSelectedPayoutIds(new Set());
    } else {
      setSelectedPayoutIds(new Set(filteredPayouts.map(p => p.id)));
    }
  };

  const handleOpenAddPayout = () => {
    setEditingPayout(null);
    setPayoutFormData({
      receipt_no: '',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      vendor_name: displayVendors[0]?.name || 'ACTIVE FOOT MART',
      vendor_id: displayVendors[0]?.id || 'VND-0002',
      amount: '',
      type: 'Payout',
      status: 'Settled',
      payment_mode: 'Bank Transfer',
      reference_no: `UTR-${Date.now().toString().slice(-8)}`,
      email_status: 'Not Sent',
      tax_name: 'GST',
      notes: '',
      tags: ['Settlement'],
      linked_purchases: []
    });
    setPayoutModalOpen(true);
  };

  const handleOpenEditPayout = (po) => {
    setEditingPayout(po);
    setPayoutFormData({
      receipt_no: po.receiptNo || po.id,
      date: po.date || '',
      vendor_name: po.vendorName || '',
      vendor_id: po.vendorId || '',
      amount: po.amount || '',
      type: po.type || 'Payout',
      status: po.status || 'Settled',
      payment_mode: po.paymentMode || 'Bank Transfer',
      reference_no: po.referenceNo || '',
      email_status: po.emailVendor || 'Not Sent',
      tax_name: po.taxName || 'GST',
      notes: po.notes || '',
      tags: po.tags || ['Settlement'],
      linked_purchases: po.linkedPurchases || []
    });
    setPayoutModalOpen(true);
  };

  const handleSavePayout = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!payoutFormData.vendor_name || !payoutFormData.amount) {
      showToast('Vendor name and amount are required');
      return;
    }

    try {
      const payload = {
        receipt_no: payoutFormData.receipt_no,
        date: payoutFormData.date,
        vendor_name: payoutFormData.vendor_name,
        vendor_id: payoutFormData.vendor_id,
        amount: Number(payoutFormData.amount),
        type: payoutFormData.type || 'Payout',
        status: payoutFormData.status || 'Settled',
        payment_mode: payoutFormData.payment_mode || 'Bank Transfer',
        reference_no: payoutFormData.reference_no || '-',
        email_status: payoutFormData.email_status || 'Not Sent',
        tax_name: payoutFormData.tax_name || 'GST',
        notes: payoutFormData.notes || '',
        tags: payoutFormData.tags || [],
        linked_purchases: payoutFormData.linked_purchases || []
      };

      if (editingPayout) {
        const updated = await mockApi.updatePayout(editingPayout.id, payload);
        setPayouts(prev => prev.map(p => p.id === editingPayout.id ? { ...p, ...updated } : p));
        showToast(`Payout receipt #${editingPayout.receiptNo || editingPayout.id} updated successfully.`);
      } else {
        const created = await mockApi.addPayout(payload);
        setPayouts(prev => [created, ...prev]);
        showToast(`New payout receipt #${created.receipt_no || created.id} recorded successfully.`);
      }
      setPayoutModalOpen(false);
      await loadAllFinancialData(true);
    } catch (err) {
      showToast(err.message || 'Failed to save payout receipt');
    }
  };

  const handleMarkSettledPayout = async (po) => {
    try {
      await mockApi.updatePayout(po.id, { status: 'Settled' });
      setPayouts(prev => prev.map(p => p.id === po.id ? { ...p, status: 'Settled' } : p));
      showToast(`Payout receipt #${po.receiptNo} marked as Settled.`);
    } catch (err) {
      showToast(err.message || 'Failed to update payout status');
    }
  };

  const handleDeletePayout = async (po) => {
    try {
      await mockApi.deletePayout(po.id, false);
      setPayouts(prev => prev.map(p => p.id === po.id ? { ...p, status: 'Cancelled' } : p));
      showToast(`Payout receipt #${po.receiptNo} cancelled.`);
      if (quickPreviewPayout?.id === po.id) setQuickPreviewPayout(null);
    } catch (err) {
      showToast(err.message || 'Failed to delete payout receipt');
    }
  };

  const handleSendEmailPayout = async (po) => {
    try {
      await mockApi.updatePayout(po.id, { email_status: 'Sent' });
      setPayouts(prev => prev.map(p => p.id === po.id ? { ...p, email_status: 'Sent', emailVendor: 'Sent' } : p));
      showToast(`Payout receipt voucher emailed to ${po.vendorName}.`);
    } catch (err) {
      showToast(err.message || 'Failed to dispatch email');
    }
  };

  const handleExportPayoutsCSV = () => {
    const targets = selectedPayoutIds.size > 0
      ? filteredPayouts.filter(p => selectedPayoutIds.has(p.id))
      : filteredPayouts;

    if (targets.length === 0) {
      showToast('No payout receipts to export.');
      return;
    }

    const headers = ['Receipt No', 'Date', 'Vendor Name', 'Amount (INR)', 'Type', 'Status', 'Payment Mode', 'Reference No', 'Email Vendor', 'Tax Name', 'Notes'];
    const rows = targets.map(p => [
      `"${p.receiptNo}"`,
      `"${p.date}"`,
      `"${p.vendorName}"`,
      p.amount,
      p.type,
      p.status,
      `"${p.paymentMode}"`,
      `"${p.referenceNo}"`,
      p.emailVendor,
      p.taxName,
      `"${p.notes || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Payout_Receipts_Refrens_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${targets.length} payout receipts to CSV.`);
  };

  const toggleSelectAllPurchases = () => {
    if (selectedPurchaseIds.size === filteredPurchases.length) {
      setSelectedPurchaseIds(new Set());
    } else {
      setSelectedPurchaseIds(new Set(filteredPurchases.map(p => p.id)));
    }
  };

  const toggleExpandAllPurchases = () => {
    if (expandedPurchaseIds.size === filteredPurchases.length) {
      setExpandedPurchaseIds(new Set());
    } else {
      setExpandedPurchaseIds(new Set(filteredPurchases.map(p => p.id)));
    }
  };

  const handleOpenAddPurchase = () => {
    setEditingPurchase(null);
    setPurchaseFormData({
      vendor_name: displayVendors[0]?.name || 'ACTIVE FOOT MART',
      vendor_id: displayVendors[0]?.id || 'VND-0001',
      invoice_number: `INV-2026-${Math.floor(100 + Math.random() * 900)}`,
      expense_date: new Date().toISOString().split('T')[0],
      due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      payment_date: '',
      status: 'Part Paid',
      expenditure_type: 'Regular',
      petty_expenditure: 'No',
      reverse_charge: 'No',
      acknowledged: 'Yes',
      notes: '',
      tags: ['Footwear', 'Inventory'],
      amount_paid: 0,
      groups: [
        {
          name: 'WOMENS',
          items: [
            { description: 'WOMENS SHOE', hsn: '6404', size: '6', gstRate: 5, quantity: 24, unit: 'PRS', rate: 280 }
          ]
        },
        {
          name: 'MENS',
          items: [
            { description: 'MENS SHOE', hsn: '6404', size: '8', gstRate: 5, quantity: 9, unit: 'PRS', rate: 280 }
          ]
        }
      ]
    });
    setPurchaseModalOpen(true);
  };

  const handleOpenEditPurchase = (pb) => {
    setEditingPurchase(pb);
    setPurchaseFormData({
      vendor_name: pb.vendorName || pb.vendor_name || '',
      vendor_id: pb.vendorId || pb.vendor_id || '',
      invoice_number: pb.invoiceNumber || pb.invoice_number || '',
      expense_date: pb.expenseDate || pb.expense_date || '',
      due_date: pb.dueDate || pb.due_date || '',
      payment_date: pb.paymentDate || pb.payment_date || '',
      status: pb.status || 'Part Paid',
      expenditure_type: pb.expenditureType || pb.expenditure_type || 'Regular',
      petty_expenditure: pb.pettyExpenditure || pb.petty_expenditure || 'No',
      reverse_charge: pb.reverseCharge || pb.reverse_charge || 'No',
      acknowledged: pb.acknowledged || 'Yes',
      notes: pb.notes || '',
      tags: Array.isArray(pb.tags) ? pb.tags : [],
      amount_paid: pb.amountPaid ?? pb.amount_paid ?? 0,
      groups: Array.isArray(pb.groups) && pb.groups.length > 0 ? pb.groups : [
        {
          name: 'ITEMS',
          items: [
            { description: 'Supplies Item', hsn: '6404', size: 'Standard', gstRate: 5, quantity: 10, unit: 'PRS', rate: 280 }
          ]
        }
      ]
    });
    setPurchaseModalOpen(true);
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    try {
      let subtotal = 0;
      let taxTotal = 0;
      (purchaseFormData.groups || []).forEach(g => {
        (g.items || []).forEach(it => {
          const qty = Number(it.quantity) || 0;
          const rate = Number(it.rate) || 0;
          const gst = Number(it.gstRate) || 0;
          const itemAmount = qty * rate;
          const itemTax = itemAmount * (gst / 100);
          subtotal += itemAmount;
          taxTotal += itemTax;
        });
      });
      const grandTotal = subtotal + taxTotal;
      const paid = Number(purchaseFormData.amount_paid) || 0;
      const due = Math.max(0, grandTotal - paid);
      const computedStatus = due === 0 ? 'Paid' : paid > 0 ? 'Part Paid' : 'Pending';

      const payload = {
        ...purchaseFormData,
        amount: grandTotal,
        amount_paid: paid,
        due_amount: due,
        subtotal,
        tax_total: taxTotal,
        status: purchaseFormData.status || computedStatus
      };

      if (editingPurchase) {
        const updated = await mockApi.updatePurchase(editingPurchase.id, payload);
        setPurchases(prev => prev.map(p => p.id === editingPurchase.id ? { ...p, ...updated } : p));
        showToast(`Purchase bill #${editingPurchase.id} updated successfully.`);
      } else {
        const created = await mockApi.addPurchase(payload);
        setPurchases(prev => [created, ...prev]);
        showToast(`New purchase bill #${created.id} recorded successfully.`);
      }
      setPurchaseModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Failed to save purchase bill');
    }
  };

  const handleMarkPaidPurchase = async (pb) => {
    try {
      const payload = {
        amount_paid: pb.amount,
        due_amount: 0,
        status: 'Paid',
        payment_date: new Date().toISOString().split('T')[0]
      };
      await mockApi.updatePurchase(pb.id, payload);
      setPurchases(prev => prev.map(p => p.id === pb.id ? { ...p, ...payload } : p));
      showToast(`Purchase bill #${pb.id} marked as fully Paid.`);
    } catch (err) {
      showToast(err.message || 'Failed to update payment status');
    }
  };

  const handleDeletePurchase = async (pb) => {
    try {
      await mockApi.deletePurchase(pb.id, false);
      setPurchases(prev => prev.map(p => p.id === pb.id ? { ...p, status: 'Deleted' } : p));
      showToast(`Purchase bill #${pb.id} marked as deleted.`);
      if (quickPreviewPurchase?.id === pb.id) setQuickPreviewPurchase(null);
    } catch (err) {
      showToast(err.message || 'Failed to delete purchase bill');
    }
  };

  const handleDuplicatePurchase = async (pb) => {
    try {
      const payload = {
        ...pb,
        id: undefined,
        invoice_number: `${pb.invoiceNumber || 'INV'}-COPY`,
        expense_date: new Date().toISOString().split('T')[0],
        status: 'Part Paid',
        amount_paid: 0,
        due_amount: pb.amount
      };
      const created = await mockApi.addPurchase(payload);
      setPurchases(prev => [created, ...prev]);
      showToast(`Duplicated purchase bill created as #${created.id}.`);
    } catch (err) {
      showToast(err.message || 'Failed to duplicate purchase bill');
    }
  };

  const handleExportPurchasesCSV = () => {
    const targets = selectedPurchaseIds.size > 0
      ? filteredPurchases.filter(p => selectedPurchaseIds.has(p.id))
      : filteredPurchases;

    if (targets.length === 0) {
      showToast('No purchase bills to export.');
      return;
    }

    const headers = ['ID', 'Expense Date', 'Invoice #', 'Vendor', 'Amount (INR)', 'Paid (INR)', 'Due (INR)', 'Status', 'Payment Date', 'Expenditure Type', 'Reverse Charge', 'Groups'];
    const rows = targets.map(p => [
      p.id,
      p.expenseDate,
      `"${p.invoiceNumber}"`,
      `"${p.vendorName}"`,
      p.amount,
      p.amountPaid,
      p.dueAmount,
      p.status,
      p.paymentDate,
      p.expenditureType,
      p.reverseCharge,
      `"${p.groups.map(g => g.name).join(', ')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Purchases_Refrens_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${targets.length} purchase bills to CSV.`);
  };

  const toggleSelectVendor = (id) => {
    setSelectedVendorIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVendors = () => {
    if (selectedVendorIds.size === filteredVendors.length && filteredVendors.length > 0) {
      setSelectedVendorIds(new Set());
    } else {
      setSelectedVendorIds(new Set(filteredVendors.map(v => v.id)));
    }
  };

  const handleOpenAddVendor = () => {
    setEditingVendor(null);
    setVendorFormData({
      name: '',
      industry: 'Manufacturing & Textiles',
      phone: '',
      email: '',
      contact_person: '',
      designation: 'Commercial Manager',
      gstin: '',
      pan: '',
      gst_state: '33 - Tamil Nadu',
      client_type: 'REG',
      address_street: '',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pincode: '',
      notes: ''
    });
    setVendorModalOpen(true);
  };

  const handleOpenEditVendor = (v) => {
    setEditingVendor(v);
    setVendorFormData({
      name: v.name || '',
      industry: v.industry || 'Manufacturing & Textiles',
      phone: v.phone || '',
      email: v.email || '',
      contact_person: v.contact_person || '',
      designation: v.designation || 'Commercial Manager',
      gstin: v.gstin || '',
      pan: v.pan || '',
      gst_state: v.gst_state || '33 - Tamil Nadu',
      client_type: v.client_type || 'REG',
      address_street: v.address_street || '',
      city: v.city || 'Coimbatore',
      state: v.state || 'Tamil Nadu',
      pincode: v.pincode || '',
      notes: v.notes || ''
    });
    setVendorModalOpen(true);
  };

  const handleSaveVendor = async (e) => {
    e.preventDefault();
    try {
      if (editingVendor) {
        const updated = await mockApi.updateVendor(editingVendor.id, vendorFormData);
        setVendors(prev => prev.map(v => (v.id === editingVendor.id ? { ...v, ...updated } : v)));
        showToast(`Vendor profile for "${vendorFormData.name}" updated successfully.`);
      } else {
        const created = await mockApi.addVendor(vendorFormData);
        setVendors(prev => [created, ...prev]);
        showToast(`New vendor "${vendorFormData.name}" created successfully.`);
      }
      setVendorModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Failed to save vendor');
    }
  };

  const handleToggleArchiveVendor = async (v) => {
    try {
      const newStatus = v.status === 'Active' ? 'Archived' : 'Active';
      await mockApi.updateVendor(v.id, { status: newStatus });
      setVendors(prev => prev.map(item => item.id === v.id ? { ...item, status: newStatus } : item));
      showToast(`Vendor "${v.name}" marked as ${newStatus}.`);
    } catch (err) {
      showToast(err.message || 'Failed to update vendor status');
    }
  };

  const handleDeleteVendor = async (v) => {
    try {
      await mockApi.deleteVendor(v.id, true);
      setVendors(prev => prev.filter(item => item.id !== v.id));
      showToast(`Vendor "${v.name}" removed successfully.`);
      if (viewVendorDrawerData?.id === v.id) setViewVendorDrawerData(null);
    } catch (err) {
      showToast(err.message || 'Failed to delete vendor');
    }
  };

  const handleOpenVendorDrawer = (v) => {
    setViewVendorDrawerData(v);
    setVendorDrawerTab('details');
  };

  // Expanded row IDs for line items
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [expandAll, setExpandAll] = useState(false);

  // Batch 2: Refrens Quotations Module State
  const [selectedQuoteIds, setSelectedQuoteIds] = useState(new Set());
  const [quickPreviewQuote, setQuickPreviewQuote] = useState(null);
  const [quickPreviewDocType, setQuickPreviewDocType] = useState('quote'); // 'quote' | 'proforma' | 'invoice'
  const [activeActionMenuQuoteId, setActiveActionMenuQuoteId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Batch 4: Proforma & Tax Invoices Enhancement State (PDF Pages 6-10)
  const [selectedProformaIds, setSelectedProformaIds] = useState(new Set());
  const [activeActionMenuProformaId, setActiveActionMenuProformaId] = useState(null);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState(new Set());
  const [activeActionMenuInvoiceId, setActiveActionMenuInvoiceId] = useState(null);
  const [showInvoiceSummary, setShowInvoiceSummary] = useState(true);

  // Batch 5: Payment Receipts (Sales Inward) State (PDF Pages 10-11 & 18)
  const [selectedPaymentIds, setSelectedPaymentIds] = useState(new Set());
  const [activeActionMenuPaymentId, setActiveActionMenuPaymentId] = useState(null);
  const [showPaymentSummary, setShowPaymentSummary] = useState(true);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3500);
  };

  const toggleSelectQuote = (id) => {
    setSelectedQuoteIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectProforma = (id) => {
    setSelectedProformaIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectInvoice = (id) => {
    setSelectedInvoiceIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPayment = (id) => {
    setSelectedPaymentIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ── Batch 7: Purchases & Expenses Register & Grouped Items State (PDF Pages 13-16) ──
  const [purchases, setPurchases] = useState([]);
  const [selectedPurchaseIds, setSelectedPurchaseIds] = useState(new Set());
  const [expandedPurchaseIds, setExpandedPurchaseIds] = useState(new Set());
  const [activeActionMenuPurchaseId, setActiveActionMenuPurchaseId] = useState(null);
  const [quickPreviewPurchase, setQuickPreviewPurchase] = useState(null);
  const [showPurchaseSummary, setShowPurchaseSummary] = useState(true);
  const [showPurchaseGraph, setShowPurchaseGraph] = useState(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [purchaseExpenditureTypeFilter, setPurchaseExpenditureTypeFilter] = useState('All');
  const [purchaseAcknowledgementFilter, setPurchaseAcknowledgementFilter] = useState('All');
  const [purchaseFormData, setPurchaseFormData] = useState({
    vendor_name: '',
    vendor_id: '',
    invoice_number: '',
    expense_date: new Date().toISOString().split('T')[0],
    due_date: '',
    payment_date: '',
    status: 'Part Paid',
    expenditure_type: 'Regular',
    petty_expenditure: 'No',
    reverse_charge: 'No',
    acknowledged: 'Yes',
    notes: '',
    tags: ['Footwear', 'Inventory'],
    amount_paid: 0,
    groups: [
      {
        name: 'WOMENS',
        items: [
          { description: 'WOMENS SHOE', hsn: '6404', size: '6', gstRate: 5, quantity: 24, unit: 'PRS', rate: 280 }
        ]
      },
      {
        name: 'MENS',
        items: [
          { description: 'MENS SHOE', hsn: '6404', size: '8', gstRate: 5, quantity: 9, unit: 'PRS', rate: 280 }
        ]
      }
    ]
  });

  const toggleSelectPurchase = (id) => {
    setSelectedPurchaseIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpandPurchase = (id) => {
    setExpandedPurchaseIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ── Batch 8: Payout Receipts & Reconciliation State (PDF Pages 15-16) ──────
  const [payouts, setPayouts] = useState([]);
  const [selectedPayoutIds, setSelectedPayoutIds] = useState(new Set());
  const [expandedPayoutIds, setExpandedPayoutIds] = useState(new Set());
  const [activeActionMenuPayoutId, setActiveActionMenuPayoutId] = useState(null);
  const [quickPreviewPayout, setQuickPreviewPayout] = useState(null);
  const [showPayoutSummary, setShowPayoutSummary] = useState(true);
  const [showPayoutGraph, setShowPayoutGraph] = useState(false);
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [editingPayout, setEditingPayout] = useState(null);
  const [payoutFormData, setPayoutFormData] = useState({
    receipt_no: '',
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    vendor_name: '',
    vendor_id: '',
    amount: '',
    type: 'Payout',
    status: 'Settled',
    payment_mode: 'Bank Transfer',
    reference_no: '',
    email_status: 'Not Sent',
    tax_name: 'GST',
    notes: '',
    tags: ['Settlement'],
    linked_purchases: []
  });

  const toggleSelectPayout = (id) => {
    setSelectedPayoutIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpandPayout = (id) => {
    setExpandedPayoutIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Collapsible cards for all sections
  const [showQuoteGraph, setShowQuoteGraph] = useState(true);
  const [showProformaSummary, setShowProformaSummary] = useState(true);
  const [showProformaGraph, setShowProformaGraph] = useState(true);
  const [showInvoiceGraph, setShowInvoiceGraph] = useState(true);
  const [showPaymentGraph, setShowPaymentGraph] = useState(true);

  // Filters & Search & Sort
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortField, setSortField] = useState('date'); // 'date' | 'id' | 'subtotal' | 'grand_total' | 'balance'
  const [sortDirection, setSortDirection] = useState('desc'); // 'asc' | 'desc'

  // Modal controls
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docModalType, setDocModalType] = useState('quote'); // 'quote' | 'proforma' | 'invoice'
  const [docModalMode, setDocModalMode] = useState('view'); // 'view' | 'create' | 'edit'
  const [selectedDoc, setSelectedDoc] = useState(null);

  // Payment Recording Modal State
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoiceForPay, setSelectedInvoiceForPay] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState('Bank Transfer (NEFT)');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState(null);

  // Payment Receipt Viewer State
  const [viewingReceipt, setViewingReceipt] = useState(null);

  // Create menu popover state
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef(null);

  // Delete Confirmation Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Tag editing popover
  const [tagInputDocId, setTagInputDocId] = useState(null);
  const [tagInputValue, setTagInputValue] = useState('');

  // Invoice options for Payment Recording dropdown
  const invoiceOptions = useMemo(() => {
    return (invoices || []).map(inv => {
      const bal = Number(inv.outstanding_balance ?? 0);
      const isUnpaid = bal > 0;
      return {
        value: String(inv.id),
        label: `${inv.id} — ${inv.school_name} (${isUnpaid ? `₹${bal.toLocaleString('en-IN')} Due` : 'Fully Paid'})`,
        isUnpaid
      };
    }).sort((a, b) => (b.isUnpaid ? 1 : 0) - (a.isUnpaid ? 1 : 0));
  }, [invoices]);

  const unpaidInvoicesCount = useMemo(() => {
    return (invoices || []).filter(i => Number(i.outstanding_balance || 0) > 0).length;
  }, [invoices]);

  // Close create menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target)) {
        setCreateMenuOpen(false);
      }
    };
    if (createMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [createMenuOpen]);

  // Lock body scroll when modals are open & handle Escape key
  useEffect(() => {
    if (payModalOpen || deleteModalOpen || viewingReceipt) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          setPayModalOpen(false);
          setDeleteModalOpen(false);
          setViewingReceipt(null);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = orig;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [payModalOpen, deleteModalOpen, viewingReceipt]);

  useEffect(() => {
    loadAllFinancialData();
  }, [currentUser]);

  const loadAllFinancialData = async (force = false) => {
    setLoading(true);
    try {
      const uId = currentUser?.id;
      const role = currentUser?.role;
      const [statsData, quotesData, proformaData, invsData, paysData, clientsData, vendorsData, purchasesData, payoutsData] = await Promise.all([
        mockApi.getCFOAnalytics({ forceRefresh: force }).catch(() => null),
        mockApi.getQuotations({ forceRefresh: force }),
        mockApi.getProformaInvoices({ forceRefresh: force }),
        mockApi.getInvoices({ forceRefresh: force }),
        mockApi.getPayments({ forceRefresh: force }),
        mockApi.getClients({ forceRefresh: force }).catch(() => []),
        mockApi.getVendors({ forceRefresh: force }).catch(() => []),
        mockApi.getPurchases({ forceRefresh: force }).catch(() => []),
        mockApi.getPayouts({ forceRefresh: force }).catch(() => [])
      ]);

      setStats(statsData?.summary || { totalInvoiced: 0, totalCollected: 0, totalOutstanding: 0 });
      setQuotations(quotesData || []);
      setProformaInvoices(proformaData || []);
      setInvoices(invsData || []);
      setPayments(paysData || []);
      setClients(clientsData || []);
      setVendors(vendorsData || []);
      setPurchases(purchasesData || []);
      setPayouts(payoutsData || []);
    } catch (e) {
      console.error("Failed loading invoicing suite data", e);
    } finally {
      setLoading(false);
    }
  };

  const toggleRowExpand = (id) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleExpandAll = () => {
    if (expandAll) {
      setExpandedRows(new Set());
      setExpandAll(false);
    } else {
      let allIds = [];
      if (activeTab === 'quotes') allIds = quotations.map(q => q.id);
      else if (activeTab === 'proforma') allIds = proformaInvoices.map(p => p.id);
      else if (activeTab === 'invoices') allIds = invoices.map(i => i.id);
      else allIds = payments.map(p => p.id);
      setExpandedRows(new Set(allIds));
      setExpandAll(true);
    }
  };

  const formatINR = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Document Modal Triggers
  const handleCreateDocument = (type) => {
    setSelectedDoc(null);
    if (type === 'payment' || type === 'payments' || type === 'receipt') {
      handleOpenPayModal(null);
      return;
    }
    const normalized = (type === 'quote' || type === 'quotes' || type === 'quotation') ? 'quote' :
      (type === 'proforma' || type === 'proforma_invoice') ? 'proforma' : 'invoice';
    setDocModalType(normalized);
    setDocModalMode('create');
    setDocModalOpen(true);
  };

  const handleViewDoc = (doc, type) => {
    setSelectedDoc(doc);
    setDocModalType(type);
    setDocModalMode('view');
    setDocModalOpen(true);
  };

  const handleEditDoc = (doc, type) => {
    setSelectedDoc(doc);
    setDocModalType(type);
    setDocModalMode('edit');
    setDocModalOpen(true);
  };

  const handleDuplicateDoc = async (doc, type) => {
    try {
      const copyPayload = {
        ...doc,
        id: undefined, // auto-generates next contiguous ID
        created_at: new Date().toISOString()
      };
      if (type === 'quote') await mockApi.addQuotation(copyPayload, currentUser?.id, currentUser?.name);
      else if (type === 'proforma') await mockApi.addProformaInvoice(copyPayload, currentUser?.id, currentUser?.name);
      else await mockApi.addInvoice(copyPayload, currentUser?.id, currentUser?.name);
      await loadAllFinancialData();
    } catch (err) {
      alert("Failed to duplicate document: " + err.message);
    }
  };

  const handleConvertToInvoice = (sourceDoc, fromType) => {
    setSelectedDoc({
      ...sourceDoc,
      id: undefined, // Will receive new next sequential invoice number
      quotation_id: fromType === 'quote' ? sourceDoc.id : (sourceDoc.quotation_id || undefined),
      proforma_id: fromType === 'proforma' ? sourceDoc.id : undefined,
      doc_type: 'Tax Invoice'
    });
    setDocModalType('invoice');
    setDocModalMode('create');
    setDocModalOpen(true);
  };

  const handleConvertToProforma = (sourceDoc) => {
    setSelectedDoc({
      ...sourceDoc,
      id: undefined,
      quotation_id: sourceDoc.id,
      doc_type: 'Proforma Invoice'
    });
    setDocModalType('proforma');
    setDocModalMode('create');
    setDocModalOpen(true);
  };

  // Payment Recording
  const handleOpenPayModal = (inv = null) => {
    setSelectedInvoiceForPay(inv);
    setPayAmount(inv ? (inv.outstanding_balance ?? inv.pending_balance ?? '') : '');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayMode('Bank Transfer (NEFT)');
    setPayRef('');
    setPayNotes('');
    setPayError(null);
    setPayModalOpen(true);
  };

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedInvoiceForPay) {
      setPayError("Please select a Tax Invoice to record payment against.");
      return;
    }
    if (!payAmount || Number(payAmount) <= 0) {
      setPayError("Please enter a valid payment amount greater than zero.");
      return;
    }

    setPaySubmitting(true);
    setPayError(null);
    try {
      await mockApi.recordPayment(selectedInvoiceForPay.id, {
        amount: Number(payAmount),
        payment_method: payMode,
        reference_number: payRef,
        notes: payNotes,
        date: payDate ? new Date(payDate).toISOString() : new Date().toISOString()
      });
      setPayModalOpen(false);
      setSelectedInvoiceForPay(null);
      await loadAllFinancialData(true);
      setActiveTab('payments');
    } catch (err) {
      setPayError(err.message || "Failed to record payment");
    } finally {
      setPaySubmitting(false);
    }
  };

  // Delete Handlers with Gapless Auto-Resequencing
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setDeleting(true);
    try {
      if (itemToDelete.type === 'quote') {
        await mockApi.deleteQuotation(itemToDelete.id);
      } else if (itemToDelete.type === 'proforma') {
        await mockApi.deleteProformaInvoice(itemToDelete.id);
      } else if (itemToDelete.type === 'invoice') {
        await mockApi.deleteInvoice(itemToDelete.id);
      } else if (itemToDelete.type === 'payment') {
        await mockApi.deletePayment(itemToDelete.id);
      }
      setDeleteModalOpen(false);
      setItemToDelete(null);
      await loadAllFinancialData();
    } catch (err) {
      alert("Failed to delete: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  // Quick Tag Management
  const handleAddTag = async (doc, type) => {
    if (!tagInputValue.trim()) return;
    const currentTags = doc.tags || [];
    const newTag = tagInputValue.trim();
    if (currentTags.includes(newTag)) {
      setTagInputDocId(null);
      setTagInputValue('');
      return;
    }
    const updatedTags = [...currentTags, newTag];
    try {
      if (type === 'quote') await mockApi.updateQuotation(doc.id, { tags: updatedTags });
      else if (type === 'proforma') await mockApi.updateProformaInvoice(doc.id, { tags: updatedTags });
      else if (type === 'invoice') await mockApi.updateInvoice(doc.id, { tags: updatedTags });
      else if (type === 'payment') await mockApi.updatePayment(doc.id, { tags: updatedTags });
      await loadAllFinancialData();
    } catch (e) {
      console.error("Failed to add tag:", e);
    } finally {
      setTagInputDocId(null);
      setTagInputValue('');
    }
  };

  const handleRemoveTag = async (doc, type, tagToRemove) => {
    const currentTags = doc.tags || [];
    const updatedTags = currentTags.filter(t => t !== tagToRemove);
    try {
      if (type === 'quote') await mockApi.updateQuotation(doc.id, { tags: updatedTags });
      else if (type === 'proforma') await mockApi.updateProformaInvoice(doc.id, { tags: updatedTags });
      else if (type === 'invoice') await mockApi.updateInvoice(doc.id, { tags: updatedTags });
      else if (type === 'payment') await mockApi.updatePayment(doc.id, { tags: updatedTags });
      await loadAllFinancialData();
    } catch (e) {
      console.error("Failed to remove tag:", e);
    }
  };

  // ── Batch 3: Client & Prospect Action Handlers (PDF Pages 1-4) ────────────
  const handleOpenAddClient = () => {
    setEditingClient(null);
    setClientFormData({
      name: '',
      client_type: 'Prospect',
      industry: 'Education',
      phone: '',
      email: '',
      contact_person: '',
      designation: 'Principal',
      gstin: '',
      pan: '',
      gst_state: '33 - Tamil Nadu',
      address_street: '',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '',
      shipping_address: '',
      notes: ''
    });
    setClientModalOpen(true);
  };

  const handleOpenEditClient = (cl) => {
    setEditingClient(cl);
    setClientFormData({
      name: cl.name || '',
      client_type: cl.client_type || cl.type || 'Prospect',
      industry: cl.industry || 'Education',
      phone: cl.phone || '',
      email: cl.email || '',
      contact_person: cl.contact_person || '',
      designation: cl.designation || 'Principal',
      gstin: cl.gstin || '',
      pan: cl.pan || '',
      gst_state: cl.gst_state || '33 - Tamil Nadu',
      address_street: cl.address_street || '',
      city: cl.city || 'Chennai',
      state: cl.state || 'Tamil Nadu',
      pincode: cl.pincode || '',
      shipping_address: cl.shipping_address || '',
      notes: cl.notes || ''
    });
    setClientModalOpen(true);
  };

  const handleSaveClient = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!clientFormData.name.trim()) {
      showToast('Client or institution name is required');
      return;
    }
    try {
      if (editingClient) {
        await mockApi.updateClient(editingClient.id, clientFormData);
        showToast(`Client "${clientFormData.name}" updated successfully.`);
      } else {
        await mockApi.addClient(clientFormData);
        showToast(`Client "${clientFormData.name}" added to CRM.`);
      }
      setClientModalOpen(false);
      setEditingClient(null);
      await loadAllFinancialData(true);
    } catch (err) {
      console.error('Failed to save client:', err);
      showToast('Error saving client profile. Check network or server.');
    }
  };

  const handleArchiveClient = async (cl) => {
    const nextStatus = cl.status === 'Archived' ? 'Active' : 'Archived';
    try {
      await mockApi.updateClient(cl.id, { status: nextStatus });
      showToast(`Client "${cl.name}" marked as ${nextStatus}.`);
      await loadAllFinancialData(true);
    } catch (err) {
      console.error('Failed to update client status:', err);
      showToast('Error updating status.');
    }
  };

  const handleDeleteClient = async (cl) => {
    if (!window.confirm(`Permanently remove client "${cl.name}" from CRM directory?`)) return;
    try {
      await mockApi.deleteClient(cl.id);
      showToast(`Client "${cl.name}" deleted.`);
      if (viewClientDrawerData?.id === cl.id) {
        setViewClientDrawerData(null);
      }
      await loadAllFinancialData(true);
    } catch (err) {
      console.error('Failed to delete client:', err);
      showToast('Error deleting client.');
    }
  };

  const handleOpenClientDrawer = async (cl) => {
    try {
      const full = await mockApi.getClientById(cl.id);
      if (full) {
        setViewClientDrawerData(full);
      } else {
        const linkedInvs = invoices.filter(i => i.school_name === cl.name);
        const linkedQuotes = quotations.filter(q => q.school_name === cl.name);
        setViewClientDrawerData({
          ...cl,
          invoices: linkedInvs,
          quotations: linkedQuotes,
          totalInvoiced: linkedInvs.reduce((s, i) => s + (Number(i.grand_total) || 0), 0),
          totalPaid: linkedInvs.reduce((s, i) => s + (Number(i.paid_amount) || (i.status === 'PAID' ? i.grand_total : 0)), 0),
          outstandingBalance: linkedInvs.reduce((s, i) => s + (Number(i.outstanding_balance) || 0), 0)
        });
      }
    } catch (err) {
      console.error('Error fetching client details:', err);
      setViewClientDrawerData(cl);
    }
    setClientDrawerTab('details');
  };

  const toggleSelectClient = (id) => {
    setSelectedClientIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllClients = () => {
    if (selectedClientIds.size === filteredClients.length) {
      setSelectedClientIds(new Set());
    } else {
      setSelectedClientIds(new Set(filteredClients.map(c => c.id)));
    }
  };

  // Sorting comparator
  const sortComparator = (a, b) => {
    let result = 0;
    if (sortField === 'date') {
      const dateA = new Date(a.created_at || a.recorded_at || a.date || 0).getTime();
      const dateB = new Date(b.created_at || b.recorded_at || b.date || 0).getTime();
      result = dateA - dateB;
    } else if (sortField === 'id') {
      const idA = (a.id || '').toString();
      const idB = (b.id || '').toString();
      result = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    } else if (sortField === 'subtotal') {
      const subA = Number(a.subtotal != null ? a.subtotal : (a.grand_total ? a.grand_total * 0.95 : (a.amount || 0))) || 0;
      const subB = Number(b.subtotal != null ? b.subtotal : (b.grand_total ? b.grand_total * 0.95 : (b.amount || 0))) || 0;
      result = subA - subB;
    } else if (sortField === 'grand_total') {
      const totalA = Number(a.grand_total != null ? a.grand_total : a.amount) || 0;
      const totalB = Number(b.grand_total != null ? b.grand_total : b.amount) || 0;
      result = totalA - totalB;
    } else if (sortField === 'balance') {
      const balA = Number(a.outstanding_balance) || 0;
      const balB = Number(b.outstanding_balance) || 0;
      result = balA - balB;
    }
    return sortDirection === 'desc' ? -result : result;
  };

  // Toggle sort helper
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Batch 2: Refrens Quotation KPIs (PDF Pages 4 & 17)
  const quoteKPIs = useMemo(() => {
    const totalVal = quotations.reduce((acc, q) => acc + Number(q.grand_total || 0), 0);
    const sentCount = quotations.filter(q => {
      const s = (q.status || '').toLowerCase();
      return s.includes('sent') || s.includes('seen') || s.includes('accept') || s.includes('invoice');
    }).length;
    const seenCount = quotations.filter(q => (q.status || '').toLowerCase().includes('seen')).length;
    const acceptedCount = quotations.filter(q => (q.status || '').toLowerCase().includes('accept')).length;
    return { totalVal, sentCount, seenCount, acceptedCount };
  }, [quotations]);

  const toggleSelectAllQuotes = () => {
    if (selectedQuoteIds.size === filteredQuotes.length && filteredQuotes.length > 0) {
      setSelectedQuoteIds(new Set());
    } else {
      setSelectedQuoteIds(new Set(filteredQuotes.map(q => q.id)));
    }
  };

  const toggleSelectAllProforma = () => {
    if (selectedProformaIds.size === filteredProforma.length && filteredProforma.length > 0) {
      setSelectedProformaIds(new Set());
    } else {
      setSelectedProformaIds(new Set(filteredProforma.map(p => p.id)));
    }
  };

  const toggleSelectAllInvoices = () => {
    if (selectedInvoiceIds.size === filteredInvoices.length && filteredInvoices.length > 0) {
      setSelectedInvoiceIds(new Set());
    } else {
      setSelectedInvoiceIds(new Set(filteredInvoices.map(i => i.id)));
    }
  };

  const toggleSelectAllPayments = () => {
    if (selectedPaymentIds.size === filteredPayments.length && filteredPayments.length > 0) {
      setSelectedPaymentIds(new Set());
    } else {
      setSelectedPaymentIds(new Set(filteredPayments.map(p => p.id)));
    }
  };

  // Filtered & Sorted lists
  const filteredQuotes = quotations.filter(q => {
    const matchesSearch = !searchTerm ||
      q.school_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.district?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (q.tags || []).some(t => t.toLowerCase().includes(searchTerm.toLowerCase()));
    if (!matchesSearch) return false;

    if (filterClientVendor !== 'All' && q.school_name !== filterClientVendor) return false;
    if (filterContact !== 'All' && q.contact_person !== filterContact) return false;

    if (statusFilter !== 'All') {
      const qStat = (q.status || 'Draft').toLowerCase();
      if (!qStat.includes(statusFilter.toLowerCase())) return false;
    }

    if (activeSubTab === 'deleted') {
      return (q.status || '').toLowerCase().includes('delete') || (q.status || '').toLowerCase().includes('archive');
    }
    if (activeSubTab === 'active') {
      return !(q.status || '').toLowerCase().includes('delete') && !(q.status || '').toLowerCase().includes('archive');
    }

    return true;
  }).sort(sortComparator);

  const filteredProforma = proformaInvoices.filter(p => {
    const matchesSearch = !searchTerm ||
      p.school_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.district?.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'All') return true;
    return p.status?.toLowerCase() === statusFilter.toLowerCase();
  }).sort(sortComparator);

  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = !searchTerm ||
      inv.school_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.district?.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'All') return true;
    if (statusFilter === 'Overdue') {
      return inv.payment_status !== 'Fully Paid' && inv.status !== 'Paid' && inv.due_date && new Date(inv.due_date) < new Date();
    }
    return (inv.payment_status || inv.status)?.toLowerCase() === statusFilter.toLowerCase();
  }).sort(sortComparator);

  const filteredPayments = payments.filter(p => {
    const matchesSearch = !searchTerm ||
      p.school_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.reference_number?.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'All') return true;
    return (p.status || 'Received').toLowerCase() === statusFilter.toLowerCase();
  }).sort(sortComparator);

  // Status options per tab
  const currentStatusOptions = useMemo(() => {
    if (activeTab === 'quotes') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Draft', label: 'Draft' },
        { id: 'Quotation Sent', label: 'Quotation Sent' },
        { id: 'Quotation Seen', label: 'Quotation Seen' },
        { id: 'Quotation Accepted', label: 'Accepted' },
        { id: 'Pending', label: 'Pending' }
      ];
    } else if (activeTab === 'proforma') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Draft', label: 'Draft' },
        { id: 'Pending', label: 'Pending' },
        { id: 'Paid', label: 'Paid' },
        { id: 'Overdue', label: 'Overdue' }
      ];
    } else if (activeTab === 'invoices') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Unpaid', label: 'Unpaid' },
        { id: 'Partially Paid', label: 'Partially Paid' },
        { id: 'Fully Paid', label: 'Fully Paid' },
        { id: 'Overdue', label: 'Overdue' }
      ];
    } else if (activeTab === 'payments') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Received', label: 'Received' },
        { id: 'Cleared', label: 'Cleared' },
        { id: 'Pending Clearance', label: 'Pending Clearance' },
        { id: 'Draft', label: 'Draft' },
        { id: 'Bounced', label: 'Bounced' }
      ];
    } else if (activeTab === 'clients' || activeTab === 'vendors') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Active', label: 'Active' },
        { id: 'Archived', label: 'Archived' },
        { id: 'Churned', label: 'Churned' }
      ];
    } else if (activeTab === 'purchases') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Paid', label: 'Paid' },
        { id: 'Part Paid', label: 'Part Paid' },
        { id: 'Overdue', label: 'Overdue' }
      ];
    } else if (activeTab === 'payouts') {
      return [
        { id: 'All', label: 'All Statuses' },
        { id: 'Settled', label: 'Settled' },
        { id: 'Advance', label: 'Advance' }
      ];
    }
    return [
      { id: 'All', label: 'All Statuses' }
    ];
  }, [activeTab]);

  const sortFieldOptions = useMemo(() => {
    const list = [
      { id: 'date', label: 'Date' },
      { id: 'id', label: activeTab === 'quotes' ? 'Quote #' : activeTab === 'proforma' ? 'Proforma #' : activeTab === 'invoices' ? 'Invoice #' : 'Receipt #' },
      { id: 'subtotal', label: 'Sub Total' },
      { id: 'grand_total', label: activeTab === 'payments' ? 'Amount Paid' : 'Grand Total' }
    ];
    if (activeTab === 'invoices') {
      list.push({ id: 'balance', label: 'Balance Due' });
    }
    return list;
  }, [activeTab]);

  // Calculate Proforma Summary metrics
  const proformaTotal = proformaInvoices.reduce((s, p) => s + (Number(p.grand_total) || 0), 0);
  const proformaPaid = proformaInvoices.filter(p => p.status === 'Paid').reduce((s, p) => s + (Number(p.grand_total) || 0), 0);
  const proformaOverdue = proformaInvoices.filter(p => p.status === 'Overdue').reduce((s, p) => s + (Number(p.grand_total) || 0), 0);
  const proformaPending = proformaTotal - proformaPaid;

  // Batch 4: Calculate Tax Invoice Summary & KPIs (PDF Pages 8 & 17)
  const invoiceTotal = useMemo(() => invoices.reduce((s, i) => s + (Number(i.grand_total) || 0), 0), [invoices]);
  const invoicePaid = useMemo(() => invoices.reduce((s, i) => s + (Number(i.paid_amount) || (i.status === 'Paid' || i.payment_status === 'Fully Paid' ? Number(i.grand_total) || 0 : 0)), 0), [invoices]);
  const invoiceOutstanding = useMemo(() => invoices.reduce((s, i) => s + (Number(i.outstanding_balance) || 0), 0), [invoices]);
  const invoiceOverdue = useMemo(() => {
    return invoices.filter(i => {
      return i.payment_status !== 'Fully Paid' && i.status !== 'Paid' && i.due_date && new Date(i.due_date) < new Date();
    }).reduce((s, i) => s + (Number(i.outstanding_balance) || Number(i.grand_total) || 0), 0);
  }, [invoices]);

  // Batch 5: Payment Receipts Summary & KPIs (PDF Pages 10-11 & 18)
  const paymentsTotal = useMemo(() => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const paymentsSettled = useMemo(() => payments.filter(p => !p.status || p.status === 'Settled' || p.status === 'Received' || p.status === 'Cleared').reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const paymentsPending = useMemo(() => payments.filter(p => p.status === 'Pending Clearance').reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const paymentsCancelled = useMemo(() => payments.filter(p => p.status === 'Cancelled' || p.status === 'Bounced').reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);

  // Refrens Navigation & Tab Metadata Helpers
  const isSalesTab = ['clients', 'quotes', 'proforma', 'invoices', 'payments'].includes(activeTab);

  const tabMeta = useMemo(() => {
    switch (activeTab) {
      case 'clients':
        return { label: 'Clients & Prospects', count: displayClients.length, group: 'Sales & Invoices' };
      case 'quotes':
        return { label: 'Quotation & Estimates', count: quotations.length, group: 'Sales & Invoices' };
      case 'proforma':
        return { label: 'Proforma Invoices', count: proformaInvoices.length, group: 'Sales & Invoices' };
      case 'invoices':
        return { label: 'Tax Invoices', count: invoices.length, group: 'Sales & Invoices' };
      case 'payments':
        return { label: 'Payment Receipts', count: payments.length, group: 'Sales & Invoices' };
      case 'vendors':
        return { label: 'Vendors & Suppliers', count: displayVendors.length, group: 'Purchases & Expenses' };
      case 'purchases':
        return { label: 'Purchases & Expenses', count: displayPurchases.length, group: 'Purchases & Expenses' };
      case 'payouts':
        return { label: 'Payout Receipts', count: displayPayouts.length, group: 'Purchases & Expenses' };
      default:
        return { label: 'Financials', count: 0, group: 'Sales & Invoices' };
    }
  }, [activeTab, displayClients, displayVendors, displayPurchases, displayPayouts, quotations, proformaInvoices, invoices, payments]);

  const activeSubTabsList = SUB_TABS_CONFIG[activeTab] || [];

  const clientVendorOptions = useMemo(() => {
    if (['vendors', 'purchases', 'payouts'].includes(activeTab)) {
      return [
        { value: 'All', label: 'Vendor: All' },
        ...displayVendors.map(v => ({ value: v.name, label: v.name }))
      ];
    }
    return [
      { value: 'All', label: 'Client: All' },
      ...displayClients.map(c => ({ value: c.name, label: c.name }))
    ];
  }, [activeTab, displayVendors, displayClients]);

  const contactOptions = useMemo(() => {
    const contactsSet = new Set();
    (displayClients || []).forEach(c => {
      if (c.contact_person) contactsSet.add(c.contact_person);
    });
    (quotations || []).forEach(q => {
      if (q.contact_person) contactsSet.add(q.contact_person);
    });
    (invoices || []).forEach(i => {
      if (i.contact_person) contactsSet.add(i.contact_person);
    });
    return [
      { value: 'All', label: 'Contact: All' },
      ...Array.from(contactsSet).sort().map(cp => ({ value: cp, label: cp }))
    ];
  }, [displayClients, quotations, invoices]);

  return (
    <div className="w-full flex flex-col lg:flex-row items-start gap-2 lg:gap-2.5 selection:bg-amber-400 selection:text-black min-h-[calc(100vh-140px)] relative">

      {/* ── A. Refrens Enterprise Navigation Sidebar ───────────────────────── */}
      <aside className={cn(
        "w-full lg:w-44 xl:w-48 shrink-0 bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-2.5 backdrop-blur-2xl shadow-2xl flex flex-col space-y-2.5 transition-all duration-300",
        sidebarCollapsed ? "lg:w-14 p-2" : ""
      )}>
        {/* Header with Title & Collapse Toggle */}
        <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-black font-extrabold shadow-sm shadow-amber-400/20 shrink-0 text-xs">
              R
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-xs text-white tracking-tight truncate">Refrens Suite</span>
                  <span className="rounded bg-amber-400/20 px-1 py-0.2 text-[8px] font-mono font-bold text-amber-300 border border-amber-400/30 shrink-0">
                    ERP
                  </span>
                </div>
                <p className="text-[9px] text-gray-400 truncate">Invoicing &amp; Financials</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Navigation Accordion Item Tree */}
        <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-220px)] scrollbar-none py-0.5">
          
          {/* ── Group 1: Sales & Invoices Accordion ── */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setSalesExpanded(!salesExpanded)}
              className="w-full flex items-center justify-between px-2 py-2 rounded-lg text-gray-200 hover:bg-white/[0.04] font-bold text-xs transition-all group cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <SalesInvoicesIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                {!sidebarCollapsed && <span className="text-white tracking-tight truncate font-bold text-xs">Sales &amp; Invoices</span>}
              </div>
              {!sidebarCollapsed && (
                salesExpanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" />
              )}
            </button>

            {salesExpanded && (
              <div className={cn("space-y-0.5 mt-0.5", !sidebarCollapsed ? "ml-2.5 pl-2 border-l border-white/[0.1]" : "")}>
                {[
                  { id: 'clients', label: 'Clients & Prospects', count: displayClients.length, icon: Users },
                  { id: 'quotes', label: 'Quotation & Estimates', count: quotations.length, icon: FileText, highlight: true },
                  { id: 'proforma', label: 'Proforma Invoices', count: proformaInvoices.length, icon: Layers },
                  { id: 'invoices', label: 'Tax Invoices', count: invoices.length, icon: Receipt },
                  { id: 'payments', label: 'Payment Receipts', count: payments.length, icon: CreditCard }
                ].map(sub => {
                  const Icon = sub.icon;
                  const isActive = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(sub.id);
                        if (sub.id === 'quotes') setDocModalType('quote');
                        else if (sub.id === 'proforma') setDocModalType('proforma');
                        else if (sub.id === 'invoices') setDocModalType('invoice');
                        setExpandedRows(new Set());
                        setExpandAll(false);
                        setActiveSubTab('overview');
                        setMobileSidebarOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer text-left group",
                        isActive
                          ? "bg-amber-400/20 text-amber-300 border border-amber-400/35 font-bold shadow-sm shadow-amber-400/10"
                          : "text-gray-400 hover:text-white hover:bg-white/[0.04]"
                      )}
                      title={sidebarCollapsed ? sub.label : undefined}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Icon className={cn("w-3.5 h-3.5 shrink-0", isActive ? "text-amber-400" : "text-gray-500 group-hover:text-gray-300")} />
                        {!sidebarCollapsed && <span className="truncate">{sub.label}</span>}
                      </div>
                      {!sidebarCollapsed && (
                        <span className={cn(
                          "text-[9px] font-mono px-1 py-0.2 rounded font-bold shrink-0",
                          isActive ? "bg-amber-400/30 text-amber-200" : "bg-white/[0.06] text-gray-400"
                        )}>
                          {sub.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Group 2: Purchases & Expenses Accordion ── */}
          <div className="space-y-0.5 pt-1.5 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => setPurchasesExpanded(!purchasesExpanded)}
              className="w-full flex items-center justify-between px-2 py-2 rounded-lg text-gray-200 hover:bg-white/[0.04] font-bold text-xs transition-all group cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <PurchasesExpensesIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                {!sidebarCollapsed && <span className="text-white tracking-tight truncate font-bold text-xs">Purchases &amp; Expenses</span>}
              </div>
              {!sidebarCollapsed && (
                purchasesExpanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" />
              )}
            </button>

            {purchasesExpanded && (
              <div className={cn("space-y-0.5 mt-0.5", !sidebarCollapsed ? "ml-2.5 pl-2 border-l border-white/[0.1]" : "")}>
                {[
                  { id: 'vendors', label: 'Vendors & Suppliers', count: displayVendors.length, icon: Building2 },
                  { id: 'purchases', label: 'Purchases & Expenses', count: displayPurchases.length, icon: ShoppingBag },
                  { id: 'payouts', label: 'Payout Receipts', count: displayPayouts.length, icon: CreditCard }
                ].map(sub => {
                  const Icon = sub.icon;
                  const isActive = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(sub.id);
                        setExpandedRows(new Set());
                        setExpandAll(false);
                        setActiveSubTab('overview');
                        setMobileSidebarOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer text-left group",
                        isActive
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-bold shadow-sm shadow-emerald-500/10"
                          : "text-gray-400 hover:text-white hover:bg-white/[0.04]"
                      )}
                      title={sidebarCollapsed ? sub.label : undefined}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Icon className={cn("w-3.5 h-3.5 shrink-0", isActive ? "text-emerald-400" : "text-gray-500 group-hover:text-gray-300")} />
                        {!sidebarCollapsed && <span className="truncate">{sub.label}</span>}
                      </div>
                      {!sidebarCollapsed && (
                        <span className={cn(
                          "text-[9px] font-mono px-1 py-0.2 rounded font-bold shrink-0",
                          isActive ? "bg-emerald-500/30 text-emerald-200" : "bg-white/[0.06] text-gray-400"
                        )}>
                          {sub.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </aside>

      {/* ── B. Mobile Sidebar Overlay Drawer ─────────────────────────────────── */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-[9999] lg:hidden">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -280, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 35 }}
              className="relative w-72 max-w-[85vw] h-full bg-[#0c0d15] border-r border-white/10 p-4 shadow-2xl flex flex-col space-y-4 overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-black font-extrabold shadow-amber-glow">
                    R
                  </div>
                  <span className="font-bold text-sm text-white">Refrens Suite</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Tree Items */}
              <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider px-2 mb-1 flex items-center gap-1.5">
                    <SalesInvoicesIcon className="w-3.5 h-3.5" />
                    <span>Sales &amp; Invoices</span>
                  </div>
                  <div className="space-y-1">
                    {[
                      { id: 'clients', label: 'Clients & Prospects', count: displayClients.length, icon: Users },
                      { id: 'quotes', label: 'Quotation & Estimates', count: quotations.length, icon: FileText },
                      { id: 'proforma', label: 'Proforma Invoices', count: proformaInvoices.length, icon: Layers },
                      { id: 'invoices', label: 'Tax Invoices', count: invoices.length, icon: Receipt },
                      { id: 'payments', label: 'Payment Receipts', count: payments.length, icon: CreditCard }
                    ].map(sub => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(sub.id);
                          setMobileSidebarOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold",
                          activeTab === sub.id ? "bg-amber-400 text-black font-bold" : "text-gray-300 hover:bg-white/[0.04]"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <sub.icon className="w-3.5 h-3.5" />
                          <span>{sub.label}</span>
                        </div>
                        <span className="text-[10px] font-mono font-bold opacity-80">{sub.count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider px-2 mb-1 flex items-center gap-1.5">
                    <PurchasesExpensesIcon className="w-3.5 h-3.5" />
                    <span>Purchases &amp; Expenses</span>
                  </div>
                  <div className="space-y-1">
                    {[
                      { id: 'vendors', label: 'Vendors & Suppliers', count: displayVendors.length, icon: Building2 },
                      { id: 'purchases', label: 'Purchases & Expenses', count: displayPurchases.length, icon: ShoppingBag },
                      { id: 'payouts', label: 'Payout Receipts', count: displayPayouts.length, icon: CreditCard }
                    ].map(sub => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(sub.id);
                          setMobileSidebarOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold",
                          activeTab === sub.id ? "bg-emerald-400 text-black font-bold" : "text-gray-300 hover:bg-white/[0.04]"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <sub.icon className="w-3.5 h-3.5" />
                          <span>{sub.label}</span>
                        </div>
                        <span className="text-[10px] font-mono font-bold opacity-80">{sub.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── C. Main Right Content Canvas Area ───────────────────────────────── */}
      <div className="flex-1 w-full min-w-0 space-y-5">

        {/* ── C1. Top Breadcrumbs, Title & Primary Action Header ──────────────── */}
        <div className="bg-[#0e1017]/90 border border-white/[0.08] p-3 sm:p-4 rounded-2xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/[0.05] border border-white/10 text-white hover:bg-white/10 cursor-pointer"
              title="Open Navigation Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                <span className={isSalesTab ? "text-amber-400" : "text-emerald-400"}>
                  {isSalesTab ? "Sales & Invoices" : "Purchases & Expenses"}
                </span>
                <span className="text-gray-500">/</span>
                <span className="text-gray-300">{tabMeta.label}</span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2 mt-0.5">
                <span>{tabMeta.label}</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-white/80">
                  {tabMeta.count}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Sync Button */}
            <button
              type="button"
              onClick={() => loadAllFinancialData(true)}
              disabled={loading}
              className="px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer bg-white/[0.04] hover:bg-white/[0.08] text-white/80 hover:text-white border border-white/10 hover:border-amber-400/30 active:scale-95 disabled:opacity-50"
              title="Sync and pull latest financial records from database"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-amber-400", loading && "animate-spin")} />
              <span>{loading ? "Syncing..." : "Sync"}</span>
            </button>

            {/* Create new button with multi-document dropdown */}
            <div className="relative z-50" ref={createMenuRef}>
              <div className="inline-flex rounded-xl bg-white/[0.06] border border-white/15 hover:border-amber-400/40 shadow-none transition-all">
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === 'payouts') {
                      handleOpenAddPayout();
                    } else if (activeTab === 'payments') {
                      handleOpenPayModal(null);
                    } else if (activeTab === 'clients') {
                      handleOpenAddClient();
                    } else if (activeTab === 'vendors') {
                      handleOpenAddVendor();
                    } else if (activeTab === 'purchases') {
                      handleOpenAddPurchase();
                    } else if (activeTab === 'quotes') {
                      handleCreateDocument('quote');
                    } else if (activeTab === 'proforma') {
                      handleCreateDocument('proforma');
                    } else if (activeTab === 'invoices') {
                      handleCreateDocument('invoice');
                    } else {
                      handleCreateDocument('quote');
                    }
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-white hover:text-amber-300 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5] text-amber-400" />
                  <span>
                    {activeTab === 'payments' ? 'Record Receipt' :
                     activeTab === 'invoices' ? 'Create Tax Invoice' :
                     activeTab === 'proforma' ? 'Create Proforma' :
                     activeTab === 'vendors' ? 'Add Vendor' :
                     activeTab === 'purchases' ? 'Add Expense' :
                     activeTab === 'payouts' ? 'Create Payout' :
                     activeTab === 'clients' ? 'Add Client' : 'Create Quotation'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMenuOpen(prev => !prev)}
                  className="px-2 py-2 border-l border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06] rounded-r-xl transition-colors cursor-pointer"
                  title="Select document type to create"
                >
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", createMenuOpen && "rotate-180 text-amber-400")} />
                </button>
              </div>

              {/* Dropdown Options */}
              <AnimatePresence>
                {createMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-64 bg-[#12131c] border border-white/20 rounded-2xl shadow-2xl shadow-black/90 p-1.5 z-[100] backdrop-blur-2xl text-left"
                  >
                    <div className="text-[10px] font-bold text-white/40 px-3 py-1.5 uppercase tracking-wider">
                      Create Document / Action
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleOpenAddClient();
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'clients' ? "bg-amber-400/20 text-amber-300 border border-amber-400/30" : "text-white/80 hover:text-amber-300 hover:bg-amber-400/10"
                      )}
                    >
                      <User className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <div className="font-bold flex items-center gap-1.5">
                          <span>Client / Prospect</span>
                          {activeTab === 'clients' && <span className="text-[9px] bg-amber-400/30 text-amber-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Add new institution to CRM</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleCreateDocument('quote');
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'quotes' ? "bg-amber-400/20 text-amber-300 border border-amber-400/30" : "text-white/80 hover:text-amber-300 hover:bg-amber-400/10"
                      )}
                    >
                      <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <div className="font-bold flex items-center gap-1.5">
                          <span>Quotation</span>
                          {activeTab === 'quotes' && <span className="text-[9px] bg-amber-400/30 text-amber-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Price estimate &amp; institutional proposal</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleCreateDocument('proforma');
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'proforma' ? "bg-purple-600/20 text-purple-300 border border-purple-500/30" : "text-white/80 hover:text-purple-300 hover:bg-purple-600/15"
                      )}
                    >
                      <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                      <div>
                        <div className="font-bold flex items-center gap-1.5">
                          <span>Proforma Invoice</span>
                          {activeTab === 'proforma' && <span className="text-[9px] bg-purple-500/30 text-purple-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Preliminary bill for advance payment</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleCreateDocument('invoice');
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'invoices' ? "bg-blue-600/20 text-blue-300 border border-blue-500/30" : "text-white/80 hover:text-blue-300 hover:bg-blue-600/15"
                      )}
                    >
                      <Receipt className="w-4 h-4 text-blue-400 shrink-0" />
                      <div>
                        <div className="font-bold flex items-center gap-1.5">
                          <span>Tax Invoice</span>
                          {activeTab === 'invoices' && <span className="text-[9px] bg-blue-500/30 text-blue-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Official GST Tax Invoice for order</div>
                      </div>
                    </button>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleOpenPayModal(null);
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'payments' ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "text-white/80 hover:text-emerald-300 hover:bg-emerald-500/15"
                      )}
                    >
                      <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <div className="text-emerald-300 font-black flex items-center gap-1.5">
                          <span>Payment Receipt</span>
                          {activeTab === 'payments' && <span className="text-[9px] bg-emerald-500/30 text-emerald-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Record receipt against an invoice</div>
                      </div>
                    </button>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleOpenAddVendor();
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'vendors' ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "text-white/80 hover:text-emerald-300 hover:bg-emerald-500/15"
                      )}
                    >
                      <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <div className="text-emerald-300 font-black flex items-center gap-1.5">
                          <span>Vendor / Supplier</span>
                          {activeTab === 'vendors' && <span className="text-[9px] bg-emerald-500/30 text-emerald-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Add raw material or goods supplier</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleOpenAddPurchase();
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'purchases' ? "bg-teal-500/20 text-teal-300 border border-teal-500/30" : "text-white/80 hover:text-teal-300 hover:bg-teal-500/15"
                      )}
                    >
                      <ShoppingBag className="w-4 h-4 text-teal-400 shrink-0" />
                      <div>
                        <div className="text-teal-300 font-black flex items-center gap-1.5">
                          <span>Purchase / Expense Bill</span>
                          {activeTab === 'purchases' && <span className="text-[9px] bg-teal-500/30 text-teal-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Record bill with Men/Women grouped items</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMenuOpen(false);
                        handleOpenAddPayout();
                      }}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer",
                        activeTab === 'payouts' ? "bg-pink-500/20 text-pink-300 border border-pink-500/30" : "text-white/80 hover:text-pink-300 hover:bg-pink-500/15"
                      )}
                    >
                      <Receipt className="w-4 h-4 text-pink-400 shrink-0" />
                      <div>
                        <div className="text-pink-300 font-black flex items-center gap-1.5">
                          <span>Payout Receipt</span>
                          {activeTab === 'payouts' && <span className="text-[9px] bg-pink-500/30 text-pink-200 px-1 rounded font-normal">Active</span>}
                        </div>
                        <div className="text-[10px] text-white/40 font-normal">Disburse payment voucher to vendor</div>
                      </div>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* ── C3. Dynamic Filters Dropdown Bar (PDF Pages 16-18) ─────────────── */}
        <div className="bg-[#0c0d15]/85 border border-white/[0.08] p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-white font-bold">
              <Filter className="w-3.5 h-3.5 text-amber-400" />
              <span>Filters</span>
            </div>

            {/* Status Filter */}
            <div className="w-36">
              <AestheticSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={currentStatusOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Client / Vendor Filter */}
            <div className="w-40">
              <AestheticSelect
                value={filterClientVendor}
                onChange={setFilterClientVendor}
                options={clientVendorOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Contact Filter (PDF Pages 16-18) */}
            <div className="w-36">
              <AestheticSelect
                value={filterContact}
                onChange={setFilterContact}
                options={contactOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Date Range Filter */}
            <div className="w-36">
              <AestheticSelect
                value={filterDateRange}
                onChange={setFilterDateRange}
                options={[
                  { value: 'All', label: 'Date: All' },
                  { value: 'Today', label: 'Today' },
                  { value: 'This Week', label: 'This Week' },
                  { value: 'This Month', label: 'This Month' },
                  { value: 'This Quarter', label: 'This Quarter' },
                  { value: 'This Year', label: 'This Year' }
                ]}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Batch 7: Purchases Specific Filters (PDF Page 16) */}
            {activeTab === 'purchases' && (
              <>
                <div className="w-40">
                  <AestheticSelect
                    value={purchaseExpenditureTypeFilter}
                    onChange={setPurchaseExpenditureTypeFilter}
                    options={[
                      { value: 'All', label: 'Expenditure Type: All' },
                      { value: 'Regular', label: 'Regular' },
                      { value: 'Petty', label: 'Petty Expenditure' },
                      { value: 'Recurring', label: 'Recurring' }
                    ]}
                    size="sm"
                    buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
                  />
                </div>
                <div className="w-48">
                  <AestheticSelect
                    value={purchaseAcknowledgementFilter}
                    onChange={setPurchaseAcknowledgementFilter}
                    options={[
                      { value: 'All', label: 'Acknowledgement Status: All' },
                      { value: 'Yes', label: 'Acknowledged' },
                      { value: 'No', label: 'Pending Acknowledgement' }
                    ]}
                    size="sm"
                    buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
                  />
                </div>
              </>
            )}

            {/* Reset Button */}
            {(statusFilter !== 'All' || filterClientVendor !== 'All' || filterContact !== 'All' || filterDateRange !== 'All' || purchaseExpenditureTypeFilter !== 'All' || purchaseAcknowledgementFilter !== 'All' || searchTerm) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('All');
                  setFilterClientVendor('All');
                  setFilterContact('All');
                  setFilterDateRange('All');
                  setPurchaseExpenditureTypeFilter('All');
                  setPurchaseAcknowledgementFilter('All');
                  setSearchTerm('');
                }}
                className="px-2.5 py-1.5 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                title="Reset active filters"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Quick Search in Filter Bar */}
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder={`Search in ${tabMeta.label}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-black/40 border border-white/[0.1] hover:border-white/20 focus:border-amber-400/80 rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-white/35 focus:outline-none transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

      {/* ── 2a. Refrens Quotation KPI Quick Cards (PDF Page 4 & 17) ─────────── */}
      {activeTab === 'quotes' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-amber-400/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Total Value Quoted</span>
              <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {formatINR(quoteKPIs.totalVal)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-amber-400 font-bold">{quotations.length}</span> quotes created in pipeline
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-blue-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Quotations Sent</span>
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Send className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {quoteKPIs.sentCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-blue-400 font-bold">{quotations.length ? Math.round((quoteKPIs.sentCount / quotations.length) * 100) : 0}%</span> dispatch conversion
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-purple-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Client Viewed / Seen</span>
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                <Eye className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {quoteKPIs.seenCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-purple-400 font-bold">Email / Link opened</span> by school
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Ready for Invoicing</span>
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {quoteKPIs.acceptedCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-emerald-400 font-bold">Approved</span> · Ready to convert
            </div>
          </div>
        </div>
      )}

      {/* ── 2. SECTION FINANCIAL GRAPHS (Refrens Interactive Analytics) ────── */}
      {activeTab === 'quotes' && (
        <RefrensFinancialGraph
          title="Quotation Graph"
          records={quotations}
          type="quote"
          isOpen={showQuoteGraph}
          onToggle={() => setShowQuoteGraph(!showQuoteGraph)}
          series1Label="Quoted Amount"
          series2Label="Quotation Accepted"
          series1Color="#3B82F6"
          series2Color="#10B981"
        />
      )}

      {/* ── 2c. Refrens Tax Invoice KPI Quick Cards (PDF Page 8 & 17) ───────── */}
      {activeTab === 'invoices' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-amber-400/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Total Value Invoiced</span>
              <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {formatINR(invoiceTotal)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-amber-400 font-bold">{invoices.length}</span> tax invoices issued
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Payment Realized</span>
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {formatINR(invoicePaid)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-emerald-400 font-bold">{invoices.length ? Math.round((invoicePaid / (invoiceTotal || 1)) * 100) : 0}%</span> collection realization
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-rose-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Outstanding Receivables</span>
              <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-400 font-mono tracking-tight">
              {formatINR(invoiceOutstanding)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-rose-400 font-bold">{invoices.filter(i => Number(i.outstanding_balance) > 0).length}</span> pending collections
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#0c0d15]/85 border border-white/[0.08] backdrop-blur-xl relative overflow-hidden group hover:border-purple-500/30 transition-all shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Overdue Invoices</span>
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                <AlertCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {formatINR(invoiceOverdue)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-medium">
              <span className="text-purple-400 font-bold">Past Due</span> · Action required
            </div>
          </div>
        </div>
      )}

      {/* ── 2. SECTION FINANCIAL GRAPHS & SUMMARIES (PDF Pages 6, 8, 17) ────── */}
      {activeTab === 'invoices' && (
        <div className="space-y-3">
          <RefrensFinancialGraph
            title="Invoice Graph"
            records={invoices}
            type="invoice"
            isOpen={showInvoiceGraph}
            onToggle={() => setShowInvoiceGraph(!showInvoiceGraph)}
            series1Label="Invoiced Amount"
            series2Label="Payment Received"
            series1Color="#3B82F6"
            series2Color="#10B981"
          />

          {/* Invoice Summary Accordion (PDF Page 8 & 17) */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl overflow-hidden shadow-xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setShowInvoiceSummary(!showInvoiceSummary)}
              className="w-full flex items-center justify-between p-4 sm:p-5 text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showInvoiceSummary && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Invoice Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {invoices.length} Documents · <strong className="text-white font-bold">{formatINR(invoiceTotal)}</strong> Total Value
              </span>
            </button>

            {showInvoiceSummary && (
              <div className="p-4 sm:p-5 pt-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.06]">
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-white/40 font-medium block">Total Invoiced Value</span>
                  <div className="text-lg font-black text-white font-mono mt-1">{formatINR(invoiceTotal)}</div>
                  <span className="text-[10px] text-white/50">{invoices.length} Documents Issued</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-emerald-400 font-medium block">Total Realized / Paid</span>
                  <div className="text-lg font-black text-emerald-400 font-mono mt-1">{formatINR(invoicePaid)}</div>
                  <span className="text-[10px] text-white/50">{invoices.filter(i => i.payment_status === 'Fully Paid' || i.status === 'Paid').length} Completed</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-rose-400 font-medium block">Outstanding Receivables</span>
                  <div className="text-lg font-black text-rose-400 font-mono mt-1">{formatINR(invoiceOutstanding)}</div>
                  <span className="text-[10px] text-white/50">{invoices.filter(i => Number(i.outstanding_balance) > 0).length} Unsettled</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-amber-400 font-medium block">Overdue Amount</span>
                  <div className="text-lg font-black text-amber-400 font-mono mt-1">{formatINR(invoiceOverdue)}</div>
                  <span className="text-[10px] text-white/50">Follow-up Required</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 2b. PROFORMA INVOICE COLLAPSIBLE ANALYTICS (Obsidian Lucid Block) ─ */}
      {activeTab === 'proforma' && (
        <div className="space-y-3">
          <RefrensFinancialGraph
            title="Proforma Invoice Graph"
            records={proformaInvoices}
            type="proforma"
            isOpen={showProformaGraph}
            onToggle={() => setShowProformaGraph(!showProformaGraph)}
            series1Label="Proforma Invoiced"
            series2Label="Payment Received"
            series1Color="#A855F7"
            series2Color="#10B981"
          />

          {/* Summary Accordion */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl overflow-hidden shadow-xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setShowProformaSummary(!showProformaSummary)}
              className="w-full flex items-center justify-between p-4 sm:p-5 text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showProformaSummary && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Proforma Invoice Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {proformaInvoices.length} Documents · <strong className="text-white font-bold">{formatINR(proformaTotal)}</strong> Total Value
              </span>
            </button>

            {showProformaSummary && (
              <div className="p-4 sm:p-5 pt-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.06]">
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-white/40 font-medium block">Total Proforma Value</span>
                  <div className="text-lg font-black text-white font-mono mt-1">{formatINR(proformaTotal)}</div>
                  <span className="text-[10px] text-white/50">{proformaInvoices.length} Issued</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-emerald-400 font-medium block">Converted / Paid</span>
                  <div className="text-lg font-black text-emerald-400 font-mono mt-1">{formatINR(proformaPaid)}</div>
                  <span className="text-[10px] text-white/50">{proformaInvoices.filter(p => p.status === 'Paid').length} Completed</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-rose-400 font-medium block">Overdue Proforma</span>
                  <div className="text-lg font-black text-rose-400 font-mono mt-1">{formatINR(proformaOverdue)}</div>
                  <span className="text-[10px] text-white/50">{proformaInvoices.filter(p => p.status === 'Overdue').length} Awaiting Advance</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-amber-400 font-medium block">Pending Conversion</span>
                  <div className="text-lg font-black text-amber-400 font-mono mt-1">{formatINR(proformaPending)}</div>
                  <span className="text-[10px] text-white/50">Pipeline Active</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 2c. PAYMENT RECEIPT COLLAPSIBLE ANALYTICS (PDF Pages 11 & 18) ───── */}
      {activeTab === 'payments' && (
        <div className="space-y-3">
          <RefrensFinancialGraph
            title="Payment Receipt Graph"
            records={payments}
            type="payment"
            isOpen={showPaymentGraph}
            onToggle={() => setShowPaymentGraph(!showPaymentGraph)}
            series1Label="Receipts Inflow"
            series2Label="Settled Inflow"
            series1Color="#10B981"
            series2Color="#3B82F6"
          />

          {/* Payment Receipt Summary Accordion */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl overflow-hidden shadow-xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setShowPaymentSummary(!showPaymentSummary)}
              className="w-full flex items-center justify-between p-4 sm:p-5 text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPaymentSummary && "rotate-180 text-emerald-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Payment Receipt Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {payments.length} Receipts · <strong className="text-white font-bold">{formatINR(paymentsTotal)}</strong> Total Collected
              </span>
            </button>

            {showPaymentSummary && (
              <div className="p-4 sm:p-5 pt-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-white/[0.06]">
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-white/40 font-medium block">Total Receipts Collected</span>
                  <div className="text-lg font-black text-white font-mono mt-1">{formatINR(paymentsTotal)}</div>
                  <span className="text-[10px] text-white/50">{payments.length} Receipts</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-emerald-400 font-medium block">Settled Receipts</span>
                  <div className="text-lg font-black text-emerald-400 font-mono mt-1">{formatINR(paymentsSettled)}</div>
                  <span className="text-[10px] text-white/50">{payments.filter(p => !p.status || p.status === 'Settled' || p.status === 'Received' || p.status === 'Cleared').length} Cleared</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-amber-400 font-medium block">Pending Clearance</span>
                  <div className="text-lg font-black text-amber-400 font-mono mt-1">{formatINR(paymentsPending)}</div>
                  <span className="text-[10px] text-white/50">{payments.filter(p => p.status === 'Pending Clearance').length} In Transit / Cheques</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-rose-400 font-medium block">Cancelled / Bounced</span>
                  <div className="text-lg font-black text-rose-400 font-mono mt-1">{formatINR(paymentsCancelled)}</div>
                  <span className="text-[10px] text-white/50">{payments.filter(p => p.status === 'Cancelled' || p.status === 'Bounced').length} Cancelled</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 3. Main Financial Documents Table (Quotes, Proforma, Invoices, Payments) ── */}
      {['quotes', 'proforma', 'invoices', 'payments'].includes(activeTab) && (
      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-2.5 sm:p-3.5 space-y-3 shadow-xl backdrop-blur-2xl relative z-30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 text-xs text-white/60">
            <span>Showing <strong className="text-white font-mono font-bold">1 to {
              activeTab === 'quotes' ? filteredQuotes.length :
              activeTab === 'proforma' ? filteredProforma.length :
              activeTab === 'invoices' ? filteredInvoices.length : filteredPayments.length
            }</strong> of <strong className="text-amber-400 font-mono font-bold">{
              activeTab === 'quotes' ? quotations.length :
              activeTab === 'proforma' ? proformaInvoices.length :
              activeTab === 'invoices' ? invoices.length : payments.length
            }</strong> {
              activeTab === 'quotes' ? 'Quotations' :
              activeTab === 'proforma' ? 'Proforma Invoices' :
              activeTab === 'invoices' ? 'Tax Invoices' : 'Payment Receipts'
            }</span>
          </div>

          {/* Controls Cluster */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative min-w-[180px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                placeholder="Search institution or number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-black/40 border border-white/[0.1] hover:border-white/20 focus:border-amber-400/80 rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-white/35 focus:outline-none transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="w-32 relative z-40">
              <AestheticSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={currentStatusOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Sort Field */}
            <div className="w-32 relative z-40">
              <AestheticSelect
                value={sortField}
                onChange={setSortField}
                options={sortFieldOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Sort Direction Toggle */}
            <button
              type="button"
              onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
              title={`Switch sort order (Current: ${sortDirection === 'asc' ? 'Ascending' : 'Descending'})`}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/70 hover:text-white border border-white/[0.08] hover:border-white/20 transition text-xs font-mono font-bold cursor-pointer"
            >
              {sortDirection === 'asc' ? (
                <>
                  <ArrowUp className="w-3 h-3 text-amber-400" />
                  <span>ASC</span>
                </>
              ) : (
                <>
                  <ArrowDown className="w-3 h-3 text-amber-400" />
                  <span>DESC</span>
                </>
              )}
            </button>

            {/* Sidebar Fullscreen View Toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={cn(
                "hidden lg:flex px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition items-center gap-1.5 cursor-pointer",
                sidebarCollapsed
                  ? "bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/10 font-bold"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
              )}
              title={sidebarCollapsed ? "Expand Navigation Sidebar" : "Hide Sidebar to stretch table to full width"}
            >
              {sidebarCollapsed ? (
                <>
                  <PanelLeftOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>Show Sidebar</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="w-3.5 h-3.5 text-gray-400" />
                  <span>Full Screen Table</span>
                </>
              )}
            </button>

            {/* Expand / Collapse All Toggle */}
            <button
              type="button"
              onClick={handleToggleExpandAll}
              className={cn(
                "px-2.5 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1 cursor-pointer",
                expandAll
                  ? "bg-amber-400 text-black border-amber-400 font-black shadow-md shadow-amber-400/20"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
              )}
            >
              {expandAll ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
              <span>{expandAll ? 'Collapse' : 'Expand Items'}</span>
            </button>
          </div>
        </div>

        {/* ── 4. Refrens Standard Table ─────────────────────────────────────── */}
        <div className="overflow-x-auto rounded-2xl border border-white/5 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
          <table className={cn("w-full text-left text-xs border-collapse", activeTab === 'invoices' ? "min-w-[2600px]" : activeTab === 'payments' ? "min-w-[1800px]" : "min-w-[2100px]")}>
            <thead>
              {activeTab === 'quotes' ? (
                /* ── Refrens Quotation 20-Column Header (PDF Page 4 & 17) ────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredQuotes.length > 0 && selectedQuoteIds.size === filteredQuotes.length}
                      onChange={toggleSelectAllQuotes}
                      className="rounded border-white/20 bg-black/40 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                      title="Select All Quotations"
                    />
                  </th>
                  <th className="py-2.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 min-w-[95px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-2.5 px-3 min-w-[150px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Quotation Number"
                  >
                    <div className="flex items-center gap-1">
                      <span>Quotation #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">Quoted To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center min-w-[95px] whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-center min-w-[115px] whitespace-nowrap">Payment Date</th>
                  <th className="py-2.5 px-3 text-center min-w-[130px] whitespace-nowrap">Acceptance Status</th>
                  <th className="py-2.5 px-3 min-w-[155px] whitespace-nowrap">Quotation Email</th>
                  <th className="py-2.5 px-2 text-center min-w-[95px] whitespace-nowrap">Reverse Charge</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-right min-w-[145px] whitespace-nowrap">Quotation Amount (INR)</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-2.5 px-3 min-w-[135px] whitespace-nowrap">Workflow Name</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">Current Assignee</th>
                  <th className="py-2.5 px-3 min-w-[115px] whitespace-nowrap">Current Stage</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tax Name</th>
                  <th className="py-2.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              ) : activeTab === 'proforma' ? (
                /* ── Refrens Proforma Invoice 20-Column Header (PDF Page 6 & 17) ────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredProforma.length > 0 && selectedProformaIds.size === filteredProforma.length}
                      onChange={toggleSelectAllProforma}
                      className="rounded border-white/20 bg-black/40 text-purple-400 focus:ring-purple-400/50 cursor-pointer"
                      title="Select All Proforma Invoices"
                    />
                  </th>
                  <th className="py-2.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 min-w-[95px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-2.5 px-3 min-w-[160px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Proforma Invoice Number"
                  >
                    <div className="flex items-center gap-1">
                      <span>Proforma Invoice #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">Billed To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-center min-w-[115px] whitespace-nowrap">Payment Date</th>
                  <th className="py-2.5 px-3 text-center min-w-[130px] whitespace-nowrap">Acceptance Status</th>
                  <th className="py-2.5 px-3 min-w-[155px] whitespace-nowrap">Proforma Email</th>
                  <th className="py-2.5 px-2 text-center min-w-[95px] whitespace-nowrap">Reverse Charge</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-right min-w-[155px] whitespace-nowrap">Proforma Invoice Amount</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-2.5 px-3 min-w-[135px] whitespace-nowrap">Workflow Name</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">Current Assignee</th>
                  <th className="py-2.5 px-3 min-w-[115px] whitespace-nowrap">Current Stage</th>
                  <th className="py-2.5 px-3 min-w-[115px] whitespace-nowrap">Current Status</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tax Name</th>
                  <th className="py-2.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              ) : activeTab === 'invoices' ? (
                /* ── Refrens Tax Invoice 26-Column Header (PDF Page 8) ─────────────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredInvoices.length > 0 && selectedInvoiceIds.size === filteredInvoices.length}
                      onChange={toggleSelectAllInvoices}
                      className="rounded border-white/20 bg-black/40 text-blue-400 focus:ring-blue-400/50 cursor-pointer"
                      title="Select All Invoices"
                    />
                  </th>
                  <th className="py-2.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 min-w-[95px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-2.5 px-3 min-w-[150px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Invoice Number"
                  >
                    <div className="flex items-center gap-1">
                      <span>Invoice #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">Billed To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-center min-w-[115px] whitespace-nowrap">Payment Date</th>
                  <th className="py-2.5 px-3 text-center min-w-[130px] whitespace-nowrap">Acceptance Status</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">E-invoice Details</th>
                  <th className="py-2.5 px-3 min-w-[125px] whitespace-nowrap">E-invoice Ack No</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">E-invoice Ack Date</th>
                  <th className="py-2.5 px-3 min-w-[120px] whitespace-nowrap">E-way Bill No</th>
                  <th className="py-2.5 px-3 min-w-[125px] whitespace-nowrap">E-way Bill Date</th>
                  <th className="py-2.5 px-3 min-w-[120px] whitespace-nowrap">E-invoice Status</th>
                  <th className="py-2.5 px-3 min-w-[155px] whitespace-nowrap">Invoice Email</th>
                  <th className="py-2.5 px-2 text-center min-w-[95px] whitespace-nowrap">Reverse Charge</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-right min-w-[145px] whitespace-nowrap">Invoice Amount in INR</th>
                  <th
                    onClick={() => handleSort('balance')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-rose-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Balance Due"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Balance Due</span>
                      {sortField === 'balance' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">Scanned Documents</th>
                  <th className="py-2.5 px-3 min-w-[135px] whitespace-nowrap">Workflow Name</th>
                  <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">Current Assignee</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tax Name</th>
                  <th className="py-2.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              ) : (
                /* ── Refrens Payment Receipts Header (PDF Pages 10-11 & 18) ──────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredPayments.length > 0 && selectedPaymentIds.size === filteredPayments.length}
                      onChange={toggleSelectAllPayments}
                      className="rounded border-white/20 bg-black/40 text-emerald-400 focus:ring-emerald-400/50 cursor-pointer"
                      title="Select All Payment Receipts"
                    />
                  </th>
                  <th className="py-2.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 min-w-[95px] cursor-pointer hover:text-emerald-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-2 w-8 text-center shrink-0" title="Expand Linked Invoices">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-2.5 px-3 min-w-[160px] cursor-pointer hover:text-emerald-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Receipt Number"
                  >
                    <div className="flex items-center gap-1">
                      <span>Receipt #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">Billed To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-2.5 px-3 text-right min-w-[110px] cursor-pointer hover:text-emerald-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount Received"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount Received</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-emerald-400" /> : <ArrowDown className="w-3 h-3 text-emerald-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-center min-w-[130px] whitespace-nowrap">Payment Mode</th>
                  <th className="py-2.5 px-3 min-w-[155px] whitespace-nowrap">Receipt Email</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">Tax Name</th>
                  <th className="py-2.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={activeTab === 'invoices' ? 27 : (activeTab === 'proforma' || activeTab === 'quotes') ? 21 : 13} className="py-12 text-center text-gray-400">
                    <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading live financial records from database...
                  </td>
                </tr>
              ) : (
                <>
                  {/* TAB 1: QUOTATIONS (Refrens 20 Columns + Expandable Items + 15 Actions Popover) */}
                  {activeTab === 'quotes' && filteredQuotes.map((q, idx) => {
                    const isExpanded = expandedRows.has(q.id);
                    const lineItems = parseQuoteItems(q.items);
                    const isSelected = selectedQuoteIds.has(q.id);
                    const subtotalAmount = Number(q.subtotal != null ? q.subtotal : (q.grand_total ? q.grand_total * 0.8475 : 0));
                    const isSeen = (q.status || '').toLowerCase().includes('seen');
                    const isSent = (q.status || '').toLowerCase().includes('sent') || isSeen;
                    const isAccepted = (q.status || '').toLowerCase().includes('accept');

                    return (
                      <React.Fragment key={q.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-amber-400/[0.04]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectQuote(q.id)}
                              className="rounded border-white/20 bg-black/40 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-2.5 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(q.created_at || q.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(q.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer",
                                isExpanded ? "bg-amber-400/20 text-amber-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Quotation # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setQuickPreviewQuote(q)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-amber-400/10 border border-amber-400/50 text-amber-300 hover:bg-amber-400/20 shadow-sm shadow-amber-400/10 tracking-wider cursor-pointer group/qnum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{q.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/qnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Quoted To */}
                          <td className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">
                            <div className="font-bold text-xs text-white group-hover:text-amber-300 transition-colors uppercase tracking-tight">
                              {q.school_name}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                              <span>{q.district || 'Tamil Nadu'}</span>
                              {q.contact_person && <span>· {q.contact_person}</span>}
                              <span className="text-gray-600">·</span>
                              <span className={cn(
                                "px-1.5 py-0.2 rounded text-[9px] font-bold",
                                q.canvasser_name === 'Refrens Import' || Number(q.canvasser_id) === 99
                                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                              )}>
                                Canvasser: {q.canvasser_name || 'Murugan Rep'}
                              </span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-2.5 px-3 text-right font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(q.grand_total)}
                          </td>

                          {/* Col 8: Status */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                              isSeen ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
                              isSent ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30' :
                              isAccepted ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30' :
                              q.status === 'Draft' ? 'bg-gray-500/15 text-gray-300 border border-gray-500/30' :
                              'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            )}>
                              {q.status || 'Pending'}
                            </span>
                          </td>

                          {/* Col 9: Payment Date */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap font-mono text-gray-400 text-xs">
                            {q.payment_date ? formatDate(q.payment_date) : 'Within 15 Days'}
                          </td>

                          {/* Col 10: Acceptance Status */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold",
                              isAccepted
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : isSeen
                                ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                                : "bg-amber-400/10 text-amber-300 border border-amber-400/25"
                            )}>
                              {isAccepted ? 'Accepted' : isSeen ? 'Awaiting Client' : 'Pending Review'}
                            </span>
                          </td>

                          {/* Col 11: Quotation Email */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isSeen ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>Your Email is opened</span>
                              </span>
                            ) : isSent ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                                <Check className="w-3.5 h-3.5" />
                                <span>Email Delivered</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-gray-500 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/5">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Not Sent</span>
                              </span>
                            )}
                          </td>

                          {/* Col 12: Reverse Charge */}
                          <td className="py-2.5 px-2 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            No
                          </td>

                          {/* Col 13: Sub Total */}
                          <td className="py-2.5 px-3 text-right font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Col 14: Quotation Amount (INR) */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(q.grand_total)}
                          </td>

                          {/* Col 15: Tags */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {(q.tags || []).map((t, tIdx) => (
                                <span key={tIdx} className="inline-flex items-center gap-1 bg-purple-500/10 text-purple-300 border border-purple-500/20 px-1.5 py-0.5 rounded text-[9px] font-bold">
                                  <span>{t}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveTag(q, 'quote', t); }}
                                    title={`Remove ${t}`}
                                    className="text-purple-400 hover:text-rose-400 ml-0.5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                              {tagInputDocId === q.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder="Tag..."
                                    value={tagInputValue}
                                    onChange={(e) => setTagInputValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(q, 'quote'); }}
                                    className="w-16 bg-black border border-amber-400 px-1 py-0.5 text-[9px] text-white rounded"
                                  />
                                  <button onClick={() => handleAddTag(q, 'quote')} className="text-emerald-400 hover:text-emerald-300 cursor-pointer"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => setTagInputDocId(null)} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setTagInputDocId(q.id); setTagInputValue(''); }}
                                  className="text-[10px] text-purple-400 hover:text-purple-300 font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Col 16: Workflow Name */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            Standard Sales Flow
                          </td>

                          {/* Col 17: Current Assignee */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                              <span>{q.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 18: Current Stage */}
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                            <span className="text-gray-400 font-medium">
                              {isAccepted ? 'Closed Won' : isSeen ? 'Negotiation' : 'Proposal Sent'}
                            </span>
                          </td>

                          {/* Col 19: Tax Name */}
                          <td className="py-2.5 px-3 text-gray-400 font-mono text-[10px] whitespace-nowrap">
                            GST 18% (CGST 9% + SGST 9%)
                          </td>

                          {/* Col 20: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          <td className={cn(
                            "py-2.5 px-3 text-center whitespace-nowrap sticky right-0 z-20 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            isSelected
                              ? "bg-[#1d1b18] group-hover:bg-[#25221b]"
                              : "bg-[#0c0d15] group-hover:bg-[#161824]"
                          )}>
                            <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                              {/* 1. Quick Preview Eye */}
                              <button
                                type="button"
                                onClick={() => setQuickPreviewQuote(q)}
                                title="Quick Preview Drawer"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-400 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* 2. Open Full Document */}
                              <button
                                type="button"
                                onClick={() => handleViewDoc(q, 'quote')}
                                title="Open Full Document"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              {/* 3. Edit Quotation */}
                              <button
                                type="button"
                                onClick={() => handleEditDoc(q, 'quote')}
                                title="Edit Quotation"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. Duplicate */}
                              <button
                                type="button"
                                onClick={() => {
                                  handleDuplicateDoc(q, 'quote');
                                  showToast(`Quotation duplicated as next sequence number.`);
                                }}
                                title="Duplicate Quotation"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-purple-400 transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>

                              {/* 5. 3-Dots Menu Trigger (MoreHorizontal) */}
                              <button
                                type="button"
                                onClick={() => setActiveActionMenuQuoteId(activeActionMenuQuoteId === q.id ? null : q.id)}
                                title="More Actions (15 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuQuoteId === q.id ? "bg-amber-400 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 15-Action Popover Menu (PDF Page 5) ───────────── */}
                              {activeActionMenuQuoteId === q.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionMenuQuoteId(null);
                                    }}
                                  />
                                  <div
                                    className="absolute right-0 top-full mt-1 w-64 rounded-2xl bg-[#0c0d15] border border-white/15 shadow-2xl p-1.5 z-50 text-left backdrop-blur-2xl animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-500 border-b border-white/[0.06] flex items-center justify-between">
                                      <span>Actions · {q.id}</span>
                                      <button
                                        type="button"
                                        onClick={() => setActiveActionMenuQuoteId(null)}
                                        className="text-gray-400 hover:text-white"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                      {/* Action 1: Quick Preview */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickPreviewQuote(q);
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-amber-400/15 hover:text-amber-300 font-medium transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Quick Preview</span>
                                      </button>

                                      {/* Action 2: Open Full View */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(q, 'quote');
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Open Full Document</span>
                                      </button>

                                      {/* Action 3: Edit */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleEditDoc(q, 'quote');
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-400 font-medium transition-colors"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Edit Quotation</span>
                                      </button>

                                      {/* Action 4: Duplicate */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleDuplicateDoc(q, 'quote');
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Quotation duplicated with next sequence number.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Duplicate</span>
                                      </button>

                                      {/* Action 5: Send for Approval */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Quotation ${q.id} dispatched for Admin approval.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send for Approval</span>
                                      </button>

                                      {/* Action 6: Copy Quotation Link */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(`${window.location.origin}/quote/${q.id}`);
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Quotation link copied to clipboard.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Share2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>Copy Quotation Link</span>
                                      </button>

                                      {/* Action 7: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(q, 'quote');
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 8: Send Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Quotation email dispatched to ${q.school_name}... Delivered!`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Send className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      {/* Action 9: Send WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const phone = (q.phone || '919840123456').replace(/[^0-9]/g, '');
                                          const msg = encodeURIComponent(`Hello ${q.school_name},\nPlease review Murugan Enterprises Quotation ${q.id} for amount ${formatINR(q.grand_total)}.\nThank you!`);
                                          window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`WhatsApp compose opened for ${q.school_name}`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send WhatsApp</span>
                                      </button>

                                      {/* Action 10: Send Reminder (Email/WhatsApp) */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Payment & review reminder dispatched to ${q.school_name}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <BellRing className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Send Reminder</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 11: Convert to Invoice */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleConvertToInvoice(q, 'quote');
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-amber-300 hover:bg-amber-400/20 font-semibold transition-colors"
                                      >
                                        <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Convert to Invoice</span>
                                      </button>

                                      {/* Action 12: Convert to Proforma */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleConvertToProforma(q);
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-purple-300 hover:bg-purple-500/15 font-medium transition-colors"
                                      >
                                        <Layers className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Convert to Proforma</span>
                                      </button>

                                      {/* Action 13: Delivery Challan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Delivery Challan generated for ${q.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <span>Delivery Challan</span>
                                      </button>

                                      {/* Action 14: Sales Order */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          showToast(`Sales Order created for ${q.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Sales Order</span>
                                      </button>

                                      <div className="my-1 border-t border-rose-500/20" />

                                      {/* Action 15: Delete */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setItemToDelete({ type: 'quote', id: q.id, name: q.id });
                                          setDeleteModalOpen(true);
                                          setActiveActionMenuQuoteId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 font-semibold transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Delete Quotation</span>
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 20) ──── */}
                        {isExpanded && (
                          <tr className="bg-black/60 border-b border-white/10">
                            <td colSpan={20} className="p-0">
                              <div className="p-4 sm:p-5 border-l-4 border-amber-400 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-amber-400 uppercase tracking-wider">Line Items Specification</span>
                                    <span className="text-[10px] font-mono text-gray-400 bg-white/[0.06] px-2 py-0.5 rounded-full font-bold">
                                      {lineItems.length} Products
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-400 flex items-center gap-4">
                                    <span>Place of Supply: <strong className="text-white font-mono">33 - Tamil Nadu</strong></span>
                                    <span>Payment Terms: <strong className="text-white">Net 30 Days</strong></span>
                                  </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-white/[0.03] text-gray-400 uppercase text-[10px] font-mono tracking-wider">
                                      <tr>
                                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                                        <th className="py-2.5 px-3 min-w-[200px]">Item &amp; Description</th>
                                        <th className="py-2.5 px-3 text-center">HSN/SAC</th>
                                        <th className="py-2.5 px-3 text-center">Size / Spec</th>
                                        <th className="py-2.5 px-3 text-right">Qty</th>
                                        <th className="py-2.5 px-3 text-center">Unit</th>
                                        <th className="py-2.5 px-3 text-right">Rate</th>
                                        <th className="py-2.5 px-3 text-right">Discount</th>
                                        <th className="py-2.5 px-3 text-center">GST %</th>
                                        <th className="py-2.5 px-3 text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.04]">
                                      {lineItems.map((it, lIdx) => (
                                        <tr key={it.id || lIdx} className="hover:bg-white/[0.02]">
                                          <td className="py-2 px-3 text-center text-gray-500 font-mono">{lIdx + 1}</td>
                                          <td className="py-2 px-3 text-white font-medium">{it.description}</td>
                                          <td className="py-2 px-3 text-center font-mono text-gray-400">{it.hsnSac}</td>
                                          <td className="py-2 px-3 text-center text-gray-300">{it.size}</td>
                                          <td className="py-2 px-3 text-right font-mono text-white font-bold">{it.qty}</td>
                                          <td className="py-2 px-3 text-center text-gray-400">{it.unit}</td>
                                          <td className="py-2 px-3 text-right font-mono text-gray-300">{formatINR(it.rate)}</td>
                                          <td className="py-2 px-3 text-right font-mono text-gray-400">{it.discountPercent}%</td>
                                          <td className="py-2 px-3 text-center font-mono text-amber-400">{it.gstRate}%</td>
                                          <td className="py-2 px-3 text-right font-mono font-bold text-white">{formatINR(it.amount)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* TAB 2: PROFORMA INVOICES (Refrens 20 Columns + Expandable Items + 21 Actions Popover) */}
                  {activeTab === 'proforma' && filteredProforma.map((p, idx) => {
                    const isExpanded = expandedRows.has(p.id);
                    const lineItems = parseQuoteItems(p.items);
                    const isSelected = selectedProformaIds.has(p.id);
                    const subtotalAmount = Number(p.subtotal != null ? p.subtotal : (p.grand_total ? p.grand_total * 0.8475 : 0));
                    const isPaid = (p.status || '').toLowerCase() === 'paid';
                    const isPartPaid = (p.status || '').toLowerCase().includes('part');
                    const isOverdue = (p.status || '').toLowerCase().includes('overdue');
                    const isAccepted = (p.acceptance_status || '').toLowerCase().includes('accept');
                    const isSeen = (p.status || '').toLowerCase().includes('seen');
                    const isSent = (p.status || '').toLowerCase().includes('sent') || isSeen || isPaid;

                    return (
                      <React.Fragment key={p.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-purple-500/[0.05]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectProforma(p.id)}
                              className="rounded border-white/20 bg-black/40 text-purple-400 focus:ring-purple-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-2.5 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(p.created_at || p.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(p.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer",
                                isExpanded ? "bg-purple-400/20 text-purple-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Proforma Invoice # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPreviewQuote(p);
                                setQuickPreviewDocType('proforma');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-purple-400/10 border border-purple-400/50 text-purple-300 hover:bg-purple-400/20 shadow-sm shadow-purple-400/10 tracking-wider cursor-pointer group/pnum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{p.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/pnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To */}
                          <td className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">
                            <div className="font-bold text-xs text-white group-hover:text-purple-300 transition-colors uppercase tracking-tight">
                              {p.school_name}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                              <span>{p.district || 'Tamil Nadu'}</span>
                              {p.contact_person && <span>· {p.contact_person}</span>}
                              <span className="text-gray-600">·</span>
                              <span className={cn(
                                "px-1.5 py-0.2 rounded text-[9px] font-bold",
                                p.canvasser_name === 'Refrens Import' || Number(p.canvasser_id) === 99
                                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                              )}>
                                Canvasser: {p.canvasser_name || 'Murugan Rep'}
                              </span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-2.5 px-3 text-right font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(p.grand_total)}
                          </td>

                          {/* Col 8: Status (Refrens Badges: Paid, Part Paid, Overdue, Pending) */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center">
                              <span className={cn(
                                "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                                isPaid ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
                                isOverdue ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' :
                                isPartPaid ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' :
                                'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                              )}>
                                {p.status || 'Pending'}
                              </span>
                              {isOverdue && p.due_date && (
                                <span className="text-[9px] text-rose-400/90 mt-0.5 font-mono">
                                  Due on {formatDate(p.due_date)}
                                </span>
                              )}
                              {isPartPaid && (
                                <span className="text-[9px] text-amber-300/80 mt-0.5 font-mono">
                                  Due: {formatINR(p.outstanding_balance || p.grand_total * 0.5)}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Col 9: Payment Date */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap font-mono text-gray-400 text-xs">
                            {p.payment_date ? formatDate(p.payment_date) : isPaid ? formatDate(p.created_at) : 'Within 15 Days'}
                          </td>

                          {/* Col 10: Acceptance Status */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold",
                              isAccepted
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : isSeen
                                ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                                : "bg-purple-400/10 text-purple-300 border border-purple-400/25"
                            )}>
                              {isAccepted ? 'Accepted' : isSeen ? 'Awaiting Client' : 'Pending Review'}
                            </span>
                          </td>

                          {/* Col 11: Proforma Email */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isSeen ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>Your Email is opened</span>
                              </span>
                            ) : isSent ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                                <Check className="w-3.5 h-3.5" />
                                <span>Email Delivered</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-gray-500 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/5">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Not Sent</span>
                              </span>
                            )}
                          </td>

                          {/* Col 12: Reverse Charge */}
                          <td className="py-2.5 px-2 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            No
                          </td>

                          {/* Col 13: Sub Total */}
                          <td className="py-2.5 px-3 text-right font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Col 14: Proforma Invoice Amount */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(p.grand_total)}
                          </td>

                          {/* Col 15: Tags */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {(p.tags || []).map((t, tIdx) => (
                                <span key={tIdx} className="inline-flex items-center gap-1 bg-purple-500/10 text-purple-300 border border-purple-500/20 px-1.5 py-0.5 rounded text-[9px] font-bold">
                                  <span>{t}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveTag(p, 'proforma', t); }}
                                    title={`Remove ${t}`}
                                    className="text-purple-400 hover:text-rose-400 ml-0.5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                              {tagInputDocId === p.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder="Tag..."
                                    value={tagInputValue}
                                    onChange={(e) => setTagInputValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(p, 'proforma'); }}
                                    className="w-16 bg-black border border-purple-400 px-1 py-0.5 text-[9px] text-white rounded"
                                  />
                                  <button onClick={() => handleAddTag(p, 'proforma')} className="text-emerald-400 hover:text-emerald-300 cursor-pointer"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => setTagInputDocId(null)} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setTagInputDocId(p.id); setTagInputValue(''); }}
                                  className="text-[10px] text-purple-400 hover:text-purple-300 font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Col 16: Workflow Name */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            Proforma Invoicing Flow
                          </td>

                          {/* Col 17: Current Assignee */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
                              <span>{p.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 18: Current Stage */}
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                            <span className="text-gray-400 font-medium">
                              {isPaid ? 'Payment Received' : isOverdue ? 'Overdue Follow-up' : 'Proforma Sent'}
                            </span>
                          </td>

                          {/* Col 19: Current Status */}
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                            <span className={isPaid ? "text-emerald-400 font-bold" : "text-gray-400"}>
                              {isPaid ? 'Settled' : 'Active'}
                            </span>
                          </td>

                          {/* Col 20: Tax Name */}
                          <td className="py-2.5 px-3 text-gray-400 font-mono text-[10px] whitespace-nowrap">
                            GST 18% (CGST 9% + SGST 9%)
                          </td>

                          {/* Col 21: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          <td className={cn(
                            "py-2.5 px-3 text-center whitespace-nowrap sticky right-0 z-20 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            isSelected
                              ? "bg-[#1f192b] group-hover:bg-[#282138]"
                              : "bg-[#0c0d15] group-hover:bg-[#161824]"
                          )}>
                            <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                              {/* 1. Quick Preview Eye */}
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickPreviewQuote(p);
                                  setQuickPreviewDocType('proforma');
                                }}
                                title="Quick Preview Drawer"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-purple-400 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* 2. Open Full Document */}
                              <button
                                type="button"
                                onClick={() => handleViewDoc(p, 'proforma')}
                                title="Open Full Document"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              {/* 3. Edit Proforma */}
                              <button
                                type="button"
                                onClick={() => handleEditDoc(p, 'proforma')}
                                title="Edit Proforma Invoice"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-purple-300 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. Record Payment Shortcut */}
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(p)}
                                title="Record Payment"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                              </button>

                              {/* 5. 3-Dots Menu Trigger (MoreHorizontal) */}
                              <button
                                type="button"
                                onClick={() => setActiveActionMenuProformaId(activeActionMenuProformaId === p.id ? null : p.id)}
                                title="More Actions (21 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuProformaId === p.id ? "bg-purple-500 text-white font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 21-Action Popover Menu (PDF Page 7) ───────────── */}
                              {activeActionMenuProformaId === p.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionMenuProformaId(null);
                                    }}
                                  />
                                  <div
                                    className="absolute right-0 top-full mt-1 w-64 rounded-2xl bg-[#0c0d15] border border-white/15 shadow-2xl p-1.5 z-50 text-left backdrop-blur-2xl animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-500 border-b border-white/[0.06] flex items-center justify-between">
                                      <span>Actions · {p.id}</span>
                                      <button
                                        type="button"
                                        onClick={() => setActiveActionMenuProformaId(null)}
                                        className="text-gray-400 hover:text-white"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                      {/* Action 1: Quick Preview */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickPreviewQuote(p);
                                          setQuickPreviewDocType('proforma');
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-purple-500/15 hover:text-purple-300 font-medium transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Quick Preview</span>
                                      </button>

                                      {/* Action 2: Open Full View */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(p, 'proforma');
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Open Full Document</span>
                                      </button>

                                      {/* Action 3: Edit */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleEditDoc(p, 'proforma');
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-purple-300 font-medium transition-colors"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Edit Proforma</span>
                                      </button>

                                      {/* Action 4: Record Payment */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(p);
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Record Payment</span>
                                      </button>

                                      {/* Action 5: Mark Paid */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(p);
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Pre-filling full balance for ${p.id} payment record.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Mark Paid</span>
                                      </button>

                                      {/* Action 6: Duplicate */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleDuplicateDoc(p, 'proforma');
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Proforma duplicated with next sequence number.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Duplicate</span>
                                      </button>

                                      {/* Action 7: Send for Approval */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Proforma ${p.id} dispatched for Admin approval.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send for Approval</span>
                                      </button>

                                      {/* Action 8: Copy Proforma Link */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(`${window.location.origin}/proforma/${p.id}`);
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Proforma link copied to clipboard.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Share2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>Copy Proforma Link</span>
                                      </button>

                                      {/* Action 9: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(p, 'proforma');
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 10: Send Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Proforma email dispatched to ${p.school_name}... Delivered!`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Send className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      {/* Action 11: Send WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const phone = (p.phone || '919840123456').replace(/[^0-9]/g, '');
                                          const msg = encodeURIComponent(`Hello ${p.school_name},\nPlease review Murugan Enterprises Proforma Invoice ${p.id} for amount ${formatINR(p.grand_total)}.\nThank you!`);
                                          window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                                          setActiveActionMenuProformaId(null);
                                          showToast(`WhatsApp compose opened for ${p.school_name}`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send WhatsApp</span>
                                      </button>

                                      {/* Action 12: Send Reminder By Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Payment reminder email sent for ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Send Reminder By Email</span>
                                      </button>

                                      {/* Action 13: Send Reminder By WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`WhatsApp reminder dispatched for ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <BellRing className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send Reminder By WhatsApp</span>
                                      </button>

                                      {/* Action 14: Send Payment Receipt */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Payment receipt dispatched to ${p.school_name}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Receipt className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send Payment Receipt</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 15: Create Credit Note */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Credit Note draft created for Proforma ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15 font-medium transition-colors"
                                      >
                                        <FileMinus className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Create Credit Note</span>
                                      </button>

                                      {/* Action 16: Create Debit Note */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Debit Note draft created for Proforma ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-blue-300 hover:bg-blue-500/15 font-medium transition-colors"
                                      >
                                        <FilePlus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Create Debit Note</span>
                                      </button>

                                      {/* Action 17: Remove Payment */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Payment reference removed from ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                        <span>Remove Payment</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 18: View Quotation */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Linked Quotation loaded for ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>View Quotation</span>
                                      </button>

                                      {/* Action 19: Convert to Invoice */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleConvertToInvoice(p, 'proforma');
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-amber-300 hover:bg-amber-400/20 font-semibold transition-colors"
                                      >
                                        <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Convert to Invoice</span>
                                      </button>

                                      {/* Action 20: Convert to Purchase Order */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`PO draft initiated from Proforma ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ShoppingCart className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Convert to Purchase Order</span>
                                      </button>

                                      {/* Action 21: Generate Delivery Challan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Delivery Challan generated for Proforma ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Truck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <span>Generate Delivery Challan</span>
                                      </button>

                                      <div className="my-1 border-t border-rose-500/20" />

                                      {/* Action 22: Cancel Proforma */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          showToast(`Proforma ${p.id} marked as Cancelled.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-orange-400 hover:bg-orange-500/15 font-semibold transition-colors"
                                      >
                                        <XCircle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                        <span>Cancel Proforma</span>
                                      </button>

                                      {/* Action 23: Delete Proforma */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setItemToDelete({ type: 'proforma', id: p.id, name: p.school_name || p.id });
                                          setDeleteModalOpen(true);
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 font-semibold transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Delete Proforma</span>
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 21) ──── */}
                        {isExpanded && (
                          <tr className="bg-black/60 border-b border-white/10">
                            <td colSpan={21} className="p-0">
                              <div className="p-4 sm:p-5 border-l-4 border-purple-400 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-purple-400 uppercase tracking-wider">Line Items Specification</span>
                                    <span className="text-[10px] font-mono text-gray-400 bg-white/[0.06] px-2 py-0.5 rounded-full font-bold">
                                      {lineItems.length} Products
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-400 flex items-center gap-4">
                                    <span>Place of Supply: <strong className="text-white font-mono">33 - Tamil Nadu</strong></span>
                                    <span>Payment Terms: <strong className="text-white">Net 15 Days</strong></span>
                                  </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-white/5">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-white/[0.03] text-gray-400 uppercase text-[10px] font-mono tracking-wider">
                                      <tr>
                                        <th className="py-2 px-3 w-10 text-center">#</th>
                                        <th className="py-2 px-3">Item & Description</th>
                                        <th className="py-2 px-3">HSN/SAC</th>
                                        <th className="py-2 px-3 text-right">Qty</th>
                                        <th className="py-2 px-3 text-right">Rate</th>
                                        <th className="py-2 px-3 text-right">GST</th>
                                        <th className="py-2 px-3 text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono text-xs">
                                      {lineItems.map((it, iIdx) => {
                                        const qty = Number(it.quantity || 1);
                                        const rate = Number(it.rate || it.unit_rate || 0);
                                        const itemTotal = Number(it.total || (qty * rate * 1.05));
                                        return (
                                          <tr key={iIdx} className="hover:bg-white/[0.02]">
                                            <td className="py-2 px-3 text-center text-gray-500">{iIdx + 1}</td>
                                            <td className="py-2 px-3 font-sans">
                                              <div className="font-bold text-white">{it.name || it.item_name || 'Standard School Uniform'}</div>
                                              {it.size && it.size !== '-' && (
                                                <div className="text-[10px] text-gray-400">Size: {it.size}</div>
                                              )}
                                            </td>
                                            <td className="py-2 px-3 text-gray-400">{it.hsn || '6203'}</td>
                                            <td className="py-2 px-3 text-right text-gray-300">{qty} {it.unit || 'pcs'}</td>
                                            <td className="py-2 px-3 text-right text-gray-300">{formatINR(rate)}</td>
                                            <td className="py-2 px-3 text-right text-gray-400">{it.gst_rate || 5}%</td>
                                            <td className="py-2 px-3 text-right font-black text-white">{formatINR(itemTotal)}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* TAB 3: INVOICES (Refrens 26 Columns + Expandable Items + 18 Actions Popover) */}
                  {activeTab === 'invoices' && filteredInvoices.map((inv, idx) => {
                    const isExpanded = expandedRows.has(inv.id);
                    const lineItems = parseQuoteItems(inv.items);
                    const isSelected = selectedInvoiceIds.has(inv.id);
                    const subtotalAmount = Number(inv.subtotal != null ? inv.subtotal : (inv.grand_total ? inv.grand_total * 0.8475 : 0));
                    const isPaid = inv.payment_status === 'Fully Paid' || inv.status === 'Paid' || inv.outstanding_balance === 0;
                    const isOverdue = (inv.status || '').toLowerCase().includes('overdue');
                    const isPartPaid = (inv.paid_amount > 0 && !isPaid);
                    const isAccepted = (inv.acceptance_status || '').toLowerCase().includes('accept');
                    const isSeen = (inv.status || '').toLowerCase().includes('seen');
                    const isSent = (inv.status || '').toLowerCase().includes('sent') || isSeen || isPaid;

                    return (
                      <React.Fragment key={inv.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-blue-500/[0.05]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectInvoice(inv.id)}
                              className="rounded border-white/20 bg-black/40 text-blue-400 focus:ring-blue-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-2.5 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(inv.created_at || inv.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(inv.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer",
                                isExpanded ? "bg-blue-400/20 text-blue-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Invoice # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPreviewQuote(inv);
                                setQuickPreviewDocType('invoice');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-blue-400/10 border border-blue-400/50 text-blue-300 hover:bg-blue-400/20 shadow-sm shadow-blue-400/10 tracking-wider cursor-pointer group/inum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{inv.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/inum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To */}
                          <td className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">
                            <div className="font-bold text-xs text-white group-hover:text-blue-300 transition-colors uppercase tracking-tight">
                              {inv.school_name}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                              <span>{inv.district || 'Tamil Nadu'}</span>
                              {inv.contact_person && <span>· {inv.contact_person}</span>}
                              <span className="text-gray-600">·</span>
                              <span className={cn(
                                "px-1.5 py-0.2 rounded text-[9px] font-bold",
                                inv.canvasser_name === 'Refrens Import' || Number(inv.canvasser_id) === 99
                                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                              )}>
                                Canvasser: {inv.canvasser_name || 'Murugan Rep'}
                              </span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-2.5 px-3 text-right font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(inv.grand_total)}
                          </td>

                          {/* Col 8: Status (Refrens Badges: Paid, Part Paid, Overdue, Unpaid) */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center">
                              <span className={cn(
                                "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                                isPaid ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
                                isOverdue ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' :
                                isPartPaid ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' :
                                'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              )}>
                                {isPaid ? 'Paid' : isOverdue ? 'Overdue' : isPartPaid ? 'Part Paid' : 'Unpaid'}
                              </span>
                              {isOverdue && inv.due_date && (
                                <span className="text-[9px] text-rose-400/90 mt-0.5 font-mono">
                                  Due on {formatDate(inv.due_date)}
                                </span>
                              )}
                              {isPartPaid && (
                                <span className="text-[9px] text-amber-300/80 mt-0.5 font-mono">
                                  Due: {formatINR(inv.outstanding_balance || 0)}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Col 9: Payment Date */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap font-mono text-gray-400 text-xs">
                            {inv.payment_date ? formatDate(inv.payment_date) : isPaid ? formatDate(inv.paid_at || inv.created_at) : 'Payment Due'}
                          </td>

                          {/* Col 10: Acceptance Status */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold",
                              isAccepted
                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                : isSeen
                                ? "bg-purple-500/15 text-purple-300 border border-purple-500/30"
                                : "bg-blue-400/10 text-blue-300 border border-blue-400/25"
                            )}>
                              {isAccepted ? 'Accepted' : isSeen ? 'Awaiting Client' : 'Pending Review'}
                            </span>
                          </td>

                          {/* Col 11: E-invoice Details */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => showToast(`E-Invoice IRN portal opened for ${inv.id}.`)}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 border border-blue-500/20 transition-colors cursor-pointer"
                            >
                              Generate E-Invoice
                            </button>
                          </td>

                          {/* Col 12: E-invoice Ack No */}
                          <td className="py-2.5 px-3 font-mono text-gray-500 whitespace-nowrap text-xs">
                            —
                          </td>

                          {/* Col 13: E-invoice Ack Date */}
                          <td className="py-2.5 px-3 font-mono text-gray-500 whitespace-nowrap text-xs">
                            —
                          </td>

                          {/* Col 14: E-way Bill No */}
                          <td className="py-2.5 px-3 font-mono text-gray-500 whitespace-nowrap text-xs">
                            —
                          </td>

                          {/* Col 15: E-way Bill Date */}
                          <td className="py-2.5 px-3 font-mono text-gray-500 whitespace-nowrap text-xs">
                            —
                          </td>

                          {/* Col 16: E-invoice Status */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="text-[10px] text-gray-400 font-mono bg-white/[0.04] px-2 py-0.5 rounded border border-white/5">
                              Not Generated
                            </span>
                          </td>

                          {/* Col 17: Invoice Email */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isSeen ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>Your Email is opened</span>
                              </span>
                            ) : isSent ? (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                                <Check className="w-3.5 h-3.5" />
                                <span>Email Delivered</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-gray-500 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/5">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Not Sent</span>
                              </span>
                            )}
                          </td>

                          {/* Col 18: Reverse Charge */}
                          <td className="py-2.5 px-2 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            No
                          </td>

                          {/* Col 19: Sub Total */}
                          <td className="py-2.5 px-3 text-right font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Col 20: Invoice Amount in INR */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(inv.grand_total)}
                          </td>

                          {/* Col 21: Balance Due */}
                          <td className="py-2.5 px-3 text-right font-mono font-black text-rose-400 whitespace-nowrap text-xs">
                            {formatINR(inv.outstanding_balance != null ? inv.outstanding_balance : (isPaid ? 0 : inv.grand_total))}
                          </td>

                          {/* Col 22: Tags */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {(inv.tags || []).map((t, tIdx) => (
                                <span key={tIdx} className="inline-flex items-center gap-1 bg-purple-500/10 text-purple-300 border border-purple-500/20 px-1.5 py-0.5 rounded text-[9px] font-bold">
                                  <span>{t}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveTag(inv, 'invoice', t); }}
                                    title={`Remove ${t}`}
                                    className="text-purple-400 hover:text-rose-400 ml-0.5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                              {tagInputDocId === inv.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder="Tag..."
                                    value={tagInputValue}
                                    onChange={(e) => setTagInputValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(inv, 'invoice'); }}
                                    className="w-16 bg-black border border-blue-400 px-1 py-0.5 text-[9px] text-white rounded"
                                  />
                                  <button onClick={() => handleAddTag(inv, 'invoice')} className="text-emerald-400 hover:text-emerald-300 cursor-pointer"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => setTagInputDocId(null)} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setTagInputDocId(inv.id); setTagInputValue(''); }}
                                  className="text-[10px] text-blue-400 hover:text-blue-300 font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Col 23: Scanned Documents */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="text-[10px] text-gray-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/5">
                              0 Attached
                            </span>
                          </td>

                          {/* Col 24: Workflow Name */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            Tax Invoicing & GST Flow
                          </td>

                          {/* Col 25: Current Assignee */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                              <span>{inv.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 26: Tax Name */}
                          <td className="py-2.5 px-3 text-gray-400 font-mono text-[10px] whitespace-nowrap">
                            GST 18% (CGST 9% + SGST 9%)
                          </td>

                          {/* Col 27: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          <td className={cn(
                            "py-2.5 px-3 text-center whitespace-nowrap sticky right-0 z-20 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            isSelected
                              ? "bg-[#141b2b] group-hover:bg-[#1c2438]"
                              : "bg-[#0c0d15] group-hover:bg-[#161824]"
                          )}>
                            <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                              {/* 1. Quick Preview Eye */}
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickPreviewQuote(inv);
                                  setQuickPreviewDocType('invoice');
                                }}
                                title="Quick Preview Drawer"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* 2. Open Full Document */}
                              <button
                                type="button"
                                onClick={() => handleViewDoc(inv, 'invoice')}
                                title="Open Full Document"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              {/* 3. Edit Invoice */}
                              <button
                                type="button"
                                onClick={() => handleEditDoc(inv, 'invoice')}
                                title="Edit Tax Invoice"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. Record Payment Shortcut */}
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(inv)}
                                title="Record Payment"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                              </button>

                              {/* 5. 3-Dots Menu Trigger (MoreHorizontal) */}
                              <button
                                type="button"
                                onClick={() => setActiveActionMenuInvoiceId(activeActionMenuInvoiceId === inv.id ? null : inv.id)}
                                title="More Actions (18 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuInvoiceId === inv.id ? "bg-blue-500 text-white font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 18-Action Popover Menu (PDF Pages 9-10) ─────────── */}
                              {activeActionMenuInvoiceId === inv.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionMenuInvoiceId(null);
                                    }}
                                  />
                                  <div
                                    className="absolute right-0 top-full mt-1 w-64 rounded-2xl bg-[#0c0d15] border border-white/15 shadow-2xl p-1.5 z-50 text-left backdrop-blur-2xl animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-500 border-b border-white/[0.06] flex items-center justify-between">
                                      <span>Actions · {inv.id}</span>
                                      <button
                                        type="button"
                                        onClick={() => setActiveActionMenuInvoiceId(null)}
                                        className="text-gray-400 hover:text-white"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                      {/* Action 1: Quick Preview */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickPreviewQuote(inv);
                                          setQuickPreviewDocType('invoice');
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-blue-500/15 hover:text-blue-300 font-medium transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Quick Preview</span>
                                      </button>

                                      {/* Action 2: Open Full View */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(inv, 'invoice');
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Open Full Document</span>
                                      </button>

                                      {/* Action 3: Edit */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleEditDoc(inv, 'invoice');
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-300 font-medium transition-colors"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Edit Invoice</span>
                                      </button>

                                      {/* Action 4: Record Payment */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(inv);
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Record Payment</span>
                                      </button>

                                      {/* Action 5: Mark Paid */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(inv);
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Pre-filling full balance for ${inv.id} payment record.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Mark Paid</span>
                                      </button>

                                      {/* Action 6: Duplicate */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleDuplicateDoc(inv, 'invoice');
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Invoice duplicated with next sequence number.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Copy className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>Duplicate</span>
                                      </button>

                                      {/* Action 7: Send for Approval */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Invoice ${inv.id} dispatched for Admin approval.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send for Approval</span>
                                      </button>

                                      {/* Action 8: Copy Invoice Link */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(`${window.location.origin}/invoice/${inv.id}`);
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Invoice link copied to clipboard.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Share2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>Copy Invoice Link</span>
                                      </button>

                                      {/* Action 9: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleViewDoc(inv, 'invoice');
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 10: Send Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Tax invoice email dispatched to ${inv.school_name}... Delivered!`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Send className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      {/* Action 11: Send WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const phone = (inv.phone || '919840123456').replace(/[^0-9]/g, '');
                                          const msg = encodeURIComponent(`Hello ${inv.school_name},\nPlease find Murugan Enterprises Tax Invoice ${inv.id} for amount ${formatINR(inv.grand_total)}.\nThank you!`);
                                          window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`WhatsApp compose opened for ${inv.school_name}`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send WhatsApp</span>
                                      </button>

                                      {/* Action 12: Send Reminder By Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Payment reminder email sent for ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Send Reminder By Email</span>
                                      </button>

                                      {/* Action 13: Send Reminder By WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`WhatsApp reminder dispatched for ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <BellRing className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send Reminder By WhatsApp</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 14: Create Credit Note */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Credit Note draft created for Invoice ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15 font-medium transition-colors"
                                      >
                                        <FileMinus className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Create Credit Note</span>
                                      </button>

                                      {/* Action 15: Create Debit Note */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Debit Note draft created for Invoice ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-blue-300 hover:bg-blue-500/15 font-medium transition-colors"
                                      >
                                        <FilePlus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Create Debit Note</span>
                                      </button>

                                      {/* Action 16: GSTR-1 Category */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`GSTR-1 Category set to B2B Regular for Invoice ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-cyan-300 hover:bg-cyan-500/15 font-medium transition-colors"
                                      >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>GSTR-1 Category</span>
                                      </button>

                                      {/* Action 17: Convert to Purchase Order */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`PO draft initiated from Invoice ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ShoppingCart className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Convert to Purchase Order</span>
                                      </button>

                                      {/* Action 18: Generate Delivery Challan */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Delivery Challan generated for Invoice ${inv.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Truck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <span>Generate Delivery Challan</span>
                                      </button>

                                      <div className="my-1 border-t border-rose-500/20" />

                                      {/* Action 19: Cancel Invoice */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          showToast(`Invoice ${inv.id} marked as Cancelled.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-orange-400 hover:bg-orange-500/15 font-semibold transition-colors"
                                      >
                                        <XCircle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                        <span>Cancel Invoice</span>
                                      </button>

                                      {/* Action 20: Delete Invoice */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setItemToDelete({ type: 'invoice', id: inv.id, name: inv.school_name || inv.id });
                                          setDeleteModalOpen(true);
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 font-semibold transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Delete Invoice</span>
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 27) ──── */}
                        {isExpanded && (
                          <tr className="bg-black/60 border-b border-white/10">
                            <td colSpan={27} className="p-0">
                              <div className="p-4 sm:p-5 border-l-4 border-blue-400 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-blue-400 uppercase tracking-wider">Line Items Specification</span>
                                    <span className="text-[10px] font-mono text-gray-400 bg-white/[0.06] px-2 py-0.5 rounded-full font-bold">
                                      {lineItems.length} Products
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-400 flex items-center gap-4">
                                    <span>Place of Supply: <strong className="text-white font-mono">33 - Tamil Nadu</strong></span>
                                    <span>Payment Terms: <strong className="text-white">Net 30 Days</strong></span>
                                  </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-white/5">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-white/[0.03] text-gray-400 uppercase text-[10px] font-mono tracking-wider">
                                      <tr>
                                        <th className="py-2 px-3 w-10 text-center">#</th>
                                        <th className="py-2 px-3">Item & Description</th>
                                        <th className="py-2 px-3">HSN/SAC</th>
                                        <th className="py-2 px-3 text-right">Qty</th>
                                        <th className="py-2 px-3 text-right">Rate</th>
                                        <th className="py-2 px-3 text-right">GST</th>
                                        <th className="py-2 px-3 text-right">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono text-xs">
                                      {lineItems.map((it, iIdx) => {
                                        const qty = Number(it.quantity || 1);
                                        const rate = Number(it.rate || it.unit_rate || 0);
                                        const itemTotal = Number(it.total || (qty * rate * 1.05));
                                        return (
                                          <tr key={iIdx} className="hover:bg-white/[0.02]">
                                            <td className="py-2 px-3 text-center text-gray-500">{iIdx + 1}</td>
                                            <td className="py-2 px-3 font-sans">
                                              <div className="font-bold text-white">{it.name || it.item_name || 'Standard School Uniform'}</div>
                                              {it.size && it.size !== '-' && (
                                                <div className="text-[10px] text-gray-400">Size: {it.size}</div>
                                              )}
                                            </td>
                                            <td className="py-2 px-3 text-gray-400">{it.hsn || '6203'}</td>
                                            <td className="py-2 px-3 text-right text-gray-300">{qty} {it.unit || 'pcs'}</td>
                                            <td className="py-2 px-3 text-right text-gray-300">{formatINR(rate)}</td>
                                            <td className="py-2 px-3 text-right text-gray-400">{it.gst_rate || 5}%</td>
                                            <td className="py-2 px-3 text-right font-black text-white">{formatINR(itemTotal)}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* TAB 4: PAYMENT RECEIPTS (Refrens 12 Columns + Expandable Linked Invoices + 9 Actions Popover) */}
                  {activeTab === 'payments' && filteredPayments.map((p, idx) => {
                    const isExpanded = expandedRows.has(p.id);
                    const isSelected = selectedPaymentIds.has(p.id);
                    const linkedInv = invoices.find(inv => inv.id === p.invoice_id) || null;
                    const isSettled = !p.status || p.status === 'Settled' || p.status === 'Received' || p.status === 'Cleared';
                    const isPending = p.status === 'Pending Clearance';
                    const isCancelled = p.status === 'Cancelled' || p.status === 'Bounced';

                    return (
                      <React.Fragment key={p.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-emerald-500/[0.05]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectPayment(p.id)}
                              className="rounded border-white/20 bg-black/40 text-emerald-400 focus:ring-emerald-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-2.5 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-2.5 px-3 text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(p.recorded_at || p.date || p.payment_date)}
                          </td>

                          {/* Col 4: + Expand Linked Invoices toggle */}
                          <td className="py-2.5 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(p.id)}
                              title={isExpanded ? "Collapse Linked Invoices" : "Expand Linked Invoices"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer",
                                isExpanded ? "bg-emerald-400/20 text-emerald-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Payment Receipt # (Opens Receipt Modal on Click) */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setViewingReceipt(p)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-emerald-400/10 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-400/20 shadow-sm shadow-emerald-400/10 tracking-wider cursor-pointer group/recnum"
                              title="Click to Open Official Payment Receipt"
                            >
                              <span>{p.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/recnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To / School */}
                          <td className="py-2.5 px-3 min-w-[240px] whitespace-nowrap">
                            <div className="font-bold text-xs text-white group-hover:text-emerald-300 transition-colors uppercase tracking-tight">
                              {p.school_name}
                            </div>
                            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                              <span>{p.district || 'Tamil Nadu'}</span>
                              {p.invoice_id && (
                                <>
                                  <span className="text-gray-600">·</span>
                                  <span className="text-emerald-400 font-mono font-semibold">Inv: {p.invoice_id}</span>
                                </>
                              )}
                              <span className="text-gray-600">·</span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Rep: {p.canvasser_name || 'Murugan Rep'}
                              </span>
                            </div>
                          </td>

                          {/* Col 7: Amount Received */}
                          <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-400 whitespace-nowrap text-xs">
                            {formatINR(p.amount)}
                          </td>

                          {/* Col 8: Status (Refrens Badges: Settled, Pending Clearance, Cancelled) */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border",
                              isSettled && "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
                              isPending && "bg-amber-500/15 text-amber-300 border-amber-500/30",
                              isCancelled && "bg-rose-500/15 text-rose-400 border-rose-500/30"
                            )}>
                              {isSettled ? 'Settled' : isPending ? 'Pending Clearance' : 'Cancelled'}
                            </span>
                          </td>

                          {/* Col 9: Payment Mode */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center">
                              <span className="text-xs font-semibold text-gray-300">
                                {p.payment_method || p.mode || 'Bank Transfer'}
                              </span>
                              {p.reference_number && (
                                <span className="text-[10px] font-mono text-gray-500 mt-0.5">
                                  Ref: {p.reference_number}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Col 10: Receipt Email */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                              <Check className="w-3.5 h-3.5" />
                              <span>Email Delivered</span>
                            </span>
                          </td>

                          {/* Col 11: Tags */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              {(p.tags || []).map((t, tIdx) => (
                                <span key={tIdx} className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 rounded text-[9px] font-bold">
                                  <span>{t}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveTag(p, 'payment', t); }}
                                    title={`Remove ${t}`}
                                    className="text-emerald-400 hover:text-rose-400 ml-0.5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                              {tagInputDocId === p.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder="Tag..."
                                    value={tagInputValue}
                                    onChange={(e) => setTagInputValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(p, 'payment'); }}
                                    className="w-16 bg-black border border-emerald-400 px-1 py-0.5 text-[9px] text-white rounded"
                                  />
                                  <button onClick={() => handleAddTag(p, 'payment')} className="text-emerald-400 hover:text-emerald-300 cursor-pointer"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => setTagInputDocId(null)} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setTagInputDocId(p.id); setTagInputValue(''); }}
                                  className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Col 12: Tax Name */}
                          <td className="py-2.5 px-3 text-gray-400 font-mono text-[10px] whitespace-nowrap">
                            GST 18% (Applicable on Invoice)
                          </td>

                          {/* Col 13: Actions (Dedicated Sticky Right Column) */}
                          <td className={cn(
                            "py-2.5 px-3 text-center whitespace-nowrap sticky right-0 z-20 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/[0.08] shadow-[-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            isSelected
                              ? "bg-[#14231f] group-hover:bg-[#1a2e29]"
                              : "bg-[#0c0d15] group-hover:bg-[#161824]"
                          )}>
                            <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                              {/* 1. Quick Preview Eye */}
                              <button
                                type="button"
                                onClick={() => setViewingReceipt(p)}
                                title="Quick Preview Receipt"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* 2. Open Full Document */}
                              <button
                                type="button"
                                onClick={() => setViewingReceipt(p)}
                                title="Open Full Document"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              {/* 3. Download PDF */}
                              <button
                                type="button"
                                onClick={() => {
                                  setViewingReceipt(p);
                                  setTimeout(() => window.print(), 300);
                                }}
                                title="Download PDF"
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-teal-400 transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. 3-Dots Menu Trigger (MoreHorizontal) */}
                              <button
                                type="button"
                                onClick={() => setActiveActionMenuPaymentId(activeActionMenuPaymentId === p.id ? null : p.id)}
                                title="More Actions (9 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuPaymentId === p.id ? "bg-emerald-500 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 9-Action Popover Menu (PDF Page 11) ─────────────── */}
                              {activeActionMenuPaymentId === p.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-40"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveActionMenuPaymentId(null);
                                    }}
                                  />
                                  <div
                                    className="absolute right-0 top-full mt-1 w-64 rounded-2xl bg-[#0c0d15] border border-white/15 shadow-2xl p-1.5 z-50 text-left backdrop-blur-2xl animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-500 border-b border-white/[0.06] flex items-center justify-between">
                                      <span>Actions · {p.id}</span>
                                      <button
                                        type="button"
                                        onClick={() => setActiveActionMenuPaymentId(null)}
                                        className="text-gray-400 hover:text-white"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                      {/* Action 1: Quick Preview */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setViewingReceipt(p);
                                          setActiveActionMenuPaymentId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-emerald-500/15 hover:text-emerald-300 font-medium transition-colors"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Quick Preview</span>
                                      </button>

                                      {/* Action 2: Open Full View */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setViewingReceipt(p);
                                          setActiveActionMenuPaymentId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Open Full Document</span>
                                      </button>

                                      {/* Action 3: Edit */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuPaymentId(null);
                                          showToast(`Editing payment receipt ${p.id}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-300 font-medium transition-colors"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Edit Receipt</span>
                                      </button>

                                      {/* Action 4: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setViewingReceipt(p);
                                          setActiveActionMenuPaymentId(null);
                                          setTimeout(() => window.print(), 300);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 5: Send Email */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuPaymentId(null);
                                          showToast(`Payment receipt email sent to ${p.school_name}... Delivered!`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Send className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      {/* Action 6: Send WhatsApp */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const phone = (p.phone || '919840123456').replace(/[^0-9]/g, '');
                                          const msg = encodeURIComponent(`Hello ${p.school_name},\nPayment receipt of ${formatINR(p.amount)} against invoice ${p.invoice_id || 'Direct'} has been recorded by Murugan Enterprises. Receipt #: ${p.id}.\nThank you!`);
                                          window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                                          setActiveActionMenuPaymentId(null);
                                          showToast(`WhatsApp compose opened for ${p.school_name}`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-medium transition-colors"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Send WhatsApp</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 7: View Client Statement */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuPaymentId(null);
                                          showToast(`Client Statement generated for ${p.school_name}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-cyan-300 hover:bg-cyan-500/15 font-medium transition-colors"
                                      >
                                        <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>View Client Statement</span>
                                      </button>

                                      {/* Action 8: View Ledger Statement */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuPaymentId(null);
                                          showToast(`Ledger account statement opened for ${p.school_name}.`);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-purple-300 hover:bg-purple-500/15 font-medium transition-colors"
                                      >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                        <span>View Ledger Statement</span>
                                      </button>

                                      <div className="my-1 border-t border-rose-500/20" />

                                      {/* Action 9: Delete Receipt */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setItemToDelete({ type: 'payment', id: p.id, name: p.school_name || p.id });
                                          setDeleteModalOpen(true);
                                          setActiveActionMenuPaymentId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 font-semibold transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                        <span>Delete Receipt</span>
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* ── Expandable Linked Invoices Row (Colspan 13) ────── */}
                        {isExpanded && (
                          <tr className="bg-black/60 border-b border-white/10">
                            <td colSpan={13} className="p-0">
                              <div className="p-4 sm:p-5 border-l-4 border-emerald-400 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                                      Payment Allocation &amp; Linked Invoices
                                    </span>
                                    <span className="text-[10px] font-mono text-gray-400 bg-white/[0.06] px-2 py-0.5 rounded-full font-bold">
                                      Receipt #{p.id}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-400 flex items-center gap-4">
                                    <span>Method: <strong className="text-white font-medium">{p.payment_method || 'Bank Transfer (NEFT)'}</strong></span>
                                    <span>Ref #: <strong className="text-emerald-400 font-mono">{p.reference_number || 'Direct'}</strong></span>
                                    <span>Recorded By: <strong className="text-white">{p.recorded_by_name || 'Admin'}</strong></span>
                                  </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-white/5">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-white/[0.03] text-gray-400 uppercase text-[10px] font-mono tracking-wider">
                                      <tr>
                                        <th className="py-2 px-3 w-10 text-center">#</th>
                                        <th className="py-2 px-3">Linked Invoice #</th>
                                        <th className="py-2 px-3">Invoice Date</th>
                                        <th className="py-2 px-3 text-right">Invoice Total</th>
                                        <th className="py-2 px-3 text-right">Payment Received</th>
                                        <th className="py-2 px-3 text-right">Remaining Balance</th>
                                        <th className="py-2 px-3 text-center">Invoice Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono text-xs">
                                      <tr className="hover:bg-white/[0.02]">
                                        <td className="py-2.5 px-3 text-center text-gray-500">1</td>
                                        <td className="py-2.5 px-3 font-sans">
                                          <span className="font-bold text-white font-mono">{p.invoice_id || 'Direct Advance'}</span>
                                        </td>
                                        <td className="py-2.5 px-3 text-gray-400">
                                          {linkedInv ? formatDate(linkedInv.created_at || linkedInv.date) : formatDate(p.recorded_at || p.date)}
                                        </td>
                                        <td className="py-2.5 px-3 text-right text-gray-300">
                                          {linkedInv ? formatINR(linkedInv.grand_total) : formatINR(p.amount)}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-black text-emerald-400">
                                          {formatINR(p.amount)}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono text-rose-400 font-bold">
                                          {linkedInv ? formatINR(linkedInv.outstanding_balance || 0) : '₹0.00'}
                                        </td>
                                        <td className="py-2.5 px-3 text-center">
                                          <span className={cn(
                                            "px-2 py-0.5 rounded-full text-[10px] font-bold",
                                            linkedInv && (linkedInv.payment_status === 'Fully Paid' || linkedInv.status === 'Paid')
                                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                              : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                          )}>
                                            {linkedInv ? (linkedInv.payment_status || linkedInv.status || 'Settled') : 'Settled Direct'}
                                          </span>
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Empty States for Active Document Tabs */}
                  {activeTab === 'quotes' && filteredQuotes.length === 0 && (
                    <tr>
                      <td colSpan={21} className="py-12 text-center text-gray-400">
                        <FileText className="w-8 h-8 text-amber-400/50 mx-auto mb-2" />
                        <div className="font-semibold text-white">No Quotations Found</div>
                        <div className="text-xs text-gray-500 mt-1">Try adjusting your filters or search keywords.</div>
                      </td>
                    </tr>
                  )}

                  {activeTab === 'proforma' && filteredProforma.length === 0 && (
                    <tr>
                      <td colSpan={21} className="py-12 text-center text-gray-400">
                        <FileCheck className="w-8 h-8 text-purple-400/50 mx-auto mb-2" />
                        <div className="font-semibold text-white">No Proforma Invoices Found</div>
                        <div className="text-xs text-gray-500 mt-1">Try adjusting your filters or search keywords.</div>
                      </td>
                    </tr>
                  )}

                  {activeTab === 'invoices' && filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={27} className="py-12 text-center text-gray-400">
                        <Receipt className="w-8 h-8 text-blue-400/50 mx-auto mb-2" />
                        <div className="font-semibold text-white">No Tax Invoices Found</div>
                        <div className="text-xs text-gray-500 mt-1">Try adjusting your filters or search keywords.</div>
                      </td>
                    </tr>
                  )}

                  {activeTab === 'payments' && filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={13} className="py-12 text-center text-gray-400">
                        <CreditCard className="w-8 h-8 text-emerald-400/50 mx-auto mb-2" />
                        <div className="font-semibold text-white">No Payment Receipts Found</div>
                        <div className="text-xs text-gray-500 mt-1">Try adjusting your filters or record a new inward payment receipt.</div>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* ── 4. Clients & Prospects Register (PDF Pages 1-4, Refrens CRM Suite) ── */}
      {activeTab === 'clients' && (
        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
          
          {/* Top Toolbar: Search, Filters, Add Client Button */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-white/60">
              <span>Showing <strong className="text-white font-mono font-bold">1 to {filteredClients.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayClients.length}</strong> Clients &amp; Prospects</span>
              {selectedClientIds.size > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold text-[11px] border border-amber-400/40">
                  {selectedClientIds.size} Selected
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Client Search */}
              <div className="relative min-w-[200px] sm:min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search client, contact, phone..."
                  value={clientSearchTerm}
                  onChange={(e) => setClientSearchTerm(e.target.value)}
                  className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-9 pr-7 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
                />
                {clientSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setClientSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Client Type Filter */}
              <select
                value={clientTypeFilter}
                onChange={(e) => setClientTypeFilter(e.target.value)}
                className="bg-[#12141c] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-amber-400/50 cursor-pointer"
              >
                <option value="All">Type: All</option>
                <option value="Client">Client</option>
                <option value="Prospect">Prospect</option>
              </select>

              {/* Client Status Filter */}
              <select
                value={clientStatusFilter}
                onChange={(e) => setClientStatusFilter(e.target.value)}
                className="bg-[#12141c] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-amber-400/50 cursor-pointer"
              >
                <option value="All">Status: All</option>
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
                <option value="Churned">Churned</option>
              </select>

              {/* Permanent Download CSV Button (PDF Page 1) */}
              <button
                type="button"
                onClick={() => {
                  const toExport = selectedClientIds.size > 0
                    ? filteredClients.filter(c => selectedClientIds.has(c.id))
                    : filteredClients;
                  const csvRows = [
                    ['ID', 'Name', 'Type', 'Industry', 'Phone', 'Email', 'Country', 'Currency', 'Status', 'Trust Score', 'Invoiced Total', 'Paid Total'],
                    ...toExport.map(c => [
                      c.id, `"${c.name}"`, c.client_type || c.type, c.industry || 'Education', c.phone || '', c.email || '', c.country || 'IN', c.currency || 'INR', c.status || 'Active', c.trust_score || 95, c.totalInvoiced || 0, c.totalPaid || 0
                    ])
                  ];
                  const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
                  const encodedUri = encodeURI(csvContent);
                  const link = document.createElement('a');
                  link.setAttribute('href', encodedUri);
                  link.setAttribute('download', `clients_directory_${new Date().toISOString().slice(0, 10)}.csv`);
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  showToast(`Exported ${toExport.length} clients to CSV.`);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Download CSV (PDF Page 1)"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Download CSV</span>
              </button>

              {/* Primary + Add Client Button */}
              <button
                type="button"
                onClick={handleOpenAddClient}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-95 transition-all cursor-pointer ml-auto sm:ml-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Client</span>
              </button>
            </div>
          </div>

          {/* Bulk Selection Bar */}
          {selectedClientIds.size > 0 && (
            <div className="bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-amber-200 animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="font-bold">{selectedClientIds.size} of {filteredClients.length} clients selected</span>
                <button
                  type="button"
                  onClick={toggleSelectAllClients}
                  className="underline hover:text-white cursor-pointer text-[11px]"
                >
                  {selectedClientIds.size === filteredClients.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const csvRows = [
                      ['ID', 'Name', 'Type', 'Industry', 'Phone', 'Email', 'Status', 'Invoiced Total', 'Paid Total'],
                      ...filteredClients.filter(c => selectedClientIds.has(c.id)).map(c => [
                        c.id, `"${c.name}"`, c.client_type || c.type, c.industry, c.phone, c.email, c.status, c.totalInvoiced || 0, c.totalPaid || 0
                      ])
                    ];
                    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement('a');
                    link.setAttribute('href', encodedUri);
                    link.setAttribute('download', `clients_export_${new Date().toISOString().slice(0, 10)}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    showToast(`Exported ${selectedClientIds.size} clients to CSV.`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClientIds(new Set())}
                  className="text-gray-400 hover:text-white text-[11px] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Refrens 12-Column Table */}
          <div className="overflow-x-auto rounded-2xl border border-white/5">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedClientIds.size === filteredClients.length && filteredClients.length > 0}
                      onChange={toggleSelectAllClients}
                      className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-2 w-8 text-center">#</th>
                  <th className="py-3 px-3 w-12 text-center">Logo</th>
                  <th className="py-3 px-4 min-w-[220px]">Client Name</th>
                  <th className="py-3 px-3 text-center">Type</th>
                  <th className="py-3 px-3">Industry</th>
                  <th className="py-3 px-3">Phone</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-2 text-center">Country</th>
                  <th className="py-3 px-2 text-center">Currency</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Trust Score</th>
                  <th className="py-3 px-3 text-center">Last Comm</th>
                  <th className="py-3 px-4 text-center sticky right-0 bg-[#0c0d15] shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.5)] min-w-[170px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan="14" className="py-12 text-center text-gray-400">
                      <Users className="w-10 h-10 mx-auto mb-2 text-white/20" />
                      <p className="text-sm font-semibold text-white/60">No clients or prospects found</p>
                      <p className="text-xs text-white/40 mt-1">Try adjusting your search or filters, or add a new client.</p>
                      <button
                        type="button"
                        onClick={handleOpenAddClient}
                        className="mt-3 px-3 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold hover:bg-amber-400/30 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First Client</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((cl, idx) => {
                    const isSelected = selectedClientIds.has(cl.id);
                    const cType = cl.client_type || cl.type || 'Prospect';
                    const cStatus = cl.status || 'Active';
                    const trustScore = cl.trust_score || 95;
                    const isMenuOpen = activeActionMenuClientId === cl.id;

                    return (
                      <tr
                        key={cl.id}
                        className={cn(
                          "transition-colors group",
                          isSelected ? "bg-amber-400/5 hover:bg-amber-400/10" : "hover:bg-white/[0.02]"
                        )}
                      >
                        {/* Checkbox */}
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectClient(cl.id)}
                            className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                          />
                        </td>

                        {/* # */}
                        <td className="py-3 px-2 text-center text-gray-500 font-mono text-[11px]">{idx + 1}</td>

                        {/* Logo */}
                        <td className="py-3 px-3 text-center">
                          <div className={cn(
                            "w-8 h-8 rounded-xl border flex items-center justify-center font-bold text-xs mx-auto shadow-sm",
                            cType === 'Client'
                              ? "bg-gradient-to-br from-emerald-500/20 to-emerald-700/20 border-emerald-500/30 text-emerald-300"
                              : "bg-gradient-to-br from-sky-500/20 to-sky-700/20 border-sky-500/30 text-sky-300"
                          )}>
                            {cl.name.charAt(0)}
                          </div>
                        </td>

                        {/* Client Name & Subtitle */}
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleOpenClientDrawer(cl)}
                            className="text-left font-bold text-white group-hover:text-amber-300 transition-colors uppercase tracking-tight block hover:underline cursor-pointer"
                          >
                            {cl.name}
                          </button>
                          <div className="text-[10px] text-gray-400 font-mono mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-amber-400/80">{cl.id}</span>
                            <span>·</span>
                            <span>{cl.invoicesCount || 0} Invoices</span>
                            <span>·</span>
                            <span className="text-emerald-400 font-semibold">{formatINR(cl.totalInvoiced || 0)} Billed</span>
                            {cl.city && (
                              <>
                                <span>·</span>
                                <span className="text-gray-400">{cl.city}</span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Type */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            cType === 'Client'
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                          )}>
                            {cType}
                          </span>
                        </td>

                        {/* Industry */}
                        <td className="py-3 px-3 text-gray-300 whitespace-nowrap">{cl.industry || 'Education'}</td>

                        {/* Phone */}
                        <td className="py-3 px-3 font-mono text-gray-300 whitespace-nowrap">
                          {cl.phone && cl.phone !== '-' ? (
                            <a
                              href={`tel:${cl.phone}`}
                              className="hover:text-amber-300 hover:underline flex items-center gap-1"
                              title="Click to call"
                            >
                              <Phone className="w-3 h-3 text-gray-500" />
                              <span>{cl.phone}</span>
                            </a>
                          ) : (
                            <span className="text-gray-600">-</span>
                          )}
                        </td>

                        {/* Email */}
                        <td className="py-3 px-4 font-mono text-gray-400 truncate max-w-[180px]">
                          {cl.email && cl.email !== '-' ? (
                            <span
                              onClick={() => {
                                navigator.clipboard.writeText(cl.email);
                                showToast(`Copied email "${cl.email}"`);
                              }}
                              className="hover:text-white cursor-pointer flex items-center gap-1"
                              title="Click to copy email"
                            >
                              <Mail className="w-3 h-3 text-gray-500 shrink-0" />
                              <span className="truncate">{cl.email}</span>
                            </span>
                          ) : (
                            <span className="text-gray-600">-</span>
                          )}
                        </td>

                        {/* Country */}
                        <td className="py-3 px-2 text-center font-bold text-gray-300 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px]">
                            {cl.country || 'IN'}
                          </span>
                        </td>

                        {/* Currency */}
                        <td className="py-3 px-2 text-center font-bold text-amber-400 whitespace-nowrap text-[11px]">
                          {cl.currency || 'INR'}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            cStatus === 'Active' && "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                            cStatus === 'Archived' && "bg-gray-500/20 text-gray-400 border-gray-500/30",
                            cStatus === 'Churned' && "bg-rose-500/20 text-rose-400 border-rose-500/30"
                          )}>
                            {cStatus}
                          </span>
                        </td>

                        {/* Trust Score */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3 text-emerald-400" />
                            <span>{trustScore}%</span>
                          </span>
                        </td>

                        {/* Last Comm */}
                        <td className="py-3 px-3 text-center text-gray-400 text-[11px] whitespace-nowrap">
                          {cl.lastComm || 'Recent'}
                        </td>

                        {/* Actions: The 5 Refrens Shortcut Icons (Image 2) */}
                        <td className="py-3 px-4 text-center whitespace-nowrap sticky right-0 bg-[#0c0d15] group-hover:bg-[#151722] shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.5)] transition-colors">
                          <div className="flex items-center justify-center gap-1.5 text-gray-400">
                            
                            {/* 1. Eye (View Profile Drawer) */}
                            <button
                              type="button"
                              onClick={() => handleOpenClientDrawer(cl)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                              title="View Client Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* 2. ExternalLink (Open Invoices & Quotations Tab) */}
                            <button
                              type="button"
                              onClick={() => {
                                handleOpenClientDrawer(cl);
                                setClientDrawerTab('invoices');
                              }}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-300 transition-colors cursor-pointer"
                              title="Open Client Invoices & History"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>

                            {/* 3. Edit Pencil (Edit Client) */}
                            <button
                              type="button"
                              onClick={() => handleOpenEditClient(cl)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-400 transition-colors cursor-pointer"
                              title="Edit Client Profile"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* 4. Copy / Duplicate (Copy Client Details) */}
                            <button
                              type="button"
                              onClick={() => {
                                const details = `${cl.name}\nContact: ${cl.contact_person || '-'}\nPhone: ${cl.phone || '-'}\nEmail: ${cl.email || '-'}\nAddress: ${cl.address_street || ''}, ${cl.city || ''}, ${cl.state || ''} - ${cl.pincode || ''}\nGSTIN: ${cl.gstin || 'Unregistered'}`;
                                navigator.clipboard.writeText(details);
                                showToast(`Copied details for ${cl.name}`);
                              }}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                              title="Copy Client Profile to Clipboard"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            {/* 5. More Options Popover (...) */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveActionMenuClientId(isMenuOpen ? null : cl.id);
                                }}
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                                title="More Actions"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {isMenuOpen && (
                                <div
                                  className="absolute right-0 top-full mt-1.5 w-48 bg-[#141620] border border-white/15 rounded-xl shadow-2xl p-1 z-50 text-left backdrop-blur-2xl animate-in fade-in"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleOpenClientDrawer(cl);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-amber-400" />
                                    <span>View Profile</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleOpenClientDrawer(cl);
                                      setClientDrawerTab('invoices');
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
                                    <span>View Statement</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleCreateDocument('quote');
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <FilePlus2 className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Create Quotation</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleCreateDocument('invoice');
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <Receipt className="w-3.5 h-3.5 text-purple-400" />
                                    <span>Create Tax Invoice</span>
                                  </button>

                                  <div className="my-1 border-t border-white/10" />

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleArchiveClient(cl);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-gray-300 font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
                                    <span>{cl.status === 'Archived' ? 'Unarchive Client' : 'Archive Client'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuClientId(null);
                                      handleDeleteClient(cl);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 font-medium text-xs flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                    <span>Delete Client</span>
                                  </button>
                                </div>
                              )}
                            </div>

                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 5. Vendors & Suppliers Register (PDF Pages 11-13, Refrens Purchases Suite) ─ */}
      {activeTab === 'vendors' && (
        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
          
          {/* Top Toolbar: Search, Filters, Add Vendor Button */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-white/60">
              <span>Showing <strong className="text-white font-mono font-bold">1 to {filteredVendors.length}</strong> of <strong className="text-emerald-400 font-mono font-bold">{displayVendors.length}</strong> Vendors &amp; Suppliers</span>
              {selectedVendorIds.size > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 font-mono font-bold text-[11px] border border-emerald-400/40">
                  {selectedVendorIds.size} Selected
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Vendor Search */}
              <div className="relative min-w-[200px] sm:min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search vendor, contact, phone..."
                  value={vendorSearchTerm}
                  onChange={(e) => setVendorSearchTerm(e.target.value)}
                  className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-9 pr-7 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/50"
                />
                {vendorSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setVendorSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <select
                value={vendorStatusFilter}
                onChange={(e) => setVendorStatusFilter(e.target.value)}
                className="bg-[#12141c] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-emerald-400/50 cursor-pointer"
              >
                <option value="All">Status: All</option>
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
              </select>

              {/* Download CSV Button */}
              <button
                type="button"
                onClick={() => {
                  const toExport = selectedVendorIds.size > 0
                    ? filteredVendors.filter(v => selectedVendorIds.has(v.id))
                    : filteredVendors;
                  const csvRows = [
                    ['ID', 'Name', 'Industry', 'Phone', 'Email', 'Country', 'Currency', 'Status', 'Trust Score', 'Contact Person', 'GSTIN', 'City', 'State'],
                    ...toExport.map(v => [
                      v.id, `"${v.name}"`, `"${v.industry || ''}"`, v.phone || '', v.email || '', v.country || 'IN', v.currency || 'INR', v.status || 'Active', v.trust_score || 96, `"${v.contact_person || ''}"`, v.gstin || '', v.city || '', v.state || ''
                    ])
                  ];
                  const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
                  const encodedUri = encodeURI(csvContent);
                  const link = document.createElement('a');
                  link.setAttribute('href', encodedUri);
                  link.setAttribute('download', `vendors_directory_${new Date().toISOString().slice(0, 10)}.csv`);
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  showToast(`Exported ${toExport.length} vendors to CSV.`);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Download CSV"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Download CSV</span>
              </button>

              {/* Primary + Add Vendor Button */}
              <button
                type="button"
                onClick={handleOpenAddVendor}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer ml-auto sm:ml-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Vendor</span>
              </button>
            </div>
          </div>

          {/* Bulk Selection Bar */}
          {selectedVendorIds.size > 0 && (
            <div className="bg-emerald-400/10 border border-emerald-400/30 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-emerald-200 animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="font-bold">{selectedVendorIds.size} of {filteredVendors.length} vendors selected</span>
                <button
                  type="button"
                  onClick={toggleSelectAllVendors}
                  className="underline hover:text-white cursor-pointer text-[11px]"
                >
                  {selectedVendorIds.size === filteredVendors.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const toExport = filteredVendors.filter(v => selectedVendorIds.has(v.id));
                    const csvRows = [
                      ['ID', 'Name', 'Industry', 'Phone', 'Email', 'Status', 'GSTIN'],
                      ...toExport.map(v => [v.id, `"${v.name}"`, v.industry, v.phone, v.email, v.status, v.gstin])
                    ];
                    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(e => e.join(',')).join('\n');
                    const link = document.createElement('a');
                    link.setAttribute('href', encodeURI(csvContent));
                    link.setAttribute('download', `selected_vendors_${new Date().toISOString().slice(0, 10)}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    showToast(`Exported ${selectedVendorIds.size} vendors.`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/30 text-emerald-200 border border-emerald-400/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVendorIds(new Set())}
                  className="text-gray-400 hover:text-white text-[11px] cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Refrens 10-Column Vendors Table (PDF Page 12) */}
          <div className="overflow-x-auto rounded-2xl border border-white/5">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedVendorIds.size === filteredVendors.length && filteredVendors.length > 0}
                      onChange={toggleSelectAllVendors}
                      className="rounded border-white/20 bg-white/5 text-emerald-400 focus:ring-emerald-400/50 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-2 w-8 text-center">#</th>
                  <th className="py-3 px-3 w-12 text-center">Logo</th>
                  <th className="py-3 px-4 min-w-[220px]">Vendor Name</th>
                  <th className="py-3 px-3">Industry</th>
                  <th className="py-3 px-3">Phone</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-2 text-center">Country</th>
                  <th className="py-3 px-2 text-center">Vendor Currency</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Last Comm</th>
                  <th className="py-3 px-4 text-center sticky right-0 bg-[#0c0d15] shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.5)] min-w-[200px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="py-12 text-center text-gray-400">
                      <Building2 className="w-10 h-10 mx-auto mb-2 text-white/20" />
                      <p className="text-sm font-semibold text-white/60">No vendors or suppliers found</p>
                      <p className="text-xs text-white/40 mt-1">Try adjusting your search or filters, or add a new vendor.</p>
                      <button
                        type="button"
                        onClick={handleOpenAddVendor}
                        className="mt-3 px-3 py-1.5 rounded-xl bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold hover:bg-emerald-400/30 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First Vendor</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredVendors.map((v, idx) => {
                    const isSelected = selectedVendorIds.has(v.id);
                    const isMenuOpen = activeActionMenuVendorId === v.id;

                    return (
                      <tr
                        key={v.id}
                        className={cn(
                          "transition-colors group",
                          isSelected ? "bg-emerald-400/5 hover:bg-emerald-400/10" : "hover:bg-white/[0.02]"
                        )}
                      >
                        {/* Checkbox */}
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectVendor(v.id)}
                            className="rounded border-white/20 bg-white/5 text-emerald-400 focus:ring-emerald-400/50 cursor-pointer"
                          />
                        </td>

                        {/* # */}
                        <td className="py-3 px-2 text-center text-gray-500 font-mono text-[11px]">{idx + 1}</td>

                        {/* Logo */}
                        <td className="py-3 px-3 text-center">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-700/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-center font-bold text-xs mx-auto shadow-sm">
                            {v.name.charAt(0)}
                          </div>
                        </td>

                        {/* Vendor Name & Subtitle */}
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleOpenVendorDrawer(v)}
                            className="text-left font-bold text-white group-hover:text-emerald-300 transition-colors uppercase tracking-tight block hover:underline cursor-pointer"
                          >
                            {v.name}
                          </button>
                          <div className="text-[10px] text-gray-400 font-mono mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-emerald-400/80">{v.id}</span>
                            <span>·</span>
                            <span>{v.purchasesCount || 0} Bills</span>
                            <span>·</span>
                            <span className="text-emerald-400 font-semibold">{formatINR(v.totalPurchased || 0)} Purchased</span>
                            {v.city && (
                              <>
                                <span>·</span>
                                <span className="text-gray-400">{v.city}</span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Industry */}
                        <td className="py-3 px-3 text-gray-300 whitespace-nowrap">{v.industry || 'Manufacturing'}</td>

                        {/* Phone */}
                        <td className="py-3 px-3 font-mono text-gray-300 whitespace-nowrap">
                          {v.phone && v.phone !== '-' ? (
                            <a
                              href={`tel:${v.phone}`}
                              className="hover:text-emerald-300 hover:underline flex items-center gap-1"
                              title="Click to call"
                            >
                              <Phone className="w-3 h-3 text-gray-500" />
                              <span>{v.phone}</span>
                            </a>
                          ) : (
                            <span className="text-gray-600">-</span>
                          )}
                        </td>

                        {/* Email */}
                        <td className="py-3 px-4 font-mono text-gray-400 truncate max-w-[180px]">
                          {v.email && v.email !== '-' ? (
                            <span
                              onClick={() => {
                                navigator.clipboard.writeText(v.email);
                                showToast(`Copied email "${v.email}"`);
                              }}
                              className="hover:text-white cursor-pointer flex items-center gap-1"
                              title="Click to copy email"
                            >
                              <Mail className="w-3 h-3 text-gray-500 shrink-0" />
                              <span className="truncate">{v.email}</span>
                            </span>
                          ) : (
                            <span className="text-gray-600">-</span>
                          )}
                        </td>

                        {/* Country */}
                        <td className="py-3 px-2 text-center font-bold text-gray-300 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px]">
                            {v.country || 'IN'}
                          </span>
                        </td>

                        {/* Currency */}
                        <td className="py-3 px-2 text-center font-bold text-emerald-400 whitespace-nowrap text-[11px]">
                          {v.currency || 'INR'}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            v.status === 'Active'
                              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                              : "bg-gray-500/20 text-gray-400 border-gray-500/30"
                          )}>
                            {v.status || 'Active'}
                          </span>
                        </td>

                        {/* Last Comm */}
                        <td className="py-3 px-3 text-center text-gray-400 text-[11px] whitespace-nowrap">
                          {v.lastComm || 'Recent'}
                        </td>

                        {/* Actions: The 5 Shortcuts (PDF Page 12) + 13-Action Popover (PDF Page 13) */}
                        <td className="py-3 px-4 text-center whitespace-nowrap sticky right-0 bg-[#0c0d15] group-hover:bg-[#151722] shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.5)] transition-colors">
                          <div className="flex items-center justify-center gap-1.5 text-gray-400 relative">
                            
                            {/* 1. Eye (View Vendor Profile Drawer) */}
                            <button
                              type="button"
                              onClick={() => handleOpenVendorDrawer(v)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                              title="View Vendor Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* 2. ShieldCheck (View Trust Score) */}
                            <button
                              type="button"
                              onClick={() => showToast(`Vendor "${v.name}" Trust Score: ${v.trust_score || 96}% Tier-1 Verified Supplier`)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-emerald-400 transition-colors cursor-pointer"
                              title="View Trust Score"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            </button>

                            {/* 3. Edit Pencil (Edit Vendor) */}
                            <button
                              type="button"
                              onClick={() => handleOpenEditVendor(v)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-400 transition-colors cursor-pointer"
                              title="Edit Vendor"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* 4. Archive */}
                            <button
                              type="button"
                              onClick={() => handleToggleArchiveVendor(v)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-purple-400 transition-colors cursor-pointer"
                              title={v.status === 'Active' ? 'Archive Vendor' : 'Unarchive Vendor'}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>

                            {/* 5. More Actions 3-Dots */}
                            <button
                              type="button"
                              onClick={() => setActiveActionMenuVendorId(isMenuOpen ? null : v.id)}
                              className={cn(
                                "p-1.5 rounded-lg transition-colors cursor-pointer",
                                isMenuOpen ? "bg-emerald-400 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                              )}
                              title="More Options"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>

                            {/* ── 13-Action Popover Menu (PDF Page 13) ─────────────── */}
                            {isMenuOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveActionMenuVendorId(null);
                                  }}
                                />
                                <div
                                  className="absolute right-0 top-full mt-1 w-64 rounded-2xl bg-[#0c0d15] border border-white/15 shadow-2xl p-1.5 z-50 text-left backdrop-blur-2xl animate-in fade-in zoom-in-95"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-500 border-b border-white/[0.06] flex items-center justify-between">
                                    <span>Vendor Actions</span>
                                    <button
                                      type="button"
                                      onClick={() => setActiveActionMenuVendorId(null)}
                                      className="text-gray-400 hover:text-white"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                    {/* Action 1: View Vendor */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleOpenVendorDrawer(v);
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                      <span>View Vendor</span>
                                    </button>

                                    {/* Action 2: Link Contact */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Contact linked for ${v.name}`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                    >
                                      <Link2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      <span>Link Contact</span>
                                    </button>

                                    {/* Action 3: Edit */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleOpenEditVendor(v);
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-300 font-medium transition-colors"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                      <span>Edit</span>
                                    </button>

                                    {/* Action 4: Archive */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleToggleArchiveVendor(v);
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-purple-300 font-medium transition-colors"
                                    >
                                      <Archive className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                      <span>{v.status === 'Active' ? 'Archive' : 'Unarchive'}</span>
                                    </button>

                                    <div className="my-1 border-t border-white/[0.06]" />

                                    {/* Action 5: Vendor Statement */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Vendor statement exported for ${v.name}.`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-cyan-300 font-medium transition-colors"
                                    >
                                      <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>Vendor Statement</span>
                                    </button>

                                    {/* Action 6: Ledger Statement */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Ledger account statement opened for ${v.name}.`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-emerald-300 font-medium transition-colors"
                                    >
                                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      <span>Ledger Statement</span>
                                    </button>

                                    {/* Action 7: View Party Transaction Report */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Party transaction report generated for ${v.name}.`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-blue-300 font-medium transition-colors"
                                    >
                                      <ArrowLeftRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                      <span>View Party Transaction Report</span>
                                    </button>

                                    {/* Action 8: Activity History */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Activity audit log displayed for ${v.name}.`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-300 font-medium transition-colors"
                                    >
                                      <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                      <span>Activity History</span>
                                    </button>

                                    <div className="my-1 border-t border-white/[0.06]" />

                                    {/* Action 9: See All Invoices */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleOpenVendorDrawer(v);
                                        setVendorDrawerTab('purchases');
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                    >
                                      <Receipt className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                      <span>See All Invoices</span>
                                    </button>

                                    {/* Action 10: See All Quotations */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Filtered quotations for ${v.name}.`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                    >
                                      <FileCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                      <span>See All Quotations</span>
                                    </button>

                                    <div className="my-1 border-t border-white/[0.06]" />

                                    {/* Action 11: Create Expenditure */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        setActiveTab('purchases');
                                        showToast(`Opening new expenditure entry for ${v.name}`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-emerald-300 hover:bg-emerald-500/15 font-semibold transition-colors"
                                    >
                                      <PlusCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      <span>Create Expenditure</span>
                                    </button>

                                    {/* Action 12: Create Purchase Order */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveActionMenuVendorId(null);
                                        showToast(`Purchase order workflow initialized for ${v.name}`);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-cyan-300 hover:bg-cyan-500/15 font-semibold transition-colors"
                                    >
                                      <ShoppingBag className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                      <span>Create Purchase Order</span>
                                    </button>

                                    <div className="my-1 border-t border-rose-500/20" />

                                    {/* Action 13: Remove as Vendor */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleDeleteVendor(v);
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 font-semibold transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                      <span>Remove as Vendor</span>
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}

                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 6. Purchases & Expenses Register (PDF Pages 13-16, Refrens Suite Batch 7) ─ */}
      {activeTab === 'purchases' && (
        <div className="space-y-4">

          {/* ── 6.1 Collapsible Purchases and Expenses Summary Accordion (PDF Page 14) ── */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setShowPurchaseSummary(prev => !prev)}
              className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2">
                <ChevronDown className={cn("w-4 h-4 text-emerald-400 transition-transform duration-200", !showPurchaseSummary && "-rotate-90 text-gray-500")} />
                <span className="text-xs font-black uppercase tracking-wider text-white">Purchases and Expenses Summary</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                  {purchaseMetrics.count} Bills
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="text-gray-400">Total: <strong className="text-white">{formatINR(purchaseMetrics.totalAmount)}</strong></span>
                <span className="text-gray-400 hidden sm:inline">Due: <strong className="text-amber-400">{formatINR(purchaseMetrics.totalDue)}</strong></span>
              </div>
            </button>

            {showPurchaseSummary && (
              <div className="p-4 pt-1 border-t border-white/[0.06] grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Total Expenses</div>
                  <div className="text-base sm:text-lg font-mono font-black text-white mt-1">{formatINR(purchaseMetrics.totalAmount)}</div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">All vendor consignments</div>
                </div>
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Total Paid</div>
                  <div className="text-base sm:text-lg font-mono font-black text-emerald-400 mt-1">{formatINR(purchaseMetrics.totalPaid)}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">Disbursed to suppliers</div>
                </div>
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Outstanding Due</div>
                  <div className="text-base sm:text-lg font-mono font-black text-amber-400 mt-1">{formatINR(purchaseMetrics.totalDue)}</div>
                  <div className="text-[10px] text-amber-400/80 mt-0.5">Remaining payable balance</div>
                </div>
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Overdue Bills</div>
                  <div className="text-base sm:text-lg font-mono font-black text-rose-400 mt-1">{formatINR(purchaseMetrics.totalOverdue)}</div>
                  <div className="text-[10px] text-rose-400/80 mt-0.5">Pending past payment terms</div>
                </div>
              </div>
            )}
          </div>

          {/* ── 6.2 Collapsible Purchases and Expenses Graph Accordion (PDF Page 14) ── */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setShowPurchaseGraph(prev => !prev)}
              className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2">
                <ChevronDown className={cn("w-4 h-4 text-emerald-400 transition-transform duration-200", !showPurchaseGraph && "-rotate-90 text-gray-500")} />
                <span className="text-xs font-black uppercase tracking-wider text-white">Purchases and Expenses Graph</span>
              </div>
              <span className="text-[10px] text-gray-400 font-mono">Monthly Outward Volume &amp; Vendor Analytics</span>
            </button>

            {showPurchaseGraph && (
              <div className="p-4 pt-1 border-t border-white/[0.06]">
                <RefrensFinancialGraph
                  title="Purchases &amp; Expenses Outflow"
                  invoices={displayPurchases.map(p => ({
                    invoice_date: p.expenseDate,
                    created_at: p.expenseDate,
                    grand_total: p.amount,
                    paid_amount: p.amountPaid,
                    status: p.status
                  }))}
                />
              </div>
            )}
          </div>

          {/* ── 6.3 Refrens Eagle Banner (PDF Page 14 & 15) ────────────────────────── */}
          <div className="bg-gradient-to-r from-purple-950/40 via-indigo-950/30 to-blue-950/20 border border-purple-500/30 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-lg">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 font-bold shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-white tracking-tight">Refrens Eagle: </span>
                <span className="text-purple-200/90 font-medium">Automatically Capture Bills from WhatsApp &amp; Email - Just review &amp; save. No manual typing or uploading!</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => showToast('Refrens Eagle WhatsApp forwarding gateway is active for murugan@enterprises.in')}
              className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-bold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
            >
              Configure WhatsApp &amp; Email
            </button>
          </div>

          {/* ── 6.4 Purchases & Expenses Register Table Container ──────────────────── */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
            
            {/* Top Stats Bar & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <span>
                  Showing <strong className="text-white font-mono font-bold">1 to {filteredPurchases.length}</strong> of <strong className="text-emerald-400 font-mono font-bold">{displayPurchases.length}</strong> Purchase and Expense
                </span>
                {selectedPurchaseIds.size > 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold text-[11px] border border-emerald-500/40">
                    {selectedPurchaseIds.size} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPurchasesCSV}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download As</span>
                  <ChevronDown className="w-3 h-3 text-white/40" />
                </button>
                <button
                  type="button"
                  onClick={toggleExpandAllPurchases}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Expand / collapse all line item drawers"
                >
                  {expandedPurchaseIds.size === filteredPurchases.length ? (
                    <>
                      <Minus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Collapse All Items</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Expand All Items</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddPurchase}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-extrabold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Add Expense</span>
                </button>
              </div>
            </div>

            {/* 26-Column Refrens Purchases Table (PDF Page 13) */}
            <div className="overflow-x-auto rounded-2xl border border-white/5 relative">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px] whitespace-nowrap">
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedPurchaseIds.size > 0 && selectedPurchaseIds.size === filteredPurchases.length}
                        onChange={toggleSelectAllPurchases}
                        className="rounded border-white/20 bg-white/5 text-emerald-400 focus:ring-emerald-400/20 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-2 text-center w-8">#</th>
                    <th className="py-3 px-3">Expense Date ↑ ∇</th>
                    <th className="py-3 px-3 text-center">+ Expand Line Items</th>
                    <th className="py-3 px-3">Invoice # ↑ ∇</th>
                    <th className="py-3 px-4">Vendor ∇</th>
                    <th className="py-3 px-3 text-right">Amount ↑ ∇</th>
                    <th className="py-3 px-3 text-center">Status ∇</th>
                    <th className="py-3 px-3">Payment Date ↑ ∇</th>
                    <th className="py-3 px-3">Expenditure ID ∇</th>
                    <th className="py-3 px-3">Created At ↓ ∇</th>
                    <th className="py-3 px-3 text-center">Acknowledged ∇</th>
                    <th className="py-3 px-3 text-center">Petty Expenditure ∇</th>
                    <th className="py-3 px-3 text-center">Acceptance Status ∇</th>
                    <th className="py-3 px-3 text-center">Email Vendor</th>
                    <th className="py-3 px-3 text-center">Reverse Charge ∇</th>
                    <th className="py-3 px-3 text-right">Sub Total ↑ ∇</th>
                    <th className="py-3 px-3 text-right">Expenditure Amount in INR</th>
                    <th className="py-3 px-3">Tags ∇</th>
                    <th className="py-3 px-3 text-center">Scanned Documents</th>
                    <th className="py-3 px-3 text-center">Workflow Name</th>
                    <th className="py-3 px-3 text-center">Current Assignee</th>
                    <th className="py-3 px-3 text-center">Current Stage</th>
                    <th className="py-3 px-3 text-center">Current Status</th>
                    <th className="py-3 px-3 text-center">Tax Name</th>
                    <th className="py-3 px-3 text-center sticky right-0 bg-[#0c0d15] z-20 shadow-[-12px_0_16px_rgba(0,0,0,0.6)] w-[170px] min-w-[170px]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={26} className="py-12 text-center text-gray-500">
                        <ShoppingBag className="w-10 h-10 mx-auto text-gray-600 mb-2 opacity-50" />
                        <div className="text-sm font-semibold text-gray-400">No purchases or expense bills found</div>
                        <div className="text-xs text-gray-600 mt-1">Try adjusting your filters or record a new expense bill.</div>
                        <button
                          type="button"
                          onClick={handleOpenAddPurchase}
                          className="mt-3 px-3.5 py-1.5 rounded-xl bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold hover:bg-emerald-400/30 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Record First Expense</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map((pb, idx) => {
                      const isExpanded = expandedPurchaseIds.has(pb.id);
                      const isSelected = selectedPurchaseIds.has(pb.id);

                      return (
                        <React.Fragment key={pb.id}>
                          <tr className={cn(
                            "hover:bg-white/[0.02] transition-colors group",
                            isSelected && "bg-emerald-500/[0.06]"
                          )}>
                            {/* Checkbox */}
                            <td className="py-3.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectPurchase(pb.id)}
                                className="rounded border-white/20 bg-white/5 text-emerald-400 focus:ring-emerald-400/20 cursor-pointer"
                              />
                            </td>

                            {/* # Index */}
                            <td className="py-3.5 px-2 text-center text-gray-500 font-mono font-medium">{idx + 1}</td>

                            {/* Expense Date */}
                            <td className="py-3.5 px-3 text-gray-300 font-medium whitespace-nowrap">{pb.expenseDate}</td>

                            {/* + Expand Toggle */}
                            <td className="py-3.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => toggleExpandPurchase(pb.id)}
                                className={cn(
                                  "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer mx-auto",
                                  isExpanded ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-white/[0.04] text-gray-400 hover:text-white hover:bg-white/10"
                                )}
                                title={isExpanded ? "Collapse items breakdown" : "Expand items breakdown (Men/Women sections)"}
                              >
                                {isExpanded ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                              </button>
                            </td>

                            {/* Invoice # */}
                            <td className="py-3.5 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                              {pb.invoiceNumber}
                            </td>

                            {/* Vendor */}
                            <td className="py-3.5 px-4 font-bold text-white group-hover:text-emerald-300 transition-colors uppercase tracking-tight whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  const vMatch = displayVendors.find(v => v.name.toLowerCase() === pb.vendorName.toLowerCase() || v.id === pb.vendorId);
                                  if (vMatch) handleOpenVendorDrawer(vMatch);
                                  else showToast(`Vendor profile for ${pb.vendorName}`);
                                }}
                                className="hover:underline text-left cursor-pointer"
                              >
                                {pb.vendorName}
                              </button>
                            </td>

                            {/* Amount */}
                            <td className="py-3.5 px-3 text-right font-mono font-black text-white whitespace-nowrap">
                              {formatINR(pb.amount)}
                            </td>

                            {/* Status (with Due Date Underneath per PDF Page 13) */}
                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                              <div className="flex flex-col items-center gap-0.5">
                                <div className="flex items-center gap-1">
                                  <span className={cn(
                                    "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                    pb.status === 'Paid' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                                    pb.isOverdue || pb.status === 'Overdue' ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                                    pb.status === 'Part Paid' ? "bg-blue-500/20 text-blue-300 border-blue-500/30" :
                                    "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                  )}>
                                    {pb.status}
                                  </span>
                                  {pb.isOverdue && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-600/30 text-rose-200 border border-rose-500/40">
                                      Overdue
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-gray-400 font-normal">
                                  Due on {pb.dueDate}
                                </span>
                              </div>
                            </td>

                            {/* Payment Date */}
                            <td className="py-3.5 px-3 text-gray-300 font-medium whitespace-nowrap">{pb.paymentDate || '-'}</td>

                            {/* Expenditure ID */}
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="font-mono font-bold text-white text-xs">#{pb.id}</div>
                              <div className="text-[10px] text-gray-500">Created on {pb.expenseDate}</div>
                            </td>

                            {/* Created At */}
                            <td className="py-3.5 px-3 text-gray-400 whitespace-nowrap">{pb.expenseDate}</td>

                            {/* Acknowledged */}
                            <td className="py-3.5 px-3 text-center">
                              <span className="inline-flex items-center justify-center p-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" title="Acknowledged">
                                <FileCheck className="w-3.5 h-3.5" />
                              </span>
                            </td>

                            {/* Petty Expenditure */}
                            <td className="py-3.5 px-3 text-center text-gray-400">{pb.pettyExpenditure || 'No'}</td>

                            {/* Acceptance Status */}
                            <td className="py-3.5 px-3 text-center text-gray-400">{pb.acceptanceStatus || '-'}</td>

                            {/* Email Vendor */}
                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                              {pb.emailStatus === 'Sent' ? (
                                <span className="text-emerald-400 font-medium flex items-center justify-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Sent</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    showToast(`Expense statement dispatched to ${pb.vendorName}`);
                                  }}
                                  className="text-gray-400 hover:text-emerald-300 font-medium cursor-pointer"
                                >
                                  Not Sent <span className="text-emerald-400 underline">(Send)</span>
                                </button>
                              )}
                            </td>

                            {/* Reverse Charge */}
                            <td className="py-3.5 px-3 text-center text-gray-400">{pb.reverseCharge || 'No'}</td>

                            {/* Sub Total */}
                            <td className="py-3.5 px-3 text-right font-mono text-gray-300 whitespace-nowrap">
                              {formatINR(pb.subtotal || pb.amount)}
                            </td>

                            {/* Expenditure Amount in INR */}
                            <td className="py-3.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                              {formatINR(pb.amount)}
                            </td>

                            {/* Tags */}
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                {(pb.tags || []).map(t => (
                                  <span key={t} className="px-1.5 py-0.5 rounded text-[10px] bg-white/5 border border-white/10 text-gray-300">
                                    {t}
                                  </span>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => showToast(`Add tags to purchase bill #${pb.id}`)}
                                  className="text-[10px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              </div>
                            </td>

                            {/* Scanned Documents */}
                            <td className="py-3.5 px-3 text-center text-gray-400 whitespace-nowrap">
                              {pb.scannedDocuments && pb.scannedDocuments !== '-' ? (
                                <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[10px] font-mono">
                                  {pb.scannedDocuments}
                                </span>
                              ) : '-'}
                            </td>

                            {/* Workflow Name */}
                            <td className="py-3.5 px-3 text-center text-gray-500">{pb.workflowName || '-'}</td>

                            {/* Current Assignee */}
                            <td className="py-3.5 px-3 text-center text-gray-500">{pb.currentAssignee || '-'}</td>

                            {/* Current Stage */}
                            <td className="py-3.5 px-3 text-center text-gray-500">{pb.currentStage || '-'}</td>

                            {/* Current Status */}
                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                              <span className={cn(
                                "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                pb.currentStatus === 'Approved' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                              )}>
                                {pb.currentStatus || 'Pending'}
                              </span>
                            </td>

                            {/* Tax Name */}
                            <td className="py-3.5 px-3 text-center font-mono text-gray-400">{pb.taxName || 'GST'}</td>

                            {/* ── Sticky Right Action Column (Zero Overlap) ─────────── */}
                            <td className="py-3.5 px-3 text-center sticky right-0 bg-[#0c0d15] group-hover:bg-[#141522] transition-colors z-20 shadow-[-12px_0_16px_rgba(0,0,0,0.6)] w-[170px] min-w-[170px] whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                                
                                {/* Quick Preview shortcut */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-white hover:text-emerald-300 transition-colors cursor-pointer"
                                  title="Quick Preview (PDF Page 14)"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                {/* Open Full View shortcut */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                  title="Open Full Statement"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>

                                {/* Edit shortcut */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                                  title="Edit Expense Bill"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {/* History / Payout shortcut */}
                                <button
                                  type="button"
                                  onClick={() => handleMarkPaidPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                                  title="Record Payment / Mark Paid"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                </button>

                                {/* 15-Action Popover Menu Trigger (PDF Page 15) */}
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() => setActiveActionMenuPurchaseId(prev => prev === pb.id ? null : pb.id)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                    title="More Options"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>

                                  {/* 15-Action Popover Menu on ... (PDF Page 15) */}
                                  <AnimatePresence>
                                    {activeActionMenuPurchaseId === pb.id && (
                                      <motion.div
                                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                                        transition={{ duration: 0.15 }}
                                        className="absolute right-0 top-full mt-1.5 w-64 bg-[#141522] border border-white/15 rounded-2xl shadow-2xl p-1.5 z-50 text-left backdrop-blur-3xl"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2.5 py-1 border-b border-white/10 flex items-center justify-between">
                                          <span>Bill #{pb.id}</span>
                                          <span className="text-emerald-400 font-mono">{formatINR(pb.amount)}</span>
                                        </div>

                                        <div className="py-1 space-y-0.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              setQuickPreviewPurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Eye className="w-3.5 h-3.5 text-blue-400" />
                                            <span>Quick Preview</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              setQuickPreviewPurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                                            <span>Open</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              handleOpenEditPurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Edit</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              handleMarkPaidPurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-emerald-400 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                            <span>Mark Paid</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              handleDuplicatePurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Copy className="w-3.5 h-3.5 text-teal-400" />
                                            <span>Duplicate</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Bill #${pb.id} submitted for managerial approval`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Plus className="w-3.5 h-3.5 text-indigo-400" />
                                            <span>Send for Approval</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              navigator.clipboard?.writeText?.(window.location.href);
                                              showToast('Purchases and Expenses link copied to clipboard.');
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Link2 className="w-3.5 h-3.5 text-blue-400" />
                                            <span>Copy Purchases and Expenses link</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              handleExportPurchasesCSV();
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                                            <span>Download</span>
                                          </button>

                                          <div className="my-1 border-t border-white/10" />

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Dispatched bill #${pb.id} via Email to ${pb.vendorName}`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Mail className="w-3.5 h-3.5 text-cyan-400" />
                                            <span>Send Email</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Dispatched bill #${pb.id} via WhatsApp to supplier desk`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-emerald-400 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                                            <span>Send Whatsapp</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Payment receipt generated and dispatched for #${pb.id}`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Receipt className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Send Payment Receipt</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Recorded payment removed from bill #${pb.id}`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-amber-300 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Remove Payment</span>
                                          </button>

                                          <div className="my-1 border-t border-white/10" />

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              handleDeletePurchase(pb);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-rose-500/20 text-rose-400 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                            <span>Delete</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Purchase bill #${pb.id} marked as cancelled`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-gray-400 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <XCircle className="w-3.5 h-3.5 text-gray-400" />
                                            <span>Cancel</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setActiveActionMenuPurchaseId(null);
                                              showToast(`Convert bill #${pb.id} to new document`);
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-amber-400/20 text-amber-300 font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                                          >
                                            <div className="flex items-center gap-2">
                                              <FilePlus className="w-3.5 h-3.5 text-amber-400" />
                                              <span>Convert to New Document</span>
                                            </div>
                                            <Sparkles className="w-3 h-3 text-amber-400" />
                                          </button>
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              </div>
                            </td>
                          </tr>

                          {/* ── 6.5 Expandable Line Items Drawer (Item Grouping Engine) ──── */}
                          {isExpanded && (
                            <tr className="bg-black/40 border-b border-white/10">
                              <td colSpan={26} className="p-4 sm:p-5">
                                <div className="space-y-4">
                                  
                                  {/* Drawer Header with Item Count & Groups */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                        <Layers className="w-3.5 h-3.5" />
                                        <span>Grouped Line Items Breakdown</span>
                                      </span>
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold border border-purple-500/30">
                                        {pb.groups.length} Item Groups
                                      </span>
                                    </div>
                                    <div className="text-xs font-mono text-gray-400">
                                      Supplier: <strong className="text-white">{pb.vendorName}</strong> | Invoice: <strong className="text-emerald-400">{pb.invoiceNumber}</strong>
                                    </div>
                                  </div>

                                  {/* Render Each Group (WOMENS, MENS, etc.) */}
                                  {pb.groups && pb.groups.length > 0 ? (
                                    <div className="space-y-5">
                                      {pb.groups.map((group, gIdx) => {
                                        // Compute group subtotals
                                        const groupQty = (group.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
                                        const groupAmount = (group.items || []).reduce((acc, it) => acc + (Number(it.amount) || ((Number(it.quantity) || 0) * (Number(it.rate) || 0))), 0);
                                        const groupTotal = (group.items || []).reduce((acc, it) => acc + (Number(it.total) || (Number(it.amount) || 0) * 1.05), 0);

                                        return (
                                          <div key={group.name || gIdx} className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden shadow-sm">
                                            
                                            {/* Group Title Bar */}
                                            <div className="bg-gradient-to-r from-purple-900/40 via-purple-950/30 to-transparent px-4 py-2 border-b border-white/10 flex items-center justify-between">
                                              <span className="text-xs font-black uppercase tracking-widest text-purple-200">
                                                {group.name}
                                              </span>
                                              <span className="text-[10px] text-purple-300/80 font-mono">
                                                {(group.items || []).length} items in section
                                              </span>
                                            </div>

                                            {/* Group Items Table */}
                                            <table className="w-full text-left text-xs border-collapse">
                                              <thead>
                                                <tr className="bg-white/[0.01] border-b border-white/5 text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                                                  <th className="py-2.5 px-3 w-8 text-center">#</th>
                                                  <th className="py-2.5 px-3">Item Description</th>
                                                  <th className="py-2.5 px-3">HSN/SAC</th>
                                                  <th className="py-2.5 px-3 text-center">Size</th>
                                                  <th className="py-2.5 px-3 text-center">GST Rate</th>
                                                  <th className="py-2.5 px-3 text-right">Quantity</th>
                                                  <th className="py-2.5 px-3 text-center">Unit</th>
                                                  <th className="py-2.5 px-3 text-right">Rate</th>
                                                  <th className="py-2.5 px-3 text-right">Amount</th>
                                                  <th className="py-2.5 px-3 text-right">IGST</th>
                                                  <th className="py-2.5 px-3 text-right font-bold text-white">Total</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-white/[0.03]">
                                                {(group.items || []).map((item, iIdx) => {
                                                  const itQty = Number(item.quantity) || 0;
                                                  const itRate = Number(item.rate) || 0;
                                                  const itAmt = Number(item.amount) || (itQty * itRate);
                                                  const itGstRate = Number(item.gstRate ?? item.gst_rate ?? 5);
                                                  const itIgst = Number(item.igst ?? (itAmt * (itGstRate / 100)));
                                                  const itTot = Number(item.total ?? (itAmt + itIgst));

                                                  return (
                                                    <tr key={iIdx} className="hover:bg-white/[0.02] text-gray-300">
                                                      <td className="py-2 px-3 text-center text-gray-500 font-mono">{iIdx + 1}.</td>
                                                      <td className="py-2 px-3 font-semibold text-white">
                                                        {item.description}
                                                      </td>
                                                      <td className="py-2 px-3 font-mono text-gray-400">{item.hsn || '6404'}</td>
                                                      <td className="py-2 px-3 text-center font-mono font-bold text-amber-300">{item.size}</td>
                                                      <td className="py-2 px-3 text-center font-mono">{itGstRate}%</td>
                                                      <td className="py-2 px-3 text-right font-mono font-bold text-white">{itQty}</td>
                                                      <td className="py-2 px-3 text-center text-gray-400">{item.unit || 'PRS'}</td>
                                                      <td className="py-2 px-3 text-right font-mono">{formatINR(itRate)}</td>
                                                      <td className="py-2 px-3 text-right font-mono">{formatINR(itAmt)}</td>
                                                      <td className="py-2 px-3 text-right font-mono text-purple-300">{formatINR(itIgst)}</td>
                                                      <td className="py-2 px-3 text-right font-mono font-bold text-white">{formatINR(itTot)}</td>
                                                    </tr>
                                                  );
                                                })}

                                                {/* Group Subtotal Row (PDF Page 14) */}
                                                <tr className="bg-purple-950/20 border-t border-purple-500/20 font-black text-xs text-purple-200">
                                                  <td colSpan={5} className="py-2.5 px-3 text-right uppercase tracking-wider font-extrabold text-[11px]">
                                                    Sub total
                                                  </td>
                                                  <td className="py-2.5 px-3 text-right font-mono font-extrabold text-white">
                                                    {groupQty}
                                                  </td>
                                                  <td className="py-2.5 px-3 text-center text-gray-400">PRS</td>
                                                  <td className="py-2.5 px-3"></td>
                                                  <td className="py-2.5 px-3 text-right font-mono font-extrabold text-white">
                                                    {formatINR(groupAmount)}
                                                  </td>
                                                  <td className="py-2.5 px-3"></td>
                                                  <td className="py-2.5 px-3 text-right font-mono font-extrabold text-purple-300">
                                                    {formatINR(groupTotal)}
                                                  </td>
                                                </tr>
                                              </tbody>
                                            </table>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <div className="py-6 text-center text-gray-500 text-xs">
                                      No grouped items recorded for this bill.
                                    </div>
                                  )}

                                  {/* Grand Totals Block (PDF Page 14) */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10 bg-white/[0.02] p-3 rounded-2xl">
                                    <div className="text-xs text-gray-400">
                                      <span>Payment Status: </span>
                                      <strong className={cn(
                                        "font-bold",
                                        pb.status === 'Paid' ? "text-emerald-400" : "text-amber-400"
                                      )}>{pb.status}</strong>
                                      {pb.notes && <div className="text-[11px] text-gray-500 mt-0.5">{pb.notes}</div>}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                                      <div>
                                        <span className="text-gray-400">Amount: </span>
                                        <strong className="text-white">{formatINR(pb.subtotal || pb.amount)}</strong>
                                      </div>
                                      <div>
                                        <span className="text-gray-400">IGST: </span>
                                        <strong className="text-purple-300">{formatINR(pb.taxTotal || 0)}</strong>
                                      </div>
                                      <div className="border-l border-white/10 pl-4">
                                        <span className="text-gray-400">Total (INR): </span>
                                        <strong className="text-base text-white font-black">{formatINR(pb.amount)}</strong>
                                      </div>
                                      <div>
                                        <span className="text-gray-400">Paid: </span>
                                        <strong className="text-emerald-400 font-bold">({formatINR(pb.amountPaid || 0)})</strong>
                                      </div>
                                      <div>
                                        <span className="text-gray-400">Due Amount: </span>
                                        <strong className="text-amber-400 font-extrabold">{formatINR(pb.dueAmount || 0)}</strong>
                                      </div>
                                    </div>
                                  </div>

                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Pagination & Total Counter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-gray-400 border-t border-white/[0.06]">
              <div>
                Showing <strong className="text-white font-mono font-bold">1 to {filteredPurchases.length}</strong> of <strong className="text-emerald-400 font-mono font-bold">{displayPurchases.length}</strong> Purchase and Expense
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium text-xs transition-colors cursor-pointer"
                >
                  Back to Top ↑
                </button>
              </div>
            </div>

          </div>

          {/* Floating Bulk Selection Action Bar for Purchases */}
          {selectedPurchaseIds.size > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#141522] border border-emerald-500/40 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-2xl flex items-center gap-4 text-xs animate-in fade-in slide-in-from-bottom-4">
              <span className="font-bold text-white flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{selectedPurchaseIds.size} Purchase Bills Selected</span>
              </span>

              <div className="h-4 w-px bg-white/20" />

              <button
                type="button"
                onClick={handleExportPurchasesCSV}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  selectedPurchaseIds.forEach(id => {
                    const pb = displayPurchases.find(p => p.id === id);
                    if (pb) handleMarkPaidPurchase(pb);
                  });
                  setSelectedPurchaseIds(new Set());
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold border border-emerald-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Paid</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPurchaseIds(new Set())}
                className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

        </div>
      )}

      {/* ── 7. Payout Receipts Register (PDF Pages 15-16, Batch 8) ────────────────── */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          {/* A. Collapsible Payout Receipt Summary Accordion */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-xl backdrop-blur-2xl transition-all">
            <button
              type="button"
              onClick={() => setShowPayoutSummary(prev => !prev)}
              className="w-full flex items-center justify-between text-left group cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <ChevronDown className={cn("w-4 h-4 text-pink-400 transition-transform duration-200", !showPayoutSummary && "-rotate-90")} />
                <span className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors uppercase tracking-wider">
                  Payout Receipt Summary
                </span>
                <span className="text-[10px] text-gray-500 font-mono">
                  ({payoutMetrics.totalCount} Vouchers)
                </span>
              </div>
              <span className="text-[11px] text-pink-400 font-mono font-bold">
                {formatINR(payoutMetrics.totalAmount)}
              </span>
            </button>

            {showPayoutSummary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 mt-3 border-t border-white/[0.06] animate-in fade-in duration-200">
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-gray-400">Total Payouts Disbursed</div>
                  <div className="text-base font-black font-mono text-white tracking-tight">{formatINR(payoutMetrics.totalAmount)}</div>
                  <div className="text-[10px] text-gray-400">{payoutMetrics.totalCount} outward vouchers generated</div>
                </div>

                <div className="bg-emerald-500/[0.03] border border-emerald-500/10 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-emerald-400/90 flex items-center justify-between">
                    <span>Settled Payouts</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  </div>
                  <div className="text-base font-black font-mono text-emerald-400 tracking-tight">{formatINR(payoutMetrics.settledAmount)}</div>
                  <div className="text-[10px] text-emerald-400/70 font-semibold">{payoutMetrics.settledCount} vouchers settled</div>
                </div>

                <div className="bg-amber-500/[0.03] border border-amber-500/10 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-amber-400/90 flex items-center justify-between">
                    <span>Advance Payouts</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  </div>
                  <div className="text-base font-black font-mono text-amber-400 tracking-tight">{formatINR(payoutMetrics.advanceAmount)}</div>
                  <div className="text-[10px] text-amber-400/70 font-semibold">{payoutMetrics.advanceCount} advance disbursements</div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-gray-400 flex items-center justify-between">
                    <span>Cancelled / Bounced</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-500" />
                  </div>
                  <div className="text-base font-black font-mono text-gray-400 tracking-tight">{formatINR(payoutMetrics.cancelledAmount)}</div>
                  <div className="text-[10px] text-gray-400">Reversed outward payments</div>
                </div>
              </div>
            )}
          </div>

          {/* B. Main Payout Receipts Register Table Container */}
          <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
            {/* Table Header Bar (PDF Page 15 & 16) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white tracking-tight uppercase flex items-center gap-2">
                    <span>Payout Receipts</span>
                    <Eye className="w-3.5 h-3.5 text-pink-400/80 cursor-pointer" title="View options" />
                  </h3>
                  <span className="text-xs text-white/50">·</span>
                  <span className="text-xs text-white/60">
                    Showing <strong className="text-white font-mono font-bold">1 to {filteredPayouts.length}</strong> of <strong className="text-pink-400 font-mono font-bold">{displayPayouts.length}</strong> Payout Records
                  </span>
                </div>
                {selectedPayoutIds.size > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-[11px] font-mono font-bold border border-pink-500/30">
                    {selectedPayoutIds.size} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPayoutsCSV}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Export Payout Records to CSV"
                >
                  <Download className="w-3.5 h-3.5 text-pink-400" />
                  <span>Download CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddPayout}
                  className="px-3.5 py-1.5 rounded-xl bg-[#d91b5c] hover:bg-[#c21852] text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-pink-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>+ Create Payout Receipt</span>
                </button>
              </div>
            </div>

            {/* Table (PDF Page 15 & 16) */}
            <div className="overflow-x-auto rounded-2xl border border-white/5">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px] select-none">
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedPayoutIds.size === filteredPayouts.length && filteredPayouts.length > 0}
                        onChange={toggleSelectAllPayouts}
                        className="rounded border-white/20 bg-white/5 text-pink-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3 w-10 text-center">#</th>
                    <th className="py-3 px-3 cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center gap-1">
                        <span>Date</span>
                        <ChevronDown className="w-3 h-3 text-pink-400" />
                      </div>
                    </th>
                    <th className="py-3 px-2 text-center w-12">+ Expand Purchases</th>
                    <th className="py-3 px-3 cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center gap-1">
                        <span>Receipt No</span>
                        <ArrowUpRight className="w-3 h-3 text-pink-400" />
                      </div>
                    </th>
                    <th className="py-3 px-4 cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center gap-1">
                        <span>Vendor / Client</span>
                        <Filter className="w-2.5 h-2.5 text-gray-500" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-right cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center justify-end gap-1">
                        <span>Amount</span>
                        <ArrowUpRight className="w-3 h-3 text-pink-400" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-center">Type</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Email Vendor</th>
                    <th className="py-3 px-3 text-center">Tax Name</th>
                    <th className="py-3 px-4 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 shadow-[-12px_0_24px_rgba(0,0,0,0.9)]">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.04]">
                  {filteredPayouts.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-12 text-center text-gray-400">
                        <CreditCard className="w-8 h-8 text-white/20 mx-auto mb-2" />
                        <div className="text-sm font-bold text-white">No Payout Receipts Found</div>
                        <div className="text-xs text-gray-400 mt-1">No outward payment vouchers match current filters or search query.</div>
                      </td>
                    </tr>
                  ) : (
                    filteredPayouts.map((po, idx) => {
                      const isSelected = selectedPayoutIds.has(po.id);
                      const isExpanded = expandedPayoutIds.has(po.id);
                      const isActionMenuOpen = activeActionMenuPayoutId === po.id;
                      const hasLinkedPurchases = po.linkedPurchases && po.linkedPurchases.length > 0;

                      return (
                        <React.Fragment key={po.id}>
                          <tr
                            className={cn(
                              "transition-colors group",
                              isSelected ? "bg-pink-500/[0.08]" : isExpanded ? "bg-white/[0.03]" : "hover:bg-white/[0.02]"
                            )}
                          >
                            {/* Checkbox */}
                            <td className="py-3.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectPayout(po.id)}
                                className="rounded border-white/20 bg-white/5 text-pink-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                              />
                            </td>

                            {/* # Index */}
                            <td className="py-3.5 px-3 text-center text-gray-400 font-mono text-xs">
                              {idx + 1}
                            </td>

                            {/* Date */}
                            <td className="py-3.5 px-3 text-gray-300 font-medium whitespace-nowrap text-xs">
                              {po.date}
                            </td>

                            {/* + Expand Purchases Toggle */}
                            <td className="py-3.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => toggleExpandPayout(po.id)}
                                className={cn(
                                  "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer mx-auto",
                                  isExpanded
                                    ? "bg-pink-500 text-white shadow-md shadow-pink-500/30"
                                    : "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                                )}
                                title={isExpanded ? "Collapse purchases" : "Expand linked purchases"}
                              >
                                {isExpanded ? '−' : '+'}
                              </button>
                            </td>

                            {/* Receipt No */}
                            <td className="py-3.5 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                              <span
                                onClick={() => setQuickPreviewPayout(po)}
                                className="hover:underline cursor-pointer"
                              >
                                {po.receiptNo}
                              </span>
                            </td>

                            {/* Vendor / Client */}
                            <td className="py-3.5 px-4 font-bold text-white group-hover:text-pink-300 transition-colors uppercase tracking-tight">
                              <div className="flex items-center gap-1.5">
                                <span>{po.vendorName}</span>
                              </div>
                            </td>

                            {/* Amount */}
                            <td className="py-3.5 px-3 text-right font-mono font-black text-white text-xs">
                              {formatINR(po.amount)}
                            </td>

                            {/* Type */}
                            <td className="py-3.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-gray-300 border border-white/10">
                                {po.type}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-3 text-center">
                              <span className={cn(
                                "px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap",
                                po.status === 'Settled'
                                  ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                  : po.status === 'Advance'
                                  ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                                  : "bg-rose-500/20 text-rose-400 border-rose-500/30"
                              )}>
                                {po.status}
                              </span>
                            </td>

                            {/* Email Vendor */}
                            <td className="py-3.5 px-3 text-center whitespace-nowrap text-[11px]">
                              {po.emailVendor === 'Sent' ? (
                                <span className="text-emerald-400 font-semibold flex items-center justify-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Sent</span>
                                </span>
                              ) : (
                                <span className="text-gray-400">
                                  Not Sent{' '}
                                  <button
                                    type="button"
                                    onClick={() => handleSendEmailPayout(po)}
                                    className="text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
                                  >
                                    (Send)
                                  </button>
                                </span>
                              )}
                            </td>

                            {/* Tax Name */}
                            <td className="py-3.5 px-3 text-center font-mono text-gray-400 text-xs">
                              {po.taxName}
                            </td>

                            {/* Sticky Dedicated Actions Column (PDF Page 15 & 16) */}
                            <td className={cn(
                              "py-3.5 px-3 text-center whitespace-nowrap w-[170px] min-w-[170px] max-w-[170px] sticky right-0 z-20 shadow-[-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                              isSelected ? "bg-[#14231f] group-hover:bg-[#1a2e29]" : "bg-[#0c0d15] group-hover:bg-[#161824]"
                            )}>
                              <div className="flex items-center justify-center gap-1 relative">
                                {/* Shortcut 1: Quick Preview (Eye) */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                  title="Quick Preview"
                                >
                                  <Eye className="w-3.5 h-3.5 text-pink-400" />
                                </button>

                                {/* Shortcut 2: Open Full Document (ExternalLink) */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                  title="Open Voucher"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                                </button>

                                {/* Shortcut 3: Edit (Edit2) */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-emerald-400 transition-colors cursor-pointer"
                                  title="Edit Payout"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {/* Shortcut 4: More (3-Dots Popover matching PDF Page 16) */}
                                <button
                                  type="button"
                                  onClick={() => setActiveActionMenuPayoutId(isActionMenuOpen ? null : po.id)}
                                  className={cn(
                                    "p-1.5 rounded-lg transition-colors cursor-pointer",
                                    isActionMenuOpen ? "bg-pink-500/20 text-pink-300" : "hover:bg-white/10 text-gray-400 hover:text-white"
                                  )}
                                  title="More actions"
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>

                                {/* 9-Action Popover Menu (PDF Page 16) */}
                                <AnimatePresence>
                                  {isActionMenuOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.95, y: -4 }}
                                      transition={{ duration: 0.12 }}
                                      className="absolute right-0 top-full mt-1 w-52 bg-[#12131d] border border-white/15 rounded-xl shadow-2xl p-1 z-50 text-left backdrop-blur-2xl divide-y divide-white/[0.06]"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {/* Block 1: View / Open / Edit */}
                                      <div className="py-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            setQuickPreviewPayout(po);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <Eye className="w-3.5 h-3.5 text-pink-400" />
                                          <span>Quick Preview</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            setQuickPreviewPayout(po);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                                          <span>Open</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            handleOpenEditPayout(po);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <Edit2 className="w-3.5 h-3.5 text-emerald-400" />
                                          <span>Edit</span>
                                        </button>
                                      </div>

                                      {/* Block 2: Download / Communications */}
                                      <div className="py-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            showToast(`Downloading Payout Receipt PDF for #${po.receiptNo}...`);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <Download className="w-3.5 h-3.5 text-cyan-400" />
                                          <span>Download</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            handleSendEmailPayout(po);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <Mail className="w-3.5 h-3.5 text-blue-400" />
                                          <span>Send Email</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            showToast(`Opening WhatsApp dispatch for #${po.receiptNo}...`);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                                          <span>Send Whatsapp</span>
                                        </button>
                                      </div>

                                      {/* Block 3: Statements */}
                                      <div className="py-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            showToast(`Generating Vendor Statement for ${po.vendorName}...`);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                                          <span>View Vendor Statement</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            showToast(`Generating Ledger Statement for ${po.vendorName}...`);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                                          <span>View Ledger Statement</span>
                                        </button>
                                      </div>

                                      {/* Block 4: Delete / Cancel */}
                                      <div className="py-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveActionMenuPayoutId(null);
                                            handleDeletePayout(po);
                                          }}
                                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-left text-xs font-semibold text-rose-400 flex items-center gap-2 transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </td>
                          </tr>

                          {/* ── Expandable Linked Purchases Drawer (PDF Page 15) ── */}
                          {isExpanded && (
                            <tr className="bg-[#08090f]/90 border-y border-pink-500/20">
                              <td colSpan={12} className="p-4 sm:p-5">
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <Layers className="w-4 h-4 text-pink-400" />
                                      <span className="text-xs font-bold uppercase tracking-wider text-pink-300">
                                        Linked Purchases &amp; Invoices
                                      </span>
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-400 border border-pink-500/30">
                                        Receipt #{po.receiptNo}
                                      </span>
                                    </div>
                                    <div className="text-xs font-mono text-gray-400">
                                      Disbursed: <strong className="text-emerald-400">{formatINR(po.amount)}</strong> via {po.paymentMode} ({po.referenceNo})
                                    </div>
                                  </div>

                                  {hasLinkedPurchases ? (
                                    <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0d0f18]">
                                      <table className="w-full text-left text-xs">
                                        <thead>
                                          <tr className="bg-white/5 border-b border-white/10 text-gray-400 font-bold uppercase text-[10px]">
                                            <th className="py-2.5 px-3">Purchase Bill #</th>
                                            <th className="py-2.5 px-3">Bill Date</th>
                                            <th className="py-2.5 px-3">Vendor Invoice #</th>
                                            <th className="py-2.5 px-3 text-right">Bill Total (₹)</th>
                                            <th className="py-2.5 px-3 text-right">Allocated in this Payout (₹)</th>
                                            <th className="py-2.5 px-3 text-right">Remaining Due (₹)</th>
                                            <th className="py-2.5 px-3 text-center">Bill Status</th>
                                            <th className="py-2.5 px-3 text-center">Action</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                          {po.linkedPurchases.map((lp, lIdx) => (
                                            <tr key={lIdx} className="hover:bg-white/[0.02]">
                                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">
                                                #{lp.purchaseId || 'A00001'}
                                              </td>
                                              <td className="py-2.5 px-3 text-gray-300">
                                                {lp.billDate || po.date}
                                              </td>
                                              <td className="py-2.5 px-3 font-mono text-white">
                                                {lp.invoiceNumber || 'INV-2026-902'}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-gray-300">
                                                {formatINR(lp.billAmount || po.amount)}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">
                                                {formatINR(lp.allocatedAmount || po.amount)}
                                              </td>
                                              <td className="py-2.5 px-3 text-right font-mono text-amber-400">
                                                {formatINR(lp.remainingDue || 0)}
                                              </td>
                                              <td className="py-2.5 px-3 text-center">
                                                <span className={cn(
                                                  "px-2 py-0.5 rounded text-[10px] font-bold border",
                                                  (lp.billStatus === 'Paid' || lp.remainingDue === 0)
                                                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                                    : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                                                )}>
                                                  {lp.billStatus || (lp.remainingDue === 0 ? 'Paid' : 'Part Paid')}
                                                </span>
                                              </td>
                                              <td className="py-2.5 px-3 text-center">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const matched = displayPurchases.find(p => p.id === lp.purchaseId);
                                                    if (matched) setQuickPreviewPurchase(matched);
                                                    else showToast(`Opening purchase bill #${lp.purchaseId}`);
                                                  }}
                                                  className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                                                >
                                                  View Bill
                                                </button>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                                        <span>
                                          <strong>Advance Payout:</strong> This voucher is recorded as an advance disbursement to {po.vendorName} prior to invoice clearance.
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditPayout(po)}
                                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold transition-colors cursor-pointer"
                                      >
                                        Allocate to Bill
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Counter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-gray-400 border-t border-white/[0.06]">
              <div>
                Showing <strong className="text-white font-mono font-bold">1 to {filteredPayouts.length}</strong> of <strong className="text-pink-400 font-mono font-bold">{displayPayouts.length}</strong> Payout Records
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium text-xs transition-colors cursor-pointer"
                >
                  Back to Top ↑
                </button>
              </div>
            </div>

          </div>

          {/* Floating Bulk Selection Action Bar for Payouts */}
          {selectedPayoutIds.size > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0c0d15] border border-pink-500/50 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-pink-500 text-white font-black text-xs flex items-center justify-center font-mono">
                  {selectedPayoutIds.size}
                </span>
                <span className="text-xs font-bold text-white">
                  Payouts Selected
                </span>
              </div>

              <div className="h-4 w-px bg-white/20" />

              <button
                type="button"
                onClick={handleExportPayoutsCSV}
                className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-pink-400" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  selectedPayoutIds.forEach(id => {
                    const po = displayPayouts.find(p => p.id === id);
                    if (po) handleMarkSettledPayout(po);
                  });
                  setSelectedPayoutIds(new Set());
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold border border-emerald-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Settled</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayoutIds(new Set())}
                className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      </div> {/* ── End C. Main Right Content Canvas Area ── */}

      {/* ── 5. Payment Recording Modal ───────────────────────────────────────── */}
      {payModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setPayModalOpen(false)}
        >
          <div
            className="bg-[#0e1017]/95 border border-white/[0.12] rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 my-auto relative z-10 transition-all backdrop-blur-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-2xl border border-emerald-500/20 shadow-sm shadow-emerald-500/10">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white tracking-tight">Record Payment Receipt</h3>
                  <p className="text-xs text-emerald-400/90 font-mono font-semibold">
                    {selectedInvoiceForPay ? `Invoice: ${selectedInvoiceForPay.id}` : 'Select an Invoice below'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setPayModalOpen(false)} 
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* If no invoice pre-selected, provide selector */}
            {!selectedInvoiceForPay ? (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-300">
                  Select Tax Invoice to Issue Receipt *
                </label>
                <AestheticSelect
                  value=""
                  onChange={(val) => {
                    const found = (invoices || []).find(inv => String(inv.id) === String(val));
                    if (found) {
                      setSelectedInvoiceForPay(found);
                      setPayAmount(String(found.outstanding_balance > 0 ? found.outstanding_balance : ''));
                      setPayError(null);
                    }
                  }}
                  options={invoiceOptions}
                  size="md"
                  placeholder={`Choose from ${invoiceOptions.length} invoices (${unpaidInvoicesCount} unpaid)...`}
                />
                <p className="text-[11px] text-gray-400">
                  Payment receipts are officially mapped to Tax Invoices for balance reconciliation.
                </p>
              </div>
            ) : (
              <div className="bg-black/40 border border-white/5 p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">Billed To Client</div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedInvoiceForPay(null);
                      setPayAmount('');
                    }}
                    className="text-[10px] text-amber-400 hover:text-amber-300 hover:underline cursor-pointer"
                  >
                    Change Invoice
                  </button>
                </div>
                <div className="text-sm font-bold text-white">{selectedInvoiceForPay.school_name}</div>
                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs font-mono">
                  <span className="text-gray-400">Total: {formatINR(selectedInvoiceForPay.grand_total)}</span>
                  <span className="text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                    Outstanding: {formatINR(selectedInvoiceForPay.outstanding_balance)}
                  </span>
                </div>
              </div>
            )}

            {payError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-gray-300">Amount (₹) *</label>
                    {selectedInvoiceForPay && Number(selectedInvoiceForPay.outstanding_balance || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(selectedInvoiceForPay.outstanding_balance))}
                        className="text-[9px] font-bold text-amber-400 hover:text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-1.5 py-0.5 rounded border border-amber-400/20 transition-all cursor-pointer"
                      >
                        Full
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    required
                    max={selectedInvoiceForPay ? selectedInvoiceForPay.outstanding_balance : undefined}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                    placeholder="0.00"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-300 mb-1.5">Receipt Date *</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Payment Mode</label>
                <AestheticSelect
                  value={payMode}
                  onChange={setPayMode}
                  options={PAY_MODE_OPTIONS}
                  size="md"
                  placeholder="Select mode..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Transaction Ref / Cheque #</label>
                <input
                  type="text"
                  placeholder="e.g. UTR192830192 / CHQ-1029"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-white text-xs font-mono focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Notes (Optional)</label>
                <textarea
                  rows="2"
                  placeholder="Payment receipt remarks..."
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-white text-xs focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting || !selectedInvoiceForPay}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {paySubmitting ? <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Generate Receipt</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── 5B. Payment Receipt View & Print Modal ────────────────────────────── */}
      {viewingReceipt && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setViewingReceipt(null)}
        >
          <div
            className="bg-[#0e1017]/95 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 my-auto relative z-10 transition-all backdrop-blur-2xl"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-2xl border border-emerald-500/20">
                  <Receipt className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-white tracking-tight">Payment Receipt</h3>
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-black uppercase border",
                      (viewingReceipt.status === 'Received' || viewingReceipt.status === 'Cleared' || !viewingReceipt.status) && "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                      viewingReceipt.status === 'Pending Clearance' && "bg-amber-500/15 text-amber-300 border-amber-500/30",
                      viewingReceipt.status === 'Draft' && "bg-gray-500/15 text-gray-300 border-gray-500/30",
                      viewingReceipt.status === 'Bounced' && "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    )}>
                      {viewingReceipt.status || 'Received'}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-400/90 font-mono font-semibold">
                    {viewingReceipt.id || viewingReceipt.receipt_number || 'RECEIPT'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setViewingReceipt(null)} 
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Receipt Body Card */}
            <div className="bg-black/60 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs pb-4 border-b border-white/10">
                <div>
                  <div className="text-[10px] uppercase font-bold text-white/40 tracking-wider">Date Received</div>
                  <div className="text-white font-mono font-semibold mt-0.5">
                    {formatDate(viewingReceipt.recorded_at || viewingReceipt.date || viewingReceipt.payment_date)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase font-bold text-white/40 tracking-wider">Against Invoice</div>
                  <div className="text-amber-400 font-mono font-bold mt-0.5">
                    {viewingReceipt.invoice_id || 'Direct'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase font-bold text-white/40 tracking-wider">Received From</div>
                <div className="text-sm font-bold text-white mt-0.5">{viewingReceipt.school_name || 'Client'}</div>
              </div>

              {/* Amount Highlight */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent border border-emerald-500/20 flex flex-col items-start gap-1">
                <span className="text-[10px] uppercase font-black text-emerald-400/80 tracking-wider">Amount Received</span>
                <span className="text-2xl font-black text-white font-mono tracking-tight">
                  {formatINR(viewingReceipt.amount)}
                </span>
                <span className="text-[11px] text-white/70 italic capitalize">
                  {numberToWordsIndian(viewingReceipt.amount)}
                </span>
              </div>

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div>
                  <span className="text-[10px] uppercase text-white/40 font-bold block">Payment Method</span>
                  <span className="text-white/90 font-medium">{viewingReceipt.payment_method || viewingReceipt.mode || 'Direct'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-white/40 font-bold block">Transaction / Ref #</span>
                  <span className="text-white/90 font-mono">{viewingReceipt.reference_number || viewingReceipt.reference || '—'}</span>
                </div>
              </div>

              {viewingReceipt.notes && (
                <div className="pt-2 text-xs">
                  <span className="text-[10px] uppercase text-white/40 font-bold block">Notes</span>
                  <p className="text-white/70 italic text-[11px] mt-0.5">{viewingReceipt.notes}</p>
                </div>
              )}

              {viewingReceipt.recorded_by_name && (
                <div className="pt-2 border-t border-white/5 text-[10px] text-white/40 flex justify-between">
                  <span>Recorded By: <strong className="text-white/70">{viewingReceipt.recorded_by_name}</strong></span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white font-bold text-xs rounded-xl border border-white/10 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-emerald-400" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── 6. Delete Confirmation Modal (Gapless Renumbering Assurance) ───────── */}
      {deleteModalOpen && itemToDelete && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            className="bg-[#0e1017]/95 border border-rose-500/30 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 my-auto relative z-10 transition-all backdrop-blur-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-500/15 text-rose-400 rounded-2xl border border-rose-500/30">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Delete Document</h3>
                <p className="text-xs text-rose-400 font-mono font-bold">{itemToDelete.id}</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to delete <span className="font-bold text-white">{itemToDelete.name || itemToDelete.id}</span>?
            </p>

            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-[11px] text-rose-300/90 leading-relaxed">
              ⚠️ This document will be permanently removed. Remaining document IDs will be retained as-is with no reassignment.
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-black text-xs rounded-xl shadow-lg shadow-rose-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {deleting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── 7. Document Creation/Viewer Modal ─────────────────────────────────── */}
      {docModalOpen && (
        <InvoiceDocumentModal
          key={`doc-modal-${docModalType}-${docModalMode}-${selectedDoc?.id || 'new'}`}
          isOpen={docModalOpen}
          onClose={() => {
            setDocModalOpen(false);
            setSelectedDoc(null);
          }}
          documentData={selectedDoc}
          type={
            (docModalType === 'quote' || docModalType === 'quotes' || docModalType === 'quotation') ? 'Quotation' :
            (docModalType === 'proforma' || docModalType === 'proforma_invoice') ? 'Proforma Invoice' : 'Tax Invoice'
          }
          mode={docModalMode}
          currentUser={currentUser}
          onSaveSuccess={loadAllFinancialData}
          onOpenPaymentModal={() => {
            setDocModalOpen(false);
            setSelectedDoc(null);
            handleOpenPayModal(null);
          }}
        />
      )}

      {/* ── 8. Bulk Actions Floating Bar (When rows selected across Quotes, Proforma, Invoices, Payments) ── */}
      {((activeTab === 'quotes' && selectedQuoteIds.size > 0) ||
        (activeTab === 'proforma' && selectedProformaIds.size > 0) ||
        (activeTab === 'invoices' && selectedInvoiceIds.size > 0) ||
        (activeTab === 'payments' && selectedPaymentIds.size > 0)) && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0c0d15] border border-amber-400/50 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-5">
          <div className="flex items-center gap-2">
            <span className={cn(
              "w-6 h-6 rounded-full text-black font-black text-xs flex items-center justify-center font-mono",
              activeTab === 'proforma' ? "bg-purple-400" : activeTab === 'invoices' ? "bg-blue-400" : activeTab === 'payments' ? "bg-emerald-400" : "bg-amber-400"
            )}>
              {activeTab === 'proforma' ? selectedProformaIds.size : activeTab === 'invoices' ? selectedInvoiceIds.size : activeTab === 'payments' ? selectedPaymentIds.size : selectedQuoteIds.size}
            </span>
            <span className="text-xs font-bold text-white">
              {activeTab === 'proforma' ? 'Proforma Selected' : activeTab === 'invoices' ? 'Invoices Selected' : activeTab === 'payments' ? 'Receipts Selected' : 'Quotations Selected'}
            </span>
          </div>

          <div className="h-4 w-px bg-white/20" />

          <button
            type="button"
            onClick={() => {
              const count = activeTab === 'proforma' ? selectedProformaIds.size : activeTab === 'invoices' ? selectedInvoiceIds.size : activeTab === 'payments' ? selectedPaymentIds.size : selectedQuoteIds.size;
              const name = activeTab === 'proforma' ? 'proforma' : activeTab === 'invoices' ? 'invoices' : activeTab === 'payments' ? 'payment receipts' : 'quotations';
              showToast(`Exported ${count} ${name} data to CSV.`);
            }}
            className="text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const count = activeTab === 'proforma' ? selectedProformaIds.size : activeTab === 'invoices' ? selectedInvoiceIds.size : activeTab === 'payments' ? selectedPaymentIds.size : selectedQuoteIds.size;
              const actionLabel = activeTab === 'payments' ? 'receipt acknowledgements' : 'review reminders';
              showToast(`Dispatched bulk ${actionLabel} for ${count} records.`);
            }}
            className="text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            <span>{activeTab === 'payments' ? 'Send Receipts' : 'Send Reminders'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'proforma') setSelectedProformaIds(new Set());
              else if (activeTab === 'invoices') setSelectedInvoiceIds(new Set());
              else if (activeTab === 'payments') setSelectedPaymentIds(new Set());
              else setSelectedQuoteIds(new Set());
            }}
            className="text-xs font-bold text-gray-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer ml-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear Selection</span>
          </button>
        </div>
      )}

      {/* ── 9. Refrens Quick Preview Slide-Over Drawer (PDF Pages 5, 7, 9) ───── */}
      {quickPreviewQuote && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setQuickPreviewQuote(null)}
          />

          {/* Slide-over panel */}
          <motion.div
            initial={{ x: "100%", opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 32 }}
            className="relative w-full max-w-2xl h-full bg-[#0a0b12] border-l border-white/10 shadow-2xl flex flex-col z-10 overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 bg-[#0e1017] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className={cn(
                  "p-2.5 rounded-2xl shrink-0 border",
                  quickPreviewDocType === 'proforma' ? "bg-purple-400/10 text-purple-400 border-purple-400/20" :
                  quickPreviewDocType === 'invoice' ? "bg-blue-400/10 text-blue-400 border-blue-400/20" :
                  "bg-amber-400/10 text-amber-400 border-amber-400/20"
                )}>
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn(
                      "font-mono font-black text-sm",
                      quickPreviewDocType === 'proforma' ? "text-purple-400" :
                      quickPreviewDocType === 'invoice' ? "text-blue-400" : "text-amber-400"
                    )}>
                      {quickPreviewQuote.id}
                    </span>
                    <span className={cn(
                      "text-[10px] font-black uppercase px-2 py-0.5 rounded-full border",
                      (quickPreviewQuote.status || '').toLowerCase().includes('seen') ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                      (quickPreviewQuote.status || '').toLowerCase().includes('paid') ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                      (quickPreviewQuote.status || '').toLowerCase().includes('sent') ? "bg-blue-500/15 text-blue-300 border-blue-500/30" :
                      (quickPreviewQuote.status || '').toLowerCase().includes('accept') ? "bg-purple-500/15 text-purple-300 border-purple-500/30" :
                      "bg-amber-400/15 text-amber-300 border-amber-400/30"
                    )}>
                      {quickPreviewQuote.status || 'Active'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 truncate mt-0.5">
                    Quick Preview · {quickPreviewDocType === 'proforma' ? 'Proforma Invoice' : quickPreviewDocType === 'invoice' ? 'Tax Invoice' : 'Quotation'} · {quickPreviewQuote.school_name}
                  </p>
                </div>
              </div>

              {/* Action Buttons in Header */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const q = quickPreviewQuote;
                    const docType = quickPreviewDocType;
                    setQuickPreviewQuote(null);
                    handleViewDoc(q, docType);
                  }}
                  title="Open Full View"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = quickPreviewQuote;
                    const docType = quickPreviewDocType;
                    setQuickPreviewQuote(null);
                    handleEditDoc(q, docType);
                  }}
                  title="Edit Document"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-amber-400 transition-colors cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = quickPreviewQuote;
                    const phone = (q.phone || '919840123456').replace(/[^0-9]/g, '');
                    const docLabel = quickPreviewDocType === 'proforma' ? 'Proforma Invoice' : quickPreviewDocType === 'invoice' ? 'Tax Invoice' : 'Quotation';
                    const msg = encodeURIComponent(`Hello ${q.school_name},\nHere is your ${docLabel} ${q.id} from Murugan Enterprises for amount ${formatINR(q.grand_total)}.\nThank you!`);
                    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
                    showToast(`WhatsApp compose opened for ${q.school_name}`);
                  }}
                  title="Send WhatsApp"
                  className="p-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDuplicateDoc(quickPreviewQuote, quickPreviewDocType);
                    setQuickPreviewQuote(null);
                    showToast(`Document duplicated as next sequence number.`);
                  }}
                  title="Duplicate Document"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Download / Print"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setQuickPreviewQuote(null)}
                  title="Close Quick Preview"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 text-gray-400 hover:text-rose-400 transition-colors cursor-pointer ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Document Canvas (PDF Page 5 Refrens Layout) */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 scrollbar-thin">
              {/* Acceptance Status Banner */}
              <div className={cn(
                "p-3.5 rounded-2xl flex items-center justify-between border",
                quickPreviewDocType === 'proforma' ? "bg-purple-500/10 border-purple-500/20 text-purple-300" :
                quickPreviewDocType === 'invoice' ? "bg-blue-500/10 border-blue-500/20 text-blue-300" :
                "bg-amber-400/10 border-amber-400/20 text-amber-300"
              )}>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold">
                    {quickPreviewDocType === 'proforma' ? 'Proforma Invoice · Valid for 15 Days' :
                     quickPreviewDocType === 'invoice' ? 'Tax Invoice · Official GST Tax Document' :
                     'Client Quotation Proposal · Valid for 30 Days'}
                  </span>
                </div>
                {quickPreviewDocType === 'quote' && (
                  <button
                    type="button"
                    onClick={() => {
                      const q = quickPreviewQuote;
                      setQuickPreviewQuote(null);
                      handleConvertToInvoice(q, 'quote');
                    }}
                    className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>Convert to Invoice</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {quickPreviewDocType === 'proforma' && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = quickPreviewQuote;
                      setQuickPreviewQuote(null);
                      handleConvertToInvoice(p, 'proforma');
                    }}
                    className="px-3 py-1 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>Convert to Invoice</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {quickPreviewDocType === 'invoice' && (
                  <button
                    type="button"
                    onClick={() => {
                      const inv = quickPreviewQuote;
                      setQuickPreviewQuote(null);
                      handleOpenPayModal(inv);
                    }}
                    className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Record Payment</span>
                  </button>
                )}
              </div>

              {/* Document Header Card */}
              <div className="bg-[#0e1017] border border-white/[0.08] rounded-2xl p-5 space-y-4 shadow-xl">
                <div className="flex items-start justify-between flex-wrap gap-4 border-b border-white/[0.06] pb-4">
                  {/* From: Murugan Enterprises */}
                  <div>
                    <span className={cn(
                      "text-[10px] font-mono font-bold uppercase tracking-wider block mb-1",
                      quickPreviewDocType === 'proforma' ? "text-purple-400/80" :
                      quickPreviewDocType === 'invoice' ? "text-blue-400/80" : "text-amber-400/80"
                    )}>
                      {quickPreviewDocType === 'proforma' ? 'Proforma From:' :
                       quickPreviewDocType === 'invoice' ? 'Tax Invoice From:' : 'Quotation From:'}
                    </span>
                    <h4 className="text-base font-black text-white tracking-tight">MURUGAN ENTERPRISES</h4>
                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                      42/1, North Car Street, Tirunelveli - 627006<br />
                      Tamil Nadu, India<br />
                      <strong className="text-gray-300">GSTIN:</strong> 33AAAAA0000A1Z5 · <strong className="text-gray-300">State:</strong> 33 (TN)
                    </p>
                  </div>

                  {/* Document Meta */}
                  <div className="text-right sm:self-start">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-500 block mb-1">
                      Document Details
                    </span>
                    <div className="text-xs space-y-1">
                      <div>Date: <strong className="text-white font-mono">{formatDate(quickPreviewQuote.created_at || quickPreviewQuote.date)}</strong></div>
                      <div>Terms: <strong className="text-white">{quickPreviewDocType === 'proforma' ? 'Net 15 Days' : 'Net 30 Days'}</strong></div>
                      <div>Place of Supply: <strong className="text-amber-400 font-mono">33 - Tamil Nadu</strong></div>
                      <div>Sales Rep: <strong className="text-white">{quickPreviewQuote.canvasser_name || 'Murugan Rep'}</strong></div>
                    </div>
                  </div>
                </div>

                {/* For: School / Client */}
                <div>
                  <span className={cn(
                    "text-[10px] font-mono font-bold uppercase tracking-wider block mb-1",
                    quickPreviewDocType === 'proforma' ? "text-purple-400/80" :
                    quickPreviewDocType === 'invoice' ? "text-blue-400/80" : "text-amber-400/80"
                  )}>
                    {quickPreviewDocType === 'proforma' ? 'Billed To (Proforma):' :
                     quickPreviewDocType === 'invoice' ? 'Billed To (Tax Invoice):' : 'Quotation For:'}
                  </span>
                  <h4 className="text-sm font-bold text-white uppercase tracking-tight">{quickPreviewQuote.school_name}</h4>
                  <div className="text-xs text-gray-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <span>District: <strong className="text-gray-300">{quickPreviewQuote.district || 'Tamil Nadu'}</strong></span>
                    {quickPreviewQuote.contact_person && <span>Contact: <strong className="text-gray-300">{quickPreviewQuote.contact_person}</strong></span>}
                    {quickPreviewQuote.phone && <span>Phone: <strong className="text-gray-300">{quickPreviewQuote.phone}</strong></span>}
                  </div>
                </div>
              </div>

              {/* Items Breakdown Table */}
              <div className="bg-[#0e1017] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
                <div className="p-3 bg-white/[0.02] border-b border-white/[0.06] text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center justify-between">
                  <span>Product Items &amp; Services</span>
                  <span className="text-amber-400 font-mono font-normal text-[11px]">All amounts in INR</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.02] text-gray-400 uppercase text-[10px] font-mono tracking-wider border-b border-white/[0.06]">
                      <tr>
                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[180px]">Item Description</th>
                        <th className="py-2.5 px-3 text-center">HSN/SAC</th>
                        <th className="py-2.5 px-3 text-center">Size</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-3 text-right">GST %</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {parseQuoteItems(quickPreviewQuote.items).map((it, idx) => (
                        <tr key={it.id || idx} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 text-center text-gray-500 font-mono">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-medium text-white">{it.description || it.name || it.item_name}</td>
                          <td className="py-2.5 px-3 text-center font-mono text-gray-400">{it.hsnSac || it.hsn || '6203'}</td>
                          <td className="py-2.5 px-3 text-center text-gray-300">{it.size || '-'}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-white font-bold">{it.qty || it.quantity || 1} {it.unit || 'pcs'}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-gray-300">{formatINR(it.rate || it.unit_rate || 0)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-amber-400">{it.gstRate || it.gst_rate || 5}%</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white">{formatINR(it.amount || it.total || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Calculation Summary */}
                <div className="p-4 bg-black/40 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-500 block">Total In Words</span>
                    <p className="text-xs text-amber-300/90 italic capitalize">
                      {numberToWordsIndian(quickPreviewQuote.grand_total)}
                    </p>
                  </div>
                  <div className="w-full sm:w-64 space-y-1.5 text-xs text-gray-300">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Subtotal:</span>
                      <span className="font-mono">{formatINR(quickPreviewQuote.subtotal || quickPreviewQuote.grand_total * 0.8475)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">CGST (9%):</span>
                      <span className="font-mono">{formatINR((quickPreviewQuote.grand_total * 0.8475) * 0.09)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">SGST (9%):</span>
                      <span className="font-mono">{formatINR((quickPreviewQuote.grand_total * 0.8475) * 0.09)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-black text-white">
                      <span>Grand Total:</span>
                      <span className={cn(
                        "font-mono",
                        quickPreviewDocType === 'proforma' ? "text-purple-400" :
                        quickPreviewDocType === 'invoice' ? "text-blue-400" : "text-amber-400"
                      )}>
                        {formatINR(quickPreviewQuote.grand_total)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Authorized Signatory Stamp (Refrens Page 5) */}
              <div className="flex items-center justify-between p-4 rounded-2xl bg-[#0e1017] border border-white/[0.08] shadow-lg">
                <div className="text-[11px] text-gray-400 space-y-1">
                  <div className="font-bold text-white uppercase text-xs">Terms &amp; Conditions</div>
                  <div>1. Document valid per specified credit/payment period.</div>
                  <div>2. Goods once sold will be covered by Murugan Enterprises warranty terms.</div>
                  <div>3. All disputes subject to Tirunelveli jurisdiction.</div>
                </div>
                <div className="text-center shrink-0 pl-4 border-l border-white/10">
                  <div className={cn(
                    "w-24 h-12 border-2 border-dashed rounded-xl flex items-center justify-center text-[10px] font-mono mb-1",
                    quickPreviewDocType === 'proforma' ? "border-purple-400/40 text-purple-400 bg-purple-400/5" :
                    quickPreviewDocType === 'invoice' ? "border-blue-400/40 text-blue-400 bg-blue-400/5" :
                    "border-amber-400/40 text-amber-400 bg-amber-400/5"
                  )}>
                    Authorized Seal
                  </div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                    Murugan Enterprises
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 8. View Client Slide-Over Drawer (PDF Pages 2-4, Refrens CRM Suite) ── */}
      {viewClientDrawerData && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={() => setViewClientDrawerData(null)}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full max-w-2xl bg-[#0c0d15] border-l border-white/10 shadow-2xl flex flex-col z-10 h-full overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#11131c]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-white uppercase tracking-tight truncate">
                    {viewClientDrawerData.name}
                  </h2>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0",
                    (viewClientDrawerData.client_type || viewClientDrawerData.type) === 'Client'
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                  )}>
                    {viewClientDrawerData.client_type || viewClientDrawerData.type || 'Prospect'}
                  </span>
                </div>
                <div className="text-[11px] text-gray-400 font-mono mt-0.5 flex items-center gap-2">
                  <span>ID: {viewClientDrawerData.id}</span>
                  <span>·</span>
                  <span className="text-amber-400">{viewClientDrawerData.industry || 'Education'}</span>
                  <span>·</span>
                  <span>{viewClientDrawerData.city || 'Tamil Nadu'}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setClientDrawerTab('invoices')}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-white font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer border border-white/10"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
                  <span className="hidden sm:inline">Statement</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEditClient(viewClientDrawerData)}
                  className="p-1.5 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 transition-colors cursor-pointer border border-amber-400/30"
                  title="Edit Client"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewClientDrawerData(null)}
                  className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 text-gray-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer Sub-Tabs (PDF Page 2) */}
            <div className="flex items-center gap-1 px-4 sm:px-5 border-b border-white/[0.08] bg-[#0e1018]">
              {[
                { id: 'details', label: 'Client Details', icon: Building2 },
                { id: 'contacts', label: 'Contacts', icon: Users },
                { id: 'invoices', label: 'Invoices & Quotations', icon: Receipt, badge: viewClientDrawerData.invoices?.length || viewClientDrawerData.invoicesCount || 0 }
              ].map(t => {
                const Icon = t.icon;
                const isActive = clientDrawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setClientDrawerTab(t.id)}
                    className={cn(
                      "px-3.5 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer -mb-px",
                      isActive
                        ? "border-amber-400 text-amber-300"
                        : "border-transparent text-gray-400 hover:text-white"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                    {t.badge != null && (
                      <span className={cn(
                        "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                        isActive ? "bg-amber-400/20 text-amber-200" : "bg-white/5 text-gray-400"
                      )}>
                        {t.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Drawer Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin">

              {/* ── TAB 1: CLIENT DETAILS (PDF Page 2) ── */}
              {clientDrawerTab === 'details' && (
                <div className="space-y-4">
                  {/* Overview Card (PDF Page 2 Exact Match) */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#10121a] border border-white/[0.08] space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400/20 to-amber-600/20 border border-amber-400/40 flex items-center justify-center text-amber-300 font-bold text-base shadow-sm">
                        {viewClientDrawerData.name?.charAt(0) || 'C'}
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm sm:text-base tracking-tight uppercase">
                          {viewClientDrawerData.name}
                        </h3>
                        <span className={cn(
                          "inline-block px-2 py-0.5 rounded text-[10px] font-bold border mt-0.5",
                          (viewClientDrawerData.client_type || viewClientDrawerData.type) === 'Client'
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                            : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                        )}>
                          {viewClientDrawerData.client_type || viewClientDrawerData.type || 'Client'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs pt-1 border-t border-white/[0.06]">
                      {/* Email Row (PDF Page 2) */}
                      <div className="flex items-center justify-between gap-2 text-gray-300">
                        <div className="flex items-center gap-2 min-w-0">
                          <Mail className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                          <span className="text-gray-400 shrink-0">Email:</span>
                          <span className="font-mono text-white truncate">{viewClientDrawerData.email || '-'}</span>
                        </div>
                        {viewClientDrawerData.email && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewClientDrawerData.email);
                              showToast('Email copied to clipboard.');
                            }}
                            className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                            title="Copy Email"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Address Row (PDF Page 2) */}
                      <div className="flex items-start justify-between gap-2 text-gray-300">
                        <div className="flex items-start gap-2 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0 mt-0.5" />
                          <span className="text-gray-400 shrink-0">Address:</span>
                          <span className="font-mono text-white text-[11px] leading-relaxed">
                            {viewClientDrawerData.address_street || `${viewClientDrawerData.name} Campus, Main Road`}, {viewClientDrawerData.city || 'Tirunelveli'}, {viewClientDrawerData.state || 'Tamil Nadu'}, IN, {viewClientDrawerData.pincode || '627002'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const fullAddr = `${viewClientDrawerData.address_street || viewClientDrawerData.name + ' Campus, Main Road'}, ${viewClientDrawerData.city || 'Tirunelveli'}, ${viewClientDrawerData.state || 'Tamil Nadu'}, IN, ${viewClientDrawerData.pincode || '627002'}`;
                            navigator.clipboard.writeText(fullAddr);
                            showToast('Address copied to clipboard.');
                          }}
                          className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer shrink-0"
                          title="Copy Address"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 3-Column Footer Metadata (PDF Page 2) */}
                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/[0.06] text-xs">
                      <div>
                        <span className="text-[10px] text-gray-500 uppercase font-bold block">Unique Key</span>
                        <span className="font-mono text-amber-400 font-bold text-xs">{viewClientDrawerData.id}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-500 uppercase font-bold block">Alias</span>
                        <span className="text-gray-200 text-xs truncate block" title={viewClientDrawerData.name}>{viewClientDrawerData.name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-500 uppercase font-bold block">Created On</span>
                        <span className="text-gray-300 text-xs font-mono">{viewClientDrawerData.created_at ? formatDate(viewClientDrawerData.created_at) : '02 Jun 2026'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Accordion 1: Tax Information (PDF Page 2 & 4) */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#10121a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClientTaxAccordionOpen(!clientTaxAccordionOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-white/[0.02] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-amber-400" />
                        <span>Tax Information</span>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", clientTaxAccordionOpen && "rotate-180")} />
                    </button>
                    {clientTaxAccordionOpen && (
                      <div className="p-4 pt-1 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">GSTIN</span>
                            <span className="text-white font-mono font-bold text-xs">{viewClientDrawerData.gstin || '33AABCD6667Q2Z2'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewClientDrawerData.gstin || '33AABCD6667Q2Z2');
                              showToast('GSTIN copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy GSTIN"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">Pan</span>
                            <span className="text-white font-mono font-bold text-xs">{viewClientDrawerData.pan || 'AABCD6667Q'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewClientDrawerData.pan || 'AABCD6667Q');
                              showToast('PAN copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy PAN"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">Client Type</span>
                            <span className="text-white text-xs font-semibold">Regular</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText('Regular');
                              showToast('Client type copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy Client Type"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">GST State</span>
                            <span className="text-white font-mono text-xs">{viewClientDrawerData.gst_state || '33'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewClientDrawerData.gst_state || '33');
                              showToast('GST State copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy GST State"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 2: Custom Fields (PDF Page 2) */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#10121a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClientCustomAccordionOpen(!clientCustomAccordionOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-white/[0.02] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-purple-400" />
                        <span>Custom Fields</span>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", clientCustomAccordionOpen && "rotate-180")} />
                    </button>
                    {clientCustomAccordionOpen && (
                      <div className="p-4 pt-1 border-t border-white/[0.06] space-y-2 text-xs">
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-400">Institutional Trust Rating:</span>
                          <span className="font-bold text-emerald-400 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{viewClientDrawerData.trust_score || 95}% Excellent</span>
                          </span>
                        </div>
                        {viewClientDrawerData.notes && (
                          <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 text-gray-300">
                            <span className="text-[10px] text-gray-500 uppercase font-bold block mb-1">Account Notes:</span>
                            <p className="italic text-xs">{viewClientDrawerData.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Accordion 3: Address (PDF Page 2 & 4) */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#10121a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClientAddressAccordionOpen(!clientAddressAccordionOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-white/[0.02] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-emerald-400" />
                        <span>Address</span>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", clientAddressAccordionOpen && "rotate-180")} />
                    </button>
                    {clientAddressAccordionOpen && (
                      <div className="p-4 pt-1 border-t border-white/[0.06] space-y-2 text-xs">
                        <div className="flex items-start justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div className="text-gray-300 leading-relaxed font-mono text-xs">
                            <span className="text-gray-500 text-[10px] uppercase font-bold block mb-0.5">Address</span>
                            <p>{viewClientDrawerData.address_street || `${viewClientDrawerData.name} Campus, Main Road`}, {viewClientDrawerData.city || 'Tirunelveli'}, {viewClientDrawerData.state || 'Tamil Nadu'}, IN, {viewClientDrawerData.pincode || '627002'}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const fullAddr = `${viewClientDrawerData.address_street || viewClientDrawerData.name + ' Campus, Main Road'}, ${viewClientDrawerData.city || 'Tirunelveli'}, ${viewClientDrawerData.state || 'Tamil Nadu'}, IN, ${viewClientDrawerData.pincode || '627002'}`;
                              navigator.clipboard.writeText(fullAddr);
                              showToast('Address copied to clipboard.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer shrink-0 ml-2"
                            title="Copy Address"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion 4: Shipping Details (PDF Page 2) */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#10121a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClientShippingAccordionOpen(!clientShippingAccordionOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-white/[0.02] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-sky-400" />
                        <span>Shipping Details</span>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", clientShippingAccordionOpen && "rotate-180")} />
                    </button>
                    {clientShippingAccordionOpen && (
                      <div className="p-4 pt-1 border-t border-white/[0.06] text-xs text-gray-300">
                        <p className="font-mono p-2.5 rounded-xl bg-black/30 border border-white/5">
                          {viewClientDrawerData.shipping_address || 'Same as billing address (Institutional Main Campus)'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Accordion 5: Attachments (PDF Page 2) */}
                  <div className="rounded-2xl border border-white/[0.08] bg-[#10121a] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClientAttachmentsAccordionOpen(!clientAttachmentsAccordionOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-white/[0.02] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-amber-400" />
                        <span>Attachments</span>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", clientAttachmentsAccordionOpen && "rotate-180")} />
                    </button>
                    {clientAttachmentsAccordionOpen && (
                      <div className="p-4 pt-1 border-t border-white/[0.06] space-y-3 text-xs">
                        <div className="p-4 rounded-xl border border-dashed border-white/15 bg-black/20 text-center space-y-1">
                          <Layers className="w-6 h-6 mx-auto text-gray-500" />
                          <p className="text-gray-300 font-semibold">Institutional Documents &amp; Purchase Orders</p>
                          <p className="text-[11px] text-gray-500">Tax exemption certificates, signed purchase agreements, or scanned documents.</p>
                          <button
                            type="button"
                            onClick={() => showToast('Attachment upload dialog ready.')}
                            className="mt-2 px-3 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 text-[11px] font-bold border border-amber-400/30 cursor-pointer inline-flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Upload Attachment</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB 2: CONTACTS (PDF Page 2) ── */}
              {clientDrawerTab === 'contacts' && (
                <div className="space-y-4">
                  {/* Primary Contact Card */}
                  <div className="p-4 rounded-2xl border border-white/10 bg-[#10121a] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300 font-bold text-sm">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">
                            {viewClientDrawerData.contact_person || 'Principal / Administrator'}
                          </h4>
                          <span className="text-xs text-amber-400 font-medium">
                            {viewClientDrawerData.designation || 'Head of Institution'}
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/30">
                        Primary Contact
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2 border-t border-white/5">
                      <div className="flex items-center gap-2 text-gray-300">
                        <Phone className="w-3.5 h-3.5 text-gray-500" />
                        <span className="font-mono">{viewClientDrawerData.phone || 'None'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-300">
                        <Mail className="w-3.5 h-3.5 text-gray-500" />
                        <span className="font-mono truncate">{viewClientDrawerData.email || 'None'}</span>
                      </div>
                    </div>

                    {/* Quick Call / WhatsApp / Email Actions */}
                    <div className="flex items-center gap-2 pt-2">
                      {viewClientDrawerData.phone && viewClientDrawerData.phone !== '-' && (
                        <>
                          <a
                            href={`tel:${viewClientDrawerData.phone}`}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${viewClientDrawerData.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(viewClientDrawerData.name)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </>
                      )}
                      {viewClientDrawerData.email && viewClientDrawerData.email !== '-' && (
                        <a
                          href={`mailto:${viewClientDrawerData.email}?subject=Murugan%20Enterprises%20Account%20Update`}
                          className="px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Administrative Office Contact */}
                  <div className="p-4 rounded-2xl border border-white/5 bg-white/[0.02] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Accounts &amp; Finance Desk</span>
                      <span className="text-[10px] text-gray-500">Secondary Contact</span>
                    </div>
                    <div className="text-xs text-gray-400 font-mono space-y-1">
                      <p>Desk: +91 94433 22110</p>
                      <p>Email: accounts@{viewClientDrawerData.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.edu.in</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ── TAB 3: INVOICES & QUOTATIONS (PDF Page 3) ── */}
              {clientDrawerTab === 'invoices' && (
                <div className="space-y-4">
                  {/* Financial KPI Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-[10px] text-gray-500 uppercase font-bold block">Invoices Count</span>
                      <p className="text-base font-extrabold text-white font-mono">
                        {viewClientDrawerData.invoices?.length || viewClientDrawerData.invoicesCount || 0}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-[10px] text-gray-500 uppercase font-bold block">Total Invoiced</span>
                      <p className="text-base font-extrabold text-emerald-400 font-mono">
                        {formatINR(viewClientDrawerData.totalInvoiced || 0)}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-[10px] text-gray-500 uppercase font-bold block">Total Paid</span>
                      <p className="text-base font-extrabold text-white font-mono">
                        {formatINR(viewClientDrawerData.totalPaid || 0)}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-[10px] text-gray-500 uppercase font-bold block">Outstanding Balance</span>
                      <p className="text-base font-extrabold text-rose-400 font-mono">
                        {formatINR(viewClientDrawerData.outstandingBalance || 0)}
                      </p>
                    </div>
                  </div>

                  {/* Linked Invoices Section */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-blue-400" />
                        <span>Tax Invoices ({viewClientDrawerData.invoices?.length || 0})</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setViewClientDrawerData(null);
                          handleCreateDocument('invoice');
                        }}
                        className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Create Invoice</span>
                      </button>
                    </div>

                    {(!viewClientDrawerData.invoices || viewClientDrawerData.invoices.length === 0) ? (
                      <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02] text-center text-gray-500 text-xs">
                        No invoices billed to this client yet.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/10 overflow-hidden bg-[#10121a]">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase text-[9px]">
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">Invoice #</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                              <th className="py-2 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {viewClientDrawerData.invoices.map((inv) => (
                              <tr key={inv.id} className="hover:bg-white/[0.02]">
                                <td className="py-2 px-3 text-gray-400 font-mono text-[11px]">
                                  {formatDate(inv.created_at || inv.date)}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold text-amber-400">
                                  {inv.id}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-white">
                                  {formatINR(inv.grand_total || inv.amount)}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span className={cn(
                                    "px-2 py-0.5 rounded-full text-[9px] font-bold border",
                                    inv.status === 'PAID' || inv.payment_status === 'Fully Paid'
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  )}>
                                    {inv.status || inv.payment_status || 'Unpaid'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Linked Quotations Section */}
                  <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-400" />
                        <span>Quotations &amp; Proposals ({viewClientDrawerData.quotations?.length || 0})</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setViewClientDrawerData(null);
                          handleCreateDocument('quote');
                        }}
                        className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Create Quotation</span>
                      </button>
                    </div>

                    {(!viewClientDrawerData.quotations || viewClientDrawerData.quotations.length === 0) ? (
                      <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02] text-center text-gray-500 text-xs">
                        No quotations generated for this client yet.
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/10 overflow-hidden bg-[#10121a]">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase text-[9px]">
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">Quotation #</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                              <th className="py-2 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {viewClientDrawerData.quotations.map((q) => (
                              <tr key={q.id} className="hover:bg-white/[0.02]">
                                <td className="py-2 px-3 text-gray-400 font-mono text-[11px]">
                                  {formatDate(q.created_at || q.date)}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold text-amber-400">
                                  {q.id}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-white">
                                  {formatINR(q.grand_total || q.amount)}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/30">
                                    {q.status || 'Sent'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                </div>
              )}

            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9. Add / Edit Client Floating Modal (Refrens CRM Suite) ─────────── */}
      {clientModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
            onClick={() => setClientModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-xl bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto space-y-5"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">
                    {editingClient ? 'Edit Client Profile' : 'Add New Client / Prospect'}
                  </h3>
                  <p className="text-[11px] text-gray-400">Refrens CRM Institutional Directory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClientModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveClient} className="space-y-4">
              
              {/* Institution / Client Name */}
              <div>
                <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                  Institution / Client Name <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bharathi Matriculation Higher Secondary School"
                  value={clientFormData.name}
                  onChange={(e) => setClientFormData({ ...clientFormData, name: e.target.value })}
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-semibold"
                />
              </div>

              {/* Client Type & Industry */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Relationship Type
                  </label>
                  <div className="flex items-center gap-2">
                    {['Prospect', 'Client'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setClientFormData({ ...clientFormData, client_type: type })}
                        className={cn(
                          "flex-1 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                          clientFormData.client_type === type
                            ? type === 'Client'
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                              : "bg-sky-500/20 text-sky-300 border-sky-500/50"
                            : "bg-white/[0.04] text-gray-400 border-white/10 hover:text-white"
                        )}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Industry
                  </label>
                  <select
                    value={clientFormData.industry}
                    onChange={(e) => setClientFormData({ ...clientFormData, industry: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/60 cursor-pointer"
                  >
                    <option value="Education">Education</option>
                    <option value="Footwear">Footwear &amp; Retail</option>
                    <option value="Uniforms">Uniforms &amp; Apparel</option>
                    <option value="Government">Government / Public</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Contact Person & Designation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. Subramanian"
                    value={clientFormData.contact_person}
                    onChange={(e) => setClientFormData({ ...clientFormData, contact_person: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Principal / Correspondent"
                    value={clientFormData.designation}
                    onChange={(e) => setClientFormData({ ...clientFormData, designation: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 98421 55660"
                    value={clientFormData.phone}
                    onChange={(e) => setClientFormData({ ...clientFormData, phone: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. principal@school.edu.in"
                    value={clientFormData.email}
                    onChange={(e) => setClientFormData({ ...clientFormData, email: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
                  />
                </div>
              </div>

              {/* GSTIN & PAN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    GSTIN (Tax ID)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    value={clientFormData.gstin}
                    onChange={(e) => setClientFormData({ ...clientFormData, gstin: e.target.value.toUpperCase() })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    PAN
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AAAAA0000A"
                    value={clientFormData.pan}
                    onChange={(e) => setClientFormData({ ...clientFormData, pan: e.target.value.toUpperCase() })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono uppercase"
                  />
                </div>
              </div>

              {/* Street Address & City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    placeholder="Campus Street / Area"
                    value={clientFormData.address_street}
                    onChange={(e) => setClientFormData({ ...clientFormData, address_street: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    City / District
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Tirunelveli"
                    value={clientFormData.city}
                    onChange={(e) => setClientFormData({ ...clientFormData, city: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
              </div>

              {/* State & Pincode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    placeholder="Tamil Nadu"
                    value={clientFormData.state}
                    onChange={(e) => setClientFormData({ ...clientFormData, state: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    placeholder="627001"
                    value={clientFormData.pincode}
                    onChange={(e) => setClientFormData({ ...clientFormData, pincode: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                  Internal Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Key contacts, payment terms, or institutional details..."
                  value={clientFormData.notes}
                  onChange={(e) => setClientFormData({ ...clientFormData, notes: e.target.value })}
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 resize-none"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setClientModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-xs shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  {editingClient ? 'Update Client' : 'Save Client to CRM'}
                </button>
              </div>

            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.3 Quick Preview Slide-Over Drawer for Purchases (PDF Page 14) ───── */}
      {quickPreviewPurchase && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setQuickPreviewPurchase(null)}
          />

          {/* Slide-over panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="relative w-full max-w-4xl bg-[#0e1018] border-l border-white/10 shadow-2xl flex flex-col z-10 overflow-hidden"
          >
            {/* Top Bar with ID and Action Icons (PDF Page 14) */}
            <div className="px-6 py-4 bg-[#141522] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-base text-white">#{quickPreviewPurchase.id}</span>
                <span className={cn(
                  "px-2.5 py-0.5 rounded-full text-xs font-bold border",
                  quickPreviewPurchase.status === 'Paid' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                  quickPreviewPurchase.isOverdue || quickPreviewPurchase.status === 'Overdue' ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                  "bg-blue-500/20 text-blue-300 border-blue-500/30"
                )}>
                  {quickPreviewPurchase.status}
                </span>
              </div>

              {/* Action Buttons: Open, Email/WhatsApp, Duplicate, Download, Edit, Close */}
              <div className="flex items-center gap-1.5 text-xs text-gray-300">
                <button
                  type="button"
                  onClick={() => {
                    showToast(`Opening document view for #${quickPreviewPurchase.id}`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Open full view"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    showToast(`Dispatched invoice #${quickPreviewPurchase.id} via Email & WhatsApp`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Share document"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Email / WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleDuplicatePurchase(quickPreviewPurchase);
                    setQuickPreviewPurchase(null);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Duplicate bill"
                >
                  <Copy className="w-3.5 h-3.5 text-teal-400" />
                  <span>Duplicate</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleExportPurchasesCSV();
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Download CSV"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const p = quickPreviewPurchase;
                    setQuickPreviewPurchase(null);
                    handleOpenEditPurchase(p);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Edit bill"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Edit</span>
                </button>

                <div className="h-4 w-px bg-white/20 mx-1" />

                <button
                  type="button"
                  onClick={() => setQuickPreviewPurchase(null)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  title="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Document Body matching PDF Page 14 */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-[#0c0d15] text-white">
              
              {/* Top Banner: Purchase Header + Metadata Table */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-black tracking-tight text-white">Purchase</h2>
                    <span className={cn(
                      "px-2.5 py-0.5 rounded-full text-xs font-bold border",
                      quickPreviewPurchase.status === 'Paid' ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                      quickPreviewPurchase.isOverdue || quickPreviewPurchase.status === 'Overdue' ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                      "bg-blue-500/20 text-blue-300 border-blue-500/30"
                    )}>
                      {quickPreviewPurchase.status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    Expenditure Reference &amp; Vendor Invoice Statement
                  </div>
                </div>

                {/* Key Details Table (Purchase No, Purchase Date, Due Date) */}
                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 text-xs font-mono space-y-1.5 min-w-[240px]">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Purchase No:</span>
                    <strong className="text-white font-bold">{quickPreviewPurchase.id}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Purchase Date:</span>
                    <strong className="text-gray-200">{quickPreviewPurchase.expenseDate}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Due Date:</span>
                    <strong className="text-amber-400">{quickPreviewPurchase.dueDate}</strong>
                  </div>
                </div>
              </div>

              {/* Side-by-Side Purple Cards: Billed By vs Billed To (PDF Page 14) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Billed By (Supplier) */}
                <div className="bg-purple-950/20 border border-purple-500/30 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-purple-300">
                    Billed By
                  </div>
                  <div className="text-sm font-bold text-white uppercase tracking-tight">
                    {quickPreviewPurchase.vendorName}
                  </div>
                  <div className="text-xs text-purple-200/80 leading-relaxed font-sans">
                    28/349 A Bindaganj Near Gudri Mansoor Khan<br />
                    Agra, Uttar Pradesh - 282003,<br />
                    Uttar Pradesh, India - 282003
                  </div>
                  <div className="text-[11px] font-mono text-purple-300 pt-1">
                    Vendor ID: {quickPreviewPurchase.vendorId || 'VND-0001'} | Invoice: {quickPreviewPurchase.invoiceNumber}
                  </div>
                </div>

                {/* Billed To (Recipient - Murugan Enterprises) */}
                <div className="bg-purple-950/20 border border-purple-500/30 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-purple-300">
                    Billed To
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight">
                    MURUGAN ENTERPRISES
                  </div>
                  <div className="text-xs text-purple-200/80 leading-relaxed font-sans">
                    36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,<br />
                    Tamil Nadu, India - 627412
                  </div>
                  <div className="text-[11px] font-mono text-purple-300/90 pt-1 space-y-0.5">
                    <div>GSTIN: 33KRQPS6169P1ZE</div>
                    <div>PAN: KRQPS6169P</div>
                    <div>Phone: +91 90252 68869</div>
                  </div>
                </div>

              </div>

              {/* Place of Supply Line */}
              <div className="flex flex-wrap items-center justify-between text-xs font-mono text-gray-400 bg-white/[0.02] border border-white/5 px-4 py-2 rounded-xl">
                <div>Country of Supply: <strong className="text-white">India</strong></div>
                <div>Place of Supply: <strong className="text-white">Tamil Nadu (33)</strong></div>
              </div>

              {/* ── Grouped Line Items Table (PDF Page 14) ── */}
              <div className="space-y-4">
                <div className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Itemized Consignment Breakdown</span>
                </div>

                {quickPreviewPurchase.groups && quickPreviewPurchase.groups.length > 0 ? (
                  <div className="space-y-6">
                    {quickPreviewPurchase.groups.map((group, gIdx) => {
                      const groupQty = (group.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
                      const groupAmount = (group.items || []).reduce((acc, it) => acc + (Number(it.amount) || ((Number(it.quantity) || 0) * (Number(it.rate) || 0))), 0);
                      const groupTotal = (group.items || []).reduce((acc, it) => acc + (Number(it.total) || (Number(it.amount) || 0) * 1.05), 0);

                      return (
                        <div key={group.name || gIdx} className="border border-white/10 rounded-2xl overflow-hidden shadow-sm">
                          
                          {/* Section Header (WOMENS / MENS) */}
                          <div className="bg-purple-950/40 px-4 py-2 border-b border-purple-500/30 flex items-center justify-between">
                            <span className="text-xs font-black uppercase tracking-widest text-purple-200">
                              {group.name}
                            </span>
                            <span className="text-[11px] font-mono text-purple-300">
                              {groupQty} PRS
                            </span>
                          </div>

                          {/* Items Table */}
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-white/[0.02] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                                <th className="py-2.5 px-3 w-8 text-center">#</th>
                                <th className="py-2.5 px-3">Item Description</th>
                                <th className="py-2.5 px-3 text-center">Size</th>
                                <th className="py-2.5 px-3 text-center">GST Rate</th>
                                <th className="py-2.5 px-3 text-right">Quantity</th>
                                <th className="py-2.5 px-3 text-center">Unit</th>
                                <th className="py-2.5 px-3 text-right">Rate</th>
                                <th className="py-2.5 px-3 text-right">Amount</th>
                                <th className="py-2.5 px-3 text-right">IGST</th>
                                <th className="py-2.5 px-3 text-right font-bold text-white">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.04]">
                              {(group.items || []).map((item, iIdx) => {
                                const itQty = Number(item.quantity) || 0;
                                const itRate = Number(item.rate) || 0;
                                const itAmt = Number(item.amount) || (itQty * itRate);
                                const itGstRate = Number(item.gstRate ?? item.gst_rate ?? 5);
                                const itIgst = Number(item.igst ?? (itAmt * (itGstRate / 100)));
                                const itTot = Number(item.total ?? (itAmt + itIgst));

                                return (
                                  <tr key={iIdx} className="hover:bg-white/[0.02] text-gray-300 font-sans">
                                    <td className="py-2 px-3 text-center text-gray-500 font-mono">{iIdx + 1}.</td>
                                    <td className="py-2 px-3 font-semibold text-white">
                                      <div>{item.description}</div>
                                      <div className="text-[10px] text-gray-500 font-mono">HSN/SAC: {item.hsn || '6404'}</div>
                                    </td>
                                    <td className="py-2 px-3 text-center font-mono font-bold text-amber-300">{item.size}</td>
                                    <td className="py-2 px-3 text-center font-mono">{itGstRate}%</td>
                                    <td className="py-2 px-3 text-right font-mono font-bold text-white">{itQty}</td>
                                    <td className="py-2 px-3 text-center text-gray-400">{item.unit || 'PRS'}</td>
                                    <td className="py-2 px-3 text-right font-mono">{formatINR(itRate)}</td>
                                    <td className="py-2 px-3 text-right font-mono">{formatINR(itAmt)}</td>
                                    <td className="py-2 px-3 text-right font-mono text-purple-300">{formatINR(itIgst)}</td>
                                    <td className="py-2 px-3 text-right font-mono font-bold text-white">{formatINR(itTot)}</td>
                                  </tr>
                                );
                              })}

                              {/* Section Subtotal Row matching PDF Page 14 */}
                              <tr className="bg-purple-950/20 border-t border-purple-500/20 font-black text-xs text-purple-200">
                                <td colSpan={4} className="py-2.5 px-3 text-right uppercase tracking-wider font-extrabold text-[11px]">
                                  Sub total
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-white">
                                  {groupQty}
                                </td>
                                <td className="py-2.5 px-3 text-center text-gray-400">PRS</td>
                                <td className="py-2.5 px-3"></td>
                                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-white">
                                  {formatINR(groupAmount)}
                                </td>
                                <td className="py-2.5 px-3"></td>
                                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-purple-300">
                                  {formatINR(groupTotal)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {/* Overall Financial Totals Card matching PDF Page 14 */}
                <div className="flex justify-end pt-4">
                  <div className="w-full sm:w-80 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Amount:</span>
                      <strong className="text-white font-bold">{formatINR(quickPreviewPurchase.subtotal || quickPreviewPurchase.amount)}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">IGST:</span>
                      <strong className="text-purple-300 font-bold">{formatINR(quickPreviewPurchase.taxTotal || 0)}</strong>
                    </div>
                    <div className="h-px bg-white/10 my-1" />
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white font-bold">Total (INR):</span>
                      <strong className="text-base text-white font-black">{formatINR(quickPreviewPurchase.amount)}</strong>
                    </div>
                    <div className="flex items-center justify-between text-gray-400">
                      <span>Amount Paid:</span>
                      <strong className="text-emerald-400 font-bold">({formatINR(quickPreviewPurchase.amountPaid || 0)})</strong>
                    </div>
                    <div className="flex items-center justify-between text-sm pt-1 border-t border-white/10">
                      <span className="text-amber-400 font-bold">Due Amount:</span>
                      <strong className="text-amber-400 font-black">{formatINR(quickPreviewPurchase.dueAmount || 0)}</strong>
                    </div>
                  </div>
                </div>

              </div>

            </div>

          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.4 Add / Edit Expense Floating Modal (with Grouped Items Engine) ── */}
      {purchaseModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
            onClick={() => setPurchaseModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-3xl bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto space-y-5"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-black font-extrabold">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">
                    {editingPurchase ? `Edit Expense Bill #${editingPurchase.id}` : 'Record Purchase / Expense Bill'}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Supports categorized item groups (e.g. WOMENS &amp; MENS sections with individual sizes and rates)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPurchaseModalOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSavePurchase} className="space-y-4">
              
              {/* Row 1: Vendor & Invoice Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Vendor / Supplier <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={purchaseFormData.vendor_name}
                    onChange={(e) => {
                      const vName = e.target.value;
                      const match = displayVendors.find(v => v.name === vName);
                      setPurchaseFormData(prev => ({
                        ...prev,
                        vendor_name: vName,
                        vendor_id: match ? match.id : ''
                      }));
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  >
                    {displayVendors.map(v => (
                      <option key={v.id} value={v.name} className="bg-black text-white">
                        {v.name} ({v.city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Invoice # <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={purchaseFormData.invoice_number}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, invoice_number: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                    placeholder="e.g. INV-2026-902"
                  />
                </div>
              </div>

              {/* Row 2: Expense Date, Due Date, Payment Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Expense Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={purchaseFormData.expense_date}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, expense_date: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={purchaseFormData.due_date}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, due_date: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payment Date (if paid)
                  </label>
                  <input
                    type="date"
                    value={purchaseFormData.payment_date}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, payment_date: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* Row 3: Expenditure Type, Status, Reverse Charge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Expenditure Type
                  </label>
                  <select
                    value={purchaseFormData.expenditure_type}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, expenditure_type: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="Regular" className="bg-black">Regular</option>
                    <option value="Petty" className="bg-black">Petty Expenditure</option>
                    <option value="Recurring" className="bg-black">Recurring</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Bill Status
                  </label>
                  <select
                    value={purchaseFormData.status}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="Part Paid" className="bg-black">Part Paid</option>
                    <option value="Paid" className="bg-black">Paid</option>
                    <option value="Overdue" className="bg-black">Overdue</option>
                    <option value="Draft" className="bg-black">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Reverse Charge
                  </label>
                  <select
                    value={purchaseFormData.reverse_charge}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, reverse_charge: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  >
                    <option value="No" className="bg-black">No</option>
                    <option value="Yes" className="bg-black">Yes</option>
                  </select>
                </div>
              </div>

              {/* ── Item Grouping Engine Builder (PDF Page 14) ── */}
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                      Grouped Line Items
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono">
                      ({purchaseFormData.groups.length} Groups)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const groupName = prompt('Enter new group name (e.g. WOMENS, MENS, ACCESSORIES):');
                      if (groupName && groupName.trim()) {
                        setPurchaseFormData(prev => ({
                          ...prev,
                          groups: [
                            ...prev.groups,
                            {
                              name: groupName.trim().toUpperCase(),
                              items: [
                                { description: `${groupName.trim().toUpperCase()} ITEM`, hsn: '6404', size: 'Standard', gstRate: 5, quantity: 10, unit: 'PRS', rate: 280 }
                              ]
                            }
                          ]
                        }));
                      }
                    }}
                    className="px-2.5 py-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item Group</span>
                  </button>
                </div>

                {purchaseFormData.groups.map((group, gIdx) => (
                  <div key={gIdx} className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black uppercase tracking-widest text-purple-300">
                          {group.name}
                        </span>
                        <span className="text-[10px] text-gray-500 font-mono">Section {gIdx + 1}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPurchaseFormData(prev => {
                              const nextGroups = [...prev.groups];
                              nextGroups[gIdx] = {
                                ...nextGroups[gIdx],
                                items: [
                                  ...nextGroups[gIdx].items,
                                  { description: `${group.name} ITEM`, hsn: '6404', size: '8', gstRate: 5, quantity: 10, unit: 'PRS', rate: 280 }
                                ]
                              };
                              return { ...prev, groups: nextGroups };
                            });
                          }}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold cursor-pointer"
                        >
                          + Add Item Row
                        </button>
                        {purchaseFormData.groups.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPurchaseFormData(prev => ({
                                ...prev,
                                groups: prev.groups.filter((_, idx) => idx !== gIdx)
                              }));
                            }}
                            className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400 transition-colors cursor-pointer"
                            title="Delete Group"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Group Items Input Grid */}
                    <div className="space-y-2">
                      {group.items.map((item, iIdx) => (
                        <div key={iIdx} className="grid grid-cols-12 gap-2 items-center bg-white/[0.01] p-2 rounded-xl border border-white/5">
                          <div className="col-span-4">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPurchaseFormData(prev => {
                                  const nextGroups = [...prev.groups];
                                  nextGroups[gIdx].items[iIdx].description = val;
                                  return { ...prev, groups: nextGroups };
                                });
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                              placeholder="Item description"
                            />
                          </div>
                          <div className="col-span-2">
                            <input
                              type="text"
                              value={item.size}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPurchaseFormData(prev => {
                                  const nextGroups = [...prev.groups];
                                  nextGroups[gIdx].items[iIdx].size = val;
                                  return { ...prev, groups: nextGroups };
                                });
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-amber-300 font-mono text-center"
                              placeholder="Size"
                            />
                          </div>
                          <div className="col-span-2">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setPurchaseFormData(prev => {
                                  const nextGroups = [...prev.groups];
                                  nextGroups[gIdx].items[iIdx].quantity = val;
                                  return { ...prev, groups: nextGroups };
                                });
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono text-right"
                              placeholder="Qty"
                            />
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              step="any"
                              value={item.rate}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setPurchaseFormData(prev => {
                                  const nextGroups = [...prev.groups];
                                  nextGroups[gIdx].items[iIdx].rate = val;
                                  return { ...prev, groups: nextGroups };
                                });
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono text-right"
                              placeholder="Rate (₹)"
                            />
                          </div>
                          <div className="col-span-1 text-center">
                            {group.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPurchaseFormData(prev => {
                                    const nextGroups = [...prev.groups];
                                    nextGroups[gIdx].items = nextGroups[gIdx].items.filter((_, idx) => idx !== iIdx);
                                    return { ...prev, groups: nextGroups };
                                  });
                                }}
                                className="text-gray-500 hover:text-rose-400 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>
                ))}
              </div>

              {/* Amount Paid input */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Amount Paid So Far (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={purchaseFormData.amount_paid}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, amount_paid: Number(e.target.value) }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Notes / Remarks
                  </label>
                  <input
                    type="text"
                    value={purchaseFormData.notes}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, notes: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                    placeholder="Consignment delivery details..."
                  />
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setPurchaseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  {editingPurchase ? 'Update Expense Bill' : 'Record Expense Bill'}
                </button>
              </div>

            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.1 View Vendor Slide-Over Drawer (PDF Page 12 - "on clicking view vendor") ─ */}
      {viewVendorDrawerData && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={() => setViewVendorDrawerData(null)}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="relative w-full max-w-2xl bg-[#0c0d15] border-l border-white/10 shadow-2xl flex flex-col h-full z-10 overflow-hidden"
          >
            {/* Drawer Top Header (PDF Page 12) */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0e1018]">
              <div>
                <h2 className="text-lg font-black text-white tracking-tight uppercase">
                  {viewVendorDrawerData.name}
                </h2>
                <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono font-bold text-[10px] border border-emerald-500/30">
                    Vendor
                  </span>
                  <span>·</span>
                  <span className="font-mono text-emerald-400">{viewVendorDrawerData.id}</span>
                  <span>·</span>
                  <span>{viewVendorDrawerData.industry || 'Manufacturing'}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => showToast(`Vendor Statement generated for ${viewVendorDrawerData.name}.`)}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-200 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  <span>View Statement</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEditVendor(viewVendorDrawerData)}
                  className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  title="Edit Vendor"
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setViewVendorDrawerData(null)}
                  className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs (Vendor Details | Contacts | Purchases) */}
            <div className="flex items-center gap-1 px-5 border-b border-white/10 bg-[#0a0b12] text-xs font-bold">
              {[
                { id: 'details', label: 'Vendor Details', icon: Building2 },
                { id: 'contacts', label: 'Contacts', icon: Users },
                { id: 'purchases', label: 'Purchases', icon: ShoppingBag }
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = vendorDrawerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setVendorDrawerTab(tab.id)}
                    className={cn(
                      "flex items-center gap-2 py-3 px-3 border-b-2 font-bold text-xs transition-colors cursor-pointer",
                      isActive
                        ? "border-emerald-400 text-emerald-300 bg-emerald-400/[0.04]"
                        : "border-transparent text-gray-400 hover:text-white hover:bg-white/[0.02]"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              
              {/* TAB 1: VENDOR DETAILS (PDF Page 12 - "on clicking view vendor") */}
              {vendorDrawerTab === 'details' && (
                <div className="space-y-4">
                  {/* Avatar Profile Card */}
                  <div className="p-4 rounded-2xl bg-[#11131e] border border-white/10 flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-700/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-center font-black text-lg shrink-0">
                      {viewVendorDrawerData.name?.charAt(0) || 'V'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-white text-sm truncate uppercase tracking-tight">
                          {viewVendorDrawerData.name}
                        </h3>
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Vendor
                        </span>
                      </div>
                      <div className="text-xs text-gray-400 flex items-center gap-1.5 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                        <span className="truncate">
                          {viewVendorDrawerData.address_street || 'Industrial Area'}, {viewVendorDrawerData.city || 'Morbi'}, {viewVendorDrawerData.country || 'IN'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const full = `${viewVendorDrawerData.address_street || ''}, ${viewVendorDrawerData.city || ''}, ${viewVendorDrawerData.state || ''} - ${viewVendorDrawerData.pincode || ''}`;
                            navigator.clipboard.writeText(full);
                            showToast('Address copied.');
                          }}
                          className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                          title="Copy Address"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 3-Column Quick Metadata Grid */}
                  <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[#11131e]/60 border border-white/5 text-xs text-center font-mono">
                    <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Unique Key</span>
                      <span className="font-bold text-emerald-400 text-xs">{viewVendorDrawerData.id}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Alias</span>
                      <span className="text-gray-300 text-xs">-</span>
                    </div>
                    <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] font-bold text-gray-500 uppercase block">Created On</span>
                      <span className="text-gray-300 text-xs font-mono">
                        {formatDate(viewVendorDrawerData.created_at || '2026-02-18')}
                      </span>
                    </div>
                  </div>

                  {/* Collapsible Accordion 1: Tax Information (PDF Page 12) */}
                  <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#11131e]/70">
                    <button
                      type="button"
                      onClick={() => setVendorTaxAccordionOpen(!vendorTaxAccordionOpen)}
                      className="w-full flex items-center justify-between p-3.5 hover:bg-white/[0.02] text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Tax Information</span>
                      </span>
                      {vendorTaxAccordionOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                    </button>

                    {vendorTaxAccordionOpen && (
                      <div className="p-3.5 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">GSTIN</span>
                            <span className="text-white font-mono font-bold text-xs">{viewVendorDrawerData.gstin || '24AAJFE6168Q1ZR'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewVendorDrawerData.gstin || '24AAJFE6168Q1ZR');
                              showToast('GSTIN copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy GSTIN"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">PAN</span>
                            <span className="text-white font-mono font-bold text-xs">{viewVendorDrawerData.pan || 'AAJFE6168Q'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewVendorDrawerData.pan || 'AAJFE6168Q');
                              showToast('PAN copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                            title="Copy PAN"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">Client Type</span>
                            <span className="text-white text-xs font-semibold">{viewVendorDrawerData.client_type || 'REG'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewVendorDrawerData.client_type || 'REG');
                              showToast('Type copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <div>
                            <span className="text-gray-500 text-[10px] uppercase font-bold block">GST State</span>
                            <span className="text-white font-mono text-xs">{viewVendorDrawerData.gst_state || '24 - Gujarat'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(viewVendorDrawerData.gst_state || '24');
                              showToast('GST State copied.');
                            }}
                            className="p-1 rounded text-gray-500 hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Collapsible Accordion 2: Custom Fields (PDF Page 12) */}
                  <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#11131e]/70">
                    <button
                      type="button"
                      onClick={() => setVendorCustomAccordionOpen(!vendorCustomAccordionOpen)}
                      className="w-full flex items-center justify-between p-3.5 hover:bg-white/[0.02] text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Custom Fields</span>
                      </span>
                      {vendorCustomAccordionOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                    </button>

                    {vendorCustomAccordionOpen && (
                      <div className="p-3.5 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-500 text-[10px] uppercase font-bold block">Primary Branch</span>
                          <span className="text-white text-xs">{viewVendorDrawerData.city || 'Coimbatore'}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-500 text-[10px] uppercase font-bold block">Supplier Tier</span>
                          <span className="text-emerald-400 font-bold text-xs">{viewVendorDrawerData.status === 'Active' ? 'Tier-1 Supplier' : 'Legacy'}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-500 text-[10px] uppercase font-bold block">Trust Score</span>
                          <span className="text-emerald-300 font-bold text-xs">{viewVendorDrawerData.trust_score || 96}% Tier-1</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-500 text-[10px] uppercase font-bold block">Payment Terms</span>
                          <span className="text-white text-xs">30 Days Net</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Collapsible Accordion 3: Address (PDF Page 12) */}
                  <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#11131e]/70">
                    <button
                      type="button"
                      onClick={() => setVendorAddressAccordionOpen(!vendorAddressAccordionOpen)}
                      className="w-full flex items-center justify-between p-3.5 hover:bg-white/[0.02] text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        <span>Address</span>
                      </span>
                      {vendorAddressAccordionOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                    </button>

                    {vendorAddressAccordionOpen && (
                      <div className="p-3.5 border-t border-white/5 text-xs text-gray-300 space-y-1">
                        <p className="font-semibold text-white">{viewVendorDrawerData.name}</p>
                        <p>{viewVendorDrawerData.address_street || 'Industrial Estate, Main Road'}, {viewVendorDrawerData.city || 'Coimbatore'}, {viewVendorDrawerData.state || 'Tamil Nadu'} - {viewVendorDrawerData.pincode || '641001'}</p>
                      </div>
                    )}
                  </div>

                </div>
              )}

              {/* TAB 2: CONTACTS */}
              {vendorDrawerTab === 'contacts' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#11131e] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-white text-sm">
                          {viewVendorDrawerData.contact_person || 'Manager / Commercial Head'}
                        </h4>
                        <p className="text-[11px] text-gray-400">{viewVendorDrawerData.designation || 'Head of Supply Desk'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Primary Contact
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-white/5">
                      <div>
                        <span className="text-[10px] text-gray-500 block uppercase font-bold">Direct Phone</span>
                        <span className="font-mono text-gray-200">{viewVendorDrawerData.phone || '+91 98401 23456'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-500 block uppercase font-bold">Email Address</span>
                        <span className="font-mono text-gray-200 truncate block">{viewVendorDrawerData.email || 'orders@vendor.in'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      {viewVendorDrawerData.phone && (
                        <>
                          <a
                            href={`tel:${viewVendorDrawerData.phone}`}
                            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${viewVendorDrawerData.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(viewVendorDrawerData.name)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </>
                      )}
                      {viewVendorDrawerData.email && (
                        <a
                          href={`mailto:${viewVendorDrawerData.email}?subject=Murugan%20Enterprises%20Vendor%20Order`}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5 text-blue-400" />
                          <span>Email</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PURCHASES & VENDOR BILLS */}
              {vendorDrawerTab === 'purchases' && (
                <div className="space-y-4">
                  {/* Financial KPI Cards */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-2xl bg-[#11131e] border border-white/10 text-center">
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Total Purchases</span>
                      <span className="font-mono font-black text-sm text-white">
                        {formatINR(viewVendorDrawerData.totalPurchased || 49980)}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#11131e] border border-white/10 text-center">
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Total Paid</span>
                      <span className="font-mono font-black text-sm text-emerald-400">
                        {formatINR(viewVendorDrawerData.totalPaid || 25390)}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#11131e] border border-white/10 text-center">
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Outstanding</span>
                      <span className="font-mono font-black text-sm text-rose-400">
                        {formatINR(viewVendorDrawerData.outstandingBalance || 24590)}
                      </span>
                    </div>
                  </div>

                  {/* Linked Purchase Bills Table */}
                  <div className="rounded-2xl border border-white/10 overflow-hidden bg-[#11131e]">
                    <div className="p-3 bg-white/[0.03] border-b border-white/10 text-xs font-bold text-white flex items-center justify-between">
                      <span>Linked Purchase Bills</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('purchases');
                          setViewVendorDrawerData(null);
                        }}
                        className="text-emerald-400 hover:text-emerald-300 text-[11px] cursor-pointer"
                      >
                        Open Bills Register →
                      </button>
                    </div>

                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/[0.02] text-gray-400 uppercase text-[10px] font-mono">
                        <tr>
                          <th className="py-2.5 px-3">Bill #</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono text-xs">
                        <tr className="hover:bg-white/[0.02]">
                          <td className="py-2 px-3 font-bold text-emerald-400">INV-2026-902</td>
                          <td className="py-2 px-3 text-gray-400">Nov 02, 2026</td>
                          <td className="py-2 px-3 text-right text-white font-bold">{formatINR(49980)}</td>
                          <td className="py-2 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                              Part Paid
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.2 Add / Edit Vendor Floating Modal (PDF Page 12) ────────────────── */}
      {vendorModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
            onClick={() => setVendorModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-xl bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto space-y-5"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-400/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">
                    {editingVendor ? 'Edit Vendor Profile' : 'Add New Vendor / Supplier'}
                  </h3>
                  <p className="text-[11px] text-gray-400">Refrens Purchases &amp; Expenses Directory</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveVendor} className="space-y-4">
              
              {/* Vendor Name */}
              <div>
                <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                  Vendor / Supplier Business Name <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. EBI fashion / ACTIVE FOOT MART"
                  value={vendorFormData.name}
                  onChange={(e) => setVendorFormData({ ...vendorFormData, name: e.target.value })}
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-semibold uppercase"
                />
              </div>

              {/* Industry & Client/Vendor Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Industry / Product Category
                  </label>
                  <select
                    value={vendorFormData.industry}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, industry: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400/60 cursor-pointer"
                  >
                    <option value="Manufacturing & Textiles">Manufacturing &amp; Textiles</option>
                    <option value="socks manufacture">Socks Manufacture</option>
                    <option value="Footwear & Uniforms">Footwear &amp; Uniforms</option>
                    <option value="Stitching & Tailoring">Stitching &amp; Tailoring</option>
                    <option value="Accessories & Crests">Accessories &amp; Crests</option>
                    <option value="Yarn & Raw Materials">Yarn &amp; Raw Materials</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Registration Type
                  </label>
                  <select
                    value={vendorFormData.client_type}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, client_type: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400/60 cursor-pointer"
                  >
                    <option value="REG">Regular (REG)</option>
                    <option value="Composition">Composition</option>
                    <option value="Unregistered">Unregistered</option>
                  </select>
                </div>
              </div>

              {/* Contact Person & Designation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. Bhavesh Patel"
                    value={vendorFormData.contact_person}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, contact_person: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Proprietor / Managing Director"
                    value={vendorFormData.designation}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, designation: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60"
                  />
                </div>
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +91 91040 43036"
                    value={vendorFormData.phone}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, phone: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. care@refrens.com"
                    value={vendorFormData.email}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, email: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-mono"
                  />
                </div>
              </div>

              {/* GSTIN & PAN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    GSTIN
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 24AAJFE6168Q1ZR"
                    value={vendorFormData.gstin}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, gstin: e.target.value.toUpperCase() })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    PAN
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AAJFE6168Q"
                    value={vendorFormData.pan}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, pan: e.target.value.toUpperCase() })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-mono uppercase"
                  />
                </div>
              </div>

              {/* Street Address & City */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Plot 48, GIDC Phase II, Sanala Road"
                    value={vendorFormData.address_street}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, address_street: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    City / Town
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Morbi"
                    value={vendorFormData.city}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, city: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60"
                  />
                </div>
              </div>

              {/* State & Pincode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={vendorFormData.state}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, state: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 363641"
                    value={vendorFormData.pincode}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, pincode: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 font-mono"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                  Supplier Notes &amp; Terms
                </label>
                <textarea
                  rows={2}
                  placeholder="Payment terms, delivery schedules, supply categories..."
                  value={vendorFormData.notes}
                  onChange={(e) => setVendorFormData({ ...vendorFormData, notes: e.target.value })}
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400/60 resize-none"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setVendorModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  {editingVendor ? 'Update Vendor' : 'Save Vendor to Directory'}
                </button>
              </div>

            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.4 Quick Preview Slide-Over Drawer for Payout Receipts (PDF Page 15-16) ───── */}
      {quickPreviewPayout && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setQuickPreviewPayout(null)}
          />

          {/* Slide-over panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="relative w-full max-w-3xl bg-[#0e1018] border-l border-white/10 shadow-2xl flex flex-col z-10 overflow-hidden"
          >
            {/* Top Bar with ID and Action Icons (PDF Page 15 & 16) */}
            <div className="px-6 py-4 bg-[#141522] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-base text-white">#{quickPreviewPayout.receiptNo}</span>
                <span className={cn(
                  "px-2.5 py-0.5 rounded-full text-xs font-bold border",
                  quickPreviewPayout.status === 'Settled'
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                    : quickPreviewPayout.status === 'Advance'
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                    : "bg-rose-500/20 text-rose-300 border-rose-500/30"
                )}>
                  {quickPreviewPayout.status}
                </span>
                <span className="text-xs text-white/40 font-mono">· Outward Voucher</span>
              </div>

              {/* Action Buttons: Open, Email, WhatsApp, Download, Edit, Close */}
              <div className="flex items-center gap-1.5 text-xs text-gray-300">
                <button
                  type="button"
                  onClick={() => showToast(`Opening document view for Payout #${quickPreviewPayout.receiptNo}`)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Open full view"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSendEmailPayout(quickPreviewPayout)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Send via Email"
                >
                  <Mail className="w-3.5 h-3.5 text-blue-400" />
                  <span>Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast(`WhatsApp notification queued for #${quickPreviewPayout.receiptNo}.`)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Send via WhatsApp"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => showToast(`Downloading Payout Receipt PDF #${quickPreviewPayout.receiptNo}...`)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Download PDF"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const p = quickPreviewPayout;
                    setQuickPreviewPayout(null);
                    handleOpenEditPayout(p);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Edit Payout"
                >
                  <Edit2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Edit</span>
                </button>

                <div className="h-4 w-px bg-white/10 mx-1" />

                <button
                  type="button"
                  onClick={() => setQuickPreviewPayout(null)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  title="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Document Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Header Box */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-4 border-b border-white/10">
                <div>
                  <h1 className="text-xl font-black text-white tracking-tight uppercase">
                    PAYOUT RECEIPT VOUCHER
                  </h1>
                  <p className="text-xs text-gray-400 font-sans mt-0.5">
                    Official outward disbursement confirmation record
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono text-emerald-400">
                    #{quickPreviewPayout.receiptNo}
                  </div>
                  <div className="text-xs text-gray-400 font-mono">
                    Date: {quickPreviewPayout.date}
                  </div>
                </div>
              </div>

              {/* Side-by-Side Purple Cards (Paid To & Paid By) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Paid To (Vendor) */}
                <div className="bg-[#1f1938]/70 border border-purple-500/30 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-purple-300">
                    Paid To (Vendor / Supplier)
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight uppercase">
                    {quickPreviewPayout.vendorName}
                  </div>
                  <div className="text-xs text-purple-200/80 leading-relaxed font-sans">
                    Institutional Textile &amp; Material Supplier<br />
                    Tamil Nadu, India
                  </div>
                  <div className="text-[11px] font-mono text-purple-300/90 pt-1 space-y-0.5">
                    <div>Vendor ID: {quickPreviewPayout.vendorId || 'VND-0002'}</div>
                    <div>Payment Mode: {quickPreviewPayout.paymentMode}</div>
                    <div>Reference / UTR: {quickPreviewPayout.referenceNo}</div>
                  </div>
                </div>

                {/* Paid By (Murugan Enterprises) */}
                <div className="bg-[#1f1938]/70 border border-purple-500/30 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-purple-300">
                    Disbursed By
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight">
                    MURUGAN ENTERPRISES
                  </div>
                  <div className="text-xs text-purple-200/80 leading-relaxed font-sans">
                    36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,<br />
                    Tamil Nadu, India - 627412
                  </div>
                  <div className="text-[11px] font-mono text-purple-300/90 pt-1 space-y-0.5">
                    <div>GSTIN: 33KRQPS6169P1ZE</div>
                    <div>PAN: KRQPS6169P</div>
                    <div>Phone: +91 90252 68869</div>
                  </div>
                </div>
              </div>

              {/* Linked Purchases Table */}
              <div className="space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-pink-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Linked Purchase Bills Allocation</span>
                </div>

                {quickPreviewPayout.linkedPurchases && quickPreviewPayout.linkedPurchases.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#12131f]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-white/5 border-b border-white/10 text-gray-400 font-bold uppercase text-[10px]">
                          <th className="py-2.5 px-3">Purchase #</th>
                          <th className="py-2.5 px-3">Bill Date</th>
                          <th className="py-2.5 px-3">Vendor Invoice #</th>
                          <th className="py-2.5 px-3 text-right">Bill Total</th>
                          <th className="py-2.5 px-3 text-right">Disbursed (₹)</th>
                          <th className="py-2.5 px-3 text-right">Balance Due (₹)</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {quickPreviewPayout.linkedPurchases.map((lp, lIdx) => (
                          <tr key={lIdx}>
                            <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">
                              #{lp.purchaseId || 'A00001'}
                            </td>
                            <td className="py-2.5 px-3 text-gray-300">
                              {lp.billDate || quickPreviewPayout.date}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-white">
                              {lp.invoiceNumber || 'INV-2026-902'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-gray-300">
                              {formatINR(lp.billAmount || quickPreviewPayout.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">
                              {formatINR(lp.allocatedAmount || quickPreviewPayout.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-amber-400">
                              {formatINR(lp.remainingDue || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                {lp.billStatus || 'Part Paid'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      <strong>Advance Payout:</strong> Disbursed directly to {quickPreviewPayout.vendorName} without prior invoice linkage.
                    </span>
                  </div>
                )}
              </div>

              {/* Right-Aligned Financial Totals Box */}
              <div className="flex justify-end pt-4">
                <div className="w-full sm:w-80 bg-[#161826] border border-white/10 rounded-2xl p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center text-gray-300">
                    <span>Payment Mode:</span>
                    <span className="font-semibold text-white">{quickPreviewPayout.paymentMode}</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-300">
                    <span>Reference / UTR:</span>
                    <span className="font-mono text-white">{quickPreviewPayout.referenceNo}</span>
                  </div>
                  <div className="flex justify-between items-center text-gray-300">
                    <span>Tax Classification:</span>
                    <span className="font-mono text-white">{quickPreviewPayout.taxName}</span>
                  </div>
                  <div className="border-t border-white/10 pt-2 flex justify-between items-center text-sm font-black">
                    <span className="text-white uppercase tracking-wider">Total Disbursed:</span>
                    <span className="font-mono text-emerald-400 text-base">{formatINR(quickPreviewPayout.amount)}</span>
                  </div>
                </div>
              </div>

              {/* Authorized Signatory Block */}
              <div className="pt-6 border-t border-white/10 flex justify-between items-end text-xs text-gray-400">
                <div className="text-[11px] space-y-1">
                  <div>Voucher generated via Refrens Enterprise Suite</div>
                  <div>Status: <strong className="text-white">{quickPreviewPayout.status}</strong></div>
                </div>
                <div className="text-right space-y-2">
                  <div className="text-white font-bold">For MURUGAN ENTERPRISES</div>
                  <div className="h-10 border-b border-dashed border-white/20 w-44 ml-auto" />
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider">Authorized Signatory</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.5 Record / Edit Payout Receipt Modal (PDF Page 15-16) ───────────── */}
      {payoutModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setPayoutModalOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-2xl bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-6 z-10 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-pink-400" />
                <h3 className="text-base font-black text-white tracking-tight uppercase">
                  {editingPayout ? 'Edit Payout Receipt' : 'Record Outward Payout Voucher'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayout} className="space-y-4 pt-4">
              {/* Row 1: Vendor & Receipt No */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Vendor / Supplier <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={payoutFormData.vendor_name}
                    onChange={(e) => {
                      const vName = e.target.value;
                      const match = displayVendors.find(v => v.name === vName);
                      setPayoutFormData(prev => ({
                        ...prev,
                        vendor_name: vName,
                        vendor_id: match ? match.id : ''
                      }));
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400"
                  >
                    {displayVendors.map(v => (
                      <option key={v.id} value={v.name} className="bg-black text-white">
                        {v.name} ({v.city || 'Tamil Nadu'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Receipt # (Voucher No)
                  </label>
                  <input
                    type="text"
                    value={payoutFormData.receipt_no}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, receipt_no: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-400"
                    placeholder="Leave empty for auto #A0000X"
                  />
                </div>
              </div>

              {/* Row 2: Date, Amount, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Disbursement Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={payoutFormData.date}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400"
                    placeholder="e.g. Nov 16, 2026"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Amount (INR) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={payoutFormData.amount}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, amount: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-pink-400"
                    placeholder="e.g. 25390.00"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payout Status
                  </label>
                  <select
                    value={payoutFormData.status}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400"
                  >
                    <option value="Settled" className="bg-black text-white">Settled (Against Bill)</option>
                    <option value="Advance" className="bg-black text-white">Advance (Pre-Invoice)</option>
                    <option value="Cancelled" className="bg-black text-white">Cancelled</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Payment Mode, Reference / UTR No, Tax Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={payoutFormData.payment_mode}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, payment_mode: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400"
                  >
                    <option value="Bank Transfer" className="bg-black text-white">Bank Transfer (NEFT/RTGS)</option>
                    <option value="NEFT" className="bg-black text-white">NEFT</option>
                    <option value="RTGS" className="bg-black text-white">RTGS</option>
                    <option value="UPI" className="bg-black text-white">UPI / GPay</option>
                    <option value="Cheque" className="bg-black text-white">Cheque</option>
                    <option value="Cash" className="bg-black text-white">Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Reference / UTR Number
                  </label>
                  <input
                    type="text"
                    value={payoutFormData.reference_no}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, reference_no: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-400"
                    placeholder="e.g. AXIS-NEFT-99214481"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Tax Name
                  </label>
                  <input
                    type="text"
                    value={payoutFormData.tax_name}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, tax_name: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-pink-400"
                    placeholder="GST"
                  />
                </div>
              </div>

              {/* Allocate to Purchase Bill Quick Picker */}
              <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-pink-300 flex items-center justify-between">
                  <span>Allocate Payment to Existing Purchase Bill</span>
                  <span className="text-[10px] text-gray-400 font-normal">Optional</span>
                </div>
                {displayPurchases.filter(p => p.vendorName === payoutFormData.vendor_name || p.vendorId === payoutFormData.vendor_id).length > 0 ? (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {displayPurchases
                      .filter(p => p.vendorName === payoutFormData.vendor_name || p.vendorId === payoutFormData.vendor_id)
                      .map(p => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 transition-colors"
                        >
                          <div>
                            <span className="font-mono font-bold text-emerald-400">#{p.id}</span>
                            <span className="mx-1.5 text-gray-500">·</span>
                            <span className="text-white font-medium">{p.invoiceNumber}</span>
                            <span className="mx-1.5 text-gray-500">·</span>
                            <span className="text-gray-400">{p.expenseDate}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="font-mono font-bold text-white">{formatINR(p.amount)}</span>
                              <span className="text-[10px] text-amber-400 block">Due: {formatINR(p.dueAmount)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutFormData(prev => ({
                                  ...prev,
                                  amount: p.dueAmount > 0 ? p.dueAmount : p.amount,
                                  status: 'Settled',
                                  linked_purchases: [
                                    {
                                      purchaseId: p.id,
                                      invoiceNumber: p.invoiceNumber,
                                      billDate: p.expenseDate,
                                      billAmount: p.amount,
                                      allocatedAmount: p.dueAmount > 0 ? p.dueAmount : p.amount,
                                      remainingDue: 0,
                                      billStatus: 'Paid'
                                    }
                                  ]
                                }));
                                showToast(`Linked to Bill #${p.id} (${p.invoiceNumber}).`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 font-bold text-[10px] transition-colors cursor-pointer"
                            >
                              Allocate
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 italic">
                    No active purchase bills recorded for this vendor yet. This will be recorded as an Advance disbursement.
                  </div>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                  Voucher Notes &amp; Remarks
                </label>
                <textarea
                  rows={2}
                  value={payoutFormData.notes}
                  onChange={(e) => setPayoutFormData(prev => ({ ...prev, notes: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-400"
                  placeholder="Disbursement remarks, invoice reconciliation notes..."
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setPayoutModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-400 hover:to-rose-500 text-white font-extrabold text-xs shadow-lg shadow-pink-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  {editingPayout ? 'Update Payout Voucher' : 'Record Payout Receipt'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 10. Toast Notification System ───────────────────────────────────── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[99999] bg-[#0c0d15] border border-amber-400/60 text-white text-xs px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-4">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-semibold">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-gray-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

    </div>
  );
}
