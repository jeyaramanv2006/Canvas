import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Package, Search, Download, Plus, Edit2, Trash2, AlertTriangle,
  Eye, EyeOff, X, Boxes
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
  setShowActionsColumn
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');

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
    return items.filter(it => {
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
  }, [items, searchTerm, categoryFilter, stockFilter]);

  const metrics = useMemo(() => {
    const totalSKUs = items.length;
    const totalUnits = items.reduce((s, i) => s + Math.max(0, Number(i.current_stock || 0)), 0);
    const totalValue = items.reduce((s, i) => s + (Math.max(0, Number(i.current_stock || 0)) * Number(i.purchase_price || 0)), 0);
    const lowStockCount = items.filter(i => Number(i.current_stock || 0) <= Number(i.reorder_level || 10)).length;
    return { totalSKUs, totalUnits, totalValue, lowStockCount };
  }, [items]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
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
      const payload = {
        ...formData,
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
                    <tr key={it.id} className="hover:bg-white/[0.02] transition-colors group">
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
                        <td className="py-6 px-4 text-center align-middle sticky right-0 bg-[#0c0d15] group-hover:bg-[#151722] border-l border-white/30 shadow-[inset_1px_0_0_0_rgba(255,255,255,0.3),-10px_0_15px_-3px_rgba(0,0,0,0.5)]">
                          <div className="flex items-center justify-center gap-2">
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
                    <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">SKU / Code</label>
                    <input
                      type="text"
                      placeholder="e.g. SCK-NVY-05"
                      value={formData.sku}
                      onChange={(e) => setFormData(p => ({ ...p, sku: e.target.value }))}
                      className="w-full bg-[#0c0d15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-amber-400"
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
    </div>
  );
}
