import React, { useState, useContext, useRef, useEffect, useCallback, useMemo, Suspense, lazy, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  Bell,
  Activity,
  Map as MapIcon,
  Receipt,
  ShoppingBag,
  Users,
  CalendarClock,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  X,
  Trash2
} from 'lucide-react';

import { AuthContext } from '../App';
import { mockApi } from '../mockApi';
import TheOneNavbar from '../components/TheOneNavbar';
import ErrorBoundary from '../components/ErrorBoundary';
import { cn, formatAppDate } from '../lib/utils';

// Lazy module loaders (code-split + structure-only idle prefetch, zero extra API bandwidth)
const loadActivityCalendar = () => import('../components/ActivityCalendarModule');
const loadInvoicing = () => import('../components/InvoicingModule');
const loadFieldVisits = () => import('../components/FieldVisitRegistry');
const loadLeaderboard = () => import('../components/CanvasserLeaderboard');
const loadSchoolsDirectory = () => import('../components/MasterSchoolsDirectoryModule');
const loadUserManagement = () => import('../components/UserManagementModule');
const loadFollowUps = () => import('../components/FollowUpsPipelineModule');
const loadDashboardOverview = () => import('../components/CEODashboardOverview');
const loadLetterhead = () => import('../components/LetterheadModule');

const ActivityCalendarModule = lazy(loadActivityCalendar);
const InvoicingModule = lazy(loadInvoicing);
const FieldVisitRegistry = lazy(loadFieldVisits);
const CanvasserLeaderboard = lazy(loadLeaderboard);
const MasterSchoolsDirectoryModule = lazy(loadSchoolsDirectory);
const UserManagementModule = lazy(loadUserManagement);
const FollowUpsPipelineModule = lazy(loadFollowUps);
const CEODashboardOverview = lazy(loadDashboardOverview);
const LetterheadModule = lazy(loadLetterhead);

const CEO_NAV_SECTIONS = [
  {
    id: 'pulse',
    label: 'Pulse',
    icon: Activity,
    subs: [
      { id: 'calendar', label: 'Calendar' },
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'letterhead', label: 'Letterhead' }
    ]
  },
  {
    id: 'field',
    label: 'Field',
    icon: MapIcon,
    subs: [
      { id: 'logs', label: 'Logs' },
      { id: 'followups', label: 'Follow-ups' },
      { id: 'expenses', label: 'Expenses' },
      { id: 'schools', label: 'Master DB' }
    ]
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: Receipt,
    subs: [
      { id: 'quotes', label: 'Quotes' },
      { id: 'proforma', label: 'Proforma' },
      { id: 'invoices', label: 'Invoices' },
      { id: 'payments', label: 'Receipts' }
    ]
  },
  {
    id: 'purchases',
    label: 'Purchases',
    icon: ShoppingBag,
    subs: [
      { id: 'vendors', label: 'Vendors' },
      { id: 'purchases', label: 'Bills' },
      { id: 'payouts', label: 'Payouts' },
      { id: 'inventory', label: 'Stock' }
    ]
  },
  {
    id: 'team',
    label: 'Team',
    icon: Users,
    subs: [
      { id: 'users', label: 'User Directory' },
      { id: 'leaderboard', label: 'Team Leaderboard' }
    ]
  }
];

