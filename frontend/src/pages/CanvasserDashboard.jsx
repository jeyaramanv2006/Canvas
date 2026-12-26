import React, { useState, useEffect, useContext, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Plus, List, LogOut, CheckCircle2, TrendingUp, Calendar,
  MapPin, Building2, User, Phone, Users, Edit3, Trash2, Search, Filter, History,
  ChevronRight, Sparkles, Target, Award, ArrowUpRight, Trophy, Image, Camera,
  FileText, X, AlertCircle, CalendarClock, Clock, Eye, Loader2,
  Fuel, Utensils, Wallet, CalendarDays, LayoutGrid, ChevronLeft
} from 'lucide-react';
import { mockApi, calculateCommissionSlab } from '../mockApi';
import { AuthContext } from '../App';
import EditVisitModal from '../components/EditVisitModal';
import EditHistoryModal from '../components/EditHistoryModal';
import DynamicKPISection from '../components/DynamicKPISection';
import CanvasserLeaderboard from '../components/CanvasserLeaderboard';
import FollowUpsPipelineModule from '../components/FollowUpsPipelineModule';
import MasterSchoolsDirectoryModule from '../components/MasterSchoolsDirectoryModule';
import ErrorBoundary from '../components/ErrorBoundary';
import SchoolSearchPicker from '../components/SchoolSearchPicker';
import CompanyProductSelector from '../components/CompanyProductSelector';
import ProductBadge from '../components/ProductBadge';
import { COMPANY_DIVISIONS } from '../lib/companyProducts';
import { getRoleConfig, isCanvasser } from '../lib/rbac';
import { cn, formatRelativeExpenseDate } from '../lib/utils';
import { compressImage } from '../lib/imageUtils';
import AestheticSelect from '../components/AestheticSelect';
import AestheticDatePicker from '../components/AestheticDatePicker';
import ConfirmationModal from '../components/ConfirmationModal';

const DEFAULT_PRODUCTS = ["Socks", "Belts", "Ties", "Shoes", "Uniforms", "Bags", "Track Pants"];
const INTEREST_LEVELS = [
  { label: 'Hot', color: 'bg-red-500', text: 'text-red-400', border: 'border-red-500/40' },
  { label: 'Warm', color: 'bg-orange-500', text: 'text-orange-400', border: 'border-orange-500/40' },
  { label: 'Cold', color: 'bg-blue-500', text: 'text-blue-400', border: 'border-blue-500/40' },
  { label: 'Not Interested', color: 'bg-gray-600', text: 'text-gray-400', border: 'border-gray-600/40' }
];

// Canvassers can only choose between Open, Sample Sent, and Not Interested
const CANVASSER_OUTCOME_STATUSES = ["Open", "Sample Sent", "Not Interested"];

