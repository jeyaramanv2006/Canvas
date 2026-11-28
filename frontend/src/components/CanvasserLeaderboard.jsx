import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, Medal, Award, TrendingUp, Users, Target, 
  Sparkles, ShieldCheck, Flame, ChevronUp, ChevronDown, CheckCircle2,
  Receipt, Briefcase, Info, RefreshCw, ArrowUpDown, DollarSign,
  Building2, Percent, Calculator, ChevronRight, Eye, Calendar, Gift, AlertCircle,
  Lock, ChevronLeft
} from 'lucide-react';
import { mockApi, calculateCommissionSlab } from '../mockApi';
import { cn } from '../lib/utils';
import AestheticSelect from './AestheticSelect';

export default function CanvasserLeaderboard({ currentUser }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('pay'); // 'pay', 'visits', 'invoices', 'invoiced', 'conversion', 'avg_deal'
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'
  const currentMonthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [selectedMonth, setSelectedMonth] = useState(() => currentMonthKey);
  const [expandedCanvasserId, setExpandedCanvasserId] = useState(null);
  const [dynamicMonths, setDynamicMonths] = useState([]);
  const [showCommissionGuide, setShowCommissionGuide] = useState(false);

  // Check if current user is canvasser vs executive
  const userRole = (currentUser?.role || '').toLowerCase();
  const isCanvasser = userRole === 'canvasser';
  const isExecutive = ['ceo', 'cfo', 'cco', 'cso', 'manager', 'admin', 'admin_exec'].includes(userRole);
  const currentUserId = currentUser?.id ?? currentUser?.userId ?? currentUser?._id;

  // Helper to format YYYY-MM to readable label
  const formatMonthLabel = (mKey) => {
    if (mKey === 'all') return 'All-Time Cumulative';
    const [year, month] = mKey.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    const monthName = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    return mKey === currentMonthKey ? `${monthName} (Current Month)` : monthName;
  };

  // Generate recent 12 calendar months dynamically as clean fallback
  const fallbackMonths = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(d.toISOString().slice(0, 7));
    }
    return months;
  }, []);

  const monthOptions = useMemo(() => {
    const list = dynamicMonths.length > 0 ? [...dynamicMonths] : fallbackMonths;
    if (!list.includes(currentMonthKey)) {
      list.unshift(currentMonthKey);
    }
    const unique = Array.from(new Set(list));
    unique.sort((a, b) => b.localeCompare(a));
    const opts = unique.map(m => ({ id: m, label: formatMonthLabel(m) }));
    opts.push({ id: 'all', label: 'All-Time Cumulative' });
    return opts;
  }, [dynamicMonths, fallbackMonths, currentMonthKey]);

  useEffect(() => {
    loadLeaderboard();
  }, [currentUser, sortBy, sortOrder, selectedMonth]);

  const loadLeaderboard = async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await mockApi.getCanvasserLeaderboard({ 
        sort_by: sortBy, 
        order: sortOrder,
        month: selectedMonth 
      }, { forceRefresh: force });

      if (res && res.availableMonths && Array.isArray(res.availableMonths)) {
        setDynamicMonths(res.availableMonths);
      }

      if (res && Array.isArray(res.rankings)) {
        setData(res);
      } else if (Array.isArray(res)) {
        const safeRankings = res;
        const teamTotalInvoiced = safeRankings.reduce((sum, c) => sum + (Number(c.totalInvoiced) || 0), 0);
        const teamTotalWon = safeRankings.reduce((sum, c) => sum + (Number(c.wonOrders || c.invoicesConverted) || 0), 0);
        const teamTotalVisits = safeRankings.reduce((sum, c) => sum + (Number(c.totalVisits || c.schoolsCanvassed) || 0), 0);
        const teamTotalPay = safeRankings.reduce((sum, c) => sum + (Number(c.totalPayout || c.payEarned || c.commissionEarned) || 0), 0);

        setData({
          rankings: safeRankings,
          teamStats: {
            teamTotalInvoiced,
            formattedTeamInvoiced: `₹${(teamTotalInvoiced / 100000).toFixed(2)}L`,
            teamTotalWon,
            teamTotalVisits,
            teamTotalPay,
            formattedTeamTotalPay: `₹${teamTotalPay.toLocaleString('en-IN')}`,
            teamConversionRate: teamTotalVisits > 0 ? Math.round((teamTotalWon / teamTotalVisits) * 100) : 0,
            activeCanvassersCount: safeRankings.length
          }
        });
      } else {
        setData({ rankings: [], teamStats: {} });
      }
    } catch (e) {
      console.error("Failed loading leaderboard:", e);
      setError(e.message || "Could not connect to backend server. Please check if your backend is running.");
      setData({
        rankings: [],
        teamStats: {}
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSortChange = (criteria) => {
    if (sortBy === criteria) {
      setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(criteria);
      setSortOrder('desc');
    }
  };

  const toggleExpand = (id) => {
    setExpandedCanvasserId(prev => prev === id ? null : id);
  };

  // Month navigation helpers
  const handlePrevMonth = () => {
    const currentIndex = monthOptions.findIndex(m => m.id === selectedMonth);
    if (currentIndex > 0) {
      setSelectedMonth(monthOptions[currentIndex - 1].id);
    }
  };

  const handleNextMonth = () => {
    const currentIndex = monthOptions.findIndex(m => m.id === selectedMonth);
    if (currentIndex < monthOptions.length - 1) {
      setSelectedMonth(monthOptions[currentIndex + 1].id);
    }
  };

  if (loading && !data) {
    return (
      <div className="py-20 text-center space-y-3 bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-8 shadow-xl backdrop-blur-2xl">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-400" />
        <p className="text-sm text-white/80 font-bold">Calculating sales &amp; leaderboard rankings...</p>
        <p className="text-xs text-white/40">Synchronizing realized transactions from sales database</p>
      </div>
    );
  }

  const { rankings = [], teamStats = {} } = data || {};
  const myRank = rankings.find(r => String(r.id) === String(currentUserId));
  const topLeader = rankings && rankings.length > 0 ? rankings[0] : null;

  const sortOptions = [
    { id: 'pay', label: 'Total Pay Earned (₹)', icon: DollarSign, metric: 'Commission + Bonus' },
    { id: 'invoiced', label: 'Realized Sales (₹)', icon: TrendingUp, metric: 'Billed Volume' },
    { id: 'invoices', label: 'Invoices Converted', icon: Receipt, metric: 'Won Deals' },
    { id: 'visits', label: 'Schools Canvassed', icon: Building2, metric: 'Field Visits' },
    { id: 'conversion', label: 'Conversion Rate (%)', icon: Target, metric: 'Win Rate %' }
  ];

  const isCurrentActiveCycle = selectedMonth === currentMonthKey;

  return (
    <div className="space-y-5 selection:bg-amber-400 selection:text-black">
      {/* Backend Connection Notice Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <p className="font-bold text-amber-200">Connection Notice</p>
              <p className="text-[11px] text-amber-300/80">{error}</p>
            </div>
          </div>
          <button
            onClick={loadLeaderboard}
            className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-white font-bold rounded-xl border border-amber-500/40 flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* ================= 1. CANVASSER-ONLY SPOTLIGHT (UNCHANGED FOR CANVASSER ROLE) ================= */}
      {myRank && isCanvasser && (
        <div
          className="p-5 sm:p-6 rounded-2xl bg-[#0d0f17]/95 border border-amber-500/35 shadow-xl relative overflow-hidden space-y-4"
        >
          <div className="flex items-center justify-between relative z-10 flex-wrap gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 via-yellow-400 to-amber-500 flex items-center justify-center text-black font-black text-lg shadow-md shadow-amber-400/20 shrink-0">
                #{myRank.rank}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white tracking-tight">{myRank.name}</h2>
                  <span className="text-[11px] font-bold text-amber-400 font-mono">
                    · Your Standing
                  </span>
                </div>
                <div className="flex items-center gap-2.5 mt-1 flex-wrap text-xs text-white/60">
                  <span className="font-semibold text-amber-300 text-[11px] flex items-center gap-1">
                    <Gift className="w-3 h-3 text-amber-400" />
                    {myRank.slabLabel || (Number(myRank.performanceIncentive) > 0 ? `+${myRank.formattedPerformanceIncentive} Slab` : '₹0 (< ₹2.5L)')}
                  </span>
                  {Number(myRank.newSchoolIncentive) > 0 && (
                    <>
                      <span className="text-white/20">·</span>
                      <span className="font-semibold text-cyan-300 text-[11px]">
                        +{myRank.formattedNewSchoolIncentive || `₹${Number(myRank.newSchoolIncentive).toLocaleString('en-IN')}`} New School
                      </span>
                    </>
                  )}
                  <span className="text-white/20">·</span>
                  <span>
                    Pay: <strong className="text-emerald-400 font-mono font-black text-sm">{myRank.formattedTotalPayout || myRank.formattedPayEarned || myRank.formattedCommission || '₹0'}</strong>
                  </span>
                </div>
              </div>
            </div>
            
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 block">Monthly Sales</span>
              <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono tracking-tight">
                {myRank.formattedInvoiced || `₹${((myRank.totalInvoiced || 0) / 100000).toFixed(2)}L`}
              </span>
              <span className="text-[11px] text-white/50 block font-medium">
                {myRank.invoicesConverted || myRank.invoicesCount || 0} Invoices Converted
              </span>
            </div>
          </div>

          {/* Minimal Level-Up Progress Bar */}
          <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
            {myRank.nextTarget ? (
              <>
                <div className="flex justify-between text-xs">
                  <span className="text-white/60 text-[11px]">
                    Next: <strong className="text-white">Tier {(myRank.commissionTier || 1) + 1} ({Number(myRank.commissionRate || 2) < 5.0 ? (Number(myRank.commissionRate || 2) + 0.5).toFixed(1) : '5.50'}% Slab)</strong>
                  </span>
                  <span className="text-amber-400 font-mono text-[11px] font-bold">
                    ₹{((Number(myRank.amountToNextTier) || 0) / 100000).toFixed(2)}L to unlock
                  </span>
                </div>
                <div className="w-full bg-black/60 h-1.5 rounded-full overflow-hidden border border-white/[0.08]">
                  <div 
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full transition-all duration-300"
                    style={{ width: `${myRank.progressPercent || 0}%` }}
                  />
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-amber-300 font-bold flex items-center gap-1.5 text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Top Tier Active: Maximum Slab Bonus Unlocked
                </span>
                <span className="text-[11px] font-bold text-emerald-400 font-mono">MAX TIER</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-white/55 flex-wrap gap-2">
            <div className="flex items-center gap-4 text-[11px]">
              <span><strong className="text-white font-mono">{myRank.schoolsCanvassed || myRank.totalVisits || 0}</strong> Visits</span>
              <span className="text-white/20">·</span>
              <span className="text-emerald-400 font-semibold"><strong className="font-mono">{myRank.invoicesConverted || myRank.wonOrders || 0}</strong> Deals ({myRank.conversionRate || 0}% Win Rate)</span>
            </div>
            <span className="text-[11px] text-purple-300/80 font-medium">
              Settlement: 1st of month
            </span>
          </div>
        </div>
      )}

      {/* ================= 2. UNIFIED HEADER, CYCLE & TELEMETRY STRIP ================= */}
      <div className="bg-[#0d0f17]/95 border border-white/[0.08] rounded-2xl px-5 py-4 shadow-xl relative z-40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {!isCanvasser ? (
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-300 flex items-center justify-center text-black font-black shadow-md shadow-amber-400/20 shrink-0">
                <Trophy className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    Field Sales &amp; Canvasser Leaderboard
                  </h2>
                  {isCurrentActiveCycle && (
                    <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1 font-mono">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Active Cycle
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/50 mt-0.5">
                  Tax-invoiced sales standings, monthly slab milestones, conversion rates, and itemized payout audits.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-400 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white tracking-tight">Sales Cycle</h3>
                  {isCurrentActiveCycle && (
                    <span className="text-[11px] font-bold text-emerald-400 font-mono">· Active</span>
                  )}
                </div>
                <p className="text-[11px] text-white/40 mt-0.5">Accumulates from 1st to month-end.</p>
              </div>
            </div>
          )}

          {/* Month Stepper + All-Time Toggle + Sync */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap relative z-40">
            <div className="flex items-center bg-black/40 border border-white/[0.08] rounded-xl p-1 gap-1 relative z-40">
              <button
                onClick={handleNextMonth}
                disabled={monthOptions.findIndex(m => m.id === selectedMonth) >= monthOptions.length - 1}
                className="p-1.5 hover:bg-white/10 rounded-lg text-white/60 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="min-w-[180px] relative z-50">
                <AestheticSelect
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  options={monthOptions}
                  size="sm"
                  buttonClassName="bg-transparent border-0 hover:bg-white/[0.06] shadow-none py-1.5"
                  dropdownClassName="z-[9999]"
                />
              </div>

              <button
                onClick={handlePrevMonth}
                disabled={monthOptions.findIndex(m => m.id === selectedMonth) <= 0}
                className="p-1.5 hover:bg-white/10 rounded-lg text-white/60 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={() => setSelectedMonth(selectedMonth === 'all' ? currentMonthKey : 'all')}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-bold transition border cursor-pointer whitespace-nowrap",
                selectedMonth === 'all'
                  ? "bg-gradient-to-r from-amber-400 to-amber-300 text-black border-amber-300 font-black shadow-md shadow-amber-400/20"
                  : "bg-white/[0.04] hover:bg-white/[0.08] text-white/70 hover:text-white border-white/[0.08]"
              )}
            >
              All-Time
            </button>

            <button
              onClick={() => loadLeaderboard(true)}
              disabled={loading}
              className="p-2 bg-white/[0.04] hover:bg-white/[0.09] text-white/80 hover:text-white rounded-xl border border-white/[0.1] hover:border-amber-400/30 transition cursor-pointer disabled:opacity-50"
              title="Sync and refresh leaderboard"
            >
              <RefreshCw className={cn("w-4 h-4 text-amber-400", loading && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Integrated Full-Width Team Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3.5 border-t border-white/[0.08]">
          <div className="flex items-center justify-between sm:justify-start sm:gap-3">
            <div className="p-2 rounded-lg bg-amber-400/10 text-amber-400">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 block">Realized Sales</span>
              <span className="text-base sm:text-lg font-black text-amber-400 font-mono">
                {teamStats.formattedTeamInvoiced || `₹${((teamStats.teamTotalInvoiced || 0) / 100000).toFixed(2)}L`}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-3 sm:border-l sm:border-white/[0.07] sm:pl-4">
            <div className="p-2 rounded-lg bg-white/[0.05] text-white/70">
              <Building2 className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 block">Schools Visited</span>
              <span className="text-base sm:text-lg font-black text-white font-mono">
                {teamStats.teamTotalVisits || teamStats.totalTeamVisits || 0}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-3 sm:border-l sm:border-white/[0.07] sm:pl-4">
            <div className="p-2 rounded-lg bg-purple-400/10 text-purple-300">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 block">Invoices Won</span>
              <span className="text-base sm:text-lg font-black text-purple-300 font-mono">
                {teamStats.teamTotalWon || teamStats.totalTeamWon || 0}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-3 sm:border-l sm:border-white/[0.07] sm:pl-4">
            <div className="p-2 rounded-lg bg-emerald-400/10 text-emerald-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 block">Active Canvassers</span>
              <span className="text-base sm:text-lg font-black text-emerald-400 font-mono">
                {teamStats.activeCanvassersCount || rankings.length || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= 3. MAIN LEADERBOARD LEDGER WITH INTEGRATED SORTING ================= */}
      <div className="bg-[#0c0d15]/95 rounded-2xl border border-white/[0.08] overflow-hidden shadow-xl relative">
        <div className="p-4 sm:px-5 border-b border-white/[0.08] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-sm font-black text-white tracking-tight">Canvasser Standings</h3>
            </div>
            <span className="text-white/20">·</span>
            <span className="text-xs text-amber-400 font-bold font-mono">{formatMonthLabel(selectedMonth)}</span>
          </div>

          {/* Inline Sort Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 overflow-x-auto text-xs scrollbar-none">
              {sortOptions.map(opt => {
                const Icon = opt.icon;
                const isActive = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSortChange(opt.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer text-xs select-none",
                      isActive 
                        ? "bg-amber-400 text-black font-black"
                        : "text-white/60 hover:text-white hover:bg-white/[0.05]"
                    )}
                  >
                    <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-amber-400/80")} />
                    <span>{opt.label}</span>
                    {isActive && (
                      <span className="text-[10px] font-mono">
                        {sortOrder === 'desc' ? '↓' : '↑'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="px-2.5 py-1.5 bg-white/[0.04] hover:bg-white/[0.08] text-white/75 hover:text-white border border-white/[0.08] rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer"
              title="Toggle sort direction"
            >
              <span>{sortOrder === 'desc' ? 'High→Low' : 'Low→High'}</span>
              {sortOrder === 'desc' ? <ChevronDown className="w-3.5 h-3.5 text-amber-400" /> : <ChevronUp className="w-3.5 h-3.5 text-amber-400" />}
            </button>
          </div>
        </div>

        {rankings.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-white/20 mx-auto" />
            <p className="text-sm font-bold text-white/80">No Canvasser Records Available</p>
            <p className="text-xs text-white/40 max-w-md mx-auto">
              No active field visits or converted sales logged for the selected cycle.
            </p>
            <button
              onClick={loadLeaderboard}
              className="px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-300 text-black font-black text-xs rounded-xl cursor-pointer hover:scale-105 transition"
            >
              Refresh Rankings
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {/* Desktop Column Header */}
            <div className="hidden lg:grid lg:grid-cols-12 lg:gap-4 px-5 py-2.5 bg-black/40 text-[10px] font-bold uppercase tracking-wider text-white/40 text-center">
              <div className="col-span-4">Rank &amp; Canvasser</div>
              <div className="col-span-3">Performance &amp; Slab Milestone</div>
              <div className="col-span-2">Realized Sales</div>
              <div className="col-span-1">Total Pay</div>
              <div className="col-span-2">Invoice Audit</div>
            </div>

            {rankings.map((canvasser) => {
              const isMe = String(canvasser.id) === String(currentUserId);
              const canViewPay = isMe || isExecutive;
              const isExpanded = expandedCanvasserId === canvasser.id;
              const invoicesList = canvasser.convertedInvoices || [];

              const rankNumClass =
                canvasser.rank === 1 ? 'text-amber-400 font-black text-lg' :
                canvasser.rank === 2 ? 'text-slate-200 font-black text-base' :
                canvasser.rank === 3 ? 'text-amber-600 font-black text-base' :
                'text-white/40 font-bold text-sm';

              return (
                <div
                  key={canvasser.id}
                  className={cn(
                    "transition-colors",
                    isMe ? "bg-amber-400/[0.05] border-l-2 border-l-amber-400" : "hover:bg-white/[0.025]"
                  )}
                >
                  {/* Full-Width Structured Leaderboard Row */}
                  <div className="px-4 sm:px-5 py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center text-center">
                    {/* Col 1-4: Rank + Name + Activity Summary */}
                    <div className="lg:col-span-4 flex items-center justify-center gap-3.5 min-w-0">
                      <div className={cn("w-8 font-mono tabular-nums text-center shrink-0", rankNumClass)}>
                        {String(canvasser.rank).padStart(2, '0')}
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-white truncate">
                            {canvasser.name}
                          </h4>
                          {isMe && (
                            <span className="text-[11px] font-bold text-amber-400 font-mono">· You</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-white/50 mt-0.5 flex-wrap">
                          <span><strong className="text-white/80 font-mono">{canvasser.schoolsCanvassed || canvasser.totalVisits || 0}</strong> Visits</span>
                          <span className="text-white/20">·</span>
                          <span><strong className="text-emerald-300 font-mono">{canvasser.invoicesConverted || canvasser.invoicesCount || 0}</strong> Deals</span>
                          <span className="text-white/20">·</span>
                          <span><strong className="text-purple-300 font-mono">{canvasser.conversionRate || 0}%</strong> Win Rate</span>
                        </div>
                      </div>
                    </div>

                    {/* Col 5-7: Clean Typographic Slab Milestone + New School Bonus */}
                    <div className="lg:col-span-3 flex flex-col items-center justify-center text-xs">
                      <span className="font-semibold text-amber-300 font-mono">
                        {canvasser.slabLabel || (Number(canvasser.performanceIncentive) > 0 ? `+${canvasser.formattedPerformanceIncentive}` : 'Base (< ₹2.5L)')}
                      </span>
                      {Number(canvasser.newSchoolIncentive) > 0 && canViewPay ? (
                        <span className="text-[11px] font-medium text-cyan-300/90 font-mono mt-0.5">
                          +{canvasser.formattedNewSchoolIncentive || `₹${Number(canvasser.newSchoolIncentive).toLocaleString('en-IN')}`} New School Bonus
                        </span>
                      ) : (
                        <span className="text-[11px] text-white/35 mt-0.5">Tax-invoiced monthly cycle</span>
                      )}
                    </div>

                    {/* Col 8-9: Realized Sales */}
                    <div className="lg:col-span-2 flex lg:flex-col items-center justify-between lg:justify-center">
                      <span className="text-[10px] font-bold text-white/40 uppercase lg:hidden font-mono">Realized Sales</span>
                      <span className="text-sm font-black text-amber-400 font-mono">
                        {canvasser.formattedInvoiced || `₹${((canvasser.totalInvoiced || 0) / 100000).toFixed(2)}L`}
                      </span>
                    </div>

                    {/* Col 10: Total Pay */}
                    <div className="lg:col-span-1 flex lg:flex-col items-center justify-between lg:justify-center">
                      <span className="text-[10px] font-bold text-white/40 uppercase lg:hidden font-mono">Total Pay</span>
                      {canViewPay ? (
                        <span className="text-sm font-black text-emerald-400 font-mono">
                          {canvasser.formattedTotalPayout || canvasser.formattedPayEarned || canvasser.formattedCommission || '₹0'}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-white/30 flex items-center justify-center gap-1" title="Confidential">
                          <Lock className="w-3.5 h-3.5 text-white/30" />
                          <span>Private</span>
                        </span>
                      )}
                    </div>

                    {/* Col 11-12: View Pay Details Button */}
                    <div className="lg:col-span-2 flex justify-center">
                      {canViewPay && (
                        <button
                          onClick={() => toggleExpand(canvasser.id)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                            isExpanded 
                              ? "bg-amber-400 text-black border-amber-300 font-black"
                              : "bg-white/[0.04] hover:bg-white/[0.08] text-white/75 hover:text-white border-white/[0.08]"
                          )}
                          title="Inspect converted invoices and monthly pay calculation"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isExpanded ? 'Hide Details' : 'View Pay Details'}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Itemized Invoice Table */}
                  <AnimatePresence>
                    {isExpanded && canViewPay && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-[#080910] border-t border-white/[0.08] px-5 py-5 space-y-4 overflow-hidden"
                      >
                        <div className="flex items-center justify-between text-xs text-white/70 pb-1 flex-wrap gap-2">
                          <span className="font-bold flex items-center gap-1.5 text-amber-300 text-xs">
                            <Receipt className="w-4 h-4 text-amber-400" />
                            Monthly Invoices for {canvasser.name}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] text-white/50">
                            <span>Realized: <strong className="text-amber-400 font-mono">{canvasser.formattedInvoiced}</strong></span>
                            <span>•</span>
                            <span>Settlement: <strong className="text-emerald-400">{canvasser.nextSettlementDate || '1st of Month'}</strong></span>
                          </div>
                        </div>

                        {invoicesList.length === 0 ? (
                          <p className="text-xs text-white/40 py-3 italic">
                            No converted invoices logged in this monthly cycle.
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/40">
                            <table className="w-full text-left text-xs border-collapse min-w-[500px]">
                              <thead className="bg-[#121420] text-white/50 uppercase text-[10px] font-bold border-b border-white/[0.08] whitespace-nowrap">
                                <tr>
                                  <th className="py-3 px-4 text-amber-400 font-black">INVOICE ID</th>
                                  <th className="py-3 px-4">SCHOOL INSTITUTION</th>
                                  <th className="py-3 px-4">DISTRICT</th>
                                  <th className="py-3 px-4 text-right">INVOICE VALUE (₹)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/[0.04] font-medium">
                                {invoicesList.map(inv => (
                                  <tr key={inv.id} className="hover:bg-white/[0.04] transition-colors">
                                    <td className="py-3 px-4 font-mono text-amber-400 font-bold">{inv.id}</td>
                                    <td className="py-3 px-4 text-white font-semibold">{inv.school_name}</td>
                                    <td className="py-3 px-4 text-white/60">{inv.district || 'Tamil Nadu'}</td>
                                    <td className="py-3 px-4 text-right font-mono text-white font-bold">
                                      {inv.formatted_total || `₹${Number(inv.grand_total || 0).toLocaleString('en-IN')}`}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Itemized Payout Breakdown Summary Card */}
                        <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3.5 text-xs">
                          <div className="space-y-0.5">
                            <span className="text-[10px] text-white/40 block font-medium">1. Tax-Invoiced Sales</span>
                            <span className="text-sm font-black text-amber-400 font-mono">
                              {canvasser.formattedInvoicedFull || canvasser.formattedInvoiced || '₹0'}
                            </span>
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-[10px] text-white/40 block font-medium">2. Monthly Realized Sales Slab</span>
                            <span className="text-sm font-black text-amber-300 font-mono">
                              {canvasser.formattedPerformanceIncentive || `₹${Number(canvasser.performanceIncentive || 0).toLocaleString('en-IN')}`}
                            </span>
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-[10px] text-white/40 block font-medium">3. New School Bonus ({canvasser.newSchoolsCount || canvasser.verifiedDiscoveryCount || 0} Invoiced)</span>
                            <span className="text-sm font-black text-cyan-300 font-mono">
                              {canvasser.formattedNewSchoolIncentive || `₹${Number(canvasser.newSchoolIncentive || 0).toLocaleString('en-IN')}`}
                            </span>
                          </div>
                          <div className="space-y-0.5 sm:text-right border-t sm:border-t-0 sm:border-l border-white/[0.08] pt-2 sm:pt-0 sm:pl-3.5">
                            <span className="text-[10px] text-emerald-400 block font-bold uppercase font-mono">Total Current Pay</span>
                            <span className="text-base font-black text-emerald-400 font-mono">
                              {canvasser.formattedTotalPayout || canvasser.formattedPayEarned || '₹0'}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= 4. COMMISSION & INCENTIVE ACCORDION ================= */}
      <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl overflow-hidden shadow-lg transition-all">
        <button
          type="button"
          onClick={() => setShowCommissionGuide(!showCommissionGuide)}
          className="w-full p-4 sm:px-5 flex items-center justify-between text-left hover:bg-white/[0.02] transition cursor-pointer select-none"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/25 shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-black text-white">Monthly Realized Sales &amp; Payout Policy</h4>
                <span className="text-[11px] font-mono font-bold text-amber-400/90">
                  · ₹1,000 – ₹30,000 Slabs
                </span>
              </div>
              <p className="text-[11px] text-white/40 mt-0.5">
                Tax-invoiced monthly milestones from ₹2.5L+ to ₹25L+ &amp; ₹1,000 bonus per newly discovered &amp; invoiced school.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-amber-400 hidden sm:inline">
              {showCommissionGuide ? 'Collapse Guide' : 'View Policy'}
            </span>
            <div className={cn("p-1.5 rounded-xl bg-white/[0.04] text-white/50 transition-transform duration-200", showCommissionGuide && "rotate-180 text-amber-400")}>
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </button>

        <AnimatePresence>
          {showCommissionGuide && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="border-t border-white/[0.06] p-5 sm:p-6 space-y-5"
            >
              {/* Monthly Realized Sales Slabs (Moved from Volume Bonus + ₹2.5L+ slab) */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider block font-mono">
                  Monthly Realized Sales (Tax-Invoiced from 1st)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center">
                  {[
                    { vol: '₹2.5L+', b: '+₹1,000' },
                    { vol: '₹5L+', b: '+₹2,000' },
                    { vol: '₹7.5L+', b: '+₹4,000' },
                    { vol: '₹10L+', b: '+₹7,500' },
                    { vol: '₹15L+', b: '+₹12,500' },
                    { vol: '₹20L+', b: '+₹20,000' },
                    { vol: '₹25L+', b: '+₹30,000', hl: true }
                  ].map((s, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "p-3 rounded-2xl border text-center transition",
                        s.hl
                          ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-400"
                          : "bg-black/40 border-white/[0.06] text-white"
                      )}
                    >
                      <span className="text-[10px] text-white/50 block font-semibold">{s.vol}</span>
                      <span className="text-xs font-black mt-0.5 block font-mono">{s.b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* New School Acquisition */}
              <div className="bg-black/30 p-4 rounded-2xl border border-white/[0.06] flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-cyan-400" />
                    New School Finding &amp; Order Bonus
                  </span>
                  <p className="text-[11px] text-white/50 leading-relaxed">
                    Earn <strong className="text-white font-bold">₹1,000 bonus</strong> when you discover a new school and an actual <strong className="text-white font-bold">Tax Invoice</strong> order is placed from that school.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-400/10 px-3 py-1.5 rounded-xl border border-cyan-400/20 shrink-0">
                  +₹1,000 / School
                </span>
              </div>

              {/* 3-Step Protocol */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] space-y-2">
                <span className="text-[11px] font-bold text-white/60 uppercase tracking-wider block flex items-center gap-1.5 font-mono">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  Monthly Payout Settlement Protocol
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-black/30 p-3 rounded-xl border border-white/[0.04]">
                    <span className="text-[10px] text-amber-400 font-mono font-bold block mb-0.5">01 · TAX INVOICE TALLY</span>
                    <p className="text-[11px] text-white/60">Actual Tax Invoices linked to you from 1st to month-end tally into Monthly Realized Sales (quotes excluded).</p>
                  </div>
                  <div className="bg-black/30 p-3 rounded-xl border border-white/[0.04]">
                    <span className="text-[10px] text-purple-300 font-mono font-bold block mb-0.5">02 · MILESTONE SLAB</span>
                    <p className="text-[11px] text-white/60">Realized sales unlock slabs from ₹2.5L+ (+₹1,000) up to ₹25L+ (+₹30,000).</p>
                  </div>
                  <div className="bg-black/30 p-3 rounded-xl border border-white/[0.04]">
                    <span className="text-[10px] text-emerald-400 font-mono font-bold block mb-0.5">03 · SETTLEMENT</span>
                    <p className="text-[11px] text-white/60">Slab rewards &amp; new school order bonuses lock on 1st of every month for disbursement.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