function formatBackendApproval(r) {
  const data = r.target_user_data || {};
  const actionType = r.action_type || 'ACTION';
  let type = actionType;
  let title = `${actionType} Request`;
  if (actionType === 'CREATE') {
    type = 'USER_CREATION';
    title = `Create User: ${data.name || data.username || 'New User'} (${data.role || 'canvasser'})`;
  } else if (actionType === 'ROLE_CHANGE') {
    type = 'ROLE_CHANGE';
    title = `Role Change: ${data.name || data.user_name || r.target_user_id || ''} → ${data.new_role || data.requested_role || ''}`;
  } else if (actionType === 'PAUSE') {
    type = 'USER_PAUSE';
    title = `Pause User: ${data.name || r.target_user_id || ''}`;
  } else if (actionType === 'RESUME') {
    type = 'USER_RESUME';
    title = `Resume User: ${data.name || r.target_user_id || ''}`;
  } else if (actionType === 'DELETE') {
    type = 'USER_DELETE';
    title = `Delete User: ${data.name || r.target_user_id || ''}`;
  } else if (actionType === 'SCHOOL_CREATE' || actionType === 'SCHOOL_CREATION') {
    type = 'SCHOOL_CREATION';
    title = `Add School: ${data.school_name || 'New School'}`;
  } else if (actionType === 'SCHOOL_EDIT') {
    type = 'SCHOOL_EDIT';
    title = `Edit School: ${data.school_name || r.target_user_id || ''}`;
  } else if (actionType === 'SCHOOL_DELETE') {
    type = 'SCHOOL_DELETE';
    title = `Delete School: ${data.school_name || r.target_user_id || ''}`;
  }
  return {
    id: r.id,
    _source: 'backend',
    type,
    title,
    requestedBy: r.requested_by_name
      ? `${r.requested_by_name}${r.requested_by_role ? ` (${r.requested_by_role})` : ''}`
      : 'Admin Executive',
    requestedAt: r.created_at || new Date().toISOString(),
    reviewedAt: r.reviewed_at || null,
    reviewedBy: r.reviewed_by_name || 'CEO',
    notes: r.notes || '',
    requesterSeen: Boolean(r.requester_seen),
    status: r.status || 'PENDING',
    details: data
  };
}

function ContentReadyNotifier({ viewKey, onReady }) {
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        onReady(viewKey);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [viewKey, onReady]);
  return null;
}