export default function CanvasserDashboard() {
  const { user, setUser } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'new', 'list', 'leaderboard'
  const [visitedTabs, setVisitedTabs] = useState(() => new Set(['dashboard']));

  useEffect(() => {
    setVisitedTabs(prev => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);
  const [visits, setVisits] = useState([]);
  const [availableProducts, setAvailableProducts] = useState(DEFAULT_PRODUCTS);
  const [loading, setLoading] = useState(true);

  // Form State for New Visit
  const [formData, setFormData] = useState({
    school_name: '', district: '', institution_type: 'School',
    contact_person: '', phone: '', student_strength: '',
    product_interests: [], product_specifications: '', attachments: [],
    interest_level: 'Warm', outcome_status: 'Open', follow_up_date: '', noFollowUp: false, notes: '',
    is_from_master_db: false, master_school_id: null, cluster_or_block: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Lock body scroll when image preview is open
  useEffect(() => {
    if (previewImage) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [previewImage]);

  // Editing and Modal State
  const [editingVisit, setEditingVisit] = useState(null);
  const [inspectHistoryVisit, setInspectHistoryVisit] = useState(null);
  const [toast, setToast] = useState(null); // { message: string, type: 'success' | 'error' }
  const [formError, setFormError] = useState(null);

  // Filters for "My Visits" tab
  const [searchQuery, setSearchQuery] = useState('');
  const [filterInterest, setFilterInterest] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const roleConfig = getRoleConfig(user);

  // Follow-up dates calculation for badge & overview
  const followUpStats = React.useMemo(() => {
    const formatYMD = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    const now = new Date();
    const today = formatYMD(now);
    const tmrw = new Date(now);
    tmrw.setDate(tmrw.getDate() + 1);
    const tomorrow = formatYMD(tmrw);

    let dueToday = 0;
    let dueTomorrow = 0;
    let overdue = 0;
    let totalScheduled = 0;

    visits.forEach(v => {
      if (v.follow_up_date && typeof v.follow_up_date === 'string' && v.follow_up_date.trim() !== '') {
        const fDate = v.follow_up_date.slice(0, 10);
        totalScheduled++;
        if (fDate === today) dueToday++;
        else if (fDate === tomorrow) dueTomorrow++;
        else if (fDate < today) overdue++;
      }
    });

    return { dueToday, dueTomorrow, overdue, totalScheduled, attentionCount: dueToday + overdue };
  }, [visits]);

  const navTabs = [
    { id: 'dashboard', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard },
    { id: 'new', label: 'Log Visit', mobileLabel: 'Log Visit', icon: Plus },
    {
      id: 'followups',
      label: 'Follow-ups',
      mobileLabel: 'Follow-ups',
      icon: CalendarClock,
      badge: followUpStats.attentionCount > 0 ? followUpStats.attentionCount : null
    },
    { id: 'list', label: 'My Visits', mobileLabel: 'Visits', icon: List },
    { id: 'expenses', label: 'Expenses', mobileLabel: 'Expenses', icon: Wallet },
    { id: 'leaderboard', label: 'Leaderboard', mobileLabel: 'Ranks', icon: Trophy }
  ];

  // Regular Expenses State (Daily Track: Petrol + Food + Others + Bill Proofs)
  const [regularExpenses, setRegularExpenses] = useState([]);
  const [savingExpense, setSavingExpense] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [expenseLightboxUrl, setExpenseLightboxUrl] = useState(null);
  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
  const [expenseViewMode, setExpenseViewMode] = useState('cards'); // 'cards' | 'calendar'
  const [expenseCalendarMonth, setExpenseCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedExpenseDate, setSelectedExpenseDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [isDayActivityModalOpen, setIsDayActivityModalOpen] = useState(false);

  const handleJumpExpenseDay = (offset) => {
    if (!selectedExpenseDate) return;
    const current = new Date(selectedExpenseDate + 'T00:00:00');
    current.setDate(current.getDate() + offset);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    const nextIso = `${y}-${m}-${d}`;
    setSelectedExpenseDate(nextIso);
    if (current.getMonth() !== expenseCalendarMonth.getMonth() || current.getFullYear() !== expenseCalendarMonth.getFullYear()) {
      setExpenseCalendarMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    }
  };

  const [expenseForm, setExpenseForm] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    district: '',
    petrol_amount: '',
    food_amount: '',
    other_expenses: [], // [{ id, name, amount }]
    attachments: [],    // [{ url, name, fileId }]
    notes: ''
  });

  // Calendar calculations for Canvasser (Pure local-integer math to prevent UTC / timezone shift bugs)
  const canvasserCalendarGrid = useMemo(() => {
    const year = expenseCalendarMonth.getFullYear();
    const month = expenseCalendarMonth.getMonth(); // 0 - 11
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

    // 3. Trailing days from next month to complete weeks (multiples of 7)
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
  }, [expenseCalendarMonth]);

  const canvasserExpensesByDate = useMemo(() => {
    const map = {};
    regularExpenses.forEach(exp => {
      const d = exp.expense_date;
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(exp);
    });
    return map;
  }, [regularExpenses]);

  const canvasserVisitsByDate = useMemo(() => {
    const map = {};
    (visits || []).forEach(v => {
      const raw = v.date_of_visit;
      if (!raw) return;
      const d = raw.includes('T') ? raw.split('T')[0] : raw;
      if (!map[d]) map[d] = [];
      map[d].push(v);
    });
    return map;
  }, [visits]);

  const canvasserSelectedDayActivity = useMemo(() => {
    const dayExpenses = canvasserExpensesByDate[selectedExpenseDate] || [];
    const dayVisits = canvasserVisitsByDate[selectedExpenseDate] || [];
    const totalDaySpend = dayExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return {
      date: selectedExpenseDate,
      expenses: dayExpenses,
      visits: dayVisits,
      totalSpend: totalDaySpend,
      hasActivity: dayExpenses.length > 0 || dayVisits.length > 0
    };
  }, [selectedExpenseDate, canvasserExpensesByDate, canvasserVisitsByDate]);

  useEffect(() => {
    loadVisits();
    loadCatalogProducts();
    loadRegularExpenses();
  }, [user]);

  const loadRegularExpenses = async () => {
    try {
      const data = await mockApi.getRegularExpenses({ canvasser_id: user?.id });
      setRegularExpenses(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to load regular expenses", e);
    }
  };

  const handleOpenNewExpense = (defaultDate = null) => {
    setEditingExpenseId(null);
    setExpenseForm({
      expense_date: defaultDate || selectedExpenseDate || new Date().toISOString().split('T')[0],
      district: '',
      petrol_amount: '',
      food_amount: '',
      other_expenses: [],
      attachments: [],
      notes: ''
    });
    setIsExpenseModalOpen(true);
  };

  const handleAddOtherExpenseItem = () => {
    setExpenseForm(prev => ({
      ...prev,
      other_expenses: [
        ...(prev.other_expenses || []),
        { id: `oth_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: '', amount: '' }
      ]
    }));
  };

  const handleUpdateOtherExpenseItem = (index, field, value) => {
    setExpenseForm(prev => {
      const copy = [...(prev.other_expenses || [])];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, other_expenses: copy };
    });
  };

  const handleRemoveOtherExpenseItem = (index) => {
    setExpenseForm(prev => ({
      ...prev,
      other_expenses: (prev.other_expenses || []).filter((_, i) => i !== index)
    }));
  };

  const handleExpenseFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingReceipt(true);
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          showToast('Please upload an image file (PNG, JPG, WebP).', 'error');
          continue;
        }
        const compressedBase64 = await compressImage(file, 1600, 1600, 0.8);
        const res = await mockApi.uploadImage({
          image: compressedBase64,
          fileName: file.name,
          schoolName: expenseForm.district || 'Daily Expense',
          visitId: `EXP-${expenseForm.expense_date}`
        });
        if (res?.url) {
          setExpenseForm(prev => ({
            ...prev,
            attachments: [...(prev.attachments || []), { url: res.url, name: file.name, fileId: res.fileId }]
          }));
        }
      }
      showToast('Bill proof image uploaded to Cloud.');
    } catch (err) {
      console.error('Image upload failed', err);
      showToast(err.message || 'Failed to upload proof image.', 'error');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleRemoveExpenseAttachment = (idxToRemove) => {
    setExpenseForm(prev => ({
      ...prev,
      attachments: (prev.attachments || []).filter((_, idx) => idx !== idxToRemove)
    }));
  };

  const handleSaveRegularExpense = async (e) => {
    e.preventDefault();
    const pAmt = Number(expenseForm.petrol_amount) || 0;
    const fAmt = Number(expenseForm.food_amount) || 0;
    const validOthers = (expenseForm.other_expenses || [])
      .filter(o => o.name && Number(o.amount) > 0)
      .map(o => ({ ...o, amount: Number(o.amount) }));
    const othersSum = validOthers.reduce((s, itm) => s + (Number(itm.amount) || 0), 0);
    const totalDaily = pAmt + fAmt + othersSum;

    if (!expenseForm.expense_date) {
      showToast('Please select a valid date for this daily expense log.', 'error');
      return;
    }
    if (totalDaily <= 0) {
      showToast('Please enter at least one expense amount (Petrol, Food, or Other).', 'error');
      return;
    }

    setSavingExpense(true);
    try {
      const payload = {
        expense_date: expenseForm.expense_date,
        district: expenseForm.district || '',
        petrol_amount: pAmt,
        food_amount: fAmt,
        other_expenses: validOthers,
        attachments: expenseForm.attachments || [],
        notes: expenseForm.notes || '',
        amount: totalDaily,
        category: 'Daily Log',
        canvasser_id: user?.id,
        canvasser_name: user?.name || 'Canvasser'
      };

      if (editingExpenseId) {
        await mockApi.updateRegularExpense(editingExpenseId, payload);
        showToast('Daily expense log updated successfully.');
      } else {
        await mockApi.addRegularExpense(payload);
        showToast(`Daily expense of ₹${totalDaily.toLocaleString('en-IN')} logged!`);
      }
      setIsExpenseModalOpen(false);
      setEditingExpenseId(null);
      setExpenseForm({
        expense_date: new Date().toISOString().split('T')[0],
        district: '',
        petrol_amount: '',
        food_amount: '',
        other_expenses: [],
        attachments: [],
        notes: ''
      });
      await loadRegularExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to save daily expense.', 'error');
    } finally {
      setSavingExpense(false);
    }
  };

  const handleStartEditExpense = (exp) => {
    setEditingExpenseId(exp.id);
    let others = [];
    if (Array.isArray(exp.other_expenses)) {
      others = exp.other_expenses;
    } else if (typeof exp.other_expenses === 'string') {
      try { others = JSON.parse(exp.other_expenses); } catch { }
    }
    let atts = [];
    if (Array.isArray(exp.attachments)) {
      atts = exp.attachments;
    } else if (typeof exp.attachments === 'string') {
      try { atts = JSON.parse(exp.attachments); } catch { }
    }

    setExpenseForm({
      expense_date: exp.expense_date || new Date().toISOString().split('T')[0],
      district: exp.district || '',
      petrol_amount: exp.petrol_amount ? String(exp.petrol_amount) : (exp.category === 'Petrol' ? String(exp.amount) : ''),
      food_amount: exp.food_amount ? String(exp.food_amount) : (exp.category === 'Food' ? String(exp.amount) : ''),
      other_expenses: others.map((o, idx) => ({
        id: o.id || `oth_${idx}`,
        name: o.name || '',
        amount: o.amount !== undefined ? String(o.amount) : ''
      })),
      attachments: atts,
      notes: exp.notes || ''
    });
    setIsExpenseModalOpen(true);
  };

  const confirmDeleteRegularExpense = async () => {
    if (!deletingExpenseId) return;
    try {
      await mockApi.deleteRegularExpense(deletingExpenseId);
      showToast('Daily expense log deleted.');
      setDeletingExpenseId(null);
      await loadRegularExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to delete expense.', 'error');
    }
  };

  const handleDeleteRegularExpense = (id) => {
    setDeletingExpenseId(id);
  };

  const loadCatalogProducts = async () => {
    try {
      const prods = await mockApi.getProducts();
      if (prods && prods.length > 0) {
        setAvailableProducts(prods.map(p => p.name));
      }
    } catch (e) {
      console.error("Failed to load catalog products", e);
    }
  };

  const showToast = (msg, type = 'success') => {
    setToast({ message: msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadVisits = async () => {
    setLoading(true);
    try {
      const data = await mockApi.getVisits({ canvasser_id: user?.id });
      setVisits(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to load canvasser visits:", e);
      setVisits([]);
    } finally {
      setLoading(false);
    }
  };

  const handleProductToggle = (product) => {
    setFormData(prev => {
      const exists = prev.product_interests.includes(product);
      const interests = exists
        ? prev.product_interests.filter(p => p !== product)
        : [...prev.product_interests, product];
      return { ...prev, product_interests: interests };
    });
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setIsUploadingPhoto(true);
    for (const file of files) {
      try {
        const compressedUrl = await compressImage(file);
        if (!compressedUrl) continue;

        let newAttachment = null;
        try {
          const res = await mockApi.uploadImage({
            image: compressedUrl,
            fileName: file.name,
            schoolName: formData.school_name || 'visit'
          });
          if (res && res.attachment) {
            newAttachment = res.attachment;
          }
        } catch (uploadErr) {
          console.warn('Cloud upload failed, falling back to local compressed:', uploadErr);
        }

        if (!newAttachment) {
          newAttachment = {
            id: 'att-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            name: file.name,
            url: compressedUrl,
            type: file.type || 'image/jpeg',
            size: file.size,
            timestamp: new Date().toISOString()
          };
        }

        setFormData(prev => ({
          ...prev,
          attachments: [...(prev.attachments || []), newAttachment]
        }));
      } catch (err) {
        console.warn('Image processing warning:', err);
      }
    }
    setIsUploadingPhoto(false);
    e.target.value = '';
  };

  const handleRemoveAttachment = (attId) => {
    setFormData(prev => ({
      ...prev,
      attachments: (prev.attachments || []).filter(a => a.id !== attId)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.school_name || !formData.school_name.trim()) {
      setFormError("Please provide the School Name before saving.");
      return;
    }
    if (!formData.district || !formData.district.trim()) {
      setFormError("Please select or enter the District.");
      return;
    }
    if (!formData.contact_person || !formData.contact_person.trim()) {
      setFormError("Please provide the Contact Person (Principal / Correspondent / Admin).");
      return;
    }
    if (!formData.phone || !formData.phone.trim()) {
      setFormError("Please provide a Contact Phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        follow_up_date: formData.noFollowUp ? null : (formData.follow_up_date || null)
      };
      await mockApi.addVisit(payload, user.id, user.name);
      showToast("School visit logged successfully!", "success");

      setFormData({
        school_name: '', district: '', institution_type: 'School',
        contact_person: '', phone: '', student_strength: '',
        product_interests: [], product_specifications: '', attachments: [],
        interest_level: 'Warm', outcome_status: 'Open', follow_up_date: '', noFollowUp: false, notes: '',
        is_from_master_db: false, master_school_id: null, cluster_or_block: ''
      });
      setFormError(null);
      setActiveTab('list');
      await loadVisits();
    } catch (err) {
      setFormError(err.message || "Failed to save visit. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateVisit = async (id, updatedData) => {
    try {
      await mockApi.updateVisit(id, updatedData, user);
      showToast("Visit updated successfully!", "success");
      await loadVisits();
    } catch (err) {
      showToast(err.message || "Failed to update visit", "error");
    }
  };

  const handleDeleteVisit = async (id) => {
    try {
      await mockApi.deleteVisit(id);
      showToast("Visit deleted successfully!", "success");
      await loadVisits();
    } catch (err) {
      showToast(err.message || "Failed to delete visit", "error");
    }
  };

  const filteredVisits = visits.filter(v => {
    const matchesSearch =
      (v.school_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.district || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.contact_person || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.product_specifications || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.notes || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesInterest = filterInterest === 'all' || v.interest_level === filterInterest;
    const matchesStatus = filterStatus === 'all' || v.outcome_status === filterStatus;

    return matchesSearch && matchesInterest && matchesStatus;
  });

  const hotVisits = visits.filter(v => v.interest_level === 'Hot');
  const wonVisits = visits.filter(v => v.outcome_status === 'Won');

  if (loading && visits.length === 0) {
    return (
      <div className="min-h-screen vivid-void-canvas flex items-center justify-center text-white">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-400 text-xs">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen vivid-void-canvas text-white pb-24 selection:bg-amber-300 selection:text-black">
      {/* Mobile Compact Header (matches other roles' TheOne mobile top bar) */}
      <header className="md:hidden sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/75 backdrop-blur-xl px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-serif italic font-bold text-xl text-white shrink-0"
          >
            The<span className="text-amber-400">One</span>
          </button>
          <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
            CS
          </span>
          {user?.name && (
            <span className="text-[11px] font-medium text-white/75 truncate max-w-[140px]">
              {user.name}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setUser(null)}
          title="Sign Out"
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white/70 hover:text-white transition-colors shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Top Header & Desktop Nav with Lucid Block Glass & Apple Spring Tabs */}
      <header className="hidden md:block sticky top-0 z-40 border-b border-white/[0.08] bg-[#0c0d15]/85 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-[70px]">
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="font-serif italic font-bold text-xl text-white shrink-0"
              >
                The<span className="text-amber-400">One</span>
              </button>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
                CS
              </span>
              {user?.name && (
                <span className="text-xs font-medium text-white/75 truncate max-w-[140px]">
                  {user.name}
                </span>
              )}
            </div>

            {/* Desktop Navigation Tabs with Apple-grade Fluid Spring Layout */}
            <div className="hidden md:flex space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
              <div className="inline-flex p-1 rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-md">
                {navTabs.map(tab => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "relative px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 whitespace-nowrap z-10",
                        isActive
                          ? "text-black font-black"
                          : "text-white/55 hover:text-white hover:bg-white/[0.04]"
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="canvasserActiveTopTab"
                          className="absolute inset-0 bg-gradient-to-r from-amber-400 to-amber-300 rounded-xl shadow-[0_2px_12px_rgba(251,191,36,0.28)] -z-10"
                          transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.5 }}
                        />
                      )}
                      <Icon className={cn("w-4 h-4 relative z-10 transition-transform duration-200", isActive ? "text-black scale-105" : "text-white/50")} />
                      <span className="relative z-10 tracking-tight">{tab.label}</span>
                      {tab.badge && (
                        <span className={cn(
                          "relative z-10 px-1.5 py-0.2 rounded-full text-[10px] font-black",
                          isActive ? "bg-black text-amber-400" : "bg-rose-500 text-white animate-pulse"
                        )}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                onClick={() => setUser(null)}
                title="Sign Out"
                className="px-3 sm:px-3.5 py-1.5 sm:py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 rounded-xl transition-all duration-200 text-xs font-semibold text-white/80 hover:text-white flex items-center gap-1.5 shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0 text-white/60" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 md:pb-8 space-y-6">
        <div className="relative w-full">
          {/* ================= TAB 1: DEDICATED DASHBOARD OVERVIEW ================= */}
          {visitedTabs.has('dashboard') && (
            <div className={activeTab === 'dashboard' ? "tab-pane-active block" : "hidden"}>
              <div className="space-y-6">
                {/* Quick Action Banner */}
                <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-[#161420]/90 via-[#0e1017]/90 to-[#0c0d15]/90 border border-amber-500/30 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
                  {/* Luminous Top Catch & Accent Radial Light */}
                  <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/50 to-transparent" />
                  <div className="absolute right-0 top-0 w-80 h-80 bg-gradient-to-bl from-amber-500/15 via-yellow-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute -left-12 -bottom-12 w-48 h-48 bg-rose-500/5 rounded-full blur-2xl pointer-events-none" />

                  <div className="relative z-10">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">Field Sales Terminal</span>
                      <span className="text-white/20">·</span>
                      <span className="text-[11px] text-white/40">Live</span>
                    </div>

                    <h2 className="text-lg sm:text-xl font-black text-white mt-2 tracking-tight">
                      Log Today's School Visits
                    </h2>
                    <p className="text-xs sm:text-sm text-white/50 mt-1 max-w-md leading-relaxed">
                      Record school interactions and configure apparel requirements.
                    </p>

                    <div className="flex gap-3 sm:gap-4 mt-5 flex-wrap items-center">
                      <button
                        onClick={() => setActiveTab('new')}
                        className="h-12 px-6 sm:px-7 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-black font-black text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer min-w-[170px] tracking-wide"
                      >
                        <Plus className="w-4 h-4 stroke-[2.8]" />
                        <span>Log New Visit</span>
                      </button>

                      <button
                        onClick={() => setActiveTab('followups')}
                        className="h-12 px-5 sm:px-6 bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 font-bold text-xs sm:text-sm rounded-2xl border border-blue-500/30 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer backdrop-blur-md min-w-[170px]"
                      >
                        <CalendarClock className="w-4 h-4 text-blue-400" />
                        <span>Follow-ups Queue</span>
                        {followUpStats.attentionCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shadow-md shadow-rose-500/40 animate-pulse ml-1">
                            {followUpStats.attentionCount}
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => setActiveTab('leaderboard')}
                        className="h-12 px-5 sm:px-6 bg-white/[0.06] hover:bg-white/[0.12] text-white font-bold text-xs sm:text-sm rounded-2xl border border-white/[0.1] flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer backdrop-blur-md min-w-[150px]"
                      >
                        <Trophy className="w-4 h-4 text-amber-400" />
                        <span>Leaderboard</span>
                      </button>

                      <button
                        onClick={() => setActiveTab('schools')}
                        className="h-12 px-5 sm:px-6 bg-white/[0.06] hover:bg-white/[0.12] text-white font-bold text-xs sm:text-sm rounded-2xl border border-white/[0.1] flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] cursor-pointer backdrop-blur-md min-w-[150px]"
                      >
                        <Building2 className="w-4 h-4 text-amber-400" />
                        <span>Master DB</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dynamic Field Performance KPI Cards */}
                <DynamicKPISection currentUser={user} refreshTrigger={visits.length} />

                {/* Priority Follow-ups Quick Tracker Widget */}
                <div className="bg-[#0c0d15]/85 p-5 sm:p-6 rounded-3xl border border-white/[0.08] shadow-2xl backdrop-blur-2xl space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400">
                        <CalendarClock className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-white tracking-tight">
                          Priority Follow-ups Queue
                        </h3>
                        <p className="text-[11px] text-white/40">Actionable appointments scheduled across accounts</p>
                      </div>
                    </div>

                    <button
                      onClick={() => setActiveTab('followups')}
                      className="text-xs text-amber-400 font-bold hover:text-amber-300 transition-colors flex items-center gap-1 cursor-pointer bg-amber-400/10 px-3 py-1.5 rounded-xl border border-amber-400/20"
                    >
                      <span>Open Queue ({followUpStats.totalScheduled})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('followups')}
                      className="p-4 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 hover:border-rose-500/40 rounded-2xl text-left transition-all duration-200 hover:scale-[1.01] cursor-pointer relative overflow-hidden group shadow-lg"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-rose-300 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                          Due Today
                        </span>
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                      </div>
                      <span className="text-2xl sm:text-3xl font-black text-rose-400 mt-2 block">{followUpStats.dueToday}</span>
                      <span className="text-[11px] text-white/50 block mt-1 font-medium">Urgent client visits & calls</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('followups')}
                      className="p-4 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 hover:border-amber-400/40 rounded-2xl text-left transition-all duration-200 hover:scale-[1.01] cursor-pointer relative overflow-hidden group shadow-lg"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-amber-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          Tomorrow
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-300 uppercase font-semibold">
                          Next Day
                        </span>
                      </div>
                      <span className="text-2xl sm:text-3xl font-black text-amber-400 mt-2 block">{followUpStats.dueTomorrow}</span>
                      <span className="text-[11px] text-white/50 block mt-1 font-medium">Upcoming scheduled reviews</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('followups')}
                      className="p-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 hover:border-red-500/40 rounded-2xl text-left transition-all duration-200 hover:scale-[1.01] cursor-pointer relative overflow-hidden group shadow-lg"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-red-300 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                          Overdue
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 uppercase font-semibold">
                          Action req.
                        </span>
                      </div>
                      <span className="text-2xl sm:text-3xl font-black text-red-400 mt-2 block">{followUpStats.overdue}</span>
                      <span className="text-[11px] text-white/50 block mt-1 font-medium">Missed target dates</span>
                    </button>
                  </div>
                </div>

                {/* Pipeline Quick Summary Bento Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Lead Pipeline Breakdown */}
                  <div className="bg-[#0c0d15]/85 p-5 rounded-3xl border border-white/[0.08] shadow-2xl backdrop-blur-2xl space-y-3.5">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-amber-400/10 text-amber-400">
                          <Target className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-black text-white">Lead Pipeline Breakdown</h3>
                      </div>
                      <button
                        onClick={() => setActiveTab('list')}
                        className="text-xs text-amber-400 font-bold hover:text-amber-300 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <span>View All ({visits.length})</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="p-4 bg-gradient-to-br from-red-500/15 to-transparent border border-red-500/25 rounded-2xl relative overflow-hidden">
                        <span className="text-xs font-bold text-red-300 block">Hot Leads</span>
                        <span className="text-2xl sm:text-3xl font-black text-red-400 mt-1.5 block">{hotVisits.length}</span>
                        <span className="text-[10px] text-white/50 mt-1 block">Ready for quotation / samples</span>
                      </div>
                      <div className="p-4 bg-gradient-to-br from-emerald-500/15 to-transparent border border-emerald-500/25 rounded-2xl relative overflow-hidden">
                        <span className="text-xs font-bold text-emerald-300 block">Deals Won</span>
                        <span className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1.5 block">{wonVisits.length}</span>
                        <span className="text-[10px] text-white/50 mt-1 block">Successfully converted accounts</span>
                      </div>
                    </div>
                  </div>

                  {/* Recent School Visits */}
                  <div className="bg-[#0c0d15]/85 p-5 rounded-3xl border border-white/[0.08] shadow-2xl backdrop-blur-2xl space-y-3.5">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-white/[0.06] text-white/70">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-black text-white">Recent Field Activity</h3>
                      </div>
                      <button
                        onClick={() => setActiveTab('list')}
                        className="text-xs text-white/50 hover:text-white font-medium transition-colors"
                      >
                        See all records
                      </button>
                    </div>

                    <div className="space-y-2">
                      {visits.length === 0 ? (
                        <div className="py-6 text-center text-xs text-white/40">
                          No recent visits logged yet
                        </div>
                      ) : (
                        visits.slice(0, 3).map((visit) => (
                          <div
                            key={visit.id}
                            onClick={() => setActiveTab('list')}
                            className="p-3 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] hover:border-amber-400/30 rounded-2xl cursor-pointer transition-all duration-200 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-white truncate">{visit.school_name}</h4>
                              <p className="text-[11px] text-white/40 mt-0.5 truncate">{visit.district} • {visit.contact_person}</p>
                            </div>
                            <span className={cn(
                              "text-[10px] px-2.5 py-1 rounded-full font-bold whitespace-nowrap shrink-0",
                              visit.interest_level === 'Hot' ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                                visit.interest_level === 'Warm' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' :
                                  'bg-white/[0.06] text-white/60 border border-white/[0.08]'
                            )}>
                              {visit.outcome_status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: CLEAN NEW VISIT FORM ================= */}
          {visitedTabs.has('new') && (
            <div className={activeTab === 'new' ? "tab-pane-active block" : "hidden"}>
              <form
                onSubmit={handleSubmit}
                className="space-y-6 bg-[#0c0d15]/85 border border-white/[0.08] p-6 sm:p-7 rounded-3xl shadow-2xl backdrop-blur-2xl"
              >
                <div className="flex justify-between items-center pb-4 border-b border-white/[0.08]">
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">Log School Visit</h2>
                    <p className="text-xs text-white/50 mt-0.5">Record school interaction and configure quotation requirements</p>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                      New Entry
                    </span>
                  </div>
                </div>

                {/* Institution Selection via Master Database Picker */}
                <div>
                  <SchoolSearchPicker
                    selectedSchoolName={formData.school_name}
                    selectedDistrict={formData.district}
                    selectedInstitutionType={formData.institution_type}
                    isFromMasterDb={formData.is_from_master_db}
                    masterSchoolId={formData.master_school_id}
                    onSchoolChange={(data) => {
                      setFormData(prev => ({
                        ...prev,
                        school_name: data.school_name,
                        district: data.district,
                        institution_type: data.institution_type || prev.institution_type,
                        is_from_master_db: data.is_from_master_db,
                        master_school_id: data.master_school_id,
                        cluster_or_block: data.cluster_or_block || '',
                        contact_person: (data.contact_person !== undefined && data.contact_person !== null && data.contact_person !== '')
                          ? data.contact_person
                          : (data.is_from_master_db ? prev.contact_person : prev.contact_person),
                        phone: (data.phone !== undefined && data.phone !== null && data.phone !== '')
                          ? data.phone
                          : (data.is_from_master_db ? prev.phone : prev.phone),
                        student_strength: (data.student_strength !== undefined && data.student_strength !== null && data.student_strength !== '')
                          ? data.student_strength
                          : (data.is_from_master_db ? prev.student_strength : prev.student_strength)
                      }));
                    }}
                  />
                </div>

                {/* Contact Details */}
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <p className="text-xs font-bold text-white/80 uppercase tracking-wider">Contact Person &amp; Strength</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 w-4 h-4 text-white/40" />
                      <input
                        required
                        placeholder="Contact Person (e.g. Principal)"
                        value={formData.contact_person}
                        onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                        className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-white/40" />
                      <input
                        required
                        type="tel"
                        placeholder="Phone Number"
                        value={formData.phone}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner"
                      />
                    </div>
                  </div>
                  <div className="relative">
                    <Users className="absolute left-3.5 top-3.5 w-4 h-4 text-white/40" />
                    <input
                      type="number"
                      placeholder="Est. Student Strength (e.g. 1500)"
                      value={formData.student_strength}
                      onChange={e => setFormData({ ...formData, student_strength: Number(e.target.value) || '' })}
                      className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner"
                    />
                  </div>
                </div>

                {/* Product Interests Multi-select Chips by Company Division */}
                <div className="pt-4 border-t border-white/[0.08]">
                  <CompanyProductSelector
                    selectedProducts={formData.product_interests}
                    onToggleProduct={handleProductToggle}
                  />
                </div>

                {/* Product Specifications & Custom Requirements */}
                <div className="space-y-2 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-amber-400" />
                      Product Specifications &amp; Custom Requirements
                    </p>
                    <span className="text-[10px] text-white/40">Principal's specs</span>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Type specific material or design requirements (e.g. 100% combed cotton, 220 GSM uniform fabric, double-ribbed socks with school crest, customized buckle)..."
                    value={formData.product_specifications}
                    onChange={e => setFormData({ ...formData, product_specifications: e.target.value })}
                    className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl p-3.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 resize-none transition-all shadow-inner"
                  />
                </div>

                {/* Sample Photos / Reference Image Attachment */}
                <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      Sample Photos &amp; Reference Images
                    </p>
                    <span className="text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 font-bold">
                      {formData.attachments?.length || 0} attached
                    </span>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="cursor-pointer px-4 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-dashed border-white/20 hover:border-amber-400/60 rounded-xl text-xs font-bold text-white/80 hover:text-white flex items-center gap-2 transition-all">
                      <Image className="w-4 h-4 text-amber-400" />
                      <span>+ Attach Sample Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>
                    {isUploadingPhoto && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-semibold bg-amber-400/10 px-3 py-1.5 rounded-xl border border-amber-400/20 animate-pulse">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        Uploading to Cloud...
                      </span>
                    )}
                    <span className="text-[11px] text-white/40">Attach photos of school uniforms, socks, or design samples</span>
                  </div>

                  {formData.attachments && formData.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      {formData.attachments.map(att => (
                        <div key={att.id} className="relative group w-20 h-20 rounded-2xl overflow-hidden border border-white/20 bg-black shadow-md">
                          <img
                            src={att.url}
                            alt={att.name}
                            onClick={() => setPreviewImage(att.url)}
                            className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(att.id)}
                            className="absolute top-1.5 right-1.5 p-1 bg-black/80 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Interest Level Selection */}
                <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
                  <p className="text-xs font-bold text-white/80 uppercase tracking-wider">Interest Level</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {INTEREST_LEVELS.map(level => (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        key={level.label}
                        onClick={() => setFormData({ ...formData, interest_level: level.label })}
                        className={cn(
                          "py-3 px-3 rounded-2xl border flex items-center justify-center gap-1.5 transition-all text-xs font-bold cursor-pointer",
                          formData.interest_level === level.label
                            ? `${level.color} border-transparent text-white shadow-lg`
                            : `bg-black/30 ${level.border} ${level.text} hover:bg-white/[0.04]`
                        )}
                      >
                        {formData.interest_level === level.label && <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{level.label}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Outcome Status / Deal Stage Selection (Restricted for Canvassers) */}
                <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-white/80 uppercase tracking-wider">Visit Outcome</p>
                    <span className="text-[10px] text-white/40">Quotes &amp; orders are processed by Admin</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {CANVASSER_OUTCOME_STATUSES.map(status => {
                      const isSelected = formData.outcome_status === status;
                      return (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          key={status}
                          onClick={() => setFormData({ ...formData, outcome_status: status })}
                          className={cn(
                            "py-3 px-2 rounded-2xl border text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer shadow-sm",
                            isSelected
                              ? status === 'Sample Sent'
                                ? "bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-500/20 font-black"
                                : status === 'Not Interested'
                                  ? "bg-gray-700 text-white border-gray-500 font-bold"
                                  : "bg-gradient-to-r from-amber-400 to-amber-300 text-black border-amber-300 shadow-lg shadow-amber-400/20 font-black"
                              : "bg-black/30 text-white/50 border-white/[0.08] hover:border-white/20 hover:text-white"
                          )}
                        >
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{status}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Follow-up & Field Notes */}
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-white/80 uppercase tracking-wider">Next Action Follow-up</p>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-white/50 hover:text-white transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.noFollowUp}
                        onChange={e => setFormData({
                          ...formData,
                          noFollowUp: e.target.checked,
                          follow_up_date: e.target.checked ? '' : formData.follow_up_date
                        })}
                        className="rounded border-white/20 bg-black text-amber-400 focus:ring-0 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>No Follow-up Needed</span>
                    </label>
                  </div>

                  {!formData.noFollowUp && (
                    <AestheticDatePicker
                      value={formData.follow_up_date || ''}
                      onChange={(val) => setFormData(prev => ({ ...prev, follow_up_date: val }))}
                      placeholder="Select scheduled follow-up date..."
                    />
                  )}

                  <textarea
                    placeholder="Additional field notes / principal discussion summary..."
                    value={formData.notes}
                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl p-3.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 h-24 resize-none transition-all shadow-inner"
                  />
                </div>

                {/* In-App Inline Form Error Banner */}
                {formError && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-red-400 text-xs shadow-lg backdrop-blur-md"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                    <div className="flex-1 font-medium leading-relaxed">{formError}</div>
                    <button
                      type="button"
                      onClick={() => setFormError(null)}
                      className="text-red-400/60 hover:text-red-400 transition-colors p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                )}

                {/* Submit Button with Lucid Gradient */}
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  disabled={submitting}
                  type="submit"
                  className="w-full bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-black font-black py-4 rounded-2xl shadow-xl shadow-amber-400/20 transition-all text-sm disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? 'Saving School Visit...' : 'Submit School Visit'}
                </motion.button>
              </form>
            </div>
          )}

          {/* ================= TAB 3: MY VISITS LIST & EDIT ================= */}
          {visitedTabs.has('list') && (
            <div className={activeTab === 'list' ? "tab-pane-active block" : "hidden"}>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base sm:text-lg font-black text-white tracking-tight">My Field Visits</h2>
                    <p className="text-xs text-white/50">{filteredVisits.length} recorded visits</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('new')}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-400/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Visit
                  </button>
                </div>

                {/* Search and Filters with Lucid Glass */}
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input
                      type="text"
                      placeholder="Search by school, district, contact person..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full bg-[#0c0d15]/80 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-10 pr-4 py-3 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner backdrop-blur-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <AestheticSelect
                      value={filterInterest}
                      onChange={setFilterInterest}
                      size="sm"
                      options={[
                        { id: 'all', label: 'All Interests' },
                        { id: 'Hot', label: 'Hot' },
                        { id: 'Warm', label: 'Warm' },
                        { id: 'Cold', label: 'Cold' },
                        { id: 'Not Interested', label: 'Not Interested' }
                      ]}
                    />

                    <AestheticSelect
                      value={filterStatus}
                      onChange={setFilterStatus}
                      size="sm"
                      options={[
                        { id: 'all', label: 'All Statuses' },
                        { id: 'Order Won', label: 'Order Won' },
                        { id: 'Sample Submitted', label: 'Sample Submitted' },
                        { id: 'Follow-up Needed', label: 'Follow-up Needed' },
                        { id: 'Pending Decision', label: 'Pending Decision' },
                        { id: 'Lost', label: 'Lost' }
                      ]}
                    />
                  </div>
                </div>

                {/* List of Visits */}
                {loading ? (
                  <div className="text-center py-12 space-y-3">
                    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-white/40 text-xs">Loading field records...</p>
                  </div>
                ) : filteredVisits.length === 0 ? (
                  <div className="text-center py-14 bg-[#0c0d15]/80 rounded-3xl border border-white/[0.08] p-6 backdrop-blur-xl space-y-2">
                    <p className="text-sm text-white font-bold">No visits found.</p>
                    <p className="text-xs text-white/40">Tap "New Visit" to log your school visit.</p>
                    <button
                      onClick={() => setActiveTab('new')}
                      className="mt-3 px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-300 text-black font-black text-xs rounded-xl shadow-md shadow-amber-400/20 cursor-pointer"
                    >
                      Log Visit Now
                    </button>
                  </div>
                ) : (
                  filteredVisits.map((visit, idx) => {
                    const isOverdue = visit.follow_up_date && new Date(visit.follow_up_date) < new Date();

                    return (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        key={visit.id}
                        className="bg-[#0f1118] hover:bg-[#131622] p-5 sm:p-6 rounded-3xl border border-white/[0.08] hover:border-amber-400/30 shadow-xl space-y-3.5 relative transition-all duration-200"
                      >
                        {/* Header: School Name, Sub-info, and Clean Status Group */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-base text-white tracking-tight truncate">{visit.school_name}</h3>
                              {visit.is_from_master_db ? (
                                <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  Verified DB
                                </span>
                              ) : (
                                <span className="text-[11px] text-amber-400/90 flex items-center gap-1 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                  New Discovery
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-xs text-white/50 flex-wrap">
                              <span>{visit.district}</span>
                              {visit.institution_type && (
                                <>
                                  <span className="text-white/20">·</span>
                                  <span>{visit.institution_type}</span>
                                </>
                              )}
                              {visit.student_strength && (
                                <>
                                  <span className="text-white/20">·</span>
                                  <span className="text-white/70">{visit.student_strength} students</span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Elegant Status Indicators (Uncluttered) */}
                          <div className="flex items-center gap-3 shrink-0 text-xs">
                            {/* Interest Level */}
                            <span className={cn(
                              "flex items-center gap-1.5 font-bold tracking-wide",
                              visit.interest_level === 'Hot' ? 'text-rose-400' :
                                visit.interest_level === 'Warm' ? 'text-amber-400' :
                                  visit.interest_level === 'Cold' ? 'text-blue-400' : 'text-white/40'
                            )}>
                              <span className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                visit.interest_level === 'Hot' ? 'bg-rose-400 animate-pulse' :
                                  visit.interest_level === 'Warm' ? 'bg-amber-400' :
                                    visit.interest_level === 'Cold' ? 'bg-blue-400' : 'bg-white/40'
                              )} />
                              {visit.interest_level}
                            </span>

                            <span className="text-white/20">|</span>

                            {/* Outcome Status */}
                            <span className={cn(
                              "font-bold tracking-tight",
                              visit.outcome_status === 'Won' ? 'text-emerald-400' :
                                visit.outcome_status === 'Lost' ? 'text-rose-400' :
                                  'text-purple-300'
                            )}>
                              {visit.outcome_status}
                            </span>
                          </div>
                        </div>

                        {/* Contact Person & Direct Phone Call */}
                        <div className="flex items-center justify-between text-xs text-white/70 flex-wrap gap-2 pt-1 border-t border-white/[0.04]">
                          <div className="flex items-center gap-2">
                            <User className="w-3.5 h-3.5 text-white/40" />
                            <span className="font-medium text-white/90">{visit.contact_person || 'Management'}</span>
                            {visit.phone && (
                              <>
                                <span className="text-white/20">·</span>
                                <a href={`tel:${visit.phone}`} className="text-amber-400/90 hover:text-amber-300 hover:underline flex items-center gap-1 font-semibold">
                                  <Phone className="w-3 h-3 text-amber-400/70" />
                                  {visit.phone}
                                </a>
                              </>
                            )}
                          </div>

                          {/* Product Badges (Inline) */}
                          {Array.isArray(visit.product_interests) && visit.product_interests.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {visit.product_interests.map(p => (
                                <ProductBadge key={p} product={p} size="sm" />
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Product Specifications (Minimalist Left Accent - No Clunky Box) */}
                        {visit.product_specifications && (
                          <div className="border-l-2 border-amber-400/40 pl-3.5 py-1 text-xs text-white/80 space-y-0.5">
                            <span className="text-[10px] uppercase tracking-wider text-amber-400/90 block font-bold">
                              Requirements &amp; Specifications
                            </span>
                            <p className="leading-relaxed text-white/75">{visit.product_specifications}</p>
                          </div>
                        )}

                        {/* Meeting Notes (Clean Left Border Quote) */}
                        {visit.notes && (
                          <div className="border-l-2 border-white/20 pl-3.5 py-0.5 text-xs text-white/60 italic leading-relaxed">
                            "{visit.notes}"
                          </div>
                        )}

                        {/* Photo Attachments - Click to Load on-demand to preserve bandwidth */}
                        {Array.isArray(visit.attachments) && visit.attachments.length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap pt-1">
                            <span className="text-[10px] uppercase text-white/40 flex items-center gap-1 mr-1 font-semibold">
                              <Camera className="w-3 h-3 text-amber-400" />
                              Photos ({visit.attachments.length}):
                            </span>
                            {visit.attachments.map((att, i) => (
                              <button
                                key={att.id || i}
                                type="button"
                                onClick={() => setPreviewImage(att.url)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-amber-400/15 text-white/80 hover:text-amber-300 border border-white/10 hover:border-amber-400/30 transition-all cursor-pointer shadow-sm group active:scale-95"
                                title={`Click to load from cloud: ${att.name || 'Photo'}`}
                              >
                                <Camera className="w-3 h-3 text-amber-400/80 group-hover:text-amber-400" />
                                <span className="truncate max-w-[120px]">{att.name || `Photo ${i + 1}`}</span>
                                {att.size && (
                                  <span className="text-[10px] text-white/40 group-hover:text-amber-300/60 font-mono">
                                    ({Math.round(att.size / 1024)} KB)
                                  </span>
                                )}
                                <Eye className="w-3 h-3 text-white/40 group-hover:text-amber-300 ml-0.5" />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Card Footer: Follow-up & Audit & Actions */}
                        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs flex-wrap gap-2">
                          <div className="flex items-center gap-3 text-[11px] text-white/50">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Calendar className="w-3.5 h-3.5 text-amber-400" />
                              Follow-up: <strong className={cn(isOverdue ? "text-rose-400 font-bold" : "text-white/80")}>
                                {visit.follow_up_date || 'None'}
                                {isOverdue && ' (Overdue)'}
                              </strong>
                            </span>

                            {visit.last_edited_by_name && (
                              <>
                                <span className="text-white/20 hidden sm:inline">·</span>
                                <button
                                  type="button"
                                  onClick={() => setInspectHistoryVisit(visit)}
                                  className="text-white/40 hover:text-amber-400 transition-colors flex items-center gap-1 cursor-pointer text-[10px] font-medium"
                                  title="Inspect audit history"
                                >
                                  <History className="w-3 h-3 text-white/30" />
                                  <span>Edited by {visit.last_edited_by_name} ({visit.edit_count ?? visit.edit_history?.length ?? 0})</span>
                                </button>
                              </>
                            )}
                          </div>

                          <button
                            onClick={() => setEditingVisit(visit)}
                            className="px-3.5 py-1.5 bg-white/[0.05] hover:bg-amber-400/15 text-white/80 hover:text-amber-300 border border-white/10 hover:border-amber-400/40 rounded-xl font-bold flex items-center gap-1.5 transition-all text-xs cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                            <span>Edit Visit</span>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ================= TAB: PRIORITY FOLLOW-UPS ================= */}
          {visitedTabs.has('followups') && (
            <div className={activeTab === 'followups' ? "tab-pane-active block" : "hidden"}>
              <ErrorBoundary>
                <FollowUpsPipelineModule currentUser={user} canvasserScoped={true} />
              </ErrorBoundary>
            </div>
          )}

          {/* ================= TAB 4: REGULAR EXPENSES (DAILY TRACK: PETROL / FOOD / OTHERS / PROOF) ================= */}
          {visitedTabs.has('expenses') && (
            <div className={activeTab === 'expenses' ? "tab-pane-active block space-y-6" : "hidden"}>
              {/* Summary Ribbon */}
              {(() => {
                const totalSpend = regularExpenses.reduce((s, r) => s + (Number(r.amount) || 0), 0);
                const petrolSpend = regularExpenses.reduce((s, r) => s + (Number(r.petrol_amount) || (r.category === 'Petrol' ? Number(r.amount) : 0)), 0);
                const foodSpend = regularExpenses.reduce((s, r) => s + (Number(r.food_amount) || (r.category === 'Food' ? Number(r.amount) : 0)), 0);
                const othersSpend = Math.max(0, totalSpend - petrolSpend - foodSpend);
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold flex items-center justify-between">
                        <span>Total Logged</span>
                        <Wallet className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div className="text-xl font-black font-mono text-amber-400 mt-1">
                        ₹{totalSpend.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-0.5">{regularExpenses.length} days recorded</div>
                    </div>
                    <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold flex items-center justify-between">
                        <span className="flex items-center gap-1"><Fuel className="w-3 h-3 text-amber-400" /> Petrol</span>
                        <span className="text-[10px] font-mono text-gray-500">{totalSpend > 0 ? Math.round((petrolSpend / totalSpend) * 100) : 0}%</span>
                      </div>
                      <div className="text-xl font-black font-mono text-amber-300 mt-1">
                        ₹{petrolSpend.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold flex items-center justify-between">
                        <span className="flex items-center gap-1"><Utensils className="w-3 h-3 text-sky-400" /> Food</span>
                        <span className="text-[10px] font-mono text-gray-500">{totalSpend > 0 ? Math.round((foodSpend / totalSpend) * 100) : 0}%</span>
                      </div>
                      <div className="text-xl font-black font-mono text-sky-300 mt-1">
                        ₹{foodSpend.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold flex items-center justify-between">
                        <span className="flex items-center gap-1"><Wallet className="w-3 h-3 text-purple-400" /> Others</span>
                        <span className="text-[10px] font-mono text-gray-500">{totalSpend > 0 ? Math.round((othersSpend / totalSpend) * 100) : 0}%</span>
                      </div>
                      <div className="text-xl font-black font-mono text-purple-300 mt-1">
                        ₹{othersSpend.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Full-Width Controls & Action Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0d15]/90 border border-white/[0.08] rounded-2xl p-4 shadow-xl">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-amber-400" />
                    <span>Field Expense Ledger</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Itemized daily track of canvassing fuel, meals, and route expenses.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                  {/* View Mode: Cards vs Calendar */}
                  <div className="flex items-center bg-white/[0.04] border border-white/10 rounded-xl p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpenseViewMode('cards')}
                      className={cn(
                        "p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer",
                        expenseViewMode === 'cards'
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
                      onClick={() => setExpenseViewMode('calendar')}
                      className={cn(
                        "p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer",
                        expenseViewMode === 'calendar'
                          ? "bg-amber-400/20 text-amber-300 font-bold shadow-sm"
                          : "text-gray-400 hover:text-white"
                      )}
                      title="Calendar & Visits Linked View"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span className="text-[11px]">Calendar</span>
                    </button>
                  </div>

                  <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search date, district, notes..."
                      value={expenseSearchQuery}
                      onChange={(e) => setExpenseSearchQuery(e.target.value)}
                      className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-7 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {expenseSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setExpenseSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenNewExpense()}
                    className="px-4 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-400/20 active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Log Day's Expense</span>
                  </button>
                </div>
              </div>

              {/* Full-Width Financial Statement Cards (NO BADGES) */}
              {expenseViewMode === 'cards' && (() => {
                const q = expenseSearchQuery.toLowerCase().trim();
                const filtered = regularExpenses.filter(exp => {
                  if (!q) return true;
                  return (
                    (exp.expense_date || '').toLowerCase().includes(q) ||
                    (exp.district || '').toLowerCase().includes(q) ||
                    (exp.notes || '').toLowerCase().includes(q) ||
                    (Array.isArray(exp.other_expenses) && exp.other_expenses.some(o => (o.name || '').toLowerCase().includes(q)))
                  );
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-16 text-center text-gray-500 text-xs bg-[#0c0d15]/80 rounded-3xl border border-white/[0.08] p-8 backdrop-blur-xl space-y-3">
                      <Wallet className="w-12 h-12 mx-auto opacity-30 text-amber-400" />
                      <p className="text-base font-bold text-white">No expense logs recorded yet</p>
                      <p className="text-xs text-gray-400 max-w-sm mx-auto">
                        Record your daily canvassing petrol, food, and route expenses to keep your accounts clear and reimbursed.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenNewExpense}
                        className="mt-2 px-5 py-2.5 bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs rounded-xl shadow-lg shadow-amber-400/20 cursor-pointer inline-flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Log First Expense</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filtered.map(exp => {
                      const pAmt = Number(exp.petrol_amount) || (exp.category === 'Petrol' ? Number(exp.amount) : 0);
                      const fAmt = Number(exp.food_amount) || (exp.category === 'Food' ? Number(exp.amount) : 0);
                      let others = [];
                      if (Array.isArray(exp.other_expenses)) others = exp.other_expenses;
                      else if (typeof exp.other_expenses === 'string') {
                        try { others = JSON.parse(exp.other_expenses); } catch { }
                      }
                      let atts = [];
                      if (Array.isArray(exp.attachments)) atts = exp.attachments;
                      else if (typeof exp.attachments === 'string') {
                        try { atts = JSON.parse(exp.attachments); } catch { }
                      }

                      return (
                        <div
                          key={exp.id}
                          className="bg-[#0f1118] hover:bg-[#131622] p-5 rounded-3xl border border-white/[0.08] hover:border-amber-400/30 shadow-xl space-y-4 relative transition-all duration-200 flex flex-col justify-between group"
                        >
                          <div className="space-y-3.5">
                            {/* Card Header: Date & Route + Grand Total */}
                            <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-2 text-white font-bold text-sm">
                                  <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <span className="font-mono tracking-tight" title={exp.expense_date}>
                                    {formatRelativeExpenseDate(exp.expense_date)}
                                  </span>
                                </div>
                                <div className="text-xs text-gray-400 truncate">
                                  {exp.district || 'Unassigned District / Route'}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <div className="text-[10px] uppercase font-bold tracking-wider text-gray-400">Total Spent</div>
                                <div className="text-base font-black font-mono text-amber-400">
                                  ₹{Number(exp.amount || 0).toLocaleString('en-IN')}
                                </div>
                              </div>
                            </div>

                            {/* Itemized Financial Ledger Breakdown (NO BADGES) */}
                            <div className="bg-black/35 rounded-2xl p-3.5 border border-white/[0.05] space-y-2">
                              {pAmt > 0 && (
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-300 flex items-center gap-2 font-medium">
                                    <Fuel className="w-3.5 h-3.5 text-amber-400/90" />
                                    <span>Petrol &amp; Fuel</span>
                                  </span>
                                  <span className="font-mono font-bold text-white">₹{pAmt.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                              {fAmt > 0 && (
                                <div className={cn(
                                  "flex items-center justify-between text-xs font-medium",
                                  pAmt > 0 && "pt-2 border-t border-white/[0.04]"
                                )}>
                                  <span className="text-gray-300 flex items-center gap-2">
                                    <Utensils className="w-3.5 h-3.5 text-sky-400/90" />
                                    <span>Food &amp; Refreshments</span>
                                  </span>
                                  <span className="font-mono font-bold text-white">₹{fAmt.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                              {others.map((oth, oIdx) => (
                                <div
                                  key={oth.id || oIdx}
                                  className={cn(
                                    "flex items-center justify-between text-xs font-medium",
                                    (pAmt > 0 || fAmt > 0 || oIdx > 0) && "pt-2 border-t border-white/[0.04]"
                                  )}
                                >
                                  <span className="text-gray-300 flex items-center gap-2">
                                    <Wallet className="w-3.5 h-3.5 text-purple-400/90" />
                                    <span className="truncate max-w-[170px]">{oth.name || 'Other Expense'}</span>
                                  </span>
                                  <span className="font-mono font-bold text-white">₹{Number(oth.amount || 0).toLocaleString('en-IN')}</span>
                                </div>
                              ))}
                            </div>

                            {/* Remarks / Notes (Subtle Quote) */}
                            {exp.notes && (
                              <p className="text-xs text-gray-400 bg-white/[0.02] border border-white/[0.04] rounded-xl px-3 py-2 italic line-clamp-2">
                                "{exp.notes}"
                              </p>
                            )}

                            {/* Attached Bill Proofs Gallery */}
                            {atts.length > 0 && (
                              <div className="space-y-1.5 pt-1">
                                <div className="text-[10px] uppercase tracking-wider font-bold text-gray-400 flex items-center justify-between">
                                  <span className="flex items-center gap-1.5">
                                    <Camera className="w-3 h-3 text-amber-400" />
                                    <span>Receipt Proofs</span>
                                  </span>
                                  <span className="text-gray-500 font-mono text-[10px]">{atts.length} attached</span>
                                </div>
                                <div className="flex items-center gap-2 overflow-x-auto py-1">
                                  {atts.map((att, aIdx) => (
                                    <div
                                      key={aIdx}
                                      onClick={() => setExpenseLightboxUrl(att.url)}
                                      className="relative w-14 h-14 rounded-xl overflow-hidden border border-white/10 hover:border-amber-400/60 transition-all cursor-pointer shrink-0 shadow-md group/img"
                                      title="Click to preview receipt"
                                    >
                                      <img src={att.url} alt={att.name || 'Proof'} className="w-full h-full object-cover group-hover/img:scale-110 transition-transform" />
                                      <div className="absolute inset-0 bg-black/40 group-hover/img:bg-transparent transition-colors flex items-center justify-center">
                                        <Eye className="w-3.5 h-3.5 text-white opacity-0 group-hover/img:opacity-100 transition-opacity" />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Footer Actions */}
                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.05] text-xs">
                            <span className="text-[10px] font-mono text-gray-500 truncate max-w-[130px]">{exp.id}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartEditExpense(exp)}
                                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 hover:text-amber-300 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRegularExpense(exp.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Calendar View - Compact 1-View */}
              {expenseViewMode === 'calendar' && (
                <div className="space-y-3">
                  {/* Calendar Month Header Ribbon */}
                  <div className="bg-[#0c0d15]/90 border border-white/[0.08] p-3 sm:p-4 rounded-2xl backdrop-blur-xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 sm:p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400 shadow-inner">
                        <CalendarDays className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                          {expenseCalendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </h2>
                        <p className="text-[11px] text-gray-400">
                          Tap any date to view your daily expenses linked with your school field visits.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-black/40 border border-white/10 p-1 rounded-xl self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setExpenseCalendarMonth(p => new Date(p.getFullYear(), p.getMonth() - 1, 1))}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        title="Previous Month"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const today = new Date();
                          setExpenseCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                          setSelectedExpenseDate(today.toISOString().split('T')[0]);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-amber-300 hover:text-amber-200 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 transition-all cursor-pointer"
                        title="Go to Today"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpenseCalendarMonth(p => new Date(p.getFullYear(), p.getMonth() + 1, 1))}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        title="Next Month"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Calendar Grid - Compact View (No Scrolling) */}
                  <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-2.5 sm:p-3.5 shadow-2xl backdrop-blur-2xl space-y-1.5">
                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center pb-1 border-b border-white/[0.06]">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => (
                        <div key={day} className={cn(
                          "text-[10px] font-black uppercase tracking-wider py-0.5",
                          idx >= 5 ? "text-amber-400/70" : "text-gray-400"
                        )}>
                          {day}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {canvasserCalendarGrid.map((cell, idx) => {
                        const dayExpenses = canvasserExpensesByDate[cell.iso] || [];
                        const dayVisits = canvasserVisitsByDate[cell.iso] || [];
                        const daySpend = dayExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                        const isSelected = cell.iso === selectedExpenseDate;
                        const isToday = cell.iso === new Date().toISOString().split('T')[0];

                        return (
                          <div
                            key={cell.key || `${cell.iso}_${idx}`}
                            onClick={() => {
                              setSelectedExpenseDate(cell.iso);
                              setIsDayActivityModalOpen(true);
                            }}
                            className={cn(
                              "h-[62px] sm:h-[70px] lg:h-[74px] p-1.5 sm:p-2 rounded-xl border transition-all duration-150 flex flex-col justify-between cursor-pointer select-none relative group overflow-hidden",
                              isSelected
                                ? "bg-amber-400/[0.14] border-amber-400 shadow-md shadow-amber-400/10 ring-1.5 ring-amber-400/90 z-10"
                                : cell.isCurrentMonth
                                  ? "bg-[#10121b]/80 hover:bg-[#151824] border-white/[0.07] hover:border-white/20"
                                  : "bg-white/[0.01] border-white/[0.03] opacity-35 hover:opacity-70"
                            )}
                          >
                            <div className="flex items-center justify-between leading-none">
                              <span className={cn(
                                "w-5 h-5 rounded-md flex items-center justify-center font-mono font-black text-[11px]",
                                isToday
                                  ? "bg-amber-400 text-black font-extrabold shadow-sm shadow-amber-400/30"
                                  : isSelected
                                    ? "text-amber-300 font-bold"
                                    : cell.isCurrentMonth
                                      ? "text-gray-200"
                                      : "text-gray-500"
                              )}>
                                {cell.dayNum}
                              </span>

                              {isToday ? (
                                <span className="text-[8px] font-black uppercase tracking-wider text-amber-300 bg-amber-400/20 border border-amber-400/40 px-1 py-0.2 rounded hidden sm:inline-block">
                                  Today
                                </span>
                              ) : isSelected ? (
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                              ) : null}
                            </div>

                            <div className="space-y-0.5 my-auto">
                              {daySpend > 0 && (
                                <div className="text-[10px] sm:text-[11px] font-black font-mono text-amber-400 leading-tight truncate">
                                  ₹{daySpend >= 100000 ? `${(daySpend / 100000).toFixed(1)}L` : daySpend >= 10000 ? `${(daySpend / 1000).toFixed(0)}k` : daySpend.toLocaleString('en-IN')}
                                </div>
                              )}

                              {dayVisits.length > 0 && (
                                <div className="text-[9px] sm:text-[10px] font-bold font-mono text-emerald-300 flex items-center gap-0.5 leading-tight truncate">
                                  <Building2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                  <span>{dayVisits.length} {dayVisits.length === 1 ? 'v' : 'vs'}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[9px] text-gray-500 font-medium leading-none">
                              {dayExpenses.length > 0 && (
                                <span className="text-gray-400 truncate text-[9px]">
                                  {dayExpenses.length} {dayExpenses.length === 1 ? 'log' : 'logs'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>
              )}
            </div>
          )}

          {/* ── DAY ACTIVITY BREAKDOWN POPUP MODAL FOR CANVASSER ── */}
          {isDayActivityModalOpen && createPortal(
            <div className="fixed inset-0 z-[99990] flex items-center justify-center p-3 sm:p-5">
              {/* Backdrop */}
              <div
                className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                onClick={() => setIsDayActivityModalOpen(false)}
              />

              {/* Dialog Container */}
              <div className="relative w-full max-w-lg md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#0c0d16] border border-white/15 rounded-3xl p-5 sm:p-7 shadow-2xl z-10 flex flex-col space-y-5 overflow-hidden">

                {/* Sticky Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08] shrink-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Day Activity Breakdown</span>
                      </span>

                      {/* Day Stepper Controls */}
                      <div className="flex items-center gap-1 bg-white/[0.05] border border-white/10 rounded-xl p-0.5 ml-2">
                        <button
                          type="button"
                          onClick={() => handleJumpExpenseDay(-1)}
                          className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          title="Previous Day"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const todayIso = new Date().toISOString().split('T')[0];
                            setSelectedExpenseDate(todayIso);
                            const today = new Date();
                            setExpenseCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                          }}
                          className="px-2 py-0.5 rounded-lg text-[10px] font-bold text-amber-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          title="Jump to Today"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJumpExpenseDay(1)}
                          className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          title="Next Day"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1 flex items-center gap-2">
                      <span>
                        {new Date(selectedExpenseDate + 'T00:00:00').toLocaleDateString('en-IN', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </span>
                      {selectedExpenseDate === new Date().toISOString().split('T')[0] && (
                        <span className="text-[10px] font-bold text-amber-300 bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 rounded-full">
                          Today
                        </span>
                      )}
                    </h3>
                  </div>

                  {/* Header Right: KPIs, Action, and Close */}
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <div className="bg-amber-400/10 border border-amber-400/30 px-3 py-1.5 rounded-xl">
                      <div className="text-[9px] uppercase font-bold text-gray-400">My Spend</div>
                      <div className="text-sm sm:text-base font-black font-mono text-amber-400">
                        ₹{canvasserSelectedDayActivity.totalSpend.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div className="bg-emerald-400/10 border border-emerald-400/30 px-3 py-1.5 rounded-xl">
                      <div className="text-[9px] uppercase font-bold text-gray-400">My Visits</div>
                      <div className="text-sm sm:text-base font-black font-mono text-emerald-400">
                        {canvasserSelectedDayActivity.visits.length} Completed
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenNewExpense(selectedExpenseDate)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-xs flex items-center gap-1.5 shadow-md shadow-amber-400/20 active:scale-95 transition-all cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Log Expense</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDayActivityModalOpen(false)}
                      className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer ml-1"
                      title="Close Breakdown"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="overflow-y-auto pr-1 space-y-5 flex-1 custom-scrollbar">
                  {!canvasserSelectedDayActivity.hasActivity ? (
                    <div className="py-14 text-center text-gray-400 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mx-auto text-gray-500">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white/70">No activity recorded for this date</p>
                        <p className="text-xs text-white/40 mt-0.5">No school visits or regular expenses were logged on {formatRelativeExpenseDate(selectedExpenseDate)}.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenNewExpense(selectedExpenseDate)}
                        className="mt-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-amber-400 border border-amber-400/30 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Day's Expense Now</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {/* Column 1: Daily Regular Expenses */}
                      <div className="bg-[#0b0c13] border border-white/[0.06] rounded-2xl p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-white/[0.05]">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                            <Wallet className="w-3.5 h-3.5" />
                            <span>My Regular Expense Log</span>
                          </span>
                          <span className="text-xs font-black font-mono text-amber-300">
                            Total: ₹{canvasserSelectedDayActivity.totalSpend.toLocaleString('en-IN')}
                          </span>
                        </div>

                        {canvasserSelectedDayActivity.expenses.length === 0 ? (
                          <div className="py-8 text-center text-gray-400 space-y-2">
                            <p className="text-xs text-gray-500">No regular expense logged for this date.</p>
                            <button
                              type="button"
                              onClick={() => handleOpenNewExpense(selectedExpenseDate)}
                              className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Log Expense Now</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {canvasserSelectedDayActivity.expenses.map((exp) => {
                              const petrolVal = Number(exp.petrol_amount) || (exp.category === 'Petrol' ? Number(exp.amount) : 0);
                              const foodVal = Number(exp.food_amount) || (exp.category === 'Food' ? Number(exp.amount) : 0);
                              let others = [];
                              if (Array.isArray(exp.other_expenses)) others = exp.other_expenses;
                              else if (typeof exp.other_expenses === 'string') {
                                try { others = JSON.parse(exp.other_expenses); } catch { }
                              }
                              let atts = [];
                              if (Array.isArray(exp.attachments)) atts = exp.attachments;
                              else if (typeof exp.attachments === 'string') {
                                try { atts = JSON.parse(exp.attachments); } catch { }
                              }

                              return (
                                <div key={exp.id} className="space-y-3">
                                  <div className="divide-y divide-white/[0.05] border border-white/[0.08] rounded-2xl bg-black/30 overflow-hidden text-xs">
                                    <div className="flex items-center justify-between px-3.5 py-2.5 hover:bg-white/[0.02]">
                                      <span className="flex items-center gap-2 text-gray-300">
                                        <Fuel className="w-3.5 h-3.5 text-amber-400" />
                                        <span>Petrol / Fuel</span>
                                      </span>
                                      <span className="font-mono font-bold text-white">
                                        {petrolVal > 0 ? `₹${petrolVal.toLocaleString('en-IN')}` : <span className="text-gray-600">-</span>}
                                      </span>
                                    </div>

                                    <div className="flex items-center justify-between px-3.5 py-2.5 hover:bg-white/[0.02]">
                                      <span className="flex items-center gap-2 text-gray-300">
                                        <Utensils className="w-3.5 h-3.5 text-sky-400" />
                                        <span>Food &amp; Meals</span>
                                      </span>
                                      <span className="font-mono font-bold text-white">
                                        {foodVal > 0 ? `₹${foodVal.toLocaleString('en-IN')}` : <span className="text-gray-600">-</span>}
                                      </span>
                                    </div>

                                    {others.map((oth, oIdx) => (
                                      <div key={oIdx} className="flex items-center justify-between px-3.5 py-2.5 hover:bg-white/[0.02]">
                                        <span className="flex items-center gap-2 text-gray-300">
                                          <Wallet className="w-3.5 h-3.5 text-purple-400" />
                                          <span>{oth.name || `Other Expense #${oIdx + 1}`}</span>
                                        </span>
                                        <span className="font-mono font-bold text-white">
                                          {Number(oth.amount) > 0 ? `₹${Number(oth.amount).toLocaleString('en-IN')}` : '-'}
                                        </span>
                                      </div>
                                    ))}

                                    <div className="flex items-center justify-between px-3.5 py-2.5 bg-amber-400/[0.06] font-bold">
                                      <span className="text-amber-300 uppercase tracking-wider text-[11px]">Total Day Outlay</span>
                                      <span className="font-mono font-black text-amber-400 text-sm">
                                        ₹{Number(exp.amount || 0).toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                  </div>

                                  {atts.length > 0 && (
                                    <div className="space-y-1.5">
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                                        <Camera className="w-3 h-3 text-amber-400" />
                                        <span>Attached Proofs / Bills ({atts.length})</span>
                                      </div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        {atts.map((att, aIdx) => (
                                          <div
                                            key={aIdx}
                                            onClick={() => setExpenseLightboxUrl(att.url)}
                                            className="relative group w-14 h-14 rounded-xl overflow-hidden border border-white/15 hover:border-amber-400 cursor-pointer transition-all"
                                          >
                                            <img src={att.url} alt="proof" className="w-full h-full object-cover" />
                                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                              <Eye className="w-4 h-4 text-white" />
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex items-center justify-between text-xs pt-1">
                                    <div className="text-gray-400 italic text-[11px] truncate max-w-[280px]">
                                      {exp.notes ? `“${exp.notes}”` : 'No remarks.'}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditExpense(exp)}
                                        className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-300 cursor-pointer"
                                        title="Edit Expense"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteRegularExpense(exp.id)}
                                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer"
                                        title="Delete Expense"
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

                      {/* Column 2: My School Field Visits Completed on this Date */}
                      <div className="bg-[#0b0c13] border border-white/[0.06] rounded-2xl p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-white/[0.05]">
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>My Field Visits on this Date</span>
                          </span>
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {canvasserSelectedDayActivity.visits.length} {canvasserSelectedDayActivity.visits.length === 1 ? 'Visit' : 'Visits'}
                          </span>
                        </div>

                        {canvasserSelectedDayActivity.visits.length === 0 ? (
                          <div className="py-8 text-center text-gray-400 space-y-2">
                            <p className="text-xs text-gray-500">No field visits recorded on this date.</p>
                          </div>
                        ) : (
                          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                            {canvasserSelectedDayActivity.visits.map((v, vIdx) => (
                              <div
                                key={v.id || vIdx}
                                className="p-3.5 rounded-2xl bg-black/40 border border-white/[0.07] hover:border-emerald-400/40 transition-colors space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="font-bold text-white text-xs leading-snug">
                                    {v.school_name}
                                  </div>
                                  {v.outcome_status && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/[0.06] border border-white/10 text-emerald-300 shrink-0">
                                      {v.outcome_status}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-400">
                                  {v.district && (
                                    <span className="flex items-center gap-1">
                                      <MapPin className="w-3 h-3 text-gray-500" />
                                      <span>{v.district}</span>
                                    </span>
                                  )}
                                  {v.contact_person && (
                                    <span className="flex items-center gap-1">
                                      <User className="w-3 h-3 text-gray-500" />
                                      <span>{v.contact_person}</span>
                                    </span>
                                  )}
                                  {v.phone && (
                                    <span className="flex items-center gap-1 font-mono">
                                      <Phone className="w-3 h-3 text-gray-500" />
                                      <span>{v.phone}</span>
                                    </span>
                                  )}
                                </div>

                                {v.notes && (
                                  <p className="text-[11px] text-gray-400 italic bg-white/[0.02] p-2 rounded-xl border border-white/[0.04]">
                                    “{v.notes}”
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}

          {/* ── DEDICATED MODAL FOR LOGGING & EDITING EXPENSES ── */}
          {isExpenseModalOpen && createPortal(
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
              <div className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setIsExpenseModalOpen(false)} />
              <form
                onSubmit={handleSaveRegularExpense}
                className="relative w-full max-w-lg md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] bg-[#12141f] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl z-10 flex flex-col overflow-hidden"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-amber-400" />
                    <span>{editingExpenseId ? 'Edit Daily Expense Log' : 'Log Daily Canvassing Expense'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Form Body - Responsive 2 Column on PC */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto flex-1 py-3 pr-1 scrollbar-thin scrollbar-thumb-white/10">
                  {/* Left Column: Route, Core Expenses, Notes, Daily Total */}
                  <div className="space-y-4">
                    {/* Date & District */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Date of Canvassing</label>
                        <AestheticDatePicker
                          value={expenseForm.expense_date}
                          onChange={(val) => setExpenseForm(prev => ({ ...prev, expense_date: val }))}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">District / Route</label>
                        <input
                          type="text"
                          placeholder="e.g. Salem - Namakkal Route"
                          value={expenseForm.district}
                          onChange={(e) => setExpenseForm(prev => ({ ...prev, district: e.target.value }))}
                          className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400/60"
                        />
                      </div>
                    </div>

                    {/* Core Daily Expenses: Petrol & Food */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400/90">Core Canvassing Expenses</div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1">
                            <Fuel className="w-3 h-3 text-amber-400" /> Petrol &amp; Fuel (₹)
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={expenseForm.petrol_amount}
                            onChange={(e) => setExpenseForm(prev => ({ ...prev, petrol_amount: e.target.value }))}
                            className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-amber-300 placeholder-gray-600 focus:outline-none focus:border-amber-400/60"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1 flex items-center gap-1">
                            <Utensils className="w-3 h-3 text-sky-400" /> Food &amp; Meals (₹)
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={expenseForm.food_amount}
                            onChange={(e) => setExpenseForm(prev => ({ ...prev, food_amount: e.target.value }))}
                            className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono font-bold text-sky-300 placeholder-gray-600 focus:outline-none focus:border-amber-400/60"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Notes / Route remarks */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Notes / Remarks</label>
                      <input
                        type="text"
                        placeholder="e.g. Fuel filled at Salem BPCL / Route included 4 schools"
                        value={expenseForm.notes}
                        onChange={(e) => setExpenseForm(prev => ({ ...prev, notes: e.target.value }))}
                        className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400/60"
                      />
                    </div>

                    {/* Auto-Calculated Daily Total Bar */}
                    {(() => {
                      const p = Number(expenseForm.petrol_amount) || 0;
                      const f = Number(expenseForm.food_amount) || 0;
                      const o = (expenseForm.other_expenses || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                      const grandTotal = p + f + o;
                      return (
                        <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl p-3.5 flex items-center justify-between">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Daily Grand Total</div>
                            <div className="text-[11px] text-gray-400 mt-0.5 font-mono">
                              Petrol ₹{p} + Food ₹{f} + Others ₹{o}
                            </div>
                          </div>
                          <div className="text-xl font-black font-mono text-amber-400">
                            ₹{grandTotal.toLocaleString('en-IN')}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Right Column: Other Expenses & Bill Proofs */}
                  <div className="space-y-4">
                    {/* Other Expenses (Named & Dynamic) */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                          <Wallet className="w-3 h-3 text-purple-400" />
                          <span>Other Expenses (Custom Named)</span>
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

                      {(expenseForm.other_expenses || []).length === 0 ? (
                        <p className="text-[11px] text-gray-500 italic">No other expenses added. Click "+ Add Item" to name and enter custom expenses (Toll, Auto, Parking, etc.).</p>
                      ) : (
                        <div className="space-y-2">
                          {expenseForm.other_expenses.map((item, idx) => (
                            <div key={item.id || idx} className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="Expense name (e.g. Toll Gate / Auto)"
                                value={item.name}
                                onChange={(e) => handleUpdateOtherExpenseItem(idx, 'name', e.target.value)}
                                className="flex-1 bg-[#0c0d15] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-purple-400/60"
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
                                  className="w-full bg-[#0c0d15] border border-white/10 rounded-xl pl-6 pr-2 py-1.5 text-xs font-mono font-bold text-white placeholder-gray-600 focus:outline-none focus:border-purple-400/60"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveOtherExpenseItem(idx)}
                                className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer shrink-0"
                                title="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Cloud Bill Proof Upload (ImageKit) */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                          <Camera className="w-3 h-3 text-amber-400" />
                          <span>Bill Proof &amp; Receipts (ImageKit)</span>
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
                              <span>Add Photo / Bill</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploadingReceipt}
                            onChange={handleExpenseFileUpload}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {(expenseForm.attachments || []).length > 0 && (
                        <div className="grid grid-cols-4 gap-2 pt-1">
                          {expenseForm.attachments.map((att, idx) => (
                            <div key={idx} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-square bg-black/40">
                              <img
                                src={att.url}
                                alt={att.name || 'Receipt'}
                                onClick={() => setExpenseLightboxUrl(att.url)}
                                className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveExpenseAttachment(idx)}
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
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingExpense || uploadingReceipt}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-400/20 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                  >
                    {savingExpense ? 'Saving Daily Log...' : (editingExpenseId ? 'Update Daily Log' : 'Save Daily Expense Log')}
                  </button>
                </div>
              </form>
            </div>,
            document.body
          )}

          {/* Lightbox Modal for Bill Proof Receipts */}
          {expenseLightboxUrl && createPortal(
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setExpenseLightboxUrl(null)}>
              <div className="relative max-w-2xl max-h-[90vh] bg-[#0c0d15] border border-white/20 rounded-3xl p-3 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setExpenseLightboxUrl(null)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-black/70 hover:bg-white/20 text-white transition-colors cursor-pointer z-10"
                >
                  <X className="w-5 h-5" />
                </button>
                <img
                  src={expenseLightboxUrl}
                  alt="Bill Proof"
                  className="w-full h-auto max-h-[82vh] object-contain rounded-2xl"
                />
              </div>
            </div>,
            document.body
          )}

          {/* In-App Delete Confirmation Modal */}
          <ConfirmationModal
            isOpen={!!deletingExpenseId}
            title="Delete Expense Log"
            message="Are you sure you want to permanently delete this daily expense log? This action cannot be undone."
            confirmText="Delete Log"
            cancelText="Cancel"
            isDanger={true}
            onConfirm={confirmDeleteRegularExpense}
            onCancel={() => setDeletingExpenseId(null)}
          />

          {/* Lightbox Modal for Bill Proof Receipts */}
          {expenseLightboxUrl && createPortal(
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setExpenseLightboxUrl(null)}>
              <div className="relative max-w-2xl max-h-[90vh] bg-[#0c0d15] border border-white/20 rounded-3xl p-3 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setExpenseLightboxUrl(null)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-black/70 hover:bg-white/20 text-white transition-colors cursor-pointer z-10"
                >
                  <X className="w-5 h-5" />
                </button>
                <img
                  src={expenseLightboxUrl}
                  alt="Bill Proof"
                  className="w-full h-auto max-h-[82vh] object-contain rounded-2xl"
                />
              </div>
            </div>,
            document.body
          )}

          {/* In-App Delete Confirmation Modal */}
          <ConfirmationModal
            isOpen={!!deletingExpenseId}
            title="Delete Expense Log"
            message="Are you sure you want to permanently delete this daily expense log? This action cannot be undone."
            confirmText="Delete Log"
            cancelText="Cancel"
            isDanger={true}
            onConfirm={confirmDeleteRegularExpense}
            onCancel={() => setDeletingExpenseId(null)}
          />

          {/* ================= TAB 5: CANVASSER PERFORMANCE LEADERBOARD ================= */}
          {visitedTabs.has('leaderboard') && (
            <div className={activeTab === 'leaderboard' ? "tab-pane-active block" : "hidden"}>
              <ErrorBoundary>
                <CanvasserLeaderboard currentUser={user} />
              </ErrorBoundary>
            </div>
          )}

          {/* ================= TAB 6: MASTER SCHOOL DB (View-Only + Request Access) ================= */}
          {visitedTabs.has('schools') && (
            <div className={activeTab === 'schools' ? "tab-pane-active block space-y-4" : "hidden"}>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back to Overview</span>
              </button>
              <ErrorBoundary>
                <MasterSchoolsDirectoryModule currentUser={user} />
              </ErrorBoundary>
            </div>
          )}
        </div>
      </main>

      {/* Mobile-Only Fixed Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 w-full bg-[#09090b]/75 backdrop-blur-xl border-t border-white/10 pb-safe z-50 px-2 py-2 shadow-2xl">
        <div className="grid grid-cols-6 gap-1 max-w-md mx-auto p-1 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
          {navTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative py-2 flex flex-col items-center gap-1 rounded-xl transition-colors text-center z-10",
                  isActive
                    ? "text-amber-300 font-black"
                    : "text-white/45 hover:text-white/80"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="canvasserActiveBottomTab"
                    className="absolute inset-0 bg-amber-400/15 border border-amber-400/35 rounded-xl shadow-[0_0_12px_rgba(251,191,36,0.15)] -z-10"
                    transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.5 }}
                  />
                )}
                <div className="relative">
                  <Icon className={cn("w-4 h-4 relative z-10 transition-transform duration-200", isActive && "scale-110")} />
                  {tab.badge && (
                    <span className="absolute -top-1.5 -right-2 bg-rose-500 text-white text-[9px] font-black px-1 py-0.2 rounded-full min-w-[14px] text-center shadow">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold tracking-tight truncate max-w-full relative z-10">{tab.mobileLabel || tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit Visit Modal */}
      <EditVisitModal
        isOpen={!!editingVisit}
        onClose={() => setEditingVisit(null)}
        visit={editingVisit}
        onSave={handleUpdateVisit}
        onDelete={handleDeleteVisit}
        isManager={false}
      />

      {/* Audit History Inspector Modal */}
      <EditHistoryModal
        isOpen={!!inspectHistoryVisit}
        onClose={() => setInspectHistoryVisit(null)}
        visit={inspectHistoryVisit}
      />

      {/* Image Lightbox Modal */}
      {previewImage && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-xl max-h-[85vh] p-2 bg-[#16171d] border border-white/20 rounded-3xl shadow-2xl overflow-hidden my-auto" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 p-2 bg-black/70 hover:bg-white/20 text-white rounded-full transition-colors z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={previewImage} alt="Sample Preview" className="max-w-full max-h-[75vh] object-contain rounded-2xl mx-auto" />
          </div>
        </div>,
        document.body
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={cn(
              "fixed bottom-20 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full font-bold text-xs shadow-2xl flex items-center gap-2 z-50 whitespace-nowrap backdrop-blur-md",
              toast.type === 'error'
                ? "bg-red-600/95 text-white shadow-red-600/30 border border-red-400/30"
                : "bg-emerald-500/95 text-white shadow-emerald-500/30 border border-emerald-400/30"
            )}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
