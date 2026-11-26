import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Building2, MapPin, User, Phone, Users, Calendar, CheckCircle2, Trash2, History, FileText, Camera, Image, AlertCircle, Loader2, Eye } from 'lucide-react';
import { mockApi } from '../mockApi';
import { cn } from '../lib/utils';
import { compressImage } from '../lib/imageUtils';
import EditHistoryModal from './EditHistoryModal';
import CompanyProductSelector from './CompanyProductSelector';
import AestheticDatePicker from './AestheticDatePicker';
import AestheticSelect from './AestheticSelect';

const DEFAULT_PRODUCTS = ["Socks", "Belts", "Ties", "Shoes", "Uniforms", "Bags", "Track Pants"];
const INTEREST_LEVELS = [
  { label: 'Hot', color: 'bg-red-500 text-white', border: 'border-red-500' },
  { label: 'Warm', color: 'bg-orange-500 text-white', border: 'border-orange-500' },
  { label: 'Cold', color: 'bg-blue-500 text-white', border: 'border-blue-500' },
  { label: 'Not Interested', color: 'bg-gray-500 text-white', border: 'border-gray-500' }
];

const CANVASSER_STATUSES = ["Open", "Sample Sent", "Not Interested"];
const MANAGER_STATUSES = ["Open", "Sample Sent", "Quote Given", "Won", "Lost", "Not Interested"];

