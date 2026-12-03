import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShieldCheck, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Building2, 
  Users, 
  Percent, 
  X, 
  AlertCircle,
  ArrowRight,
  UserPlus,
  Shield,
  PauseCircle,
  PlayCircle,
  Trash2
} from 'lucide-react';
import { mockApi } from '../mockApi';

export default function PendingApprovalsDrawer({ isOpen, onClose, currentUser, onApprovalUpdated, onCountChange }) {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [drawerError, setDrawerError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      loadApprovals();
      setDrawerError(null);
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const formatBackendApproval = (r) => {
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
      requestedBy: r.requested_by_name ? `${r.requested_by_name}${r.requested_by_role ? ` (${r.requested_by_role})` : ''}` : 'Admin Executive',
      requestedAt: r.created_at || new Date().toISOString(),
      status: r.status || 'PENDING',
      details: data
    };
  };

  const loadApprovals = async () => {
    setLoading(true);
    try {
      let backendList = [];
      try {
        const res = await mockApi.getPendingApprovals();
        if (Array.isArray(res)) {
          backendList = res.map(formatBackendApproval);
        }
      } catch (err) {
        console.warn('Could not load backend approvals:', err);
      }

      const storedApprovals = JSON.parse(localStorage.getItem('mg_pending_approvals') || '[]');
      const localPending = Array.isArray(storedApprovals)
        ? storedApprovals.filter(a => a.status === 'PENDING' && !backendList.some(b => String(b.id) === String(a.id)))
        : [];

      const merged = [...backendList, ...localPending];
      setApprovals(merged);
      const count = merged.filter(a => a.status === 'PENDING').length;
      if (onCountChange) onCountChange(count);
    } catch (e) {
      console.error("Failed to load approvals", e);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessApproval = async (approvalId, action) => {
    setProcessingId(approvalId);
    setDrawerError(null);
    try {
      const targetReq = approvals.find(a => String(a.id) === String(approvalId));
      if (targetReq && targetReq._source === 'backend') {
        await mockApi.decideApproval(targetReq.id, action);
        const remaining = approvals.filter(a => String(a.id) !== String(approvalId));
        setApprovals(remaining);
        const count = remaining.filter(a => a.status === 'PENDING').length;
        if (onCountChange) onCountChange(count);
        if (onApprovalUpdated) onApprovalUpdated();
        return;
      }

      if (targetReq && action === 'APPROVE') {
        // Apply changes directly to live SQLite backend
        if (targetReq.type === 'USER_CREATION') {
          await mockApi.createUser({
            name: targetReq.details.name,
            username: targetReq.details.username,
            role: targetReq.details.role,
            roleTitle: targetReq.details.roleTitle,
            password: targetReq.details.password,
            initial_password: targetReq.details.password
          });
        } else if (targetReq.type === 'ROLE_CHANGE') {
          await mockApi.updateUserRole(targetReq.details.target_user_id, targetReq.details.requested_role);
        } else if (targetReq.type === 'USER_PAUSE') {
          await mockApi.pauseUser(targetReq.details.target_user_id);
        } else if (targetReq.type === 'USER_RESUME') {
          await mockApi.resumeUser(targetReq.details.target_user_id);
        } else if (targetReq.type === 'USER_DELETE') {
          await mockApi.deleteUser(targetReq.details.target_user_id);
        } else if (targetReq.type === 'SCHOOL_CREATION' || targetReq.type === 'SCHOOL_CREATE') {
          await mockApi.createMasterSchool(targetReq.details);
        } else if (targetReq.type === 'SCHOOL_EDIT') {
          await mockApi.updateMasterSchool(targetReq.details.target_school_id || targetReq.details.id, targetReq.details);
        } else if (targetReq.type === 'SCHOOL_DELETE') {
          await mockApi.deleteMasterSchool(targetReq.details.target_school_id || targetReq.details.id);
        }
      }

      const updated = approvals.map(a => {
        if (String(a.id) === String(approvalId)) {
          return {
            ...a,
            status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            resolvedAt: new Date().toISOString(),
            resolvedBy: currentUser?.name || 'CEO'
          };
        }
        return a;
      });
      localStorage.setItem('mg_pending_approvals', JSON.stringify(updated.filter(a => a._source !== 'backend')));
      setApprovals(updated);
      const count = updated.filter(a => a.status === 'PENDING').length;
      if (onCountChange) onCountChange(count);
      if (onApprovalUpdated) onApprovalUpdated();
    } catch (e) {
      setDrawerError("Failed to process approval: " + e.message);
    } finally {
      setProcessingId(null);
    }
  };

  if (!isOpen) return null;

  const pendingList = approvals.filter(a => a.status === 'PENDING');

  const drawerContent = (
    <div className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <motion.div 
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-lg bg-[#14151b] border-l border-white/10 h-full flex flex-col shadow-2xl text-white"
      >
        {/* Drawer Header */}
        <div className="p-5 bg-[#181922] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">CEO Governance & Approval Center</h2>
              <p className="text-[11px] text-gray-400">Review requests from Admin Executives & Operations</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List of Requests */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {drawerError && (
            <div className="p-3.5 bg-red-500/15 border border-red-500/30 rounded-2xl text-red-300 text-xs font-bold flex items-center justify-between gap-2.5 shadow-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{drawerError}</span>
              </div>
              <button onClick={() => setDrawerError(null)} className="text-red-400/60 hover:text-red-400 p-0.5">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-gray-300">Pending Review ({pendingList.length})</span>
            <span className="text-[10px] text-amber-400 uppercase font-semibold">Direct CEO Authority</span>
          </div>

          {loading ? (
            <p className="text-gray-500 text-center py-10 text-xs">Loading queue...</p>
          ) : pendingList.length === 0 ? (
            <div className="text-center py-16 p-6 bg-black/30 rounded-3xl border border-white/5 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-white">All Clear!</p>
              <p className="text-xs text-gray-400">No pending administrative approval requests.</p>
            </div>
          ) : (
            pendingList.map(req => (
              <div key={req.id} className="p-4 rounded-2xl bg-black/40 border border-white/10 shadow-lg space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-2">
                    {req.type === 'USER_CREATION' && <UserPlus className="w-4 h-4 text-emerald-400" />}
                    {req.type === 'ROLE_CHANGE' && <Shield className="w-4 h-4 text-purple-400" />}
                    {req.type === 'USER_PAUSE' && <PauseCircle className="w-4 h-4 text-amber-400" />}
                    {req.type === 'USER_RESUME' && <PlayCircle className="w-4 h-4 text-emerald-400" />}
                    {req.type === 'USER_DELETE' && <Trash2 className="w-4 h-4 text-rose-400" />}
                    {req.type === 'SCHOOL_CREATION' && <Building2 className="w-4 h-4 text-blue-400" />}
                    {req.type === 'SCHOOL_EDIT' && <Building2 className="w-4 h-4 text-amber-400" />}
                    {req.type === 'SCHOOL_DELETE' && <Trash2 className="w-4 h-4 text-rose-400" />}
                    {req.type === 'DISCOUNT_APPROVAL' && <Percent className="w-4 h-4 text-amber-400" />}
                    <span className="font-bold text-xs text-white leading-snug">{req.title}</span>
                  </div>
                  <span className="text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full font-mono shrink-0">
                    {req.id}
                  </span>
                </div>

                <div className="text-[11px] text-gray-400 space-y-1 bg-white/5 p-2.5 rounded-xl border border-white/5">
                  <p>Submitted by: <strong className="text-gray-200">{req.requestedBy}</strong></p>
                  <p className="text-[10px] text-gray-500 font-mono">Timestamp: {new Date(req.requestedAt).toLocaleString()}</p>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    disabled={processingId === req.id}
                    onClick={() => handleProcessApproval(req.id, 'APPROVE')}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve & Apply</span>
                  </button>
                  <button
                    disabled={processingId === req.id}
                    onClick={() => handleProcessApproval(req.id, 'REJECT')}
                    className="flex-1 py-2 bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );

  return createPortal(drawerContent, document.body);
}
