import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  Plus,
  Trash2,
  Eye,
  Edit2,
  Edit3,
  Sparkles,
  CheckCircle2,
  Building2,
  Calendar,
  FileText,
  DollarSign,
  Layers,
  ArrowRight,
  Search,
  Check,
  AlertCircle,
  Receipt,
  CreditCard,
  UserCheck,
  Percent,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  ArrowUpDown
} from 'lucide-react';
import { mockApi } from '../mockApi';
import { cn } from '../lib/utils';
import { searchMasterSchoolsLocal } from '../data/masterSchools';
import AestheticSelect from './AestheticSelect';
import AestheticDatePicker from './AestheticDatePicker';

// ── Indian Number to Words Helper ─────────────────────────────────────────────
function numberToWordsIndian(num) {
  const n = Math.round(Number(num) || 0);
  if (n <= 0) return 'Zero Rupees Only';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(val) {
    if (val < 20) return ones[val];
    const unit = val % 10;
    return tens[Math.floor(val / 10)] + (unit ? ' ' + ones[unit] : '');
  }

  function convertThreeDigits(val) {
    const hundred = Math.floor(val / 100);
    const rest = val % 100;
    let res = '';
    if (hundred > 0) res += ones[hundred] + ' Hundred';
    if (rest > 0) res += (res ? ' ' : '') + convertTwoDigits(rest);
    return res;
  }

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const remainder = n % 1000;

  const parts = [];
  if (crore > 0) parts.push(convertThreeDigits(crore) + ' Crore');
  if (lakh > 0) parts.push(convertTwoDigits(lakh) + ' Lakh');
  if (thousand > 0) parts.push(convertTwoDigits(thousand) + ' Thousand');
  if (remainder > 0) parts.push(convertThreeDigits(remainder));

  return (parts.join(' ') + ' Rupees Only').trim();
}

