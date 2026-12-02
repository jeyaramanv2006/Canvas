import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText, Plus, Download, Save, Trash2, Search,
  Edit3, CheckCircle2, Copy, ArrowUpDown, ChevronDown, ChevronUp, History, X
} from 'lucide-react';
import { mockApi } from '../mockApi';
import AestheticDatePicker from './AestheticDatePicker';
import AestheticSelect from './AestheticSelect';
import ConfirmationModal from './ConfirmationModal';
import { cn } from '../lib/utils';
import { downloadLetterheadAsPdf } from '../lib/pdfExport';

const DEFAULT_FROM = {
  from_company: 'MURUGAN ENTERPRISES',
  from_address_line1: '36/4 Ambasamudram to Tenkasi main road',
  from_address_line2: 'Alwarkurichi ,627412',
  from_phone: '9025268869',
  from_email: 'muruganenterprises08@gmail.com'
};

export default function LetterheadModule({ currentUser }) {
  const [letterheads, setLetterheads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Archive search & sort
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [deletingTarget, setDeletingTarget] = useState(null);

  // Editor State
  const [editingId, setEditingId] = useState(null);
  const [showFromEditor, setShowFromEditor] = useState(false);

  const [form, setForm] = useState({
    ...DEFAULT_FROM,
    ref_no: '',
    letter_date: new Date().toISOString().slice(0, 10),
    to_school_id: '',
    to_name: '',
    to_address: '',
    subject: '',
    salutation: 'Respected Sir / Madam,',
    body: '',
    closing: 'Yours faithfully,',
    signatory_name: 'Sudhan M',
    signatory_title: 'For MURUGAN ENTERPRISES'
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadLetterheads = async () => {
    setLoading(true);
    try {
      const rows = await mockApi.getLetterheads();
      setLetterheads(Array.isArray(rows) ? rows : []);
    } catch {
      setLetterheads([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLetterheads();
  }, []);

  const filteredLetterheads = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = letterheads.filter(lh => {
      if (!q) return true;
      return (
        (lh.ref_no || '').toLowerCase().includes(q) ||
        (lh.to_name || '').toLowerCase().includes(q) ||
        (lh.subject || '').toLowerCase().includes(q) ||
        (lh.body || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.letter_date || a.created_at || 0) - new Date(b.letter_date || b.created_at || 0);
      if (sortBy === 'recipient_asc') return (a.to_name || '').localeCompare(b.to_name || '');
      if (sortBy === 'subject_asc') return (a.subject || '').localeCompare(b.subject || '');
      return new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0);
    });
  }, [letterheads, searchQuery, sortBy]);

  const handleNewLetterhead = () => {
    setEditingId(null);
    setForm({
      ...DEFAULT_FROM,
      ref_no: '',
      letter_date: new Date().toISOString().slice(0, 10),
      to_school_id: '',
      to_name: '',
      to_address: '',
      subject: '',
      salutation: 'Respected Sir / Madam,',
      body: '',
      closing: 'Yours faithfully,',
      signatory_name: currentUser?.name || 'Jeyaraman',
      signatory_title: 'For MURUGAN ENTERPRISES'
    });
  };

  const handleLoadLetterhead = (lh) => {
    setEditingId(lh.id);
    setForm({
      from_company: lh.from_company || DEFAULT_FROM.from_company,
      from_address_line1: lh.from_address_line1 || DEFAULT_FROM.from_address_line1,
      from_address_line2: lh.from_address_line2 || DEFAULT_FROM.from_address_line2,
      from_phone: lh.from_phone || DEFAULT_FROM.from_phone,
      from_email: lh.from_email || DEFAULT_FROM.from_email,
      ref_no: lh.ref_no || '',
      letter_date: lh.letter_date || new Date().toISOString().slice(0, 10),
      to_school_id: lh.to_school_id || '',
      to_name: lh.to_name || '',
      to_address: lh.to_address || '',
      subject: lh.subject || '',
      salutation: lh.salutation || 'Respected Sir / Madam,',
      body: lh.body || '',
      closing: lh.closing || 'Yours faithfully,',
      signatory_name: lh.signatory_name || 'Sudhan M',
      signatory_title: lh.signatory_title || 'For MURUGAN ENTERPRISES'
    });
    showToast(`Loaded ${lh.ref_no || 'Letterhead'} for editing`);
  };

  const handleDuplicateLetterhead = (lh) => {
    setEditingId(null);
    setForm({
      from_company: lh.from_company || DEFAULT_FROM.from_company,
      from_address_line1: lh.from_address_line1 || DEFAULT_FROM.from_address_line1,
      from_address_line2: lh.from_address_line2 || DEFAULT_FROM.from_address_line2,
      from_phone: lh.from_phone || DEFAULT_FROM.from_phone,
      from_email: lh.from_email || DEFAULT_FROM.from_email,
      ref_no: '',
      letter_date: new Date().toISOString().slice(0, 10),
      to_school_id: lh.to_school_id || '',
      to_name: lh.to_name || '',
      to_address: lh.to_address || '',
      subject: lh.subject || '',
      salutation: lh.salutation || 'Respected Sir / Madam,',
      body: lh.body || '',
      closing: lh.closing || 'Yours faithfully,',
      signatory_name: lh.signatory_name || 'Sudhan M',
      signatory_title: lh.signatory_title || 'For MURUGAN ENTERPRISES'
    });
    showToast('Duplicated into new letterhead draft');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let saved;
      if (editingId) {
        saved = await mockApi.updateLetterhead(editingId, form);
        showToast(`Updated letterhead ${saved.ref_no || ''}`);
      } else {
        saved = await mockApi.addLetterhead({ ...form, created_by: currentUser?.name || 'CEO' });
        setEditingId(saved.id);
        setForm(prev => ({ ...prev, ref_no: saved.ref_no || prev.ref_no }));
        showToast(`Saved letterhead ${saved.ref_no || ''}`);
      }
      await loadLetterheads();
    } catch (err) {
      showToast(err.message || 'Failed to save letterhead');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingTarget) return;
    try {
      await mockApi.deleteLetterhead(deletingTarget.id);
      if (editingId === deletingTarget.id) handleNewLetterhead();
      setDeletingTarget(null);
      await loadLetterheads();
      showToast('Letterhead deleted');
    } catch (err) {
      showToast(err.message || 'Failed to delete letterhead');
    }
  };

  const handleOpenAudit = async () => {
    setAuditOpen(true);
    setAuditLoading(true);
    try {
      const rows = await mockApi.getFinancialAuditLogs('letterhead');
      setAuditLogs(Array.isArray(rows) ? rows : []);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    const safeRef = (form.ref_no || 'Letterhead').replace(/[^a-zA-Z0-9-_]/g, '_');
    await downloadLetterheadAsPdf(form, formattedDate, `${safeRef}.pdf`);
  };

  const formattedDate = useMemo(() => {
    if (!form.letter_date) return '';
    try {
      const d = new Date(form.letter_date);
      if (isNaN(d.getTime())) return form.letter_date;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return form.letter_date;
    }
  }, [form.letter_date]);

  return (
    <div className="space-y-5 pb-10">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-extrabold shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
              Official Letterhead Studio
            </h2>
            <p className="text-xs text-white/50">
              Create, save &amp; export official Murugan Enterprises letterheads as PDF ({letterheads.length} saved)
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={handleNewLetterhead}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>New Letterhead</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : (editingId ? 'Update Letterhead' : 'Save Letterhead')}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAudit}
            className="px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Main Split Studio: Left Editor | Right Printable Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">

        {/* LEFT: EDITOR PANEL (5 cols) */}
        <div className="xl:col-span-5 bg-[#0c0d15] border border-white/15 rounded-3xl p-5 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
            <span className="text-xs font-black uppercase tracking-wider text-amber-400">
              {editingId ? `Editing ${form.ref_no || 'Letterhead'}` : 'Compose New Letterhead'}
            </span>
            <button
              type="button"
              onClick={() => setShowFromEditor(prev => !prev)}
              className="text-[11px] font-bold text-gray-300 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>{showFromEditor ? 'Hide From Address' : 'Edit From Address'}</span>
              {showFromEditor ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          {/* Collapsible Fixed From Address (Pre-filled from App) */}
          {showFromEditor && (
            <div className="bg-white/[0.03] border border-amber-400/25 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  From Address (Pre-filled)
                </span>
                <button
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, ...DEFAULT_FROM }))}
                  className="text-[10px] text-gray-400 hover:text-white underline cursor-pointer"
                >
                  Reset Default
                </button>
              </div>
              <input
                type="text"
                value={form.from_company}
                onChange={(e) => setForm(prev => ({ ...prev, from_company: e.target.value }))}
                placeholder="Company Name"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                value={form.from_address_line1}
                onChange={(e) => setForm(prev => ({ ...prev, from_address_line1: e.target.value }))}
                placeholder="Address Line 1"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                value={form.from_address_line2}
                onChange={(e) => setForm(prev => ({ ...prev, from_address_line2: e.target.value }))}
                placeholder="City & Pincode"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.from_phone}
                  onChange={(e) => setForm(prev => ({ ...prev, from_phone: e.target.value }))}
                  placeholder="Phone"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                />
                <input
                  type="email"
                  value={form.from_email}
                  onChange={(e) => setForm(prev => ({ ...prev, from_email: e.target.value }))}
                  placeholder="Email"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}

          {/* Date & Ref No */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Date</label>
              <AestheticDatePicker
                value={form.letter_date}
                onChange={(val) => setForm(prev => ({ ...prev, letter_date: val }))}
                placeholder="Select date..."
                allowClear={false}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Ref No (Optional)</label>
              <input
                type="text"
                value={form.ref_no}
                onChange={(e) => setForm(prev => ({ ...prev, ref_no: e.target.value }))}
                placeholder="Auto-assigned on save"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-gray-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* To Address */}
          <div className="space-y-2 pt-1 border-t border-white/10">
            <label className="block text-[11px] font-bold uppercase text-amber-300">
              To Address
            </label>

            <textarea
              rows={2}
              value={form.to_name}
              onChange={(e) => setForm(prev => ({ ...prev, to_name: e.target.value }))}
              placeholder="Recipient / Designation (e.g. The Principal, ABC Matriculation School)"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400 resize-y"
            />
            <textarea
              rows={2}
              value={form.to_address}
              onChange={(e) => setForm(prev => ({ ...prev, to_address: e.target.value }))}
              placeholder="Recipient Address (e.g. Tenkasi Main Road, Tirunelveli - 627001)"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400 resize-y"
            />
          </div>

          {/* Subject & Salutation */}
          <div className="space-y-3 pt-1 border-t border-white/10">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Subject</label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="e.g. Proposal for Institutional Uniform & Footwear Supply"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-semibold placeholder-gray-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Salutation</label>
              <input
                type="text"
                value={form.salutation}
                onChange={(e) => setForm(prev => ({ ...prev, salutation: e.target.value }))}
                placeholder="Respected Sir / Madam,"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Letter Body</label>
              <textarea
                rows={8}
                value={form.body}
                onChange={(e) => setForm(prev => ({ ...prev, body: e.target.value }))}
                placeholder="Type your official letter content here..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white leading-relaxed placeholder-gray-500 focus:outline-none focus:border-amber-400 resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Closing</label>
                <input
                  type="text"
                  value={form.closing}
                  onChange={(e) => setForm(prev => ({ ...prev, closing: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Signatory Name</label>
                <input
                  type="text"
                  value={form.signatory_name}
                  onChange={(e) => setForm(prev => ({ ...prev, signatory_name: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: LIVE PRINTABLE A4 LETTERHEAD PREVIEW (7 cols) */}
        <div className="xl:col-span-7 flex justify-center bg-[#0c0d15] border border-white/10 rounded-3xl p-4 sm:p-6 overflow-x-auto">
          <div
            id="printable-letterhead"
            className="w-full max-w-[794px] min-h-[1040px] bg-white text-[#111827] shadow-2xl px-12 py-11 flex flex-col justify-between"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            <div>
              {/* ── EXACT LETTERHEAD HEADER (Matching Attached Reference) ── */}
              <div className="relative flex items-center justify-center pb-5">
                <div className="text-center space-y-1 px-24">
                  <h1 className="text-[25px] font-bold tracking-[0.04em] text-black uppercase leading-tight">
                    {form.from_company || 'MURUGAN ENTERPRISES'}
                  </h1>
                  <div className="text-[13.5px] leading-[1.45] text-[#111827] font-normal">
                    <div>{form.from_address_line1}</div>
                    <div>{form.from_address_line2}</div>
                    <div>{form.from_phone}</div>
                    <div className="underline">{form.from_email}</div>
                  </div>
                </div>

                {/* Top-Right Circular Logo */}
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[124px] h-[124px] rounded-full bg-white flex items-center justify-center overflow-hidden">
                  <img
                    src="/assets/logo_printing_crop.png"
                    alt="Murugan Enterprises"
                    className="w-full h-full object-contain rounded-full"
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                </div>
              </div>

              {/* Solid Black Horizontal Divider Line */}
              <div className="border-t-[2.5px] border-black w-full mb-7" />

              {/* ── LETTER METADATA (Date & Ref No) ── */}
              <div className="flex items-center justify-between text-[14px] text-[#111827] mb-6" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                <div>
                  {form.ref_no && (
                    <span><strong>Ref:</strong> {form.ref_no}</span>
                  )}
                </div>
                <div>
                  <strong>Date:</strong> {formattedDate}
                </div>
              </div>

              {/* ── TO ADDRESS ── */}
              {(form.to_name || form.to_address) && (
                <div className="mb-6 text-[14.5px] leading-relaxed text-[#111827]" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                  <div className="font-bold mb-0.5">To,</div>
                  {form.to_name && (
                    <div className="font-semibold whitespace-pre-line">{form.to_name}</div>
                  )}
                  {form.to_address && (
                    <div className="whitespace-pre-line text-[#374151]">{form.to_address}</div>
                  )}
                </div>
              )}

              {/* ── SUBJECT ── */}
              {form.subject && (
                <div className="mb-5 text-[15.5px] text-black" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                  <strong>Sub: </strong>
                  <span className="underline underline-offset-2 font-semibold">{form.subject}</span>
                </div>
              )}

              {/* ── SALUTATION & BODY ── */}
              <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#111827]" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                {form.salutation && <p className="font-medium">{form.salutation}</p>}
                <div className="whitespace-pre-wrap min-h-[260px]">
                  {form.body || (
                    <span className="text-slate-300 italic">
                      Start typing in the editor on the left to compose your official letter...
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* ── SIGNATURE FOOTER ── */}
            <div className="pt-12 flex justify-end text-[14.5px] text-[#111827]" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
              <div className="text-right space-y-10 min-w-[220px]">
                <div>
                  <p className="text-[13px] font-bold text-[#111827] uppercase tracking-wide">
                    {form.signatory_title || 'For MURUGAN ENTERPRISES'}
                  </p>
                  <p className="text-[12.5px] font-semibold text-[#374151] mt-0.5">
                    Proprietor
                  </p>
                </div>
                <div className="space-y-1">
                  <p>{form.closing || 'Yours faithfully,'}</p>
                  <p className="font-bold text-black">{form.signatory_name || 'Sudhan M'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SAVED LETTERHEADS ARCHIVE */}
      <div className="bg-[#0c0d15]/95 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="text-xs text-white/60">
            Saved Letterheads Archive (<strong className="text-amber-400 font-mono">{filteredLetterheads.length}</strong>)
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, recipient, subject..."
                className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
              />
            </div>
            <div className="w-40">
              <AestheticSelect
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: 'newest', label: 'Sort: Newest' },
                  { value: 'oldest', label: 'Sort: Oldest' },
                  { value: 'recipient_asc', label: 'Sort: Recipient (A→Z)' },
                  { value: 'subject_asc', label: 'Sort: Subject (A→Z)' }
                ]}
                icon={ArrowUpDown}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-1.5 text-xs text-amber-300"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-gray-400">Loading saved letterheads...</div>
        ) : filteredLetterheads.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">
            No saved letterheads yet. Compose one above and click <strong>Save Letterhead</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLetterheads.map(lh => (
              <div
                key={lh.id}
                onClick={() => handleLoadLetterhead(lh)}
                className={cn(
                  "p-4 rounded-2xl border transition cursor-pointer space-y-2",
                  editingId === lh.id
                    ? "bg-amber-400/10 border-amber-400/40"
                    : "bg-white/[0.02] border-white/10 hover:border-white/25"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-amber-300">{lh.ref_no || lh.id}</span>
                  <span className="text-[10px] font-mono text-gray-400">{lh.letter_date}</span>
                </div>
                <div className="text-xs font-bold text-white truncate">
                  {lh.subject || 'Untitled Letterhead'}
                </div>
                <div className="text-[11px] text-gray-400 truncate">
                  To: {lh.to_name ? lh.to_name.replace(/\n/g, ' ') : 'Unspecified Recipient'}
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => handleLoadLetterhead(lh)}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-gray-300 hover:text-white cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateLetterhead(lh)}
                    className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-300 cursor-pointer"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTarget(lh)}
                    className="p-1 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={!!deletingTarget}
        title="Delete Letterhead"
        message={deletingTarget ? `Delete "${deletingTarget.subject || deletingTarget.ref_no}" permanently?` : ''}
        confirmText="Delete"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingTarget(null)}
      />

      {auditOpen && createPortal(
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 ui-backdrop-enter"
          onClick={() => setAuditOpen(false)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl ui-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Letterhead Audit Trail</h3>
                  <p className="text-xs text-gray-400">Tracks who created, edited, or deleted letterheads and when</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto rounded-2xl border border-white/10 mt-4 custom-scrollbar">
              {auditLoading ? (
                <div className="py-12 text-center text-xs text-gray-400">Loading audit logs...</div>
              ) : auditLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">No letterhead audit events recorded yet.</div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#141622] border-b border-white/10 text-[10px] uppercase tracking-wider text-gray-400">
                    <tr>
                      <th className="py-2.5 px-3">When</th>
                      <th className="py-2.5 px-3">Who</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Letterhead</th>
                      <th className="py-2.5 px-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {auditLogs.map(log => (
                      <tr key={log.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-mono text-gray-300 whitespace-nowrap">
                          {log.created_at ? new Date(log.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-white">{log.actor_name || 'System'}</div>
                          {log.actor_role && <div className="text-[9px] uppercase text-gray-500">{log.actor_role}</div>}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            log.action === 'CREATE' ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" :
                            log.action === 'DELETE' ? "bg-rose-500/15 text-rose-300 border-rose-500/30" :
                            "bg-amber-500/15 text-amber-300 border-amber-500/30"
                          )}>
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-amber-300 whitespace-nowrap">{log.entity_id}</td>
                        <td className="py-2.5 px-3 text-gray-300">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-[99999] bg-[#0c0d15] border border-amber-400/60 text-white text-xs px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
