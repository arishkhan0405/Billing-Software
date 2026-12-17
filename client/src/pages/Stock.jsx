import React, { useEffect, useState } from 'react';
import { Flame, BatteryCharging, Package, Plus, RefreshCw, X, Edit2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, CATEGORY_LABELS } from '../utils/format';

export default function Stock() {
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('gas'); // 'gas' | 'battery' | 'other'
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: 'gas_19kg',
    brand: '',
    unit: 'Cyl',
    hsn_code: '27111900',
    sale_price: 0,
    purchase_price: 0,
    gst_rate: 18,
    stock_qty: 0,
    empty_qty: 0,
    defective_qty: 0,
    min_stock_alert: 5,
    capacity_ah: '',
    warranty_months: 0,
    voltage: '12V',
  });

  const loadProducts = async () => {
    const res = await apiRequest('/api/products');
    setProducts(res.products || []);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = products.filter((p) => {
    if (tab === 'gas') return p.category === 'gas_19kg' || p.category === 'gas_5kg';
    if (tab === 'battery') return p.category === 'battery';
    return p.category === 'other';
  });

  const adjustStock = async (id, deltas) => {
    await apiRequest(`/api/products/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify(deltas),
    });
    loadProducts();
  };

  const openNew = () => {
    setEditing(null);
    setForm({
      sku: '',
      name: '',
      category: tab === 'gas' ? 'gas_19kg' : tab === 'battery' ? 'battery' : 'other',
      brand: '',
      unit: tab === 'gas' ? 'Cyl' : 'Nos',
      hsn_code: tab === 'gas' ? '27111900' : tab === 'battery' ? '85072000' : '84818090',
      sale_price: 0,
      purchase_price: 0,
      gst_rate: tab === 'battery' ? 28 : 18,
      stock_qty: 0,
      empty_qty: 0,
      defective_qty: 0,
      min_stock_alert: 5,
      capacity_ah: '',
      warranty_months: tab === 'battery' ? 36 : 0,
      voltage: tab === 'battery' ? '12V' : '',
    });
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      ...p,
      brand: p.brand || '',
      hsn_code: p.hsn_code || '',
      capacity_ah: p.capacity_ah || '',
      voltage: p.voltage || '',
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editing) {
      await apiRequest(`/api/products/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
    } else {
      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify(form),
      });
    }
    setShowForm(false);
    loadProducts();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Separate Gas & Battery Stock</h1>
          <p className="text-sm text-slate-500">
            Track filled/empty/defective LPG cylinders separately from Battery & Accessory inventory
          </p>
        </div>
        <button
          onClick={openNew}
          className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Separate Stock Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab('gas')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'gas'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
          }`}
        >
          <Flame className="h-4 w-4" />
          LPG Gas Cylinders (19 KG & 5 KG)
        </button>
        <button
          onClick={() => setTab('battery')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'battery'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
          }`}
        >
          <BatteryCharging className="h-4 w-4" />
          Batteries (Inverter / Auto)
        </button>
        <button
          onClick={() => setTab('other')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'other'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
          }`}
        >
          <Package className="h-4 w-4" />
          Regulators, Pipes & Others
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <th className="px-4 py-3">SKU / Product</th>
                <th className="px-4 py-3">Category / Brand</th>
                {tab === 'battery' && <th className="px-4 py-3">Specs & Warranty</th>}
                <th className="px-4 py-3 text-right">Sale Price</th>
                <th className="px-4 py-3 text-center">
                  {tab === 'gas' ? 'Filled Stock' : 'Available Stock'}
                </th>
                {tab === 'gas' && <th className="px-4 py-3 text-center">Empty Cylinders</th>}
                <th className="px-4 py-3 text-center">Defective</th>
                <th className="px-4 py-3 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      SKU: {p.sku} • GST {p.gst_rate}%
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                      {CATEGORY_LABELS[p.category]}
                    </span>
                    {p.brand && <p className="mt-1 text-slate-500">{p.brand}</p>}
                  </td>
                  {tab === 'battery' && (
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>
                        {p.capacity_ah || '-'} / {p.voltage || '12V'}
                      </p>
                      <p className="text-emerald-700">{p.warranty_months} Months Warranty</p>
                    </td>
                  )}
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatCurrency(p.sale_price)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${
                        p.stock_qty <= p.min_stock_alert
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {p.stock_qty} {p.unit}
                    </span>
                  </td>
                  {tab === 'gas' && (
                    <td className="px-4 py-3 text-center font-semibold text-blue-700">
                      {p.empty_qty}
                    </td>
                  )}
                  <td className="px-4 py-3 text-center text-red-600 font-semibold">
                    {p.defective_qty}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => adjustStock(p.id, { stock_delta: 1 })}
                        className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        title="Add 1 to Stock"
                      >
                        +1
                      </button>
                      {tab === 'gas' && p.empty_qty > 0 && (
                        <button
                          onClick={() =>
                            adjustStock(p.id, { stock_delta: 1, empty_delta: -1 })
                          }
                          className="flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          title="Refill 1 Empty Cylinder"
                        >
                          <RefreshCw className="h-3 w-3" /> Refill
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(p)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">SKU *</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="gas_19kg">19 KG Commercial Gas</option>
                  <option value="gas_5kg">5 KG Gas Cylinder</option>
                  <option value="battery">Battery</option>
                  <option value="other">Other Product</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Product Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Brand</label>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">HSN Code</label>
                <input
                  value={form.hsn_code}
                  onChange={(e) => setForm({ ...form, hsn_code: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Sale Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.sale_price}
                  onChange={(e) => setForm({ ...form, sale_price: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">GST Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.gst_rate}
                  onChange={(e) => setForm({ ...form, gst_rate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Stock Qty</label>
                <input
                  type="number"
                  value={form.stock_qty}
                  onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Empty Qty (Gas)</label>
                <input
                  type="number"
                  value={form.empty_qty}
                  onChange={(e) => setForm({ ...form, empty_qty: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              {form.category === 'battery' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Capacity (e.g. 150Ah)</label>
                    <input
                      value={form.capacity_ah}
                      onChange={(e) => setForm({ ...form, capacity_ah: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Warranty (Months)</label>
                    <input
                      type="number"
                      value={form.warranty_months}
                      onChange={(e) => setForm({ ...form, warranty_months: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                    />
                  </div>
                </>
              )}
            </div>
            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Save Product
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
