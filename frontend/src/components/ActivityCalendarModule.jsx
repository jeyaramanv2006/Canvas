import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays, ChevronLeft, ChevronRight, RefreshCw, FileText, Receipt,
  CreditCard, ShoppingBag, Package, Wallet, MapPin, Mail, Clock, ArrowDownLeft, ArrowUpRight,
  X, ExternalLink, User
} from 'lucide-react';
import { mockApi } from '../mockApi';
import { cn, formatAppDate } from '../lib/utils';

const CATEGORIES = [
  { id: 'all', label: 'All Activity' },
  { id: 'sales', label: 'Sales & Quotes' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'expenses', label: 'Regular Expenses' },
  { id: 'stock', label: 'Stock Movements' },
  { id: 'field', label: 'Visits & Follow-ups' },
  { id: 'letterhead', label: 'Letterheads' }
];

const CATEGORY_STYLE = {
  sales: { dot: 'bg-amber-400', text: 'text-amber-300', badge: 'bg-amber-400/15 text-amber-300 border-amber-400/25' },
  purchases: { dot: 'bg-purple-400', text: 'text-purple-300', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/25' },
  expenses: { dot: 'bg-rose-400', text: 'text-rose-300', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/25' },
  stock: { dot: 'bg-cyan-400', text: 'text-cyan-300', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25' },
  field: { dot: 'bg-emerald-400', text: 'text-emerald-300', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' },
  letterhead: { dot: 'bg-sky-400', text: 'text-sky-300', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/25' }
};

function toLocalYMD(val) {
  if (!val) return '';
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
    return val.slice(0, 10);
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatYMD(year, monthZeroIdx, day) {
  return `${year}-${String(monthZeroIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatINR(val) {
  const num = Number(val || 0);
  if (!num) return '₹0';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function ActivityCalendarModule({ onNavigateActivity = null }) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return formatYMD(today.getFullYear(), today.getMonth(), today.getDate());
  });

  const loadAllActivities = async (force = false) => {
    setLoading(true);
    try {
      const [
        invoices,
        quotes,
        proformas,
        payments,
        purchases,
        payouts,
        expenses,
        visits,
        letterheads,
        invItems
      ] = await Promise.all([
        mockApi.getInvoices({ forceRefresh: force }).catch(() => []),
        mockApi.getQuotations({ forceRefresh: force }).catch(() => []),
        mockApi.getProformaInvoices({ forceRefresh: force }).catch(() => []),
        mockApi.getPayments({ forceRefresh: force }).catch(() => []),
        mockApi.getPurchases({ forceRefresh: force }).catch(() => []),
        mockApi.getPayouts({ forceRefresh: force }).catch(() => []),
        mockApi.getRegularExpenses().catch(() => []),
        mockApi.getVisits({}, { forceRefresh: force }).catch(() => []),
        mockApi.getLetterheads().catch(() => []),
        mockApi.getInventoryItems().catch(() => [])
      ]);

      // Fetch stock movement logs across inventory items
      const itemList = Array.isArray(invItems) ? invItems : [];
      const movementArrays = await Promise.all(
        itemList.slice(0, 60).map(async (it) => {
          const rows = await mockApi.getInventoryMovements(it.id).catch(() => []);
          return (Array.isArray(rows) ? rows : []).map(m => ({ ...m, _itemName: it.name, _unit: it.unit || 'pcs' }));
        })
      );
      const movements = movementArrays.flat();

      const all = [];

      (invoices || []).forEach(inv => {
        const d = toLocalYMD(inv.invoice_date || inv.doc_date || inv.created_at);
        if (!d) return;
        all.push({
          id: `inv-${inv.id}`,
          recordId: inv.id,
          targetSection: 'sales',
          targetSub: 'invoices',
          targetLabel: 'Tax Invoices',
          date: d,
          category: 'sales',
          typeLabel: 'Tax Invoice',
          icon: Receipt,
          title: `${inv.invoice_number || inv.id} · ${inv.client_name || inv.school_name || 'Client'}`,
          meta: [inv.payment_status || inv.status, inv.canvasser_name ? `by ${inv.canvasser_name}` : ''].filter(Boolean).join(' · '),
          amount: Number(inv.grand_total || inv.total_amount || 0),
          amountFormatted: formatINR(inv.grand_total || inv.total_amount || 0),
          details: [
            { label: 'Invoice #', value: inv.invoice_number || inv.id },
            { label: 'Client / School', value: inv.client_name || inv.school_name || '-' },
            { label: 'District', value: inv.district || '-' },
            { label: 'Status', value: inv.payment_status || inv.status || 'Issued' },
            { label: 'Paid / Due', value: `${formatINR(inv.paid_amount || 0)} / ${formatINR(inv.outstanding_balance ?? 0)}` },
            { label: 'Created By', value: inv.canvasser_name || 'Staff' }
          ]
        });
      });

      (quotes || []).forEach(q => {
        const d = toLocalYMD(q.quote_date || q.doc_date || q.created_at);
        if (!d) return;
        all.push({
          id: `quote-${q.id}`,
          recordId: q.id,
          targetSection: 'sales',
          targetSub: 'quotes',
          targetLabel: 'Quotations',
          date: d,
          category: 'sales',
          typeLabel: 'Quotation',
          icon: FileText,
          title: `${q.quote_number || q.id} · ${q.client_name || q.school_name || 'Prospect'}`,
          meta: [q.status, q.canvasser_name ? `by ${q.canvasser_name}` : ''].filter(Boolean).join(' · '),
          amount: Number(q.grand_total || q.total_amount || 0),
          amountFormatted: formatINR(q.grand_total || q.total_amount || 0),
          details: [
            { label: 'Quotation #', value: q.quote_number || q.id },
            { label: 'Client / School', value: q.client_name || q.school_name || '-' },
            { label: 'District', value: q.district || '-' },
            { label: 'Status', value: q.status || 'Sent' },
            { label: 'Items', value: `${Array.isArray(q.items) ? q.items.length : 0} item(s)` },
            { label: 'Created By', value: q.canvasser_name || 'Staff' }
          ]
        });
      });

      (proformas || []).forEach(pf => {
        const d = toLocalYMD(pf.proforma_date || pf.doc_date || pf.created_at);
        if (!d) return;
        all.push({
          id: `pf-${pf.id}`,
          recordId: pf.id,
          targetSection: 'sales',
          targetSub: 'proforma',
          targetLabel: 'Proforma Invoices',
          date: d,
          category: 'sales',
          typeLabel: 'Proforma Invoice',
          icon: FileText,
          title: `${pf.proforma_number || pf.id} · ${pf.client_name || pf.school_name || 'Client'}`,
          meta: pf.status || 'Issued',
          amount: Number(pf.grand_total || pf.total_amount || 0),
          amountFormatted: formatINR(pf.grand_total || pf.total_amount || 0),
          details: [
            { label: 'Proforma #', value: pf.proforma_number || pf.id },
            { label: 'Client / School', value: pf.client_name || pf.school_name || '-' },
            { label: 'Status', value: pf.payment_status || pf.status || 'Issued' },
            { label: 'Advance / Paid', value: formatINR(pf.paid_amount || 0) },
            { label: 'Created By', value: pf.canvasser_name || 'Staff' }
          ]
        });
      });

      (payments || []).forEach(pay => {
        const d = toLocalYMD(pay.payment_date || pay.recorded_at || pay.created_at);
        if (!d) return;
        all.push({
          id: `pay-${pay.id}`,
          recordId: pay.id,
          targetSection: 'sales',
          targetSub: 'payments',
          targetLabel: 'Payment Receipts',
          date: d,
          category: 'sales',
          typeLabel: (pay.is_advance || pay.payment_type === 'Advance Paid') ? 'Advance Receipt' : 'Payment Receipt',
          icon: CreditCard,
          title: `${pay.receipt_number || pay.id} · ${pay.client_name || pay.school_name || 'Received'}`,
          meta: [pay.payment_method || pay.payment_mode || 'Settled', pay.invoice_id ? `Ref: ${pay.invoice_id}` : ''].filter(Boolean).join(' · '),
          amount: Number(pay.amount || pay.paid_amount || 0),
          amountFormatted: formatINR(pay.amount || pay.paid_amount || 0),
          details: [
            { label: 'Receipt #', value: pay.receipt_number || pay.id },
            { label: 'Received From', value: pay.client_name || pay.school_name || '-' },
            { label: 'Against Doc', value: pay.invoice_id || 'Direct' },
            { label: 'Mode', value: pay.payment_method || pay.payment_mode || 'Transfer' },
            { label: 'Type', value: (pay.is_advance || pay.payment_type === 'Advance Paid') ? 'Advance Paid' : 'Invoice Payment' },
            { label: 'Recorded By', value: pay.recorded_by_name || 'Finance' }
          ]
        });
      });

      (purchases || []).forEach(pur => {
        const d = toLocalYMD(pur.purchase_date || pur.expense_date || pur.bill_date || pur.created_at);
        if (!d) return;
        all.push({
          id: `pur-${pur.id}`,
          recordId: pur.id,
          targetSection: 'purchases',
          targetSub: 'purchases',
          targetLabel: 'Purchase Bills',
          date: d,
          category: 'purchases',
          typeLabel: 'Purchase Bill',
          icon: ShoppingBag,
          title: `${pur.bill_number || pur.id} · ${pur.vendor_name || pur.vendorName || 'Vendor'}`,
          meta: pur.status || 'Recorded',
          amount: Number(pur.grand_total || pur.amount || pur.total_amount || 0),
          amountFormatted: formatINR(pur.grand_total || pur.amount || pur.total_amount || 0),
          details: [
            { label: 'Bill #', value: pur.bill_number || pur.id },
            { label: 'Vendor', value: pur.vendor_name || pur.vendorName || '-' },
            { label: 'Status', value: pur.status || 'Pending' },
            { label: 'Paid / Due', value: `${formatINR(pur.amount_paid || 0)} / ${formatINR(pur.due_amount || 0)}` }
          ]
        });
      });

      (payouts || []).forEach(po => {
        const d = toLocalYMD(po.payout_date || po.date || po.created_at);
        if (!d) return;
        all.push({
          id: `po-${po.id}`,
          recordId: po.id,
          targetSection: 'purchases',
          targetSub: 'payouts',
          targetLabel: 'Vendor Payouts',
          date: d,
          category: 'purchases',
          typeLabel: 'Vendor Payout',
          icon: CreditCard,
          title: `${po.payout_number || po.receipt_no || po.id} · ${po.vendor_name || 'Vendor'}`,
          meta: po.payment_mode || po.status || 'Paid',
          amount: Number(po.amount || 0),
          amountFormatted: formatINR(po.amount || 0),
          details: [
            { label: 'Payout #', value: po.payout_number || po.receipt_no || po.id },
            { label: 'Vendor', value: po.vendor_name || '-' },
            { label: 'Mode', value: po.payment_mode || 'Bank Transfer' },
            { label: 'Status', value: po.status || 'Settled' }
          ]
        });
      });

      (expenses || []).forEach(exp => {
        const d = toLocalYMD(exp.expense_date || exp.created_at);
        if (!d) return;
        all.push({
          id: `exp-${exp.id}`,
          recordId: exp.id,
          targetSection: 'field',
          targetSub: 'expenses',
          targetLabel: 'Regular Expenses',
          date: d,
          category: 'expenses',
          typeLabel: 'Regular Expense',
          icon: Wallet,
          title: `${exp.canvasser_name || 'Field Team'} · ${exp.district || exp.category || 'Daily Log'}`,
          meta: exp.notes || 'Petrol / Food / Misc',
          amount: Number(exp.amount || 0),
          amountFormatted: formatINR(exp.amount || 0),
          details: [
            { label: 'Logged By', value: exp.canvasser_name || 'Field Team' },
            { label: 'Category', value: exp.category || 'Daily Log' },
            { label: 'Petrol / Food', value: `${formatINR(exp.petrol_amount || 0)} / ${formatINR(exp.food_amount || 0)}` },
            { label: 'Notes', value: exp.notes || '—' }
          ]
        });
      });

      movements.forEach(m => {
        const d = toLocalYMD(m.movement_date || m.created_at);
        if (!d) return;
        const isIn = m.direction === 'IN';
        all.push({
          id: `stk-${m.id}-${m._itemName}`,
          recordId: m.inventory_id,
          targetSection: 'purchases',
          targetSub: 'inventory',
          targetLabel: 'Stock & Inventory',
          date: d,
          category: 'stock',
          typeLabel: isIn ? 'Stock In' : 'Stock Out',
          icon: Package,
          subIcon: isIn ? ArrowDownLeft : ArrowUpRight,
          title: `${m._itemName} (${isIn ? '+' : '-'}${m.quantity} ${m._unit})`,
          meta: [m.reference_id || m.reference_no || m.source_type, m.party_name].filter(Boolean).join(' · '),
          amountFormatted: `${isIn ? '+' : '-'}${m.quantity} ${m._unit}`,
          details: [
            { label: 'Item', value: m._itemName },
            { label: 'Direction', value: `${m.direction} (${m.source_type})` },
            { label: 'Reference', value: m.reference_id || m.reference_no || '-' },
            { label: 'Party', value: m.party_name || '-' },
            { label: 'Balance After', value: `${m.balance_after ?? '-'} ${m._unit}` },
            { label: 'Actor', value: m.actor_name || 'System' }
          ]
        });
      });

      (visits || []).forEach(v => {
        const d = toLocalYMD(v.visit_date || v.created_at);
        if (d) {
          all.push({
            id: `vis-${v.id}`,
            recordId: v.id,
            targetSection: 'field',
            targetSub: 'logs',
            targetLabel: 'Field Visit Logs',
            date: d,
            category: 'field',
            typeLabel: 'Field Visit',
            icon: MapPin,
            title: `${v.school_name || 'School'} (${v.district || 'TN'})`,
            meta: [v.interest_level, v.outcome_status, v.canvasser_name ? `by ${v.canvasser_name}` : ''].filter(Boolean).join(' · '),
            details: [
              { label: 'School', value: v.school_name || '-' },
              { label: 'District', value: v.district || '-' },
              { label: 'Contact', value: [v.contact_person, v.phone].filter(Boolean).join(' · ') || '-' },
              { label: 'Interest / Outcome', value: [v.interest_level, v.outcome_status].filter(Boolean).join(' · ') || '-' },
              { label: 'Canvasser', value: v.canvasser_name || '-' },
              { label: 'Notes', value: v.notes || '—' }
            ]
          });
        }
        const fDate = toLocalYMD(v.follow_up_date);
        if (fDate) {
          all.push({
            id: `fu-${v.id}`,
            recordId: v.id,
            targetSection: 'field',
            targetSub: 'followups',
            targetLabel: 'Follow-ups Pipeline',
            date: fDate,
            category: 'field',
            typeLabel: 'Follow-up Due',
            icon: Clock,
            title: `${v.school_name || 'School'} Callback`,
            meta: [v.contact_person || 'Management', v.canvasser_name ? `by ${v.canvasser_name}` : ''].filter(Boolean).join(' · '),
            details: [
              { label: 'School', value: v.school_name || '-' },
              { label: 'Contact', value: [v.contact_person, v.phone].filter(Boolean).join(' · ') || '-' },
              { label: 'Interest', value: v.interest_level || '-' },
              { label: 'Canvasser', value: v.canvasser_name || '-' },
              { label: 'Notes', value: v.notes || '—' }
            ]
          });
        }
      });

      (letterheads || []).forEach(lh => {
        const d = toLocalYMD(lh.letter_date || lh.created_at);
        if (!d) return;
        all.push({
          id: `lh-${lh.id}`,
          recordId: lh.id,
          targetSection: 'pulse',
          targetSub: 'letterhead',
          targetLabel: 'Letterheads',
          date: d,
          category: 'letterhead',
          typeLabel: 'Letterhead',
          icon: Mail,
          title: `${lh.ref_no || lh.id} · ${lh.subject || lh.to_name || 'Official Letter'}`,
          meta: lh.to_name ? `To: ${lh.to_name}` : 'Official Correspondence',
          details: [
            { label: 'Ref #', value: lh.ref_no || lh.id },
            { label: 'Recipient', value: lh.to_name || '-' },
            { label: 'Subject', value: lh.subject || '-' },
            { label: 'Created By', value: lh.created_by || 'Staff' }
          ]
        });
      });

      setEvents(all);
    } catch (err) {
      console.error('Failed loading master activity calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllActivities();
  }, []);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'all') return events;
    return events.filter(e => e.category === categoryFilter);
  }, [events, categoryFilter]);

  const eventsByDate = useMemo(() => {
    const map = {};
    filteredEvents.forEach(ev => {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    });
    return map;
  }, [filteredEvents]);

  const calendarGrid = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon = 0 .. Sun = 6

    const cells = [];
    const prevMonthYear = month === 0 ? year - 1 : year;
    const prevMonth = month === 0 ? 11 : month - 1;
    for (let i = startOffset; i > 0; i--) {
      const dayNum = daysInPrevMonth - i + 1;
      cells.push({
        iso: formatYMD(prevMonthYear, prevMonth, dayNum),
        dayNum,
        isCurrentMonth: false
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: formatYMD(year, month, d),
        dayNum: d,
        isCurrentMonth: true
      });
    }

    const total = cells.length <= 35 ? 35 : 42;
    const nextMonthYear = month === 11 ? year + 1 : year;
    const nextMonth = month === 11 ? 0 : month + 1;
    for (let t = 1; cells.length < total; t++) {
      cells.push({
        iso: formatYMD(nextMonthYear, nextMonth, t),
        dayNum: t,
        isCurrentMonth: false
      });
    }
    return cells;
  }, [calendarMonth]);

  const monthSummary = useMemo(() => {
    const prefix = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = filteredEvents.filter(e => e.date.startsWith(prefix));
    const activeDays = new Set(inMonth.map(e => e.date)).size;
    return {
      totalEvents: inMonth.length,
      activeDays
    };
  }, [filteredEvents, calendarMonth]);

  const selectedDayEvents = eventsByDate[selectedDate] || [];
  const todayIso = useMemo(() => {
    const t = new Date();
    return formatYMD(t.getFullYear(), t.getMonth(), t.getDate());
  }, []);

  const handleJumpDay = (offset) => {
    const cur = new Date(selectedDate + 'T00:00:00');
    cur.setDate(cur.getDate() + offset);
    const iso = formatYMD(cur.getFullYear(), cur.getMonth(), cur.getDate());
    setSelectedDate(iso);
    if (cur.getMonth() !== calendarMonth.getMonth() || cur.getFullYear() !== calendarMonth.getFullYear()) {
      setCalendarMonth(new Date(cur.getFullYear(), cur.getMonth(), 1));
    }
  };

  return (
    <div className="space-y-4 selection:bg-amber-400 selection:text-black">
      {/* Top Executive Activity Calendar Header */}
      <div className="bg-[#0d0f17]/95 border border-white/[0.08] rounded-2xl px-5 py-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-300 flex items-center justify-center text-black font-black shadow-md shadow-amber-400/20 shrink-0">
            <CalendarDays className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <span className="text-white/25">·</span>
              <span className="text-xs font-mono text-amber-400 font-bold">
                {monthSummary.totalEvents} Events across {monthSummary.activeDays} Days
              </span>
            </div>
            <p className="text-xs text-white/50 mt-0.5">
              Unified timeline of invoices, quotations, purchases, regular expenses, stock movements, field visits, and letterheads.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-black/40 border border-white/10 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const t = new Date();
                setCalendarMonth(new Date(t.getFullYear(), t.getMonth(), 1));
                setSelectedDate(todayIso);
              }}
              className="px-3 py-1 rounded-lg text-xs font-bold text-amber-300 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 transition cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadAllActivities(true)}
            disabled={loading}
            className="px-3.5 py-2 bg-white/[0.04] hover:bg-white/[0.09] text-white/80 hover:text-white font-bold text-xs rounded-xl flex items-center gap-2 border border-white/[0.1] hover:border-amber-400/30 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-amber-400", loading && "animate-spin")} />
            <span>{loading ? 'Syncing...' : 'Sync Calendar'}</span>
          </button>
        </div>
        </div>
      {/* Category Filter Strip (inside title card) */}
      <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {CATEGORIES.map(cat => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition border cursor-pointer",
                active
                  ? "bg-amber-400 text-black border-amber-300 font-black"
                  : "bg-white/[0.04] text-white/65 hover:text-white border-white/[0.08] hover:border-white/20"
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </div>
      </div>

      {/* Main Split Workspace: Monthly Grid (8 cols) + Selected Date Feed (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Calendar Grid */}
        <div className="xl:col-span-8 bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-3 sm:p-4 shadow-xl space-y-2">
          <div className="grid grid-cols-7 gap-1.5 text-center pb-1.5 border-b border-white/[0.06]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => (
              <div
                key={day}
                className={cn(
                  "text-[10px] font-black uppercase tracking-wider py-0.5",
                  idx >= 5 ? "text-amber-400/75" : "text-white/45"
                )}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarGrid.map((cell) => {
              const dayList = eventsByDate[cell.iso] || [];
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;

              // Group counts by category for clean cell summary
              const countsByCat = {};
              dayList.forEach(ev => {
                countsByCat[ev.category] = (countsByCat[ev.category] || 0) + 1;
              });

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={cn(
                    "min-h-[82px] sm:min-h-[96px] rounded-xl p-2 border text-left flex flex-col justify-between transition cursor-pointer",
                    isSelected
                      ? "bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/40"
                      : cell.isCurrentMonth
                      ? "bg-black/35 border-white/[0.06] hover:border-white/20 hover:bg-white/[0.03]"
                      : "bg-black/15 border-white/[0.03] opacity-40 hover:opacity-70"
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={cn(
                      "text-xs font-mono font-bold",
                      isToday ? "px-1.5 py-0.5 rounded-md bg-amber-400 text-black font-black" : isSelected ? "text-amber-300" : "text-white/85"
                    )}>
                      {cell.dayNum}
                    </span>
                    {dayList.length > 0 && (
                      <span className="text-[10px] font-mono font-bold text-white/50">
                        {dayList.length}
                      </span>
                    )}
                  </div>

                  {dayList.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(countsByCat).slice(0, 4).map(([cat, cnt]) => {
                        const st = CATEGORY_STYLE[cat] || CATEGORY_STYLE.sales;
                        return (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1 text-[9px] font-mono text-white/80 bg-white/[0.05] px-1.5 py-0.5 rounded"
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", st.dot)} />
                            <span>{cnt}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Activity Timeline */}
        <div className="xl:col-span-4 bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                Day Activity Log
              </span>
              <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                {formatAppDate(selectedDate)}
              </h3>
            </div>

            <div className="flex items-center gap-1 bg-black/40 border border-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handleJumpDay(-1)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Previous Day"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleJumpDay(1)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Next Day"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading && events.length === 0 ? (
            <div className="py-12 text-center text-xs text-white/50">
              <RefreshCw className="w-5 h-5 animate-spin text-amber-400 mx-auto mb-2" />
              Loading workspace activity...
            </div>
          ) : selectedDayEvents.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <CalendarDays className="w-8 h-8 text-white/15 mx-auto" />
              <p className="text-xs font-bold text-white/70">No logged activity on this date</p>
              <p className="text-[11px] text-white/40">Select another highlighted date to inspect records.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
              {selectedDayEvents.map(ev => {
                const Icon = ev.icon || FileText;
                const st = CATEGORY_STYLE[ev.category] || CATEGORY_STYLE.sales;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="w-full text-left p-3 rounded-xl bg-black/35 border border-white/[0.07] hover:bg-white/[0.04] hover:border-amber-400/35 transition space-y-1 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn("inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide", st.text)}>
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>{ev.typeLabel}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {ev.amountFormatted && (
                          <span className="text-xs font-mono font-black text-white">
                            {ev.amountFormatted}
                          </span>
                        )}
                        <ExternalLink className="w-3 h-3 text-white/30 group-hover:text-amber-400 transition-colors" />
                      </div>
                    </div>
                    <p className="text-xs font-bold text-white leading-snug">{ev.title}</p>
                    {ev.meta && (
                      <p className="text-[11px] text-white/50 truncate">{ev.meta}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Activity Drill-Down Detail Modal */}
      {selectedEvent && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 ui-backdrop-enter"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 ui-modal-enter"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
              <div className="space-y-1">
                <span className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                  (CATEGORY_STYLE[selectedEvent.category] || CATEGORY_STYLE.sales).badge
                )}>
                  {selectedEvent.typeLabel}
                </span>
                <h3 className="text-base font-black text-white leading-snug">{selectedEvent.title}</h3>
                <p className="text-xs text-gray-400 font-mono">{formatAppDate(selectedEvent.date)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedEvent.amountFormatted && (
              <div className="p-3.5 rounded-2xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-200">Value / Quantity</span>
                <span className="text-lg font-black font-mono text-amber-300">{selectedEvent.amountFormatted}</span>
              </div>
            )}

            <div className="space-y-2 bg-white/[0.02] border border-white/10 rounded-2xl p-3.5">
              {(selectedEvent.details || []).map((row, idx) => (
                <div key={idx} className="flex items-start justify-between gap-4 text-xs py-1 border-b border-white/[0.05] last:border-b-0">
                  <span className="text-gray-400 shrink-0">{row.label}</span>
                  <span className="text-white font-semibold text-right break-words">{row.value}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                Close
              </button>
              {onNavigateActivity && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedEvent;
                    setSelectedEvent(null);
                    onNavigateActivity(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-1.5 shadow-lg shadow-amber-400/20 cursor-pointer"
                >
                  <span>Go to {selectedEvent.targetLabel || 'Module'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