export default function InvoiceDocumentModal({
  isOpen,
  onClose,
  documentData,
  initialData,
  visitData,
  type = "invoice", // "invoice" | "quote" | "quotation" | "Tax Invoice" | "Proforma Invoice" | "Quotation"
  mode = "view", // "view" | "create" | "edit"
  currentUser,
  onSaveSuccess,
  onOpenPaymentModal
}) {
  const printRef = useRef(null);
  const schoolDropdownRef = useRef(null);
  const data = initialData || documentData || visitData;

  // Document Type State (Allow user to toggle or verify)
  const initialNormalized = String(type || '').trim().toLowerCase();
  const initialCategory = initialNormalized.includes('quote') ? 'quote' :
    initialNormalized.includes('proforma') ? 'proforma' : 'invoice';

  const [docCategory, setDocCategory] = useState(initialCategory); // 'quote' | 'proforma' | 'invoice'
  const isQuoteType = docCategory === 'quote';
  const isProformaType = docCategory === 'proforma';
  const isInvoiceType = docCategory === 'invoice';

  // Form State
  const [formMode, setFormMode] = useState(mode);
  const [previewTab, setPreviewTab] = useState(mode === 'view');
  const [saving, setSaving] = useState(false);
  const [docError, setDocError] = useState(null);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);

  // Document Type Header & Subtitle
  const [docTypeTitle, setDocTypeTitle] = useState(isQuoteType ? "Quotation" : (isProformaType ? "Proforma Invoice" : "Tax Invoice"));
  const [docSubtitle, setDocSubtitle] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Form fields
  const [docNumber, setDocNumber] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [docDate, setDocDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [extraCharges, setExtraCharges] = useState('');
  const [deliveryCharges, setDeliveryCharges] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [useGroups, setUseGroups] = useState(false);
  const [inventorySuggestions, setInventorySuggestions] = useState([]);
  const [activeItemSuggestIdx, setActiveItemSuggestIdx] = useState(null);
  const [showSizeColumn, setShowSizeColumn] = useState(false);
  const [supplyTypeOverride, setSupplyTypeOverride] = useState(null); // null = auto from district, 'intra' | 'inter'

  // Canvasser Attribution (Credited on Leaderboard)
  const [canvasserId, setCanvasserId] = useState('');
  const [canvasserName, setCanvasserName] = useState('');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Status, Payment Details & Tags (Column Parity for Quotes, Proforma, Invoices)
  const [docStatus, setDocStatus] = useState('Sent');
  const [docPaymentStatus, setDocPaymentStatus] = useState('Unpaid');
  const [docPaidAmount, setDocPaidAmount] = useState('');
  const [docTags, setDocTags] = useState([]);
  const [newTagInput, setNewTagInput] = useState('');

  // Dynamic Line Items
  const [items, setItems] = useState([]);

  // Fetch available users/canvassers on modal open
  useEffect(() => {
    if (isOpen) {
      setLoadingUsers(true);
      mockApi.getUsers()
        .then(res => {
          const list = Array.isArray(res) ? res : (res?.users || []);
          setAvailableUsers(list);
        })
        .catch(err => console.warn('Could not load users for canvasser attribution:', err))
        .finally(() => setLoadingUsers(false));
    }
  }, [isOpen]);

  // Outside click listener for school autocomplete dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (schoolDropdownRef.current && !schoolDropdownRef.current.contains(event.target)) {
        setShowSchoolDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter master schools matching typed school name
  const matchingSchools = useMemo(() => {
    if (!schoolName || schoolName.trim().length < 2) return [];
    return searchMasterSchoolsLocal(schoolName, 'all', 10);
  }, [schoolName]);

  const handleSelectMasterSchool = (school) => {
    setSchoolName(school.school_name || '');
    if (school.address || school.area || school.block_or_cluster) {
      setAddress(school.address || [school.area, school.block_or_cluster].filter(Boolean).join(', '));
    }
    if (school.district) {
      setDistrict(`${school.district}, Tamil Nadu, India`);
    }
    if (school.contact_person || school.principal_name) {
      setContactPerson(school.contact_person || school.principal_name || '');
    }
    if (school.phone || school.contact_number) {
      setPhone(school.phone || school.contact_number || '');
    }
    setShowSchoolDropdown(false);
  };

  // Helper date formatter for HTML date input (YYYY-MM-DD)
  const formatForDateInput = (val) => {
    if (!val) return '';
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
      // Handle "dec 08, 2026" or "Nov 08, 2026" or "Oct 24, 2026"
      try {
        const parsed = new Date(trimmed);
        if (!isNaN(parsed.getTime())) {
          return parsed.toISOString().split('T')[0];
        }
      } catch {}
      return '';
    }
    try {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().split('T')[0];
      }
    } catch {}
    return '';
  };

  // Helper date formatter for display / print
  const formatDisplayDate = (d) => {
    if (!d) return '';
    try {
      const parsed = new Date(d);
      if (isNaN(parsed.getTime())) return d;
      return parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    } catch {
      return d;
    }
  };

  // Initialize Modal Values
  const dataId = data?.id;
  const initialDataRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      mockApi.getInventoryItems().then(res => {
        if (Array.isArray(res)) setInventorySuggestions(res);
      }).catch(() => {});
      const isView = mode === 'view' && !!data;
      setFormMode(isView ? 'view' : (mode || 'create'));
      setPreviewTab(isView);

      const resolvedCategory = initialNormalized.includes('quote') ? 'quote' :
        initialNormalized.includes('proforma') ? 'proforma' : 'invoice';
      setDocCategory(resolvedCategory);

      const titleDefault = resolvedCategory === 'quote' ? "Quotation" : (resolvedCategory === 'proforma' ? "Proforma Invoice" : "Tax Invoice");
      setDocTypeTitle(data?.doc_type || titleDefault);

      if (data) {
        setDocNumber(data.invoice_number || data.quotation_number || data.proforma_number || data.id || '');
        setSchoolName(data.school_name || '');
        setAddress(data.address || data.area || '');
        setDistrict(data.district || 'Tamil Nadu, India');
        setContactPerson(data.contact_person || '');
        setPhone(data.phone || '');
        setDocDate(formatForDateInput(data.date || data.invoice_date || data.quotation_date || data.created_at || new Date()));
        
        const rawDueDate = data.due_date || data.valid_until;
        const parsedDueDate = formatForDateInput(rawDueDate || new Date(Date.now() + 86400000 * 15));
        setDueDate(parsedDueDate);

        setExtraCharges(data.extra_charges !== undefined && data.extra_charges !== null && data.extra_charges !== 0 ? String(data.extra_charges) : '');
        setDeliveryCharges(data.delivery_charges !== undefined && data.delivery_charges !== null && data.delivery_charges !== 0 ? String(data.delivery_charges) : '');
        setDiscountAmount(data.discount_amount !== undefined && data.discount_amount !== null && data.discount_amount !== 0 ? String(data.discount_amount) : '');

        // Canvasser attribution
        if (data.canvasser_name === 'Refrens Import' || Number(data.canvasser_id) === 99) {
          setCanvasserId('99');
          setCanvasserName('Refrens Import');
        } else {
          setCanvasserId(String(data.canvasser_id || currentUser?.id || '99'));
          setCanvasserName(data.canvasser_name || currentUser?.name || 'Refrens Import');
        }

        // Status, Payment & Tags
        let initialStatus = data.status || (resolvedCategory === 'quote' ? 'Sent' : resolvedCategory === 'proforma' ? 'Sent' : 'Draft');
        // Prevent showing 'Overdue' if due date is in the future
        if (initialStatus === 'Overdue' && parsedDueDate) {
          const dueTime = new Date(parsedDueDate).getTime();
          const todayStart = new Date().setHours(0, 0, 0, 0);
          if (dueTime >= todayStart) {
            initialStatus = resolvedCategory === 'quote' ? 'Sent' : resolvedCategory === 'proforma' ? 'Sent' : 'Draft';
          }
        }
        setDocStatus(initialStatus);
        setDocPaymentStatus(data.payment_status || (Number(data.paid_amount) >= Number(data.grand_total) ? 'Paid' : Number(data.paid_amount) > 0 ? 'Part Paid' : 'Unpaid'));
        setDocPaidAmount(data.paid_amount !== undefined && data.paid_amount !== null && Number(data.paid_amount) !== 0 ? String(data.paid_amount) : '');
        setDocTags(Array.isArray(data.tags) ? data.tags : (typeof data.tags === 'string' ? JSON.parse(data.tags || '[]') : []));

        // Normalizing items
        if (data.items && Array.isArray(data.items) && data.items.length > 0) {
          const normalizedItems = data.items.map(i => ({
            name: i.name || i.item_name || i.product || (i.description ? `${i.product ? i.product + ' ' : ''}${i.description}` : 'Custom Product'),
            size: i.size || i['items.SIZE'] || i['items.Size'] || '-',
            hsn: i.hsn || i.hsn_code || '',
            gst_rate: [0, 5, 12, 18, 28].includes(Number(i.gst_rate)) ? Number(i.gst_rate) : 5,
            quantity: i.quantity !== undefined && i.quantity !== null && Number(i.quantity) !== 0 ? String(i.quantity) : (i.qty !== undefined && i.qty !== null && Number(i.qty) !== 0 ? String(i.qty) : ''),
            unit: i.unit || 'prs',
            unit_rate: i.unit_rate !== undefined && i.unit_rate !== null && Number(i.unit_rate) !== 0 ? String(i.unit_rate) : (i.rate !== undefined && i.rate !== null && Number(i.rate) !== 0 ? String(i.rate) : ''),
            group_name: i.group_name || '',
            inventory_id: i.inventory_id || ''
          }));
          setItems(normalizedItems);
          setUseGroups(normalizedItems.some(it => it.group_name && it.group_name.trim() !== ''));
          setShowSizeColumn(normalizedItems.some(it => it.size && it.size.trim() !== '' && it.size.trim() !== '-'));
        } else if (data.product_interests) {
          const interests = typeof data.product_interests === 'string'
            ? data.product_interests.split(',').map(s => s.trim())
            : Array.isArray(data.product_interests) ? data.product_interests : [];

          if (interests.length > 0) {
            setItems(interests.map(item => ({
              name: item,
              size: '-',
              hsn: '',
              gst_rate: 5,
              quantity: Number(data.student_strength) > 0 ? String(data.student_strength) : '',
              unit: item.toLowerCase().includes('shoe') ? 'box' : 'prs',
              unit_rate: '',
              group_name: ''
            })));
          } else {
            setItems([{ name: 'Custom Product Item', size: '-', hsn: '', gst_rate: 5, quantity: '', unit: 'prs', unit_rate: '', group_name: '' }]);
          }
          setUseGroups(false);
        } else {
          setItems([
            { name: '', size: '-', hsn: '', gst_rate: 5, quantity: '', unit: 'prs', unit_rate: '', group_name: '' }
          ]);
          setUseGroups(false);
        }
      } else {
        // Brand new document
        setDocNumber('');
        setSchoolName('');
        setAddress('');
        setDistrict('Tamil Nadu, India');
        setContactPerson('');
        setPhone('');
        setDocDate(formatForDateInput(new Date()));
        setDueDate(formatForDateInput(new Date(Date.now() + 86400000 * 15)));
        setExtraCharges('');
        setDeliveryCharges('');
        setDiscountAmount('');
        setCanvasserId(String(currentUser?.id || 1));
        setCanvasserName(currentUser?.name || 'Gokul');
        setDocStatus(resolvedCategory === 'quote' ? 'Sent' : resolvedCategory === 'proforma' ? 'Sent' : 'Draft');
        setDocPaymentStatus('Unpaid');
        setDocPaidAmount('');
        setDocTags([]);
        setUseGroups(false);
        setItems([
          { name: '', size: '-', hsn: '', gst_rate: 5, quantity: '', unit: 'prs', unit_rate: '', group_name: '' }
        ]);
      }
    }
  }, [isOpen, dataId, mode, type, initialNormalized]);

  if (!isOpen) return null;

  // Exact Indian Currency Formatter with ₹ symbol and 2 decimals
  const formatINR = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const round2 = (val) => Math.round(((Number(val) || 0) + Number.EPSILON) * 100) / 100;
  const VALID_GST_SLABS = [0, 0.25, 3, 5, 12, 18, 28];

  // Intra-state (Tamil Nadu - 33) vs Inter-state (IGST)
  const isInterState = useMemo(() => {
    if (supplyTypeOverride === 'inter') return true;
    if (supplyTypeOverride === 'intra') return false;
    if (!district || !district.trim()) return false;
    return !/tamil\s*nadu|\btn\b|\b33\b/i.test(district);
  }, [district, supplyTypeOverride]);

  // Item Calculations (Phase 1 & 2: Sanitize, Validate, & Independent round2 per row)
  const calculatedItems = items.map(item => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.unit_rate) || 0);
    const amount = round2(qty * rate);
    const rawGst = Number(item.gst_rate);
    const gstRate = VALID_GST_SLABS.includes(rawGst) ? rawGst : 5;
    const cgst = isInterState ? 0 : round2((amount * (gstRate / 2)) / 100);
    const sgst = isInterState ? 0 : round2((amount * (gstRate / 2)) / 100);
    const igst = isInterState ? round2((amount * gstRate) / 100) : 0;
    const total = round2(amount + cgst + sgst + igst);
    return {
      ...item,
      quantity: qty,
      unit_rate: rate,
      gst_rate: gstRate,
      amount,
      cgst,
      sgst,
      igst,
      total
    };
  });

  const subtotal = round2(calculatedItems.reduce((sum, item) => sum + item.amount, 0));
  const parsedDiscount = Math.min(Math.max(0, Number(discountAmount) || 0), subtotal);
  const parsedExtra = Math.max(0, Number(extraCharges) || 0);
  const parsedDelivery = Math.max(0, Number(deliveryCharges) || 0);

  // Phase 3: Invoice-Level Adjustments (GST calculated after Discount & Extra/Delivery Charges)
  const taxableAmount = round2(Math.max(0, subtotal - parsedDiscount + parsedExtra + parsedDelivery));
  const additionalCharges = round2(parsedExtra + parsedDelivery);

  // Allocate invoice-level discount proportionally across items before computing rounded CGST/SGST/IGST
  let remainingDiscount = parsedDiscount;
  const netItemTaxes = calculatedItems.map((item, idx) => {
    let allocatedDiscount = 0;
    if (parsedDiscount > 0 && subtotal > 0) {
      allocatedDiscount = idx === calculatedItems.length - 1
        ? round2(remainingDiscount)
        : round2((parsedDiscount * item.amount) / subtotal);
      allocatedDiscount = Math.min(allocatedDiscount, item.amount);
      remainingDiscount = round2(remainingDiscount - allocatedDiscount);
    }
    const netBase = round2(Math.max(0, item.amount - allocatedDiscount));
    const gstRate = item.gst_rate;
    const cgst = isInterState ? 0 : round2((netBase * (gstRate / 2)) / 100);
    const sgst = isInterState ? 0 : round2((netBase * (gstRate / 2)) / 100);
    const igst = isInterState ? round2((netBase * gstRate) / 100) : 0;
    return { cgst, sgst, igst };
  });

  const highestItemGst = calculatedItems.reduce((max, item) => Math.max(max, Number(item.gst_rate) || 0), 0);
  const serviceGstRate = highestItemGst > 0 ? highestItemGst : 18;
  const chargesCgst = isInterState ? 0 : round2((additionalCharges * (serviceGstRate / 2)) / 100);
  const chargesSgst = isInterState ? 0 : round2((additionalCharges * (serviceGstRate / 2)) / 100);
  const chargesIgst = isInterState ? round2((additionalCharges * serviceGstRate) / 100) : 0;

  // Phase 4: Sum independently rounded CGST, SGST, IGST so displayed numbers always sum to Grand Total
  const totalCgst = round2(netItemTaxes.reduce((sum, t) => sum + t.cgst, 0) + chargesCgst);
  const totalSgst = round2(netItemTaxes.reduce((sum, t) => sum + t.sgst, 0) + chargesSgst);
  const totalIgst = round2(netItemTaxes.reduce((sum, t) => sum + t.igst, 0) + chargesIgst);
  const totalTax = round2(totalCgst + totalSgst + totalIgst);
  const hasGstOverride = calculatedItems.some(item => Number(item.gst_rate) !== 5);

  const rawGrandTotal = round2(taxableAmount + totalCgst + totalSgst + totalIgst);
  const grandTotal = Math.max(0, Math.round(rawGrandTotal));
  const roundUpVal = round2(grandTotal - rawGrandTotal);
  const roundUpFormatted = Math.abs(roundUpVal).toFixed(2);

  // Line Item Handlers
  const handleAddItem = (groupName = '') => {
    setItems(prev => [
      ...prev,
      { name: '', size: '-', hsn: '', gst_rate: 5, quantity: '', unit: 'prs', unit_rate: '', group_name: useGroups ? (groupName || prev[prev.length - 1]?.group_name || 'GROUP 1') : '' }
    ]);
  };

  const handleAddGroup = () => {
    const gName = window.prompt('Enter group name (e.g. MENS, WOMENS, UNIFORMS):');
    if (gName && gName.trim()) {
      setUseGroups(true);
      setItems(prev => [
        ...prev,
        { name: '', size: '-', hsn: '', gst_rate: 5, quantity: '', unit: 'prs', unit_rate: '', group_name: gName.trim().toUpperCase() }
      ]);
    }
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleDuplicateItem = (index) => {
    setItems(prev => {
      const copy = [...prev];
      const target = { ...copy[index] };
      copy.splice(index + 1, 0, target);
      return copy;
    });
  };

  const handleMoveItem = (index, direction) => {
    setItems(prev => {
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[newIndex];
      copy[newIndex] = temp;
      return copy;
    });
  };

  const handleItemChange = (index, field, value) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Switch Document Type
  const handleSwitchCategory = (cat) => {
    setDocCategory(cat);
    if (cat === 'quote') {
      setDocTypeTitle('Quotation');
    } else if (cat === 'proforma') {
      setDocTypeTitle('Proforma Invoice');
    } else {
      setDocTypeTitle('Tax Invoice');
    }
  };

  // Handle Canvasser Change
  const handleCanvasserChange = (valOrEvent) => {
    const val = typeof valOrEvent === 'object' && valOrEvent?.target ? valOrEvent.target.value : String(valOrEvent);
    setCanvasserId(val);
    if (val === '99') {
      setCanvasserName('Refrens Import');
    } else {
      const matched = availableUsers.find(u => String(u.id) === String(val));
      if (matched) {
        setCanvasserName(matched.name);
      }
    }
  };

  const canvasserOptions = useMemo(() => [
    { value: '99', label: 'Unassigned / Refrens Import (System Historical Data)' },
    ...availableUsers
      .filter(u => u.status === 'ACTIVE' || !u.status)
      .map(u => ({
        value: String(u.id),
        label: `${u.name} (${u.role_title || u.role || 'Sales Rep'})`
      }))
  ], [availableUsers]);

  // Save Document
  const handleSaveDocument = async (e) => {
    if (e) e.preventDefault();
    setDocError(null);
    if (!schoolName.trim()) {
      setDocError("Please enter or select the Client / School Name");
      return;
    }

    setSaving(true);
    try {
      // Check overdue validity: if dueDate is today or in future, status cannot be Overdue
      let finalStatus = docStatus;
      if (finalStatus === 'Overdue' && dueDate) {
        const dueTime = new Date(dueDate).getTime();
        const todayStart = new Date().setHours(0, 0, 0, 0);
        if (dueTime >= todayStart) {
          finalStatus = isQuoteType ? 'Sent' : isProformaType ? 'Sent' : 'Draft';
        }
      }

      const payload = {
        doc_type: docTypeTitle,
        id: docNumber || undefined,
        school_name: schoolName,
        address: address,
        district: district,
        contact_person: contactPerson,
        phone: phone,
        date: docDate,
        created_at: data?.created_at || new Date().toISOString(),
        [isQuoteType ? 'valid_until' : 'due_date']: dueDate,
        due_date: dueDate,
        country_of_supply: "India",
        place_of_supply: isInterState ? (district || "Inter-State") : "Tamil Nadu (33)",
        items: calculatedItems.map(it => useGroups ? it : { ...it, group_name: '' }),
        subtotal: subtotal,
        taxable_amount: taxableAmount,
        tax_amount: totalTax,
        total_cgst: totalCgst,
        total_sgst: totalSgst,
        total_igst: totalIgst,
        extra_charges: parsedExtra,
        delivery_charges: parsedDelivery,
        discount_amount: parsedDiscount,
        round_up: Number(roundUpVal.toFixed(2)),
        grand_total: grandTotal,
        canvasser_id: canvasserId ? Number(canvasserId) : (currentUser?.id || 99),
        canvasser_name: canvasserName || currentUser?.name || 'Refrens Import',
        visit_id: data?.visit_id || data?.id,
        status: finalStatus,
        tags: docTags,
        ...(isInvoiceType ? {
          payment_status: docPaymentStatus,
          paid_amount: Number(docPaidAmount) || 0,
          outstanding_balance: Math.max(0, grandTotal - (Number(docPaidAmount) || 0))
        } : {})
      };

      const isExistingEdit = formMode === 'edit' && !!data?.id;

      if (isQuoteType) {
        if (isExistingEdit) {
          await mockApi.updateQuotation(data.id, payload);
        } else {
          await mockApi.addQuotation(payload, payload.canvasser_id, payload.canvasser_name);
        }
      } else if (isProformaType) {
        if (isExistingEdit) {
          await mockApi.updateProformaInvoice(data.id, payload);
        } else {
          await mockApi.addProformaInvoice(payload, payload.canvasser_id, payload.canvasser_name);
        }
      } else {
        if (isExistingEdit) {
          await mockApi.updateInvoice(data.id, payload);
        } else {
          await mockApi.addInvoice(payload, payload.canvasser_id, payload.canvasser_name);
        }
      }

      if (onSaveSuccess) {
        onSaveSuccess();
      }
      onClose();
    } catch (err) {
      setDocError(err.message || "Failed to save document. Please verify all fields.");
    } finally {
      setSaving(false);
    }
  };

  // High-Fidelity Isolated Print
  const handlePrint = () => {
    const printableEl = document.getElementById('printable-invoice');
    if (!printableEl) return;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const pri = iframe.contentWindow;
    pri.document.open();

    let styleElements = '';
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => {
      styleElements += node.outerHTML + '\n';
    });

    pri.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${docTypeTitle} - ${docNumber || 'Commercial Document'}</title>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
          ${styleElements}
          <style>
            @page {
              size: A4 portrait;
              margin: 0 !important;
            }
            *, *::before, *::after {
              box-sizing: border-box !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            html, body {
              width: 210mm !important;
              height: 297mm !important;
              min-height: 297mm !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #1e293b !important;
              font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
              font-size: 11px !important;
              line-height: 1.4 !important;
            }
            #printable-invoice {
              width: 210mm !important;
              min-height: 297mm !important;
              padding: 16mm 18mm 14mm 18mm !important;
              box-sizing: border-box !important;
              background: #ffffff !important;
              position: relative !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: space-between !important;
            }
            table {
              width: 100% !important;
              border-collapse: collapse !important;
            }
          </style>
        </head>
        <body>
          ${printableEl.outerHTML}
        </body>
      </html>
    `);
    pri.document.close();

    const images = pri.document.images;
    const imagePromises = Array.from(images).map(img => {
      if (img.complete) return Promise.resolve();
      return new Promise(resolve => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    });

    Promise.all(imagePromises).then(() => {
      setTimeout(() => {
        pri.focus();
        pri.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1500);
      }, 300);
    });
  };

  const modalContent = (
    <div className="fixed inset-0 top-0 left-0 right-0 bottom-0 w-screen h-screen z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">

      {/* Main Container Shell */}
      <div className="bg-[#101118] border border-white/15 rounded-3xl w-full max-w-[96vw] 2xl:max-w-[1440px] xl:max-w-[1360px] lg:max-w-6xl h-[90vh] sm:h-[91.5vh] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto text-slate-100">

        {/* ── Top Navigation & Refrens Progress Bar ──────────────────────────── */}
        <div className="p-3.5 sm:p-4 bg-[#14151f] border-b border-white/10 flex items-center justify-between gap-4 flex-nowrap shrink-0 overflow-x-auto">
          {/* Left Title & Status */}
          <div className="flex items-center gap-3 shrink-0">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs ${
              isQuoteType ? 'bg-amber-400 text-black' :
              isProformaType ? 'bg-purple-600 text-white' :
              'bg-blue-600 text-white'
            }`}>
              {isQuoteType ? 'QT' : isProformaType ? 'PI' : 'INV'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium">Create New Document</span>
                <span className="text-gray-600 font-bold">›</span>
                <span className="text-xs font-black text-white uppercase tracking-wider">{docTypeTitle}</span>
                {docNumber && (
                  <span className="text-[10px] bg-white/10 text-amber-300 border border-white/10 px-2 py-0.5 rounded-full font-mono font-bold">
                    {docNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Document Type Selector Switcher Pills */}
          <div className="flex items-center bg-black/40 p-1 rounded-2xl border border-white/10 text-xs shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchCategory('quote')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-xs whitespace-nowrap shadow-none",
                isQuoteType ? "bg-amber-400 text-black font-black" : "text-gray-400 hover:text-white"
              )}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Quotation</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCategory('proforma')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-xs whitespace-nowrap shadow-none",
                isProformaType ? "bg-purple-600 text-white font-black" : "text-gray-400 hover:text-white"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Proforma</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCategory('invoice')}
              className={cn(
                "px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-xs whitespace-nowrap shadow-none",
                isInvoiceType ? "bg-blue-600 text-white font-black" : "text-gray-400 hover:text-white"
              )}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Tax Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenPaymentModal) onOpenPaymentModal();
              }}
              className="px-3.5 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-xs whitespace-nowrap text-emerald-400/90 hover:text-emerald-300 hover:bg-emerald-500/10 shadow-none"
              title="Record / Create Payment Receipt"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
              <span>Payment Receipt</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewTab(!previewTab)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border whitespace-nowrap",
                previewTab
                  ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                  : "bg-white/5 hover:bg-white/10 text-gray-300 border-white/10"
              )}
            >
              {previewTab ? <Edit2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{previewTab ? "Back to Refrens Editor" : "Exact Print Preview"}</span>
            </button>

            {previewTab && (
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-none"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveDocument}
              disabled={saving}
              className={`px-4 py-1.5 font-black text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-none ${
                isQuoteType ? 'bg-amber-400 hover:bg-amber-300 text-black' :
                isProformaType ? 'bg-purple-600 hover:bg-purple-500 text-white' :
                'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              {saving ? (
                <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>{saving ? 'Saving...' : `Save ${isQuoteType ? 'Quotation' : isProformaType ? 'Proforma' : 'Tax Invoice'}`}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Canvas Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-[#0a0c12] flex justify-center">

          {/* ════════════════════════════════════════════════════════════════════
              MODE 1: PURCHASE-UNIFIED INTERACTIVE DOCUMENT EDITOR
             ════════════════════════════════════════════════════════════════════ */}
          {!previewTab && (
            <div className={cn(
              "w-full max-w-6xl xl:max-w-[1240px] bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl relative",
              isInvoiceType ? "min-h-[101vh]" : "min-h-[90vh]"
            )}>

              {/* Error Alert */}
              {docError && (
                <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-between text-rose-300 text-xs shadow-lg">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{docError}</span>
                  </div>
                  <button onClick={() => setDocError(null)} className="text-rose-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* ── 1. Document Title & Company Logo Header Row ──────────────── */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-white/10">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    {isEditingTitle ? (
                      <input
                        type="text"
                        autoFocus
                        value={docTypeTitle}
                        onBlur={() => setIsEditingTitle(false)}
                        onKeyDown={(e) => { if (e.key === 'Enter') setIsEditingTitle(false); }}
                        onChange={(e) => setDocTypeTitle(e.target.value)}
                        className="text-2xl sm:text-3xl font-black bg-black/60 border border-amber-400/50 rounded-xl px-3 py-1 text-white focus:outline-none"
                      />
                    ) : (
                      <h1
                        onClick={() => setIsEditingTitle(true)}
                        className="text-2xl sm:text-3xl font-black text-white hover:text-amber-300 cursor-pointer flex items-center gap-2 group transition-colors tracking-tight"
                      >
                        <span>{docTypeTitle}</span>
                        <Edit2 className="w-4 h-4 text-gray-500 group-hover:text-amber-400 transition-colors" />
                      </h1>
                    )}
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="+ Add Subtitle (e.g. Bulk Manufacturing Estimate)"
                      value={docSubtitle}
                      onChange={(e) => setDocSubtitle(e.target.value)}
                      className="text-xs text-gray-400 hover:text-white placeholder-gray-600 bg-transparent focus:bg-black/40 border border-transparent focus:border-white/10 rounded px-2 py-0.5 focus:outline-none transition-all w-64 sm:w-80"
                    />
                  </div>
                </div>

                {/* Murugan Enterprises Brand Badge (Refrens style logo box) */}
                <div className="flex items-center gap-3 bg-black/40 border border-white/10 p-2.5 rounded-2xl shadow-inner">
                  <img
                    src="/assets/murugan_logo.png"
                    alt="Murugan Enterprises"
                    className="w-12 h-12 rounded-xl object-contain bg-white/5 border border-white/10"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  <div>
                    <div className="text-xs font-black text-white tracking-wide">MURUGAN ENTERPRISES</div>
                    <div className="text-[9px] text-gray-400">Alwarkurichi, Tamil Nadu</div>
                  </div>
                </div>
              </div>

              {/* ── 2. Top Metadata (Number, Date, Valid Till / Due Date, Status) ─────── */}
              <div className="bg-white/[0.02] border border-white/10 p-4 rounded-2xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                      {isQuoteType ? 'Quotation No *' : isProformaType ? 'Proforma Invoice No *' : 'Invoice No *'}
                    </label>
                    <input
                      type="text"
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      placeholder={isQuoteType ? "ME-QTN-26-27/0025 (Auto-assigned)" : isProformaType ? "ME-PR-INV-26-27/0025 (Auto-assigned)" : "ME-TX-INV-26-27/0025 (Auto-assigned)"}
                      className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs font-mono font-bold focus:outline-none focus:border-amber-400"
                    />
                    <span className="text-[9px] text-gray-500 mt-0.5 block truncate">
                      Auto-generates sequential ID if blank
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                      {isQuoteType ? 'Quotation Date *' : isProformaType ? 'Proforma Date *' : 'Invoice Date *'}
                    </label>
                    <AestheticDatePicker
                      value={docDate}
                      onChange={(val) => setDocDate(val)}
                      placeholder="Pick date..."
                      allowClear={false}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                      {isQuoteType ? 'Valid Till *' : 'Payment Due Date *'}
                    </label>
                    <AestheticDatePicker
                      value={dueDate}
                      onChange={(val) => {
                        setDueDate(val);
                        if (docStatus === 'Overdue' && val) {
                          const dueTime = new Date(val).getTime();
                          const todayStart = new Date().setHours(0, 0, 0, 0);
                          if (dueTime >= todayStart) {
                            setDocStatus(isQuoteType ? 'Sent' : isProformaType ? 'Sent' : 'Draft');
                          }
                        }
                      }}
                      placeholder="Pick due date..."
                      allowClear={false}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                      Document Status
                    </label>
                    <AestheticSelect
                      value={docStatus}
                      onChange={(val) => setDocStatus(val)}
                      size="sm"
                      buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                      options={
                        isQuoteType
                          ? [
                              { value: 'Draft', label: 'Draft' },
                              { value: 'Sent', label: 'Sent' },
                              { value: 'Seen', label: 'Seen' },
                              { value: 'Accepted', label: 'Accepted' },
                              { value: 'Declined', label: 'Declined' }
                            ]
                          : isProformaType
                          ? [
                              { value: 'Draft', label: 'Draft' },
                              { value: 'Sent', label: 'Sent' },
                              { value: 'Seen', label: 'Seen' },
                              { value: 'Advance Received', label: 'Advance Received' },
                              { value: 'Converted', label: 'Converted' },
                              { value: 'Cancelled', label: 'Cancelled' }
                            ]
                          : [
                              { value: 'Draft', label: 'Draft' },
                              { value: 'Sent', label: 'Sent' },
                              { value: 'Seen', label: 'Seen' },
                              { value: 'Part Paid', label: 'Part Paid' },
                              { value: 'Paid', label: 'Paid' },
                              { value: 'Overdue', label: 'Overdue' },
                              { value: 'Cancelled', label: 'Cancelled' }
                            ]
                      }
                    />
                    <span className="text-[9px] text-gray-500 mt-0.5 block">
                      Current workflow state
                    </span>
                  </div>
                </div>

                {/* If Tax Invoice: Second Row for Payment Status & Paid Amount */}
                {isInvoiceType && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                        Payment Status
                      </label>
                      <AestheticSelect
                        value={docPaymentStatus}
                        onChange={(val) => setDocPaymentStatus(val)}
                        size="sm"
                        buttonClassName="bg-white/5 border-white/10 hover:border-amber-400 py-2 text-xs text-white"
                        options={[
                          { value: 'Unpaid', label: 'Unpaid' },
                          { value: 'Part Paid', label: 'Part Paid' },
                          { value: 'Paid', label: 'Paid' },
                          { value: 'Overdue', label: 'Overdue' }
                        ]}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold uppercase text-gray-400">
                          Paid Amount (₹)
                        </label>
                        <span className="text-[10px] text-emerald-400 font-mono font-bold">
                          Outstanding: {formatINR(Math.max(0, grandTotal - (Number(docPaidAmount) || 0)))}
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        max={grandTotal}
                        value={docPaidAmount}
                        onChange={(e) => {
                          const rawVal = e.target.value;
                          setDocPaidAmount(rawVal);
                          const val = Number(rawVal) || 0;
                          if (val >= grandTotal && grandTotal > 0) {
                            setDocPaymentStatus('Paid');
                          } else if (val > 0) {
                            setDocPaymentStatus('Part Paid');
                          } else {
                            setDocPaymentStatus('Unpaid');
                          }
                        }}
                        className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-emerald-400"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ── 3. Billing Parties Container (Purchase-Style Clean Surfaces) ─────── */}
              <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">

                  {/* CARD 1: BILLED BY (MURUGAN ENTERPRISES) */}
                  <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 flex flex-col justify-between h-full">
                    <div className="space-y-2.5">
                      <div className="border-b border-white/10 pb-1.5 flex items-center justify-between">
                        <h3 className="text-xs font-black text-gray-300 uppercase tracking-wider border-b-2 border-dashed border-amber-400/40 inline-block pb-0.5">
                          Billed By (Your Details)
                        </h3>
                        <span className="text-[10px] text-amber-400 font-bold">Seller</span>
                      </div>

                      <div className="space-y-1.5 text-xs text-gray-300 pt-0.5">
                        <div className="font-black text-white text-sm">MURUGAN ENTERPRISES</div>
                        <p className="text-gray-400 text-[11px] leading-relaxed">
                          36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI, Tamil Nadu, India - 627412
                        </p>
                        <div className="pt-1 space-y-1 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="text-gray-500 w-12 font-medium">GSTIN:</span>
                            <span className="font-mono font-bold text-gray-200">33KRQPS8169P1ZE</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-gray-500 w-12 font-medium">PAN:</span>
                            <span className="font-mono font-bold text-gray-200">KRQPS8169P</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-gray-500 w-12 font-medium">Phone:</span>
                            <span className="font-mono text-gray-200">+91 90252 68869</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 mt-4 border-t border-white/10 flex items-center justify-end text-[10px] text-gray-400">
                      <span className="font-mono text-gray-500">State Code: 33 (TN)</span>
                    </div>
                  </div>

                  {/* CARD 2: BILLED TO (CLIENT DETAILS + CANVASSER FIELD) */}
                  <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col justify-between h-full">
                    <div className="space-y-2.5">
                      <div className="border-b border-white/10 pb-1.5 flex items-center justify-between">
                        <h3 className="text-xs font-black text-gray-300 uppercase tracking-wider border-b-2 border-dashed border-purple-400/40 inline-block pb-0.5">
                          Billed To (Client's Details)
                        </h3>
                      </div>

                      {/* Searchable School Dropdown */}
                      <div className="relative" ref={schoolDropdownRef}>
                        <label className="block text-[11px] font-bold text-gray-400 mb-1">Select Client / Institution *</label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={schoolName}
                            onChange={(e) => {
                              setSchoolName(e.target.value);
                              setShowSchoolDropdown(true);
                            }}
                            onFocus={() => {
                              if (schoolName && schoolName.trim().length >= 2) {
                                setShowSchoolDropdown(true);
                              }
                            }}
                            placeholder="Search institution name in Master DB..."
                            className="w-full px-3 py-1.5 bg-black/60 border border-white/10 rounded-xl text-white text-xs font-bold focus:outline-none focus:border-amber-400 pr-8"
                          />
                          <Search className="w-3.5 h-3.5 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        {/* Autocomplete Dropdown */}
                        {showSchoolDropdown && matchingSchools.length > 0 && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#161722] border border-amber-500/40 rounded-2xl shadow-2xl z-[100] max-h-52 overflow-y-auto divide-y divide-white/5 backdrop-blur-xl">
                            <div className="p-2 bg-amber-500/10 border-b border-white/5 flex items-center justify-between text-[10px] text-amber-300 font-bold px-3">
                              <span>⚡ AUTOFILL CLIENT</span>
                              <span className="text-gray-400 font-normal">Click to apply</span>
                            </div>
                            {matchingSchools.map(school => (
                              <div
                                key={school.id}
                                onMouseDown={() => handleSelectMasterSchool(school)}
                                className="p-2.5 px-3 hover:bg-white/10 cursor-pointer transition-colors text-xs flex justify-between items-center"
                              >
                                <div>
                                  <div className="font-bold text-white uppercase">{school.school_name}</div>
                                  <div className="text-[10px] text-gray-400">{school.district} • {school.area || school.block_or_cluster || ''}</div>
                                </div>
                                <span className="text-[10px] font-mono text-gray-500">{school.id}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Client Address & Contact Fields */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <input
                            type="text"
                            value={contactPerson}
                            onChange={(e) => setContactPerson(e.target.value)}
                            placeholder="Contact Person (Principal)"
                            className="w-full px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Phone Number"
                            className="w-full px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] font-mono focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div className="text-xs">
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Street / Area Address"
                          className="w-full px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    {/* Canvasser Field */}
                    <div className="pt-2 mt-3 border-t border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Canvasser</span>
                        </label>
                        <span className="text-[9px] text-gray-400 bg-white/5 px-2 py-0.5 rounded-md border border-white/5">Team Commission Link</span>
                      </div>

                      <AestheticSelect
                        value={String(canvasserId || '99')}
                        onChange={handleCanvasserChange}
                        options={canvasserOptions}
                        size="sm"
                        placeholder="Select assigned canvasser..."
                      />

                      <div className="text-[10px] text-gray-400 flex items-center gap-1.5 leading-tight pt-0.5">
                        <span className="text-emerald-400 font-bold shrink-0">✓</span>
                        <span>Assigned to <strong className="text-white">{canvasserName || 'Canvasser'}</strong>.</span>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Tags & Labels Spanning Full Width of the Billing Container */}
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Tags &amp; Labels:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {docTags.length === 0 && <span className="text-[10px] text-gray-500 italic">No tags added</span>}
                      {docTags.map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/10 border border-amber-400/30 text-[10px] font-bold text-amber-300"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => setDocTags(prev => prev.filter((_, i) => i !== tIdx))}
                            className="hover:text-rose-400 ml-0.5 cursor-pointer text-xs"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (newTagInput.trim() && !docTags.includes(newTagInput.trim())) {
                            setDocTags(prev => [...prev, newTagInput.trim()]);
                            setNewTagInput('');
                          }
                        }
                      }}
                      placeholder="Add tag and press Enter..."
                      className="w-48 bg-black/40 border border-white/10 rounded-xl px-3 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/80"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newTagInput.trim() && !docTags.includes(newTagInput.trim())) {
                          setDocTags(prev => [...prev, newTagInput.trim()]);
                          setNewTagInput('');
                        }
                      }}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              {/* ── 4. Refrens Style Currency & Column Toolbar ────────────────── */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] border border-white/5 px-4 py-2 rounded-2xl text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 text-gray-400 font-bold text-[11px]">
                    <Percent className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      Default GST Rate:{' '}
                      <strong className="text-white">
                        {hasGstOverride
                          ? '5% (Overridden per item)'
                          : isInterState
                            ? '5% (IGST 5%)'
                            : '5% (CGST 2.5% + SGST 2.5%)'}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSupplyTypeOverride(prev => (prev === 'inter' || (prev === null && isInterState)) ? 'intra' : 'inter')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer",
                      isInterState
                        ? "bg-purple-500/15 border-purple-400/40 text-purple-300"
                        : "bg-emerald-500/10 border-emerald-400/30 text-emerald-300"
                    )}
                    title="Click to toggle Intra-State (CGST+SGST) vs Inter-State (IGST)"
                  >
                    {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSizeColumn(prev => !prev)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer",
                      showSizeColumn
                        ? "bg-amber-400/15 border-amber-400/40 text-amber-300"
                        : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
                    )}
                    title="Toggle Size column for apparel vs non-apparel items"
                  >
                    {showSizeColumn ? 'Hide Size Col' : '+ Show Size Col'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !useGroups;
                      setUseGroups(next);
                      if (next && items.every(i => !i.group_name)) {
                        setItems(prev => prev.map(i => ({ ...i, group_name: 'GROUP 1' })));
                      }
                    }}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer",
                      useGroups
                        ? "bg-purple-500/20 border-purple-500/40 text-purple-300"
                        : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
                    )}
                    title="Toggle item grouping (e.g. Mens / Womens sections)"
                  >
                    {useGroups ? 'Groups: ON' : 'Groups: OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-2 text-gray-400 text-[11px]">
                  <span>Currency:</span>
                  <span className="px-2.5 py-1 bg-black/40 border border-white/10 rounded-lg text-white font-mono font-bold">
                    Indian Rupee (INR, ₹)
                  </span>
                </div>
              </div>

              {/* ── 5. Purchase-Style Grouped Line Items Card Builder ──────────── */}
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                      {useGroups ? 'Grouped Line Items' : 'Line Items'}
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono">
                      ({calculatedItems.length} {calculatedItems.length === 1 ? 'Item' : 'Items'})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !useGroups;
                        setUseGroups(next);
                        if (next && items.every(i => !i.group_name)) {
                          setItems(prev => prev.map(i => ({ ...i, group_name: 'GROUP 1' })));
                        }
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-xl border text-xs font-bold transition-colors cursor-pointer",
                        useGroups
                          ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                          : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                      )}
                    >
                      {useGroups ? 'Groups: ON' : 'Groups: OFF'}
                    </button>
                    {useGroups && (
                      <button
                        type="button"
                        onClick={handleAddGroup}
                        className="px-2.5 py-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Item Group</span>
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  // Bucket items by group name while preserving exact flat indices
                  const sections = [];
                  if (useGroups) {
                    const groupMap = new Map();
                    calculatedItems.forEach((item, idx) => {
                      const gName = item.group_name || 'GENERAL';
                      if (!groupMap.has(gName)) {
                        const entry = { name: gName, rows: [] };
                        groupMap.set(gName, entry);
                        sections.push(entry);
                      }
                      groupMap.get(gName).rows.push({ item, idx });
                    });
                  } else {
                    sections.push({
                      name: 'Items',
                      rows: calculatedItems.map((item, idx) => ({ item, idx }))
                    });
                  }

                  return sections.map((sec, sIdx) => (
                    <div key={`${sec.name}-${sIdx}`} className="bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-white/10">
                        <div className="flex items-center gap-2">
                          {useGroups ? (
                            <>
                              <input
                                type="text"
                                value={sec.name}
                                placeholder="GROUP NAME"
                                onChange={(e) => {
                                  const newName = e.target.value;
                                  const targetIdxSet = new Set(sec.rows.map(r => r.idx));
                                  setItems(prev => prev.map((it, i) => targetIdxSet.has(i) ? { ...it, group_name: newName } : it));
                                }}
                                className="bg-transparent border-b border-purple-400/30 focus:border-purple-400 text-xs font-black uppercase tracking-widest text-purple-300 focus:outline-none px-1 py-0.5 w-44"
                              />
                              <span className="text-[10px] text-gray-500 font-mono">Section {sIdx + 1}</span>
                            </>
                          ) : (
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-300">Items</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddItem(useGroups ? sec.name : '')}
                            className="px-2 py-0.5 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 border border-amber-400/20 text-[10px] font-bold cursor-pointer"
                          >
                            + Add Item Row
                          </button>
                          {useGroups && sections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const removeSet = new Set(sec.rows.map(r => r.idx));
                                setItems(prev => {
                                  const remaining = prev.filter((_, i) => !removeSet.has(i));
                                  return remaining.length > 0 ? remaining : prev;
                                });
                              }}
                              className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-400 transition-colors cursor-pointer"
                              title="Delete Group"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        {sec.rows.map(({ item, idx }) => {
                          const gstRate = Number(item.gst_rate) || 0;
                          const matchingInv = activeItemSuggestIdx === idx && inventorySuggestions.length > 0
                            ? inventorySuggestions.filter(inv => {
                                const q = (item.name || '').toLowerCase().trim();
                                return !q || (inv.name || '').toLowerCase().includes(q) || (inv.sku || '').toLowerCase().includes(q);
                              }).slice(0, 6)
                            : [];

                          return (
                            <div key={idx} className="bg-white/[0.01] p-2.5 rounded-xl border border-white/5 space-y-2">
                              {/* Primary Row: Item Name, Size (if shown), Qty, Rate, Reorder / Duplicate / Delete */}
                              <div className="grid grid-cols-12 gap-2 items-center">
                                <div className={cn("relative flex items-center gap-2", showSizeColumn ? "col-span-4" : "col-span-5")}>
                                  <span className="text-[10px] font-mono font-bold text-gray-500 w-5 text-center shrink-0">
                                    {idx + 1}.
                                  </span>
                                  <input
                                    type="text"
                                    value={item.name}
                                    onFocus={() => setActiveItemSuggestIdx(idx)}
                                    onBlur={() => setTimeout(() => setActiveItemSuggestIdx(prev => prev === idx ? null : prev), 180)}
                                    onChange={(e) => {
                                      handleItemChange(idx, 'name', e.target.value);
                                      setActiveItemSuggestIdx(idx);
                                    }}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-semibold placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                    placeholder="Type item or pick from inventory..."
                                  />
                                  {matchingInv.length > 0 && (
                                    <div className="absolute left-7 right-0 top-full mt-1 z-50 bg-[#12141e] border border-amber-400/40 rounded-xl shadow-2xl max-h-48 overflow-y-auto divide-y divide-white/5">
                                      {matchingInv.map(inv => (
                                        <button
                                          key={inv.id}
                                          type="button"
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            setItems(prev => {
                                              const updated = [...prev];
                                              updated[idx] = {
                                                ...updated[idx],
                                                name: inv.name,
                                                inventory_id: inv.id,
                                                hsn: inv.hsn || '',
                                                unit: inv.unit || 'pcs',
                                                gst_rate: Number(inv.gst_rate ?? 5),
                                                unit_rate: inv.sale_price ? String(inv.sale_price) : (inv.purchase_price ? String(inv.purchase_price) : '')
                                              };
                                              return updated;
                                            });
                                            setActiveItemSuggestIdx(null);
                                          }}
                                          className="w-full text-left px-2.5 py-1.5 hover:bg-amber-400/15 flex items-center justify-between gap-2 text-xs cursor-pointer"
                                        >
                                          <span className="font-bold text-white truncate">{inv.name}</span>
                                          <span className="text-[10px] font-mono text-amber-300 shrink-0">
                                            Stock: {inv.current_stock ?? 0} {inv.unit} · ₹{inv.sale_price || 0}
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {showSizeColumn && (
                                  <div className="col-span-1">
                                    <input
                                      type="text"
                                      value={item.size}
                                      onChange={(e) => handleItemChange(idx, 'size', e.target.value)}
                                      className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-amber-300 font-mono text-center placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                      placeholder="Size"
                                    />
                                  </div>
                                )}

                                <div className="col-span-2">
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.quantity}
                                    onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono text-right placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                    placeholder="Qty"
                                  />
                                </div>

                                <div className="col-span-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={item.unit_rate}
                                    onChange={(e) => handleItemChange(idx, 'unit_rate', e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono text-right placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                    placeholder="Rate (₹)"
                                  />
                                </div>

                                <div className={cn("flex items-center justify-end gap-1", showSizeColumn ? "col-span-3" : "col-span-3")}>
                                  <span className="font-mono tabular-nums font-black text-amber-300 text-xs mr-2">
                                    {formatINR(item.total)}
                                  </span>

                                  {/* Reorder Up / Down */}
                                  <div className="flex flex-col gap-0.5">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveItem(idx, 'up')}
                                      className="p-0.5 rounded text-gray-400 hover:text-amber-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                      title="Move Item Up"
                                    >
                                      <ChevronUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === items.length - 1}
                                      onClick={() => handleMoveItem(idx, 'down')}
                                      className="p-0.5 rounded text-gray-400 hover:text-amber-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                      title="Move Item Down"
                                    >
                                      <ChevronDown className="w-3 h-3" />
                                    </button>
                                  </div>

                                  {/* Duplicate Line Item Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateItem(idx)}
                                    className="p-1 rounded-lg text-gray-400 hover:text-amber-300 hover:bg-white/5 transition cursor-pointer"
                                    title="Duplicate Item Row"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Delete Line Item Button */}
                                  <button
                                    type="button"
                                    disabled={items.length <= 1}
                                    onClick={() => handleRemoveItem(idx)}
                                    className="p-1 rounded-lg text-gray-400 hover:text-rose-400 disabled:opacity-20 hover:bg-white/5 transition cursor-pointer"
                                    title="Delete Item Row"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Secondary Tax & Spec Bar: HSN, GST %, Unit, Base Amount, GST Split */}
                              <div className="grid grid-cols-12 gap-2 items-center pt-1.5 pl-7 border-t border-white/5 text-[11px]">
                                <div className="col-span-3 sm:col-span-2">
                                  <input
                                    type="text"
                                    value={item.hsn}
                                    onChange={(e) => handleItemChange(idx, 'hsn', e.target.value)}
                                    placeholder="HSN / SAC"
                                    className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-white text-center text-[11px] font-mono placeholder-gray-600 focus:outline-none focus:border-amber-400"
                                  />
                                </div>
                                <div className="col-span-3 sm:col-span-2">
                                  <AestheticSelect
                                    value={String([0, 5, 12, 18, 28].includes(gstRate) ? gstRate : 5)}
                                    onChange={(val) => handleItemChange(idx, 'gst_rate', Number(val))}
                                    size="sm"
                                    buttonClassName="bg-white/5 border-white/10 py-1 text-[11px] text-white"
                                    options={[
                                      { value: '0', label: 'GST 0%' },
                                      { value: '5', label: 'GST 5%' },
                                      { value: '12', label: 'GST 12%' },
                                      { value: '18', label: 'GST 18%' },
                                      { value: '28', label: 'GST 28%' }
                                    ]}
                                  />
                                </div>
                                <div className="col-span-3 sm:col-span-2">
                                  <AestheticSelect
                                    value={item.unit}
                                    onChange={(val) => handleItemChange(idx, 'unit', val)}
                                    size="sm"
                                    buttonClassName="bg-white/5 border-white/10 py-1 text-[11px] text-white"
                                    options={[
                                      { value: 'prs', label: 'prs' },
                                      { value: 'pcs', label: 'pcs' },
                                      { value: 'box', label: 'box' },
                                      { value: 'set', label: 'set' },
                                      { value: 'mtr', label: 'mtr' },
                                      { value: 'units', label: 'units' }
                                    ]}
                                  />
                                </div>
                                <div className="col-span-12 sm:col-span-6 flex items-center justify-end gap-4 font-mono text-[11px] text-gray-400">
                                  <span>Base: <strong className="text-gray-200">{formatINR(item.amount)}</strong></span>
                                  {isInterState ? (
                                    <span>IGST ({gstRate}%): <strong className="text-gray-200">{formatINR(item.igst)}</strong></span>
                                  ) : (
                                    <>
                                      <span>CGST ({gstRate / 2}%): <strong className="text-gray-200">{formatINR(item.cgst)}</strong></span>
                                      <span>SGST ({gstRate / 2}%): <strong className="text-gray-200">{formatINR(item.sgst)}</strong></span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* ── 6. Bottom Columns: Bank / UPI / Terms (Left) & Totals (Right) ─ */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">

                {/* LEFT COLUMN: BANK, UPI & TERMS (7 cols) */}
                <div className="md:col-span-7 space-y-4">

                  {/* Bank Account Details Card */}
                  <div className="bg-black/30 border border-white/10 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                      <span className="text-[11px] font-black text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-blue-400" />
                        <span>Show Bank Account Details (NEFT / IMPS)</span>
                      </span>
                      <span className="text-[10px] text-emerald-400 font-bold">Active Primary</span>
                    </div>
                    <div className="text-xs space-y-1 text-gray-300">
                      <div className="font-bold text-white">MURUGAN ENTERPRISES</div>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>Bank: <strong className="text-white">State Bank of India</strong></div>
                        <div>Acc No: <strong className="text-white font-mono">44909857955</strong></div>
                        <div>IFSC: <strong className="text-white font-mono">SBIN0002189</strong></div>
                        <div>Branch: <strong className="text-white">Alwarkurichi</strong></div>
                      </div>
                    </div>
                  </div>

                  {/* UPI Details Card */}
                  <div className="bg-black/30 border border-white/10 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                      <span className="text-[11px] font-black text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-purple-400" />
                        <span>UPI Payment Address</span>
                      </span>
                      <span className="text-[10px] text-purple-300">GPay, PhonePe, Paytm</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">Merchant VPA:</span>
                      <span className="font-mono font-bold text-amber-300 px-2 py-0.5 bg-black/60 rounded-md border border-white/10">
                        9025268869@sbi
                      </span>
                    </div>
                  </div>

                  {/* Terms and Conditions Card (Matching Refrens Screenshot) */}
                  <div className="bg-black/30 border border-white/10 rounded-2xl p-4 space-y-2.5">
                    <div className="border-b border-white/10 pb-1.5">
                      <span className="text-[11px] font-black text-gray-300 uppercase tracking-wider border-b-2 border-dashed border-amber-400/40 inline-block pb-0.5">
                        Terms and Conditions
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[10.5px] text-gray-300 leading-relaxed">
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-amber-400 font-mono">01</span>
                        <span>Delivery charges are additional and will be charged as per distance and logistics.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-amber-400 font-mono">02</span>
                        <span>50% of the document value must be paid in advance before dispatch of goods.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-amber-400 font-mono">03</span>
                        <span>The remaining 50% balance is payable at the time of delivery / before unloading.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-amber-400 font-mono">04</span>
                        <span>Goods will be dispatched only after receipt of advance payment.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-amber-400 font-mono">05</span>
                        <span>Any delay in payment may attract delivery hold or extra logistics charges.</span>
                      </div>
                    </div>
                  </div>

                </div>

                {/* RIGHT COLUMN: FINANCIAL TOTALS BREAKDOWN (5 cols) */}
                <div className="md:col-span-5 bg-black/40 border border-white/10 rounded-2xl p-5 space-y-3.5 flex flex-col justify-between">
                  <div className="space-y-2.5 text-xs">
                    {/* 1. Items Subtotal (Before Tax) */}
                    <div className="flex justify-between items-center text-gray-400">
                      <span>Items Subtotal (Before Tax)</span>
                      <span className="font-mono tabular-nums font-bold text-white text-sm text-right">{formatINR(subtotal)}</span>
                    </div>

                    {/* 2. Discounts (- ₹) */}
                    <div className="flex justify-between items-center text-gray-400 pt-1.5 border-t border-white/5">
                      <span>Discounts (- ₹)</span>
                      <div className="flex items-center gap-1.5 bg-black/80 border border-white/10 rounded-lg px-2 py-1 focus-within:border-emerald-400">
                        <span className="text-emerald-400 font-mono font-bold text-xs select-none">-</span>
                        <input
                          type="number"
                          min="0"
                          value={discountAmount}
                          onChange={(e) => setDiscountAmount(e.target.value)}
                          placeholder="0"
                          className="w-24 bg-transparent text-right font-mono tabular-nums text-emerald-400 font-bold focus:outline-none text-xs"
                        />
                      </div>
                    </div>

                    {/* 3. Extra / Packing Charges (+ ₹) */}
                    <div className="flex justify-between items-center text-gray-400">
                      <span>Extra / Packing Charges (+ ₹)</span>
                      <div className="flex items-center gap-1.5 bg-black/80 border border-white/10 rounded-lg px-2 py-1 focus-within:border-amber-400">
                        <span className="text-amber-400 font-mono font-bold text-xs select-none">+</span>
                        <input
                          type="number"
                          min="0"
                          value={extraCharges}
                          onChange={(e) => setExtraCharges(e.target.value)}
                          placeholder="0"
                          className="w-24 bg-transparent text-right font-mono tabular-nums text-white focus:outline-none text-xs"
                        />
                      </div>
                    </div>

                    {/* 4. Delivery Charges (+ ₹) */}
                    <div className="flex justify-between items-center text-gray-400">
                      <span>Delivery Charges (+ ₹)</span>
                      <div className="flex items-center gap-1.5 bg-black/80 border border-white/10 rounded-lg px-2 py-1 focus-within:border-amber-400">
                        <span className="text-amber-400 font-mono font-bold text-xs select-none">+</span>
                        <input
                          type="number"
                          min="0"
                          value={deliveryCharges}
                          onChange={(e) => setDeliveryCharges(e.target.value)}
                          placeholder="0"
                          className="w-24 bg-transparent text-right font-mono tabular-nums text-white focus:outline-none text-xs"
                        />
                      </div>
                    </div>

                    {/* 5. Taxable Amount (Bold Divider Line) */}
                    <div className="flex justify-between items-center pt-2.5 pb-1 border-t-2 border-white/15 text-white font-bold">
                      <span>Taxable Amount</span>
                      <span className="font-mono tabular-nums text-sm text-right">{formatINR(taxableAmount)}</span>
                    </div>

                    {/* 6 & 7. CGST + SGST (or IGST for Inter-State) */}
                    {isInterState ? (
                      <div className="flex justify-between items-center text-gray-300 text-xs">
                        <span>IGST</span>
                        <span className="font-mono tabular-nums text-right">{formatINR(totalIgst)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-center text-gray-300 text-xs">
                          <span>CGST</span>
                          <span className="font-mono tabular-nums text-right">{formatINR(totalCgst)}</span>
                        </div>
                        <div className="flex justify-between items-center text-gray-300 text-xs">
                          <span>SGST</span>
                          <span className="font-mono tabular-nums text-right">{formatINR(totalSgst)}</span>
                        </div>
                      </>
                    )}

                    {/* 8. Round Off */}
                    <div className="flex justify-between items-center text-gray-400 text-xs pt-1 border-t border-white/5">
                      <span>Round Off</span>
                      <span className="font-mono tabular-nums text-gray-300 text-right">
                        {roundUpVal < 0 ? `- ₹${roundUpFormatted}` : `+ ₹${roundUpFormatted}`}
                      </span>
                    </div>

                    {/* 9. TOTAL (INR) */}
                    <div className="pt-3 border-t border-white/15">
                      <div className="flex justify-between items-center bg-gradient-to-r from-amber-400/10 to-yellow-500/10 border-2 border-amber-400/40 p-3.5 rounded-2xl shadow-inner">
                        <span className="font-black text-xs text-amber-300 uppercase tracking-wider">Total (INR)</span>
                        <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono tabular-nums tracking-tight text-right">
                          {formatINR(grandTotal)}
                        </span>
                      </div>
                    </div>

                    {/* Total in words box */}
                    <div className="p-2.5 bg-black/50 border border-white/5 rounded-xl space-y-0.5">
                      <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Total in Words</div>
                      <div className="text-[11px] font-bold text-gray-300 italic leading-snug">
                        {numberToWordsIndian(grandTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Quick Bottom Action Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleSaveDocument}
                      disabled={saving}
                      className={`w-full py-3 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer ${
                        isQuoteType ? 'bg-amber-400 hover:bg-amber-300 text-black shadow-amber-400/20' :
                        isProformaType ? 'bg-purple-500 hover:bg-purple-400 text-white shadow-purple-500/20' :
                        'bg-amber-400 hover:bg-amber-300 text-black shadow-amber-400/20'
                      }`}
                    >
                      {saving ? (
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>{saving ? 'Saving...' : `Save & Confirm ${isQuoteType ? 'Quotation' : isProformaType ? 'Proforma' : 'Tax Invoice'}`}</span>
                    </button>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              MODE 2: EXACT PRINTABLE A4 COMMERCIAL OUTPUT
             ════════════════════════════════════════════════════════════════════ */}
          {previewTab && (
            <div
              ref={printRef}
              id="printable-invoice"
              className="w-full max-w-[850px] bg-white text-[#1e293b] shadow-2xl p-8 sm:p-12 relative text-[11px] leading-relaxed font-sans border border-slate-200 min-h-[1100px] flex flex-col justify-between"
              style={{ color: '#1e293b', backgroundColor: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
            >
              {/* Background Watermark */}
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.09] overflow-hidden z-0 select-none"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                <img
                  src="/assets/murugan_logo.png"
                  alt="Murugan Enterprises Watermark"
                  className="w-[520px] h-[520px] object-contain select-none"
                />
              </div>

              {/* Document Content */}
              <div className="relative z-10 space-y-7">

                {/* 1. Header: Logo Left, Title Right */}
                <div className="flex justify-between items-start">
                  <div>
                    <img
                      src="/assets/murugan_logo.png"
                      alt="Murugan Enterprises"
                      className="w-14 h-14 object-contain rounded-full border border-slate-300 shadow-xs"
                    />
                  </div>
                  <div className="text-right">
                    <h1 className="text-3xl font-light tracking-tight text-[#1e293b] uppercase">
                      {docTypeTitle}
                    </h1>
                  </div>
                </div>

                {/* 2. Details Grid */}
                <div className="grid grid-cols-12 gap-6 text-[11px] leading-snug">
                  <div className="col-span-4 space-y-0.5">
                    <p className="text-[10px] text-slate-500 mb-1">{isQuoteType ? "Quotation From" : "Billed By"}</p>
                    <p className="font-bold text-[#0f172a] text-xs">MURUGAN ENTERPRISES</p>
                    <p className="text-slate-600">36/4, Ambasamudram to Tenkasi main road, ALWARKURICHI,</p>
                    <p className="text-slate-600">Tamil Nadu, India - 627412</p>
                    <p className="text-slate-600 pt-1">GSTIN: <span className="text-[#0f172a]">33KRQPS8169P1ZE</span></p>
                    <p className="text-slate-600">PAN: <span className="text-[#0f172a]">KRQPS8169P</span></p>
                    <p className="text-slate-600 pt-1">Phone: +91 90252 68869</p>
                  </div>

                  <div className="col-span-4 space-y-0.5">
                    <p className="text-[10px] text-slate-500 mb-1">{isQuoteType ? "Quotation For" : "Billed To"}</p>
                    <p className="font-bold text-[#0f172a] text-xs uppercase leading-tight">{schoolName || '—'}</p>
                    <div className="text-slate-600 uppercase whitespace-pre-line text-[10.5px]">{address || '—'}</div>
                    <p className="text-slate-600 text-[10.5px]">{district || 'Tamil Nadu, India'}</p>
                    <p className="text-slate-600 pt-1">Contact: {contactPerson || '—'} {phone ? `(${phone})` : ''}</p>
                  </div>

                  <div className="col-span-4 space-y-1 text-right">
                    <div className="flex justify-between">
                      <span className="text-slate-500">{isQuoteType ? "Quotation No:" : "Invoice No:"}</span>
                      <span className="text-[#0f172a] font-medium">{docNumber || 'NEW'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Date:</span>
                      <span className="text-[#0f172a] font-medium">{docDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{isQuoteType ? "Valid Till:" : "Due Date:"}</span>
                      <span className="text-[#0f172a] font-medium">{dueDate}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200">
                      <span className="text-slate-500">Canvasser:</span>
                      <span className="text-[#0f172a] font-bold">{canvasserName || 'Canvasser'}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Items Table */}
                <table className="w-full text-left border-collapse border border-slate-300 text-[10.5px]">
                  <thead>
                    <tr className="bg-slate-100 text-[#0f172a] font-semibold border-b border-slate-300">
                      <th className="py-2 px-2 text-center w-8 border-r border-slate-300">#</th>
                      <th className="py-2 px-3 border-r border-slate-300">Item Name</th>
                      {showSizeColumn && <th className="py-2 px-2 text-center w-16 border-r border-slate-300">Size</th>}
                      <th className="py-2 px-2 text-center w-16 border-r border-slate-300">HSN</th>
                      <th className="py-2 px-2 text-center w-14 border-r border-slate-300">GST %</th>
                      <th className="py-2 px-2 text-center w-14 border-r border-slate-300">Qty</th>
                      <th className="py-2 px-2 text-right w-18 border-r border-slate-300">Rate</th>
                      <th className="py-2 px-2 text-right w-20 border-r border-slate-300">Amount</th>
                      <th className="py-2 px-3 text-right w-24">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {calculatedItems.map((item, idx) => {
                      const currentGroup = useGroups ? (item.group_name || 'GENERAL') : '';
                      const prevGroup = idx > 0 && useGroups ? (calculatedItems[idx - 1].group_name || 'GENERAL') : '';
                      const showGroupHeader = useGroups && (idx === 0 || currentGroup !== prevGroup);
                      return (
                        <React.Fragment key={idx}>
                          {showGroupHeader && (
                            <tr className="bg-slate-50 border-y border-slate-300">
                              <td colSpan={showSizeColumn ? 9 : 8} className="py-1.5 px-3 font-bold uppercase tracking-wider text-[10px] text-[#0f172a]">
                                {currentGroup}
                              </td>
                            </tr>
                          )}
                          <tr>
                            <td className="py-2 px-2 text-center border-r border-slate-300 text-slate-500 font-mono">{idx + 1}</td>
                            <td className="py-2 px-3 border-r border-slate-300 font-medium text-[#0f172a]">{item.name || 'Custom Item'}</td>
                            {showSizeColumn && <td className="py-2 px-2 text-center border-r border-slate-300 font-mono">{item.size || '-'}</td>}
                            <td className="py-2 px-2 text-center border-r border-slate-300 font-mono">{item.hsn || '-'}</td>
                            <td className="py-2 px-2 text-center border-r border-slate-300 font-mono">{item.gst_rate}%</td>
                            <td className="py-2 px-2 text-center border-r border-slate-300 font-mono font-medium">{item.quantity} {item.unit}</td>
                            <td className="py-2 px-2 text-right border-r border-slate-300 font-mono tabular-nums">{formatINR(item.unit_rate)}</td>
                            <td className="py-2 px-2 text-right border-r border-slate-300 font-mono tabular-nums">{formatINR(item.amount)}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#0f172a]">{formatINR(item.total)}</td>
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>

                {/* 4. Bottom Calculations Grid */}
                <div className="grid grid-cols-12 gap-6 pt-2">
                  <div className="col-span-7 space-y-2 text-[10px] text-slate-600">
                    <p className="font-bold text-[#0f172a]">Bank Details:</p>
                    <p>State Bank of India • Acc: 44909857955 • IFSC: SBIN0002189 • Alwarkurichi Branch</p>
                    <p className="pt-2 font-bold text-[#0f172a]">Terms & Conditions:</p>
                    <p>01 Delivery charges additional • 02 50% advance before dispatch • 03 50% balance before delivery.</p>
                  </div>

                  <div className="col-span-5 space-y-1.5 text-right font-mono tabular-nums text-[10.5px]">
                    <div className="flex justify-between text-slate-600">
                      <span>Items Subtotal:</span>
                      <span>{formatINR(subtotal)}</span>
                    </div>
                    {parsedDiscount > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Discounts:</span>
                        <span>-{formatINR(parsedDiscount)}</span>
                      </div>
                    )}
                    {parsedExtra > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Extra Charges:</span>
                        <span>+{formatINR(parsedExtra)}</span>
                      </div>
                    )}
                    {parsedDelivery > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Delivery Charges:</span>
                        <span>+{formatINR(parsedDelivery)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#0f172a] font-bold pt-1 border-t border-slate-300">
                      <span>Taxable Amount:</span>
                      <span>{formatINR(taxableAmount)}</span>
                    </div>
                    {isInterState ? (
                      <div className="flex justify-between text-slate-600">
                        <span>IGST:</span>
                        <span>{formatINR(totalIgst)}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>CGST:</span>
                          <span>{formatINR(totalCgst)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>SGST:</span>
                          <span>{formatINR(totalSgst)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Round Off:</span>
                      <span>{roundUpVal < 0 ? `- ₹${roundUpFormatted}` : `+ ₹${roundUpFormatted}`}</span>
                    </div>
                    <div className="flex justify-between items-center px-3 py-2 bg-slate-900 text-white font-bold text-xs rounded-lg mt-2">
                      <span>Grand Total:</span>
                      <span>{formatINR(grandTotal)}</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Bottom Footer */}
              <div className="pt-8 text-center text-[9px] text-slate-400 relative z-10 border-t border-slate-200">
                <p>This is an electronically generated document issued by Murugan Enterprises.</p>
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