export default function CEODashboard() {
  const { user, setUser, setNavDimmed } = useContext(AuthContext);
  const userRole = String(user?.role || '').toLowerCase();
  const isCEO = userRole === 'ceo';
  const canSubmitApprovals = !isCEO && ['admin', 'admin_exec', 'manager', 'cfo', 'cco', 'cso'].includes(userRole);
  const canAccessUserDirectory = ['ceo', 'admin', 'manager', 'admin_exec'].includes(userRole);

  const navSections = useMemo(() => {
    if (canAccessUserDirectory) return CEO_NAV_SECTIONS;
    return CEO_NAV_SECTIONS.map(sec =>
      sec.id === 'team'
        ? { ...sec, subs: sec.subs.filter(sub => sub.id !== 'users') }
        : sec
    );
  }, [canAccessUserDirectory]);

  // Start in clean resting state: nothing selected, only bright contour bg + floating navbar
  const [activeSection, setActiveSection] = useState(null);
  const [activeSub, setActiveSub] = useState(null);
  const [mobileSubOpen, setMobileSubOpen] = useState(false);
  const [desktopNavOpen, setDesktopNavOpen] = useState(false);

  // Deferred content state so navbar animations stay 60fps while page chunks fade in cleanly
  const [contentSection, setContentSection] = useState(null);
  const [contentSub, setContentSub] = useState(null);
  const [isContentVisible, setIsContentVisible] = useState(false);
  const [visitedViews, setVisitedViews] = useState(() => new Set());
  const [isPending, startNavTransition] = useTransition();
  const navSwitchTimerRef = useRef(null);
  const activeSectionRef = useRef(activeSection);
  const activeSubRef = useRef(activeSub);
  const contentSectionRef = useRef(contentSection);
  const contentSubRef = useRef(contentSub);
  activeSectionRef.current = activeSection;
  activeSubRef.current = activeSub;
  contentSectionRef.current = contentSection;
  contentSubRef.current = contentSub;

  useEffect(() => {
    if (setNavDimmed) setNavDimmed(Boolean(activeSection));
    return () => { if (setNavDimmed) setNavDimmed(false); };
  }, [activeSection, setNavDimmed]);

  // Structure-only idle prefetch: warms section JS chunks in background with zero API calls
  useEffect(() => {
    const loaders = [
      loadDashboardOverview,
      loadActivityCalendar,
      loadFieldVisits,
      loadFollowUps,
      loadSchoolsDirectory,
      loadInvoicing,
      loadUserManagement,
      loadLeaderboard,
      loadLetterhead
    ];
    let cancelled = false;
    const warmChunks = () => {
      if (cancelled) return;
      loaders.forEach((fn, idx) => {
        setTimeout(() => {
          if (!cancelled) fn().catch(() => { });
        }, idx * 75);
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(warmChunks, { timeout: 1200 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }
    const tid = setTimeout(warmChunks, 450);
    return () => {
      cancelled = true;
      clearTimeout(tid);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (navSwitchTimerRef.current) clearTimeout(navSwitchTimerRef.current);
    };
  }, []);

  // Approvals Bell Dropdown State
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [approvalsList, setApprovalsList] = useState([]);
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [approvalError, setApprovalError] = useState(null);
  const [myApprovalsList, setMyApprovalsList] = useState([]);
  const [myApprovalsLoading, setMyApprovalsLoading] = useState(false);
  const [unseenHighlightIds, setUnseenHighlightIds] = useState(() => new Set());
  const bellRef = useRef(null);

  const handleContentReady = useCallback((viewKey) => {
    const targetKey = activeSectionRef.current ? `${activeSectionRef.current}:${activeSubRef.current}` : '';
    if (viewKey === targetKey && !isPending) {
      setIsContentVisible(true);
    }
  }, [isPending]);

  const handleSelectNav = useCallback((sectionId, subId) => {
    if (navSwitchTimerRef.current) {
      clearTimeout(navSwitchTimerRef.current);
      navSwitchTimerRef.current = null;
    }

    if (!sectionId) {
      setActiveSection(null);
      setActiveSub(null);
      setIsContentVisible(false);
      navSwitchTimerRef.current = setTimeout(() => {
        setContentSection(null);
        setContentSub(null);
      }, 300);
      return;
    }

    const sec = navSections.find(s => s.id === sectionId);
    const resolvedSub = subId || sec?.subs?.[0]?.id || '';
    const isSectionChange = sectionId !== activeSectionRef.current;

    // If clicking the exact same section + sub, do nothing
    if (!isSectionChange && resolvedSub === activeSubRef.current && contentSectionRef.current === sectionId && contentSubRef.current === resolvedSub) {
      return;
    }

    // 1. Update navbar state immediately so symbiote + sub-pill animate uninterrupted
    setActiveSection(sectionId);
    setActiveSub(resolvedSub);

    // 2. Smoothly fade out old section (300ms), then swap & load new section, then ContentReadyNotifier fades it in (300ms)
    setIsContentVisible(false);
    const fadeOutMs = 300;

    navSwitchTimerRef.current = setTimeout(() => {
      if (window.scrollY > 0 && isSectionChange) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      startNavTransition(() => {
        setContentSection(sectionId);
        setContentSub(resolvedSub);
        setVisitedViews(prev => {
          const key = `${sectionId}:${resolvedSub}`;
          if (prev.has(key)) return prev;
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      });
    }, fadeOutMs);
  }, [navSections]);

  // Bridge legacy tab IDs from CEODashboardOverview buttons
  const handleLegacyNavigate = (tabId) => {
    const map = {
      dashboard: ['pulse', 'dashboard'],
      overview: ['pulse', 'dashboard'],
      calendar: ['pulse', 'calendar'],
      letterhead: ['pulse', 'letterhead'],
      logs: ['field', 'logs'],
      followups: ['field', 'followups'],
      expenses: ['field', 'expenses'],
      schools: ['field', 'schools'],
      invoicing: ['sales', 'quotes'],
      quotes: ['sales', 'quotes'],
      proforma: ['sales', 'proforma'],
      invoices: ['sales', 'invoices'],
      payments: ['sales', 'payments'],
      vendors: ['purchases', 'vendors'],
      purchases: ['purchases', 'purchases'],
      payouts: ['purchases', 'payouts'],
      inventory: ['purchases', 'inventory'],
      users: ['team', 'users'],
      team: ['team', 'leaderboard'],
      leaderboard: ['team', 'leaderboard']
    };
    const [sec, sub] = map[tabId] || ['pulse', 'dashboard'];
    handleSelectNav(sec, sub);
  };

  const loadApprovals = React.useCallback(async () => {
    setApprovalsLoading(true);
    try {
      let backendList = [];
      let fetchFailedMsg = null;
      try {
        const res = await mockApi.getPendingApprovals();
        if (Array.isArray(res)) {
          backendList = res.filter(a => a.status === 'PENDING').map(formatBackendApproval);
        }
      } catch (err) {
        fetchFailedMsg = err?.message || 'Unable to fetch approval requests';
      }

      const stored = JSON.parse(localStorage.getItem('mg_pending_approvals') || '[]');
      const localPending = Array.isArray(stored)
        ? stored.filter(a => a.status === 'PENDING' && !backendList.some(b => String(b.id) === String(a.id)))
        : [];

      setApprovalsList([...backendList, ...localPending]);
      if (fetchFailedMsg) setApprovalError(fetchFailedMsg);
      else setApprovalError(null);
    } catch {
      setApprovalsList([]);
    } finally {
      setApprovalsLoading(false);
    }
  }, []);

  const loadMyApprovals = React.useCallback(async () => {
    setMyApprovalsLoading(true);
    try {
      const res = await mockApi.getMyApprovals();
      const mapped = Array.isArray(res) ? res.map(formatBackendApproval) : [];
      setMyApprovalsList(mapped);
    } catch {
      // keep existing state on transient error
    } finally {
      setMyApprovalsLoading(false);
    }
  }, []);

  const handleOpenSubmitterBell = async () => {
    const nextOpen = !approvalsOpen;
    setApprovalsOpen(nextOpen);
    if (nextOpen) {
      await loadMyApprovals();
      const unreadIds = new Set(myApprovalsList.filter(a => !a.requesterSeen).map(a => a.id));
      if (unreadIds.size > 0) {
        setUnseenHighlightIds(unreadIds);
        try {
          await mockApi.markMyApprovalsSeen();
          setMyApprovalsList(prev => prev.map(item => ({ ...item, requesterSeen: true })));
        } catch { }
      }
    }
  };

  useEffect(() => {
    if (isCEO) {
      loadApprovals();
      window.addEventListener('storage', loadApprovals);
      window.addEventListener('mg-approvals-updated', loadApprovals);
      const interval = setInterval(loadApprovals, 8000);
      return () => {
        window.removeEventListener('storage', loadApprovals);
        window.removeEventListener('mg-approvals-updated', loadApprovals);
        clearInterval(interval);
      };
    } else if (canSubmitApprovals) {
      loadMyApprovals();
      window.addEventListener('mg-approvals-updated', loadMyApprovals);
      const interval = setInterval(loadMyApprovals, 10000);
      return () => {
        window.removeEventListener('mg-approvals-updated', loadMyApprovals);
        clearInterval(interval);
      };
    }
  }, [isCEO, canSubmitApprovals, loadApprovals, loadMyApprovals]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setApprovalsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleDecide = async (item, decision) => {
    setProcessingId(item.id);
    setApprovalError(null);
    try {
      if (item._source === 'backend') {
        await mockApi.decideApproval(item.id, decision);
      } else {
        if (decision === 'APPROVE') {
          if (item.type === 'USER_CREATION') await mockApi.createUser(item.details);
          else if (item.type === 'ROLE_CHANGE') await mockApi.updateUserRole(item.details.target_user_id, item.details.requested_role);
          else if (item.type === 'USER_PAUSE') await mockApi.pauseUser(item.details.target_user_id);
          else if (item.type === 'USER_RESUME') await mockApi.resumeUser(item.details.target_user_id);
          else if (item.type === 'USER_DELETE') await mockApi.deleteUser(item.details.target_user_id);
          else if (item.type === 'SCHOOL_CREATION' || item.type === 'SCHOOL_CREATE') await mockApi.createMasterSchool(item.details);
          else if (item.type === 'SCHOOL_EDIT') await mockApi.updateMasterSchool(item.details.target_school_id || item.details.id, item.details);
          else if (item.type === 'SCHOOL_DELETE') await mockApi.deleteMasterSchool(item.details.target_school_id || item.details.id);
        }
        const stored = JSON.parse(localStorage.getItem('mg_pending_approvals') || '[]');
        const next = (Array.isArray(stored) ? stored : []).map(a =>
          String(a.id) === String(item.id) ? { ...a, status: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' } : a
        );
        localStorage.setItem('mg_pending_approvals', JSON.stringify(next));
      }
      await loadApprovals();
    } catch (err) {
      setApprovalError(err.message || 'Failed to process approval');
    } finally {
      setProcessingId(null);
    }
  };

  const handleLogout = () => {
    setUser(null);
  };

  const pendingCount = approvalsList.length;
  const unreadSubmissionCount = myApprovalsList.filter(a => !a.requesterSeen).length;
  const badgeCount = isCEO ? pendingCount : unreadSubmissionCount;

  // Routes handled directly by InvoicingModule (without its Refrens Suite left sidebar)
  const invoicingTab =
    contentSection === 'sales' ? contentSub :
      contentSection === 'purchases' ? contentSub :
        (contentSection === 'field' && contentSub === 'expenses') ? 'regular_expenses' :
          null;

  const isInvoicingActive = Boolean(invoicingTab);
  const hasVisitedInvoicing =
    Array.from(visitedViews).some(k => k.startsWith('sales:') || k.startsWith('purchases:') || k === 'field:expenses');

  const rightActions = (
    <div className="flex items-center gap-2 relative" ref={bellRef}>
      {/* Bell Icon + Badge (CEO reviews pending; Admin/CFO/CCO/CSO see submitted request statuses) */}
      {(isCEO || canSubmitApprovals) && (
        <button
          type="button"
          onClick={() => {
            if (isCEO) {
              setApprovalsOpen(prev => {
                if (!prev) loadApprovals();
                return !prev;
              });
            } else {
              handleOpenSubmitterBell();
            }
          }}
          className="nav-icon-btn"
          title={
            isCEO
              ? (pendingCount > 0 ? `${pendingCount} approvals pending` : 'Approvals')
              : (unreadSubmissionCount > 0 ? `${unreadSubmissionCount} unread approval updates` : 'My Submitted Requests')
          }
          aria-label={isCEO ? 'Approvals' : 'Approval Notifications'}
        >
          <Bell className="w-4 h-4" />
          {badgeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-[#14151a] shadow-md">
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
        </button>
      )}

      {/* Sign Out Symbol */}
      <button
        type="button"
        onClick={handleLogout}
        className="nav-icon-btn"
        title="Sign Out"
        aria-label="Sign Out"
      >
        <LogOut className="w-4 h-4" />
      </button>

      {/* Clean Approvals / Notifications Dropdown */}
      <AnimatePresence>
        {approvalsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-[calc(100%+14px)] w-80 sm:w-96 bg-[#10121a] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-[90]"
          >
            {isCEO ? (
              <>
                <div className="px-4 py-3 bg-[#151722] border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-extrabold text-white">Pending Approvals ({pendingCount})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApprovalsOpen(false)}
                    className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {approvalError && (
                  <div className="mx-3 mt-3 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-300 font-semibold">
                    {approvalError}
                  </div>
                )}

                <div className="max-h-80 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                  {approvalsLoading && approvalsList.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400">Checking queue...</div>
                  ) : approvalsList.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                      <p className="text-xs font-bold text-white">All Clear</p>
                      <p className="text-[11px] text-gray-400">No pending approval requests.</p>
                    </div>
                  ) : (
                    approvalsList.map(item => (
                      <div key={item.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-white leading-snug">{item.title}</span>
                          <span className="text-[10px] font-mono text-amber-300 bg-amber-400/10 px-1.5 py-0.5 rounded border border-amber-400/25 shrink-0">
                            #{item.id}
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-400 flex items-center justify-between">
                          <span>By {item.requestedBy}</span>
                          <span className="font-mono">{formatAppDate(item.requestedAt)}</span>
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleDecide(item, 'APPROVE')}
                            className="flex-1 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleDecide(item, 'REJECT')}
                            className="flex-1 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-gray-300 hover:text-rose-300 border border-white/10 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3 bg-[#151722] border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-extrabold text-white">Submitted Requests ({myApprovalsList.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {myApprovalsList.some(x => x.status === 'APPROVED' || x.status === 'REJECTED') && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await mockApi.clearDecidedMyApprovals();
                            setMyApprovalsList(prev => prev.filter(x => x.status === 'PENDING'));
                          } catch { }
                        }}
                        className="text-[10px] font-bold text-rose-300 hover:text-rose-200 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 cursor-pointer"
                        title="Remove all accepted/rejected notifications"
                      >
                        Clear decided
                      </button>
                    )}
                    {unreadSubmissionCount > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await mockApi.markMyApprovalsSeen();
                            setMyApprovalsList(prev => prev.map(x => ({ ...x, requesterSeen: true })));
                          } catch { }
                        }}
                        className="text-[10px] font-bold text-amber-300 hover:text-amber-200 px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/25 cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setApprovalsOpen(false)}
                      className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                  {myApprovalsLoading && myApprovalsList.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400">Loading your requests...</div>
                  ) : myApprovalsList.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <Bell className="w-7 h-7 text-white/30 mx-auto" />
                      <p className="text-xs font-bold text-white">No Requests Submitted</p>
                      <p className="text-[11px] text-gray-400">Proposals and requests you submit to CEO will appear here.</p>
                    </div>
                  ) : (
                    myApprovalsList.map(item => {
                      const isAccepted = item.status === 'APPROVED';
                      const isRejected = item.status === 'REJECTED';
                      const isUnread = !item.requesterSeen || unseenHighlightIds.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "p-3 rounded-xl border space-y-1.5 transition-colors",
                            isUnread ? "bg-amber-400/[0.06] border-amber-400/30" : "bg-white/[0.03] border-white/10"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="Unread" />}
                              <span className="text-xs font-bold text-white leading-snug truncate">{item.title}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={cn(
                                "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                isAccepted ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                                isRejected ? "bg-rose-500/15 text-rose-300 border-rose-500/30" :
                                "bg-amber-400/15 text-amber-300 border-amber-400/30"
                              )}>
                                {isAccepted ? 'Accepted' : isRejected ? 'Rejected' : 'Unseen / Pending'}
                              </span>
                              {(isAccepted || isRejected) && (
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                      await mockApi.deleteMyApproval(item.id);
                                      setMyApprovalsList(prev => prev.filter(x => x.id !== item.id));
                                    } catch { }
                                  }}
                                  className="p-1 rounded-lg text-gray-400 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                                  title="Delete notification"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="text-[10px] text-gray-400 flex items-center justify-between font-mono">
                            <span>#{item.id}</span>
                            <span>
                              {item.reviewedAt ? `Reviewed ${formatAppDate(item.reviewedAt)}` : `Submitted ${formatAppDate(item.requestedAt)}`}
                            </span>
                          </div>
                          {item.notes && (
                            <div className="text-[10px] text-gray-300 italic pt-0.5">
                              Note: {item.notes}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div className="min-h-screen vivid-void-canvas text-white flex flex-col font-sans selection:bg-amber-300 selection:text-black">
      {/* Desktop Kinetic Symbiote Navbar with Dynamic Top-Edge Line Handle */}
      <div className="hidden md:block relative z-50">
        <div className="fixed top-0 left-1/2 -translate-x-1/2 z-[120]">
          <button
            type="button"
            onClick={() => setDesktopNavOpen(prev => !prev)}
            title={desktopNavOpen ? 'Hide Navigation Bar' : 'Show Navigation Bar'}
            className="group py-2 px-8 cursor-pointer flex items-center justify-center focus:outline-none"
          >
            <span className="block w-28 h-1 rounded-full bg-white/85 group-hover:bg-white group-hover:w-32 transition-all duration-200 shadow-[0_0_12px_rgba(255,255,255,0.45)]" />
          </button>
        </div>

        <AnimatePresence>
          {desktopNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -90 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -90 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <TheOneNavbar
                sections={navSections}
                activeSectionId={activeSection}
                activeSubId={activeSub}
                onSelect={handleSelectNav}
                user={user}
                rightActions={rightActions}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/75 backdrop-blur-xl px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileSubOpen(false);
              handleSelectNav(null, null);
            }}
            className="font-serif italic font-bold text-xl text-white"
          >
            The<span className="text-amber-400">One</span>
          </button>
          <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 shrink-0">
            {(user?.role || 'CEO').toUpperCase()}
          </span>
          {user?.name && (
            <span className="text-[11px] font-medium text-slate-300 truncate max-w-[120px]">
              {user.name}
            </span>
          )}
        </div>
        {rightActions}
      </header>

      {/* Isolated Below-Navbar Content Stage (never unmounts outer shell so navbar stays rock-steady) */}
      <main className="flex-1 w-full max-w-none px-3 sm:px-5 lg:px-7 py-5 sm:py-6 pb-32 md:pb-10 [overflow-anchor:none]">
        {!contentSection && (() => {
          const firstName = String(user?.name || 'there').trim().split(/\s+/)[0] || 'there';
          const welcomeText = `Welcome ${firstName}`;
          return (
            <div className="min-h-[72vh] flex flex-col items-center justify-center text-center select-none px-4">
              <motion.h1
                key={welcomeText}
                style={{ fontFamily: "'Google Sans', 'Plus Jakarta Sans', 'Inter', sans-serif" }}
                className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white flex flex-wrap justify-center"
                initial="hidden"
                animate="visible"
              >
                {welcomeText.split('').map((ch, idx) => (
                  <motion.span
                    key={`${ch}-${idx}`}
                    initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                    animate={{
                      opacity: [0, 1, 1, 0],
                      y: [12, 0, 0, -6],
                      filter: ['blur(4px)', 'blur(0px)', 'blur(0px)', 'blur(3px)']
                    }}
                    transition={{
                      duration: 3.4,
                      times: [0, 0.14, 0.84, 1],
                      delay: idx * 0.032,
                      repeat: Infinity,
                      repeatDelay: 0.45,
                      ease: [0.22, 1, 0.36, 1]
                    }}
                    className={idx >= 8 ? "text-amber-300" : "text-white"}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </motion.span>
                ))}
              </motion.h1>
            </div>
          );
        })()}
        {contentSection && (
          <div
            className={cn(
              "space-y-5 transition-[opacity,transform] duration-300 ease-in-out will-change-[opacity,transform]",
              isContentVisible
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-1 pointer-events-none"
            )}
          >
            <Suspense
              fallback={
                <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-2xl p-12 text-center text-xs text-white/50">
                  Loading workspace section...
                </div>
              }
            >
              {/* PULSE: DASHBOARD */}
              {visitedViews.has('pulse:dashboard') && (
                <div className={contentSection === 'pulse' && contentSub === 'dashboard' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    {isCEO ? (
                      <CEODashboardOverview
                        currentUser={user}
                        onOpenApprovals={() => setApprovalsOpen(true)}
                        onNavigateTab={handleLegacyNavigate}
                      />
                    ) : (
                      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl py-24 text-center text-sm font-medium text-white/60">
                        Under Construction
                      </div>
                    )}
                  </ErrorBoundary>
                </div>
              )}

              {/* PULSE: CALENDAR */}
              {visitedViews.has('pulse:calendar') && (
                <div className={contentSection === 'pulse' && contentSub === 'calendar' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <ActivityCalendarModule
                      onNavigateActivity={(ev) => {
                        handleSelectNav(ev.targetSection, ev.targetSub);
                        setTimeout(() => {
                          window.dispatchEvent(new CustomEvent('mg-focus-record', {
                            detail: {
                              section: ev.targetSection,
                              sub: ev.targetSub,
                              id: ev.recordId,
                              typeLabel: ev.typeLabel
                            }
                          }));
                        }, 360);
                      }}
                    />
                  </ErrorBoundary>
                </div>
              )}

              {/* PULSE: LETTERHEAD */}
              {visitedViews.has('pulse:letterhead') && (
                <div className={contentSection === 'pulse' && contentSub === 'letterhead' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <LetterheadModule currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}

              {/* FIELD: LOGS */}
              {visitedViews.has('field:logs') && (
                <div className={contentSection === 'field' && contentSub === 'logs' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <FieldVisitRegistry currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}

              {/* FIELD: FOLLOW-UPS */}
              {visitedViews.has('field:followups') && (
                <div className={contentSection === 'field' && contentSub === 'followups' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <FollowUpsPipelineModule currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}

              {/* FIELD: MASTER DB */}
              {visitedViews.has('field:schools') && (
                <div className={contentSection === 'field' && contentSub === 'schools' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <MasterSchoolsDirectoryModule currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}

              {/* SALES, PURCHASES, STOCK & REGULAR EXPENSES (Unified InvoicingModule without Refrens Suite sidebar) */}
              {hasVisitedInvoicing && (
                <div className={isInvoicingActive ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <InvoicingModule currentUser={user} externalTab={invoicingTab} hideSidebar={true} />
                  </ErrorBoundary>
                </div>
              )}

              {/* TEAM: USER DIRECTORY (Admin & CEO only) */}
              {canAccessUserDirectory && visitedViews.has('team:users') && (
                <div className={contentSection === 'team' && contentSub === 'users' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <UserManagementModule currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}

              {/* TEAM: LEADERBOARD */}
              {visitedViews.has('team:leaderboard') && (
                <div className={contentSection === 'team' && contentSub === 'leaderboard' ? 'block' : 'hidden'}>
                  <ErrorBoundary>
                    <CanvasserLeaderboard currentUser={user} />
                  </ErrorBoundary>
                </div>
              )}
              <ContentReadyNotifier
                viewKey={`${contentSection}:${contentSub}`}
                onReady={handleContentReady}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* Mobile-Only Fixed Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 w-full bg-[#09090b]/75 backdrop-blur-xl border-t border-white/10 pb-safe z-50 px-2 py-2 shadow-2xl">
        <div className="max-w-lg mx-auto flex flex-col gap-2.5">
          {/* Spawned Sub-Navbar Tab above Bottom Navbar with pointer to active section */}
          <AnimatePresence mode="wait">
            {mobileSubOpen && activeSection && (() => {
              const activeIdx = navSections.findIndex(s => s.id === activeSection);
              const activeSecObj = activeIdx >= 0 ? navSections[activeIdx] : null;
              if (!activeSecObj || !activeSecObj.subs?.length) return null;
              const pointerLeft = `${((activeIdx + 0.5) / navSections.length) * 100}%`;
              return (
                <motion.div
                  key={activeSecObj.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: 'easeInOut' }}
                  className="w-full z-50"
                >
                  <div className="relative bg-[#09090b]/85 backdrop-blur-xl border border-white/15 rounded-2xl p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.75)]">
                    <div className="flex items-center justify-around gap-1 overflow-x-auto no-scrollbar">
                      {activeSecObj.subs.map(sub => {
                        const isSubActive = activeSub === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectNav(activeSecObj.id, sub.id)}
                            className={cn(
                              "px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0 transition-colors",
                              isSubActive
                                ? "bg-amber-400/20 text-amber-300 border border-amber-400/40 font-bold"
                                : "text-white/65 hover:text-white font-medium"
                            )}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                    {/* Pointer triangle aligned to the clicked bottom section */}
                    <span
                      style={{ left: pointerLeft }}
                      className="absolute -bottom-[7px] -translate-x-1/2 w-3 h-3 rotate-45 bg-[#09090b]/90 border-r border-b border-white/15 pointer-events-none"
                    />
                  </div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
            {navSections.map(sec => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    if (isActive) {
                      setMobileSubOpen(prev => !prev);
                    } else {
                      handleSelectNav(sec.id, sec.subs[0]?.id);
                      setMobileSubOpen(true);
                    }
                  }}
                  className={cn(
                    "relative py-1.5 px-1 flex flex-col items-center gap-1 rounded-xl transition-colors text-center z-10",
                    isActive ? "text-amber-300 font-black" : "text-white/45 hover:text-white/80"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="ceoActiveBottomTab"
                      className="absolute inset-0 bg-amber-400/15 border border-amber-400/35 rounded-xl -z-10"
                      transition={{ type: "spring", stiffness: 450, damping: 35, mass: 0.5 }}
                    />
                  )}
                  <Icon className={cn("w-4 h-4 shrink-0 relative z-10", isActive && "scale-110")} />
                  <span className="text-[10px] font-bold tracking-tight truncate max-w-full relative z-10">
                    {sec.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
