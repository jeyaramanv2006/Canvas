import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Fuel, Utensils, Wallet, Search, Download, Plus, Edit2, Trash2,
  TrendingUp, Users, Calendar, X, BarChart3, Camera, Eye, Loader2,
  LayoutGrid, Table as TableIcon, ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  Building2, MapPin, Phone, User, Clock, CheckCircle2, CalendarDays,
  Target, Award, Zap, Layers, Sparkles, ArrowUpDown, PieChart as PieChartIcon,
  Truck, Package, FileText
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { mockApi } from '../mockApi';
import AestheticSelect from './AestheticSelect';
import AestheticDatePicker from './AestheticDatePicker';
import ConfirmationModal from './ConfirmationModal';
import { cn, formatRelativeExpenseDate } from '../lib/utils';
import { compressImage } from '../lib/imageUtils';

const CATEGORY_COLORS = {
  Petrol: '#f59e0b', // Amber Gold
  Food: '#38bdf8',   // Sky Cyan
  Other: '#a855f7'   // Violet Purple
};

const CANVASSER_PALETTE = [
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#38bdf8', // Sky
  '#8b5cf6', // Violet
  '#f43f5e', // Rose Coral
  '#14b8a6', // Teal
  '#eab308', // Gold
  '#6366f1', // Indigo
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#84cc16', // Lime
  '#a855f7'  // Purple
];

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
  invoices = [],
  visits: propVisits = null,
  onRefresh,
  currentUser,
  showToast,
  formatINR,
  initialViewMode = 'cards',
  hideSummaryCards = false
}) {
  const isAdminOrCeo = ['admin', 'ceo'].includes(String(currentUser?.role || '').toLowerCase());
  const invoiceOptions = useMemo(() => {
    const list = Array.isArray(invoices) ? invoices : [];
    return [
      { value: '', label: 'None (Not linked to invoice)' },
      ...list.map(inv => ({
        value: inv.id,
        label: `${inv.id} · ${inv.school_name || 'School'}`
      }))
    ];
  }, [invoices]);
  const [searchTerm, setSearchTerm] = useState('');
  const [canvasserFilter, setCanvasserFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showCharts, setShowCharts] = useState(false); // Collapsed by default
  const [trendsTab, setTrendsTab] = useState('leaderboard'); // 'leaderboard' | 'roi' | 'rhythm'
  const [viewMode, setViewMode] = useState(initialViewMode === 'table' ? 'table' : 'cards'); // 'cards' | 'table'

  const [fetchedVisits, setFetchedVisits] = useState([]);
  const [loadingVisits, setLoadingVisits] = useState(false);

  // Big Calendar Month & Selected Date
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [dayModalOpen, setDayModalOpen] = useState(false);

  const handleJumpDay = (offset) => {
    if (!selectedCalendarDate) return;
    const current = new Date(selectedCalendarDate + 'T00:00:00');
    current.setDate(current.getDate() + offset);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    const nextIso = `${y}-${m}-${d}`;
    setSelectedCalendarDate(nextIso);
    if (current.getMonth() !== calendarMonth.getMonth() || current.getFullYear() !== calendarMonth.getFullYear()) {
      setCalendarMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    }
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const [formData, setFormData] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    district: '',
    petrol_amount: '',
    food_amount: '',
    delivery_charges: '',
    sampling_charges: '',
    linked_invoice_id: '',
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
    const list = expenses.filter(e => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q ||
        (e.canvasser_name || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q) ||
        (e.district || '').toLowerCase().includes(q) ||
        (e.linked_invoice_id || '').toLowerCase().includes(q) ||
        (Array.isArray(e.other_expenses) && e.other_expenses.some(o => (o.name || '').toLowerCase().includes(q)));
      const matchCanvasser = canvasserFilter === 'All' || e.canvasser_name === canvasserFilter;
      const matchFrom = !dateFrom || (e.expense_date && e.expense_date >= dateFrom);
      const matchTo = !dateTo || (e.expense_date && e.expense_date <= dateTo);
      return matchSearch && matchCanvasser && matchFrom && matchTo;
    });
    return [...list].sort((a, b) => {
      const dateA = new Date(a.expense_date || a.created_at || 0).getTime() || 0;
      const dateB = new Date(b.expense_date || b.created_at || 0).getTime() || 0;
      const totalA = (Number(a.petrol_amount) || 0) + (Number(a.food_amount) || 0) + (Number(a.delivery_charges) || 0) + (Number(a.sampling_charges) || 0) + (Array.isArray(a.other_expenses) ? a.other_expenses.reduce((s, o) => s + (Number(o.amount) || 0), 0) : 0);
      const totalB = (Number(b.petrol_amount) || 0) + (Number(b.food_amount) || 0) + (Number(b.delivery_charges) || 0) + (Number(b.sampling_charges) || 0) + (Array.isArray(b.other_expenses) ? b.other_expenses.reduce((s, o) => s + (Number(o.amount) || 0), 0) : 0);
      if (sortBy === 'oldest') return dateA - dateB;
      if (sortBy === 'amount_desc') return totalB - totalA;
      if (sortBy === 'amount_asc') return totalA - totalB;
      if (sortBy === 'canvasser_asc') return (a.canvasser_name || '').localeCompare(b.canvasser_name || '');
      return dateB - dateA;
    });
  }, [expenses, searchTerm, canvasserFilter, dateFrom, dateTo, sortBy]);

  // Load visits if not passed directly via props
  useEffect(() => {
    if (!propVisits) {
      setLoadingVisits(true);
      mockApi.getVisits({}, { forceRefresh: true })
        .then(res => {
          const list = Array.isArray(res) ? res : (res?.visits || []);
          setFetchedVisits(list);
        })
        .catch(err => {
          console.warn('Failed to fetch visits for regular expenses calendar:', err);
        })
        .finally(() => setLoadingVisits(false));
    }
  }, [propVisits]);

  const allVisits = useMemo(() => {
    return propVisits || fetchedVisits;
  }, [propVisits, fetchedVisits]);

  // Fleet Multi-Canvasser Metrics & Comprehensive Trends
  const metrics = useMemo(() => {
    const total = filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const petrol = filteredExpenses.reduce((s, e) => s + (Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0)), 0);
    const food = filteredExpenses.reduce((s, e) => s + (Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0)), 0);
    const delivery = filteredExpenses.reduce((s, e) => s + (Number(e.delivery_charges) || 0), 0);
    const sampling = filteredExpenses.reduce((s, e) => s + (Number(e.sampling_charges) || 0), 0);
    const deliverySamplingTotal = delivery + sampling;
    const linkedInvoiceCount = filteredExpenses.filter(e => Boolean(e.linked_invoice_id)).length;
    const other = Math.max(0, total - petrol - food - deliverySamplingTotal);

    // Map visits in active date range by canvasser name (lowercase)
    const visitsMap = {};
    (allVisits || []).forEach(v => {
      const d = (v.date_of_visit || '').split('T')[0];
      if (dateFrom && d < dateFrom) return;
      if (dateTo && d > dateTo) return;
      const vName = (v.canvasser_name || '').trim();
      if (!vName) return;
      const key = vName.toLowerCase();
      visitsMap[key] = (visitsMap[key] || 0) + 1;
    });

    // Multi-canvasser breakdown across all active canvassers in filtered expenses
    const byCanvasserMap = {};
    filteredExpenses.forEach(e => {
      const name = (e.canvasser_name || 'Unknown').trim();
      const key = name.toLowerCase();
      if (!byCanvasserMap[key]) {
        byCanvasserMap[key] = {
          name,
          Petrol: 0,
          Food: 0,
          Other: 0,
          total: 0,
          count: 0,
          activeDates: new Set(),
          districts: new Set()
        };
      }
      const p = Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0);
      const f = Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0);
      const o = Math.max(0, (Number(e.amount) || 0) - p - f);

      byCanvasserMap[key].Petrol += p;
      byCanvasserMap[key].Food += f;
      byCanvasserMap[key].Other += o;
      byCanvasserMap[key].total += (Number(e.amount) || 0);
      byCanvasserMap[key].count += 1;
      if (e.expense_date) byCanvasserMap[key].activeDates.add(e.expense_date);
      if (e.district) byCanvasserMap[key].districts.add(e.district);
    });

    const canvassersList = Object.values(byCanvasserMap).map(c => {
      const key = c.name.toLowerCase();
      const visits = visitsMap[key] || 0;
      const activeDays = c.activeDates.size || 1;
      const dailyBurnRate = Math.round(c.total / activeDays);
      const costPerVisit = visits > 0 ? Math.round(c.total / visits) : null;
      return {
        name: c.name,
        Petrol: c.Petrol,
        Food: c.Food,
        Other: c.Other,
        total: c.total,
        count: c.count,
        activeDays,
        districtsCount: c.districts.size,
        visits,
        dailyBurnRate,
        costPerVisit
      };
    }).sort((a, b) => b.total - a.total);

    const topSpender = canvassersList[0] || null;

    // Fleet-level summary KPIs
    const fleetTotalSpend = total;
    const fleetTotalVisits = canvassersList.reduce((s, c) => s + c.visits, 0);
    const totalPersonDays = canvassersList.reduce((s, c) => s + c.activeDays, 0);
    const fleetDailyBurnRate = totalPersonDays > 0 ? Math.round(fleetTotalSpend / totalPersonDays) : 0;
    const fleetCostPerVisit = fleetTotalVisits > 0 ? Math.round(fleetTotalSpend / fleetTotalVisits) : 0;

    // Most cost-efficient canvasser (lowest ₹/visit with >= 1 visit and total > 0)
    const efficientCandidates = canvassersList.filter(c => c.visits > 0 && c.total > 0);
    const mostEfficient = efficientCandidates.length > 0
      ? [...efficientCandidates].sort((a, b) => a.costPerVisit - b.costPerVisit)[0]
      : null;

    // Top visits explorer
    const topVisitsCanvasser = [...canvassersList].sort((a, b) => b.visits - a.visits)[0] || null;

    // Day of Week Spending Rhythm (Mon to Sun)
    const daysOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayRhythmMap = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    filteredExpenses.forEach(e => {
      if (!e.expense_date) return;
      const d = new Date(e.expense_date + 'T00:00:00');
      if (isNaN(d.getTime())) return;
      const dayIdx = d.getDay(); // 0 = Sun, 1 = Mon ...
      const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx];
      dayRhythmMap[dayName] = (dayRhythmMap[dayName] || 0) + (Number(e.amount) || 0);
    });
    const dayOfWeekData = daysOrder.map(day => ({
      day,
      amount: dayRhythmMap[day] || 0
    }));

    // Itemized Other Expenses Breakdown
    const otherItemsMap = {};
    filteredExpenses.forEach(e => {
      if (Array.isArray(e.other_expenses)) {
        e.other_expenses.forEach(item => {
          const raw = (item.name || '').trim();
          if (!raw) return;
          const normalized = raw.charAt(0).toUpperCase() + raw.slice(1);
          if (!otherItemsMap[normalized]) {
            otherItemsMap[normalized] = { name: normalized, amount: 0, count: 0 };
          }
          otherItemsMap[normalized].amount += Number(item.amount) || 0;
          otherItemsMap[normalized].count += 1;
        });
      }
    });
    const otherItemsBreakdown = Object.values(otherItemsMap).sort((a, b) => b.amount - a.amount);

    // Category Pie Data
    const categoryPie = [
      { name: 'Petrol', value: petrol },
      { name: 'Food', value: food },
      { name: 'Other', value: other }
    ].filter(c => c.value > 0);

    return {
      total,
      petrol,
      food,
      delivery,
      sampling,
      deliverySamplingTotal,
      linkedInvoiceCount,
      other,
      topSpender,
      canvassersList,
      byCanvasser: canvassersList,
      fleetTotalSpend,
      fleetTotalVisits,
      totalPersonDays,
      fleetDailyBurnRate,
      fleetCostPerVisit,
      mostEfficient,
      topVisitsCanvasser,
      dayOfWeekData,
      otherItemsBreakdown,
      categoryPie
    };
  }, [filteredExpenses, allVisits, dateFrom, dateTo]);

  // Calendar calculations (Pure local-integer math to prevent UTC / timezone shift bugs)
  const calendarGrid = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth(); // 0 - 11
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const startDayOfWeek = firstDay.getDay(); // 0 is Sunday, 1 is Monday
    const leadDays = (startDayOfWeek + 6) % 7; // Monday = 0, Sunday = 6

    const formatYMD = (y, m, d) => {
      const mm = String(m + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      return `${y}-${mm}-${dd}`;
    };

    const days = [];

    // 1. Lead days from previous month
    const prevMonthYear = month === 0 ? year - 1 : year;
    const prevMonth = month === 0 ? 11 : month - 1;
    for (let i = leadDays; i > 0; i--) {
      const dayNum = daysInPrevMonth - i + 1;
      const iso = formatYMD(prevMonthYear, prevMonth, dayNum);
      days.push({
        dayNum,
        iso,
        isCurrentMonth: false,
        key: `lead_${iso}_${dayNum}`
      });
    }

    // 2. Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatYMD(year, month, d);
      days.push({
        dayNum: d,
        iso,
        isCurrentMonth: true,
        key: `cur_${iso}_${d}`
      });
    }

    // 3. Trailing days to fill the grid to complete weeks (multiples of 7)
    const remainder = days.length % 7;
    if (remainder > 0) {
      const trail = 7 - remainder;
      const nextMonthYear = month === 11 ? year + 1 : year;
      const nextMonth = month === 11 ? 0 : month + 1;
      for (let t = 1; t <= trail; t++) {
        const iso = formatYMD(nextMonthYear, nextMonth, t);
        days.push({
          dayNum: t,
          iso,
          isCurrentMonth: false,
          key: `trail_${iso}_${t}`
        });
      }
    }

    return days;
  }, [calendarMonth]);

  // Group filtered expenses by date YYYY-MM-DD
  const expensesByDate = useMemo(() => {
    const map = {};
    filteredExpenses.forEach(exp => {
      const d = exp.expense_date;
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(exp);
    });
    return map;
  }, [filteredExpenses]);

  // Group visits by date YYYY-MM-DD
  const visitsByDate = useMemo(() => {
    const map = {};
    (allVisits || []).forEach(v => {
      const raw = v.date_of_visit;
      if (!raw) return;
      const dateKey = raw.includes('T') ? raw.split('T')[0] : raw;
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(v);
    });
    return map;
  }, [allVisits]);

  // Month Statistics for Calendar Header
  const monthStats = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth() + 1;
    const prefix = `${year}-${String(month).padStart(2, '0')}`;

    let monthSpend = 0;
    const activeExpenseDays = new Set();
    filteredExpenses.forEach(e => {
      if (e.expense_date && e.expense_date.startsWith(prefix)) {
        monthSpend += Number(e.amount) || 0;
        activeExpenseDays.add(e.expense_date);
      }
    });

    let monthVisits = 0;
    const activeVisitDays = new Set();
    (allVisits || []).forEach(v => {
      const d = (v.date_of_visit || '').split('T')[0];
      if (d && d.startsWith(prefix)) {
        monthVisits++;
        activeVisitDays.add(d);
      }
    });

    return {
      spend: monthSpend,
      visitsCount: monthVisits,
      activeDaysCount: new Set([...activeExpenseDays, ...activeVisitDays]).size
    };
  }, [calendarMonth, filteredExpenses, allVisits]);

  // Day Activity linking Canvasser Expenses and Visits on selectedCalendarDate
  const selectedDayActivity = useMemo(() => {
    const dayExpenses = expensesByDate[selectedCalendarDate] || [];
    const dayVisits = visitsByDate[selectedCalendarDate] || [];

    const canvasserMap = new Map();

    dayExpenses.forEach(exp => {
      const name = (exp.canvasser_name || 'Canvasser').trim();
      const key = name.toLowerCase();
      if (!canvasserMap.has(key)) {
        canvasserMap.set(key, {
          name,
          id: exp.canvasser_id,
          district: exp.district || '',
          expenses: [],
          visits: [],
          totalSpend: 0
        });
      }
      const entry = canvasserMap.get(key);
      entry.expenses.push(exp);
      entry.totalSpend += Number(exp.amount) || 0;
      if (!entry.district && exp.district) entry.district = exp.district;
    });

    dayVisits.forEach(v => {
      const name = (v.canvasser_name || 'Canvasser').trim();
      const key = name.toLowerCase();
      if (!canvasserMap.has(key)) {
        canvasserMap.set(key, {
          name,
          id: v.canvasser_id,
          district: v.district || '',
          expenses: [],
          visits: [],
          totalSpend: 0
        });
      }
      const entry = canvasserMap.get(key);
      entry.visits.push(v);
      if (!entry.district && v.district) entry.district = v.district;
    });

    const canvasserList = Array.from(canvasserMap.values());
    const totalDaySpend = dayExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalDayVisits = dayVisits.length;

    return {
      date: selectedCalendarDate,
      canvassers: canvasserList,
      totalSpend: totalDaySpend,
      totalVisits: totalDayVisits,
      hasActivity: canvasserList.length > 0
    };
  }, [selectedCalendarDate, expensesByDate, visitsByDate]);

  const handlePrevMonth = () => {
    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleTodayMonth = () => {
    const today = new Date();
    setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedCalendarDate(today.toISOString().split('T')[0]);
  };

  const handleOpenAdd = (defaultDate = null) => {
    setEditingId(null);
    const validDate = typeof defaultDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate)
      ? defaultDate
      : (selectedCalendarDate || new Date().toISOString().split('T')[0]);
    setFormData({
      expense_date: validDate,
      district: '',
      petrol_amount: '',
      food_amount: '',
      delivery_charges: '',
      sampling_charges: '',
      linked_invoice_id: '',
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
      delivery_charges: exp.delivery_charges ? String(exp.delivery_charges) : '',
      sampling_charges: exp.sampling_charges ? String(exp.sampling_charges) : '',
      linked_invoice_id: exp.linked_invoice_id || '',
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
    const dAmt = isAdminOrCeo ? (Number(formData.delivery_charges) || 0) : 0;
    const sAmt = isAdminOrCeo ? (Number(formData.sampling_charges) || 0) : 0;
    const validOthers = (formData.other_expenses || [])
      .filter(o => o.name && Number(o.amount) > 0)
      .map(o => ({ ...o, amount: Number(o.amount) }));
    const othersSum = validOthers.reduce((s, itm) => s + (Number(itm.amount) || 0), 0);
    const totalDaily = pAmt + fAmt + dAmt + sAmt + othersSum;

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
        ...(isAdminOrCeo ? {
          delivery_charges: dAmt,
          sampling_charges: sAmt,
          linked_invoice_id: formData.linked_invoice_id || ''
        } : {}),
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

  const confirmDeleteExpense = async () => {
    if (!deletingId) return;
    try {
      await mockApi.deleteRegularExpense(deletingId);
      showToast('Regular expense removed.');
      setDeletingId(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to delete expense.');
    }
  };

  const handleDelete = (id) => {
    setDeletingId(id);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Date', 'Canvasser', 'Petrol (INR)', 'Food (INR)', 'Delivery (INR)', 'Sampling (INR)', 'Linked Invoice', 'Others (INR)', 'Total Amount (INR)', 'District', 'Notes'];
    const rows = filteredExpenses.map(e => {
      const p = Number(e.petrol_amount) || (e.category === 'Petrol' ? Number(e.amount) : 0);
      const f = Number(e.food_amount) || (e.category === 'Food' ? Number(e.amount) : 0);
      const d = Number(e.delivery_charges) || 0;
      const s = Number(e.sampling_charges) || 0;
      const o = Math.max(0, (Number(e.amount) || 0) - p - f - d - s);
      return [
        e.id,
        e.expense_date,
        `"${e.canvasser_name || ''}"`,
        p,
        f,
        d,
        s,
        `"${e.linked_invoice_id || ''}"`,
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
      {!hideSummaryCards && (
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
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
            <span>Delivery + Sampling</span>
            <Truck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-black font-mono text-emerald-300 mt-1.5">{formatINR(metrics.deliverySamplingTotal)}</div>
          <div className="text-[11px] text-gray-400 mt-0.5 font-mono">
            {metrics.linkedInvoiceCount} linked to invoice{metrics.linkedInvoiceCount === 1 ? '' : 's'}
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
      )}

      {/* Fleet Intelligence & Multi-Canvasser Trends (Collapsed by Default) */}
      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 shadow-xl backdrop-blur-2xl transition-all">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-500/20 via-sky-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                  Fleet Trends &amp; Multi-Canvasser Intelligence
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                  {metrics.canvassersList.length} Canvassers Fleet
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Comparing spend allocation, field visit efficiency (ROI), daily burn rates &amp; itemized other costs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {/* Quick overview pills when collapsed */}
            {!showCharts && metrics.canvassersList.length > 0 && (
              <div className="hidden md:flex items-center gap-2 text-[11px] font-mono mr-1">
                <span className="px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/[0.06] text-gray-300">
                  Fleet ROI: <strong className="text-emerald-400 font-bold">{metrics.fleetCostPerVisit > 0 ? `₹${formatINR(metrics.fleetCostPerVisit)}/visit` : '—'}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/[0.06] text-gray-300">
                  Burn: <strong className="text-sky-400 font-bold">₹{formatINR(metrics.fleetDailyBurnRate)}/day</strong>
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowCharts(!showCharts)}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 to-amber-500/5 hover:from-amber-500/25 hover:to-amber-500/15 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <span>{showCharts ? 'Collapse Trends' : 'Analyze Fleet Trends'}</span>
              {showCharts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Expanded Trends Content */}
        {showCharts && (
          <div className="mt-5 space-y-5 pt-4 border-t border-white/[0.06]">
            {/* 4 Fleet Intelligence Badges */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/[0.07] rounded-2xl p-3.5 relative overflow-hidden">
                <div className="flex items-center justify-between text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Fleet Cost Per Visit (ROI)</span>
                  <Target className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-lg font-black font-mono text-emerald-300 mt-1">
                  {metrics.fleetCostPerVisit > 0 ? `${formatINR(metrics.fleetCostPerVisit)}` : '—'}
                  <span className="text-[11px] font-normal text-gray-400 ml-1">/ visit</span>
                </div>
                <div className="text-[10px] text-gray-400 mt-0.5 truncate">
                  {metrics.fleetTotalVisits} total visits across {formatINR(metrics.fleetTotalSpend)} spend
                </div>
              </div>

              <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/[0.07] rounded-2xl p-3.5 relative overflow-hidden">
                <div className="flex items-center justify-between text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Daily Team Burn Rate</span>
                  <Zap className="w-3.5 h-3.5 text-sky-400" />
                </div>
                <div className="text-lg font-black font-mono text-sky-300 mt-1">
                  {formatINR(metrics.fleetDailyBurnRate)}
                  <span className="text-[11px] font-normal text-gray-400 ml-1">/ active day</span>
                </div>
                <div className="text-[10px] text-gray-400 mt-0.5 truncate">
                  Across {metrics.totalPersonDays} canvasser field days
                </div>
              </div>

              <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/[0.07] rounded-2xl p-3.5 relative overflow-hidden">
                <div className="flex items-center justify-between text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Most Cost-Efficient</span>
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-sm font-black text-white mt-1 truncate">
                  {metrics.mostEfficient ? metrics.mostEfficient.name : '—'}
                </div>
                <div className="text-[10px] text-amber-400 font-mono mt-0.5 truncate">
                  {metrics.mostEfficient
                    ? `${formatINR(metrics.mostEfficient.costPerVisit)}/visit (${metrics.mostEfficient.visits} visits)`
                    : 'Awaiting visit logs'}
                </div>
              </div>

              <div className="bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/[0.07] rounded-2xl p-3.5 relative overflow-hidden">
                <div className="flex items-center justify-between text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Top Field Explorer</span>
                  <Users className="w-3.5 h-3.5 text-purple-400" />
                </div>
                <div className="text-sm font-black text-white mt-1 truncate">
                  {metrics.topVisitsCanvasser ? metrics.topVisitsCanvasser.name : '—'}
                </div>
                <div className="text-[10px] text-purple-300 font-mono mt-0.5 truncate">
                  {metrics.topVisitsCanvasser && metrics.topVisitsCanvasser.visits > 0
                    ? `${metrics.topVisitsCanvasser.visits} visits (${formatINR(metrics.topVisitsCanvasser.total)} spend)`
                    : 'Awaiting visit logs'}
                </div>
              </div>
            </div>

            {/* Sub-Tab Navigation */}
            <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3 overflow-x-auto">
              <button
                type="button"
                onClick={() => setTrendsTab('leaderboard')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5',
                  trendsTab === 'leaderboard'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'bg-white/[0.03] text-gray-400 hover:text-white border border-white/[0.06]'
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Spend &amp; Composition ({metrics.canvassersList.length} Canvassers)</span>
              </button>

              <button
                type="button"
                onClick={() => setTrendsTab('roi')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5',
                  trendsTab === 'roi'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'bg-white/[0.03] text-gray-400 hover:text-white border border-white/[0.06]'
                )}
              >
                <Target className="w-3.5 h-3.5" />
                <span>Spend vs. Visits ROI Matrix</span>
              </button>

              <button
                type="button"
                onClick={() => setTrendsTab('rhythm')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5',
                  trendsTab === 'rhythm'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
                    : 'bg-white/[0.03] text-gray-400 hover:text-white border border-white/[0.06]'
                )}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Day Rhythm &amp; Other Expenses</span>
              </button>
            </div>

            {/* TAB 1: Spend Leaderboard & Category Composition */}
            {trendsTab === 'leaderboard' && (
              <div className="space-y-4">
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-300">
                        Multi-Canvasser Spend Allocation (Petrol · Food · Other)
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        Stacked comparison for all active field canvassers
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1.5 text-gray-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#f59e0b]" /> Petrol
                      </span>
                      <span className="flex items-center gap-1.5 text-gray-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8]" /> Food
                      </span>
                      <span className="flex items-center gap-1.5 text-gray-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#a855f7]" /> Other
                      </span>
                    </div>
                  </div>

                  {metrics.canvassersList.length === 0 ? (
                    <div className="h-[220px] flex items-center justify-center text-xs text-gray-500">
                      No expense data recorded in this period
                    </div>
                  ) : (
                    <div className="h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={metrics.canvassersList}
                          margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                          <XAxis
                            dataKey="name"
                            tick={{ fill: '#9ca3af', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            interval={0}
                            angle={-15}
                            textAnchor="end"
                          />
                          <YAxis
                            tick={{ fill: '#9ca3af', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `₹${v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0c0d15',
                              border: '1px solid rgba(255,255,255,0.12)',
                              borderRadius: '14px',
                              boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                              fontSize: '11px',
                              color: '#fff'
                            }}
                            formatter={(val, name) => [formatINR(val), name]}
                          />
                          <Bar dataKey="Petrol" stackId="spend" fill="#f59e0b" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="Food" stackId="spend" fill="#38bdf8" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="Other" stackId="spend" fill="#a855f7" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Leaderboard Table */}
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-3.5 overflow-x-auto">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2.5">
                    Canvasser Spend &amp; Daily Burn Rate Summary ({metrics.canvassersList.length} Canvassers)
                  </div>
                  <table className="w-full text-left text-xs border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                        <th className="py-2 px-2.5"># Rank</th>
                        <th className="py-2 px-2.5">Canvasser</th>
                        <th className="py-2 px-2.5 text-right">Petrol</th>
                        <th className="py-2 px-2.5 text-right">Food</th>
                        <th className="py-2 px-2.5 text-right">Other</th>
                        <th className="py-2 px-2.5 text-right">Total Outlay</th>
                        <th className="py-2 px-2.5 text-right">Active Days</th>
                        <th className="py-2 px-2.5 text-right">Daily Burn</th>
                        <th className="py-2 px-2.5 text-right">% of Fleet</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {metrics.canvassersList.map((c, idx) => {
                        const pct = metrics.fleetTotalSpend > 0 ? Math.round((c.total / metrics.fleetTotalSpend) * 100) : 0;
                        return (
                          <tr key={c.name} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-2 px-2.5 font-mono text-[11px] text-gray-500">#{idx + 1}</td>
                            <td className="py-2 px-2.5 font-bold text-white flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: CANVASSER_PALETTE[idx % CANVASSER_PALETTE.length] }}
                              />
                              <span>{c.name}</span>
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-amber-300/90">{formatINR(c.Petrol)}</td>
                            <td className="py-2 px-2.5 text-right font-mono text-sky-300/90">{formatINR(c.Food)}</td>
                            <td className="py-2 px-2.5 text-right font-mono text-purple-300/90">{formatINR(c.Other)}</td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-white">{formatINR(c.total)}</td>
                            <td className="py-2 px-2.5 text-right font-mono text-gray-400">{c.activeDays} days</td>
                            <td className="py-2 px-2.5 text-right font-mono text-sky-400 font-semibold">{formatINR(c.dailyBurnRate)}/day</td>
                            <td className="py-2 px-2.5 text-right font-mono text-gray-400">
                              <div className="inline-flex items-center gap-1.5">
                                <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                                  <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="text-[10px] w-6 text-right">{pct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: Spend vs Visits ROI Matrix */}
            {trendsTab === 'roi' && (
              <div className="space-y-4">
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-300">
                        Spend vs. School Visits ROI Analysis
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        Comparing total outlay (₹) with actual field visits completed (#)
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1.5 text-gray-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8]" /> Total Spend (₹)
                      </span>
                      <span className="flex items-center gap-1.5 text-gray-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#10b981]" /> School Visits (#)
                      </span>
                    </div>
                  </div>

                  {metrics.canvassersList.length === 0 ? (
                    <div className="h-[220px] flex items-center justify-center text-xs text-gray-500">
                      No data to correlate
                    </div>
                  ) : (
                    <div className="h-[230px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={metrics.canvassersList}
                          margin={{ top: 8, right: 16, left: 0, bottom: 20 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                          <XAxis
                            dataKey="name"
                            tick={{ fill: '#9ca3af', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            interval={0}
                            angle={-15}
                            textAnchor="end"
                          />
                          <YAxis
                            yAxisId="spend"
                            tick={{ fill: '#38bdf8', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `₹${v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}`}
                          />
                          <YAxis
                            yAxisId="visits"
                            orientation="right"
                            tick={{ fill: '#10b981', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `${v}v`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0c0d15',
                              border: '1px solid rgba(255,255,255,0.12)',
                              borderRadius: '14px',
                              boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                              fontSize: '11px',
                              color: '#fff'
                            }}
                            formatter={(val, name) => [
                              name === 'Spend' ? formatINR(val) : `${val} visits`,
                              name
                            ]}
                          />
                          <Bar yAxisId="spend" dataKey="total" name="Spend" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={28} />
                          <Bar yAxisId="visits" dataKey="visits" name="Visits" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Efficiency Matrix Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {metrics.canvassersList.map((c) => {
                    const hasVisits = c.visits > 0;
                    const cost = c.costPerVisit;
                    let badgeClass = 'bg-gray-500/10 text-gray-400 border-gray-500/20';
                    let label = 'No Visits Logged';
                    if (hasVisits) {
                      if (cost <= 250) {
                        badgeClass = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
                        label = 'High ROI Efficiency';
                      } else if (cost <= 450) {
                        badgeClass = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                        label = 'Moderate Cost/Visit';
                      } else {
                        badgeClass = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
                        label = 'High Acquisition Cost';
                      }
                    }

                    return (
                      <div
                        key={c.name}
                        className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-3.5 flex flex-col justify-between hover:border-white/15 transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">{c.name}</div>
                            <div className="text-[10px] text-gray-400 mt-0.5">
                              {c.districtsCount} Districts · {c.activeDays} Active Days
                            </div>
                          </div>
                          <span className={cn('px-2 py-0.5 rounded-lg text-[9px] font-bold border', badgeClass)}>
                            {label}
                          </span>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/[0.05] grid grid-cols-3 gap-2 text-center">
                          <div>
                            <div className="text-[9px] uppercase tracking-wider text-gray-500">Spend</div>
                            <div className="text-xs font-mono font-bold text-white mt-0.5">{formatINR(c.total)}</div>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider text-gray-500">Visits</div>
                            <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">{c.visits}</div>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-wider text-gray-500">₹ / Visit</div>
                            <div className="text-xs font-mono font-bold text-sky-400 mt-0.5">
                              {hasVisits ? formatINR(cost) : '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: Day Rhythm & Itemized Other Expenses */}
            {trendsTab === 'rhythm' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Day-of-Week Rhythm */}
                <div className="lg:col-span-5 bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-1">
                    Day-of-Week Spending Rhythm
                  </div>
                  <p className="text-[11px] text-gray-500 mb-3">
                    Total fleet outlay distributed from Monday to Sunday
                  </p>
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics.dayOfWeekData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="day" tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0c0d15',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '12px',
                            fontSize: '11px',
                            color: '#fff'
                          }}
                          formatter={(v) => [formatINR(v), 'Fleet Spend']}
                        />
                        <Bar dataKey="amount" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Itemized Other Expenses & Category Donut */}
                <div className="lg:col-span-7 bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 flex flex-col justify-between">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-gray-300">
                        Itemized Custom Other Expenses
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Breakdown of tolls, bus tickets, parking &amp; field stays
                      </p>
                    </div>
                    <div className="text-[11px] font-mono text-purple-400 font-bold">
                      Total Other: {formatINR(metrics.other)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    {/* Donut Chart */}
                    <div className="h-[180px] w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={metrics.categoryPie}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={36}
                            outerRadius={58}
                            paddingAngle={4}
                          >
                            {metrics.categoryPie.map((entry) => (
                              <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] || '#94a3b8'} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0c0d15',
                              border: '1px solid rgba(255,255,255,0.12)',
                              borderRadius: '12px',
                              fontSize: '11px',
                              color: '#fff'
                            }}
                            formatter={(v) => formatINR(v)}
                          />
                          <Legend wrapperStyle={{ fontSize: '10px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Ranked Items List */}
                    <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                      {metrics.otherItemsBreakdown.length === 0 ? (
                        <div className="text-xs text-gray-500 italic py-6 text-center">
                          No custom other items logged yet
                        </div>
                      ) : (
                        metrics.otherItemsBreakdown.slice(0, 8).map((item) => (
                          <div
                            key={item.name}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.05] text-xs"
                          >
                            <span className="text-gray-300 font-medium truncate max-w-[140px]">
                              {item.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-gray-500 font-mono">({item.count}x)</span>
                              <span className="font-mono font-bold text-purple-300">{formatINR(item.amount)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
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

            <div className="w-40 shrink-0">
              <AestheticSelect
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: 'newest', label: 'Sort: Newest' },
                  { value: 'oldest', label: 'Sort: Oldest' },
                  { value: 'amount_desc', label: 'Sort: Amount (High→Low)' },
                  { value: 'amount_asc', label: 'Sort: Amount (Low→High)' },
                  { value: 'canvasser_asc', label: 'Sort: Canvasser (A→Z)' }
                ]}
                icon={ArrowUpDown}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-1.5 text-xs text-amber-300"
              />
            </div>

            {/* View Mode Toggle: Cards vs Table vs Calendar */}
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
              onClick={() => handleOpenAdd()}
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
                  const dAmt = Number(exp.delivery_charges) || 0;
                  const sAmt = Number(exp.sampling_charges) || 0;
                  const linkedInvId = exp.linked_invoice_id || '';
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
                              <span className="font-mono" title={exp.expense_date}>
                                {formatRelativeExpenseDate(exp.expense_date)}
                              </span>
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
                          {dAmt > 0 && (
                            <div className={cn(
                              "flex items-center justify-between text-xs font-medium",
                              (pAmt > 0 || fAmt > 0) && "pt-1.5 border-t border-white/[0.04]"
                            )}>
                              <span className="text-gray-300 flex items-center gap-2">
                                <Truck className="w-3.5 h-3.5 text-emerald-400/90" />
                                <span>Delivery Charges</span>
                              </span>
                              <span className="font-mono font-bold text-emerald-300">{formatINR(dAmt)}</span>
                            </div>
                          )}
                          {sAmt > 0 && (
                            <div className={cn(
                              "flex items-center justify-between text-xs font-medium",
                              (pAmt > 0 || fAmt > 0 || dAmt > 0) && "pt-1.5 border-t border-white/[0.04]"
                            )}>
                              <span className="text-gray-300 flex items-center gap-2">
                                <Package className="w-3.5 h-3.5 text-teal-400/90" />
                                <span>Sampling Charges</span>
                              </span>
                              <span className="font-mono font-bold text-teal-300">{formatINR(sAmt)}</span>
                            </div>
                          )}
                          {linkedInvId && (
                            <div className="flex items-center justify-between text-[11px] font-medium pt-1.5 border-t border-white/[0.04]">
                              <span className="text-gray-400 flex items-center gap-1.5">
                                <FileText className="w-3 h-3 text-amber-400" />
                                <span>Linked Invoice</span>
                              </span>
                              <span className="font-mono font-bold text-amber-300">{linkedInvId}</span>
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
                  <th className="py-3 px-3 text-center align-middle">Delivery + Sampling</th>
                  <th className="py-3 px-3 text-center align-middle">Linked Invoice</th>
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
                    <td colSpan={13} className="py-12 text-center text-gray-400">
                      <Wallet className="w-9 h-9 mx-auto mb-2 text-white/20" />
                      <p className="text-sm font-semibold text-white/60">No regular expenses logged</p>
                      <p className="text-xs text-white/40 mt-1">Expenses logged by canvassers will appear here.</p>
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp, idx) => {
                    const pAmt = Number(exp.petrol_amount) || (exp.category === 'Petrol' ? Number(exp.amount) : 0);
                    const fAmt = Number(exp.food_amount) || (exp.category === 'Food' ? Number(exp.amount) : 0);
                    const dAmt = Number(exp.delivery_charges) || 0;
                    const sAmt = Number(exp.sampling_charges) || 0;
                    const dsAmt = dAmt + sAmt;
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
                        <td className="py-6 px-3 text-center align-middle text-gray-300 font-mono text-xs whitespace-nowrap" title={exp.expense_date}>
                          {formatRelativeExpenseDate(exp.expense_date)}
                        </td>
                        <td className="py-6 px-4 text-center align-middle font-bold text-white text-xs whitespace-nowrap">{exp.canvasser_name}</td>
                        <td className="py-6 px-3 text-center align-middle text-gray-300 text-xs">{exp.district || '-'}</td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-amber-300 font-bold whitespace-nowrap">
                          {pAmt > 0 ? formatINR(pAmt) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-sky-300 font-bold whitespace-nowrap">
                          {fAmt > 0 ? formatINR(fAmt) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-emerald-300 font-bold whitespace-nowrap" title={`Delivery: ${formatINR(dAmt)} | Sampling: ${formatINR(sAmt)}`}>
                          {dsAmt > 0 ? formatINR(dsAmt) : '-'}
                        </td>
                        <td className="py-6 px-3 text-center align-middle font-mono text-xs text-amber-300 whitespace-nowrap">
                          {exp.linked_invoice_id || '-'}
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
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleSave}
            className="relative w-full max-w-lg md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#12141f] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl z-10 flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <span>{editingId ? 'Edit Daily Regular Expense' : 'Log Daily Regular Expense'}</span>
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto flex-1 py-3 pr-1 scrollbar-thin scrollbar-thumb-white/10">
              {/* Left Column: Core Info & Breakdown */}
              <div className="space-y-4">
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

                {/* Admin & CEO Only: Delivery & Sampling Charges + Invoice Linking */}
                {isAdminOrCeo && (
                  <div className="bg-emerald-500/[0.04] border border-emerald-500/20 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        Delivery &amp; Sampling Charges
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400/80 uppercase">Admin / CEO Only</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1 flex items-center gap-1">
                          <Truck className="w-3 h-3 text-emerald-400" /> Delivery (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0"
                          value={formData.delivery_charges}
                          onChange={(e) => setFormData(p => ({ ...p, delivery_charges: e.target.value }))}
                          className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-emerald-300 placeholder-gray-600 focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1 flex items-center gap-1">
                          <Package className="w-3 h-3 text-teal-400" /> Sampling (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0"
                          value={formData.sampling_charges}
                          onChange={(e) => setFormData(p => ({ ...p, sampling_charges: e.target.value }))}
                          className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-teal-300 placeholder-gray-600 focus:outline-none focus:border-teal-400"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1 flex items-center gap-1">
                        <FileText className="w-3 h-3 text-amber-400" /> Link to Invoice
                      </label>
                      <AestheticSelect
                        value={formData.linked_invoice_id}
                        onChange={(val) => setFormData(p => ({ ...p, linked_invoice_id: val }))}
                        options={invoiceOptions}
                        size="sm"
                        buttonClassName="bg-[#0c0d15] border-white/10 hover:border-emerald-400/50 py-2 text-xs text-gray-200"
                      />
                    </div>
                  </div>
                )}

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
                  const d = isAdminOrCeo ? (Number(formData.delivery_charges) || 0) : 0;
                  const s = isAdminOrCeo ? (Number(formData.sampling_charges) || 0) : 0;
                  const o = (formData.other_expenses || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                  const grandTotal = p + f + d + s + o;
                  return (
                    <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl p-3 flex items-center justify-between">
                      <div className="text-[11px] font-bold uppercase text-amber-300">Grand Total:</div>
                      <div className="text-lg font-black font-mono text-amber-400">{formatINR(grandTotal)}</div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Other Expenses & Bill Proofs */}
              <div className="space-y-4">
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
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-white/10 shrink-0 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-white/70 hover:text-white hover:bg-white/[0.05] font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingReceipt}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider cursor-pointer shadow-lg shadow-amber-400/20 active:scale-[0.99] transition-all disabled:opacity-50"
              >
                {saving ? 'Saving...' : (editingId ? 'Update Daily Log' : 'Save Daily Expense Log')}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Lightbox Modal */}
      {lightboxUrl && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setLightboxUrl(null)}>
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

      {/* In-App Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deletingId}
        title="Delete Regular Expense"
        message="Are you sure you want to permanently delete this regular expense record? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={confirmDeleteExpense}
        onCancel={() => setDeletingId(null)}
      />
    </div>
  );
}