export default function EditVisitModal({ isOpen, onClose, visit, onSave, onDelete, isManager = false }) {
  const [formData, setFormData] = useState(null);
  const [availableProducts, setAvailableProducts] = useState(DEFAULT_PRODUCTS);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    mockApi.getProducts().then(prods => {
      if (prods && prods.length > 0) {
        setAvailableProducts(prods.map(p => p.name));
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (visit) {
      setFormData({
        ...visit,
        product_interests: Array.isArray(visit.product_interests) ? [...visit.product_interests] : [],
        product_specifications: visit.product_specifications || '',
        attachments: Array.isArray(visit.attachments) ? [...visit.attachments] : [],
        follow_up_date: visit.follow_up_date || ''
      });
      setConfirmDelete(false);
      setModalError(null);
    }
  }, [visit]);

  if (!isOpen || !formData) return null;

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
            schoolName: formData.school_name || 'visit',
            visitId: visit?.id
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

  const handleProductToggle = (product) => {
    setFormData(prev => {
      const exists = prev.product_interests.includes(product);
      return {
        ...prev,
        product_interests: exists 
          ? prev.product_interests.filter(p => p !== product)
          : [...prev.product_interests, product]
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError(null);

    if (!formData.school_name || !formData.school_name.trim()) {
      setModalError("Please provide the School Name before saving.");
      return;
    }
    if (!formData.district || !formData.district.trim()) {
      setModalError("Please select or enter the District.");
      return;
    }

    setSaving(true);
    try {
      await onSave(formData.id, formData);
      onClose();
    } catch (err) {
      setModalError(err.message || "Failed to update visit. Please check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    setModalError(null);
    try {
      await onDelete(formData.id);
      onClose();
    } catch (err) {
      setModalError("Failed to delete visit: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const modalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-[#0c0d15]/95 border border-white/[0.12] rounded-3xl w-full max-w-2xl md:max-w-4xl lg:max-w-5xl md:h-[680px] md:max-h-[86vh] flex flex-col shadow-2xl overflow-hidden my-auto backdrop-blur-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 sm:p-6 border-b border-white/[0.08] bg-black/40">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/30">
                  {isManager ? 'Executive Control' : 'Field Record Edit'}
                </span>
                {formData.is_from_master_db ? (
                  <span className="text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm">
                    🏛️ Master DB School
                  </span>
                ) : (
                  <span className="text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm">
                    🆕 Unlisted / Custom
                  </span>
                )}
                {formData.canvasser_name && (
                  <span className="text-xs text-white/50">by {formData.canvasser_name}</span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white mt-1.5 tracking-tight">{formData.school_name || 'Edit School Visit'}</h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/[0.05] hover:bg-white/10 text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-white/10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
              {/* Left Column: Core Institutional & Deal Info */}
              <div className="space-y-5">
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider">Institution Details</h3>
                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-3.5 w-5 h-5 text-white/40" />
                    <input
                      required
                      placeholder="Institution Name"
                      value={formData.school_name || ''}
                      onChange={e => setFormData({ ...formData, school_name: e.target.value })}
                      className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-11 pr-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <MapPin className="absolute left-3.5 top-3.5 w-5 h-5 text-white/40" />
                      <input
                        required
                        placeholder="District"
                        value={formData.district || ''}
                        onChange={e => setFormData({ ...formData, district: e.target.value })}
                        className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-11 pr-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner text-sm"
                      />
                    </div>
                    <AestheticSelect
                      value={formData.institution_type || 'School'}
                      onChange={val => setFormData({ ...formData, institution_type: val })}
                      options={[
                        { value: 'School', label: 'School' },
                        { value: 'College', label: 'College' },
                        { value: 'Distributor', label: 'Distributor' },
                        { value: 'Trust/Group', label: 'Trust / Group' }
                      ]}
                      size="md"
                      buttonClassName="bg-black/40 border-white/[0.08] hover:border-white/20 py-3 px-4 rounded-2xl text-sm"
                    />
                  </div>
                </div>

                {/* Contact Details */}
                <div className="space-y-4 pt-4 border-t border-white/[0.08]">
                  <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider">Contact &amp; Scale</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 w-5 h-5 text-white/40" />
                      <input
                        required
                        placeholder="Contact Person"
                        value={formData.contact_person || ''}
                        onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                        className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-11 pr-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner text-sm"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 w-5 h-5 text-white/40" />
                      <input
                        required
                        type="tel"
                        placeholder="Phone"
                        value={formData.phone || ''}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                        className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-11 pr-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner text-sm"
                      />
                    </div>
                  </div>

                  <div className="relative">
                    <Users className="absolute left-3.5 top-3.5 w-5 h-5 text-white/40" />
                    <input
                      type="number"
                      placeholder="Estimated Student Strength"
                      value={formData.student_strength || ''}
                      onChange={e => setFormData({ ...formData, student_strength: Number(e.target.value) || '' })}
                      className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl pl-11 pr-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all shadow-inner text-sm"
                    />
                  </div>
                </div>

                {/* Pipeline Stages */}
                <div className="space-y-4 pt-4 border-t border-white/[0.08]">
                  <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider">Pipeline &amp; Deal Status</h3>
                  
                  <div>
                    <label className="text-xs text-white/60 block mb-2 font-medium">Interest Level</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {INTEREST_LEVELS.map(level => {
                        const isSelected = formData.interest_level === level.label;
                        return (
                          <button
                            type="button"
                            key={level.label}
                            onClick={() => setFormData({ ...formData, interest_level: level.label })}
                            className={cn(
                              "py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                              isSelected 
                                ? `${level.color} ${level.border} shadow-lg` 
                                : "bg-black/30 text-white/50 border-white/[0.08] hover:border-white/20 hover:text-white"
                            )}
                          >
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {level.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs text-white/60 font-medium">Outcome Status</label>
                      {!isManager && (
                        <span className="text-[10px] text-white/40 font-semibold">Quotes &amp; orders are processed by Admin</span>
                      )}
                    </div>
                    <div className={cn(
                      "grid gap-2",
                      isManager ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3"
                    )}>
                      {(isManager ? MANAGER_STATUSES : CANVASSER_STATUSES).map(status => {
                        const isSelected = formData.outcome_status === status;
                        return (
                          <button
                            type="button"
                            key={status}
                            onClick={() => setFormData({ ...formData, outcome_status: status })}
                            className={cn(
                              "py-2.5 px-2 rounded-2xl border text-xs font-bold transition-all text-center cursor-pointer shadow-sm",
                              isSelected
                                ? status === 'Won' 
                                  ? "bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-500/20 font-black"
                                  : status === 'Lost'
                                  ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-500/20 font-black"
                                  : status === 'Sample Sent'
                                  ? "bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-500/20 font-black"
                                  : "bg-gradient-to-r from-amber-400 to-amber-300 text-black border-amber-300 shadow-lg shadow-amber-400/20 font-black"
                                : "bg-black/30 text-white/50 border-white/[0.08] hover:border-white/20 hover:text-white"
                            )}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Follow-up & Notes */}
                <div className="space-y-4 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider">Next Action Follow-up</h3>
                    {formData.follow_up_date && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, follow_up_date: '' })}
                        className="text-xs text-amber-400 hover:underline cursor-pointer"
                      >
                        Clear Follow-up Date
                      </button>
                    )}
                  </div>
                  <AestheticDatePicker
                    value={formData.follow_up_date || ''}
                    onChange={val => setFormData({ ...formData, follow_up_date: val })}
                    placeholder="Select scheduled follow-up date..."
                  />

                  <textarea
                    placeholder="Notes / Detailed school requirements / Sample feedback"
                    value={formData.notes || ''}
                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-amber-400/20 h-24 resize-none text-xs sm:text-sm placeholder:text-white/30 transition-all shadow-inner"
                  />

                  {/* In-Modal Error Alert Banner */}
                  {modalError && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-2.5 text-red-400 text-xs shadow-lg backdrop-blur-md"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                      <div className="flex-1 font-medium leading-relaxed">{modalError}</div>
                      <button 
                        type="button" 
                        onClick={() => setModalError(null)} 
                        className="text-red-400/60 hover:text-red-400 transition-colors p-0.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  )}
                </div>
              </div>

              {/* Right Column: Products, Specifications & Photos */}
              <div className="space-y-5">
                {/* Products & Interest */}
                <div className="space-y-4">
                  <CompanyProductSelector 
                    selectedProducts={formData.product_interests || []}
                    onToggleProduct={handleProductToggle}
                  />
                </div>

                {/* Product Specifications */}
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-amber-400" />
                      Product Specifications &amp; Requirements
                    </h3>
                    <span className="text-[10px] text-white/40">Principal's specs</span>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Type specific material/design requirements (e.g. 100% combed cotton, 220 GSM uniform fabric, school crest on belts)..."
                    value={formData.product_specifications || ''}
                    onChange={e => setFormData({ ...formData, product_specifications: e.target.value })}
                    className="w-full bg-black/40 border border-white/[0.08] hover:border-white/20 focus:border-amber-400/80 rounded-2xl p-3.5 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/20 text-xs sm:text-sm resize-none transition-all shadow-inner"
                  />
                </div>

                {/* Reference Photos & Sample Images */}
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-amber-400" />
                      Sample Photos &amp; Reference Images
                    </h3>
                    <span className="text-xs text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 font-bold">{formData.attachments?.length || 0} attached</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer px-4 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-dashed border-white/20 hover:border-amber-400/60 rounded-xl text-xs font-bold text-white/80 hover:text-white flex items-center gap-2 transition-all">
                      <Image className="w-4 h-4 text-amber-400" />
                      <span>+ Attach Photo</span>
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
                    <span className="text-xs text-white/40">Upload sample reference photos</span>
                  </div>

                  {formData.attachments && formData.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {formData.attachments.map(att => (
                        <div key={att.id} className="relative group w-20 h-20 rounded-2xl overflow-hidden border border-white/20 bg-black shadow-md">
                          <img 
                            src={att.url} 
                            alt={att.name} 
                            onClick={() => setPreviewImage(att.url)}
                            className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform" 
                            title="Click to view full photo"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(att.id)}
                            className="absolute top-1.5 right-1.5 p-1 bg-black/80 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer z-10"
                            title="Remove"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>

          {/* Footer Actions */}
          <div className="p-4 sm:p-5 border-t border-white/[0.08] bg-black/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                className={cn(
                  "px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer",
                  confirmDelete 
                    ? "bg-red-600 text-white hover:bg-red-700 animate-pulse shadow-lg shadow-red-600/30" 
                    : "bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20"
                )}
              >
                <Trash2 className="w-4 h-4" />
                {confirmDelete ? "Confirm Delete" : "Delete"}
              </button>

              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-amber-400 hover:text-amber-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <History className="w-4 h-4" />
                <span>Audit Trail ({formData.edit_history?.length || 0})</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-white/70 hover:text-white hover:bg-white/[0.05] font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || deleting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-amber-200 text-black font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-amber-400/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </motion.div>

        {/* Audit History Timeline Modal */}
        <EditHistoryModal
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
          visit={formData}
        />

        {/* Image Lightbox Modal */}
        {previewImage && (
          <div 
            className="fixed inset-0 z-[100000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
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
          </div>
        )}
      </div>
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
}
