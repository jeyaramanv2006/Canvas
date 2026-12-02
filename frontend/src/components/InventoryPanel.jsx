import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Package, Search, Download, Plus, Edit2, Trash2, AlertTriangle,
  Eye, EyeOff, X, Boxes, ArrowUpDown, History, ArrowDownLeft, ArrowUpRight
} from 'lucide-react';
import { mockApi } from '../mockApi';
import AestheticSelect from './AestheticSelect';
import ConfirmationModal from './ConfirmationModal';
import { cn } from '../lib/utils';

export default function InventoryPanel({
  items = [],
  onRefresh,
  showToast,
  formatINR,
  showActionsColumn,
  setShowActionsColumn,
  hideSummaryCards = false
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updated_desc');

  const [auditItem, setAuditItem] = useState(null);
  const [auditMovements, setAuditMovements] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditDirectionFilter, setAuditDirectionFilter] = useState('ALL');
  const [auditSortBy, setAuditSortBy] = useState('newest');

  const [globalAuditOpen, setGlobalAuditOpen] = useState(false);
  const [globalAuditMovements, setGlobalAuditMovements] = useState([]);
  const [globalAuditLoading, setGlobalAuditLoading] = useState(false);
  const [globalAuditSearch, setGlobalAuditSearch] = useState('');
  const [globalAuditDir, setGlobalAuditDir] = useState('ALL');
  const [globalAuditSource, setGlobalAuditSource] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    hsn: '',
    unit: 'pcs',
    gst_rate: '5',
    purchase_price: '',
    sale_price: '',
    opening_stock: '',
    reorder_level: '10',
    notes: ''
  });

  const categoryOptions = useMemo(() => {
    const cats = Array.from(new Set(items.map(i => i.category).filter(Boolean))).sort();
    return [{ value: 'All', label: 'All Categories' }, ...cats.map(c => ({ value: c, label: c }))];
  }, [items]);

  const filteredItems = useMemo(() => {
    const list = items.filter(it => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q ||
        (it.name || '').toLowerCase().includes(q) ||
        (it.sku || '').toLowerCase().includes(q) ||
        (it.hsn || '').toLowerCase().includes(q) ||
        (it.category || '').toLowerCase().includes(q);
      const matchCat = categoryFilter === 'All' || it.category === categoryFilter;
      const cur = Number(it.current_stock ?? 0);
      const reorder = Number(it.reorder_level ?? 10);
      const matchStock = stockFilter === 'All' ||
        (stockFilter === 'In Stock' && cur > reorder) ||
        (stockFilter === 'Low Stock' && cur > 0 && cur <= reorder) ||
        (stockFilter === 'Out of Stock' && cur <= 0);
      return matchSearch && matchCat && matchStock;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'stock_desc') return (Number(b.current_stock) || 0) - (Number(a.current_stock) || 0);
      if (sortBy === 'stock_asc') return (Number(a.current_stock) || 0) - (Number(b.current_stock) || 0);
      if (sortBy === 'purchased_desc') return (Number(b.purchased_qty) || 0) - (Number(a.purchased_qty) || 0);
      if (sortBy === 'sold_desc') return (Number(b.sold_qty) || 0) - (Number(a.sold_qty) || 0);
      return new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0);
    });
  }, [items, searchTerm, categoryFilter, stockFilter, sortBy]);

  const handleOpenAudit = async (item) => {
    setAuditItem(item);
    setAuditDirectionFilter('ALL');
    setAuditSortBy('newest');
    setAuditLoading(true);
    try {
      const rows = await mockApi.getInventoryMovements(item.id);
      setAuditMovements(Array.isArray(rows) ? rows : []);
    } catch {
      setAuditMovements([]);
    } finally {
      setAuditLoading(false);
    }
  };

  const handleOpenGlobalAudit = async () => {
    setGlobalAuditOpen(true);
    setGlobalAuditDir('ALL');
    setGlobalAuditSource('ALL');
    setGlobalAuditSearch('');
    setGlobalAuditLoading(true);
    try {
      const rows = await mockApi.getAllInventoryMovements();
      setGlobalAuditMovements(Array.isArray(rows) ? rows : []);
    } catch {
      setGlobalAuditMovements([]);
    } finally {
      setGlobalAuditLoading(false);
    }
  };

  const filteredGlobalAudit = useMemo(() => {
    const q = globalAuditSearch.toLowerCase().trim();
    return globalAuditMovements.filter(m => {
      if (globalAuditDir !== 'ALL' && m.direction !== globalAuditDir) return false;
      if (globalAuditSource === 'INVOICE' && m.source_type !== 'INVOICE') return false;
      if (globalAuditSource === 'PURCHASE' && m.source_type !== 'PURCHASE') return false;
      if (globalAuditSource === 'MANUAL' && ['INVOICE', 'PURCHASE'].includes(m.source_type)) return false;
      if (!q) return true;
      return (
        (m.item_name || '').toLowerCase().includes(q) ||
        (m.actor_name || '').toLowerCase().includes(q) ||
        (m.reference_id || '').toLowerCase().includes(q) ||
        (m.party_name || '').toLowerCase().includes(q)
      );
    });
  }, [globalAuditMovements, globalAuditDir, globalAuditSource, globalAuditSearch]);

  const filteredAuditMovements = useMemo(() => {
    const list = auditMovements.filter(m =>
      auditDirectionFilter === 'ALL' || m.direction === auditDirectionFilter
    );
    return [...list].sort((a, b) => {
      if (auditSortBy === 'oldest') {
        return new Date(a.movement_date || a.created_at || 0) - new Date(b.movement_date || b.created_at || 0);
      }
      if (auditSortBy === 'qty_desc') {
        return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
      }
      return new Date(b.movement_date || b.created_at || 0) - new Date(a.movement_date || a.created_at || 0);
    });
  }, [auditMovements, auditDirectionFilter, auditSortBy]);

  const metrics = useMemo(() => {
    const totalSKUs = items.length;
    const totalUnits = items.reduce((s, i) => s + Math.max(0, Number(i.current_stock || 0)), 0);
    const totalValue = items.reduce((s, i) => s + (Math.max(0, Number(i.current_stock || 0)) * Number(i.purchase_price || 0)), 0);
    const lowStockCount = items.filter(i => Number(i.current_stock || 0) <= Number(i.reorder_level || 10)).length;
    return { totalSKUs, totalUnits, totalValue, lowStockCount };
  }, [items]);

  const generateNextSku = (existingItems = items) => {
    const existingSet = new Set(
      (existingItems || []).map(i => String(i.sku || '').trim().toUpperCase()).filter(Boolean)
    );
    let maxNum = 0;
    (existingItems || []).forEach(i => {
      const m = String(i.sku || '').match(/(\d+)\s*$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    let nextNum = Math.max(maxNum + 1, (existingItems || []).length + 1);
    let candidate = `SKU-${String(nextNum).padStart(4, '0')}`;
    while (existingSet.has(candidate)) {
      nextNum += 1;
      candidate = `SKU-${String(nextNum).padStart(4, '0')}`;
    }
    return candidate;
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      sku: generateNextSku(items),
      category: '',
      hsn: '',
      unit: 'pcs',
      gst_rate: '5',
      purchase_price: '',
      sale_price: '',
      opening_stock: '',
      reorder_level: '10',
      notes: ''
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      sku: item.sku || '',
      category: item.category || '',
      hsn: item.hsn || '',
      unit: item.unit || 'pcs',
      gst_rate: item.gst_rate !== undefined && item.gst_rate !== null ? String(item.gst_rate) : '',
      purchase_price: item.purchase_price ? String(item.purchase_price) : '',
      sale_price: item.sale_price ? String(item.sale_price) : '',
      opening_stock: item.opening_stock ? String(item.opening_stock) : '',
      reorder_level: item.reorder_level ? String(item.reorder_level) : '',
      notes: item.notes || ''
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Item name is required.');
      return;
    }
    setSaving(true);
    try {
      const resolvedSku = (formData.sku || '').trim() || (!editingItem ? generateNextSku(items) : '');
      const payload = {
        ...formData,
        sku: resolvedSku,
        name: formData.name.trim(),
        category: formData.category.trim() || 'General',
        gst_rate: Number(formData.gst_rate) || 0,
        purchase_price: Number(formData.purchase_price) || 0,
        sale_price: Number(formData.sale_price) || 0,
        opening_stock: Number(formData.opening_stock) || 0,
        reorder_level: Number(formData.reorder_level) || 10
      };
      if (editingItem) {
        await mockApi.updateInventoryItem(editingItem.id, payload);
        showToast(`Updated "${payload.name}" in inventory.`);
      } else {
        await mockApi.addInventoryItem(payload);
        showToast(`Added "${payload.name}" to inventory.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    setDeletingItem(item);
  };

  const confirmDeleteItem = async () => {
    if (!deletingItem) return;
    try {
      await mockApi.deleteInventoryItem(deletingItem.id);
      showToast(`Removed "${deletingItem.name}".`);
      setDeletingItem(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to delete inventory item.');
    }
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Name', 'SKU', 'Category', 'HSN', 'Unit', 'GST %', 'Purchase Price', 'Sale Price', 'Opening', 'Purchased', 'Sold', 'Current Stock'];
    const rows = filteredItems.map(i => [
      i.id, `"${i.name}"`, i.sku || '', `"${i.category || ''}"`, i.hsn || '', i.unit || 'pcs',
      i.gst_rate || 0, i.purchase_price || 0, i.sale_price || 0, i.opening_stock || 0,
      i.purchased_qty || 0, i.sold_qty || 0, i.current_stock || 0
    ]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `Virtual_Inventory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${filteredItems.length} inventory items to CSV.`);
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Cards */}
      {!hideSummaryCards && (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Catalog SKUs</span>
            <Boxes className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-white mt-1.5">{metrics.totalSKUs}</div>
          <div className="text-[11px] text-amber-400/90 mt-0.5">Tracked items</div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Total Units In Stock</span>
            <Package className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-xl font-black font-mono text-sky-300 mt-1.5">{metrics.totalUnits.toLocaleString('en-IN')}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">Live net digital stock</div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Stock Value (At Cost)</div>
          <div className="text-xl font-black font-mono text-emerald-400 mt-1.5">{formatINR(metrics.totalValue)}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">Purchased minus sold</div>
        </div>

        <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-2xl p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
            <span>Low / Out of Stock</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-xl font-black font-mono text-rose-400 mt-1.5">{metrics.lowStockCount}</div>
          <div className="text-[11px] text-gray-400 mt-0.5">At or below reorder level</div>
        </div>
      </div>
      )}

      {/* Master Inventory Table (Master School DB Style) */}
      <div className="bg-[#0c0d15]/85 border border-white/[0.08] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl backdrop-blur-2xl">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="text-xs text-white/60 shrink-0">
            Showing <strong className="text-white font-mono font-bold">{filteredItems.length}</strong> of <strong className="text-amber-400 font-mono font-bold">{items.length}</strong> Inventory Items
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-56 shrink-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search item, SKU, HSN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
              />
            </div>

            <div className="w-36 shrink-0">
              <AestheticSelect
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={categoryOptions}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-2 text-xs text-gray-200"
              />
            </div>

            <div className="w-36 shrink-0">
              <AestheticSelect
                value={stockFilter}
                onChange={setStockFilter}
                options={[
                  { value: 'All', label: 'Stock: All' },
                  { value: 'In Stock', label: 'In Stock' },
                  { value: 'Low Stock', label: 'Low Stock' },
                  { value: 'Out of Stock', label: 'Out of Stock' }
                ]}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-2 text-xs text-gray-200"
              />
            </div>

            <div className="w-40 shrink-0">
              <AestheticSelect
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: 'updated_desc', label: 'Sort: Recent' },
                  { value: 'name_asc', label: 'Sort: Name (A→Z)' },
                  { value: 'stock_desc', label: 'Sort: Stock (High→Low)' },
                  { value: 'stock_asc', label: 'Sort: Stock (Low→High)' },
                  { value: 'purchased_desc', label: 'Sort: Purchased' },
                  { value: 'sold_desc', label: 'Sort: Sold' }
                ]}
                icon={ArrowUpDown}
                size="sm"
                buttonClassName="bg-[#12141c] border-white/10 hover:border-amber-400/50 py-2 text-xs text-amber-300"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowActionsColumn(!showActionsColumn)}
              className={cn(
                "px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer select-none shrink-0",
                showActionsColumn
                  ? "bg-amber-400/20 text-amber-300 border-amber-400/40 font-bold"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white/70 hover:text-white"
              )}
            >
              {showActionsColumn ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5 text-gray-400" />}
              <span>Actions Bar: {showActionsColumn ? 'Visible' : 'Hidden'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenGlobalAudit}
              className="px-3 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition"
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-400/20 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Add Item</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/5">
          <table className="w-full text-left text-xs border-separate border-spacing-0">
            <thead>
              <tr className="bg-white/[0.03] border-b border-white/10 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-3 w-10 text-center align-middle">#</th>
                <th className="py-3 px-4 min-w-[200px] text-center align-middle">Item Name</th>
                <th className="py-3 px-3 text-center align-middle">Category</th>
                <th className="py-3 px-3 text-center align-middle">HSN</th>
                <th className="py-3 px-3 text-center align-middle">GST %</th>
                <th className="py-3 px-3 text-center align-middle">Buy Rate</th>
                <th className="py-3 px-3 text-center align-middle">Sell Rate</th>
                <th className="py-3 px-3 text-center align-middle">Purchased</th>
                <th className="py-3 px-3 text-center align-middle">Sold</th>
                <th className="py-3 px-3 text-center align-middle">Current Stock</th>
                <th className="py-3 px-3 text-center align-middle">Status</th>
                {showActionsColumn && (
                  <th className="py-3 px-4 text-center align-middle sticky right-0 bg-[#0c0d15] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-10px_0_15px_-3px_rgba(0,0,0,0.5)] min-w-[120px]">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={showActionsColumn ? 12 : 11} className="py-12 text-center text-gray-400">
                    <Package className="w-10 h-10 mx-auto mb-2 text-white/20" />
                    <p className="text-sm font-semibold text-white/60">No inventory items yet</p>
                    <p className="text-xs text-white/40 mt-1">Add items here or record a Purchase Bill / Tax Invoice to auto-track stock.</p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((it, idx) => {
                  const cur = Number(it.current_stock ?? 0);
                  const reorder = Number(it.reorder_level ?? 10);
                  const statusLabel = cur <= 0 ? 'Out of Stock' : cur <= reorder ? 'Low Stock' : 'In Stock';

                  return (
                    <tr
                      key={it.id}
                      onClick={() => handleOpenAudit(it)}
                      className="hover:bg-white/[0.03] transition-colors group cursor-pointer"
                      title="Click to view Stock In & Out audit trail"
                    >
                      <td className="py-6 px-3 text-center align-middle text-gray-500 font-mono text-xs">{idx + 1}</td>
                      <td className="py-6 px-4 text-center align-middle min-w-[200px]">
                        <div className="font-bold text-white uppercase tracking-tight text-xs">{it.name}</div>
                        {it.sku && <div className="text-[10px] font-mono text-gray-400 mt-0.5">{it.sku}</div>}
                      </td>
                      <td className="py-6 px-3 text-center align-middle text-gray-300 text-xs">{it.category || 'General'}</td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-sky-300 text-xs">{it.hsn || '-'}</td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-gray-300 text-xs">{Number(it.gst_rate || 0)}%</td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-gray-300 text-xs whitespace-nowrap">{formatINR(it.purchase_price || 0)}</td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-amber-300 text-xs whitespace-nowrap">{formatINR(it.sale_price || 0)}</td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-emerald-400 font-bold text-xs">
                        +{Number(it.purchased_qty || 0)} <span className="text-[10px] text-gray-500 font-normal">{it.unit}</span>
                      </td>
                      <td className="py-6 px-3 text-center align-middle font-mono text-rose-400 font-bold text-xs">
                        -{Number(it.sold_qty || 0)} <span className="text-[10px] text-gray-500 font-normal">{it.unit}</span>
                      </td>
                      <td className="py-6 px-3 text-center align-middle font-mono font-black text-white text-xs">
                        {cur} <span className="text-[10px] text-gray-400 font-normal">{it.unit}</span>
                      </td>
                      <td className="py-6 px-3 text-center align-middle whitespace-nowrap">
                        <span className={cn(
                          "font-bold text-xs uppercase tracking-wider",
                          statusLabel === 'In Stock' ? "text-emerald-400" :
                          statusLabel === 'Low Stock' ? "text-amber-400" :
                          "text-rose-400"
                        )}>
                          {statusLabel}
                        </span>
                      </td>
                      {showActionsColumn && (
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="py-6 px-4 text-center align-middle sticky right-0 bg-[#0c0d15] group-hover:bg-[#151722] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-10px_0_15px_-3px_rgba(0,0,0,0.5)]"
                        >
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenAudit(it)}
                              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-300 cursor-pointer"
                              title="Stock In/Out Audit"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(it)}
                              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-amber-400 cursor-pointer"
                              title="Edit Item"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(it)}
                              className="p-1.5 rounded-lg hover:bg-rose-500/15 text-gray-400 hover:text-rose-400 cursor-pointer"
                              title="Delete Item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Inventory Item Modal */}
      {modalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleSave}
            className="relative w-full max-w-lg md:max-w-4xl lg:max-w-5xl md:h-[600px] md:max-h-[85vh] bg-[#12141f] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl z-10 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                {editingItem ? `Edit ${editingItem.name}` : 'Add Inventory Item'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body: 2 Columns on PC */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto flex-1 py-3 pr-1 scrollbar-thin scrollbar-thumb-white/10">
              {/* Left Column: Basic Information & Codes */}
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Item Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Navy School Socks (Size 5)"
                    value={formData.name}
                    onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                    className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Category</label>
                    <input
                      type="text"
                      placeholder="e.g. Socks, Shoes, Uniforms"
                      value={formData.category}
                      onChange={(e) => setFormData(p => ({ ...p, category: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1 flex items-center justify-between">
                      <span>SKU / Code</span>
                      <span className="text-[9px] font-mono text-amber-400/80 normal-case">Auto-generated</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Auto SKU"
                      value={formData.sku}
                      onChange={(e) => setFormData(p => ({ ...p, sku: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-amber-300 placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">HSN / SAC</label>
                    <input
                      type="text"
                      placeholder="e.g. 611595"
                      value={formData.hsn}
                      onChange={(e) => setFormData(p => ({ ...p, hsn: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Unit</label>
                    <input
                      type="text"
                      placeholder="pcs / prs"
                      value={formData.unit}
                      onChange={(e) => setFormData(p => ({ ...p, unit: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Pricing & Inventory Thresholds */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Purchase Price (₹)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={formData.purchase_price}
                      onChange={(e) => setFormData(p => ({ ...p, purchase_price: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Sale Price (₹)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={formData.sale_price}
                      onChange={(e) => setFormData(p => ({ ...p, sale_price: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">GST %</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="5"
                    value={formData.gst_rate}
                    onChange={(e) => setFormData(p => ({ ...p, gst_rate: e.target.value }))}
                    className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Opening Stock</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="0"
                      value={formData.opening_stock}
                      onChange={(e) => setFormData(p => ({ ...p, opening_stock: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">Low Stock Alert Level</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="10"
                      value={formData.reorder_level}
                      onChange={(e) => setFormData(p => ({ ...p, reorder_level: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>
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
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider cursor-pointer shadow-lg shadow-amber-400/20 active:scale-[0.99] transition-all disabled:opacity-50"
              >
                {saving ? 'Saving...' : (editingItem ? 'Update Item' : 'Add to Inventory')}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* In-App Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deletingItem}
        title="Remove Inventory Item"
        message={deletingItem ? `Remove "${deletingItem.name}" from inventory?` : ''}
        confirmText="Remove"
        cancelText="Cancel"
        isDanger={true}
        onConfirm={confirmDeleteItem}
        onCancel={() => setDeletingItem(null)}
      />

      {/* Stock In & Out Audit Detail Modal */}
      {auditItem && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={() => setAuditItem(null)} />
          <div className="relative w-full max-w-4xl max-h-[88vh] bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl z-10 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-extrabold">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight uppercase">
                    {auditItem.name}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Stock In &amp; Out Audit Trail · {auditItem.category || 'General'} · HSN: {auditItem.hsn || 'N/A'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditItem(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Stock Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 shrink-0">
              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-gray-400 block">Opening Stock</span>
                <span className="text-lg font-black text-white font-mono">{Number(auditItem.opening_stock || 0)} {auditItem.unit}</span>
              </div>
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-emerald-400 block">Total Stock IN</span>
                <span className="text-lg font-black text-emerald-400 font-mono">+{Number(auditItem.purchased_qty || 0)} {auditItem.unit}</span>
              </div>
              <div className="bg-rose-500/5 border border-rose-500/20 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-rose-400 block">Total Stock OUT</span>
                <span className="text-lg font-black text-rose-400 font-mono">-{Number(auditItem.sold_qty || 0)} {auditItem.unit}</span>
              </div>
              <div className="bg-amber-400/10 border border-amber-400/30 rounded-2xl p-3">
                <span className="text-[10px] font-bold uppercase text-amber-300 block">Current Balance</span>
                <span className="text-lg font-black text-amber-300 font-mono">{Number(auditItem.current_stock || 0)} {auditItem.unit}</span>
              </div>
            </div>

            {/* Filter & Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'All Movements' },
                  { id: 'IN', label: 'Stock IN' },
                  { id: 'OUT', label: 'Stock OUT' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAuditDirectionFilter(tab.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer",
                      auditDirectionFilter === tab.id
                        ? "bg-amber-400/20 text-amber-300 border-amber-400/40"
                        : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="w-40">
                <AestheticSelect
                  value={auditSortBy}
                  onChange={setAuditSortBy}
                  options={[
                    { value: 'newest', label: 'Sort: Newest' },
                    { value: 'oldest', label: 'Sort: Oldest' },
                    { value: 'qty_desc', label: 'Sort: Qty (High→Low)' }
                  ]}
                  icon={ArrowUpDown}
                  size="sm"
                  buttonClassName="bg-white/5 border-white/10 hover:border-amber-400/40 py-1.5 text-xs text-amber-300"
                />
              </div>
            </div>

            {/* Audit Movements Table */}
            <div className="flex-1 overflow-y-auto rounded-2xl border border-white/10 custom-scrollbar">
              {auditLoading ? (
                <div className="py-12 text-center text-xs text-gray-400">Loading stock audit trail...</div>
              ) : filteredAuditMovements.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No stock movements recorded yet for this item. Movements are logged automatically on Purchase Bills, Tax Invoices, and manual adjustments.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#141622] border-b border-white/10 text-[10px] uppercase tracking-wider text-gray-400">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Who</th>
                      <th className="py-2.5 px-3">Direction</th>
                      <th className="py-2.5 px-3">Source &amp; Ref</th>
                      <th className="py-2.5 px-3">From / To Party</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredAuditMovements.map(m => {
                      const isIn = m.direction === 'IN';
                      return (
                        <tr key={m.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 font-mono text-gray-300 whitespace-nowrap">
                            <div>{m.movement_date || (m.created_at ? m.created_at.slice(0, 10) : '-')}</div>
                            {m.created_at && <div className="text-[9px] text-gray-500">{new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-white">{m.actor_name || 'System'}</div>
                            {m.actor_role && <div className="text-[9px] uppercase text-gray-500">{m.actor_role}</div>}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                              isIn
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            )}>
                              {isIn ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                              {isIn ? 'STOCK IN' : 'STOCK OUT'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-white">{m.source_type}</div>
                            {m.reference_id && <div className="text-[10px] font-mono text-amber-300">{m.reference_id}</div>}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-gray-200">{m.party_name || '-'}</div>
                            {m.notes && <div className="text-[10px] text-gray-500">{m.notes}</div>}
                          </td>
                          <td className={cn(
                            "py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap",
                            isIn ? "text-emerald-400" : "text-rose-400"
                          )}>
                            {isIn ? '+' : '-'}{Number(m.quantity || 0)} {auditItem.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                            {Number(m.balance_after || 0)} {auditItem.unit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Global Stock Audit Modal (All Movements: Invoices, Bills, Manual) */}
      {globalAuditOpen && createPortal(
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 ui-backdrop-enter"
          onClick={() => setGlobalAuditOpen(false)}
        >
          <div
            className="bg-[#0e1018] border border-white/15 rounded-3xl p-5 sm:p-6 max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl ui-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center text-black font-extrabold">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight">Stock Audit Trail</h3>
                  <p className="text-xs text-gray-400">
                    Tracks who changed stock and when · Tax Invoices (OUT), Purchase Bills (IN) &amp; Manual Adjustments
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGlobalAuditOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 py-3 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'IN', label: 'Stock IN' },
                  { id: 'OUT', label: 'Stock OUT' }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setGlobalAuditDir(t.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer",
                      globalAuditDir === t.id
                        ? "bg-amber-400/20 text-amber-300 border-amber-400/40"
                        : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
                <div className="h-4 w-px bg-white/10 mx-1" />
                {[
                  { id: 'ALL', label: 'All Sources' },
                  { id: 'INVOICE', label: 'Tax Invoices' },
                  { id: 'PURCHASE', label: 'Purchase Bills' },
                  { id: 'MANUAL', label: 'Manual' }
                ].map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setGlobalAuditSource(s.id)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer",
                      globalAuditSource === s.id
                        ? "bg-sky-500/20 text-sky-300 border-sky-400/40"
                        : "bg-white/5 text-gray-400 border-white/10 hover:text-white"
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search item, user, ref..."
                  value={globalAuditSearch}
                  onChange={(e) => setGlobalAuditSearch(e.target.value)}
                  className="w-full bg-[#12141c] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rounded-2xl border border-white/10 custom-scrollbar">
              {globalAuditLoading ? (
                <div className="py-12 text-center text-xs text-gray-400">Loading full stock audit trail...</div>
              ) : filteredGlobalAudit.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No matching stock audit records found. Only Tax Invoices, Purchase Bills, and manual stock edits affect inventory.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#141622] border-b border-white/10 text-[10px] uppercase tracking-wider text-gray-400">
                    <tr>
                      <th className="py-2.5 px-3">When</th>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3">Who</th>
                      <th className="py-2.5 px-3">Direction</th>
                      <th className="py-2.5 px-3">Source &amp; Ref</th>
                      <th className="py-2.5 px-3">Party / Notes</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredGlobalAudit.map(m => {
                      const isIn = m.direction === 'IN';
                      return (
                        <tr key={m.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 font-mono text-gray-300 whitespace-nowrap">
                            <div>{m.movement_date || (m.created_at ? m.created_at.slice(0, 10) : '-')}</div>
                            {m.created_at && <div className="text-[9px] text-gray-500">{new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-white">{m.item_name}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-gray-200">{m.actor_name || 'System'}</div>
                            {m.actor_role && <div className="text-[9px] uppercase text-gray-500">{m.actor_role}</div>}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                              isIn
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            )}>
                              {isIn ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                              {isIn ? 'IN' : 'OUT'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-white">{m.source_type}</div>
                            {m.reference_id && <div className="text-[10px] font-mono text-amber-300">{m.reference_id}</div>}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-gray-200">{m.party_name || '-'}</div>
                            {m.notes && <div className="text-[10px] text-gray-500">{m.notes}</div>}
                          </td>
                          <td className={cn(
                            "py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap",
                            isIn ? "text-emerald-400" : "text-rose-400"
                          )}>
                            {isIn ? '+' : '-'}{Number(m.quantity || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                            {Number(m.balance_after || 0)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
