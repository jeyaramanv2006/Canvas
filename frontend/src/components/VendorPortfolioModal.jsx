import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, Calendar, Phone, Users, MapPin, CheckCircle2, Clock,
  Receipt, FileText, ShoppingBag, Eye, X, ChevronRight, AlertCircle,
  Briefcase, DollarSign, UserCheck, ShieldCheck, Tag, ExternalLink,
  ChevronDown, ChevronUp, Copy, Check, MessageCircle, Mail, Plus,
  CreditCard, Layers, Download, Sparkles, Edit2
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function VendorPortfolioModal({
  isOpen,
  onClose,
  vendor,
  purchases = [],
  payouts = [],
  onOpenEditVendor,
  onOpenAddPurchase,
  onViewPurchase,
  onViewPayout
}) {
  const [activeTab, setActiveTab] = useState('purchases'); // 'purchases', 'payouts', 'profile'
  const [expandedPurchaseId, setExpandedPurchaseId] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen || !vendor) return null;

  // Filter purchases and payouts belonging to this vendor
  const vendorPurchases = purchases.filter(p => 
    p.vendorName === vendor.name || 
    p.vendorId === vendor.id || 
    (vendor.name && p.vendorName && p.vendorName.toLowerCase() === vendor.name.toLowerCase())
  );

  const vendorPayouts = payouts.filter(po => 
    po.vendorName === vendor.name || 
    po.vendorId === vendor.id || 
    (vendor.name && po.vendorName && po.vendorName.toLowerCase() === vendor.name.toLowerCase())
  );

  // Financial Metrics
  const totalBilled = vendorPurchases.length > 0
    ? vendorPurchases.reduce((acc, p) => acc + (Number(p.amount) || 0), 0)
    : Number(vendor.totalPurchased) || 0;

  const totalPaid = vendorPurchases.length > 0
    ? vendorPurchases.reduce((acc, p) => acc + (Number(p.amountPaid) || 0), 0)
    : Number(vendor.totalPaid) || 0;

  const outstandingBalance = vendorPurchases.length > 0
    ? vendorPurchases.reduce((acc, p) => acc + (Number(p.dueAmount) || 0), 0)
    : (vendor.outstandingBalance !== undefined ? Number(vendor.outstandingBalance) : Math.max(0, totalBilled - totalPaid));

  const formatINR = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleCopy = (key, text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleExpandPurchase = (id) => {
    setExpandedPurchaseId(prev => prev === id ? null : id);
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        className="relative w-full max-w-5xl md:h-[720px] md:max-h-[88vh] bg-gradient-to-br from-[#161720] via-[#121319] to-[#0c0d12] border border-white/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 bg-[#161722]/80 backdrop-blur-md flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/20 to-yellow-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0 shadow-lg shadow-amber-400/10">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-md">
                  {vendor.id || 'VND-0001'}
                </span>
                {vendor.industry && (
                  <span className="text-[11px] font-bold text-blue-300 bg-blue-500/15 border border-blue-500/30 px-2.5 py-0.5 rounded-full">
                    {vendor.industry}
                  </span>
                )}
                <span className="text-[10px] font-bold text-purple-300 bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 rounded-full font-mono">
                  {vendor.client_type || 'REG'}
                </span>
                <span className={cn(
                  "text-[11px] font-bold",
                  vendor.status === 'Active' ? "text-amber-400" : "text-gray-400"
                )}>
                  {vendor.status || 'Active'}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white mt-1 uppercase tracking-tight truncate">
                {vendor.name}
              </h2>

              <div className="flex items-center gap-4 text-xs text-gray-400 mt-1 flex-wrap">
                <span className="flex items-center gap-1 text-gray-300">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    {vendor.city || 'Tamil Nadu'} {vendor.state ? `· ${vendor.state}` : ''} {vendor.pincode ? `(${vendor.pincode})` : ''}
                  </span>
                </span>

                {vendor.contact_person && (
                  <span className="text-gray-300 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Contact: <strong>{vendor.contact_person}</strong></span>
                  </span>
                )}

                {vendor.gstin && (
                  <span className="text-gray-400 font-mono text-[11px] flex items-center gap-1">
                    <CreditCard className="w-3 h-3 text-gray-500 shrink-0" />
                    <span>GSTIN: <strong className="text-gray-200">{vendor.gstin}</strong></span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenAddPurchase && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddPurchase(vendor);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black text-xs font-bold transition shadow-md shadow-amber-400/20 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Record Bill</span>
              </button>
            )}

            {onOpenEditVendor && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEditVendor(vendor);
                }}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                title="Edit Vendor Profile"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10 transition-colors cursor-pointer"
              title="Close Portfolio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          
          {/* Executive Metrics Overview Ribbon (School DB style) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Metric 1: Total Bills */}
            <div className="p-4 rounded-2xl bg-[#181924] border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="font-medium">Total Procurement Bills</span>
                <ShoppingBag className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-black text-white font-mono">{vendorPurchases.length || vendor.purchasesCount || 0}</p>
              <p className="text-[11px] text-gray-400 font-mono truncate">
                {vendorPurchases.length > 0 ? `${vendorPurchases.length} expense records logged` : 'Commercial orders'}
              </p>
            </div>

            {/* Metric 2: Total Billed */}
            <div className="p-4 rounded-2xl bg-[#181924] border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="font-medium">Total Billed (Purchases)</span>
                <Receipt className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-black text-blue-300 font-mono">{formatINR(totalBilled)}</p>
              <p className="text-[11px] text-gray-400 font-mono">
                Cumulative invoice procurement
              </p>
            </div>

            {/* Metric 3: Total Paid / Settled */}
            <div className="p-4 rounded-2xl bg-[#181924] border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="font-medium">Total Disbursed (Paid)</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-black text-emerald-300 font-mono">{formatINR(totalPaid)}</p>
              <p className="text-[11px] text-emerald-400 font-mono">
                {vendorPayouts.length > 0 ? `${vendorPayouts.length} payout vouchers cleared` : 'Settled to vendor'}
              </p>
            </div>

            {/* Metric 4: Outstanding Due */}
            <div className="p-4 rounded-2xl bg-[#181924] border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="font-medium">Outstanding Balance Due</span>
                <DollarSign className="w-4 h-4 text-amber-400" />
              </div>
              <p className={cn(
                "text-2xl font-black font-mono",
                outstandingBalance > 0 ? "text-amber-400" : "text-emerald-400"
              )}>
                {formatINR(outstandingBalance)}
              </p>
              <p className="text-[11px] text-gray-400 font-mono">
                {outstandingBalance > 0 ? 'Pending payment release' : 'All bills settled'}
              </p>
            </div>
          </div>

          {/* Navigation Tabs Inside Portfolio */}
          <div className="flex items-center gap-2 border-b border-white/10 pb-3 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('purchases')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer",
                activeTab === 'purchases'
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              )}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
              <span>Purchases &amp; Expense Bills ({vendorPurchases.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payouts')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer",
                activeTab === 'payouts'
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              )}
            >
              <CreditCard className="w-3.5 h-3.5 text-amber-400" />
              <span>Payout Vouchers ({vendorPayouts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer",
                activeTab === 'profile'
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              )}
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>Vendor Profile &amp; Tax Info</span>
            </button>
          </div>

          {/* ── TAB 1: PURCHASES & EXPENSE BILLS ────────────────────────────── */}
          {activeTab === 'purchases' && (
            <div className="space-y-4">
              {vendorPurchases.length === 0 ? (
                <div className="py-14 text-center text-gray-400 bg-white/[0.02] rounded-2xl border border-white/5 space-y-3">
                  <ShoppingBag className="w-10 h-10 mx-auto text-gray-600 mb-2" />
                  <p className="font-semibold text-sm text-white">No purchase bills recorded for {vendor.name} yet.</p>
                  <p className="text-xs text-gray-400 max-w-md mx-auto">
                    Record your raw materials, uniforms, fabrics, or consignment expenses linked to this supplier.
                  </p>
                  {onOpenAddPurchase && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAddPurchase(vendor);
                      }}
                      className="mt-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-amber-400/20"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Record First Purchase Bill</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12131e]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-white/5 border-b border-white/10 text-gray-400 font-bold uppercase text-[10px]">
                        <th className="py-3 px-3 text-center w-10">Details</th>
                        <th className="py-3 px-3">Bill #</th>
                        <th className="py-3 px-3">Bill Date</th>
                        <th className="py-3 px-3">Vendor Invoice #</th>
                        <th className="py-3 px-3 text-right">Bill Total</th>
                        <th className="py-3 px-3 text-right">Paid (₹)</th>
                        <th className="py-3 px-3 text-right">Due (₹)</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {vendorPurchases.map((p, idx) => {
                        const isExpanded = expandedPurchaseId === p.id;
                        const hasGroups = Array.isArray(p.groups) && p.groups.length > 0;
                        const totalUnits = hasGroups
                          ? p.groups.reduce((gAcc, g) => gAcc + (Array.isArray(g.items) ? g.items.reduce((iAcc, item) => iAcc + (Number(item.quantity) || 0), 0) : 0), 0)
                          : 0;

                        return (
                          <React.Fragment key={p.id || idx}>
                            <tr className="hover:bg-white/[0.02] transition-colors">
                              <td className="py-3 px-3 text-center">
                                {hasGroups ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpandPurchase(p.id)}
                                    className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                                    title={isExpanded ? "Collapse item breakdown" : "Expand item breakdown"}
                                  >
                                    {isExpanded ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4" />}
                                  </button>
                                ) : (
                                  <span className="text-gray-600">-</span>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono font-bold text-amber-400">
                                #{p.id}
                              </td>
                              <td className="py-3 px-3 text-gray-300">
                                {p.expenseDate || p.date || 'Recent'}
                              </td>
                              <td className="py-3 px-3 font-mono font-semibold text-white">
                                {p.invoiceNumber || '-'}
                                {hasGroups && (
                                  <span className="block text-[10px] text-gray-400 font-sans font-normal mt-0.5">
                                    {p.groups.length} groups · {totalUnits} total units
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-white">
                                {formatINR(p.amount)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-emerald-400">
                                {formatINR(p.amountPaid || 0)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-amber-400 font-bold">
                                {formatINR(p.dueAmount || 0)}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className={cn(
                                  "font-bold text-[11px]",
                                  p.status === 'Paid' ? "text-emerald-400" :
                                  p.status === 'Overdue' ? "text-rose-400" :
                                  p.status === 'Part Paid' ? "text-amber-400" : "text-gray-400"
                                )}>
                                  {p.status || (p.dueAmount === 0 ? 'Paid' : 'Part Paid')}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onViewPurchase) onViewPurchase(p);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                                >
                                  View Bill
                                </button>
                              </td>
                            </tr>

                            {/* Expandable Grouped Line Items Detail */}
                            {isExpanded && hasGroups && (
                              <tr className="bg-[#0b0c14] border-y border-amber-400/20">
                                <td colSpan={9} className="p-4">
                                  <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                                      <Layers className="w-3.5 h-3.5 text-amber-400" />
                                      <span>Grouped Line Items Breakdown (Bill #{p.id})</span>
                                    </div>

                                    <div className="space-y-2">
                                      {p.groups.map((grp, gIdx) => (
                                        <div key={gIdx} className="rounded-xl border border-white/5 bg-white/[0.02] p-3 space-y-2">
                                          <div className="flex items-center justify-between text-xs pb-1 border-b border-white/5">
                                            <span className="font-extrabold text-amber-300 uppercase tracking-wider">
                                              {grp.name || `Section ${gIdx + 1}`}
                                            </span>
                                            <span className="text-[10px] text-gray-400 font-mono">
                                              {grp.items?.length || 0} Line Items
                                            </span>
                                          </div>

                                          <table className="w-full text-left text-xs">
                                            <thead>
                                              <tr className="text-gray-400 uppercase text-[10px] font-mono border-b border-white/5">
                                                <th className="py-1 px-2">Description</th>
                                                <th className="py-1 px-2">HSN</th>
                                                <th className="py-1 px-2 text-center">Size</th>
                                                <th className="py-1 px-2 text-right">Qty</th>
                                                <th className="py-1 px-2 text-right">Unit Rate</th>
                                                <th className="py-1 px-2 text-right">GST %</th>
                                                <th className="py-1 px-2 text-right">Line Total</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                                              {grp.items.map((item, iIdx) => (
                                                <tr key={iIdx}>
                                                  <td className="py-1.5 px-2 font-sans text-gray-200">
                                                    {item.description}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-gray-400">
                                                    {item.hsn || '6404'}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-center text-amber-300 font-bold">
                                                    {item.size || 'Std'}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-right text-white">
                                                    {item.quantity} {item.unit || 'PRS'}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-right text-gray-300">
                                                    {formatINR(item.rate)}
                                                  </td>
                                                  <td className="py-1.5 px-2 text-right text-gray-400">
                                                    {item.gstRate || 5}%
                                                  </td>
                                                  <td className="py-1.5 px-2 text-right font-bold text-amber-400">
                                                    {formatINR(Number(item.quantity) * Number(item.rate))}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 2: PAYOUT VOUCHERS ───────────────────────────────────────── */}
          {activeTab === 'payouts' && (
            <div className="space-y-4">
              {vendorPayouts.length === 0 ? (
                <div className="py-14 text-center text-gray-400 bg-white/[0.02] rounded-2xl border border-white/5 space-y-2">
                  <Receipt className="w-10 h-10 mx-auto text-gray-600 mb-2" />
                  <p className="font-semibold text-sm text-white">No outward disbursements or payout receipts logged yet.</p>
                  <p className="text-xs text-gray-400 max-w-md mx-auto">
                    Record payment receipts once bank transfers, UPI transactions, or cheques are disbursed to {vendor.name}.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12131e]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-white/5 border-b border-white/10 text-gray-400 font-bold uppercase text-[10px]">
                        <th className="py-3 px-3">Voucher #</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Payment Mode</th>
                        <th className="py-3 px-3">Reference / UTR</th>
                        <th className="py-3 px-3">Tax Name</th>
                        <th className="py-3 px-3 text-right">Amount Disbursed</th>
                        <th className="py-3 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {vendorPayouts.map((po, idx) => (
                        <tr key={po.id || idx} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-amber-400">
                            #{po.receiptNo || po.id}
                          </td>
                          <td className="py-3 px-3 text-gray-300">
                            {po.date}
                          </td>
                          <td className="py-3 px-3 font-medium text-white">
                            {po.paymentMode}
                          </td>
                          <td className="py-3 px-3 font-mono text-gray-300">
                            {po.referenceNo || '-'}
                          </td>
                          <td className="py-3 px-3 font-mono text-gray-400">
                            {po.taxName || 'GST'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-amber-400">
                            {formatINR(po.amount)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={cn(
                              "font-bold text-[11px]",
                              po.status === 'Settled' ? "text-emerald-400" :
                              po.status === 'Advance' ? "text-amber-400" : "text-gray-400"
                            )}>
                              {po.status || 'Settled'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: VENDOR PROFILE & TAX INFO ─────────────────────────────── */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Box 1: Tax & Statutory Compliance */}
              <div className="p-5 rounded-2xl bg-[#141622] border border-white/10 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <CreditCard className="w-4 h-4" />
                  <span>Tax &amp; Statutory Compliance</span>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/5">
                    <div>
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">GSTIN Identification</span>
                      <span className="text-white font-mono font-bold text-sm">{vendor.gstin || '24AAJFE6168Q1ZR'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('gstin', vendor.gstin || '24AAJFE6168Q1ZR')}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                      title="Copy GSTIN"
                    >
                      {copiedKey === 'gstin' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/5">
                    <div>
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">Permanent Account Number (PAN)</span>
                      <span className="text-white font-mono font-bold text-sm">{vendor.pan || 'AAJFE6168Q'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('pan', vendor.pan || 'AAJFE6168Q')}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                      title="Copy PAN"
                    >
                      {copiedKey === 'pan' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">Tax Registration</span>
                      <span className="text-white font-semibold text-xs">{vendor.client_type || 'Regular (REG)'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">State of Supply</span>
                      <span className="text-white font-semibold text-xs">{vendor.state || 'Tamil Nadu (33)'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 2: Key Personnel & Direct Communication */}
              <div className="p-5 rounded-2xl bg-[#141622] border border-white/10 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Users className="w-4 h-4" />
                  <span>Key Personnel &amp; Direct Communication</span>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Primary Contact Person</span>
                    <h4 className="text-sm font-bold text-white mt-0.5">{vendor.contact_person || 'Manager / Commercial Head'}</h4>
                    <p className="text-[11px] text-gray-400">{vendor.designation || 'Head of Supply Desk'}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">Direct Phone</span>
                      <span className="text-white font-mono font-medium text-xs truncate block">{vendor.phone || '+91 98401 23456'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">Email Address</span>
                      <span className="text-white font-mono font-medium text-xs truncate block">{vendor.email || 'orders@vendor.in'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {vendor.phone && (
                      <>
                        <a
                          href={`tel:${vendor.phone}`}
                          className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors border border-white/5"
                        >
                          <Phone className="w-3.5 h-3.5 text-amber-400" />
                          <span>Call</span>
                        </a>
                        <a
                          href={`https://wa.me/${vendor.phone.replace(/[^0-9]/g, '')}?text=Hello%20${encodeURIComponent(vendor.name)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </>
                    )}
                    {vendor.email && (
                      <a
                        href={`mailto:${vendor.email}?subject=Procurement%20Inquiry%20from%20Murugan%20Enterprises`}
                        className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors border border-white/5"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-400" />
                        <span>Email</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Box 3: Physical Address & Registered Location */}
              <div className="p-5 rounded-2xl bg-[#141622] border border-white/10 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <MapPin className="w-4 h-4" />
                    <span>Registered Address</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const full = `${vendor.address_street || ''}, ${vendor.city || ''}, ${vendor.state || ''} - ${vendor.pincode || ''}`;
                      handleCopy('address', full);
                    }}
                    className="p-1 rounded text-gray-400 hover:text-white transition cursor-pointer"
                    title="Copy full address"
                  >
                    {copiedKey === 'address' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 text-xs text-gray-300 space-y-1">
                  <p className="font-bold text-white uppercase">{vendor.name}</p>
                  <p className="leading-relaxed">
                    {vendor.address_street || 'Industrial Estate, Main Road'}, {vendor.city || 'Coimbatore'}, {vendor.state || 'Tamil Nadu'} {vendor.pincode ? `- ${vendor.pincode}` : ''}
                  </p>
                  <p className="text-gray-400 font-mono text-[11px] pt-1">
                    Country: {vendor.country || 'India (IN)'}
                  </p>
                </div>
              </div>

              {/* Box 4: Commercial Terms & Ratings */}
              <div className="p-5 rounded-2xl bg-[#141622] border border-white/10 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Commercial &amp; Credit Terms</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Currency</span>
                    <span className="text-amber-400 font-mono font-bold text-sm">{vendor.currency || 'INR (₹)'}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Credit Terms</span>
                    <span className="text-white font-medium text-xs">30 Days Net</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Supplier Trust Score</span>
                    <span className="text-amber-300 font-bold text-xs">{vendor.trust_score || 96}% Tier-1</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Supplier Status</span>
                    <span className={cn(
                      "font-bold text-xs",
                      vendor.status === 'Active' ? "text-amber-400" : "text-gray-400"
                    )}>
                      {vendor.status || 'Active'}
                    </span>
                  </div>
                </div>

                {vendor.notes && (
                  <div className="p-3 rounded-xl bg-black/20 border border-white/5 text-xs space-y-0.5">
                    <span className="text-[10px] text-gray-400 uppercase font-bold block">Supplier Notes</span>
                    <p className="text-gray-300 italic">"{vendor.notes}"</p>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      </motion.div>
    </div>,
    document.body
  );
}
