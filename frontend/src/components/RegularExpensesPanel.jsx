import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Fuel, Utensils, Wallet, Search, Download, Plus, Edit2, Trash2,
  TrendingUp, Users, Calendar, X, BarChart3, Camera, Eye, Loader2,
  LayoutGrid, Table as TableIcon
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { mockApi } from '../mockApi';
import AestheticSelect from './AestheticSelect';
import AestheticDatePicker from './AestheticDatePicker';
import { cn } from '../lib/utils';
import { compressImage } from '../lib/imageUtils';

const CATEGORY_COLORS = {
  Petrol: '#f59e0b',
  Food: '#38bdf8',
  Other: '#a855f7'
};

const CANVASSER_PALETTE = ['#f59e0b', '#38bdf8', '#10b981', '#a855f7', '#fb7185', '#eab308'];

function getWeekLabel(dateStr) {
  if (!dateStr) return 'Unknown';
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return dateStr;
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d);
  monday.setDate(diff);
  return monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function RegularExpensesPanel({
  expenses = [],
  onRefresh,
  currentUser,
  showToast,
  formatINR
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [canvasserFilter, setCanvasserFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showCharts, setShowCharts] = useState(true);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const [formData, setFormData] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    district: '',
    petrol_amount: '',
    food_amount: '',
    other_expenses: [], // [{ id, name, amount }]
    attachments: [],    // [{ url, name, fileId }]
    notes: '',
    canvasser_name: currentUser?.name || ''
  });

  const canvasserOptions = useMemo(() => {
    const names = Array.from(new Set(expenses.map(e => e.canvasser_name).filter(Boolean))).sort();
    return [{ value: 'All', label: 'All Canvassers' }, ...names.map(n => ({ value: n, label: n }))];
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q ||
        (e.canvasser_name || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q) ||
        (e.district || '').toLowerCase().includes(q) ||
        (Array.isArray(e.other_expenses) && e.other_expenses.some(o => (o.name || '').toLowerCase().includes(q)));
      const matchCanvasser = canvasserFilter === 'All' || e.canvasser_name === canvasserFilter;
      const matchFrom = !dateFrom || (e.expense_date && e.expense_date >= dateFrom);
      const matchTo = !dateTo || (e.expense_date && e.expense_date <= dateTo);
      return matchSearch && matchCanvasser && matchFrom && matchTo;
    });
  }, [expenses, searchTerm, canvasserFilter, dateFrom, dateTo]);

  // Metrics & Trends
  const metrics = useMemo(() => {
    const total = filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const petrol = filteredExpenses.reduce((s, e) => s + (Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0)), 0);
    const food = filteredExpenses.reduce((s, e) => s + (Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0)), 0);
    const other = Math.max(0, total - petrol - food);

    // By canvasser (Who spends more)
    const byCanvasserMap = {};
    filteredExpenses.forEach(e => {
      const name = e.canvasser_name || 'Unknown';
      if (!byCanvasserMap[name]) byCanvasserMap[name] = { name, Petrol: 0, Food: 0, Other: 0, total: 0, count: 0 };
      const p = Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0);
      const f = Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0);
      const o = Math.max(0, (Number(e.amount) || 0) - p - f);

      byCanvasserMap[name].Petrol += p;
      byCanvasserMap[name].Food += f;
      byCanvasserMap[name].Other += o;
      byCanvasserMap[name].total += (Number(e.amount) || 0);
      byCanvasserMap[name].count += 1;
    });
    const byCanvasser = Object.values(byCanvasserMap).sort((a, b) => b.total - a.total);
    const topSpender = byCanvasser[0] || null;

    // Weekly spendings per canvasser
    const weekMap = {};
    const canvasserNames = byCanvasser.map(c => c.name).slice(0, 5);
    filteredExpenses.forEach(e => {
      const wk = getWeekLabel(e.expense_date);
      if (!weekMap[wk]) {
        weekMap[wk] = { week: wk, sortKey: e.expense_date || '' };
        canvasserNames.forEach(n => { weekMap[wk][n] = 0; });
      }
      const name = e.canvasser_name || 'Unknown';
      if (canvasserNames.includes(name)) {
        weekMap[wk][name] = (weekMap[wk][name] || 0) + (Number(e.amount) || 0);
      }
    });
    const weeklyTrend = Object.values(weekMap).sort((a, b) => a.sortKey.localeCompare(b.sortKey)).slice(-8);

    const categoryPie = [
      { name: 'Petrol', value: petrol },
      { name: 'Food', value: food },
      { name: 'Other', value: other }
    ].filter(c => c.value > 0);

    return { total, petrol, food, other, byCanvasser, topSpender, weeklyTrend, canvasserNames, categoryPie };
  }, [filteredExpenses]);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      expense_date: new Date().toISOString().split('T')[0],
      district: '',
      petrol_amount: '',
      food_amount: '',
      other_expenses: [],
      attachments: [],
      notes: '',
      canvasser_name: currentUser?.name || ''
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (exp) => {
    setEditingId(exp.id);
    let others = [];
    if (Array.isArray(exp.other_expenses)) others = exp.other_expenses;
    else if (typeof exp.other_expenses === 'string') {
      try { others = JSON.parse(exp.other_expenses); } catch {}
    }
    let atts = [];
    if (Array.isArray(exp.attachments)) atts = exp.attachments;
    else if (typeof exp.attachments === 'string') {
      try { atts = JSON.parse(exp.attachments); } catch {}
    }

    setFormData({
      expense_date: exp.expense_date || new Date().toISOString().split('T')[0],
      district: exp.district || '',
      petrol_amount: exp.petrol_amount ? String(exp.petrol_amount) : (exp.category === 'Petrol' ? String(exp.amount) : ''),
      food_amount: exp.food_amount ? String(exp.food_amount) : (exp.category === 'Food' ? String(exp.amount) : ''),
      other_expenses: others.map((o, idx) => ({ id: o.id || `oth_${idx}`, name: o.name || '', amount: String(o.amount || '') })),
      attachments: atts,
      notes: exp.notes || '',
      canvasser_name: exp.canvasser_name || currentUser?.name || ''
    });
    setModalOpen(true);
  };

  const handleAddOtherExpenseItem = () => {
    setFormData(prev => ({
      ...prev,
      other_expenses: [...(prev.other_expenses || []), { id: `oth_${Date.now()}`, name: '', amount: '' }]
    }));
  };

  const handleUpdateOtherExpenseItem = (index, field, value) => {
    setFormData(prev => {
      const copy = [...(prev.other_expenses || [])];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, other_expenses: copy };
    });
  };

  const handleRemoveOtherExpenseItem = (index) => {
    setFormData(prev => ({
      ...prev,
      other_expenses: (prev.other_expenses || []).filter((_, i) => i !== index)
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingReceipt(true);
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const compressedBase64 = await compressImage(file, 1600, 1600, 0.8);
        const res = await mockApi.uploadImage({
          image: compressedBase64,
          fileName: file.name,
          schoolName: formData.district || 'Expense Proof',
          visitId: `EXP-${formData.expense_date}`
        });
        if (res?.url) {
          setFormData(prev => ({
            ...prev,
            attachments: [...(prev.attachments || []), { url: res.url, name: file.name, fileId: res.fileId }]
          }));
        }
      }
      showToast('Bill proof image uploaded to Cloud.');
    } catch (err) {
      showToast(err.message || 'Failed to upload proof image.');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (index) => {
    setFormData(prev => ({
      ...prev,
      attachments: (prev.attachments || []).filter((_, i) => i !== index)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const pAmt = Number(formData.petrol_amount) || 0;
    const fAmt = Number(formData.food_amount) || 0;
    const validOthers = (formData.other_expenses || [])
      .filter(o => o.name && Number(o.amount) > 0)
      .map(o => ({ ...o, amount: Number(o.amount) }));
    const othersSum = validOthers.reduce((s, itm) => s + (Number(itm.amount) || 0), 0);
    const totalDaily = pAmt + fAmt + othersSum;

    if (!formData.expense_date) {
      showToast('Please select a valid date.');
      return;
    }
    if (totalDaily <= 0) {
      showToast('Please enter at least one expense amount.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        expense_date: formData.expense_date,
        district: formData.district || '',
        petrol_amount: pAmt,
        food_amount: fAmt,
        other_expenses: validOthers,
        attachments: formData.attachments || [],
        notes: formData.notes || '',
        amount: totalDaily,
        category: 'Daily Log',
        canvasser_id: currentUser?.id,
        canvasser_name: formData.canvasser_name || currentUser?.name || 'Admin'
      };
      if (editingId) {
        await mockApi.updateRegularExpense(editingId, payload);
        showToast('Daily expense log updated.');
      } else {
        await mockApi.addRegularExpense(payload);
        showToast('Daily expense log created.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to save regular expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this regular expense log?')) return;
    try {
      await mockApi.deleteRegularExpense(id);
      showToast('Regular expense removed.');
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to delete expense.');
    }
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Date', 'Canvasser', 'Petrol (INR)', 'Food (INR)', 'Others (INR)', 'Total Amount (INR)', 'District', 'Notes'];
    const rows = filteredExpenses.map(e => {
      const p = Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0);
      const f = Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0);
      const o = Math.max(0, (Number(e.amount) || 0) - p - f);
      return [
        e.id,
        e.expense_date,
        `"${e.canvasser_name || ''}"`,
        p,
        f,
        o,
        e.amount,
        `"${e.district || ''}"`,
        `"${(e.notes || '').replace(/"/g, '""')}"`
      ];
    });
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `Regular_Expenses_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${filteredExpenses.length} expense logs to CSV.`);
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Cards (Central Visit Logs Card Pattern) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Total Regular Spend</span>
            <Wallet className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-white mt-1.5">{formatINR(metrics.total)}</div>
          <div className="text-[11px] text-amber-400/90 mt-0.5 font-mono">{filteredExpenses.length} logged entries</div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Petrol Spend</span>
            <Fuel className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-amber-300 mt-1.5">{formatINR(metrics.petrol)}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            {metrics.total > 0 ? Math.round((metrics.petrol / metrics.total) * 100) : 0}% of total spend
          </div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Food Spend</span>
            <Utensils className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-xl font-black font-mono text-sky-300 mt-1.5">{formatINR(metrics.food)}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            {metrics.total > 0 ? Math.round((metrics.food / metrics.total) * 100) : 0}% of total spend
          </div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Top Spender</span>
            <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-base font-black text-white mt-1.5 truncate">
            {metrics.topSpender ? metrics.topSpender.name : '—'}
          </div>
          <div className="text-[11px] text-amber-400 font-mono mt-0.5">
            {metrics.topSpender ? `${formatINR(metrics.topSpender.total)} (${metrics.topSpender.count} logs)` : 'No logs yet'}
          </div>
        </div>
      </div>

      {/* Compact Trends & Analytics Row */}
      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-black uppercase tracking-wider text-white">Spend Trends &amp; Canvasser Breakdown</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowCharts(!showCharts)}
            className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
          >
            {showCharts ? 'Collapse Charts' : 'Show Charts'}
          </button>
        </div>

        {showCharts && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Chart 1: Who Spends More (Canvasser Leaderboard) */}
            <div className="lg:col-span-5 bg-white/[0.02] border border-white/[0.05] rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">Who Spends More (By Canvasser)</div>
              {metrics.byCanvasser.length === 0 ? (
                <div className="h-[175px] flex items-center justify-center text-xs text-gray-500">No expense data yet</div>
              ) : (
                <div className="h-[175px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.byCanvasser.slice(0, 6)} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#12141c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }}
                        formatter={(v) => formatINR(v)}
                      />
                      <Bar dataKey="Petrol" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Food" stackId="a" fill="#38bdf8" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Other" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 2: Weekly Canvasser Spendings */}
            <div className="lg:col-span-5 bg-white/[0.02] border border-white/[0.05] rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">Weekly Spendings per Canvasser</div>
              {metrics.weeklyTrend.length === 0 ? (
                <div className="h-[175px] flex items-center justify-center text-xs text-gray-500">No weekly trend yet</div>
              ) : (
                <div className="h-[175px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.weeklyTrend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="week" tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#12141c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }}
                        formatter={(v) => formatINR(v)}
                      />
                      {metrics.canvasserNames.map((name, idx) => (
                        <Bar key={name} dataKey={name} fill={CANVASSER_PALETTE[idx % CANVASSER_PALETTE.length]} radius={[3, 3, 0, 0]} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 3: Category Split */}
            <div className="lg:col-span-2 bg-white/[0.02] border border-white/[0.05] rounded-2xl p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Category Split</div>
              {metrics.categoryPie.length === 0 ? (
                <div className="h-[175px] flex items-center justify-center text-xs text-gray-500">—</div>
              ) : (
                <div className="h-[175px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={metrics.categoryPie}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={32}
                        outerRadius={52}
                        paddingAngle={3}
                      >
                        {metrics.categoryPie.map((entry) => (
                          <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#94a3b8'} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#12141c', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '11px' }}
                        formatter={(v) => formatINR(v)}
                      />
                      <Legend wrapperStyle={{ fontSize: '10px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Central Visit Logs Style Filter & Register Container */}
      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="text-xs text-white/60 shrink-0">
            Showing <strong className="text-white font-mono font-bold">{filteredExpenses.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{expenses.length}</strong> Daily Regular Expense Logs
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-52 shrink-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search canvasser, notes, district..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
              />
            </div>

            <div className="w-40 shrink-0">
              <AestheticSelect
                value={canvasserFilter}
                onChange={setCanvasserFilter}
                options={canvasserOptions}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-1.5 text-xs text-gray-200"
              />
            </div>

            {/* View Mode Toggle: Cards vs Table */}
            <div className="flex items-center bg-white/[0.03] border border-white/10 rounded-xl p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn(
                  "p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer",
                  viewMode === 'cards'
                    ? "bg-amber-400/20 text-amber-300 font-bold shadow-sm"
                    : "text-gray-400 hover:text-white"
                )}
                title="Cards View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="text-[11px]">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  "p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer",
                  viewMode === 'table'
                    ? "bg-amber-400/20 text-amber-300 font-bold shadow-sm"
                    : "text-gray-400 hover:text-white"
                )}
                title="Table View"
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span className="text-[11px]">Table</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-400/20 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Log Daily Expense</span>
            </button>
          </div>
        </div>

        {/* ── CARD VIEW (Central Visit Logs Card Pattern) ── */}
        {viewMode === 'cards' && (
          <div>
            {filteredExpenses.length === 0 ? (
              <div className="py-14 text-center text-gray-400">
                <Wallet className="w-10 h-10 mx-auto mb-2 text-white/20" />
                <p className="text-sm font-semibold text-white/60">No regular expenses logged</p>
                <p className="text-xs text-white/40 mt-1">Daily field expenses logged by canvassers will appear here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredExpenses.map((exp) => {
                  const pAmt = Number(exp.petrol_amount) || (exp.category === 'Petrol' ? Number(exp.amount) : 0);
                  const fAmt = Number(exp.food_amount) || (exp.category === 'Food' ? Number(exp.amount) : 0);
                  let others = [];
                  if (Array.isArray(exp.other_expenses)) others = exp.other_expenses;
                  else if (typeof exp.other_expenses === 'string') {
                    try { others = JSON.parse(exp.other_expenses); } catch {}
                  }
                  let atts = [];
                  if (Array.isArray(exp.attachments)) atts = exp.attachments;
                  else if (typeof exp.attachments === 'string') {
                    try { atts = JSON.parse(exp.attachments); } catch {}
                  }

                  return (
                    <div
                      key={exp.id}
                      className="bg-[#0f1118] hover:bg-[#131622] p-4 sm:p-5 rounded-3xl border border-white/[0.08] hover:border-amber-400/30 shadow-xl space-y-3 relative transition-all duration-200 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        {/* Header: Date + Canvasser Name & Grand Total */}
                        <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white truncate">{exp.canvasser_name}</div>
                            <div className="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5">
                              <Calendar className="w-3 h-3 text-amber-400" />
                              <span className="font-mono">{exp.expense_date}</span>
                              {exp.district && (
                                <>
                                  <span>·</span>
                                  <span className="text-[11px] text-amber-300/80 truncate">{exp.district}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/30 font-mono font-black text-amber-400 text-sm shrink-0">
                            {formatINR(exp.amount)}
                          </div>
                        </div>

                        {/* Itemized Financial Ledger Breakdown (NO BADGES) */}
                        <div className="bg-black/35 rounded-2xl p-3 border border-white/[0.05] space-y-2">
                          {pAmt > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-300 flex items-center gap-2 font-medium">
                                <Fuel className="w-3.5 h-3.5 text-amber-400/90" />
                                <span>Petrol &amp; Fuel</span>
                              </span>
                              <span className="font-mono font-bold text-white">{formatINR(pAmt)}</span>
                            </div>
                          )}
                          {fAmt > 0 && (
                            <div className={cn(
                              "flex items-center justify-between text-xs font-medium",
                              pAmt > 0 && "pt-1.5 border-t border-white/[0.04]"
                            )}>
                              <span className="text-gray-300 flex items-center gap-2">
                                <Utensils className="w-3.5 h-3.5 text-sky-400/90" />
                                <span>Food &amp; Refreshments</span>
                              </span>
                              <span className="font-mono font-bold text-white">{formatINR(fAmt)}</span>
                            </div>
                          )}
                          {others.map((oth, oIdx) => (
                            <div
                              key={oth.id || oIdx}
                              className={cn(
                                "flex items-center justify-between text-xs font-medium",
                                (pAmt > 0 || fAmt > 0 || oIdx > 0) && "pt-1.5 border-t border-white/[0.04]"
                              )}
                            >
                              <span className="text-gray-300 flex items-center gap-2">
                                <Wallet className="w-3.5 h-3.5 text-purple-400/90" />
                                <span className="truncate max-w-[150px]">{oth.name || 'Other Expense'}</span>
                              </span>
                              <span className="font-mono font-bold text-white">{formatINR(oth.amount)}</span>
                            </div>
                          ))}
                        </div>

                        {/* Notes */}
                        {exp.notes && (
                          <p className="text-xs text-gray-400 bg-white/[0.02] border border-white/[0.04] rounded-xl p-2 italic line-clamp-2">
                            "{exp.notes}"
                          </p>
                        )}

                        {/* Attached Bill Proofs Gallery */}
                        {atts.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400 flex items-center gap-1">
                              <Camera className="w-3 h-3 text-amber-400" />
                              <span>Bill Proofs ({atts.length})</span>
                            </div>
                            <div className="flex items-center gap-2 overflow-x-auto py-1">
                              {atts.map((att, aIdx) => (
                                <div
                                  key={aIdx}
                                  onClick={() => setLightboxUrl(att.url)}
                                  className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/10 hover:border-amber-400/60 transition-all cursor-pointer shrink-0 shadow-md group"
                                  title="View full proof image"
                                >
                                  <img src={att.url} alt={att.name || 'Proof'} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                  <div className="absolute inset-0 bg-black/30 group-hover:bg-transparent transition-colors flex items-center justify-center">
                                    <Eye className="w-3 h-3 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.05] text-xs">
                        <span className="text-[10px] font-mono text-gray-500 truncate max-w-[120px]">{exp.id}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(exp)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-300 cursor-pointer"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(exp.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TABLE VIEW (Refrens Center-Padding Grid) ── */}
        {viewMode === 'table' && (
          <div className="overflow-x-auto rounded-2xl border border-white/5">
            <table className="w-full text-left text-xs border-separate border-spacing-0">
              <thead>
                <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3 w-10 text-center align-middle">#</th>
                  <th className="py-3 px-3 text-center align-middle">Date</th>
                  <th className="py-3 px-4 text-center align-middle">Canvasser</th>
                  <th className="py-3 px-3 text-center align-middle">District / Route</th>
                  <th className="py-3 px-3 text-center align-middle">Petrol</th>
                  <th className="py-3 px-3 text-center align-middle">Food</th>
                  <th className="py-3 px-3 text-center align-middle">Others</th>
                  <th className="py-3 px-3 text-center align-middle">Bill Proof</th>
                  <th className="py-3 px-3 text-center align-middle">Day Total</th>
                  <th className="py-3 px-4 text-center align-middle">Notes</th>
                  <th className="py-3 px-3 text-center align-middle">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-gray-400">
                      <Wallet className="w-9 h-9 mx-auto mb-2 text-white/20" />
                      <p className="text-sm font-semibold text-white/60">No regular expenses logged</p>
                      <p className="text-xs text-white/40 mt-1">Expenses logged by canvassers will appear here.</p>
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp, idx) => {
                    const pAmt = Number(exp.petrol_amount) || (exp.category === 'Petrol' ? Number(exp.amount) : 0);
                    const fAmt = Number(exp.food_amount) || (exp.category === 'Food' ? Number(exp.amount) : 0);
                    let others = [];
                    if (Array.isArray(exp.other_expenses)) others = exp.other_expenses;
                    else if (typeof exp.other_expenses === 'string') {
                      try { others = JSON.parse(exp.other_expenses); } catch {}
                    }
                    let atts = [];
                    if (Array.isArray(exp.attachments)) atts = exp.attachments;
                    else if (typeof exp.attachments === 'string') {
                      try { atts = JSON.parse(exp.attachments); } catch {}
                    }

                    return (
                      <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-6 px-3 text-center align-middle text-gray-500 font-mono text-xs">{idx + 1}</td>
                        <td className="py-6 px-3 text-center align-middle text-gray-300 font-mono text-xs whitespace-nowrap">{exp.expense_date}</td>
                        <td className="py-6 px-4 text-center align-middle font-bold text-white text-xs whitespace-nowrap">{exp.canvasser_name}</td>
                        <td className="py-6 px-3 text-center align-middle text-gray-300 text-xs">{exp.district || '-'}</td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-amber-300 font-bold whitespace-nowrap">
                          {pAmt > 0 ? formatINR(pAmt) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-sky-300 font-bold whitespace-nowrap">
                          {fAmt > 0 ? formatINR(fAmt) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle text-xs text-purple-300 whitespace-nowrap">
                          {others.length > 0 ? (
                            <span title={others.map(o => `${o.name}: ₹${o.amount}`).join(', ')}>
                              {others.map(o => o.name).join(', ')} ({formatINR(others.reduce((s, o) => s + (Number(o.amount) || 0), 0))})
                            </span>
                          ) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                          {atts.length > 0 ? (
                            <div className="flex items-center justify-center gap-1">
                              {atts.map((att, aIdx) => (
                                <img
                                  key={aIdx}
                                  src={att.url}
                                  alt="proof"
                                  onClick={() => setLightboxUrl(att.url)}
                                  className="w-7 h-7 rounded-lg object-cover border border-white/15 hover:border-amber-400 cursor-pointer shadow-sm"
                                  title="View proof image"
                                />
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-600">-</span>
                          )}
                        </td>
                        <td className="py-6 px-3 text-center align-middle font-mono font-black text-amber-400 text-xs whitespace-nowrap">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="py-6 px-4 text-center align-middle text-gray-400 text-xs max-w-[200px] truncate">{exp.notes || '-'}</td>
                        <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(exp)}
                              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-300 cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(exp.id)}
                              className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Regular Expense Modal (Daily Log Format) */}
      {modalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleSave}
            className="relative w-full max-w-lg bg-[#12141f] border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl z-10 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <span>{editingId ? 'Edit Daily Regular Expense' : 'Log Daily Regular Expense'}</span>
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Date</label>
                <AestheticDatePicker
                  value={formData.expense_date}
                  onChange={(val) => setFormData(p => ({ ...p, expense_date: val }))}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Canvasser</label>
                <input
                  type="text"
                  placeholder="Canvasser Name"
                  value={formData.canvasser_name}
                  onChange={(e) => setFormData(p => ({ ...p, canvasser_name: e.target.value }))}
                  className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">District / Route</label>
              <input
                type="text"
                placeholder="e.g. Salem - Namakkal Route"
                value={formData.district}
                onChange={(e) => setFormData(p => ({ ...p, district: e.target.value }))}
                className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Core Expenses: Petrol & Food */}
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-3.5 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">Core Expenses</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1 flex items-center gap-1">
                    <Fuel className="w-3 h-3 text-amber-400" /> Petrol (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0"
                    value={formData.petrol_amount}
                    onChange={(e) => setFormData(p => ({ ...p, petrol_amount: e.target.value }))}
                    className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-amber-300 placeholder-gray-600 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1 flex items-center gap-1">
                    <Utensils className="w-3 h-3 text-sky-400" /> Food (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0"
                    value={formData.food_amount}
                    onChange={(e) => setFormData(p => ({ ...p, food_amount: e.target.value }))}
                    className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-sky-300 placeholder-gray-600 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Others Section */}
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <Wallet className="w-3 h-3 text-purple-400" />
                  <span>Other Expenses (Named)</span>
                </span>
                <button
                  type="button"
                  onClick={handleAddOtherExpenseItem}
                  className="px-2 py-1 rounded-lg bg-purple-400/15 hover:bg-purple-400/25 text-purple-300 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Item</span>
                </button>
              </div>

              {(formData.other_expenses || []).length === 0 ? (
                <p className="text-[11px] text-gray-500 italic">No other expenses added.</p>
              ) : (
                <div className="space-y-2">
                  {formData.other_expenses.map((item, idx) => (
                    <div key={item.id || idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Item name (e.g. Toll / Parking)"
                        value={item.name}
                        onChange={(e) => handleUpdateOtherExpenseItem(idx, 'name', e.target.value)}
                        className="flex-1 bg-[#0c0d15] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-purple-400"
                      />
                      <div className="w-24 shrink-0 relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs font-mono">₹</span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0"
                          value={item.amount}
                          onChange={(e) => handleUpdateOtherExpenseItem(idx, 'amount', e.target.value)}
                          className="w-full bg-[#0c0d15] border border-white/10 rounded-xl pl-6 pr-2 py-1.5 text-xs font-mono font-bold text-white placeholder-gray-600 focus:outline-none focus:border-purple-400"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveOtherExpenseItem(idx)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bill Proofs (ImageKit Cloud Upload) */}
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                  <Camera className="w-3 h-3 text-amber-400" />
                  <span>Bill Proofs &amp; Receipts</span>
                </span>
                <label className={cn(
                  "px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer",
                  uploadingReceipt
                    ? "bg-amber-400/20 text-amber-300 animate-pulse pointer-events-none"
                    : "bg-white/[0.06] hover:bg-white/[0.12] text-amber-300 border border-white/10"
                )}>
                  {uploadingReceipt ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" />
                      <span>Upload Proof</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingReceipt}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {(formData.attachments || []).length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {formData.attachments.map((att, idx) => (
                    <div key={idx} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-square bg-black/40">
                      <img
                        src={att.url}
                        alt={att.name || 'Receipt'}
                        onClick={() => setLightboxUrl(att.url)}
                        className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(idx)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-black/75 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                        title="Delete attachment"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Notes / Remarks</label>
              <input
                type="text"
                placeholder="Optional remarks..."
                value={formData.notes}
                onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))}
                className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Total Badge in Modal */}
            {(() => {
              const p = Number(formData.petrol_amount) || 0;
              const f = Number(formData.food_amount) || 0;
              const o = (formData.other_expenses || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
              const grandTotal = p + f + o;
              return (
                <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl p-3 flex items-center justify-between">
                  <div className="text-[11px] font-bold uppercase text-amber-300">Grand Total:</div>
                  <div className="text-lg font-black font-mono text-amber-400">{formatINR(grandTotal)}</div>
                </div>
              );
            })()}

            <button
              type="submit"
              disabled={saving || uploadingReceipt}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider cursor-pointer shadow-lg shadow-amber-400/20 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              {saving ? 'Saving...' : (editingId ? 'Update Daily Log' : 'Save Daily Expense Log')}
            </button>
          </form>
        </div>,
        document.body
      )}

      {/* Lightbox Modal */}
      {lightboxUrl && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md" onClick={() => setLightboxUrl(null)}>
          <div className="relative max-w-2xl max-h-[90vh] bg-[#0c0d15] border border-white/20 rounded-3xl p-3 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-black/70 hover:bg-white/20 text-white transition-colors cursor-pointer z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Bill Proof"
              className="w-full h-auto max-h-[82vh] object-contain rounded-2xl"
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
