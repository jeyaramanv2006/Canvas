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
import { formatAppDate } from '../lib/utils';
import { downloadSalesDocAsPdf, downloadPurchaseBillAsPdf, generateDocPdfBase64 } from '../lib/pdfExport';
import { buildSalesDocumentA4Html, buildPurchaseBillA4Html } from '../lib/documentTemplates';
import { QuotationModal, ProformaModal, TaxInvoiceModal } from './InvoiceDocumentModal';
import SchoolPortfolioModal from './SchoolPortfolioModal';
import VendorPortfolioModal from './VendorPortfolioModal';
import RegularExpensesPanel from './RegularExpensesPanel';
import InventoryPanel from './InventoryPanel';
import AestheticSelect from './AestheticSelect';
import AestheticDatePicker from './AestheticDatePicker';
import ConfirmationModal from './ConfirmationModal';
import { cn } from '../lib/utils';
import {
  FileText,
  BookOpen,
  Receipt,
  CreditCard,
  TrendingUp,
  PlusCircle,
  Printer,
  History,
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
  EyeOff,
  Edit2,
  Copy,
  Trash2,
  Wallet,
  Package,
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
    const round2 = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100;
    const desc = it.description || it.name || it.item_name || it.product_name || `Item #${idx + 1}`;
    const hsn = it.hsnSac || it.hsn_sac || it.hsn || it.code || '6115';
    const qty = Math.max(0, Number(it.qty ?? it.quantity ?? 1) || 0);
    const unit = it.unit || 'Nos';
    const rate = Math.max(0, Number(it.unit_rate ?? it.rate ?? it.unit_price ?? it.price ?? 0) || 0);
    const discountPercent = Math.min(100, Math.max(0, Number(it.discountPercent ?? it.discount_percent ?? 0) || 0));
    const rawGst = Number(it.gstRate ?? it.gst_rate ?? it.tax_rate ?? 5);
    const gstRate = [0, 0.25, 3, 5, 12, 18, 28].includes(rawGst) ? rawGst : 5;
    const baseAmount = round2(qty * rate * (1 - discountPercent / 100));
    const total = round2(Number(it.total ?? it.amount ?? (baseAmount * (1 + gstRate / 100))));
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
      size,
      group_name: it.group_name || ''
    };
  });
}

