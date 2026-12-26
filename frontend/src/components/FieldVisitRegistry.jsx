import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Download, Users, Search, Filter, Edit3, Trash2, Phone, MapPin, 
  CheckCircle2, Receipt, History, FileText, Camera, X, RefreshCw,
  Calendar, User, Clock, RotateCcw, Sparkles, AlertCircle, Eye, ArrowUpDown
} from 'lucide-react';
import { mockApi } from '../mockApi';
import EditVisitModal from './EditVisitModal';
import EditHistoryModal from './EditHistoryModal';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import ProductBadge from './ProductBadge';
import VerifySchoolDiscoveryModal from './VerifySchoolDiscoveryModal';
import AestheticSelect from './AestheticSelect';
import { getProductCompany } from '../lib/companyProducts';
import { cn, formatAppDate } from '../lib/utils';

export default function FieldVisitRegistry({ currentUser }) {
  const [visits, setVisits] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('all');
  const [selectedCanvasser, setSelectedCanvasser] = useState('all');
  const [selectedInterest, setSelectedInterest] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [selectedOrigin, setSelectedOrigin] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Modals & Lightbox
  const [selectedDetailVisit, setSelectedDetailVisit] = useState(null);
  const [editingVisit, setEditingVisit] = useState(null);
  const [inspectHistoryVisit, setInspectHistoryVisit] = useState(null);
  const [verifyDiscoveryVisit, setVerifyDiscoveryVisit] = useState(null);
  const [docModalVisit, setDocModalVisit] = useState(null);
  const [docModalType, setDocModalType] = useState('quote');
  const [previewImage, setPreviewImage] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Lock body scroll when image preview or detail modal is open
  useEffect(() => {
    if (previewImage || selectedDetailVisit) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [previewImage, selectedDetailVisit]);

  useEffect(() => {
    loadData();
  }, [currentUser]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const loadData = async (force = false) => {
    setLoading(true);
    try {
      const [statsData, visitsData] = await Promise.all([
        mockApi.getDashboardStats({ forceRefresh: force }).catch(() => null),
        mockApi.getVisits({}, { forceRefresh: force }).catch(() => [])
      ]);
      setStats(statsData);
      setVisits(Array.isArray(visitsData) ? visitsData : []);
    } catch (e) {
      console.error("Failed loading field visits", e);
      setVisits([]);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateVisit = async (id, updatedData) => {
    await mockApi.updateVisit(id, updatedData, currentUser);
    showToast("Visit updated successfully!");
    await loadData(true);
  };

  const handleDeleteVisit = async (id) => {
    await mockApi.deleteVisit(id);
    showToast("Visit deleted successfully!");
    await loadData(true);
  };

  const filteredVisits = useMemo(() => {
    const list = visits.filter(v => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        (v.school_name || '').toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q) ||
        (v.contact_person || '').toLowerCase().includes(q) ||
        (v.canvasser_name || '').toLowerCase().includes(q) ||
        (v.notes || '').toLowerCase().includes(q) ||
        (v.id && String(v.id).toLowerCase().includes(q));

      const matchesDistrict = selectedDistrict === 'all' || v.district === selectedDistrict;
      const matchesCanvasser = selectedCanvasser === 'all' || String(v.canvasser_id) === String(selectedCanvasser);
      const matchesInterest = selectedInterest === 'all' || v.interest_level === selectedInterest;
      const matchesStatus = selectedStatus === 'all' || v.outcome_status === selectedStatus;
      const matchesProduct = selectedProduct === 'all' || (Array.isArray(v.product_interests) && v.product_interests.some(p => getProductCompany(p)?.id === selectedProduct));
      const matchesOrigin = selectedOrigin === 'all' || 
        (selectedOrigin === 'master' && v.is_from_master_db && v.discovery_status !== 'LINKED_EXISTING') ||
        (selectedOrigin === 'custom' && !v.is_from_master_db) ||
        (selectedOrigin === 'pending' && (!v.is_from_master_db || v.discovery_status === 'PENDING_VERIFICATION')) ||
        (selectedOrigin === 'verified_new' && v.discovery_status === 'VERIFIED_NEW') ||
        (selectedOrigin === 'linked_typo' && v.discovery_status === 'LINKED_EXISTING');

      return matchesSearch && matchesDistrict && matchesCanvasser && matchesInterest && matchesStatus && matchesProduct && matchesOrigin;
    });

    return [...list].sort((a, b) => {
      const timeA = new Date(a.created_at || a.visit_date || 0).getTime() || 0;
      const timeB = new Date(b.created_at || b.visit_date || 0).getTime() || 0;
      if (sortBy === 'oldest') return timeA - timeB || (Number(a.id) || 0) - (Number(b.id) || 0);
      if (sortBy === 'school_asc') return (a.school_name || '').localeCompare(b.school_name || '');
      if (sortBy === 'school_desc') return (b.school_name || '').localeCompare(a.school_name || '');
      if (sortBy === 'strength_desc') return (Number(b.student_strength) || 0) - (Number(a.student_strength) || 0);
      if (sortBy === 'canvasser_asc') return (a.canvasser_name || '').localeCompare(b.canvasser_name || '');
      return timeB - timeA || (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [visits, searchQuery, selectedDistrict, selectedCanvasser, selectedInterest, selectedStatus, selectedProduct, selectedOrigin, sortBy]);

  const handleExportCSV = () => {
    mockApi.exportToCSV(filteredVisits);
    showToast(`Exported ${filteredVisits.length} records to CSV`);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedDistrict('all');
    setSelectedCanvasser('all');
    setSelectedInterest('all');
    setSelectedStatus('all');
    setSelectedProduct('all');
    setSelectedOrigin('all');
  };

  const hasActiveFilters = searchQuery || selectedDistrict !== 'all' || selectedCanvasser !== 'all' || selectedInterest !== 'all' || selectedStatus !== 'all' || selectedProduct !== 'all' || selectedOrigin !== 'all';

  const uniqueDistricts = useMemo(() => {
    return Array.from(new Set(visits.map(v => v.district).filter(Boolean))).sort();
  }, [visits]);

  const uniqueCanvassers = useMemo(() => {
    if (stats?.canvasserStats && stats.canvasserStats.length > 0) {
      return stats.canvasserStats;
    }
    return Array.from(
      new Map(
        visits
          .filter(v => v.canvasser_id)
          .map(v => [v.canvasser_id, { id: v.canvasser_id, name: v.canvasser_name || `Canvasser ${v.canvasser_id}` }])
      ).values()
    );
  }, [stats, visits]);

  // Filter Dropdown Options
  const originOptions = [
    { value: 'all', label: 'All Sources' },
    { value: 'pending', label: '⏳ Pending Verification' },
    { value: 'verified_new', label: '✨ Verified New (+Bonus)' },
    { value: 'linked_typo', label: '🔗 Linked Typo to Master' },
    { value: 'master', label: '🏛️ Original Master DB' },
    { value: 'custom', label: '🆕 All Non-Master' }
  ];

  const districtOptions = useMemo(() => {
    return [
      { value: 'all', label: 'All Districts' },
      ...uniqueDistricts.map(d => ({ value: d, label: d }))
    ];
  }, [uniqueDistricts]);

  const canvasserOptions = useMemo(() => {
    return [
      { value: 'all', label: 'All Canvassers' },
      ...uniqueCanvassers.map(c => ({ value: String(c.id), label: c.name }))
    ];
  }, [uniqueCanvassers]);

  const interestOptions = [
    { value: 'all', label: 'All Interests' },
    { value: 'Hot', label: 'Hot' },
    { value: 'Warm', label: 'Warm' },
    { value: 'Cold', label: 'Cold' },
    { value: 'Not Interested', label: 'Not Interested' }
  ];

  const productOptions = [
    { value: 'all', label: 'All Products' },
    { value: 'ME', label: 'ME' },
    { value: 'RGR', label: 'RGR' },
    { value: 'KC', label: 'KC' }
  ];

  const sortOptions = [
    { value: 'newest', label: 'Sort: Newest First' },
    { value: 'oldest', label: 'Sort: Oldest First' },
    { value: 'school_asc', label: 'Sort: School (A → Z)' },
    { value: 'school_desc', label: 'Sort: School (Z → A)' },
    { value: 'strength_desc', label: 'Sort: Strength (High → Low)' },
    { value: 'canvasser_asc', label: 'Sort: Canvasser (A → Z)' }
  ];

  const statusOptions = [
    { value: 'all', label: 'All Outcomes' },
    { value: 'Open', label: 'Open' },
    { value: 'Sample Sent', label: 'Sample Sent' },
    { value: 'Quote Given', label: 'Quote Given' },
    { value: 'Won', label: 'Won' },
    { value: 'Lost', label: 'Lost' },
    { value: 'Not Interested', label: 'Not Interested' }
  ];

  if (loading && visits.length === 0) {
    return (
      <div className="py-20 text-center space-y-3 bg-[#0c0d15]/95 rounded-2xl border border-white/[0.08] p-8 shadow-xl">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-400" />
        <p className="text-sm font-bold text-white/80">Loading central field visit registry...</p>
        <p className="text-xs text-white/40">Fetching institutional visits, specifications, and media attachments</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 selection:bg-amber-400 selection:text-black">
      {/* ── TOP HEADER & FILTERS COMMAND CARD ────────────────────────────── */}
      <div className="bg-[#0d0f17]/95 border border-white/[0.08] rounded-2xl px-5 py-4 shadow-xl relative z-30">
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/35 to-transparent pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-300 flex items-center justify-center text-black font-black shadow-md shadow-amber-400/20 shrink-0">
              <History className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Central Field Visit Registry
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[11px] font-mono font-bold text-gray-300">
                  {filteredVisits.length} Matching
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[11px] font-mono font-bold text-gray-400">
                  {visits.length} Total
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
            <button
              onClick={() => loadData(true)}
              disabled={loading}
              className="px-3.5 py-2 bg-white/[0.04] hover:bg-white/[0.09] text-white/80 hover:text-white font-bold text-xs rounded-xl flex items-center gap-2 border border-white/[0.1] hover:border-amber-400/30 transition cursor-pointer disabled:opacity-50"
              title="Sync and pull latest visits from live database"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-amber-400", loading && "animate-spin")} />
              <span>{loading ? "Syncing..." : "Sync Visits"}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-yellow-300 text-black font-black text-xs rounded-xl flex items-center gap-2 shadow-md shadow-amber-400/15 transition whitespace-nowrap cursor-pointer active:scale-95"
              title="Export filtered visits to CSV"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
        {/* ── SEARCH & 5 FILTERS COMMAND BAR ───────────────────────────────── */}
        <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-3 relative z-30">

        {/* Row 1: Full-Width Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            placeholder="Search school, district, notes, canvasser..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] bg-black/40 border border-white/[0.1] hover:border-white/20 focus:border-amber-400/80 rounded-xl pl-10 pr-9 text-xs text-white placeholder:text-white/40 focus:outline-none transition-colors shadow-inner"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-1 rounded-md transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Row 2: Filter & Sort Selectors */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedOrigin}
              onChange={setSelectedOrigin}
              options={originOptions}
              placeholder="All Sources"
              size="sm"
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedDistrict}
              onChange={setSelectedDistrict}
              options={districtOptions}
              searchable={true}
              placeholder="All Districts"
              size="sm"
              icon={MapPin}
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedCanvasser}
              onChange={setSelectedCanvasser}
              options={canvasserOptions}
              searchable={true}
              placeholder="All Canvassers"
              size="sm"
              icon={Users}
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedInterest}
              onChange={setSelectedInterest}
              options={interestOptions}
              placeholder="All Interests"
              size="sm"
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={statusOptions}
              placeholder="All Outcomes"
              size="sm"
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={selectedProduct}
              onChange={setSelectedProduct}
              options={productOptions}
              placeholder="All Products"
              size="sm"
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-white/20 font-medium"
            />
          </div>

          <div className="relative focus-within:z-40">
            <AestheticSelect
              value={sortBy}
              onChange={setSortBy}
              options={sortOptions}
              placeholder="Sort By"
              size="sm"
              icon={ArrowUpDown}
              buttonClassName="min-h-[42px] bg-black/40 border-white/[0.1] hover:border-amber-400/40 font-medium text-amber-300"
            />
          </div>
        </div>

        {/* Filter Reset pill bar if active */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs pt-3 mt-3 border-t border-white/[0.06] flex-wrap gap-2">
            <div className="flex items-center gap-2 text-white/50 text-[11px] flex-wrap">
              <span className="font-bold text-white">Active Filters:</span>
              {searchQuery && (
                <span className="bg-amber-400/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full font-mono">
                  "{searchQuery}"
                </span>
              )}
              {selectedOrigin !== 'all' && (
                <span className="bg-white/10 text-white/80 border border-white/20 px-2 py-0.5 rounded-full font-mono">
                  Origin: {originOptions.find(o => o.value === selectedOrigin)?.label || selectedOrigin}
                </span>
              )}
              {selectedDistrict !== 'all' && (
                <span className="bg-blue-500/15 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-full font-mono">
                  District: {selectedDistrict}
                </span>
              )}
              {selectedCanvasser !== 'all' && (
                <span className="bg-purple-500/15 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded-full font-mono">
                  Canvasser: {canvasserOptions.find(c => c.value === selectedCanvasser)?.label || selectedCanvasser}
                </span>
              )}
              {selectedInterest !== 'all' && (
                <span className="bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full font-mono">
                  Interest: {selectedInterest}
                </span>
              )}
              {selectedStatus !== 'all' && (
                <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono">
                  Outcome: {selectedStatus}
                </span>
              )}
            </div>

            <button
              onClick={handleResetFilters}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/10 border border-amber-400/25 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>
        )}
      </div>
      </div>

      {/* ── VISITS 3-COLUMN GRID (CLASSIC CARD DESIGN, COMPACT HORIZONTALLY) ─ */}
      {filteredVisits.length === 0 ? (
        <div className="bg-[#0c0d15]/95 p-12 rounded-3xl border border-white/[0.08] text-center space-y-2">
          <History className="w-8 h-8 text-white/20 mx-auto" />
          <p className="text-sm font-bold text-white/80">No field visits matched the current criteria.</p>
          <p className="text-xs text-white/40">Try resetting filters or adjusting search parameters.</p>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="mt-3 px-3.5 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear All Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredVisits.map((visit) => {
            const isOverdue = visit.follow_up_date && new Date(visit.follow_up_date) < new Date(new Date().setHours(0, 0, 0, 0));

            return (
              <div
                key={visit.id}
                onClick={() => setSelectedDetailVisit(visit)}
                className="bg-[#0c0d15]/95 rounded-3xl border border-white/[0.08] hover:border-amber-400/35 p-5 transition-colors relative overflow-hidden shadow-xl flex flex-col justify-between gap-3.5 group cursor-pointer"
              >
                {/* Luminous Top Catch Rim */}
                <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/25 to-transparent pointer-events-none" />

                <div className="space-y-3">
                  {/* 1. Header: School Name, Origin • Dot, and • Interest | Outcome */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-extrabold text-[15px] text-white tracking-tight leading-snug group-hover:text-amber-200 transition-colors">
                        {visit.school_name}
                      </h4>
                      {visit.is_from_master_db ? (
                        <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                          <span>Verified DB</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (visit.discovery_status === 'PENDING_VERIFICATION') {
                              setVerifyDiscoveryVisit(visit);
                            }
                          }}
                          className={cn(
                            "text-[11px] font-semibold text-amber-400 flex items-center gap-1.5 text-left",
                            visit.discovery_status === 'PENDING_VERIFICATION' ? "cursor-pointer hover:underline" : "cursor-default"
                          )}
                          title={visit.discovery_status === 'PENDING_VERIFICATION' ? "Click to verify discovery" : undefined}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                          <span>New Discovery</span>
                        </button>
                      )}
                    </div>

                    {/* Top Right: • Interest | Outcome */}
                    <div className="flex items-center gap-2 shrink-0 text-[11px] pt-0.5">
                      <span className={cn(
                        "flex items-center gap-1 font-bold tracking-wide",
                        visit.interest_level === 'Hot' ? 'text-rose-400' :
                        visit.interest_level === 'Warm' ? 'text-amber-400' :
                        visit.interest_level === 'Cold' ? 'text-blue-400' : 'text-white/40'
                      )}>
                        <span className={cn(
                          "w-1.5 h-1.5 rounded-full shrink-0",
                          visit.interest_level === 'Hot' ? 'bg-rose-400' :
                          visit.interest_level === 'Warm' ? 'bg-amber-400' :
                          visit.interest_level === 'Cold' ? 'bg-blue-400' : 'bg-white/40'
                        )} />
                        <span>{visit.interest_level || 'Open'}</span>
                      </span>

                      <span className="text-white/20 select-none">|</span>

                      <span className={cn(
                        "font-bold tracking-tight",
                        visit.outcome_status === 'Won' ? 'text-emerald-400' :
                        visit.outcome_status === 'Lost' ? 'text-rose-400' :
                        'text-purple-300'
                      )}>
                        {visit.outcome_status || 'Open'}
                      </span>
                    </div>
                  </div>

                  {/* Subtitle: District · Board / Type · Student Strength · Canvasser */}
                  <div className="flex items-center gap-1.5 text-xs text-white/50 flex-wrap">
                    <span>{visit.district}</span>
                    {visit.board ? (
                      <>
                        <span className="text-white/20">·</span>
                        <span>{visit.board}</span>
                      </>
                    ) : visit.institution_type ? (
                      <>
                        <span className="text-white/20">·</span>
                        <span>{visit.institution_type}</span>
                      </>
                    ) : null}
                    {visit.student_strength && Number(visit.student_strength) > 0 && (
                      <>
                        <span className="text-white/20">·</span>
                        <span>{Number(visit.student_strength).toLocaleString('en-IN')} students</span>
                      </>
                    )}
                    {visit.canvasser_name && (
                      <>
                        <span className="text-white/20">·</span>
                        <span className="text-white/45">by <strong className="text-white/75 font-medium">{visit.canvasser_name}</strong></span>
                      </>
                    )}
                  </div>

                  {/* 2. Contact Person & Direct Phone + Products */}
                  <div className="space-y-1.5 text-xs text-white/70 pt-1.5 border-t border-white/[0.05]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <User className="w-3.5 h-3.5 text-white/40 shrink-0" />
                      <span className="font-medium text-white/90">{visit.contact_person || 'Management'}</span>
                      {visit.phone && (
                        <>
                          <span className="text-white/20">·</span>
                          <a
                            href={`tel:${visit.phone.replace(/[^0-9+]/g, '')}`}
                            onClick={e => e.stopPropagation()}
                            className="text-amber-400/90 hover:text-amber-300 hover:underline flex items-center gap-1 font-semibold font-mono text-[11px]"
                          >
                            <Phone className="w-3 h-3 text-amber-400/70" />
                            {visit.phone}
                          </a>
                        </>
                      )}
                    </div>

                    {Array.isArray(visit.product_interests) && visit.product_interests.length > 0 && (
                      <div className="flex items-baseline gap-1.5 text-[11px] text-white/75 line-clamp-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 shrink-0">Products:</span>
                        <span className="font-semibold text-amber-200/90 tracking-tight truncate">
                          {visit.product_interests.join(' • ')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 3. Product Specifications (Clamped with ellipsis; click card for full view) */}
                  {visit.product_specifications && (
                    <div className="border-l-2 border-amber-400/80 pl-3 py-0.5 text-xs space-y-0.5">
                      <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold block">
                        REQUIREMENTS &amp; SPECIFICATIONS
                      </span>
                      <p className="leading-relaxed text-white/80 line-clamp-2">
                        {visit.product_specifications}
                      </p>
                    </div>
                  )}

                  {/* 4. Meeting Notes (Clamped with ellipsis; click card for full view) */}
                  {visit.notes && (
                    <div className="border-l-2 border-white/20 pl-3 py-0.5 text-xs text-white/60 italic leading-relaxed">
                      <p className="line-clamp-2">"{visit.notes}"</p>
                    </div>
                  )}

                  {/* 5. Reference Photo Attachments */}
                  {Array.isArray(visit.attachments) && visit.attachments.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[10px] uppercase text-white/40 flex items-center gap-1 mr-0.5 font-semibold">
                        <Camera className="w-3 h-3 text-amber-400" />
                        ({visit.attachments.length})
                      </span>
                      {visit.attachments.map((att, i) => (
                        <button
                          key={att.id || i}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage(att.url);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-amber-400/15 text-white/80 hover:text-amber-300 border border-white/10 hover:border-amber-400/30 transition cursor-pointer"
                          title={`Click to load from cloud: ${att.name || 'Photo'}`}
                        >
                          <Camera className="w-3 h-3 text-amber-400/80" />
                          <span className="truncate max-w-[90px]">{att.name || `Photo ${i + 1}`}</span>
                          <Eye className="w-3 h-3 text-white/40" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 6. Card Footer: Follow-up, Audit & Edit Visit */}
                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-white/50 flex-wrap min-w-0">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3 text-amber-400 shrink-0" />
                      <span><strong className={cn(isOverdue ? "text-rose-400 font-bold" : "text-white/80")}>
                        {visit.follow_up_date ? formatAppDate(visit.follow_up_date) : 'No follow-up'}
                        {isOverdue && ' (!)'}
                      </strong></span>
                    </span>

                    {visit.last_edited_by_name && (
                      <>
                        <span className="text-white/20">·</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectHistoryVisit(visit);
                          }}
                          className="text-white/40 hover:text-amber-400 transition-colors inline-flex items-center gap-1 cursor-pointer text-[11px]"
                          title="Inspect audit history"
                        >
                          <History className="w-3 h-3 text-white/30" />
                          <span>({visit.edit_count ?? visit.edit_history?.length ?? 0})</span>
                        </button>
                      </>
                    )}
                  </div>

                  {(visit.visit_date || visit.created_at) && (
                    <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] text-white/60">
                      <span>{formatAppDate(visit.visit_date || visit.created_at)}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── MODALS & OVERLAYS ────────────────────────────────────────────── */}
      <VerifySchoolDiscoveryModal
        isOpen={!!verifyDiscoveryVisit}
        onClose={() => setVerifyDiscoveryVisit(null)}
        visit={verifyDiscoveryVisit}
        onVerified={() => {
          showToast("School discovery successfully verified!");
          loadData();
        }}
      />

      <EditVisitModal 
        isOpen={!!editingVisit} 
        onClose={() => setEditingVisit(null)} 
        visit={editingVisit} 
        onSave={handleUpdateVisit} 
        onDelete={handleDeleteVisit} 
        isManager={true} 
      />

      <EditHistoryModal 
        isOpen={!!inspectHistoryVisit} 
        onClose={() => setInspectHistoryVisit(null)} 
        visit={inspectHistoryVisit} 
      />

      <InvoiceDocumentModal
        key={`visit-doc-${docModalType}-${docModalVisit?.id || 'none'}-${docModalVisit ? '1' : '0'}`}
        isOpen={!!docModalVisit}
        onClose={() => setDocModalVisit(null)}
        type={docModalType === 'quote' ? 'Quotation' : docModalType === 'proforma' ? 'Proforma Invoice' : 'Tax Invoice'}
        mode="create"
        visitData={docModalVisit}
        currentUser={currentUser}
        onSaveSuccess={() => {
          showToast(docModalType === 'quote' ? "Quotation generated!" : docModalType === 'proforma' ? "Proforma Invoice generated!" : "Tax Invoice generated!");
          loadData();
        }}
      />

      {/* Visit Full Detail Modal (opens when clicking a compact visit card) */}
      {selectedDetailVisit && createPortal(
        <div
          className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedDetailVisit(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#0e1018] border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4 my-auto text-white relative"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black text-white tracking-tight">
                    {selectedDetailVisit.school_name}
                  </h3>
                  {selectedDetailVisit.is_from_master_db ? (
                    <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Verified DB
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      New Discovery
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/55 mt-1">
                  {selectedDetailVisit.district}
                  {selectedDetailVisit.board ? ` · ${selectedDetailVisit.board}` : selectedDetailVisit.institution_type ? ` · ${selectedDetailVisit.institution_type}` : ''}
                  {selectedDetailVisit.student_strength && Number(selectedDetailVisit.student_strength) > 0 ? ` · ${Number(selectedDetailVisit.student_strength).toLocaleString('en-IN')} students` : ''}
                  {selectedDetailVisit.canvasser_name ? ` · Canvasser: ${selectedDetailVisit.canvasser_name}` : ''}
                  {(selectedDetailVisit.visit_date || selectedDetailVisit.created_at) ? ` · ${formatAppDate(selectedDetailVisit.visit_date || selectedDetailVisit.created_at)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailVisit(null)}
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] text-white/70 hover:text-white transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-black/35 border border-white/[0.06] rounded-2xl p-4">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold block">Contact Person &amp; Phone</span>
                <p className="font-semibold text-white mt-0.5">{selectedDetailVisit.contact_person || 'Management'}</p>
                {selectedDetailVisit.phone && (
                  <a
                    href={`tel:${selectedDetailVisit.phone.replace(/[^0-9+]/g, '')}`}
                    className="text-amber-400 hover:underline font-mono text-xs inline-flex items-center gap-1 mt-1"
                  >
                    <Phone className="w-3 h-3" />
                    {selectedDetailVisit.phone}
                  </a>
                )}
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold block">Interest &amp; Outcome</span>
                <p className="font-bold mt-0.5 text-white">
                  {selectedDetailVisit.interest_level || 'Open'} <span className="text-white/25 mx-1">|</span>{' '}
                  <span className="text-purple-300">{selectedDetailVisit.outcome_status || 'Open'}</span>
                </p>
                <p className="text-white/55 mt-1">
                  Follow-up: <strong className="text-amber-300">{selectedDetailVisit.follow_up_date ? formatAppDate(selectedDetailVisit.follow_up_date) : 'None'}</strong>
                </p>
              </div>
            </div>

            {Array.isArray(selectedDetailVisit.product_interests) && selectedDetailVisit.product_interests.length > 0 && (
              <div className="text-xs space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold block">Product Interests</span>
                <p className="font-semibold text-amber-200">{selectedDetailVisit.product_interests.join(' • ')}</p>
              </div>
            )}

            {selectedDetailVisit.product_specifications && (
              <div className="border-l-2 border-amber-400/80 pl-3.5 py-1 text-xs space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold block">
                  REQUIREMENTS &amp; SPECIFICATIONS
                </span>
                <p className="leading-relaxed text-white/85 whitespace-pre-wrap">{selectedDetailVisit.product_specifications}</p>
              </div>
            )}

            {selectedDetailVisit.notes && (
              <div className="border-l-2 border-white/25 pl-3.5 py-1 text-xs space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold block">Meeting Notes</span>
                <p className="leading-relaxed text-white/75 italic whitespace-pre-wrap">"{selectedDetailVisit.notes}"</p>
              </div>
            )}

            {Array.isArray(selectedDetailVisit.attachments) && selectedDetailVisit.attachments.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold block">
                  Photos ({selectedDetailVisit.attachments.length})
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {selectedDetailVisit.attachments.map((att, i) => (
                    <button
                      key={att.id || i}
                      type="button"
                      onClick={() => setPreviewImage(att.url)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.05] hover:bg-amber-400/15 text-white/85 hover:text-amber-300 border border-white/10 hover:border-amber-400/30 transition cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      <span>{att.name || `Photo ${i + 1}`}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                {selectedDetailVisit.last_edited_by_name && (
                  <button
                    type="button"
                    onClick={() => setInspectHistoryVisit(selectedDetailVisit)}
                    className="text-white/50 hover:text-amber-400 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Edited by {selectedDetailVisit.last_edited_by_name} ({selectedDetailVisit.edit_count ?? selectedDetailVisit.edit_history?.length ?? 0})</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = selectedDetailVisit;
                  setSelectedDetailVisit(null);
                  setEditingVisit(target);
                }}
                className="px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-300 text-black font-black text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Visit</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Lightbox Image Preview Modal */}
      <AnimatePresence>
        {previewImage && createPortal(
          <div 
            className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setPreviewImage(null)}
          >
            <div 
              className="relative max-w-xl max-h-[85vh] p-2 bg-[#0c0d15] border border-white/20 rounded-3xl shadow-2xl overflow-hidden my-auto" 
              onClick={e => e.stopPropagation()}
            >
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
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 30 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: 30 }} 
            className="fixed bottom-6 right-6 bg-emerald-500 text-white px-5 py-3 rounded-2xl font-bold text-xs shadow-2xl flex items-center gap-2 z-50 backdrop-blur-md"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