function ExpandedLineItemsRow({ doc, lineItems, colSpan, showActionsColumn, accent = 'amber', formatINR }) {
  const round2 = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100;
  const supplyLocation = doc?.place_of_supply || doc?.district || '';
  const isInterState = Boolean(supplyLocation && supplyLocation.trim() && !/tamil\s*nadu|\btn\b|\b33\b/i.test(supplyLocation));
  const showSizeCol = lineItems.some(it => it.size && String(it.size).trim() !== '' && String(it.size).trim() !== '-');

  const accentMap = {
    amber: { border: 'border-amber-400', text: 'text-amber-400' },
    purple: { border: 'border-amber-400', text: 'text-amber-400' },
    blue: { border: 'border-amber-400', text: 'text-amber-400' }
  };
  const theme = accentMap[accent] || accentMap.amber;

  return (
    <tr className="bg-black/60 border-b border-white/10">
      <td colSpan={colSpan} className="p-0">
        <div className={cn("p-4 sm:p-5 border-l-4 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner max-w-6xl", theme.border)}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className={cn("text-xs font-black uppercase tracking-wider", theme.text)}>Line Items Specification</span>
              <span className="text-[10px] font-mono text-gray-400 bg-white/[0.06] px-2 py-0.5 rounded-full font-bold">
                {lineItems.length} Products
              </span>
              <span className={cn(
                "text-[10px] font-bold",
                isInterState ? "text-sky-300" : "text-emerald-300"
              )}>
                {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] text-gray-400 uppercase text-[10px] font-mono tracking-wider">
                <tr>
                  <th className="py-3 px-3 w-10 text-center">#</th>
                  <th className="py-3 px-3 min-w-[200px]">Item &amp; Description</th>
                  <th className="py-3 px-3 w-20 text-center">HSN/SAC</th>
                  {showSizeCol && <th className="py-3 px-3 w-24 text-center">Size / Spec</th>}
                  <th className="py-3 px-3 w-16 text-center">Qty</th>
                  <th className="py-3 px-3 w-16 text-center">Unit</th>
                  <th className="py-3 px-3 w-24 text-right">Rate</th>
                  <th className="py-3 px-3 w-20 text-center">GST %</th>
                  <th className="py-3 px-3 w-24 text-right">Taxable</th>
                  {isInterState ? (
                    <th className="py-3 px-3 w-24 text-right">IGST</th>
                  ) : (
                    <>
                      <th className="py-3 px-3 w-20 text-right">CGST</th>
                      <th className="py-3 px-3 w-20 text-right">SGST</th>
                    </>
                  )}
                  <th className="py-3 px-3 w-28 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {lineItems.map((it, lIdx) => {
                  const baseAmt = round2(it.baseAmount ?? (it.qty * it.rate * (1 - (it.discountPercent || 0) / 100)));
                  const gstRate = Number(it.gstRate ?? 5);
                  const cgst = isInterState ? 0 : round2((baseAmt * (gstRate / 2)) / 100);
                  const sgst = isInterState ? 0 : round2((baseAmt * (gstRate / 2)) / 100);
                  const igst = isInterState ? round2((baseAmt * gstRate) / 100) : 0;
                  const rowTotal = round2(baseAmt + cgst + sgst + igst);
                  const showGroupHdr = it.group_name && (lIdx === 0 || it.group_name !== lineItems[lIdx - 1]?.group_name);
                  return (
                    <React.Fragment key={it.id || lIdx}>
                      {showGroupHdr && (
                        <tr className="bg-amber-500/10 border-y border-amber-400/25">
                          <td colSpan={12} className="py-1.5 px-3 text-[10px] font-black uppercase tracking-widest text-amber-300">
                            {it.group_name}
                          </td>
                        </tr>
                      )}
                      <tr className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-3 text-center text-gray-500 font-mono">{lIdx + 1}</td>
                      <td className="py-3.5 px-3 text-white font-medium">{it.description}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-gray-400">{it.hsnSac}</td>
                      {showSizeCol && <td className="py-3.5 px-3 text-center text-gray-300">{it.size}</td>}
                      <td className="py-3.5 px-3 text-center font-mono tabular-nums text-white font-bold">{it.qty}</td>
                      <td className="py-3.5 px-3 text-center text-gray-400">{it.unit}</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-gray-300">{formatINR(it.rate)}</td>
                      <td className="py-3.5 px-3 text-center font-mono text-amber-400">{gstRate}%</td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-gray-300">{formatINR(baseAmt)}</td>
                      {isInterState ? (
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-gray-300">
                          <div>{formatINR(igst)}</div>
                          <div className="text-[9px] text-gray-500">{gstRate}%</div>
                        </td>
                      ) : (
                        <>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-gray-300">
                            <div>{formatINR(cgst)}</div>
                            <div className="text-[9px] text-gray-500">{(gstRate / 2)}%</div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-gray-300">
                            <div>{formatINR(sgst)}</div>
                            <div className="text-[9px] text-gray-500">{(gstRate / 2)}%</div>
                          </td>
                        </>
                      )}
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-white">{formatINR(rowTotal)}</td>
                    </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </td>
      {showActionsColumn && (
        <td className="sticky right-0 w-[170px] min-w-[170px] max-w-[170px] bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)]"></td>
      )}
    </tr>
  );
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
  hideHeader = false,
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
      <div className="bg-[#0f1118]/95 border border-white/20 p-3 rounded-2xl shadow-2xl text-xs space-y-1.5 z-50">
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
    <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl overflow-visible shadow-xl transition-all relative">
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/25 to-transparent pointer-events-none" />

      {/* Header Bar */}
      {!hideHeader && (
      <div
        onClick={onToggle}
        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 gap-3 cursor-pointer hover:bg-white/[0.02] transition-colors rounded-3xl"
      >
        <div className="flex items-center gap-3 text-left font-black text-sm text-white select-none">
          <div className={cn(
            "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
            isOpen && "rotate-180 text-amber-400"
          )}>
            <ChevronDown className="w-4 h-4" />
          </div>
          <span className="tracking-tight">{title}</span>
        </div>

        {isOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2.5 self-end sm:self-auto flex-wrap relative z-50"
          >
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
      )}

      {/* Collapsible Chart Body */}
      {isOpen && (
        <div className={cn("p-4 sm:p-5 space-y-4", !hideHeader && "pt-0 border-t border-white/[0.06]")}>
          {hideHeader && (
            <div className="flex items-center justify-between gap-2.5 flex-wrap relative z-50">
              <span className="text-xs font-black text-white/80 tracking-tight">{title}</span>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-28 relative z-50">
                  <AestheticSelect
                    value={frequency}
                    onChange={setFrequency}
                    options={frequencyOptions}
                    size="sm"
                    buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5"
                  />
                </div>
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
            </div>
          )}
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

export default function InvoicingModule({ currentUser, externalTab = null, hideSidebar = false }) {
  // Tabs: 'quotes' | 'proforma' | 'invoices' | 'payments' | 'clients' | 'vendors' | 'purchases' | 'payouts' | 'inventory'
  const [activeTab, setActiveTab] = useState(externalTab || 'quotes');

  useEffect(() => {
    if (externalTab) {
      setActiveTab(externalTab);
      setExpandedRows(new Set());
      setExpandAll(false);
      setActiveSubTab('overview');
    }
  }, [externalTab]);
  const [stats, setStats] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [proformaInvoices, setProformaInvoices] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [portfolioSchool, setPortfolioSchool] = useState(null);
  const [portfolioVendor, setPortfolioVendor] = useState(null);

  // Navigation State (Sales & Invoices + Purchases & Expenses + Regular Expenses + Inventory)
  const [salesExpanded, setSalesExpanded] = useState(true);
  const [purchasesExpanded, setPurchasesExpanded] = useState(true);
  const [regularExpenses, setRegularExpenses] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showActionsColumn, setShowActionsColumn] = useState(false);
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
    country: 'India',
    currency: 'INR',
    status: 'Active',
    notes: ''
  });

  // Expanded row IDs for line items
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [expandAll, setExpandAll] = useState(false);

  // Batch 2: Refrens Quotations Module State
  const [selectedQuoteIds, setSelectedQuoteIds] = useState(new Set());
  const [quickPreviewQuote, setQuickPreviewQuote] = useState(null);
  const [quickPreviewDocType, setQuickPreviewDocType] = useState('quote'); // 'quote' | 'proforma' | 'invoice'
  const [activeActionMenuQuoteId, setActiveActionMenuQuoteId] = useState(null);
  const [actionMenuCoords, setActionMenuCoords] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Batch 4: Proforma & Tax Invoices Enhancement State (PDF Pages 6-10)
  const [selectedProformaIds, setSelectedProformaIds] = useState(new Set());
  const [activeActionMenuProformaId, setActiveActionMenuProformaId] = useState(null);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState(new Set());
  const [activeActionMenuInvoiceId, setActiveActionMenuInvoiceId] = useState(null);
  const [showInvoiceSummary, setShowInvoiceSummary] = useState(false);

  // Batch 5: Payment Receipts (Sales Inward) State (PDF Pages 10-11 & 18)
  const [selectedPaymentIds, setSelectedPaymentIds] = useState(new Set());
  const [activeActionMenuPaymentId, setActiveActionMenuPaymentId] = useState(null);
  const [showPaymentSummary, setShowPaymentSummary] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [payStatus, setPayStatus] = useState('Completed');
  const [payTds, setPayTds] = useState('');
  const [payIsAdvance, setPayIsAdvance] = useState(false);

  const closeAllActionMenus = () => {
    setActiveActionMenuQuoteId(null);
    setActiveActionMenuProformaId(null);
    setActiveActionMenuInvoiceId(null);
    setActiveActionMenuPaymentId(null);
    setActiveActionMenuVendorId(null);
    setActiveActionMenuPurchaseId(null);
    setActiveActionMenuPayoutId(null);
    setActionMenuCoords(null);
  };

  const handleToggleActionMenu = (e, menuType, id) => {
    e.preventDefault();
    e.stopPropagation();
    const currentActive =
      menuType === 'quote' ? activeActionMenuQuoteId :
      menuType === 'proforma' ? activeActionMenuProformaId :
      menuType === 'invoice' ? activeActionMenuInvoiceId :
      menuType === 'payment' ? activeActionMenuPaymentId :
      menuType === 'vendor' ? activeActionMenuVendorId :
      menuType === 'purchase' ? activeActionMenuPurchaseId : activeActionMenuPayoutId;

    if (currentActive === id) {
      closeAllActionMenus();
      return;
    }

    closeAllActionMenus();
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 340 && rect.top > 340;

    const menuHeight = menuType === 'purchase' ? 440 : 320;
    const openMenuUp = spaceBelow < menuHeight && rect.top > menuHeight;
    setActionMenuCoords({
      top: openMenuUp ? undefined : Math.max(8, Math.min(window.innerHeight - 80, rect.bottom + 6)),
      bottom: openMenuUp ? Math.max(8, window.innerHeight - rect.top + 6) : undefined,
      right: Math.max(8, Math.min(window.innerWidth - 270, window.innerWidth - rect.right)),
      openUp: openMenuUp
    });

    if (menuType === 'quote') setActiveActionMenuQuoteId(id);
    else if (menuType === 'proforma') setActiveActionMenuProformaId(id);
    else if (menuType === 'invoice') setActiveActionMenuInvoiceId(id);
    else if (menuType === 'payment') setActiveActionMenuPaymentId(id);
    else if (menuType === 'vendor') setActiveActionMenuVendorId(id);
    else if (menuType === 'purchase') setActiveActionMenuPurchaseId(id);
    else if (menuType === 'payout') setActiveActionMenuPayoutId(id);
  };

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
  const [billDocumentModal, setBillDocumentModal] = useState(null);
  const [showPurchaseSummary, setShowPurchaseSummary] = useState(false);
  const [showPurchaseGraph, setShowPurchaseGraph] = useState(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchasePreviewTab, setPurchasePreviewTab] = useState(false);
  const [purchaseUseGroups, setPurchaseUseGroups] = useState(false);
  const [addGroupModalOpen, setAddGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [purchaseSuggestKey, setPurchaseSuggestKey] = useState(null);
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
    amount_paid: '',
    tax_type: 'IGST',
    country_of_supply: 'India',
    place_of_supply: 'Tamil Nadu (33)',
    discount_amount: '',
    extra_charges: '',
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
  const [showPayoutSummary, setShowPayoutSummary] = useState(false);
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
  const [showQuoteSummary, setShowQuoteSummary] = useState(false);
  const [showQuoteGraph, setShowQuoteGraph] = useState(false);
  const [showProformaSummary, setShowProformaSummary] = useState(false);
  const [showProformaGraph, setShowProformaGraph] = useState(false);
  const [showInvoiceGraph, setShowInvoiceGraph] = useState(false);
  const [showPaymentGraph, setShowPaymentGraph] = useState(false);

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
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState(null);
  const [deletingClientTarget, setDeletingClientTarget] = useState(null);

  // Tag editing popover
  const [tagInputDocId, setTagInputDocId] = useState(null);
  const [tagInputValue, setTagInputValue] = useState('');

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
          lastComm: inv.created_at ? formatAppDate(inv.created_at) : 'Recent',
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
          lastComm: q.created_at ? formatAppDate(q.created_at) : 'Recent',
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
    const list = displayVendors.filter(v => {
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
    return [...list].sort((a, b) => {
      if (sortField === 'school_name') return (a.name || '').localeCompare(b.name || '');
      if (sortField === 'grand_total') return (Number(b.total_payable || b.payables || 0)) - (Number(a.total_payable || a.payables || 0));
      const dateA = new Date(a.created_at || a.updated_at || a.lastComm || 0).getTime() || 0;
      const dateB = new Date(b.created_at || b.updated_at || b.lastComm || 0).getTime() || 0;
      return dateB - dateA || String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
    });
  }, [displayVendors, activeSubTab, vendorStatusFilter, vendorSearchTerm, sortField]);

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
      date: formatAppDate(new Date()),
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
    } catch (err) {
      showToast(err.message || 'Failed to delete payout receipt');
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
    setPurchaseUseGroups(false);
    setPurchasePreviewTab(false);
    setPurchaseFormData({
      vendor_name: displayVendors[0]?.name || 'ACTIVE FOOT MART',
      vendor_id: displayVendors[0]?.id || 'VND-0001',
      invoice_number: '',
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
      amount_paid: '',
      tax_type: 'IGST',
      country_of_supply: 'India',
      place_of_supply: 'Tamil Nadu (33)',
      discount_amount: '',
      extra_charges: '',
      groups: [
        {
          name: 'ITEMS',
          items: [
            { description: '', item_description: '', hsn: '', size: '', gstRate: 5, quantity: '', unit: 'PRS', rate: '', itc_eligibility: 'Ineligible (Others)' }
          ]
        }
      ]
    });
    setPurchaseModalOpen(true);
  };

  const handleOpenEditPurchase = (pb) => {
    setEditingPurchase(pb);
    setPurchasePreviewTab(false);
    const hasCustomGroups = Array.isArray(pb.groups) && (pb.groups.length > 1 || (pb.groups.length === 1 && pb.groups[0].name && pb.groups[0].name !== 'ITEMS'));
    setPurchaseUseGroups(Boolean(hasCustomGroups));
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
      amount_paid: (pb.amountPaid !== undefined && pb.amountPaid !== null && pb.amountPaid !== 0) ? String(pb.amountPaid) : ((pb.amount_paid !== undefined && pb.amount_paid !== null && pb.amount_paid !== 0) ? String(pb.amount_paid) : ''),
      tax_type: pb.tax_type || pb.taxType || 'IGST',
      country_of_supply: pb.country_of_supply || pb.countryOfSupply || 'India',
      place_of_supply: pb.place_of_supply || pb.placeOfSupply || 'Tamil Nadu (33)',
      discount_amount: pb.discount_amount ? String(pb.discount_amount) : '',
      extra_charges: pb.extra_charges ? String(pb.extra_charges) : '',
      groups: Array.isArray(pb.groups) && pb.groups.length > 0 ? pb.groups.map(g => ({
        ...g,
        items: (g.items || []).map(it => ({
          ...it,
          description: it.description || it.name || '',
          item_description: it.item_description || '',
          hsn: it.hsn || '',
          size: it.size || '',
          gstRate: Number(it.gstRate ?? it.gst_rate ?? 5),
          unit: it.unit || 'PRS',
          itc_eligibility: it.itc_eligibility || 'Ineligible (Others)',
          quantity: it.quantity !== undefined && it.quantity !== null && it.quantity !== 0 ? String(it.quantity) : (it.qty !== undefined && it.qty !== null && it.qty !== 0 ? String(it.qty) : ''),
          rate: it.rate !== undefined && it.rate !== null && it.rate !== 0 ? String(it.rate) : (it.unit_rate !== undefined && it.unit_rate !== null && it.unit_rate !== 0 ? String(it.unit_rate) : '')
        }))
      })) : [
        {
          name: 'ITEMS',
          items: [
            { description: '', item_description: '', hsn: '', size: '', gstRate: 5, quantity: '', unit: 'PRS', rate: '', itc_eligibility: 'Ineligible (Others)' }
          ]
        }
      ]
    });
    setPurchaseModalOpen(true);
  };

  const computePurchaseTotals = (form) => {
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const allItems = (form?.groups || []).flatMap(g => g.items || []);
    const itemAmounts = allItems.map(it => {
      const qty = Number(it.quantity ?? it.qty) || 0;
      const rate = Number(it.rate ?? it.unit_rate) || 0;
      const gst = Number(it.gstRate ?? it.gst_rate) || 0;
      const amount = round2(qty * rate);
      return { amount, gst };
    });
    const subtotal = round2(itemAmounts.reduce((s, r) => s + r.amount, 0));
    const parsedDiscount = Math.min(Math.max(0, Number(form?.discount_amount) || 0), subtotal);
    const parsedExtra = Math.max(0, Number(form?.extra_charges) || 0);

    let remainingDiscount = parsedDiscount;
    let taxTotal = 0;
    itemAmounts.forEach((r, idx) => {
      let alloc = 0;
      if (parsedDiscount > 0 && subtotal > 0) {
        alloc = idx === itemAmounts.length - 1
          ? round2(remainingDiscount)
          : round2((parsedDiscount * r.amount) / subtotal);
        alloc = Math.min(alloc, r.amount);
        remainingDiscount = round2(remainingDiscount - alloc);
      }
      const netBase = round2(Math.max(0, r.amount - alloc));
      taxTotal = round2(taxTotal + round2((netBase * r.gst) / 100));
    });

    const netSubtotal = round2(Math.max(0, subtotal - parsedDiscount));
    const grandTotal = round2(netSubtotal + taxTotal + parsedExtra);
    return { subtotal, discount: parsedDiscount, extraCharges: parsedExtra, netSubtotal, taxTotal, grandTotal };
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    try {
      const { subtotal, discount, extraCharges, taxTotal, grandTotal } = computePurchaseTotals(purchaseFormData);
      const paid = Number(purchaseFormData.amount_paid) || 0;
      const due = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
      const computedStatus = due === 0 && grandTotal > 0 ? 'Paid' : paid > 0 ? 'Part Paid' : 'Pending';

      const normalizedGroups = (purchaseUseGroups
        ? purchaseFormData.groups
        : [{ name: 'ITEMS', items: purchaseFormData.groups.flatMap(g => g.items || []) }]
      ).map(g => ({
        ...g,
        items: (g.items || []).map(it => {
          const qty = Number(it.quantity) || 0;
          const rate = Number(it.rate) || 0;
          const gst = Number(it.gstRate) || 0;
          const amount = Math.round(qty * rate * 100) / 100;
          const tax = Math.round(amount * (gst / 100) * 100) / 100;
          return {
            ...it,
            name: it.description || it.name || '',
            qty,
            quantity: qty,
            rate,
            gstRate: gst,
            amount,
            tax,
            total: Math.round((amount + tax) * 100) / 100
          };
        })
      }));

      const payload = {
        ...purchaseFormData,
        groups: normalizedGroups,
        amount: grandTotal,
        amount_paid: paid,
        due_amount: due,
        subtotal,
        discount_amount: discount,
        extra_charges: extraCharges,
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
    } catch (err) {
      showToast(err.message || 'Failed to duplicate purchase bill');
    }
  };

  const handleExportSalesCSV = (tab = activeTab) => {
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const downloadRows = (filename, headers, rows) => {
      const content = [headers.join(','), ...rows.map(r => r.map(csvEscape).join(','))].join('\n');
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    const today = new Date().toISOString().split('T')[0];

    if (tab === 'payments') {
      const targets = selectedPaymentIds.size > 0
        ? filteredPayments.filter(p => selectedPaymentIds.has(p.id))
        : filteredPayments;
      if (targets.length === 0) return showToast('No payment receipts to export.');
      const headers = ['Receipt #', 'Date', 'Billed To', 'Linked Invoice #', 'Amount (INR)', 'Payment Type', 'Mode', 'Reference #', 'Status', 'Recorded By', 'Notes', 'Tags'];
      const rows = targets.map(p => [
        p.id,
        formatDate(p.recorded_at || p.date || p.payment_date),
        p.school_name || '',
        p.invoice_id || '',
        Number(p.amount || 0),
        (p.is_advance || p.payment_type === 'Advance Paid') ? 'Advance Paid' : 'Invoice Payment',
        p.payment_method || p.mode || '',
        p.reference_number || p.reference_id || '',
        p.status || 'Settled',
        p.recorded_by_name || '',
        p.notes || '',
        Array.isArray(p.tags) ? p.tags.join('; ') : ''
      ]);
      downloadRows(`Payment_Receipts_${today}.csv`, headers, rows);
      return showToast(`Exported ${targets.length} payment receipts to CSV.`);
    }

    const isQuote = tab === 'quotes';
    const isProforma = tab === 'proforma';
    const list = isQuote ? filteredQuotes : isProforma ? filteredProformas : filteredInvoices;
    const selSet = isQuote ? selectedQuoteIds : isProforma ? selectedProformaIds : selectedInvoiceIds;
    const targets = selSet.size > 0 ? list.filter(d => selSet.has(d.id)) : list;
    if (targets.length === 0) return showToast(`No ${tab} records to export.`);

    const headers = [
      'Doc #', 'Date', 'Client / School', 'District', 'Status', 'Item #', 'Item Name', 'Size', 'HSN', 'Qty', 'Unit', 'Rate (INR)', 'GST %', 'Item Total (INR)',
      'Subtotal (INR)', 'Tax Amount (INR)', 'Discount (INR)', 'Extra Charges (INR)', 'Delivery Charges (INR)', 'Grand Total (INR)', 'Paid / Advance (INR)', 'Outstanding (INR)', 'Canvasser'
    ];
    const rows = [];
    targets.forEach(doc => {
      const items = Array.isArray(doc.items) && doc.items.length > 0 ? doc.items : [{}];
      items.forEach((it, idx) => {
        rows.push([
          doc.id,
          formatDate(doc.doc_date || doc.created_at || doc.date),
          doc.school_name || '',
          doc.district || '',
          doc.payment_status || doc.status || '',
          idx + 1,
          it.name || it.description || '',
          it.size || '',
          it.hsn || '',
          it.quantity ?? it.qty ?? '',
          it.unit || '',
          it.unit_rate ?? it.rate ?? '',
          it.gst_rate ?? it.gstRate ?? '',
          it.total ?? it.amount ?? '',
          doc.subtotal ?? 0,
          doc.tax_amount ?? 0,
          doc.discount_amount ?? 0,
          doc.extra_charges ?? 0,
          doc.delivery_charges ?? 0,
          doc.grand_total ?? 0,
          doc.paid_amount ?? 0,
          doc.outstanding_balance ?? Math.max(0, Number(doc.grand_total || 0) - Number(doc.paid_amount || 0)),
          doc.canvasser_name || ''
        ]);
      });
    });

    const prefix = isQuote ? 'Quotations' : isProforma ? 'Proforma_Invoices' : 'Tax_Invoices';
    downloadRows(`${prefix}_${today}.csv`, headers, rows);
    showToast(`Exported ${targets.length} ${prefix.replace('_', ' ').toLowerCase()} with line items to CSV.`);
  };

  const handleExportPurchasesCSV = () => {
    const targets = selectedPurchaseIds.size > 0
      ? filteredPurchases.filter(p => selectedPurchaseIds.has(p.id))
      : filteredPurchases;

    if (targets.length === 0) {
      showToast('No purchase bills to export.');
      return;
    }

    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Bill ID', 'Expense Date', 'Due Date', 'Vendor Invoice #', 'Vendor', 'Status',
      'Item #', 'Item Name', 'Size', 'HSN', 'Qty', 'Unit', 'Rate (INR)', 'GST %', 'Item Total (INR)',
      'Subtotal (INR)', 'Tax Total (INR)', 'Discount (INR)', 'Extra Charges (INR)', 'Bill Total (INR)', 'Paid (INR)', 'Due (INR)'
    ];
    const rows = [];
    targets.forEach(p => {
      const flatItems = (p.groups || []).flatMap(g => g.items || []);
      const items = flatItems.length > 0 ? flatItems : [{}];
      items.forEach((it, idx) => {
        rows.push([
          p.id,
          formatDate(p.expenseDate),
          formatDate(p.dueDate),
          p.invoiceNumber || '',
          p.vendorName || '',
          p.status || '',
          idx + 1,
          it.description || it.name || '',
          it.size || '',
          it.hsn || '',
          it.quantity ?? '',
          it.unit || '',
          it.rate ?? '',
          it.gstRate ?? '',
          it.total ?? it.amount ?? '',
          p.subtotal ?? 0,
          p.tax_total ?? 0,
          p.discount_amount ?? 0,
          p.extra_charges ?? 0,
          p.amount ?? 0,
          p.amountPaid ?? 0,
          p.dueAmount ?? 0
        ]);
      });
    });

    const content = [headers.join(','), ...rows.map(r => r.map(csvEscape).join(','))].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Purchase_Bills_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${targets.length} purchase bills with line items to CSV.`);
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
      country: 'India',
      currency: 'INR',
      status: 'Active',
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
      country: v.country || 'India',
      currency: v.currency || 'INR',
      status: v.status || 'Active',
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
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
      if (portfolioVendor?.id === v.id) setPortfolioVendor(null);
      await loadAllFinancialData(true);
    } catch (err) {
      showToast(err.message || 'Failed to delete vendor');
    }
  };

  const handleOpenVendorDrawer = (v) => {
    setPortfolioVendor(v);
  };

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

  // Calendar Drill-Down Focus Listener ("Go to" redirect from ActivityCalendarModule)
  useEffect(() => {
    const handleFocusRecord = (e) => {
      const { sub, id } = e?.detail || {};
      if (!id) return;
      if (sub === 'quotes') {
        const match = (quotations || []).find(q => String(q.id) === String(id));
        if (match) {
          setQuickPreviewQuote(match);
          setQuickPreviewDocType('quote');
        }
      } else if (sub === 'proforma') {
        const match = (proformaInvoices || []).find(p => String(p.id) === String(id));
        if (match) {
          setQuickPreviewQuote(match);
          setQuickPreviewDocType('proforma');
        }
      } else if (sub === 'invoices') {
        const match = (invoices || []).find(i => String(i.id) === String(id));
        if (match) {
          setQuickPreviewQuote(match);
          setQuickPreviewDocType('invoice');
        }
      } else if (sub === 'payments') {
        const match = (payments || []).find(p => String(p.id) === String(id));
        if (match) setViewingReceipt(match);
      } else if (sub === 'purchases') {
        const match = (displayPurchases || []).find(pb => String(pb.id) === String(id));
        if (match) setQuickPreviewPurchase(match);
      }
    };
    window.addEventListener('mg-focus-record', handleFocusRecord);
    return () => window.removeEventListener('mg-focus-record', handleFocusRecord);
  }, [quotations, proformaInvoices, invoices, payments, displayPurchases]);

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
      const [statsData, quotesData, proformaData, invsData, paysData, clientsData, vendorsData, purchasesData, payoutsData, regExpData, invItemsData] = await Promise.all([
        mockApi.getCFOAnalytics({ forceRefresh: force }).catch(() => null),
        mockApi.getQuotations({ forceRefresh: force }),
        mockApi.getProformaInvoices({ forceRefresh: force }),
        mockApi.getInvoices({ forceRefresh: force }),
        mockApi.getPayments({ forceRefresh: force }),
        mockApi.getClients({ forceRefresh: force }).catch(() => []),
        mockApi.getVendors({ forceRefresh: force }).catch(() => []),
        mockApi.getPurchases({ forceRefresh: force }).catch(() => []),
        mockApi.getPayouts({ forceRefresh: force }).catch(() => []),
        mockApi.getRegularExpenses().catch(() => []),
        mockApi.getInventoryItems().catch(() => [])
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
      setRegularExpenses(Array.isArray(regExpData) ? regExpData : []);
      setInventoryItems(Array.isArray(invItemsData) ? invItemsData : []);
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

  const formatDate = (dateStr) => formatAppDate(dateStr, '-');

  const buildPurchaseDraftSnapshot = () => {
    const { subtotal, discount, extraCharges, taxTotal, grandTotal } = computePurchaseTotals(purchaseFormData);
    const paid = Number(purchaseFormData.amount_paid) || 0;
    const due = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
    const normalizedGroups = (purchaseUseGroups
      ? purchaseFormData.groups
      : [{ name: 'ITEMS', items: purchaseFormData.groups.flatMap(g => g.items || []) }]
    ).map(g => ({
      ...g,
      items: (g.items || []).map(it => {
        const qty = Number(it.quantity) || 0;
        const rate = Number(it.rate) || 0;
        const gst = Number(it.gstRate) || 0;
        const amount = Math.round(qty * rate * 100) / 100;
        const tax = Math.round(amount * (gst / 100) * 100) / 100;
        return {
          ...it,
          name: it.description || it.name || '',
          qty,
          quantity: qty,
          rate,
          gstRate: gst,
          amount,
          tax,
          total: Math.round((amount + tax) * 100) / 100
        };
      })
    }));
    return {
      id: editingPurchase?.id || 'DRAFT',
      vendorName: purchaseFormData.vendor_name,
      vendorId: purchaseFormData.vendor_id,
      invoiceNumber: purchaseFormData.invoice_number,
      expenseDate: purchaseFormData.expense_date,
      dueDate: purchaseFormData.due_date,
      status: purchaseFormData.status,
      tax_type: purchaseFormData.tax_type || 'IGST',
      country_of_supply: purchaseFormData.country_of_supply || 'India',
      place_of_supply: purchaseFormData.place_of_supply || 'Tamil Nadu (33)',
      groups: normalizedGroups,
      subtotal,
      discount_amount: discount,
      extra_charges: extraCharges,
      taxTotal,
      amount: grandTotal,
      amountPaid: paid,
      dueAmount: due
    };
  };

  const handleDownloadPurchasePdf = async (bill) => {
    if (!bill) return;
    const filename = `Purchase_${bill.invoiceNumber || bill.id || 'Bill'}.pdf`;
    await downloadPurchaseBillAsPdf(bill, displayVendors, filename);
    showToast(`Downloaded ${filename}`);
  };

  const handleDownloadSalesDocPdf = async (doc, docType) => {
    if (!doc) return;
    const prefix = docType === 'proforma' ? 'Proforma' : docType === 'invoice' ? 'Invoice' : 'Quotation';
    const filename = `${prefix}_${doc.id || doc.doc_number || 'Document'}.pdf`;
    await downloadSalesDocAsPdf(doc, docType, filename);
    showToast(`Downloaded ${filename}`);
  };

  const [emailModalData, setEmailModalData] = useState(null);
  const [emailSending, setEmailSending] = useState(false);
  const [emailError, setEmailError] = useState(null);

  const [sectionAuditOpen, setSectionAuditOpen] = useState(false);
  const [sectionAuditType, setSectionAuditType] = useState('quotation');
  const [sectionAuditLogs, setSectionAuditLogs] = useState([]);
  const [sectionAuditLoading, setSectionAuditLoading] = useState(false);
  const [sectionAuditError, setSectionAuditError] = useState(null);
  const [sectionAuditSearch, setSectionAuditSearch] = useState('');

  const handleOpenSectionAudit = async (tabKey = activeTab) => {
    const map = {
      quotes: 'quotation',
      proforma: 'proforma',
      invoices: 'invoice',
      payments: 'payment',
      vendors: 'vendor',
      purchases: 'purchase'
    };
    const targetType = map[tabKey] || 'quotation';
    setSectionAuditType(targetType);
    setSectionAuditSearch('');
    setSectionAuditError(null);
    setSectionAuditOpen(true);
    setSectionAuditLoading(true);
    try {
      const rows = await mockApi.getFinancialAuditLogs(targetType);
      setSectionAuditLogs(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setSectionAuditLogs([]);
      setSectionAuditError(err?.message || 'Unable to load audit logs from server.');
    } finally {
      setSectionAuditLoading(false);
    }
  };

  const handleOpenSendEmail = (doc, docType) => {
    if (!doc) return;
    const labelMap = {
      quote: 'Quotation',
      proforma: 'Proforma Invoice',
      invoice: 'Tax Invoice',
      purchase: 'Purchase Bill',
      payment: 'Payment Receipt'
    };
    const docLabel = labelMap[docType] || 'Document';
    const docId = doc.id || doc.doc_number || doc.invoiceNumber || '';
    const partyName = docType === 'purchase'
      ? (doc.vendorName || doc.vendor_name || 'Vendor')
      : (doc.school_name || 'Client');
    const matchedClient = docType !== 'purchase'
      ? (displayClients || []).find(c => (c.name || '').toLowerCase() === partyName.toLowerCase())
      : null;
    const matchedVendor = docType === 'purchase'
      ? (displayVendors || []).find(v => (v.name || '').toLowerCase() === partyName.toLowerCase())
      : null;
    const defaultTo = doc.email || matchedClient?.email || matchedVendor?.email || '';
    const amountVal = docType === 'purchase' ? (doc.amount || 0) : docType === 'payment' ? (doc.amount || 0) : (doc.grand_total || 0);

    setEmailError(null);
    setEmailModalData({
      doc,
      docType,
      docId,
      to: defaultTo,
      subject: `${docLabel} ${docId} from MURUGAN ENTERPRISES`,
      body: `Dear ${partyName},\n\nPlease find attached ${docLabel} ${docId} for ${formatINR(amountVal)} from MURUGAN ENTERPRISES.\n\nRegards,\nMURUGAN ENTERPRISES\n+91 90252 68869`
    });
  };

  const handleSendEmailSubmit = async (e) => {
    e.preventDefault();
    if (!emailModalData) return;
    if (!emailModalData.to || !emailModalData.to.includes('@')) {
      setEmailError('Please enter a valid recipient email address.');
      return;
    }
    setEmailSending(true);
    setEmailError(null);
    try {
      let pdfBase64 = null;
      let filename = null;
      if (['quote', 'proforma', 'invoice', 'purchase'].includes(emailModalData.docType)) {
        const generated = await generateDocPdfBase64(emailModalData.doc, emailModalData.docType, displayVendors);
        pdfBase64 = generated.base64;
        filename = generated.filename;
      }
      await mockApi.sendEmail({
        to: emailModalData.to.trim(),
        subject: emailModalData.subject,
        body: emailModalData.body,
        pdfBase64,
        filename,
        docType: emailModalData.docType,
        docId: emailModalData.docId
      });
      showToast(`Email sent to ${emailModalData.to.trim()}`);
      setEmailModalData(null);
      if (['purchase'].includes(emailModalData.docType)) {
        await loadAllFinancialData(true);
      }
    } catch (err) {
      setEmailError(err.message || 'Failed to send email. Check SMTP configuration in backend/.env.');
    } finally {
      setEmailSending(false);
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
      await loadAllFinancialData(true);
    } catch (err) {
      showToast("Failed to duplicate document: " + err.message);
    }
  };

  const handleConvertToInvoice = (sourceDoc, fromType) => {
    const carriedPaid = fromType === 'proforma' ? Math.max(0, Number(sourceDoc.paid_amount || 0)) : 0;
    const docTotal = Number(sourceDoc.grand_total || 0);
    const derivedPayStatus = carriedPaid >= docTotal && docTotal > 0
      ? 'Paid'
      : carriedPaid > 0
        ? 'Part Paid'
        : 'Unpaid';

    setSelectedDoc({
      ...sourceDoc,
      id: undefined, // Will receive new next sequential invoice number
      quotation_id: fromType === 'quote' ? sourceDoc.id : (sourceDoc.quotation_id || undefined),
      proforma_id: fromType === 'proforma' ? sourceDoc.id : undefined,
      doc_type: 'Tax Invoice',
      status: 'Draft',
      payment_status: derivedPayStatus,
      paid_amount: carriedPaid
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
      doc_type: 'Proforma Invoice',
      status: 'Sent',
      payment_status: 'Unpaid',
      paid_amount: 0
    });
    setDocModalType('proforma');
    setDocModalMode('create');
    setDocModalOpen(true);
  };

  // Payment Recording & Editing
  const handleOpenPayModal = (inv = null, forceAdvance = null) => {
    setEditingPayment(null);
    setSelectedInvoiceForPay(inv);
    const computedBal = inv
      ? Math.max(0, Number(inv.outstanding_balance ?? inv.pending_balance ?? (Number(inv.grand_total || 0) - Number(inv.paid_amount || 0))))
      : '';
    const isProformaDoc = Boolean(
      inv && (
        inv.doc_type === 'Proforma Invoice' ||
        String(inv.id || '').includes('PR-INV') ||
        (proformaInvoices || []).some(pf => String(pf.id) === String(inv.id))
      )
    );
    setPayAmount(computedBal !== '' && computedBal > 0 ? String(computedBal) : (inv ? '' : ''));
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayMode('Bank Transfer (NEFT)');
    setPayRef('');
    setPayNotes('');
    setPayStatus('Completed');
    setPayTds('0');
    setPayIsAdvance(forceAdvance !== null ? Boolean(forceAdvance) : isProformaDoc);
    setPayError(null);
    setPayModalOpen(true);
  };

  const handleOpenEditPayment = (p) => {
    setEditingPayment(p);
    const matchedInvoice = (invoices || []).find(inv => String(inv.id) === String(p.invoice_id))
      || (proformaInvoices || []).find(pf => String(pf.id) === String(p.invoice_id));
    setSelectedInvoiceForPay(matchedInvoice || {
      id: p.invoice_id || 'INV-CUSTOM',
      school_name: p.school_name || 'Client',
      grand_total: Number(p.amount || 0),
      paid_amount: Number(p.amount || 0),
      outstanding_balance: 0
    });
    setPayAmount(String(p.amount ?? ''));
    setPayDate(p.recorded_at ? p.recorded_at.slice(0, 10) : (p.date ? p.date.slice(0, 10) : new Date().toISOString().slice(0, 10)));
    setPayMode(p.payment_method || p.mode || 'Bank Transfer (NEFT)');
    setPayRef(p.reference_number || '');
    setPayNotes(p.notes || '');
    setPayStatus(p.status || 'Completed');
    setPayTds(String(p.tds_deducted || 0));
    setPayIsAdvance(Boolean(p.is_advance || p.payment_type === 'Advance Paid'));
    setPayError(null);
    setPayModalOpen(true);
  };

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedInvoiceForPay && !editingPayment) {
      setPayError("Please select a Tax Invoice or Proforma Invoice to record payment against.");
      return;
    }
    if (!payAmount || Number(payAmount) <= 0) {
      setPayError("Please enter a valid payment amount greater than zero.");
      return;
    }

    setPaySubmitting(true);
    setPayError(null);
    try {
      if (editingPayment) {
        await mockApi.updatePayment(editingPayment.id, {
          amount: Number(payAmount),
          payment_method: payMode,
          reference_number: payRef,
          notes: payNotes,
          status: payStatus,
          tds_deducted: Number(payTds) || 0,
          is_advance: payIsAdvance,
          payment_type: payIsAdvance ? 'Advance Paid' : 'Invoice Payment',
          date: payDate ? new Date(payDate).toISOString() : new Date().toISOString()
        });
        showToast(`Payment receipt ${editingPayment.id} updated successfully.`);
      } else {
        await mockApi.recordPayment(selectedInvoiceForPay.id, {
          amount: Number(payAmount),
          payment_method: payMode,
          reference_number: payRef,
          notes: payNotes,
          status: payStatus,
          tds_deducted: Number(payTds) || 0,
          is_advance: payIsAdvance,
          payment_type: payIsAdvance ? 'Advance Paid' : 'Invoice Payment',
          date: payDate ? new Date(payDate).toISOString() : new Date().toISOString()
        });
        showToast(`${payIsAdvance ? 'Advance payment' : 'Payment'} receipt recorded for ${selectedInvoiceForPay.school_name}.`);
      }
      setEditingPayment(null);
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

  // Bulk Delete Handler across all 7 sections
  const handleBulkDelete = () => {
    let count = 0;
    let label = '';
    if (activeTab === 'quotes') { count = selectedQuoteIds.size; label = 'quotations'; }
    else if (activeTab === 'proforma') { count = selectedProformaIds.size; label = 'proforma invoices'; }
    else if (activeTab === 'invoices') { count = selectedInvoiceIds.size; label = 'tax invoices'; }
    else if (activeTab === 'payments') { count = selectedPaymentIds.size; label = 'payment receipts'; }
    else if (activeTab === 'vendors') { count = selectedVendorIds.size; label = 'vendors'; }
    else if (activeTab === 'purchases') { count = selectedPurchaseIds.size; label = 'expenses'; }
    else if (activeTab === 'payouts') { count = selectedPayoutIds.size; label = 'payouts'; }

    if (count === 0) return;
    setBulkDeleteTarget({ count, label });
  };

  const executeBulkDelete = async () => {
    if (!bulkDeleteTarget) return;
    const { count, label } = bulkDeleteTarget;
    try {
      if (activeTab === 'quotes') {
        for (const id of selectedQuoteIds) { await mockApi.deleteQuotation(id); }
        setSelectedQuoteIds(new Set());
      } else if (activeTab === 'proforma') {
        for (const id of selectedProformaIds) { await mockApi.deleteProformaInvoice(id); }
        setSelectedProformaIds(new Set());
      } else if (activeTab === 'invoices') {
        for (const id of selectedInvoiceIds) { await mockApi.deleteInvoice(id); }
        setSelectedInvoiceIds(new Set());
      } else if (activeTab === 'payments') {
        for (const id of selectedPaymentIds) { await mockApi.deletePayment(id); }
        setSelectedPaymentIds(new Set());
      } else if (activeTab === 'vendors') {
        for (const id of selectedVendorIds) { await mockApi.deleteVendor(id, true); }
        setSelectedVendorIds(new Set());
      } else if (activeTab === 'purchases') {
        for (const id of selectedPurchaseIds) { await mockApi.deletePurchase(id); }
        setSelectedPurchaseIds(new Set());
      } else if (activeTab === 'payouts') {
        for (const id of selectedPayoutIds) { await mockApi.deletePayout(id); }
        setSelectedPayoutIds(new Set());
      }
      showToast(`Successfully deleted ${count} selected ${label}.`);
      setBulkDeleteTarget(null);
      await loadAllFinancialData(true);
    } catch (err) {
      showToast(`Bulk delete error: ${err.message}`);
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
      await loadAllFinancialData(true);
    } catch (err) {
      showToast("Failed to delete: " + err.message);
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
      await loadAllFinancialData(true);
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
      await loadAllFinancialData(true);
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

  const handleDeleteClient = (cl) => {
    setDeletingClientTarget(cl);
  };

  const executeDeleteClient = async () => {
    if (!deletingClientTarget) return;
    const cl = deletingClientTarget;
    try {
      await mockApi.deleteClient(cl.id);
      showToast(`Client "${cl.name}" deleted.`);
      if (viewClientDrawerData?.id === cl.id) {
        setViewClientDrawerData(null);
      }
      setDeletingClientTarget(null);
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
  const paymentsSettled = useMemo(() => payments.filter(p => !p.status || ['Settled', 'Completed', 'Received', 'Cleared', 'Reconciled'].includes(p.status)).reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const paymentsPending = useMemo(() => payments.filter(p => ['Pending Clearance', 'Pending Verification', 'Payment To Be Made'].includes(p.status)).reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const paymentsCancelled = useMemo(() => payments.filter(p => p.status === 'Cancelled' || p.status === 'Bounced').reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);

  // Refrens Navigation & Tab Metadata Helpers
  const isSalesTab = ['quotes', 'proforma', 'invoices', 'payments'].includes(activeTab);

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
      case 'regular_expenses':
        return { label: 'Regular Expenses', count: regularExpenses.length, group: 'Regular Expenses' };
      case 'inventory':
        return { label: 'Inventory', count: inventoryItems.length, group: 'Inventory' };
      default:
        return { label: 'Financials', count: 0, group: 'Sales & Invoices' };
    }
  }, [activeTab, displayClients, displayVendors, displayPurchases, displayPayouts, quotations, proformaInvoices, invoices, payments, regularExpenses, inventoryItems]);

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

      {/* ── A. Refrens Enterprise Navigation Sidebar (hidden when controlled by Top Navbar) ── */}
      {!hideSidebar && (
      <aside className={cn(
        "w-full lg:w-44 xl:w-48 shrink-0 bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-2.5 shadow-2xl flex flex-col space-y-2.5 transition-all duration-300",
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
                <PurchasesExpensesIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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

          {/* ── Group 3: Regular Expenses & Inventory ── */}
          <div className="space-y-1 pt-1.5 border-t border-white/[0.06]">
            {[
              { id: 'regular_expenses', label: 'Regular Expenses', count: regularExpenses.length, icon: Wallet },
              { id: 'inventory', label: 'Inventory', count: inventoryItems.length, icon: Package }
            ].map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setExpandedRows(new Set());
                    setExpandAll(false);
                    setActiveSubTab('overview');
                    setMobileSidebarOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-2 py-2 rounded-lg font-bold text-xs transition-all cursor-pointer text-left group",
                    isActive
                      ? "bg-amber-400/20 text-amber-300 border border-amber-400/35 shadow-sm shadow-amber-400/10"
                      : "text-gray-200 hover:text-white hover:bg-white/[0.04]"
                  )}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={cn("w-3.5 h-3.5 shrink-0", isActive ? "text-amber-400" : "text-amber-400/80 group-hover:text-amber-400")} />
                    {!sidebarCollapsed && <span className="tracking-tight truncate font-bold text-xs">{item.label}</span>}
                  </div>
                  {!sidebarCollapsed && (
                    <span className={cn(
                      "text-[9px] font-mono px-1 py-0.2 rounded font-bold shrink-0",
                      isActive ? "bg-amber-400/30 text-amber-200" : "bg-white/[0.06] text-gray-400"
                    )}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

        </div>
      </aside>
      )}

      {/* ── B. Mobile Sidebar Overlay Drawer ─────────────────────────────────── */}
      <AnimatePresence>
        {!hideSidebar && mobileSidebarOpen && (
          <div className="fixed inset-0 z-[9999] lg:hidden">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm"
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
                  <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider px-2 mb-1 flex items-center gap-1.5">
                    <PurchasesExpensesIcon className="w-3.5 h-3.5" />
                    <span>Purchases &amp; Expenses</span>
                  </div>
                  <div className="space-y-1">
                    {[
                      { id: 'vendors', label: 'Vendors & Suppliers', count: displayVendors.length, icon: Building2 },
                      { id: 'purchases', label: 'Purchases & Expenses', count: displayPurchases.length, icon: ShoppingBag },
                      { id: 'payouts', label: 'Payout Receipts', count: displayPayouts.length, icon: CreditCard },
                      { id: 'regular_expenses', label: 'Regular Expenses', count: regularExpenses.length, icon: Wallet },
                      { id: 'inventory', label: 'Inventory', count: inventoryItems.length, icon: Package }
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
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── C. Main Right Content Canvas Area ───────────────────────────────── */}
      <div className="flex-1 w-full min-w-0 space-y-5">

        {/* ── C1. Top Breadcrumbs, Title & Primary Action Header ──────────────── */}
        <div className={cn(
          "bg-[#0e1017]/96 border border-white/[0.08] p-3 sm:p-4 rounded-2xl shadow-lg transition-all",
          createMenuOpen ? "relative z-[70]" : "relative z-30"
        )}>
          <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {!hideSidebar && (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/[0.05] border border-white/10 text-white hover:bg-white/10 cursor-pointer"
              title="Open Navigation Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            )}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                <span className="text-amber-400">
                  {activeTab === 'regular_expenses' ? "Field" : isSalesTab ? "Sales" : "Purchases"}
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

            {['quotes', 'proforma', 'invoices', 'payments', 'vendors', 'purchases'].includes(activeTab) && (
              <button
                type="button"
                onClick={() => handleOpenSectionAudit(activeTab)}
                className="px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 active:scale-95"
                title="View Audit Trail (who made changes and when)"
              >
                <History className="w-3.5 h-3.5" />
                <span>Audit</span>
              </button>
            )}

            {/* Direct Create button for the active section (hidden on Regular Expenses & Stock which have their own buttons) */}
            {activeTab !== 'regular_expenses' && activeTab !== 'inventory' && (
            <div className="relative z-10">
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
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/15 hover:border-amber-400/40 text-xs font-bold text-white hover:text-amber-300 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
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
            </div>
            )}
          </div>
          </div>
          {/* ── C3. Dynamic Filters Dropdown Bar (merged into header card) ───── */}
          <div className="mt-4 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs relative z-20">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-white font-bold">
              <Filter className="w-3.5 h-3.5 text-amber-400" />
              <span>Filters</span>
            </div>

            {/* Status Filter */}
            <div className="w-36 relative z-30">
              <AestheticSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={currentStatusOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Client / Vendor Filter */}
            <div className="w-40 relative z-30">
              <AestheticSelect
                value={filterClientVendor}
                onChange={setFilterClientVendor}
                options={clientVendorOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Contact Filter (PDF Pages 16-18) */}
            <div className="w-36 relative z-30">
              <AestheticSelect
                value={filterContact}
                onChange={setFilterContact}
                options={contactOptions}
                size="sm"
                buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs"
              />
            </div>

            {/* Date Range Filter */}
            <div className="w-36 relative z-30">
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
                <div className="w-40 relative z-30">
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
                <div className="w-48 relative z-30">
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

        {/* Summary Cards inside Title Card for Regular Expenses & Inventory */}
        {activeTab === 'regular_expenses' && (() => {
          const totalSpend = regularExpenses.reduce((s, r) => s + Number(r.amount || 0), 0);
          const totalPetrol = regularExpenses.reduce((s, r) => s + Number(r.petrol_amount || 0), 0);
          const totalFood = regularExpenses.reduce((s, r) => s + Number(r.food_amount || 0), 0);
          const totalDeliverySampling = regularExpenses.reduce((s, r) => s + Number(r.delivery_charges || 0) + Number(r.sampling_charges || 0), 0);
          return (
            <div className="mt-4 pt-4 border-t border-white/[0.06] grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Regular Spend</div>
                <div className="text-lg font-mono font-black text-white mt-1">{formatINR(totalSpend)}</div>
                <div className="text-[10px] text-amber-400 mt-0.5">{regularExpenses.length} logged entries</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Petrol Spend</div>
                <div className="text-lg font-mono font-black text-amber-400 mt-1">{formatINR(totalPetrol)}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">{totalSpend > 0 ? Math.round((totalPetrol / totalSpend) * 100) : 0}% of total spend</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Food Spend</div>
                <div className="text-lg font-mono font-black text-sky-400 mt-1">{formatINR(totalFood)}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">{totalSpend > 0 ? Math.round((totalFood / totalSpend) * 100) : 0}% of total spend</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Delivery + Sampling</div>
                <div className="text-lg font-mono font-black text-emerald-400 mt-1">{formatINR(totalDeliverySampling)}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">{regularExpenses.filter(r => r.linked_invoice_id).length} linked to invoices</div>
              </div>
            </div>
          );
        })()}

        {activeTab === 'inventory' && (() => {
          const totalSkus = inventoryItems.length;
          const totalUnits = inventoryItems.reduce((s, it) => s + Number(it.stock_qty || 0), 0);
          const lowStockCount = inventoryItems.filter(it => Number(it.stock_qty || 0) <= Number(it.low_stock_threshold || 10)).length;
          const totalValue = inventoryItems.reduce((s, it) => s + (Number(it.stock_qty || 0) * Number(it.unit_price || 0)), 0);
          return (
            <div className="mt-4 pt-4 border-t border-white/[0.06] grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total SKUs</div>
                <div className="text-lg font-mono font-black text-white mt-1">{totalSkus}</div>
                <div className="text-[10px] text-amber-400 mt-0.5">Active catalog items</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Stock Units</div>
                <div className="text-lg font-mono font-black text-sky-400 mt-1">{totalUnits.toLocaleString('en-IN')}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">Available across warehouse</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Low Stock Alerts</div>
                <div className="text-lg font-mono font-black text-rose-400 mt-1">{lowStockCount}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">Below threshold</div>
              </div>
              <div className="bg-black/35 border border-white/[0.06] rounded-2xl p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Inventory Value</div>
                <div className="text-lg font-mono font-black text-emerald-400 mt-1">{formatINR(totalValue)}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">Estimated stock valuation</div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── 2a. Quotation Graph & Collapsible Analytics ────────────────────── */}
      {activeTab === 'quotes' && (
        <div className="space-y-3 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowQuoteGraph(!showQuoteGraph)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showQuoteGraph && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Quotation Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQuoteSummary(!showQuoteSummary)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showQuoteSummary && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Quotation Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {quotations.length} Docs · <strong className="text-white font-bold">{formatINR(quoteKPIs.totalVal)}</strong>
              </span>
            </button>
          </div>

          {showQuoteGraph && (
            <RefrensFinancialGraph
              title="Quotation Graph"
              records={quotations}
              type="quote"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowQuoteGraph(false)}
              series1Label="Quoted Amount"
              series2Label="Quotation Accepted"
              series1Color="#3B82F6"
              series2Color="#10B981"
            />
          )}

          {showQuoteSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xl">
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-white/40 font-medium block">Total Value Quoted</span>
                  <div className="text-lg font-black text-white font-mono mt-1">{formatINR(quoteKPIs.totalVal)}</div>
                  <span className="text-[10px] text-white/50">{quotations.length} Quotes Created</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-blue-400 font-medium block">Quotations Sent</span>
                  <div className="text-lg font-black text-blue-400 font-mono mt-1">{quoteKPIs.sentCount}</div>
                  <span className="text-[10px] text-white/50">{quotations.length ? Math.round((quoteKPIs.sentCount / quotations.length) * 100) : 0}% Dispatch Conversion</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-amber-400 font-medium block">Average Quote Value</span>
                  <div className="text-lg font-black text-amber-400 font-mono mt-1">
                    {formatINR(quotations.length ? quoteKPIs.totalVal / quotations.length : 0)}
                  </div>
                  <span className="text-[10px] text-white/50">Per Quotation Average</span>
                </div>
                <div className="bg-black/40 border border-white/[0.06] p-4 rounded-2xl">
                  <span className="text-[11px] text-emerald-400 font-medium block">Open Pipeline Quotes</span>
                  <div className="text-lg font-black text-emerald-400 font-mono mt-1">
                    {quotations.filter(q => !['accepted', 'converted', 'invoiced'].includes((q.status || '').toLowerCase())).length}
                  </div>
                  <span className="text-[10px] text-white/50">
                    {formatINR(quotations.filter(q => !['accepted', 'converted', 'invoiced'].includes((q.status || '').toLowerCase())).reduce((s, q) => s + (Number(q.grand_total) || 0), 0))} Active Value
                  </span>
                </div>
              </div>
            )}
        </div>
      )}

      {/* ── 2b. TAX INVOICE COLLAPSIBLE ANALYTICS ──────────────────────────── */}
      {activeTab === 'invoices' && (
        <div className="space-y-3 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowInvoiceGraph(!showInvoiceGraph)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showInvoiceGraph && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Invoice Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInvoiceSummary(!showInvoiceSummary)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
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
                {invoices.length} Docs · <strong className="text-white font-bold">{formatINR(invoiceTotal)}</strong>
              </span>
            </button>
          </div>

          {showInvoiceGraph && (
            <RefrensFinancialGraph
              title="Invoice Graph"
              records={invoices}
              type="invoice"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowInvoiceGraph(false)}
              series1Label="Invoiced Amount"
              series2Label="Payment Received"
              series1Color="#3B82F6"
              series2Color="#10B981"
            />
          )}

          {showInvoiceSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xl">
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
      )}

      {/* ── 2b. PROFORMA INVOICE COLLAPSIBLE ANALYTICS (Obsidian Lucid Block) ─ */}
      {activeTab === 'proforma' && (
        <div className="space-y-3 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowProformaGraph(!showProformaGraph)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showProformaGraph && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Proforma Invoice Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProformaSummary(!showProformaSummary)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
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
                {proformaInvoices.length} Docs · <strong className="text-white font-bold">{formatINR(proformaTotal)}</strong>
              </span>
            </button>
          </div>

          {showProformaGraph && (
            <RefrensFinancialGraph
              title="Proforma Invoice Graph"
              records={proformaInvoices}
              type="proforma"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowProformaGraph(false)}
              series1Label="Proforma Invoiced"
              series2Label="Payment Received"
              series1Color="#A855F7"
              series2Color="#10B981"
            />
          )}

          {showProformaSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xl">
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
      )}

      {/* ── 2c. PAYMENT RECEIPT COLLAPSIBLE ANALYTICS (PDF Pages 11 & 18) ───── */}
      {activeTab === 'payments' && (
        <div className="space-y-3 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowPaymentGraph(!showPaymentGraph)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPaymentGraph && "rotate-180 text-emerald-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Payment Receipt Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPaymentSummary(!showPaymentSummary)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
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
                {payments.length} Receipts · <strong className="text-white font-bold">{formatINR(paymentsTotal)}</strong>
              </span>
            </button>
          </div>

          {showPaymentGraph && (
            <RefrensFinancialGraph
              title="Payment Receipt Graph"
              records={payments}
              type="payment"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowPaymentGraph(false)}
              series1Label="Receipts Inflow"
              series2Label="Settled Inflow"
              series1Color="#10B981"
              series2Color="#3B82F6"
            />
          )}

          {showPaymentSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xl">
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
      )}

      {/* ── 3. Main Financial Documents Table (Quotes, Proforma, Invoices, Payments) ── */}
      {['quotes', 'proforma', 'invoices', 'payments'].includes(activeTab) && (
      <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-2.5 sm:p-3.5 space-y-3 shadow-xl relative z-30">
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

            {/* Actions Sidebar Toggle */}
            <button
              type="button"
              onClick={() => setShowActionsColumn(!showActionsColumn)}
              className={cn(
                "px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer select-none",
                showActionsColumn
                  ? "bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/10 font-bold"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
              )}
              title={showActionsColumn ? "Hide Actions Sidebar to expand table view" : "Show Actions Sidebar"}
            >
              {showActionsColumn ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                  <span>Actions Bar</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-gray-400" />
                  <span>Actions Bar</span>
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

            {/* Export CSV (Quotes / Proforma / Tax Invoices / Payment Receipts) */}
            {['quotes', 'proforma', 'invoices', 'payments'].includes(activeTab) && (
              <button
                type="button"
                onClick={() => handleExportSalesCSV(activeTab)}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                title="Download CSV with all current records"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* ── 4. Refrens Standard Table ─────────────────────────────────────── */}
        <div className="overflow-x-auto rounded-2xl border border-white/5 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
          <table className={cn(
            "w-full text-left text-xs border-separate border-spacing-0",
            activeTab === 'invoices'
              ? (showActionsColumn ? "min-w-[2600px]" : "min-w-[2420px]")
              : activeTab === 'payments'
                ? (showActionsColumn ? "min-w-[1800px]" : "min-w-[1620px]")
                : (showActionsColumn ? "min-w-[2100px]" : "min-w-[1920px]")
          )}>
            <thead>
              {activeTab === 'quotes' ? (
                /* ── Refrens Quotation 20-Column Header (PDF Page 4 & 17) ────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredQuotes.length > 0 && selectedQuoteIds.size === filteredQuotes.length}
                      onChange={toggleSelectAllQuotes}
                      className="rounded border-white/20 bg-black/40 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                      title="Select All Quotations"
                    />
                  </th>
                  <th className="py-3.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-3.5 px-3 min-w-[100px] text-center cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-3.5 px-3 min-w-[150px] text-center cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Quotation Number"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Quotation #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center whitespace-nowrap">Quoted To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[95px] whitespace-nowrap">Status</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-amber-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-amber-400" /> : <ArrowDown className="w-3 h-3 text-amber-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[145px] whitespace-nowrap">Quotation Amount (INR)</th>
                  <th className="py-3.5 px-3 text-center min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-3.5 px-3 text-center min-w-[130px] whitespace-nowrap">Canvasser</th>
                  {showActionsColumn && (
                    <th className="py-3.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      Actions
                    </th>
                  )}
                </tr>
              ) : activeTab === 'proforma' ? (
                /* ── Refrens Proforma Invoice 20-Column Header (PDF Page 6 & 17) ────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredProforma.length > 0 && selectedProformaIds.size === filteredProforma.length}
                      onChange={toggleSelectAllProforma}
                      className="rounded border-white/20 bg-black/40 text-purple-400 focus:ring-purple-400/50 cursor-pointer"
                      title="Select All Proforma Invoices"
                    />
                  </th>
                  <th className="py-3.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-3.5 px-3 min-w-[100px] text-center cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-3.5 px-3 min-w-[160px] text-center cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Proforma Invoice Number"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Proforma Invoice #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center whitespace-nowrap">Billed To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-purple-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-purple-400" /> : <ArrowDown className="w-3 h-3 text-purple-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[155px] whitespace-nowrap">Proforma Amount</th>
                  <th className="py-3.5 px-3 text-center min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-3.5 px-3 text-center min-w-[130px] whitespace-nowrap">Canvasser</th>
                  {showActionsColumn && (
                    <th className="py-3.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      Actions
                    </th>
                  )}
                </tr>
              ) : activeTab === 'invoices' ? (
                /* ── Refrens Tax Invoice 26-Column Header (PDF Page 8) ─────────────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredInvoices.length > 0 && selectedInvoiceIds.size === filteredInvoices.length}
                      onChange={toggleSelectAllInvoices}
                      className="rounded border-white/20 bg-black/40 text-blue-400 focus:ring-blue-400/50 cursor-pointer"
                      title="Select All Invoices"
                    />
                  </th>
                  <th className="py-3.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-3.5 px-3 min-w-[100px] text-center cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-2 w-8 text-center shrink-0" title="Expand Line Items">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-3.5 px-3 min-w-[150px] text-center cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Invoice Number"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Invoice #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center whitespace-nowrap">Billed To</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Amount</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th
                    onClick={() => handleSort('subtotal')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-blue-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Sub Total"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Sub Total</span>
                      {sortField === 'subtotal' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-blue-400" /> : <ArrowDown className="w-3 h-3 text-blue-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[145px] whitespace-nowrap">Invoice Amount</th>
                  <th
                    onClick={() => handleSort('balance')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-rose-300 transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Balance Due"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Balance Due</span>
                      {sortField === 'balance' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[140px] whitespace-nowrap">Tags</th>
                  <th className="py-3.5 px-3 text-center min-w-[130px] whitespace-nowrap">Canvasser</th>
                  {showActionsColumn && (
                    <th className="py-3.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      Actions
                    </th>
                  )}
                </tr>
              ) : (
                /* ── Refrens Payment Receipts Header (PDF Pages 10-11 & 18) ──────── */
                <tr className="bg-[#0e1017] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-2 w-8 text-center shrink-0">
                    <input
                      type="checkbox"
                      checked={filteredPayments.length > 0 && selectedPaymentIds.size === filteredPayments.length}
                      onChange={toggleSelectAllPayments}
                      className="rounded border-white/20 bg-black/40 text-[#CACAAA] focus:ring-[#CACAAA]/50 cursor-pointer"
                      title="Select All Payment Receipts"
                    />
                  </th>
                  <th className="py-3.5 px-2 w-10 text-center shrink-0">#</th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-3.5 px-3 min-w-[100px] text-center cursor-pointer hover:text-[#CACAAA] transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Date"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Date</span>
                      {sortField === 'date' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-[#CACAAA]" /> : <ArrowDown className="w-3 h-3 text-[#CACAAA]" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-2 w-8 text-center shrink-0" title="Expand Linked Invoices">+</th>
                  <th
                    onClick={() => handleSort('id')}
                    className="py-3.5 px-3 min-w-[160px] text-center cursor-pointer hover:text-[#CACAAA] transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Receipt Number"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Receipt #</span>
                      {sortField === 'id' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-[#CACAAA]" /> : <ArrowDown className="w-3 h-3 text-[#CACAAA]" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center whitespace-nowrap">Billed To</th>
                  <th className="py-3.5 px-3 min-w-[150px] text-center whitespace-nowrap">Invoice #</th>
                  <th
                    onClick={() => handleSort('grand_total')}
                    className="py-3.5 px-3 text-center min-w-[110px] cursor-pointer hover:text-[#CACAAA] transition-colors select-none whitespace-nowrap"
                    title="Click to sort by Amount Received"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>Amount Received</span>
                      {sortField === 'grand_total' && (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-[#CACAAA]" /> : <ArrowDown className="w-3 h-3 text-[#CACAAA]" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-3 text-center min-w-[140px] whitespace-nowrap">Tags</th>
                  {showActionsColumn && (
                    <th className="py-3.5 px-3 text-center w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] whitespace-nowrap">
                      Actions
                    </th>
                  )}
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
                          isSelected && "bg-amber-400/[0.04]",
                          activeActionMenuQuoteId === q.id && "relative z-[60]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectQuote(q.id)}
                              className="rounded border-white/20 bg-black/40 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-6 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(q.created_at || q.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(q.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer inline-flex items-center justify-center",
                                isExpanded ? "bg-amber-400/20 text-amber-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Quotation # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setQuickPreviewQuote(q)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-amber-400/10 border border-amber-400/50 text-amber-300 hover:bg-amber-400/20 shadow-sm shadow-amber-400/10 tracking-wider cursor-pointer group/qnum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{q.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/qnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Quoted To */}
                          <td className="py-6 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPortfolioSchool({
                                  id: q.school_id || q.school_name,
                                  school_name: q.school_name,
                                  district: q.district
                                });
                              }}
                              className="font-bold text-xs text-white hover:text-amber-300 transition-colors uppercase tracking-tight text-center cursor-pointer block mx-auto"
                              title="Click to view School Portfolio"
                            >
                              <span className="line-clamp-2 break-words text-ellipsis">{q.school_name}</span>
                            </button>
                            <div className="text-[11px] text-gray-400 flex items-center justify-center gap-1 mt-1 font-medium">
                              <MapPin className="w-3 h-3 text-gray-500 shrink-0" />
                              <span>{q.district || 'Tamil Nadu'}</span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-6 px-3 text-center font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(q.grand_total)}
                          </td>

                          {/* Col 8: Status */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "text-xs font-bold uppercase tracking-wider",
                              isSeen ? 'text-emerald-400' :
                              isSent ? 'text-blue-400' :
                              isAccepted ? 'text-purple-400' :
                              q.status === 'Draft' ? 'text-gray-400' :
                              'text-amber-400'
                            )}>
                              {q.status || 'Pending'}
                            </span>
                          </td>

                          {/* Sub Total */}
                          <td className="py-6 px-3 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Quotation Amount (INR) */}
                          <td className="py-6 px-3 text-center font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(q.grand_total)}
                          </td>

                          {/* Tags */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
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
                                <div className="flex items-center justify-center gap-1">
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

                          {/* Canvasser */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center justify-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                              <span>{q.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 20: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          {showActionsColumn && (
                            <td className={cn(
                              "py-6 px-3 text-center whitespace-nowrap sticky right-0 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            activeActionMenuQuoteId === q.id ? "z-[60]" : "z-20",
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
                                onClick={(e) => handleToggleActionMenu(e, 'quote', q.id)}
                                title="More Actions (15 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuQuoteId === q.id ? "bg-amber-400 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 15-Action Popover Menu (PDF Page 5) ───────────── */}
                              {activeActionMenuQuoteId === q.id && actionMenuCoords && createPortal(
                                <>
                                  <div
                                    className="fixed inset-0 z-[99990] bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      closeAllActionMenus();
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: 'fixed',
                                      top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                      bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                      right: `${actionMenuCoords.right}px`,
                                      zIndex: 99999
                                    }}
                                    className="w-64 rounded-2xl bg-[#0c0d15] border border-white/20 shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-400 border-b border-white/[0.08] flex items-center justify-between">
                                      <span>Actions · {q.id}</span>
                                      <button
                                        type="button"
                                        onClick={closeAllActionMenus}
                                        className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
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

                                      {/* Action 7: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          handleDownloadSalesDocPdf(q, 'quote');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuQuoteId(null);
                                          handleOpenSendEmail(q, 'quote');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

                                      {/* Action 8: Convert to Invoice */}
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
                                </>,
                                document.body
                              )}
                            </div>
                          </td>
                          )}
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 12 + Sticky Right Cell to Prevent Actions Breakage) ──── */}
                        {isExpanded && (
                          <ExpandedLineItemsRow
                            doc={q}
                            lineItems={lineItems}
                            colSpan={showActionsColumn ? 12 : 11}
                            showActionsColumn={showActionsColumn}
                            accent="amber"
                            formatINR={formatINR}
                          />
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
                    const pPaidAmt = Number(p.paid_amount || 0);
                    const pGrandTotal = Number(p.grand_total || 0);
                    const proformaBalance = p.outstanding_balance !== undefined && p.outstanding_balance !== null
                      ? Math.max(0, Number(p.outstanding_balance))
                      : ((p.status || '').toLowerCase() === 'paid' ? 0 : Math.max(0, pGrandTotal - pPaidAmt));
                    const isPaid = (p.status || '').toLowerCase() === 'paid' || (p.payment_status || '').toLowerCase() === 'fully paid' || (pPaidAmt > 0 && proformaBalance === 0);
                    const isPartPaid = !isPaid && ((p.status || '').toLowerCase().includes('part') || (p.payment_status || '').toLowerCase().includes('part') || pPaidAmt > 0);
                    const rawDueDate = p.due_date || p.dueDate;
                    const dueDateTime = rawDueDate ? new Date(rawDueDate).getTime() : NaN;
                    const isDueInPast = !isNaN(dueDateTime) && dueDateTime < new Date().setHours(0, 0, 0, 0);
                    const isOverdue = !isPaid && (isDueInPast || (!rawDueDate && (p.status || '').toLowerCase().includes('overdue')));
                    const displayStatus = isPaid ? 'Paid' : isOverdue ? 'Overdue' : isPartPaid ? 'Part Paid' : (p.status === 'Overdue' ? 'Pending' : (p.status || 'Pending'));
                    const isAccepted = (p.acceptance_status || '').toLowerCase().includes('accept');
                    const isSeen = (p.status || '').toLowerCase().includes('seen');
                    const isSent = (p.status || '').toLowerCase().includes('sent') || isSeen || isPaid;

                    return (
                      <React.Fragment key={p.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-purple-500/[0.05]",
                          activeActionMenuProformaId === p.id && "relative z-[60]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectProforma(p.id)}
                              className="rounded border-white/20 bg-black/40 text-purple-400 focus:ring-purple-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-6 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(p.created_at || p.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(p.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer inline-flex items-center justify-center",
                                isExpanded ? "bg-purple-400/20 text-purple-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Proforma Invoice # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPreviewQuote(p);
                                setQuickPreviewDocType('proforma');
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-purple-400/10 border border-purple-400/50 text-purple-300 hover:bg-purple-400/20 shadow-sm shadow-purple-400/10 tracking-wider cursor-pointer group/pnum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{p.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/pnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To */}
                          <td className="py-6 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPortfolioSchool({
                                  id: p.school_id || p.school_name,
                                  school_name: p.school_name,
                                  district: p.district
                                });
                              }}
                              className="font-bold text-xs text-white hover:text-amber-300 transition-colors uppercase tracking-tight text-center cursor-pointer block mx-auto"
                              title="Click to view School Portfolio"
                            >
                              <span className="line-clamp-2 break-words text-ellipsis">{p.school_name}</span>
                            </button>
                            <div className="text-[11px] text-gray-400 flex items-center justify-center gap-1 mt-1 font-medium">
                              <MapPin className="w-3 h-3 text-gray-500 shrink-0" />
                              <span>{p.district || 'Tamil Nadu'}</span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-6 px-3 text-center font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(p.grand_total)}
                          </td>

                          {/* Col 8: Status (Refrens Badges: Paid, Part Paid, Overdue, Pending) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center">
                              <span className={cn(
                                "text-xs font-bold uppercase tracking-wider",
                                isPaid ? 'text-emerald-400' :
                                isOverdue ? 'text-rose-400' :
                                isPartPaid ? 'text-amber-400' :
                                (displayStatus || '').toLowerCase().includes('sent') ? 'text-blue-400' :
                                'text-purple-400'
                              )}>
                                {displayStatus}
                              </span>
                              {isOverdue && p.due_date && (
                                <span className="text-[9px] text-rose-400/90 mt-0.5 font-mono">
                                  Due on {formatDate(p.due_date)}
                                </span>
                              )}
                              {proformaBalance > 0 && (
                                <span className={cn(
                                  "text-[9px] mt-0.5 font-mono",
                                  isPartPaid ? "text-amber-300/90" : "text-rose-400/90"
                                )}>
                                  Due: {formatINR(proformaBalance)}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Sub Total */}
                          <td className="py-6 px-3 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Proforma Amount */}
                          <td className="py-6 px-3 text-center font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(p.grand_total)}
                          </td>

                          {/* Tags */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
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
                                <div className="flex items-center justify-center gap-1">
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

                          {/* Canvasser */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center justify-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
                              <span>{p.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 21: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          {showActionsColumn && (
                            <td className={cn(
                              "py-6 px-3 text-center whitespace-nowrap sticky right-0 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            activeActionMenuProformaId === p.id ? "z-[60]" : "z-20",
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
                                onClick={(e) => handleToggleActionMenu(e, 'proforma', p.id)}
                                title="More Actions (21 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuProformaId === p.id ? "bg-purple-500 text-white font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 21-Action Popover Menu (PDF Page 7) ───────────── */}
                              {activeActionMenuProformaId === p.id && actionMenuCoords && createPortal(
                                <>
                                  <div
                                    className="fixed inset-0 z-[99990] bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      closeAllActionMenus();
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: 'fixed',
                                      top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                      bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                      right: `${actionMenuCoords.right}px`,
                                      zIndex: 99999
                                    }}
                                    className="w-64 rounded-2xl bg-[#0c0d15] border border-white/20 shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-400 border-b border-white/[0.08] flex items-center justify-between">
                                      <span>Actions · {p.id}</span>
                                      <button
                                        type="button"
                                        onClick={closeAllActionMenus}
                                        className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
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

                                      {/* Action 5: Record Payment */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(p);
                                          setActiveActionMenuProformaId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-emerald-500/15 hover:text-emerald-300 font-medium transition-colors"
                                      >
                                        <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Record Payment</span>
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

                                      {/* Action 9: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          handleDownloadSalesDocPdf(p, 'proforma');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuProformaId(null);
                                          handleOpenSendEmail(p, 'proforma');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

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
                                </>,
                                document.body
                              )}
                            </div>
                          </td>
                          )}
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 12 + Sticky Right Cell to Prevent Actions Breakage) ──── */}
                        {isExpanded && (
                          <ExpandedLineItemsRow
                            doc={p}
                            lineItems={lineItems}
                            colSpan={showActionsColumn ? 12 : 11}
                            showActionsColumn={showActionsColumn}
                            accent="purple"
                            formatINR={formatINR}
                          />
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
                    const rawDueDate = inv.due_date || inv.dueDate;
                    const dueDateTime = rawDueDate ? new Date(rawDueDate).getTime() : NaN;
                    const isDueInPast = !isNaN(dueDateTime) && dueDateTime < new Date().setHours(0, 0, 0, 0);
                    const isOverdue = !isPaid && (isDueInPast || (!rawDueDate && (inv.status || '').toLowerCase().includes('overdue')));
                    const isPartPaid = (inv.paid_amount > 0 && !isPaid);
                    const displayStatus = isPaid ? 'Paid' : isOverdue ? 'Overdue' : isPartPaid ? 'Part Paid' : (inv.status === 'Overdue' ? 'Unpaid' : (inv.status || 'Unpaid'));
                    const isAccepted = (inv.acceptance_status || '').toLowerCase().includes('accept');
                    const isSeen = (inv.status || '').toLowerCase().includes('seen');
                    const isSent = (inv.status || '').toLowerCase().includes('sent') || isSeen || isPaid;

                    return (
                      <React.Fragment key={inv.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-blue-500/[0.05]",
                          activeActionMenuInvoiceId === inv.id && "relative z-[60]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectInvoice(inv.id)}
                              className="rounded border-white/20 bg-black/40 text-blue-400 focus:ring-blue-400/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-6 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(inv.created_at || inv.date)}
                          </td>

                          {/* Col 4: + Line items expand toggle */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(inv.id)}
                              title={isExpanded ? "Collapse Line Items" : "Expand Line Items"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer inline-flex items-center justify-center",
                                isExpanded ? "bg-blue-400/20 text-blue-400" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Invoice # (Opens Quick Preview Drawer on Click) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickPreviewQuote(inv);
                                setQuickPreviewDocType('invoice');
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-blue-400/10 border border-blue-400/50 text-blue-300 hover:bg-blue-400/20 shadow-sm shadow-blue-400/10 tracking-wider cursor-pointer group/inum"
                              title="Click to Open Quick Preview Drawer"
                            >
                              <span>{inv.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/inum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To */}
                          <td className="py-6 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPortfolioSchool({
                                  id: inv.school_id || inv.school_name,
                                  school_name: inv.school_name,
                                  district: inv.district
                                });
                              }}
                              className="font-bold text-xs text-white hover:text-amber-300 transition-colors uppercase tracking-tight text-center cursor-pointer block mx-auto"
                              title="Click to view School Portfolio"
                            >
                              <span className="line-clamp-2 break-words text-ellipsis">{inv.school_name}</span>
                            </button>
                            <div className="text-[11px] text-gray-400 flex items-center justify-center gap-1 mt-1 font-medium">
                              <MapPin className="w-3 h-3 text-gray-500 shrink-0" />
                              <span>{inv.district || 'Tamil Nadu'}</span>
                            </div>
                          </td>

                          {/* Col 7: Amount */}
                          <td className="py-6 px-3 text-center font-mono font-black text-white whitespace-nowrap text-xs">
                            {formatINR(inv.grand_total)}
                          </td>

                          {/* Col 8: Status (Refrens Badges: Paid, Part Paid, Overdue, Unpaid) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex flex-col items-center">
                              <span className={cn(
                                "text-xs font-bold uppercase tracking-wider",
                                isPaid ? 'text-emerald-400' :
                                isOverdue ? 'text-rose-400' :
                                isPartPaid ? 'text-amber-400' :
                                (displayStatus || '').toLowerCase().includes('sent') ? 'text-blue-400' :
                                'text-rose-400'
                              )}>
                                {displayStatus}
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

                          {/* Sub Total */}
                          <td className="py-6 px-3 text-center font-mono text-gray-400 whitespace-nowrap text-xs">
                            {formatINR(subtotalAmount)}
                          </td>

                          {/* Invoice Amount */}
                          <td className="py-6 px-3 text-center font-mono font-bold text-white whitespace-nowrap text-xs">
                            {formatINR(inv.grand_total)}
                          </td>

                          {/* Balance Due */}
                          <td className="py-6 px-3 text-center font-mono font-black text-rose-400 whitespace-nowrap text-xs">
                            {formatINR(inv.outstanding_balance != null ? inv.outstanding_balance : (isPaid ? 0 : inv.grand_total))}
                          </td>

                          {/* Col 22: Tags */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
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
                                <div className="flex items-center justify-center gap-1">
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

                          {/* Canvasser */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            <div className="flex items-center justify-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                              <span>{inv.canvasser_name || 'Admin'}</span>
                            </div>
                          </td>

                          {/* Col 27: Actions (Dedicated Sticky Right Column with 100% Solid Opaque Background & Deep Drop Shadow) */}
                          {showActionsColumn && (
                            <td className={cn(
                              "py-6 px-3 text-center whitespace-nowrap sticky right-0 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            activeActionMenuInvoiceId === inv.id ? "z-[60]" : "z-20",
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
                                onClick={(e) => handleToggleActionMenu(e, 'invoice', inv.id)}
                                title="More Actions (18 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuInvoiceId === inv.id ? "bg-blue-500 text-white font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 18-Action Popover Menu (PDF Pages 9-10) ─────────── */}
                              {activeActionMenuInvoiceId === inv.id && actionMenuCoords && createPortal(
                                <>
                                  <div
                                    className="fixed inset-0 z-[99990] bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      closeAllActionMenus();
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: 'fixed',
                                      top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                      bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                      right: `${actionMenuCoords.right}px`,
                                      zIndex: 99999
                                    }}
                                    className="w-64 rounded-2xl bg-[#0c0d15] border border-white/20 shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-400 border-b border-white/[0.08] flex items-center justify-between">
                                      <span>Actions · {inv.id}</span>
                                      <button
                                        type="button"
                                        onClick={closeAllActionMenus}
                                        className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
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

                                      {/* Action 5: Record Payment */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleOpenPayModal(inv);
                                          setActiveActionMenuInvoiceId(null);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-emerald-500/15 hover:text-emerald-300 font-medium transition-colors"
                                      >
                                        <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>Record Payment</span>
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

                                      {/* Action 9: Download */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          handleDownloadSalesDocPdf(inv, 'invoice');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuInvoiceId(null);
                                          handleOpenSendEmail(inv, 'invoice');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                        <span>Send Email</span>
                                      </button>

                                      <div className="my-1 border-t border-white/[0.06]" />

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
                                </>,
                                document.body
                              )}
                            </div>
                          </td>
                          )}
                        </tr>

                        {/* ── Expandable Line Items Breakdown (Colspan 13 + Sticky Right Cell to Prevent Actions Breakage) ──── */}
                        {isExpanded && (
                          <ExpandedLineItemsRow
                            doc={inv}
                            lineItems={lineItems}
                            colSpan={showActionsColumn ? 13 : 12}
                            showActionsColumn={showActionsColumn}
                            accent="blue"
                            formatINR={formatINR}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* TAB 4: PAYMENT RECEIPTS (Refrens 12 Columns + Expandable Linked Invoices + 9 Actions Popover) */}
                  {activeTab === 'payments' && filteredPayments.map((p, idx) => {
                    const isExpanded = expandedRows.has(p.id);
                    const isSelected = selectedPaymentIds.has(p.id);
                    const linkedInv = invoices.find(inv => inv.id === p.invoice_id)
                      || proformaInvoices.find(pf => pf.id === p.invoice_id)
                      || null;
                    const statusStr = String(p.status || 'Settled').trim();
                    const isCancelled = statusStr === 'Cancelled' || statusStr === 'Bounced';
                    const isToBeMade = statusStr === 'Payment To Be Made';
                    const isPending = statusStr === 'Pending Clearance' || statusStr === 'Pending Verification';
                    const isSettled = !isCancelled && !isToBeMade && !isPending;
                    const displayPayStatus = isCancelled
                      ? statusStr
                      : isToBeMade
                        ? 'Payment To Be Made'
                        : isPending
                          ? statusStr
                          : (statusStr === 'Reconciled' ? 'Reconciled' : 'Settled');
                    const linkedBalance = linkedInv
                      ? Math.max(0, Number(linkedInv.outstanding_balance ?? (Number(linkedInv.grand_total || 0) - Number(linkedInv.paid_amount || 0))))
                      : null;

                    return (
                      <React.Fragment key={p.id}>
                        <tr className={cn(
                          "hover:bg-white/[0.02] transition-colors group text-xs",
                          isSelected && "bg-[#CACAAA]/[0.06]",
                          activeActionMenuPaymentId === p.id && "relative z-[60]"
                        )}>
                          {/* Col 1: Checkbox */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectPayment(p.id)}
                              className="rounded border-white/20 bg-black/40 text-[#CACAAA] focus:ring-[#CACAAA]/50 cursor-pointer"
                            />
                          </td>

                          {/* Col 2: Row Index */}
                          <td className="py-6 px-2 text-center text-gray-500 font-mono text-xs w-10 shrink-0">{idx + 1}</td>

                          {/* Col 3: Date */}
                          <td className="py-6 px-3 text-center text-gray-300 whitespace-nowrap font-medium text-xs">
                            {formatDate(p.recorded_at || p.date || p.payment_date)}
                          </td>

                          {/* Col 4: + Expand Linked Invoices toggle */}
                          <td className="py-6 px-2 text-center w-8 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRowExpand(p.id)}
                              title={isExpanded ? "Collapse Linked Invoices" : "Expand Linked Invoices"}
                              className={cn(
                                "p-1 rounded-md transition-colors cursor-pointer inline-flex items-center justify-center",
                                isExpanded ? "bg-[#CACAAA]/20 text-[#CACAAA]" : "bg-white/[0.05] hover:bg-white/10 text-gray-400 hover:text-white"
                              )}
                            >
                              {isExpanded ? <Minus className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                          </td>

                          {/* Col 5: Payment Receipt # (Opens Receipt Modal on Click) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setViewingReceipt(p)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-[#CACAAA]/10 border border-[#CACAAA]/50 text-[#CACAAA] hover:bg-[#CACAAA]/20 shadow-sm shadow-[#CACAAA]/10 tracking-wider cursor-pointer group/recnum"
                              title="Click to Open Official Payment Receipt"
                            >
                              <span>{p.id}</span>
                              <Eye className="w-3.5 h-3.5 opacity-60 group-hover/recnum:opacity-100 transition-opacity" />
                            </button>
                          </td>

                          {/* Col 6: Billed To / School */}
                          <td className="py-6 px-3 w-[230px] min-w-[230px] max-w-[250px] text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPortfolioSchool({
                                  id: p.school_id || p.school_name,
                                  school_name: p.school_name,
                                  district: p.district
                                });
                              }}
                              className="font-bold text-xs text-white hover:text-[#CACAAA] transition-colors uppercase tracking-tight text-center cursor-pointer block mx-auto"
                              title="Click to view School Portfolio"
                            >
                              <span className="line-clamp-2 break-words text-ellipsis">{p.school_name}</span>
                            </button>
                            <div className="text-[11px] text-gray-400 flex items-center justify-center gap-1.5 mt-1 font-medium">
                              <MapPin className="w-3 h-3 text-gray-500 shrink-0" />
                              <span>{p.district || 'Tamil Nadu'}</span>
                            </div>
                          </td>

                          {/* Col 6b: Linked Invoice # (Light Blue for Tax Invoice, Purple for Proforma) */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            {p.invoice_id ? (() => {
                              const isLinkedProforma = (proformaInvoices || []).some(pf => String(pf.id) === String(p.invoice_id))
                                || String(p.invoice_id).includes('PR-INV');
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (linkedInv) {
                                      setQuickPreviewQuote(linkedInv);
                                      setQuickPreviewDocType(isLinkedProforma ? 'proforma' : 'invoice');
                                    }
                                  }}
                                  className={cn(
                                    "inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl font-mono font-bold text-[11px] border transition-colors",
                                    linkedInv && "cursor-pointer",
                                    isLinkedProforma
                                      ? "bg-purple-500/10 border-purple-500/40 text-purple-300 hover:bg-purple-500/20"
                                      : "bg-sky-400/10 border-sky-400/40 text-sky-300 hover:bg-sky-400/20"
                                  )}
                                  title={isLinkedProforma ? 'Linked Proforma Invoice' : 'Linked Tax Invoice'}
                                >
                                  {p.invoice_id}
                                </button>
                              );
                            })() : (
                              <span className="text-gray-500 font-mono text-xs">—</span>
                            )}
                          </td>

                          {/* Col 7: Amount Received & Remaining Balance */}
                          <td className="py-6 px-3 text-center font-mono whitespace-nowrap text-xs">
                            <div className="font-black text-[#CACAAA]">{formatINR(p.amount)}</div>
                            {(p.is_advance || p.payment_type === 'Advance Paid') && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[9px] font-bold uppercase tracking-wider">
                                Advance Paid
                              </span>
                            )}
                            {linkedBalance !== null && (
                              <div className={cn(
                                "text-[10px] font-bold mt-0.5",
                                linkedBalance > 0 ? "text-rose-400/90" : "text-emerald-400/75"
                              )}>
                                {linkedBalance > 0 ? `Bal: ${formatINR(linkedBalance)}` : 'Bal: ₹0.00'}
                              </div>
                            )}
                          </td>

                          {/* Col 8: Status */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "text-xs font-bold uppercase tracking-wider",
                              isSettled && "text-emerald-400",
                              (isPending || isToBeMade) && "text-amber-400",
                              isCancelled && "text-rose-400"
                            )}>
                              {displayPayStatus}
                            </span>
                          </td>

                          {/* Tags */}
                          <td className="py-6 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {(p.tags || []).map((t, tIdx) => (
                                <span key={tIdx} className="inline-flex items-center gap-1 bg-[#CACAAA]/10 text-[#CACAAA] border border-[#CACAAA]/25 px-1.5 py-0.5 rounded text-[9px] font-bold">
                                  <span>{t}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveTag(p, 'payment', t); }}
                                    title={`Remove ${t}`}
                                    className="text-[#CACAAA] hover:text-rose-400 ml-0.5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                              {tagInputDocId === p.id ? (
                                <div className="flex items-center justify-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder="Tag..."
                                    value={tagInputValue}
                                    onChange={(e) => setTagInputValue(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(p, 'payment'); }}
                                    className="w-16 bg-black border border-[#CACAAA] px-1 py-0.5 text-[9px] text-white rounded"
                                  />
                                  <button onClick={() => handleAddTag(p, 'payment')} className="text-[#CACAAA] hover:text-white cursor-pointer"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => setTagInputDocId(null)} className="text-gray-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => { setTagInputDocId(p.id); setTagInputValue(''); }}
                                  className="text-[10px] text-[#CACAAA] hover:text-[#e3e3cd] font-bold flex items-center gap-0.5 cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Col 13: Actions (Dedicated Sticky Right Column) */}
                          {showActionsColumn && (
                            <td className={cn(
                              "py-4 px-3 text-center whitespace-nowrap sticky right-0 w-[170px] min-w-[170px] max-w-[170px] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                            activeActionMenuPaymentId === p.id ? "z-[60]" : "z-20",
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
                                className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-400 transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              {/* 4. 3-Dots Menu Trigger (MoreHorizontal) */}
                              <button
                                type="button"
                                onClick={(e) => handleToggleActionMenu(e, 'payment', p.id)}
                                title="More Actions (9 Options)"
                                className={cn(
                                  "p-1.5 rounded-lg transition-colors cursor-pointer",
                                  activeActionMenuPaymentId === p.id ? "bg-emerald-500 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                                )}
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* ── 9-Action Popover Menu (PDF Page 11) ─────────────── */}
                              {activeActionMenuPaymentId === p.id && actionMenuCoords && createPortal(
                                <>
                                  <div
                                    className="fixed inset-0 z-[99990] bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      closeAllActionMenus();
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: 'fixed',
                                      top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                      bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                      right: `${actionMenuCoords.right}px`,
                                      zIndex: 99999
                                    }}
                                    className="w-64 rounded-2xl bg-[#0c0d15] border border-white/20 shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-400 border-b border-white/[0.08] flex items-center justify-between">
                                      <span>Actions · {p.id}</span>
                                      <button
                                        type="button"
                                        onClick={closeAllActionMenus}
                                        className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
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
                                          closeAllActionMenus();
                                          handleOpenEditPayment(p);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-amber-300 font-medium transition-colors cursor-pointer"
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
                                        <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>Download PDF</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveActionMenuPaymentId(null);
                                          handleOpenSendEmail(p, 'payment');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                      >
                                        <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                        <span>Send Email</span>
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
                                </>,
                                document.body
                              )}
                            </div>
                          </td>
                          )}
                        </tr>

                        {/* ── Expandable Linked Invoices Row (Colspan + Sticky Right Cell to Prevent Actions Breakage) ────── */}
                        {isExpanded && (
                          <tr className="bg-black/60 border-b border-white/10">
                            <td colSpan={showActionsColumn ? 9 : 8} className="p-0">
                              <div className="p-4 sm:p-5 border-l-4 border-emerald-400 ml-4 my-2 mr-4 rounded-r-2xl bg-[#0a0b12] space-y-3 shadow-inner max-w-5xl">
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
                                        <th className="py-3 px-3 w-10 text-center">#</th>
                                        <th className="py-3 px-3 min-w-[160px]">Linked Invoice #</th>
                                        <th className="py-3 px-3 w-28 text-center">Invoice Date</th>
                                        <th className="py-3 px-3 w-28 text-center">Invoice Total</th>
                                        <th className="py-3 px-3 w-28 text-center">Payment Received</th>
                                        <th className="py-3 px-3 w-28 text-center">Remaining Balance</th>
                                        <th className="py-3 px-3 w-28 text-center">Invoice Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5 font-mono text-xs">
                                      <tr className="hover:bg-white/[0.02]">
                                        <td className="py-3.5 px-3 text-center text-gray-500">1</td>
                                        <td className="py-3.5 px-3 font-sans">
                                          <span className="font-bold text-white font-mono">{p.invoice_id || 'Direct Advance'}</span>
                                        </td>
                                        <td className="py-3.5 px-3 text-center text-gray-400">
                                          {linkedInv ? formatDate(linkedInv.created_at || linkedInv.date) : formatDate(p.recorded_at || p.date)}
                                        </td>
                                        <td className="py-3.5 px-3 text-center text-gray-300">
                                          {linkedInv ? formatINR(linkedInv.grand_total) : formatINR(p.amount)}
                                        </td>
                                        <td className="py-3.5 px-3 text-center font-black text-emerald-400">
                                          {formatINR(p.amount)}
                                        </td>
                                        <td className="py-3.5 px-3 text-center font-mono text-rose-400 font-bold">
                                          {linkedInv ? formatINR(linkedInv.outstanding_balance || 0) : '₹0.00'}
                                        </td>
                                        <td className="py-3.5 px-3 text-center">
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
                            {/* Sticky 10th cell preserves solid Actions column on the right without breakage */}
                            {showActionsColumn && (
                              <td className="sticky right-0 w-[170px] min-w-[170px] max-w-[170px] bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)]"></td>
                            )}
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

      {/* ── 5. Vendors & Suppliers Register (PDF Pages 11-13, Refrens Purchases Suite) ─ */}
      {activeTab === 'vendors' && (
        <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
          
          {/* Top Toolbar: Search, Filters, Add Vendor Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs text-white/60 shrink-0">
              <span>Showing <strong className="text-white font-mono font-bold">1 to {filteredVendors.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayVendors.length}</strong> Vendors &amp; Suppliers</span>
              {selectedVendorIds.size > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold text-[11px] border border-amber-400/40">
                  {selectedVendorIds.size} Selected
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Vendor Search */}
              <div className="relative w-56 sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search vendor, contact, phone..."
                  value={vendorSearchTerm}
                  onChange={(e) => setVendorSearchTerm(e.target.value)}
                  className="w-full bg-black/40 border border-white/[0.1] hover:border-white/20 focus:border-amber-400/80 rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-white/35 focus:outline-none transition-colors"
                />
                {vendorSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setVendorSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <div className="w-36 relative z-40 shrink-0">
                <AestheticSelect
                  value={vendorStatusFilter}
                  onChange={setVendorStatusFilter}
                  options={[
                    { value: 'All', label: 'Status: All' },
                    { value: 'Active', label: 'Active' },
                    { value: 'Archived', label: 'Archived' }
                  ]}
                  size="sm"
                  buttonClassName="bg-black/40 border-white/[0.1] hover:border-white/20 font-medium py-1.5 text-xs text-gray-200"
                />
              </div>

              {/* Sort Vendors */}
              <div className="w-36 relative z-40 shrink-0">
                <AestheticSelect
                  value={sortField}
                  onChange={setSortField}
                  options={[
                    { value: 'date', label: 'Sort: Recent' },
                    { value: 'school_name', label: 'Sort: Name' },
                    { value: 'grand_total', label: 'Sort: Payables' }
                  ]}
                  size="sm"
                  buttonClassName="bg-black/40 border-white/[0.1] hover:border-amber-400/40 font-medium py-1.5 text-xs text-amber-300"
                />
              </div>

              {/* Actions Column Toggle */}
              <button
                type="button"
                onClick={() => setShowActionsColumn(!showActionsColumn)}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer select-none shrink-0",
                  showActionsColumn
                    ? "bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/10 font-bold"
                    : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
                )}
                title={showActionsColumn ? "Hide Actions Sidebar to expand table view" : "Show Actions Sidebar"}
              >
                {showActionsColumn ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                    <span>Actions Bar</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-gray-400" />
                    <span>Actions Bar</span>
                  </>
                )}
              </button>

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
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                title="Download CSV"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Bulk Selection Bar */}
          {selectedVendorIds.size > 0 && (
            <div className="bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-amber-200 animate-in fade-in">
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
                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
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
            <table className="w-full text-left text-xs border-separate border-spacing-0">
              <thead>
                <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3 w-10 text-center align-middle">
                    <input
                      type="checkbox"
                      checked={selectedVendorIds.size === filteredVendors.length && filteredVendors.length > 0}
                      onChange={toggleSelectAllVendors}
                      className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 w-10 text-center align-middle">#</th>
                  <th className="py-3 px-4 min-w-[200px] text-center align-middle">Vendor Name</th>
                  <th className="py-3 px-3 text-center align-middle">Industry</th>
                  <th className="py-3 px-3 text-center align-middle">Phone</th>
                  <th className="py-3 px-4 text-center align-middle">Email</th>
                  <th className="py-3 px-3 text-center align-middle">Country</th>
                  <th className="py-3 px-3 text-center align-middle">Currency</th>
                  <th className="py-3 px-3 text-center align-middle">Status</th>
                  <th className="py-3 px-3 text-center align-middle">Last Comm</th>
                  {showActionsColumn && (
                    <th className="py-3 px-4 text-center align-middle sticky right-0 bg-[#0c0d15] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-10px_0_15px_-3px_rgba(0,0,0,0.5)] min-w-[180px]">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan={showActionsColumn ? 11 : 10} className="py-12 text-center text-gray-400 align-middle">
                      <Building2 className="w-10 h-10 mx-auto mb-2 text-white/20" />
                      <p className="text-sm font-semibold text-white/60">No vendors or suppliers found</p>
                      <p className="text-xs text-white/40 mt-1">Try adjusting your search or filters, or add a new vendor.</p>
                      <button
                        type="button"
                        onClick={handleOpenAddVendor}
                        className="mt-3 px-3 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold hover:bg-amber-400/30 cursor-pointer inline-flex items-center gap-1.5"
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
                          isSelected ? "bg-amber-400/5 hover:bg-amber-400/10" : "hover:bg-white/[0.02]",
                          isMenuOpen && "relative z-[60]"
                        )}
                      >
                        {/* Checkbox */}
                        <td className="py-6 px-3 text-center align-middle w-10">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectVendor(v.id)}
                            className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/50 cursor-pointer"
                          />
                        </td>

                        {/* # */}
                        <td className="py-6 px-3 text-center text-gray-500 font-mono text-xs align-middle w-10">{idx + 1}</td>

                        {/* Vendor Name */}
                        <td className="py-6 px-4 text-center align-middle min-w-[200px]">
                          <div className="flex flex-col items-center justify-center">
                            <button
                              type="button"
                              onClick={() => setPortfolioVendor(v)}
                              className="font-bold text-white group-hover:text-amber-300 transition-colors uppercase tracking-tight hover:underline cursor-pointer text-xs"
                            >
                              {v.name}
                            </button>
                            {v.city && (
                              <span className="text-[11px] text-gray-400 block mt-1 font-normal">
                                {v.city}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Industry */}
                        <td className="py-6 px-3 text-center align-middle text-gray-300 whitespace-nowrap text-xs font-medium">
                          {v.industry || 'Manufacturing'}
                        </td>

                        {/* Phone */}
                        <td className="py-6 px-3 font-mono text-gray-300 whitespace-nowrap text-center align-middle text-xs">
                          {v.phone && v.phone !== '-' ? (
                            <a
                              href={`tel:${v.phone}`}
                              className="hover:text-amber-300 hover:underline inline-flex items-center justify-center gap-1"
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
                        <td className="py-6 px-4 font-mono text-gray-400 truncate max-w-[180px] text-center align-middle text-xs">
                          {v.email && v.email !== '-' ? (
                            <span
                              onClick={() => {
                                navigator.clipboard.writeText(v.email);
                                showToast(`Copied email "${v.email}"`);
                              }}
                              className="hover:text-white cursor-pointer inline-flex items-center justify-center gap-1"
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
                        <td className="py-6 px-3 text-center font-bold text-gray-300 whitespace-nowrap align-middle text-xs">
                          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px]">
                            {v.country || 'IN'}
                          </span>
                        </td>

                        {/* Currency - Light Blue Styled */}
                        <td className="py-6 px-3 text-center font-bold text-sky-300 whitespace-nowrap font-mono text-xs align-middle">
                          {v.currency || 'INR'}
                        </td>

                        {/* Status - Clean colored text without pill badge outline */}
                        <td className="py-6 px-3 text-center whitespace-nowrap align-middle">
                          <span className={cn(
                            "font-bold text-xs uppercase tracking-wider",
                            v.status === 'Active' ? "text-amber-400" : "text-gray-400"
                          )}>
                            {v.status || 'Active'}
                          </span>
                        </td>

                        {/* Last Comm */}
                        <td className="py-6 px-3 text-center text-gray-400 text-xs whitespace-nowrap font-mono align-middle">
                          {v.lastComm || 'Recent'}
                        </td>

                        {/* Actions */}
                        {showActionsColumn && (
                          <td className={cn(
                            "py-6 px-4 text-center whitespace-nowrap align-middle sticky right-0 bg-[#0c0d15] group-hover:bg-[#151722] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-10px_0_15px_-3px_rgba(0,0,0,0.5)] transition-colors min-w-[180px]",
                            isMenuOpen ? "z-[60]" : "z-20"
                          )}>
                            <div className="flex items-center justify-center gap-2 text-gray-400 relative">
                            
                            {/* 1. Eye (View Vendor Profile) */}
                            <button
                              type="button"
                              onClick={() => setPortfolioVendor(v)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                              title="View Vendor Portfolio"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* 2. ShieldCheck (View Trust Score) */}
                            <button
                              type="button"
                              onClick={() => showToast(`Vendor "${v.name}" Trust Score: ${v.trust_score || 96}% Tier-1 Verified Supplier`)}
                              className="p-1.5 rounded-lg hover:bg-white/10 hover:text-amber-400 transition-colors cursor-pointer"
                              title="View Trust Score"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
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
                              onClick={(e) => handleToggleActionMenu(e, 'vendor', v.id)}
                              className={cn(
                                "p-1.5 rounded-lg transition-colors cursor-pointer",
                                isMenuOpen ? "bg-amber-400 text-black font-bold" : "hover:bg-white/10 hover:text-white"
                              )}
                              title="More Options"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>

                            {/* ── 13-Action Popover Menu (PDF Page 13) ─────────────── */}
                            {isMenuOpen && actionMenuCoords && createPortal(
                              <>
                                <div
                                  className="fixed inset-0 z-[99990] bg-transparent"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    closeAllActionMenus();
                                  }}
                                />
                                <div
                                  style={{
                                    position: 'fixed',
                                    top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                    bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                    right: `${actionMenuCoords.right}px`,
                                    zIndex: 99999
                                  }}
                                  className="w-64 rounded-2xl bg-[#0c0d15] border border-white/20 shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-gray-400 border-b border-white/[0.08] flex items-center justify-between">
                                    <span>Vendor Actions · {v.name}</span>
                                    <button
                                      type="button"
                                      onClick={closeAllActionMenus}
                                      className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <div className="py-1 max-h-[360px] overflow-y-auto scrollbar-thin">
                                    {/* Action 1: View Vendor Portfolio */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleOpenVendorDrawer(v);
                                        setActiveActionMenuVendorId(null);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-white/[0.06] hover:text-white font-medium transition-colors"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                      <span>View Vendor Portfolio</span>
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
                              </>,
                              document.body
                            )}

                          </div>
                        </td>
                      )}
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
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowPurchaseGraph(prev => !prev)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPurchaseGraph && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Purchases &amp; Expenses Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPurchaseSummary(prev => !prev)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPurchaseSummary && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Purchases &amp; Expenses Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {purchaseMetrics.count} Bills · <strong className="text-white font-bold">{formatINR(purchaseMetrics.totalAmount)}</strong>
              </span>
            </button>
          </div>

          {showPurchaseGraph && (
            <RefrensFinancialGraph
              title="Purchases & Expenses Outflow"
              records={displayPurchases.map(p => ({
                date: p.expense_date || p.expenseDate,
                created_at: p.expense_date || p.expenseDate,
                grand_total: Number(p.amount || p.grand_total || 0),
                paid_amount: Number(p.amountPaid || p.paid_amount || 0),
                status: p.status
              }))}
              type="invoice"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowPurchaseGraph(false)}
              series1Label="Expenditure Billed"
              series2Label="Settled / Paid"
              series1Color="#F59E0B"
              series2Color="#EAB308"
            />
          )}

          {showPurchaseSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-2 md:grid-cols-4 gap-3 shadow-xl">
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Total Expenses</div>
                  <div className="text-base sm:text-lg font-mono font-black text-white mt-1">{formatINR(purchaseMetrics.totalAmount)}</div>
                  <div className="text-[10px] text-amber-400 mt-0.5">All vendor consignments</div>
                </div>
                <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Total Paid</div>
                  <div className="text-base sm:text-lg font-mono font-black text-amber-400 mt-1">{formatINR(purchaseMetrics.totalPaid)}</div>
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

          {/* ── 6.4 Purchases & Expenses Register Table Container ──────────────────── */}
          <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
            
            {/* Top Stats Bar & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <span>
                  Showing <strong className="text-white font-mono font-bold">1 to {filteredPurchases.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayPurchases.length}</strong> Purchase and Expense
                </span>
                {selectedPurchaseIds.size > 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-mono font-bold text-[11px] border border-amber-400/40">
                    {selectedPurchaseIds.size} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Actions Column Toggle */}
                <button
                  type="button"
                  onClick={() => setShowActionsColumn(!showActionsColumn)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer select-none",
                    showActionsColumn
                      ? "bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/10 font-bold"
                      : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
                  )}
                  title={showActionsColumn ? "Hide Actions Sidebar to expand table view" : "Show Actions Sidebar"}
                >
                  {showActionsColumn ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                      <span>Actions Bar</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-gray-400" />
                      <span>Actions Bar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleExportPurchasesCSV}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  title="Download CSV with line items"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>CSV</span>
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
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Expand All Items</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 26-Column Refrens Purchases Table (PDF Page 13) */}
            <div className="overflow-x-auto rounded-2xl border border-white/5 relative">
              <table className="w-full text-left text-xs border-separate border-spacing-0">
                <thead>
                  <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px] whitespace-nowrap">
                    <th className="py-3 px-3 w-10 text-center align-middle">
                      <input
                        type="checkbox"
                        checked={selectedPurchaseIds.size > 0 && selectedPurchaseIds.size === filteredPurchases.length}
                        onChange={toggleSelectAllPurchases}
                        className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/20 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-2 text-center align-middle w-8">#</th>
                    <th className="py-3 px-3 text-center align-middle">Expense Date</th>
                    <th className="py-3 px-3 text-center align-middle" title="Expand Line Items">+</th>
                    <th className="py-3 px-3 text-center align-middle">Bills #</th>
                    <th className="py-3 px-4 text-center align-middle">Vendor</th>
                    <th className="py-3 px-3 text-center align-middle">Amount</th>
                    <th className="py-3 px-3 text-center align-middle">Status</th>
                    <th className="py-3 px-3 text-center align-middle">Sub Total</th>
                    <th className="py-3 px-3 text-center align-middle">Expenditure Amount in INR</th>
                    <th className="py-3 px-3 text-center align-middle">Tags</th>
                    {showActionsColumn && (
                      <th className="py-3 px-3 text-center align-middle sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_16px_rgba(0,0,0,0.6)] w-[170px] min-w-[170px]">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={showActionsColumn ? 12 : 11} className="py-12 text-center text-gray-500 align-middle">
                        <ShoppingBag className="w-10 h-10 mx-auto text-gray-600 mb-2 opacity-50" />
                        <div className="text-sm font-semibold text-gray-400">No purchases or expense bills found</div>
                        <div className="text-xs text-gray-600 mt-1">Try adjusting your filters or record a new expense bill.</div>
                        <button
                          type="button"
                          onClick={handleOpenAddPurchase}
                          className="mt-3 px-3.5 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold hover:bg-amber-400/30 cursor-pointer inline-flex items-center gap-1.5"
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
                            isSelected && "bg-amber-400/[0.06]",
                            activeActionMenuPurchaseId === pb.id && "relative z-[60]"
                          )}>
                            {/* Checkbox */}
                            <td className="py-6 px-3 text-center align-middle w-10">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectPurchase(pb.id)}
                                className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-amber-400/20 cursor-pointer"
                              />
                            </td>

                            {/* # Index */}
                            <td className="py-6 px-2 text-center align-middle text-gray-500 font-mono font-medium text-xs w-8">{idx + 1}</td>

                            {/* Expense Date */}
                            <td className="py-6 px-3 text-center align-middle text-gray-300 font-medium whitespace-nowrap text-xs">{formatDate(pb.expenseDate)}</td>

                            {/* + Expand Toggle */}
                            <td className="py-6 px-3 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => toggleExpandPurchase(pb.id)}
                                className={cn(
                                  "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer mx-auto",
                                  isExpanded ? "bg-amber-400/20 text-amber-300 border border-amber-400/40" : "bg-white/[0.04] text-gray-400 hover:text-white hover:bg-white/10"
                                )}
                                title={isExpanded ? "Collapse items breakdown" : "Expand items breakdown (Men/Women sections)"}
                              >
                                {isExpanded ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                              </button>
                            </td>

                            {/* Bills # (Opens Quick Preview Drawer on Click, matching Quotes/Proforma/Invoices) */}
                            <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setQuickPreviewPurchase(pb)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-xl font-mono font-black text-xs bg-amber-400/10 border border-amber-400/50 text-amber-300 hover:bg-amber-400/20 shadow-sm shadow-amber-400/10 tracking-wider cursor-pointer group/pbnum"
                                title="Click to Open Quick Preview Drawer"
                              >
                                <span>{pb.id || pb.invoiceNumber}</span>
                                <Eye className="w-3.5 h-3.5 opacity-60 group-hover/pbnum:opacity-100 transition-opacity" />
                              </button>
                            </td>

                            {/* Vendor */}
                            <td className="py-6 px-4 text-center align-middle font-bold text-white group-hover:text-amber-300 transition-colors uppercase tracking-tight whitespace-nowrap text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  const vMatch = displayVendors.find(v => v.name.toLowerCase() === pb.vendorName.toLowerCase() || v.id === pb.vendorId);
                                  if (vMatch) handleOpenVendorDrawer(vMatch);
                                  else showToast(`Vendor profile for ${pb.vendorName}`);
                                }}
                                className="underline decoration-dotted decoration-amber-400/80 underline-offset-4 hover:text-amber-300 cursor-pointer inline-block"
                              >
                                {pb.vendorName}
                              </button>
                            </td>

                            {/* Amount */}
                            <td className="py-6 px-3 text-center align-middle font-mono font-black text-white whitespace-nowrap text-xs">
                              {formatINR(pb.amount)}
                            </td>

                            {/* Status (with Due Date Underneath per PDF Page 13) */}
                            <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                              <div className="flex flex-col items-center justify-center gap-0.5">
                                <span className={cn(
                                  "font-bold text-xs uppercase tracking-wider",
                                  pb.status === 'Paid' ? "text-emerald-400" :
                                  pb.isOverdue || pb.status === 'Overdue' ? "text-rose-400" :
                                  pb.status === 'Part Paid' ? "text-blue-400" :
                                  "text-amber-400"
                                )}>
                                  {pb.status}
                                </span>
                                {pb.isOverdue && (
                                  <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">
                                    Overdue
                                  </span>
                                )}
                                {pb.dueDate && pb.dueDate !== '-' && (
                                  <span className="text-[10px] text-gray-400 font-normal">
                                    Due on {formatDate(pb.dueDate)}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Sub Total */}
                            <td className="py-6 px-3 text-center align-middle font-mono text-gray-300 whitespace-nowrap text-xs">
                              {formatINR(pb.subtotal || pb.amount)}
                            </td>

                            {/* Expenditure Amount in INR */}
                            <td className="py-6 px-3 text-center align-middle font-mono font-bold text-white whitespace-nowrap text-xs">
                              {formatINR(pb.amount)}
                            </td>

                            {/* Tags */}
                            <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                {(pb.tags || []).map(t => (
                                  <span key={t} className="px-1.5 py-0.5 rounded text-[10px] bg-white/5 border border-white/10 text-gray-300">
                                    {t}
                                  </span>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => showToast(`Add tags to purchase bill #${pb.id}`)}
                                  className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                                >
                                  + Add Tags
                                </button>
                              </div>
                            </td>

                            {/* ── Sticky Right Action Column (Zero Overlap) ─────────── */}
                            {showActionsColumn && (
                              <td className={cn(
                                "py-6 px-3 text-center align-middle sticky right-0 bg-[#0c0d15] group-hover:bg-[#141522] transition-colors border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_16px_rgba(0,0,0,0.6)] w-[170px] min-w-[170px] whitespace-nowrap",
                                activeActionMenuPurchaseId === pb.id ? "z-[60]" : "z-20"
                              )}>
                                <div className="flex items-center justify-center gap-1 text-gray-400 relative">
                                
                                {/* Quick Preview shortcut */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-white hover:text-amber-300 transition-colors cursor-pointer"
                                  title="Quick Preview (PDF Page 14)"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                {/* Exact A4 Document Preview */}
                                <button
                                  type="button"
                                  onClick={() => setBillDocumentModal(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-blue-400 transition-colors cursor-pointer"
                                  title="Exact Bill Preview"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>

                                {/* Download Purchase Bill PDF */}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadPurchasePdf(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-400 transition-colors cursor-pointer"
                                  title="Download Bill PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>

                                {/* Edit shortcut */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPurchase(pb)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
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
                                    onClick={(e) => handleToggleActionMenu(e, 'purchase', pb.id)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                    title="More Options"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>

                                  {/* 15-Action Popover Menu on ... (PDF Page 15) */}
                                  {activeActionMenuPurchaseId === pb.id && actionMenuCoords && createPortal(
                                      <>
                                        <div
                                          className="fixed inset-0 z-[99990] bg-transparent"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            closeAllActionMenus();
                                          }}
                                        />
                                        <div
                                          style={{
                                            position: 'fixed',
                                            top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                            bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                            right: `${actionMenuCoords.right}px`,
                                            zIndex: 99999
                                          }}
                                          className="w-64 bg-[#141522] border border-white/20 rounded-2xl shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2.5 py-1 border-b border-white/10 flex items-center justify-between">
                                            <span>Bill #{pb.id}</span>
                                            <div className="flex items-center gap-2">
                                              <span className="text-amber-400 font-mono">{formatINR(pb.amount)}</span>
                                              <button
                                                type="button"
                                                onClick={closeAllActionMenus}
                                                className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            </div>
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
                                            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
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
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-amber-300 font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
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
                                              handleOpenSendEmail(pb, 'purchase');
                                            }}
                                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-white font-medium text-xs flex items-center gap-2 cursor-pointer transition-colors"
                                          >
                                            <Mail className="w-3.5 h-3.5 text-sky-400" />
                                            <span>Send Email</span>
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
                                            <Download className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Download</span>
                                          </button>

                                          <div className="my-1 border-t border-white/10" />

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
                                      </div>
                                    </>,
                                    document.body
                                  )}
                                </div>
                              </div>
                            </td>
                          )}
                        </tr>

                        {/* ── 6.5 Expandable Line Items Drawer (Item Grouping Engine) ──── */}
                        {isExpanded && (
                          <tr className="bg-black/40 border-b border-white/10">
                            <td colSpan={showActionsColumn ? 12 : 11} className="p-4 sm:p-5">
                                <div className="space-y-4">
                                  
                                  {/* Drawer Header with Item Count & Groups */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                        <Layers className="w-3.5 h-3.5" />
                                        <span>Grouped Line Items Breakdown</span>
                                      </span>
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold border border-purple-500/30">
                                        {pb.groups.length} Item Groups
                                      </span>
                                    </div>
                                    <div className="text-xs font-mono text-gray-400">
                                      Supplier: <strong className="text-white">{pb.vendorName}</strong> | Invoice: <strong className="text-amber-400">{pb.invoiceNumber}</strong>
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
                Showing <strong className="text-white font-mono font-bold">1 to {filteredPurchases.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayPurchases.length}</strong> Purchase and Expense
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
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0c0d15]/90 backdrop-blur-2xl border border-amber-400/40 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 text-xs animate-in fade-in slide-in-from-bottom-4">
              <span className="font-bold text-white flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                <span>{selectedPurchaseIds.size} Purchase Bills Selected</span>
              </span>

              <div className="h-4 w-px bg-white/20" />

              <button
                type="button"
                onClick={handleExportPurchasesCSV}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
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
                className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 font-bold border border-amber-400/30 flex items-center gap-1.5 transition-colors cursor-pointer"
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
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowPayoutGraph(prev => !prev)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPayoutGraph && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Payout Receipts Outflow Graph</span>
              </div>
              <span className="text-xs text-white/50 font-normal">Analytics Chart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPayoutSummary(prev => !prev)}
              className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 flex items-center justify-between text-left font-black text-sm text-white hover:bg-white/[0.02] transition-colors cursor-pointer select-none shadow-xl"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200",
                  showPayoutSummary && "rotate-180 text-amber-400"
                )}>
                  <ChevronDown className="w-4 h-4" />
                </div>
                <span>Payout Receipt Summary</span>
              </div>
              <span className="text-xs text-white/50 font-normal font-mono">
                {payoutMetrics.totalCount} Vouchers · <strong className="text-white font-bold">{formatINR(payoutMetrics.totalAmount)}</strong>
              </span>
            </button>
          </div>

          {showPayoutGraph && (
            <RefrensFinancialGraph
              title="Payout Receipts Outflow"
              records={displayPayouts.map(p => ({
                date: p.date,
                created_at: p.date,
                amount: Number(p.amount || 0),
                status: p.status
              }))}
              type="payment"
              isOpen={true}
              hideHeader={true}
              onToggle={() => setShowPayoutGraph(false)}
              series1Label="Disbursed Outflow"
              series2Label="Settled Payments"
              series1Color="#F59E0B"
              series2Color="#EAB308"
            />
          )}

          {showPayoutSummary && (
            <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xl animate-in fade-in duration-200">
                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-gray-400">Total Payouts Disbursed</div>
                  <div className="text-base font-black font-mono text-white tracking-tight">{formatINR(payoutMetrics.totalAmount)}</div>
                  <div className="text-[10px] text-gray-400">{payoutMetrics.totalCount} outward vouchers generated</div>
                </div>

                <div className="bg-amber-400/[0.03] border border-amber-400/10 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-amber-400/90 flex items-center justify-between">
                    <span>Settled Payouts</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  </div>
                  <div className="text-base font-black font-mono text-amber-400 tracking-tight">{formatINR(payoutMetrics.settledAmount)}</div>
                  <div className="text-[10px] text-amber-400/70 font-semibold">{payoutMetrics.settledCount} vouchers settled</div>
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

          {/* B. Main Payout Receipts Register Table Container */}
          <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
            {/* Table Header Bar (PDF Page 15 & 16) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white tracking-tight uppercase flex items-center gap-2">
                    <span>Payout Receipts</span>
                    <Eye className="w-3.5 h-3.5 text-amber-400/80 cursor-pointer" title="View options" />
                  </h3>
                  <span className="text-xs text-white/50">·</span>
                  <span className="text-xs text-white/60">
                    Showing <strong className="text-white font-mono font-bold">1 to {filteredPayouts.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayPayouts.length}</strong> Payout Records
                  </span>
                </div>
                {selectedPayoutIds.size > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-400/30">
                    {selectedPayoutIds.size} Selected
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Actions Column Toggle */}
                <button
                  type="button"
                  onClick={() => setShowActionsColumn(!showActionsColumn)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer select-none",
                    showActionsColumn
                      ? "bg-amber-400/20 text-amber-300 border-amber-400/40 shadow-sm shadow-amber-400/10 font-bold"
                      : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
                  )}
                  title={showActionsColumn ? "Hide Actions Sidebar to expand table view" : "Show Actions Sidebar"}
                >
                  {showActionsColumn ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                      <span>Actions Bar</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-gray-400" />
                      <span>Actions Bar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExportPayoutsCSV}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  title="Export Payout Records to CSV"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Table (PDF Page 15 & 16) */}
            <div className="overflow-x-auto rounded-2xl border border-white/5">
              <table className="w-full text-left text-xs border-separate border-spacing-0">
                <thead>
                  <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px] select-none">
                    <th className="py-3 px-3 w-10 text-center align-middle">
                      <input
                        type="checkbox"
                        checked={selectedPayoutIds.size === filteredPayouts.length && filteredPayouts.length > 0}
                        onChange={toggleSelectAllPayouts}
                        className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3 w-10 text-center align-middle">#</th>
                    <th className="py-3 px-3 text-center align-middle cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center justify-center gap-1">
                        <span>Date</span>
                        <ChevronDown className="w-3 h-3 text-amber-400" />
                      </div>
                    </th>
                    <th className="py-3 px-2 text-center align-middle w-12" title="Expand Purchases">+</th>
                    <th className="py-3 px-3 text-center align-middle cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center justify-center gap-1">
                        <span>Receipt No</span>
                        <ArrowUpRight className="w-3 h-3 text-amber-400" />
                      </div>
                    </th>
                    <th className="py-3 px-4 text-center align-middle cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center justify-center gap-1">
                        <span>Vendor / Client</span>
                        <Filter className="w-2.5 h-2.5 text-gray-500" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-center align-middle cursor-pointer hover:text-white transition-colors">
                      <div className="flex items-center justify-center gap-1">
                        <span>Amount</span>
                        <ArrowUpRight className="w-3 h-3 text-amber-400" />
                      </div>
                    </th>
                    <th className="py-3 px-3 text-center align-middle">Type</th>
                    <th className="py-3 px-3 text-center align-middle">Status</th>
                    {showActionsColumn && (
                      <th className="py-3 px-4 text-center align-middle w-[170px] min-w-[170px] max-w-[170px] sticky right-0 bg-[#0c0d15] z-20 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)]">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.04]">
                  {filteredPayouts.length === 0 ? (
                    <tr>
                      <td colSpan={showActionsColumn ? 10 : 9} className="py-12 text-center text-gray-400 align-middle">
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
                              isSelected ? "bg-amber-400/[0.08]" : isExpanded ? "bg-white/[0.03]" : "hover:bg-white/[0.02]",
                              isActionMenuOpen && "relative z-[60]"
                            )}
                          >
                            {/* Checkbox */}
                            <td className="py-6 px-3 text-center align-middle w-10">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectPayout(po.id)}
                                className="rounded border-white/20 bg-white/5 text-amber-400 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                              />
                            </td>

                            {/* # Index */}
                            <td className="py-6 px-3 text-center align-middle text-gray-400 font-mono text-xs w-10">
                              {idx + 1}
                            </td>

                            {/* Date */}
                            <td className="py-6 px-3 text-center align-middle text-gray-300 font-medium whitespace-nowrap text-xs">
                              {po.date}
                            </td>

                            {/* + Expand Purchases Toggle */}
                            <td className="py-6 px-2 text-center align-middle w-12">
                              <button
                                type="button"
                                onClick={() => toggleExpandPayout(po.id)}
                                className={cn(
                                  "w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer mx-auto",
                                  isExpanded
                                    ? "bg-amber-400 text-black font-extrabold shadow-md shadow-amber-400/30"
                                    : "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                                )}
                                title={isExpanded ? "Collapse purchases" : "Expand linked purchases"}
                              >
                                {isExpanded ? '−' : '+'}
                              </button>
                            </td>

                            {/* Receipt No */}
                            <td className="py-6 px-3 text-center align-middle font-mono font-bold text-amber-400 whitespace-nowrap text-xs">
                              <span
                                onClick={() => setQuickPreviewPayout(po)}
                                className="underline decoration-dotted decoration-amber-400/80 underline-offset-4 hover:text-amber-300 cursor-pointer"
                              >
                                {po.receiptNo}
                              </span>
                            </td>

                            {/* Vendor / Client */}
                            <td className="py-6 px-4 text-center align-middle font-bold text-white group-hover:text-amber-300 transition-colors uppercase tracking-tight text-xs">
                              <div className="flex items-center justify-center gap-1.5">
                                <span>{po.vendorName}</span>
                              </div>
                            </td>

                            {/* Amount */}
                            <td className="py-6 px-3 text-center align-middle font-mono font-black text-white text-xs whitespace-nowrap">
                              {formatINR(po.amount)}
                            </td>

                            {/* Type */}
                            <td className="py-6 px-3 text-center align-middle text-xs whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-white/5 text-gray-300 border border-white/10 text-[11px] font-medium">
                                {po.type}
                              </span>
                            </td>

                            {/* Status - Clean colored text without pill badge outline */}
                            <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                              <span className={cn(
                                "font-bold text-xs uppercase tracking-wider",
                                po.status === 'Settled'
                                  ? "text-emerald-400"
                                  : po.status === 'Advance'
                                  ? "text-amber-400"
                                  : "text-rose-400"
                              )}>
                                {po.status}
                              </span>
                            </td>

                            {/* Sticky Dedicated Actions Column (PDF Page 15 & 16) */}
                            {showActionsColumn && (
                              <td className={cn(
                                "py-6 px-3 text-center align-middle whitespace-nowrap w-[170px] min-w-[170px] max-w-[170px] sticky right-0 border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-12px_0_24px_rgba(0,0,0,0.9)] transition-colors",
                                isActionMenuOpen ? "z-[60]" : "z-20",
                                isSelected ? "bg-[#252014] group-hover:bg-[#2d2818]" : "bg-[#0c0d15] group-hover:bg-[#161824]"
                              )}>
                                <div className="flex items-center justify-center gap-1 relative">
                                {/* Shortcut 1: Quick Preview (Eye) */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                  title="Quick Preview"
                                >
                                  <Eye className="w-3.5 h-3.5 text-amber-400" />
                                </button>

                                {/* Shortcut 2: Open Full Document (ExternalLink) */}
                                <button
                                  type="button"
                                  onClick={() => setQuickPreviewPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                  title="Open Voucher"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                                </button>

                                {/* Shortcut 3: Edit (Edit2) */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPayout(po)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-400 transition-colors cursor-pointer"
                                  title="Edit Payout"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                {/* Shortcut 4: More (3-Dots Popover matching PDF Page 16) */}
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleActionMenu(e, 'payout', po.id)}
                                  className={cn(
                                    "p-1.5 rounded-lg transition-colors cursor-pointer",
                                    activeActionMenuPayoutId === po.id ? "bg-amber-400/20 text-amber-300" : "hover:bg-white/10 text-gray-400 hover:text-white"
                                  )}
                                  title="More actions"
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>

                                {/* 9-Action Popover Menu (PDF Page 16) */}
                                {activeActionMenuPayoutId === po.id && actionMenuCoords && createPortal(
                                    <>
                                      <div
                                        className="fixed inset-0 z-[99990] bg-transparent"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          closeAllActionMenus();
                                        }}
                                      />
                                      <div
                                        style={{
                                          position: 'fixed',
                                          top: actionMenuCoords.openUp ? 'auto' : `${actionMenuCoords.top}px`,
                                          bottom: actionMenuCoords.openUp ? `${actionMenuCoords.bottom}px` : 'auto',
                                          right: `${actionMenuCoords.right}px`,
                                          zIndex: 99999
                                        }}
                                        className="w-56 bg-[#141522] border border-white/20 rounded-2xl shadow-2xl p-1.5 text-left animate-in fade-in zoom-in-95 divide-y divide-white/[0.06]"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2.5 py-1 border-b border-white/10 flex items-center justify-between">
                                          <span>Payout #{po.receiptNo || po.id}</span>
                                          <div className="flex items-center gap-2">
                                            <span className="text-amber-400 font-mono">{formatINR(po.amount)}</span>
                                            <button
                                              type="button"
                                              onClick={closeAllActionMenus}
                                              className="text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
                                            >
                                              <X className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </div>

                                        {/* Block 1: View / Open / Edit */}
                                        <div className="py-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              closeAllActionMenus();
                                              setQuickPreviewPayout(po);
                                            }}
                                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                          >
                                            <Eye className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Quick Preview</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              closeAllActionMenus();
                                              setQuickPreviewPayout(po);
                                            }}
                                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                          >
                                            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Open</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              closeAllActionMenus();
                                              handleOpenEditPayout(po);
                                            }}
                                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                          >
                                            <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Edit</span>
                                          </button>
                                        </div>

                                        {/* Block 2: Download */}
                                        <div className="py-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              closeAllActionMenus();
                                              showToast(`Downloading Payout Receipt PDF for #${po.receiptNo}...`);
                                            }}
                                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
                                          >
                                            <Download className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Download</span>
                                          </button>
                                        </div>

                                        {/* Block 3: Statements */}
                                        <div className="py-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              closeAllActionMenus();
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
                                              closeAllActionMenus();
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
                                              closeAllActionMenus();
                                              handleDeletePayout(po);
                                            }}
                                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-left text-xs font-semibold text-rose-400 flex items-center gap-2 transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Delete</span>
                                          </button>
                                        </div>
                                      </div>
                                    </>,
                                    document.body
                                  )}
                              </div>
                            </td>
                          )}
                        </tr>

                        {/* ── Expandable Linked Purchases Drawer (PDF Page 15) ── */}
                        {isExpanded && (
                          <tr className="bg-[#08090f]/90 border-y border-amber-400/20">
                            <td colSpan={showActionsColumn ? 10 : 9} className="p-4 sm:p-5">
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <Layers className="w-4 h-4 text-amber-400" />
                                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                                        Linked Purchases &amp; Invoices
                                      </span>
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                                        Receipt #{po.receiptNo}
                                      </span>
                                    </div>
                                    <div className="text-xs font-mono text-gray-400">
                                      Disbursed: <strong className="text-amber-400">{formatINR(po.amount)}</strong> via {po.paymentMode} ({po.referenceNo})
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
                                              <td className="py-2.5 px-3 font-mono font-bold text-amber-400">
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
                                              <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400">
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
                Showing <strong className="text-white font-mono font-bold">1 to {filteredPayouts.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{displayPayouts.length}</strong> Payout Records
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
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#0c0d15] border border-amber-400/50 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-400 text-black font-black text-xs flex items-center justify-center font-mono">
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
                <Download className="w-3.5 h-3.5 text-amber-400" />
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

      {/* ── 7. Regular Expenses (Canvasser Petrol / Food / Other Logs & Trends) ─ */}
      {activeTab === 'regular_expenses' && (
        <RegularExpensesPanel
          expenses={regularExpenses}
          invoices={invoices}
          onRefresh={() => loadAllFinancialData(true)}
          currentUser={currentUser}
          showToast={showToast}
          formatINR={formatINR}
          hideSummaryCards={true}
        />
      )}

      {/* ── 8. Virtual Inventory & Digital Stock Ledger ────────────────────────── */}
      {activeTab === 'inventory' && (
        <InventoryPanel
          items={inventoryItems}
          onRefresh={() => loadAllFinancialData(true)}
          showToast={showToast}
          formatINR={formatINR}
          showActionsColumn={showActionsColumn}
          setShowActionsColumn={setShowActionsColumn}
          hideSummaryCards={true}
        />
      )}

      </div> {/* ── End C. Main Right Content Canvas Area ── */}

      {/* ── 5. Payment Recording Modal ───────────────────────────────────────── */}
      {payModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setPayModalOpen(false)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-md md:max-w-3xl md:h-[640px] md:max-h-[88vh] w-full shadow-2xl flex flex-col my-auto relative z-10 transition-all overflow-hidden ui-modal-enter"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-extrabold">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight">
                    {editingPayment ? `Edit Payment Receipt #${editingPayment.id}` : 'Record Payment Receipt'}
                  </h3>
                  <p className="text-xs text-gray-400">
                    {selectedInvoiceForPay ? `Mapped to Invoice: ${selectedInvoiceForPay.id}` : 'Officially mapped to Tax Invoices for balance reconciliation'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPayModalOpen(false);
                  setEditingPayment(null);
                }}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 py-3 pr-1 space-y-4 custom-scrollbar">
              {/* If no invoice pre-selected, provide selector */}
              {!selectedInvoiceForPay ? (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                  Select Tax or Proforma Invoice to Issue Receipt <span className="text-rose-400">*</span>
                </label>
                <AestheticSelect
                  value=""
                  onChange={(val) => {
                    const found = [...(invoices || []), ...(proformaInvoices || [])].find(inv => String(inv.id) === String(val));
                    if (found) {
                      setSelectedInvoiceForPay(found);
                      const bal = found.outstanding_balance !== undefined ? found.outstanding_balance : found.grand_total;
                      setPayAmount(String(bal > 0 ? bal : ''));
                      setPayError(null);
                    }
                  }}
                  options={[
                    ...invoiceOptions,
                    ...(proformaInvoices || []).map(p => ({
                      value: p.id,
                      label: `[Proforma] ${p.id} · ${p.school_name || 'Client'} · ${formatINR(p.grand_total || 0)}`
                    }))
                  ]}
                  searchable
                  size="sm"
                  buttonClassName="bg-white/5 border-white/10 hover:border-emerald-400 py-2 text-xs text-white"
                  placeholder={`Choose from ${invoiceOptions.length} tax + ${(proformaInvoices || []).length} proforma invoices...`}
                />
              </div>
            ) : (
              <div className="bg-white/[0.02] border border-white/10 p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Billed To Client</div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedInvoiceForPay(null);
                      setPayAmount('');
                    }}
                    className="text-[10px] text-amber-400 hover:text-amber-300 font-bold hover:underline cursor-pointer"
                  >
                    Change Invoice
                  </button>
                </div>
                <div className="text-sm font-bold text-white">{selectedInvoiceForPay.school_name}</div>
                {(() => {
                  const totalAmt = Number(selectedInvoiceForPay.grand_total || 0);
                  const paidSoFar = Number(selectedInvoiceForPay.paid_amount || 0);
                  const outAmt = Math.max(0, Number(selectedInvoiceForPay.outstanding_balance ?? (totalAmt - paidSoFar)));
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs font-mono">
                      <span className="text-gray-400">Total: {formatINR(totalAmt)}</span>
                      <span className="text-emerald-300 font-semibold">Paid / Advance: {formatINR(paidSoFar)}</span>
                      <span className="text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                        Outstanding: {formatINR(outAmt)}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Payment Category: Invoice Settlement vs Advance Paid */}
            <div className="flex items-center justify-between gap-3 bg-white/[0.02] border border-white/10 rounded-xl px-3.5 py-2.5">
              <div>
                <div className="text-[11px] font-bold text-white">Payment Type</div>
                <div className="text-[10px] text-gray-400">Mark as Advance Paid to track advance in Payment Receipts &amp; Tax Invoice conversion</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPayIsAdvance(false)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer",
                    !payIsAdvance
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                  )}
                >
                  Invoice Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPayIsAdvance(true)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer",
                    payIsAdvance
                      ? "bg-amber-400/20 text-amber-300 border-amber-400/40"
                      : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                  )}
                >
                  Advance Paid
                </button>
              </div>
            </div>

            {payError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold uppercase text-gray-400">Amount (₹) <span className="text-rose-400">*</span></label>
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
                    max={!editingPayment && selectedInvoiceForPay && Number(selectedInvoiceForPay.outstanding_balance) > 0 ? selectedInvoiceForPay.outstanding_balance : undefined}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono font-bold text-xs focus:outline-none focus:border-emerald-400"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Receipt Date <span className="text-rose-400">*</span></label>
                  <AestheticDatePicker
                    value={payDate}
                    onChange={(val) => setPayDate(val)}
                    placeholder="Pick receipt date..."
                    allowClear={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Payment Mode</label>
                  <AestheticSelect
                    value={payMode}
                    onChange={setPayMode}
                    options={PAY_MODE_OPTIONS}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-emerald-400 py-2 text-xs text-white"
                    placeholder="Select mode..."
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Payment Status</label>
                  <AestheticSelect
                    value={payStatus}
                    onChange={setPayStatus}
                    options={[
                      { value: 'Completed', label: 'Completed' },
                      { value: 'Reconciled', label: 'Reconciled' },
                      { value: 'Pending Verification', label: 'Pending Verification' },
                      { value: 'Payment To Be Made', label: 'Payment To Be Made' },
                      { value: 'Pending Clearance', label: 'Pending Clearance' },
                      { value: 'Cancelled', label: 'Cancelled' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-emerald-400 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">TDS Deducted (₹)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0.00"
                    value={payTds}
                    onChange={(e) => setPayTds(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Transaction Ref / Cheque #</label>
                  <input
                    type="text"
                    placeholder="e.g. UTR192830192 / CHQ-1029"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Notes / Remarks</label>
                  <input
                    type="text"
                    placeholder="Payment receipt remarks..."
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setPayModalOpen(false);
                    setEditingPayment(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting || (!selectedInvoiceForPay && !editingPayment)}
                  className="px-5 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-amber-400/20 active:scale-95 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {paySubmitting ? <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{editingPayment ? 'Save Changes' : 'Generate Receipt'}</span>
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── 5B. Payment Receipt View & Print Modal ────────────────────────────── */}
      {viewingReceipt && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setViewingReceipt(null)}
        >
          <div
            className="bg-[#0e1017]/95 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 max-w-lg md:max-w-2xl w-full shadow-2xl space-y-6 my-auto relative z-10 transition-all ui-modal-enter"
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

              {/* Amount Highlight & Linked Balance */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent border border-emerald-500/20 flex flex-col items-start gap-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-black text-emerald-400/80 tracking-wider">
                    {(viewingReceipt.is_advance || viewingReceipt.payment_type === 'Advance Paid') ? 'Advance Amount Received' : 'Amount Received'}
                  </span>
                  {(viewingReceipt.is_advance || viewingReceipt.payment_type === 'Advance Paid') && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40">
                      Advance Paid
                    </span>
                  )}
                </div>
                <span className="text-2xl font-black text-white font-mono tracking-tight">
                  {formatINR(viewingReceipt.amount)}
                </span>
                <span className="text-[11px] text-white/70 italic capitalize">
                  {numberToWordsIndian(viewingReceipt.amount)}
                </span>
              </div>

              {(() => {
                const linkedDoc = (invoices || []).find(inv => inv.id === viewingReceipt.invoice_id)
                  || (proformaInvoices || []).find(pf => pf.id === viewingReceipt.invoice_id)
                  || null;
                if (!linkedDoc) return null;
                const remBal = Math.max(0, Number(linkedDoc.outstanding_balance ?? (Number(linkedDoc.grand_total || 0) - Number(linkedDoc.paid_amount || 0))));
                return (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-mono">
                    <div>
                      <span className="text-[10px] uppercase text-white/40 font-sans font-bold block">Invoice Total</span>
                      <span className="text-white font-bold">{formatINR(linkedDoc.grand_total || 0)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase text-white/40 font-sans font-bold block">Remaining Balance</span>
                      <span className={remBal > 0 ? "text-rose-400 font-black" : "text-emerald-400 font-black"}>
                        {formatINR(remBal)}
                      </span>
                    </div>
                  </div>
                );
              })()}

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
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            className="bg-[#0c0d15]/95 border border-rose-500/25 rounded-2xl p-4 sm:p-5 max-w-sm w-full shadow-2xl space-y-3.5 my-auto relative z-10 transition-all ui-modal-enter"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-rose-500/15 text-rose-400 rounded-xl border border-rose-500/30 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Delete Document</h3>
                <p className="text-xs text-rose-400 font-mono font-bold">{itemToDelete.id}</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Permanently delete <span className="font-bold text-white">{itemToDelete.name || itemToDelete.id}</span>?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-3.5 py-1.5 bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-500/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deleting ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Bulk Delete In-App Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!bulkDeleteTarget}
        title="Delete Selected Items"
        message={bulkDeleteTarget ? `Permanently delete ${bulkDeleteTarget.count} selected ${bulkDeleteTarget.label}?` : ''}
        confirmText="Delete Selected"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={executeBulkDelete}
        onCancel={() => setBulkDeleteTarget(null)}
      />

      {/* Client Delete In-App Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deletingClientTarget}
        title="Remove Client"
        message={deletingClientTarget ? `Remove "${deletingClientTarget.name}" from CRM directory?` : ''}
        confirmText="Remove"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={executeDeleteClient}
        onCancel={() => setDeletingClientTarget(null)}
      />

      {/* ── 7. Separate Document Creation/Viewer Modals ──────────────────────── */}
      {docModalOpen && (docModalType === 'quote' || docModalType === 'quotes' || docModalType === 'quotation') && (
        <QuotationModal
          key={`quote-modal-${docModalMode}-${selectedDoc?.id || 'new'}`}
          isOpen={docModalOpen}
          onClose={() => {
            setDocModalOpen(false);
            setSelectedDoc(null);
          }}
          documentData={selectedDoc}
          mode={docModalMode}
          currentUser={currentUser}
          onSaveSuccess={() => loadAllFinancialData(true)}
          onOpenPaymentModal={(docArg) => {
            setDocModalOpen(false);
            setSelectedDoc(null);
            handleOpenPayModal(docArg || selectedDoc);
          }}
        />
      )}
      {docModalOpen && (docModalType === 'proforma' || docModalType === 'proforma_invoice') && (
        <ProformaModal
          key={`proforma-modal-${docModalMode}-${selectedDoc?.id || 'new'}`}
          isOpen={docModalOpen}
          onClose={() => {
            setDocModalOpen(false);
            setSelectedDoc(null);
          }}
          documentData={selectedDoc}
          mode={docModalMode}
          currentUser={currentUser}
          onSaveSuccess={() => loadAllFinancialData(true)}
          onOpenPaymentModal={(docArg) => {
            setDocModalOpen(false);
            setSelectedDoc(null);
            handleOpenPayModal(docArg || selectedDoc);
          }}
        />
      )}
      {docModalOpen && docModalType !== 'quote' && docModalType !== 'quotes' && docModalType !== 'quotation' && docModalType !== 'proforma' && docModalType !== 'proforma_invoice' && (
        <TaxInvoiceModal
          key={`invoice-modal-${docModalMode}-${selectedDoc?.id || 'new'}`}
          isOpen={docModalOpen}
          onClose={() => {
            setDocModalOpen(false);
            setSelectedDoc(null);
          }}
          documentData={selectedDoc}
          mode={docModalMode}
          currentUser={currentUser}
          onSaveSuccess={() => loadAllFinancialData(true)}
          onOpenPaymentModal={(docArg) => {
            setDocModalOpen(false);
            setSelectedDoc(null);
            handleOpenPayModal(docArg || selectedDoc);
          }}
        />
      )}

      {/* ── Institutional School Portfolio Modal ── */}
      {portfolioSchool && (
        <SchoolPortfolioModal
          isOpen={Boolean(portfolioSchool)}
          onClose={() => setPortfolioSchool(null)}
          schoolId={portfolioSchool.id}
          schoolName={portfolioSchool.school_name}
        />
      )}

      {/* ── Vendor & Supplier Portfolio Modal ── */}
      {portfolioVendor && (
        <VendorPortfolioModal
          isOpen={Boolean(portfolioVendor)}
          onClose={() => setPortfolioVendor(null)}
          vendor={portfolioVendor}
          purchases={displayPurchases}
          payouts={displayPayouts}
          onOpenEditVendor={handleOpenEditVendor}
          onOpenAddPurchase={(v) => {
            handleOpenAddPurchase();
            if (v) {
              setPurchaseFormData(prev => ({
                ...prev,
                vendor_name: v.name,
                vendor_id: v.id
              }));
            }
          }}
          onViewPurchase={(p) => setQuickPreviewPurchase(p)}
          onViewPayout={(po) => setQuickPreviewPayout(po)}
        />
      )}

      {/* ── 8. Bulk Actions Floating Bar (Across all 7 Sections) ── */}
      {((activeTab === 'quotes' && selectedQuoteIds.size > 0) ||
        (activeTab === 'proforma' && selectedProformaIds.size > 0) ||
        (activeTab === 'invoices' && selectedInvoiceIds.size > 0) ||
        (activeTab === 'payments' && selectedPaymentIds.size > 0) ||
        (activeTab === 'vendors' && selectedVendorIds.size > 0) ||
        (activeTab === 'purchases' && selectedPurchaseIds.size > 0) ||
        (activeTab === 'payouts' && selectedPayoutIds.size > 0)) && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[999] bg-[#0c0d15] border border-amber-400/50 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-5">
          <div className="flex items-center gap-2">
            <span className={cn(
              "w-6 h-6 rounded-full text-black font-black text-xs flex items-center justify-center font-mono",
              activeTab === 'proforma' ? "bg-purple-400" :
              activeTab === 'invoices' ? "bg-blue-400" :
              activeTab === 'payments' ? "bg-emerald-400" :
              activeTab === 'vendors' ? "bg-amber-400" :
              activeTab === 'purchases' ? "bg-amber-400" :
              activeTab === 'payouts' ? "bg-amber-400" : "bg-amber-400"
            )}>
              {activeTab === 'proforma' ? selectedProformaIds.size :
               activeTab === 'invoices' ? selectedInvoiceIds.size :
               activeTab === 'payments' ? selectedPaymentIds.size :
               activeTab === 'vendors' ? selectedVendorIds.size :
               activeTab === 'purchases' ? selectedPurchaseIds.size :
               activeTab === 'payouts' ? selectedPayoutIds.size : selectedQuoteIds.size}
            </span>
            <span className="text-xs font-bold text-white">
              {activeTab === 'proforma' ? 'Proforma Selected' :
               activeTab === 'invoices' ? 'Invoices Selected' :
               activeTab === 'payments' ? 'Receipts Selected' :
               activeTab === 'vendors' ? 'Vendors Selected' :
               activeTab === 'purchases' ? 'Expenses Selected' :
               activeTab === 'payouts' ? 'Payouts Selected' : 'Quotations Selected'}
            </span>
          </div>

          <div className="h-4 w-px bg-white/20" />

          <button
            type="button"
            onClick={() => {
              const count = activeTab === 'proforma' ? selectedProformaIds.size :
                activeTab === 'invoices' ? selectedInvoiceIds.size :
                activeTab === 'payments' ? selectedPaymentIds.size :
                activeTab === 'vendors' ? selectedVendorIds.size :
                activeTab === 'purchases' ? selectedPurchaseIds.size :
                activeTab === 'payouts' ? selectedPayoutIds.size : selectedQuoteIds.size;
              const name = activeTab;
              showToast(`Exported ${count} ${name} records to CSV.`);
            }}
            className="text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleBulkDelete}
            className="text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Delete all selected records permanently"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Selected</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedQuoteIds(new Set());
              setSelectedProformaIds(new Set());
              setSelectedInvoiceIds(new Set());
              setSelectedPaymentIds(new Set());
              setSelectedVendorIds(new Set());
              setSelectedPurchaseIds(new Set());
              setSelectedPayoutIds(new Set());
            }}
            className="text-xs font-bold text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer ml-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* ── 9. Refrens Quick Preview Slide-Over Drawer (PDF Pages 5, 7, 9) ───── */}
      {quickPreviewQuote && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setQuickPreviewQuote(null)}
          />

          {/* Slide-over panel (Unified with Bills Side Preview) */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="relative w-full max-w-4xl bg-[#0e1018] border-l border-white/10 shadow-2xl flex flex-col z-10 overflow-hidden"
          >
            {/* Top Bar matching Quick Preview Bills */}
            <div className="px-6 py-4 bg-[#141522] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-bold text-base text-white truncate">#{quickPreviewQuote.id}</span>
                <span className={cn(
                  "px-2.5 py-0.5 rounded-full text-xs font-bold border shrink-0",
                  (quickPreviewQuote.status || '').toLowerCase().includes('paid') || (quickPreviewQuote.status || '').toLowerCase().includes('accept')
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" :
                  (quickPreviewQuote.status || '').toLowerCase().includes('overdue')
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/30" :
                  "bg-blue-500/20 text-blue-300 border-blue-500/30"
                )}>
                  {quickPreviewQuote.status || 'Active'}
                </span>
              </div>

              {/* Action Buttons: Open, Duplicate, Export PDF, Edit, Close */}
              <div className="flex items-center gap-1.5 text-xs text-gray-300 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const q = quickPreviewQuote;
                    const docType = quickPreviewDocType;
                    setQuickPreviewQuote(null);
                    handleViewDoc(q, docType);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Open exact A4 document preview"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                  <span>Open</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleDuplicateDoc(quickPreviewQuote, quickPreviewDocType);
                    setQuickPreviewQuote(null);
                    showToast(`Document duplicated as next sequence number.`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Duplicate document"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Duplicate</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadSalesDocPdf(quickPreviewQuote, quickPreviewDocType)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Download PDF"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const q = quickPreviewQuote;
                    const docType = quickPreviewDocType;
                    setQuickPreviewQuote(null);
                    handleEditDoc(q, docType);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Edit document"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Edit</span>
                </button>

                <div className="h-4 w-px bg-white/20 mx-1" />

                <button
                  type="button"
                  onClick={() => setQuickPreviewQuote(null)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  title="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Document Body (Clean Bills-style Dark Layout) */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-[#0c0d15] text-white">
              {/* Top Banner: Doc Title + Metadata Card */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-black tracking-tight text-white">
                      {quickPreviewDocType === 'proforma' ? 'Proforma Invoice' : quickPreviewDocType === 'invoice' ? 'Tax Invoice' : 'Quotation'}
                    </h2>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {quickPreviewDocType === 'proforma' ? 'Preliminary Commercial Proforma Statement' :
                     quickPreviewDocType === 'invoice' ? 'Official GST Tax Invoice Statement' :
                     'Client Quotation & Institutional Proposal'}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {quickPreviewDocType === 'quote' && (
                      <button
                        type="button"
                        onClick={() => {
                          const q = quickPreviewQuote;
                          setQuickPreviewQuote(null);
                          handleConvertToInvoice(q, 'quote');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Convert to Invoice</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {quickPreviewDocType === 'proforma' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const p = quickPreviewQuote;
                            setQuickPreviewQuote(null);
                            handleConvertToInvoice(p, 'proforma');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Convert to Invoice</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const p = quickPreviewQuote;
                            setQuickPreviewQuote(null);
                            handleOpenPayModal(p);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-black text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>Record Payment</span>
                        </button>
                      </>
                    )}
                    {quickPreviewDocType === 'invoice' && (
                      <button
                        type="button"
                        onClick={() => {
                          const inv = quickPreviewQuote;
                          setQuickPreviewQuote(null);
                          handleOpenPayModal(inv);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Record Payment</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Key Details Card */}
                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3.5 text-xs font-mono space-y-1.5 min-w-[240px]">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-400">{quickPreviewDocType === 'quote' ? 'Quotation No:' : 'Invoice No:'}</span>
                    <strong className="text-white font-bold">{quickPreviewQuote.id}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-400">Date:</span>
                    <strong className="text-gray-200">{formatDate(quickPreviewQuote.doc_date || quickPreviewQuote.created_at || quickPreviewQuote.date)}</strong>
                  </div>
                  {(quickPreviewQuote.due_date || quickPreviewQuote.valid_till) && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-gray-400">{quickPreviewDocType === 'quote' ? 'Valid Till:' : 'Due Date:'}</span>
                      <strong className="text-amber-400">{formatDate(quickPreviewQuote.due_date || quickPreviewQuote.valid_till)}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Side-by-Side Cards: From vs To */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    {quickPreviewDocType === 'quote' ? 'Quotation From' : 'Billed By'}
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight">MURUGAN ENTERPRISES</div>
                  <div className="text-xs text-white/75 leading-relaxed font-sans">
                    36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,<br />
                    Tamil Nadu, India - 627412
                  </div>
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1 space-y-0.5">
                    <div>GSTIN: 33KRQPS6169P1ZE</div>
                    <div>PAN: KRQPS6169P</div>
                    <div>Phone: +91 90252 68869</div>
                  </div>
                </div>

                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    {quickPreviewDocType === 'quote' ? 'Quotation For' : 'Billed To'}
                  </div>
                  <div className="text-sm font-bold text-white uppercase tracking-tight">{quickPreviewQuote.school_name}</div>
                  {quickPreviewQuote.address && (
                    <div className="text-xs text-white/75 leading-relaxed whitespace-pre-line">{quickPreviewQuote.address}</div>
                  )}
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1 space-y-0.5">
                    <div>District: {quickPreviewQuote.district || 'Tamil Nadu'}</div>
                    {quickPreviewQuote.contact_person && <div>Contact: {quickPreviewQuote.contact_person}</div>}
                    {quickPreviewQuote.phone && <div>Phone: {quickPreviewQuote.phone}</div>}
                  </div>
                </div>
              </div>

              {/* Place of Supply Line */}
              <div className="flex flex-wrap items-center justify-between text-xs font-mono text-gray-400 bg-white/[0.02] border border-white/5 px-4 py-2 rounded-xl">
                <div>Country of Supply: <strong className="text-white">India</strong></div>
                <div>Place of Supply: <strong className="text-white">{quickPreviewQuote.place_of_supply || quickPreviewQuote.district || 'Tamil Nadu (33)'}</strong></div>
              </div>

              {/* Items Table */}
              <div className="border border-amber-400/20 rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-amber-500/10 px-4 py-2 border-b border-amber-400/25 flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-widest text-amber-300">Line Items</span>
                  <span className="text-[11px] font-mono text-amber-200/80">{parseQuoteItems(quickPreviewQuote.items).length} Items</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.02] text-gray-400 uppercase text-[10px] font-mono border-b border-white/10">
                      <tr>
                        <th className="py-2.5 px-3 w-8 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[160px]">Item</th>
                        <th className="py-2.5 px-3 text-center">Size</th>
                        <th className="py-2.5 px-3 text-center">GST</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {parseQuoteItems(quickPreviewQuote.items).map((it, idx) => {
                        const qty = Number(it.qty ?? it.quantity) || 0;
                        const rate = Number(it.rate ?? it.unit_rate) || 0;
                        const gst = Number(it.gstRate ?? it.gst_rate ?? 5);
                        const amt = Number(it.amount ?? qty * rate);
                        const tot = Number(it.total ?? amt * (1 + gst / 100));
                        return (
                          <tr key={it.id || idx} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 px-3 text-center text-gray-500 font-mono">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-semibold text-white">
                              {it.description || it.name || it.item_name}
                              {(it.hsnSac || it.hsn) && <span className="text-[10px] text-gray-400 font-mono ml-1.5">(HSN: {it.hsnSac || it.hsn})</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center text-gray-300 font-mono">{it.size || '-'}</td>
                            <td className="py-2.5 px-3 text-center text-amber-400 font-mono">{gst}%</td>
                            <td className="py-2.5 px-3 text-right font-mono text-white font-bold">{qty} {it.unit || 'PRS'}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-gray-300">{formatINR(rate)}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-gray-200">{formatINR(amt)}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-white">{formatINR(tot)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Overall Totals Card matching Bills */}
              <div className="flex justify-end pt-2">
                <div className="w-full sm:w-80 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Amount:</span>
                    <strong className="text-white font-bold">{formatINR(quickPreviewQuote.subtotal ?? quickPreviewQuote.grand_total)}</strong>
                  </div>
                  {Number(quickPreviewQuote.discount_amount || 0) > 0 && (
                    <div className="flex items-center justify-between text-emerald-400">
                      <span>Discounts:</span>
                      <strong>-{formatINR(quickPreviewQuote.discount_amount)}</strong>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">GST / Tax:</span>
                    <strong className="text-amber-300 font-bold">
                      {formatINR(Number(quickPreviewQuote.cgst_amount || 0) + Number(quickPreviewQuote.sgst_amount || 0) + Number(quickPreviewQuote.igst_amount || 0))}
                    </strong>
                  </div>
                  <div className="h-px bg-white/10 my-1" />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white font-bold">Total (INR):</span>
                    <strong className="text-base text-amber-400 font-black">{formatINR(quickPreviewQuote.grand_total)}</strong>
                  </div>
                </div>
              </div>

              {/* Linked Payment Records & Advance Receipts (for Proforma & Tax Invoice) */}
              {(quickPreviewDocType === 'proforma' || quickPreviewDocType === 'invoice') && (() => {
                const docId = quickPreviewQuote.id;
                const linkedProfId = quickPreviewQuote.proforma_id;
                const linkedReceipts = (payments || []).filter(pmt =>
                  String(pmt.invoice_id) === String(docId) ||
                  (linkedProfId && String(pmt.invoice_id) === String(linkedProfId))
                );
                const docTotal = Number(quickPreviewQuote.grand_total || 0);
                const paidVal = Number(quickPreviewQuote.paid_amount ?? linkedReceipts.reduce((s, r) => s + Number(r.amount || 0), 0));
                const pct = docTotal > 0 ? Math.min(100, Math.round((paidVal / docTotal) * 100)) : 0;
                const isFully = docTotal > 0 && paidVal >= docTotal;
                const isPart = paidVal > 0 && !isFully;

                return (
                  <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-extrabold text-white">Invoice Payment Records</span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                          isFully ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                          isPart ? "bg-amber-500/15 text-amber-300 border-amber-500/30" :
                          "bg-white/5 text-gray-400 border-white/10"
                        )}>
                          {isFully ? 'Paid' : isPart ? 'Part Paid' : 'Unpaid'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const target = quickPreviewQuote;
                          setQuickPreviewQuote(null);
                          handleOpenPayModal(target);
                        }}
                        className="px-3 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Record Payment</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-gray-300">Paid / Advance: <strong className="text-emerald-400">{formatINR(paidVal)}</strong></span>
                        <span className="text-gray-400">Balance: <strong className={Math.max(0, docTotal - paidVal) > 0 ? "text-rose-400" : "text-emerald-400"}>{formatINR(Math.max(0, docTotal - paidVal))}</strong></span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    {linkedReceipts.length === 0 ? (
                      <div className="text-xs text-gray-500 py-2">No payment receipts recorded yet.</div>
                    ) : (
                      <div className="space-y-2 pt-1">
                        {linkedReceipts.map(r => (
                          <div key={r.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-white">{formatINR(r.amount)}</span>
                                {(r.is_advance || r.payment_type === 'Advance Paid') && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[9px] font-bold uppercase">
                                    Advance Paid
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-400 mt-0.5">
                                {formatDate(r.recorded_at || r.date)} · {r.payment_method || r.mode || 'Transfer'} · #{r.id}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewingReceipt(r)}
                              className="text-[11px] font-bold text-amber-300 hover:text-amber-200 hover:underline cursor-pointer shrink-0"
                            >
                              View Receipt
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 8. View Client Slide-Over Drawer (PDF Pages 2-4, Refrens CRM Suite) ── */}
      {viewClientDrawerData && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setClientModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-xl md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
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
            <form onSubmit={handleSaveClient} className="space-y-4 overflow-y-auto flex-1 pr-1 custom-scrollbar">
              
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
                  <AestheticSelect
                    value={clientFormData.industry}
                    onChange={(val) => setClientFormData({ ...clientFormData, industry: val })}
                    options={[
                      { value: 'Education', label: 'Education' },
                      { value: 'Footwear', label: 'Footwear & Retail' },
                      { value: 'Uniforms', label: 'Uniforms & Apparel' },
                      { value: 'Government', label: 'Government / Public' },
                      { value: 'Other', label: 'Other' }
                    ]}
                    size="sm"
                    buttonClassName="bg-[#141620] border-white/10 hover:border-amber-400/60 py-2 text-xs text-white"
                  />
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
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
                    const p = quickPreviewPurchase;
                    setQuickPreviewPurchase(null);
                    setBillDocumentModal(p);
                  }}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Open exact A4 document preview"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                  <span>Open</span>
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
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Duplicate</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadPurchasePdf(quickPreviewPurchase)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Download Bill PDF"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download PDF</span>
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
                    <strong className="text-gray-200">{formatDate(quickPreviewPurchase.expenseDate)}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Due Date:</span>
                    <strong className="text-amber-400">{formatDate(quickPreviewPurchase.dueDate)}</strong>
                  </div>
                </div>
              </div>

              {/* Side-by-Side Golden Yellow Cards: Billed By vs Billed To */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Billed By (Supplier) */}
                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    Billed By
                  </div>
                  <div className="text-sm font-bold text-white uppercase tracking-tight">
                    {quickPreviewPurchase.vendorName}
                  </div>
                  <div className="text-xs text-white/75 leading-relaxed font-sans">
                    28/349 A Bindaganj Near Gudri Mansoor Khan<br />
                    Agra, Uttar Pradesh - 282003,<br />
                    Uttar Pradesh, India - 282003
                  </div>
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1">
                    Vendor ID: {quickPreviewPurchase.vendorId || 'VND-0001'} | Invoice: {quickPreviewPurchase.invoiceNumber}
                  </div>
                </div>

                {/* Billed To (Recipient - Murugan Enterprises) */}
                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    Billed To
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight">
                    MURUGAN ENTERPRISES
                  </div>
                  <div className="text-xs text-white/75 leading-relaxed font-sans">
                    36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,<br />
                    Tamil Nadu, India - 627412
                  </div>
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1 space-y-0.5">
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
                <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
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
                        <div key={group.name || gIdx} className="border border-amber-400/20 rounded-2xl overflow-hidden shadow-sm">
                          
                          {/* Section Header (WOMENS / MENS) */}
                          <div className="bg-amber-500/10 px-4 py-2 border-b border-amber-400/25 flex items-center justify-between">
                            <span className="text-xs font-black uppercase tracking-widest text-amber-300">
                              {group.name}
                            </span>
                            <span className="text-[11px] font-mono text-amber-200/80">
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
                                    <td className="py-2 px-3 text-right font-mono text-amber-300">{formatINR(itIgst)}</td>
                                    <td className="py-2 px-3 text-right font-mono font-bold text-white">{formatINR(itTot)}</td>
                                  </tr>
                                );
                              })}

                              {/* Section Subtotal Row matching PDF Page 14 */}
                              <tr className="bg-amber-500/[0.06] border-t border-amber-400/20 font-black text-xs text-amber-200">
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
                                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-amber-300">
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
                      <strong className="text-amber-300 font-bold">{formatINR(quickPreviewPurchase.taxTotal || 0)}</strong>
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

      {/* ── 9.3b Exact A4 Purchase Bill Document Preview & Export Modal ── */}
      {billDocumentModal && createPortal(
        <div
          className="fixed inset-0 z-[100000] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto ui-backdrop-enter"
          onClick={() => setBillDocumentModal(null)}
        >
          <div
            className="w-full max-w-4xl bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh] ui-modal-enter"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#141522] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-4 h-4 text-amber-400" />
                <span className="font-mono font-bold text-sm text-white">
                  Purchase #{billDocumentModal.id}
                </span>
                <span className="text-xs text-gray-400">· Invoice {billDocumentModal.invoiceNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadPurchasePdf(billDocumentModal)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBillDocumentModal(null)}
                  className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 bg-[#181a24] flex justify-center">
              <div
                id="printable-purchase-bill"
                className="shadow-2xl rounded-lg bg-white mx-auto shrink-0"
                style={{ width: '794px', minHeight: '1123px' }}
                dangerouslySetInnerHTML={{ __html: buildPurchaseBillA4Html(billDocumentModal, displayVendors) }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
      {addGroupModalOpen && createPortal(
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={() => setAddGroupModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-md bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-extrabold text-white text-base">Add Item Group</h3>
              <button
                type="button"
                onClick={() => setAddGroupModalOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newGroupName.trim()) return;
                setPurchaseFormData(prev => ({
                  ...prev,
                  groups: [
                    ...prev.groups,
                    {
                      name: newGroupName.trim().toUpperCase(),
                      items: [
                        { description: '', hsn: '', size: '', gstRate: 5, quantity: '', unit: 'PRS', rate: '' }
                      ]
                    }
                  ]
                }));
                setAddGroupModalOpen(false);
                setNewGroupName('');
              }}
              className="space-y-4 pt-4"
            >
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1.5">
                  Group Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="e.g. WOMENS, MENS, ACCESSORIES"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-amber-400 focus:outline-none text-sm text-white placeholder-gray-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddGroupModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newGroupName.trim()}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-extrabold text-xs transition-colors cursor-pointer"
                >
                  Add Group
                </button>
              </div>
            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.4 Add / Edit Expense Floating Modal (with Grouped Items Engine) ── */}
      {purchaseModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setPurchaseModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-3xl md:max-w-5xl md:h-[720px] md:max-h-[88vh] bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10 shrink-0 flex-wrap">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-extrabold">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-base">
                    {editingPurchase ? `Edit Expense Bill #${editingPurchase.id}` : 'Record Purchase / Expense Bill'}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPurchasePreviewTab(prev => !prev)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border whitespace-nowrap",
                    purchasePreviewTab
                      ? "bg-amber-400/20 text-amber-300 border-amber-400/40"
                      : "bg-white/5 hover:bg-white/10 text-gray-300 border-white/10"
                  )}
                >
                  {purchasePreviewTab ? <Edit2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{purchasePreviewTab ? 'Back to Editor' : 'Exact Print Preview'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPurchasePdf(buildPurchaseDraftSnapshot())}
                  className="px-3 py-1.5 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 font-bold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPurchaseModalOpen(false)}
                  className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {purchasePreviewTab ? (
              <div className="flex-1 min-h-0 overflow-auto py-4 px-2 bg-[#181a24] rounded-2xl mt-4 flex justify-center ui-tab-enter">
                <div
                  className="shadow-2xl rounded-lg bg-white mx-auto shrink-0"
                  style={{ width: '794px', minHeight: '1123px' }}
                  dangerouslySetInnerHTML={{ __html: buildPurchaseBillA4Html(buildPurchaseDraftSnapshot(), displayVendors) }}
                />
              </div>
            ) : (
            /* Modal Form */
            <form id="purchase-bill-form" onSubmit={handleSavePurchase} className="space-y-4 pt-5 overflow-y-auto flex-1 pr-1 custom-scrollbar">
              
              {/* Row 1: Vendor & Invoice Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Vendor / Supplier <span className="text-rose-400">*</span>
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.vendor_name}
                    onChange={(vName) => {
                      const match = displayVendors.find(v => v.name === vName);
                      setPurchaseFormData(prev => ({
                        ...prev,
                        vendor_name: vName,
                        vendor_id: match ? match.id : ''
                      }));
                    }}
                    options={displayVendors.map(v => ({
                      value: v.name,
                      label: `${v.name} (${v.city || 'Tamil Nadu'})`
                    }))}
                    searchable={true}
                    size="sm"
                    placeholder="Select vendor / supplier..."
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Linked Tax Invoice # <span className="text-rose-400">*</span>
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.invoice_number}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, invoice_number: val }))}
                    options={(invoices || []).map(inv => ({
                      value: inv.id,
                      label: `${inv.id} · ${inv.school_name || 'Client'} (${formatINR(inv.grand_total || 0)})`
                    }))}
                    searchable
                    size="sm"
                    placeholder="Select Tax Invoice..."
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Row 2: Expense Date, Due Date, Payment Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Expense Date <span className="text-rose-400">*</span>
                  </label>
                  <AestheticDatePicker
                    value={purchaseFormData.expense_date}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, expense_date: val }))}
                    placeholder="Pick expense date..."
                    allowClear={false}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Due Date
                  </label>
                  <AestheticDatePicker
                    value={purchaseFormData.due_date}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, due_date: val }))}
                    placeholder="Pick due date..."
                    allowClear={true}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payment Date (if paid)
                  </label>
                  <AestheticDatePicker
                    value={purchaseFormData.payment_date}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, payment_date: val }))}
                    placeholder="Pick payment date..."
                    allowClear={true}
                  />
                </div>
              </div>

              {/* Row 3: Expenditure Type, Status, Reverse Charge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Expenditure Type
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.expenditure_type}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, expenditure_type: val }))}
                    options={[
                      { value: 'Regular', label: 'Regular' },
                      { value: 'Petty', label: 'Petty Expenditure' },
                      { value: 'Recurring', label: 'Recurring' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Bill Status
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.status}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, status: val }))}
                    options={[
                      { value: 'Part Paid', label: 'Part Paid' },
                      { value: 'Paid', label: 'Paid' },
                      { value: 'Overdue', label: 'Overdue' },
                      { value: 'Draft', label: 'Draft' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Reverse Charge
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.reverse_charge}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, reverse_charge: val }))}
                    options={[
                      { value: 'No', label: 'No' },
                      { value: 'Yes', label: 'Yes' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Row 4: Tax Type, Country of Supply, Place of Supply */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Tax Mode
                  </label>
                  <AestheticSelect
                    value={purchaseFormData.tax_type || 'IGST'}
                    onChange={(val) => setPurchaseFormData(prev => ({ ...prev, tax_type: val }))}
                    options={[
                      { value: 'IGST', label: 'IGST (Inter-State)' },
                      { value: 'CGST_SGST', label: 'CGST + SGST (Intra-State)' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Country of Supply
                  </label>
                  <input
                    type="text"
                    value={purchaseFormData.country_of_supply || 'India'}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, country_of_supply: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                    placeholder="India"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Place of Supply
                  </label>
                  <input
                    type="text"
                    value={purchaseFormData.place_of_supply || 'Tamil Nadu (33)'}
                    onChange={(e) => setPurchaseFormData(prev => ({ ...prev, place_of_supply: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                    placeholder="Tamil Nadu (33)"
                  />
                </div>
              </div>

              {/* ── Item Grouping Engine Builder (Toggleable) ── */}
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                      {purchaseUseGroups ? 'Grouped Line Items' : 'Line Items'}
                    </span>
                    {purchaseUseGroups && (
                      <span className="text-[10px] text-gray-400 font-mono">
                        ({purchaseFormData.groups.length} Groups)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !purchaseUseGroups;
                        setPurchaseUseGroups(next);
                        if (next) {
                          setPurchaseFormData(prev => ({
                            ...prev,
                            groups: prev.groups.map((g, idx) =>
                              (!g.name || g.name === 'ITEMS') ? { ...g, name: `GROUP ${idx + 1}` } : g
                            )
                          }));
                        }
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-xl border text-xs font-bold transition-colors cursor-pointer",
                        purchaseUseGroups
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                      )}
                    >
                      {purchaseUseGroups ? 'Groups: ON' : 'Groups: OFF'}
                    </button>
                    {purchaseUseGroups && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewGroupName('');
                          setAddGroupModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item Group</span>
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const sections = purchaseUseGroups
                    ? purchaseFormData.groups.map((g, gIdx) => ({
                        name: g.name || `GROUP ${gIdx + 1}`,
                        gIdx,
                        rows: (g.items || []).map((item, iIdx) => ({ item, gIdx, iIdx }))
                      }))
                    : [{
                        name: 'Items',
                        gIdx: 0,
                        rows: purchaseFormData.groups.flatMap((g, gIdx) =>
                          (g.items || []).map((item, iIdx) => ({ item, gIdx, iIdx }))
                        )
                      }];

                  return sections.map((sec, sIdx) => (
                  <div key={`${sec.name}-${sIdx}`} className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <div className="flex items-center gap-2">
                        {purchaseUseGroups ? (
                          <>
                            <input
                              type="text"
                              value={sec.name}
                              placeholder="GROUP NAME"
                              onChange={(e) => {
                                const newName = e.target.value;
                                setPurchaseFormData(prev => {
                                  const nextGroups = [...prev.groups];
                                  nextGroups[sec.gIdx] = { ...nextGroups[sec.gIdx], name: newName };
                                  return { ...prev, groups: nextGroups };
                                });
                              }}
                              className="bg-transparent border-b border-amber-400/30 focus:border-amber-400 text-xs font-black uppercase tracking-widest text-amber-300 focus:outline-none px-1 py-0.5 w-44"
                            />
                            <span className="text-[10px] text-gray-500 font-mono">Section {sIdx + 1}</span>
                          </>
                        ) : (
                          <span className="text-xs font-bold uppercase tracking-wider text-gray-300">Items</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const targetGIdx = purchaseUseGroups ? sec.gIdx : 0;
                            setPurchaseFormData(prev => {
                              const nextGroups = [...prev.groups];
                              nextGroups[targetGIdx] = {
                                ...nextGroups[targetGIdx],
                                items: [
                                  ...(nextGroups[targetGIdx]?.items || []),
                                  { description: '', hsn: '', size: '', gstRate: 5, quantity: '', unit: 'PRS', rate: '' }
                                ]
                              };
                              return { ...prev, groups: nextGroups };
                            });
                          }}
                          className="px-2 py-0.5 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/20 text-[10px] font-bold cursor-pointer"
                        >
                          + Add Item
                        </button>
                        {purchaseUseGroups && purchaseFormData.groups.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPurchaseFormData(prev => ({
                                ...prev,
                                groups: prev.groups.filter((_, idx) => idx !== sec.gIdx)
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

                    {/* Group Items Input Cards (Spacious Quotes-style Editor + Inventory Suggestions) */}
                    <div className="space-y-3">
                      {sec.rows.map(({ item, gIdx, iIdx }) => {
                        const rowKey = `${gIdx}-${iIdx}`;
                        const matchingInv = purchaseSuggestKey === rowKey && inventoryItems.length > 0
                          ? inventoryItems.filter(inv => {
                              const q = (item.description || '').toLowerCase().trim();
                              return !q || (inv.name || '').toLowerCase().includes(q) || (inv.sku || '').toLowerCase().includes(q) || (inv.hsn || '').toLowerCase().includes(q);
                            })
                          : [];

                        const qtyNum = Number(item.quantity) || 0;
                        const rateNum = Number(item.rate) || 0;
                        const gstNum = Number(item.gstRate ?? 5);
                        const rowAmount = Math.round(qtyNum * rateNum * 100) / 100;
                        const rowTax = Math.round(rowAmount * (gstNum / 100) * 100) / 100;
                        const rowTotal = Math.round((rowAmount + rowTax) * 100) / 100;
                        const isIgstMode = (purchaseFormData.tax_type || 'IGST') !== 'CGST_SGST';

                        const updateItemField = (field, val) => {
                          setPurchaseFormData(prev => {
                            const nextGroups = [...prev.groups];
                            nextGroups[gIdx] = {
                              ...nextGroups[gIdx],
                              items: nextGroups[gIdx].items.map((it, idx) => idx === iIdx ? { ...it, [field]: val } : it)
                            };
                            return { ...prev, groups: nextGroups };
                          });
                        };

                        return (
                        <div key={rowKey} className="bg-white/[0.015] p-3.5 rounded-xl border border-white/10 space-y-2.5">
                          {/* Primary Row: # + Spacious Item Input + Size + Qty + Rate + Total & Controls */}
                          <div className="grid grid-cols-12 gap-2.5 items-center">
                            <div className="col-span-12 lg:col-span-5 flex items-center gap-2 relative">
                              <span className="text-[10px] font-mono text-gray-500 w-5 shrink-0">{iIdx + 1}.</span>
                              <input
                                type="text"
                                value={item.description}
                                onFocus={() => setPurchaseSuggestKey(rowKey)}
                                onBlur={() => setTimeout(() => setPurchaseSuggestKey(prev => prev === rowKey ? null : prev), 180)}
                                onChange={(e) => {
                                  setPurchaseSuggestKey(rowKey);
                                  updateItemField('description', e.target.value);
                                }}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                placeholder="Type item or pick from inventory..."
                              />
                              {matchingInv.length > 0 && (
                                <div className="absolute left-7 top-full mt-1.5 z-[120] min-w-[360px] w-full max-w-[90vw] sm:w-[460px] bg-black/75 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-[245px] overflow-y-auto custom-scrollbar divide-y divide-white/[0.06] ui-popover-enter">
                                  {matchingInv.map(inv => {
                                    const stockQty = Number(inv.current_stock ?? 0);
                                    const rateVal = Number(inv.purchase_price || inv.sale_price || 0);
                                    return (
                                      <button
                                        key={inv.id}
                                        type="button"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setPurchaseFormData(prev => {
                                            const nextGroups = [...prev.groups];
                                            nextGroups[gIdx].items[iIdx] = {
                                              ...nextGroups[gIdx].items[iIdx],
                                              description: inv.name,
                                              inventory_id: inv.id,
                                              hsn: inv.hsn || '',
                                              unit: String(inv.unit || 'PRS').toUpperCase(),
                                              gstRate: Number(inv.gst_rate ?? 5),
                                              rate: inv.purchase_price ? String(inv.purchase_price) : (inv.sale_price ? String(inv.sale_price) : '')
                                            };
                                            return { ...prev, groups: nextGroups };
                                          });
                                          setPurchaseSuggestKey(null);
                                        }}
                                        className="w-full text-left px-3.5 py-2.5 hover:bg-white/[0.08] transition-colors flex items-center justify-between gap-3 text-xs cursor-pointer"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="font-bold text-white truncate">{inv.name}</div>
                                          {(inv.category || inv.hsn) && (
                                            <div className="text-[10px] text-gray-400 truncate mt-0.5">
                                              {[inv.category, inv.hsn ? `HSN: ${inv.hsn}` : ''].filter(Boolean).join(' · ')}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0 font-mono">
                                          <span className={cn(
                                            "px-2 py-0.5 rounded-md text-[10px] font-semibold border",
                                            stockQty <= 0
                                              ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                              : stockQty <= Number(inv.reorder_level || 10)
                                                ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                                : "bg-sky-400/15 text-sky-300 border-sky-400/30"
                                          )}>
                                            Stock: {stockQty} {inv.unit || 'pcs'}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/25">
                                            ₹{rateVal}
                                          </span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="col-span-3 lg:col-span-1">
                              <input
                                type="text"
                                value={item.size || ''}
                                onChange={(e) => updateItemField('size', e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-amber-300 font-mono text-center placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                placeholder="Size"
                              />
                            </div>

                            <div className="col-span-4 lg:col-span-2">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={item.quantity}
                                onChange={(e) => updateItemField('quantity', e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono text-right placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                placeholder="Qty"
                              />
                            </div>

                            <div className="col-span-5 lg:col-span-2">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={item.rate}
                                onChange={(e) => updateItemField('rate', e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono text-right placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                placeholder="Rate (₹)"
                              />
                            </div>

                            <div className="col-span-12 lg:col-span-2 flex items-center justify-end gap-1">
                              <span className="font-mono tabular-nums font-black text-amber-300 text-xs mr-1.5" title={formatINR(rowTotal)}>
                                {formatINR(rowTotal)}
                              </span>
                              <div className="flex flex-col gap-0.5">
                                <button
                                  type="button"
                                  disabled={iIdx === 0}
                                  onClick={() => {
                                    if (iIdx === 0) return;
                                    setPurchaseFormData(prev => {
                                      const nextGroups = [...prev.groups];
                                      const itemsCopy = [...nextGroups[gIdx].items];
                                      const temp = itemsCopy[iIdx - 1];
                                      itemsCopy[iIdx - 1] = itemsCopy[iIdx];
                                      itemsCopy[iIdx] = temp;
                                      nextGroups[gIdx].items = itemsCopy;
                                      return { ...prev, groups: nextGroups };
                                    });
                                  }}
                                  className="p-0.5 rounded text-gray-400 hover:text-amber-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                  title="Move item up"
                                >
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={iIdx === (purchaseFormData.groups[gIdx]?.items.length || 0) - 1}
                                  onClick={() => {
                                    if (iIdx === (purchaseFormData.groups[gIdx]?.items.length || 0) - 1) return;
                                    setPurchaseFormData(prev => {
                                      const nextGroups = [...prev.groups];
                                      const itemsCopy = [...nextGroups[gIdx].items];
                                      const temp = itemsCopy[iIdx + 1];
                                      itemsCopy[iIdx + 1] = itemsCopy[iIdx];
                                      itemsCopy[iIdx] = temp;
                                      nextGroups[gIdx].items = itemsCopy;
                                      return { ...prev, groups: nextGroups };
                                    });
                                  }}
                                  className="p-0.5 rounded text-gray-400 hover:text-amber-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                  title="Move item down"
                                >
                                  <ChevronDown className="w-3 h-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setPurchaseFormData(prev => {
                                    const nextGroups = [...prev.groups];
                                    const itemsCopy = [...nextGroups[gIdx].items];
                                    itemsCopy.splice(iIdx + 1, 0, { ...item });
                                    nextGroups[gIdx].items = itemsCopy;
                                    return { ...prev, groups: nextGroups };
                                  });
                                }}
                                className="p-1 rounded-lg text-gray-400 hover:text-amber-300 hover:bg-white/5 transition cursor-pointer"
                                title="Duplicate Item"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={sec.rows.length <= 1}
                                onClick={() => {
                                  if (sec.rows.length <= 1) return;
                                  setPurchaseFormData(prev => {
                                    const nextGroups = [...prev.groups];
                                    nextGroups[gIdx].items = nextGroups[gIdx].items.filter((_, idx) => idx !== iIdx);
                                    return { ...prev, groups: nextGroups };
                                  });
                                }}
                                className="p-1 rounded-lg text-gray-400 hover:text-rose-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                title="Delete Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Secondary Tax & Spec Bar: HSN, GST %, Unit, Base Amount, GST Split */}
                          <div className="grid grid-cols-12 gap-2 items-center pt-2 pl-7 border-t border-white/5 text-[11px]">
                            <div className="col-span-4 sm:col-span-2">
                              <input
                                type="text"
                                value={item.hsn || ''}
                                onChange={(e) => updateItemField('hsn', e.target.value)}
                                className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-white text-center text-[11px] font-mono placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                placeholder="HSN / SAC"
                              />
                            </div>

                            <div className="col-span-4 sm:col-span-2">
                              <div className="relative flex items-center">
                                <span className="absolute left-2 text-[10px] text-gray-400 pointer-events-none">GST</span>
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={item.gstRate ?? 5}
                                  onChange={(e) => updateItemField('gstRate', e.target.value)}
                                  className="w-full pl-9 pr-5 py-1 bg-white/5 border border-white/10 rounded-lg text-amber-300 font-mono text-right text-[11px] placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                  placeholder="5"
                                />
                                <span className="absolute right-2 text-[10px] text-gray-400 pointer-events-none">%</span>
                              </div>
                            </div>

                            <div className="col-span-4 sm:col-span-2">
                              <select
                                value={item.unit || 'PRS'}
                                onChange={(e) => updateItemField('unit', e.target.value)}
                                className="w-full bg-[#12141e] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white font-mono focus:outline-none focus:border-amber-400"
                              >
                                <option value="PRS">PRS</option>
                                <option value="PCS">PCS</option>
                                <option value="BOX">BOX</option>
                                <option value="SET">SET</option>
                                <option value="DOZ">DOZ</option>
                                <option value="MTR">MTR</option>
                                <option value="KG">KG</option>
                              </select>
                            </div>

                            <div className="col-span-12 sm:col-span-6 flex items-center justify-end gap-4 font-mono text-[11px] text-gray-400">
                              <span>Base: <strong className="text-gray-200">{formatINR(rowAmount)}</strong></span>
                              {isIgstMode ? (
                                <span>IGST ({gstNum}%): <strong className="text-purple-300">{formatINR(rowTax)}</strong></span>
                              ) : (
                                <>
                                  <span>CGST ({gstNum / 2}%): <strong className="text-purple-300">{formatINR(rowTax / 2)}</strong></span>
                                  <span>SGST ({gstNum / 2}%): <strong className="text-purple-300">{formatINR(rowTax / 2)}</strong></span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Sub-row: Optional Description & Purchase Ledger / ITC Eligibility */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pl-7">
                            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                              {item.show_description || item.item_description ? (
                                <input
                                  type="text"
                                  value={item.item_description || ''}
                                  onChange={(e) => updateItemField('item_description', e.target.value)}
                                  placeholder="Optional item specification / description..."
                                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-gray-200 placeholder-gray-500 focus:outline-none focus:border-amber-400"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => updateItemField('show_description', true)}
                                  className="text-[11px] text-purple-300 hover:text-purple-200 font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add Description</span>
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-gray-400 font-semibold">Purchase Ledger:</span>
                              <select
                                value={item.itc_eligibility || 'Ineligible (Others)'}
                                onChange={(e) => updateItemField('itc_eligibility', e.target.value)}
                                className="bg-[#12141e] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-gray-200 focus:outline-none focus:border-purple-400"
                              >
                                <option value="Ineligible (Others)">Ineligible (Others)</option>
                                <option value="Inputs">Inputs (Eligible ITC)</option>
                                <option value="Capital Goods">Capital Goods</option>
                                <option value="Input Services">Input Services</option>
                              </select>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>

                  </div>
                  ));
                })()}
              </div>

              {/* Discounts, Extra Charges, Amount Paid & Live Summary Totals (matching Quotes) */}
              {(() => {
                const { subtotal, discount, extraCharges, taxTotal, grandTotal } = computePurchaseTotals(purchaseFormData);
                const paid = Number(purchaseFormData.amount_paid) || 0;
                const due = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
                const isIgst = (purchaseFormData.tax_type || 'IGST') !== 'CGST_SGST';

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-white/10">
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                          Discount (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={purchaseFormData.discount_amount}
                          onChange={(e) => setPurchaseFormData(prev => ({ ...prev, discount_amount: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono placeholder-gray-600 focus:outline-none focus:border-amber-400"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                          Extra / Shipping Charges (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={purchaseFormData.extra_charges}
                          onChange={(e) => setPurchaseFormData(prev => ({ ...prev, extra_charges: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-amber-400"
                          placeholder="0.00"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                          Amount Paid So Far (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={purchaseFormData.amount_paid}
                          onChange={(e) => setPurchaseFormData(prev => ({ ...prev, amount_paid: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-amber-400"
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
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                          placeholder="Consignment delivery details..."
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-2 text-xs font-mono">
                      <div className="flex justify-between text-gray-300">
                        <span>Amount (Subtotal):</span>
                        <strong>{formatINR(subtotal)}</strong>
                      </div>
                      {discount > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span>Discount:</span>
                          <strong>-{formatINR(discount)}</strong>
                        </div>
                      )}
                      {extraCharges > 0 && (
                        <div className="flex justify-between text-gray-300">
                          <span>Extra Charges:</span>
                          <strong>{formatINR(extraCharges)}</strong>
                        </div>
                      )}
                      {isIgst ? (
                        <div className="flex justify-between text-purple-300">
                          <span>IGST:</span>
                          <strong>{formatINR(taxTotal)}</strong>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between text-purple-300">
                            <span>CGST:</span>
                            <strong>{formatINR(taxTotal / 2)}</strong>
                          </div>
                          <div className="flex justify-between text-purple-300">
                            <span>SGST:</span>
                            <strong>{formatINR(taxTotal / 2)}</strong>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-black text-white">
                        <span>Total (INR):</span>
                        <span className="text-amber-400">{formatINR(grandTotal)}</span>
                      </div>
                      <div className="flex justify-between text-gray-400 pt-1">
                        <span>Due Balance:</span>
                        <strong className={due > 0 ? "text-amber-300" : "text-emerald-400"}>{formatINR(due)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })()}

            </form>
            )}

            {/* Pinned Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 pt-4 mt-2 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setPurchaseModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (purchasePreviewTab) {
                    handleSavePurchase({ preventDefault: () => {} });
                  } else {
                    const formEl = document.getElementById('purchase-bill-form');
                    if (formEl) formEl.requestSubmit();
                  }
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-xs shadow-lg shadow-amber-400/20 active:scale-95 transition-all cursor-pointer"
              >
                {editingPurchase ? 'Update Expense Bill' : 'Record Expense Bill'}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.1 View Vendor Slide-Over Drawer (PDF Page 12 - "on clicking view vendor") ─ */}
      {viewVendorDrawerData && createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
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
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 font-mono font-bold text-[10px] border border-amber-400/30">
                    Vendor
                  </span>
                  <span>·</span>
                  <span className="font-mono text-amber-400">{viewVendorDrawerData.id}</span>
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
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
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
                        ? "border-amber-400 text-amber-300 bg-amber-400/[0.04]"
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
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/20 to-yellow-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-black text-lg shrink-0">
                      {viewVendorDrawerData.name?.charAt(0) || 'V'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-white text-sm truncate uppercase tracking-tight">
                          {viewVendorDrawerData.name}
                        </h3>
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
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
                      <span className="font-bold text-amber-400 text-xs">{viewVendorDrawerData.id}</span>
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
                        <CreditCard className="w-3.5 h-3.5 text-amber-400" />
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
                          <span className="text-amber-400 font-bold text-xs">{viewVendorDrawerData.status === 'Active' ? 'Tier-1 Supplier' : 'Legacy'}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                          <span className="text-gray-500 text-[10px] uppercase font-bold block">Trust Score</span>
                          <span className="text-amber-300 font-bold text-xs">{viewVendorDrawerData.trust_score || 96}% Tier-1</span>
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
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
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
                            <Phone className="w-3.5 h-3.5 text-amber-400" />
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
                        className="text-amber-400 hover:text-amber-300 text-[11px] cursor-pointer"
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
                          <td className="py-2 px-3 font-bold text-amber-400">INV-2026-902</td>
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setVendorModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-xl md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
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
            <form onSubmit={handleSaveVendor} className="space-y-4 overflow-y-auto flex-1 pr-1 custom-scrollbar">
              
              {/* Vendor Name */}
              <div className="pt-3">
                <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                  Vendor / Supplier Business Name <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. EBI fashion / ACTIVE FOOT MART"
                  value={vendorFormData.name}
                  onChange={(e) => setVendorFormData({ ...vendorFormData, name: e.target.value })}
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-semibold uppercase"
                />
              </div>

              {/* Industry & Client/Vendor Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Industry / Product Category
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Manufacturing & Textiles / Footwear"
                    value={vendorFormData.industry}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, industry: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Registration Type
                  </label>
                  <AestheticSelect
                    value={vendorFormData.client_type || 'REG'}
                    onChange={(val) => setVendorFormData({ ...vendorFormData, client_type: val })}
                    options={[
                      { value: 'REG', label: 'Regular (REG)' },
                      { value: 'Composition', label: 'Composition' },
                      { value: 'Unregistered', label: 'Unregistered' }
                    ]}
                    size="sm"
                    buttonClassName="w-full bg-[#141620] border-white/10 hover:border-amber-400/50 py-2 text-xs font-semibold"
                  />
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
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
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
                    placeholder="e.g. +91 91040 43036"
                    value={vendorFormData.phone}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, phone: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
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
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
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
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono uppercase"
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
                    placeholder="e.g. Plot 48, GIDC Phase II, Sanala Road"
                    value={vendorFormData.address_street}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, address_street: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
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
                    value={vendorFormData.state}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, state: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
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
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono"
                  />
                </div>
              </div>

              {/* Country, Currency & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={vendorFormData.country || 'India'}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, country: e.target.value })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Currency
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. INR / USD / EUR"
                    value={vendorFormData.currency || 'INR'}
                    onChange={(e) => setVendorFormData({ ...vendorFormData, currency: e.target.value.toUpperCase() })}
                    className="w-full bg-[#141620] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block mb-1">
                    Vendor Status
                  </label>
                  <AestheticSelect
                    value={vendorFormData.status || 'Active'}
                    onChange={(val) => setVendorFormData({ ...vendorFormData, status: val })}
                    options={[
                      { value: 'Active', label: 'Active' },
                      { value: 'Inactive', label: 'Inactive' },
                      { value: 'Archived', label: 'Archived' }
                    ]}
                    size="sm"
                    buttonClassName="w-full bg-[#141620] border-white/10 hover:border-amber-400/50 py-2 text-xs font-semibold"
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
                  className="w-full bg-[#141620] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/60 resize-none"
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-xs shadow-lg shadow-amber-400/20 active:scale-95 transition-all cursor-pointer"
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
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
                  onClick={() => showToast(`Downloading Payout Receipt PDF #${quickPreviewPayout.receiptNo}...`)}
                  className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 flex items-center gap-1.5 transition-colors cursor-pointer text-gray-300 hover:text-white"
                  title="Download PDF"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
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
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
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
                  <div className="text-sm font-bold font-mono text-amber-400">
                    #{quickPreviewPayout.receiptNo}
                  </div>
                  <div className="text-xs text-gray-400 font-mono">
                    Date: {quickPreviewPayout.date}
                  </div>
                </div>
              </div>

              {/* Side-by-Side Golden Yellow Cards (Paid To & Paid By) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Paid To (Vendor) */}
                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    Paid To (Vendor / Supplier)
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight uppercase">
                    {quickPreviewPayout.vendorName}
                  </div>
                  <div className="text-xs text-white/75 leading-relaxed font-sans">
                    Institutional Textile &amp; Material Supplier<br />
                    Tamil Nadu, India
                  </div>
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1 space-y-0.5">
                    <div>Vendor ID: {quickPreviewPayout.vendorId || 'VND-0002'}</div>
                    <div>Payment Mode: {quickPreviewPayout.paymentMode}</div>
                    <div>Reference / UTR: {quickPreviewPayout.referenceNo}</div>
                  </div>
                </div>

                {/* Paid By (Murugan Enterprises) */}
                <div className="bg-amber-500/[0.06] border border-amber-400/25 rounded-2xl p-4 space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                    Disbursed By
                  </div>
                  <div className="text-sm font-bold text-white tracking-tight">
                    MURUGAN ENTERPRISES
                  </div>
                  <div className="text-xs text-white/75 leading-relaxed font-sans">
                    36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,<br />
                    Tamil Nadu, India - 627412
                  </div>
                  <div className="text-[11px] font-mono text-amber-200/80 pt-1 space-y-0.5">
                    <div>GSTIN: 33KRQPS6169P1ZE</div>
                    <div>PAN: KRQPS6169P</div>
                    <div>Phone: +91 90252 68869</div>
                  </div>
                </div>
              </div>

              {/* Linked Purchases Table */}
              <div className="space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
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
                            <td className="py-2.5 px-3 font-mono font-bold text-amber-400">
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
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400">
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
                    <span className="font-mono text-amber-400 text-base">{formatINR(quickPreviewPayout.amount)}</span>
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setPayoutModalOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-2xl md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#0e1018] border border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 z-10 flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-amber-400" />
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

            <form onSubmit={handleSavePayout} className="space-y-4 pt-4 overflow-y-auto flex-1 pr-1 custom-scrollbar">
              {/* Row 1: Vendor & Receipt No */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Vendor / Supplier <span className="text-rose-400">*</span>
                  </label>
                  <AestheticSelect
                    value={payoutFormData.vendor_name}
                    onChange={(vName) => {
                      const match = displayVendors.find(v => v.name === vName);
                      setPayoutFormData(prev => ({
                        ...prev,
                        vendor_name: vName,
                        vendor_id: match ? match.id : ''
                      }));
                    }}
                    options={displayVendors.map(v => ({
                      value: v.name,
                      label: `${v.name} (${v.city || 'Tamil Nadu'})`
                    }))}
                    searchable={true}
                    size="sm"
                    placeholder="Select vendor / supplier..."
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Receipt # (Voucher No)
                  </label>
                  <input
                    type="text"
                    value={payoutFormData.receipt_no}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, receipt_no: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                    placeholder="Leave empty for auto #A0000X"
                  />
                </div>
              </div>

              {/* Row 2: Date, Amount, Type, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Disbursement Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={payoutFormData.date}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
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
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                    placeholder="e.g. 25390.00"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payout Type
                  </label>
                  <AestheticSelect
                    value={payoutFormData.type || 'Bill Settlement'}
                    onChange={(val) => setPayoutFormData(prev => ({ ...prev, type: val }))}
                    options={[
                      { value: 'Bill Settlement', label: 'Bill Settlement' },
                      { value: 'Vendor Advance', label: 'Vendor Advance' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payout Status
                  </label>
                  <AestheticSelect
                    value={payoutFormData.status}
                    onChange={(val) => setPayoutFormData(prev => ({ ...prev, status: val }))}
                    options={[
                      { value: 'Settled', label: 'Settled (Against Bill)' },
                      { value: 'Advance', label: 'Advance (Pre-Invoice)' },
                      { value: 'Cancelled', label: 'Cancelled' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Row 3: Payment Mode, Reference / UTR No, Tax Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Payment Mode
                  </label>
                  <AestheticSelect
                    value={payoutFormData.payment_mode}
                    onChange={(val) => setPayoutFormData(prev => ({ ...prev, payment_mode: val }))}
                    options={[
                      { value: 'Bank Transfer', label: 'Bank Transfer (NEFT/RTGS)' },
                      { value: 'NEFT', label: 'NEFT' },
                      { value: 'RTGS', label: 'RTGS' },
                      { value: 'UPI', label: 'UPI / GPay' },
                      { value: 'Cheque', label: 'Cheque' },
                      { value: 'Cash', label: 'Cash' }
                    ]}
                    size="sm"
                    buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                    Reference / UTR Number
                  </label>
                  <input
                    type="text"
                    value={payoutFormData.reference_no}
                    onChange={(e) => setPayoutFormData(prev => ({ ...prev, reference_no: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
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
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                    placeholder="GST"
                  />
                </div>
              </div>

              {/* Allocate to Purchase Bill Quick Picker */}
              <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center justify-between">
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
                            <span className="font-mono font-bold text-amber-400">#{p.id}</span>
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
                              className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 font-bold text-[10px] transition-colors cursor-pointer"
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
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-xs shadow-lg shadow-amber-400/20 active:scale-95 transition-all cursor-pointer"
                >
                  {editingPayout ? 'Update Payout Voucher' : 'Record Payout Receipt'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>,
        document.body
      )}

      {/* ── 9.5 Direct SMTP Send Email Modal ─────────────────────────────── */}
      {emailModalData && createPortal(
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 ui-backdrop-enter"
          onClick={() => !emailSending && setEmailModalData(null)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 ui-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Send Email with PDF</h3>
                  <p className="text-[11px] text-gray-400">
                    Document: <span className="font-mono text-amber-300">{emailModalData.docId}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={emailSending}
                onClick={() => setEmailModalData(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {emailError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{emailError}</span>
              </div>
            )}

            <form onSubmit={handleSendEmailSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                  Recipient Email <span className="text-rose-400">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={emailModalData.to}
                  onChange={(e) => setEmailModalData(prev => ({ ...prev, to: e.target.value }))}
                  placeholder="client@example.com"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={emailModalData.subject}
                  onChange={(e) => setEmailModalData(prev => ({ ...prev, subject: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Message</label>
                <textarea
                  rows={5}
                  value={emailModalData.body}
                  onChange={(e) => setEmailModalData(prev => ({ ...prev, body: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400 resize-none"
                />
              </div>

              {['quote', 'proforma', 'invoice', 'purchase'].includes(emailModalData.docType) && (
                <div className="px-3 py-2 rounded-xl bg-amber-400/10 border border-amber-400/25 text-[11px] text-amber-200 flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>PDF attachment will be generated automatically and attached.</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={emailSending}
                  onClick={() => setEmailModalData(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={emailSending}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{emailSending ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── 9.6 Section Audit Trail Modal (Quotes, Proforma, Tax, Receipts, Vendors, Bills) ── */}
      {sectionAuditOpen && createPortal(
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 ui-backdrop-enter"
          onClick={() => setSectionAuditOpen(false)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl ui-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight">
                    {{
                      quotation: 'Quotations Audit Trail',
                      proforma: 'Proforma Invoices Audit Trail',
                      invoice: 'Tax Invoices Audit Trail',
                      payment: 'Payment Receipts Audit Trail',
                      vendor: 'Vendors Audit Trail',
                      purchase: 'Purchase Bills Audit Trail'
                    }[sectionAuditType] || 'Section Audit Trail'}
                  </h3>
                  <p className="text-xs text-gray-400">Tracks who created, edited, emailed, or deleted records in this section and when</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSectionAuditOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3 shrink-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[11px] font-bold">
                <span>
                  {{
                    quotation: 'Quotations Only',
                    proforma: 'Proforma Only',
                    invoice: 'Tax Invoices Only',
                    payment: 'Receipts Only',
                    vendor: 'Vendors Only',
                    purchase: 'Purchase Bills Only'
                  }[sectionAuditType] || sectionAuditType}
                </span>
              </div>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search user, doc #, summary..."
                  value={sectionAuditSearch}
                  onChange={(e) => setSectionAuditSearch(e.target.value)}
                  className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rounded-2xl border border-white/10 custom-scrollbar">
              {sectionAuditLoading ? (
                <div className="py-12 text-center text-xs text-gray-400">Loading audit logs...</div>
              ) : sectionAuditError ? (
                <div className="py-12 text-center space-y-2">
                  <div className="text-xs text-rose-300 font-semibold">{sectionAuditError}</div>
                  <button
                    type="button"
                    onClick={() => handleOpenSectionAudit(activeTab)}
                    className="px-3 py-1.5 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/40 text-xs font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (() => {
                const q = sectionAuditSearch.toLowerCase().trim();
                const visibleLogs = sectionAuditLogs.filter(log => !q || (
                  (log.actor_name || '').toLowerCase().includes(q) ||
                  (log.entity_id || '').toLowerCase().includes(q) ||
                  (log.summary || '').toLowerCase().includes(q) ||
                  (log.action || '').toLowerCase().includes(q)
                ));
                if (visibleLogs.length === 0) {
                  return (
                    <div className="py-12 text-center text-xs text-gray-400">
                      No audit events found for this section. Creates, edits, emails, and deletes are logged automatically.
                    </div>
                  );
                }
                return (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-[#141622] border-b border-white/10 text-[10px] uppercase tracking-wider text-gray-400">
                      <tr>
                        <th className="py-2.5 px-3">When</th>
                        <th className="py-2.5 px-3">Doc / ID</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Who</th>
                        <th className="py-2.5 px-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {visibleLogs.map(log => (
                        <tr key={log.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 font-mono text-gray-300 whitespace-nowrap">
                            {log.created_at ? new Date(log.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-amber-300 whitespace-nowrap">{log.entity_id}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                              log.action === 'CREATE' ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                              log.action === 'DELETE' ? "bg-rose-500/15 text-rose-300 border-rose-500/30" :
                              log.action === 'SEND_EMAIL' ? "bg-sky-500/15 text-sky-300 border-sky-500/30" :
                              "bg-amber-500/15 text-amber-300 border-amber-500/30"
                            )}>
                              {log.action}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-white">{log.actor_name || 'System'}</div>
                            {log.actor_role && <div className="text-[9px] uppercase text-gray-500">{log.actor_role}</div>}
                          </td>
                          <td className="py-2.5 px-3 text-gray-300">{log.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── 10. Toast Notification System ───────────────────────────────────── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[99999] bg-[#0c0d15] border border-amber-400/60 text-white text-xs px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-4">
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
