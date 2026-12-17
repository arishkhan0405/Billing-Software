import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  BatteryCharging,
  ArrowDownToLine,
  Plus,
  ChevronDown,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate, formatShortDate } from '../utils/format';

const CYLINDER_BRANDS = ['Indane', 'HP Gas', 'BharatGas', 'SuperGas', 'TotalGaz'];

const BATTERY_BRANDS = ['Exide', 'Luminous', 'Amaron', 'Microtek', 'Livguard', 'SF Sonic'];

const BATTERY_VARIETIES = [
  'Inverter Battery',
  'Automotive / Car',
  'Solar Battery',
  'Two-Wheeler',
  'UPS / SMF',
  'Commercial / Heavy',
];

const BATTERY_CAPACITIES = [
  '5Ah',
  '7Ah',
  '12Ah',
  '35Ah',
  '45Ah',
  '65Ah',
  '80Ah',
  '100Ah',
  '120Ah',
  '150Ah',
  '180Ah',
  '200Ah',
  '220Ah',
];

const WARRANTY_OPTIONS = [12, 18, 24, 36, 48, 60, 72];

export default function Inventory() {
  const [data, setData] = useState({ items: [], logs: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('cylinders'); // 'cylinders' | 'batteries'
  const [cylFilter, setCylFilter] = useState('all'); // 'all' | 'gas_19kg' | 'gas_5kg'
  const [varietyFilter, setVarietyFilter] = useState('all');
  const [capacityFilter, setCapacityFilter] = useState('all');

  // Top-right Add Dropdown
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef(null);
  const [addModalType, setAddModalType] = useState(null); // null | 'cylinder' | 'battery'

  // Cylinder Add Form
  const [cylForm, setCylForm] = useState({
    brand: 'Indane',
    cylinder_number: '',
    size: '19kg',
    received_date: new Date().toISOString().slice(0, 10),
    rate: 1750,
    is_full: true,
    quantity: 1,
  });

  // Battery Add Form
  const [batForm, setBatForm] = useState({
    brand: 'Exide',
    capacity_ah: '150Ah',
    variety: 'Inverter Battery',
    warranty_months: 48,
    name: '',
    sale_price: 14200,
    stock_qty: 1,
  });

  // Stock-In Modal
  const [stockInItem, setStockInItem] = useState(null);
  const [qtyIn, setQtyIn] = useState(1);
  const [emptySent, setEmptySent] = useState(0);
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');

  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleOutside = (e) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const loadInventory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/products/inventory-summary');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const cylinders = useMemo(() => {
    return (data.items || []).filter((i) => {
      if (cylFilter === 'all') return i.category === 'gas_19kg' || i.category === 'gas_5kg';
      return i.category === cylFilter;
    });
  }, [data.items, cylFilter]);

  const batteries = useMemo(() => {
    return (data.items || []).filter((i) => {
      if (i.category !== 'battery') return false;
      const vMatch = varietyFilter === 'all' || (i.variety || 'Other') === varietyFilter;
      const cMatch = capacityFilter === 'all' || (i.capacity_ah || '') === capacityFilter;
      return vMatch && cMatch;
    });
  }, [data.items, varietyFilter, capacityFilter]);

  const availableVarieties = useMemo(() => {
    const set = new Set(BATTERY_VARIETIES);
    (data.items || [])
      .filter((i) => i.category === 'battery' && i.variety)
      .forEach((i) => set.add(i.variety));
    return Array.from(set);
  }, [data.items]);

  const availableCapacities = useMemo(() => {
    const set = new Set(BATTERY_CAPACITIES);
    (data.items || [])
      .filter((i) => i.category === 'battery' && i.capacity_ah)
      .forEach((i) => set.add(i.capacity_ah));
    return Array.from(set);
  }, [data.items]);

  const openAddCylinder = () => {
    setAddMenuOpen(false);
    setCylForm({
      brand: 'Indane',
      cylinder_number: '',
      size: '19kg',
      received_date: new Date().toISOString().slice(0, 10),
      rate: 1750,
      is_full: true,
      quantity: 1,
    });
    setAddModalType('cylinder');
  };

  const openAddBattery = () => {
    setAddMenuOpen(false);
    setBatForm({
      brand: 'Exide',
      capacity_ah: '150Ah',
      variety: 'Inverter Battery',
      warranty_months: 48,
      name: '',
      sale_price: 14200,
      stock_qty: 1,
    });
    setAddModalType('battery');
  };

  const handleSaveCylinder = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const sizeLabel = cylForm.size === '19kg' ? '19 KG' : '5 KG';
      const qty = Math.max(1, Number(cylForm.quantity) || 1);
      const uniqueSuffix = Date.now().toString().slice(-5);
      const cylNo = cylForm.cylinder_number.trim();
      const sku = cylNo
        ? `CYL-${cylForm.size.toUpperCase()}-${cylNo.replace(/\s+/g, '-')}`
        : `CYL-${cylForm.size.toUpperCase()}-${uniqueSuffix}`;
      const name = `${cylForm.brand} ${sizeLabel} Cylinder${cylNo ? ` (#${cylNo})` : ''}`;

      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          sku,
          name,
          category: cylForm.size === '19kg' ? 'gas_19kg' : 'gas_5kg',
          brand: cylForm.brand,
          cylinder_number: cylNo || null,
          received_date: cylForm.received_date || null,
          unit: 'Cyl',
          hsn_code: '27111900',
          sale_price: Number(cylForm.rate) || 0,
          gst_rate: cylForm.size === '19kg' ? 18 : 5,
          stock_qty: cylForm.is_full ? qty : 0,
          empty_qty: cylForm.is_full ? 0 : qty,
        }),
      });

      setMsg(`Added ${name} (${cylForm.is_full ? 'Full' : 'Empty'})`);
      setAddModalType(null);
      setTab('cylinders');
      await loadInventory();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveBattery = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const uniqueSuffix = Date.now().toString().slice(-5);
      const modelName =
        batForm.name.trim() ||
        `${batForm.brand} ${batForm.capacity_ah} ${batForm.variety}`;
      const sku = `BAT-${batForm.brand.slice(0, 3).toUpperCase()}-${batForm.capacity_ah}-${uniqueSuffix}`;

      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          sku,
          name: modelName,
          category: 'battery',
          brand: batForm.brand,
          variety: batForm.variety,
          capacity_ah: batForm.capacity_ah,
          warranty_months: Number(batForm.warranty_months) || 0,
          voltage: '12V',
          unit: 'Nos',
          hsn_code: '85072000',
          sale_price: Number(batForm.sale_price) || 0,
          gst_rate: 28,
          stock_qty: Math.max(0, Number(batForm.stock_qty) || 0),
        }),
      });

      setMsg(`Added ${modelName} (${batForm.warranty_months} Months Warranty)`);
      setAddModalType(null);
      setTab('batteries');
      await loadInventory();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStockInSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await apiRequest(`/api/products/${stockInItem.id}/stock-in`, {
        method: 'POST',
        body: JSON.stringify({
          quantity_in: Number(qtyIn),
          empty_sent: Number(emptySent) || 0,
          supplier_name: supplier || null,
          notes: notes || null,
        }),
      });
      setMsg(`Added ${qtyIn} units to ${stockInItem.name}`);
      setStockInItem(null);
      setQtyIn(1);
      setEmptySent(0);
      setSupplier('');
      setNotes('');
      await loadInventory();
    } catch (err) {
      setError(err.message);
    }
  };

  const s19 = data.summary?.gas_19kg || {
    total_in: 0,
    current_stock: 0,
    empty_stock: 0,
    total_sold: 0,
  };
  const s5 = data.summary?.gas_5kg || {
    total_in: 0,
    current_stock: 0,
    empty_stock: 0,
    total_sold: 0,
  };
  const sBat = data.summary?.battery || {
    total_in: 0,
    current_stock: 0,
    total_sold: 0,
    defective_stock: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header with Top-Right Single Add Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory & Inward Tracking</h1>
          <p className="text-sm text-slate-500">
            Track 19 KG & 5 KG cylinder inward counts and Battery varieties & capacities
          </p>
        </div>

        <div className="relative" ref={addMenuRef}>
          <button
            type="button"
            onClick={() => setAddMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Add
            <ChevronDown className="h-4 w-4" />
          </button>

          {addMenuOpen && (
            <div className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
              <button
                type="button"
                onClick={openAddCylinder}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                <Flame className="h-4 w-4 text-blue-600" />
                Cylinders
              </button>
              <button
                type="button"
                onClick={openAddBattery}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                <BatteryCharging className="h-4 w-4 text-emerald-600" />
                Batteries
              </button>
            </div>
          )}
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards: 19KG, 5KG, Batteries */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-blue-700">19 KG Commercial Cylinders</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {s19.total_in} <span className="text-sm font-medium text-slate-500">Total IN</span>
              </p>
            </div>
            <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 p-2">
              <p className="text-slate-500">Filled</p>
              <p className="font-bold text-emerald-700">{s19.current_stock}</p>
            </div>
            <div className="rounded-lg bg-blue-50 p-2">
              <p className="text-slate-500">Empty</p>
              <p className="font-bold text-blue-700">{s19.empty_stock}</p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2">
              <p className="text-slate-500">Sold</p>
              <p className="font-bold text-slate-800">{s19.total_sold}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-indigo-700">5 KG Gas Cylinders</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {s5.total_in} <span className="text-sm font-medium text-slate-500">Total IN</span>
              </p>
            </div>
            <div className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 p-2">
              <p className="text-slate-500">Filled</p>
              <p className="font-bold text-emerald-700">{s5.current_stock}</p>
            </div>
            <div className="rounded-lg bg-blue-50 p-2">
              <p className="text-slate-500">Empty</p>
              <p className="font-bold text-blue-700">{s5.empty_stock}</p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2">
              <p className="text-slate-500">Sold</p>
              <p className="font-bold text-slate-800">{s5.total_sold}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-emerald-700">Batteries (All Varieties)</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {sBat.total_in} <span className="text-sm font-medium text-slate-500">Total IN</span>
              </p>
            </div>
            <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
              <BatteryCharging className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 p-2">
              <p className="text-slate-500">In Stock</p>
              <p className="font-bold text-emerald-700">{sBat.current_stock}</p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2">
              <p className="text-slate-500">Sold</p>
              <p className="font-bold text-slate-800">{sBat.total_sold}</p>
            </div>
            <div className="rounded-lg bg-red-50 p-2">
              <p className="text-slate-500">Defective</p>
              <p className="font-bold text-red-700">{sBat.defective_stock}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Switch Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab('cylinders')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'cylinders'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
          }`}
        >
          <Flame className="h-4 w-4" />
          19 KG & 5 KG Cylinders
        </button>
        <button
          onClick={() => setTab('batteries')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === 'batteries'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
          }`}
        >
          <BatteryCharging className="h-4 w-4" />
          Batteries (Variety & Capacity)
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading inventory...</div>
      ) : tab === 'cylinders' ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            {[
              { id: 'all', label: 'All Cylinders' },
              { id: 'gas_19kg', label: '19 KG Only' },
              { id: 'gas_5kg', label: '5 KG Only' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setCylFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  cylFilter === f.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">Cylinder & Brand</th>
                    <th className="px-4 py-3">Cylinder No.</th>
                    <th className="px-4 py-3 text-center">Size</th>
                    <th className="px-4 py-3">Received Date</th>
                    <th className="px-4 py-3 text-right">Rate</th>
                    <th className="px-4 py-3 text-center">Total IN</th>
                    <th className="px-4 py-3 text-center">Full</th>
                    <th className="px-4 py-3 text-center">Empty</th>
                    <th className="px-4 py-3 text-right">Stock In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cylinders.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.brand || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {c.cylinder_number || c.sku}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          {c.category === 'gas_19kg' ? '19 KG' : '5 KG'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.received_date ? formatShortDate(c.received_date) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatCurrency(c.sale_price)}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-blue-700">
                        {c.total_in}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-emerald-700">
                        {c.stock_qty}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-slate-700">
                        {c.empty_qty}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setStockInItem(c);
                            setQtyIn(1);
                            setEmptySent(0);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <ArrowDownToLine className="h-3.5 w-3.5" /> Stock In
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Variety & Capacity Filter Options */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500">
                Battery Variety
              </label>
              <select
                value={varietyFilter}
                onChange={(e) => setVarietyFilter(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-hidden focus:border-blue-600"
              >
                <option value="all">All Varieties</option>
                {availableVarieties.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500">
                Capacity (Ah)
              </label>
              <select
                value={capacityFilter}
                onChange={(e) => setCapacityFilter(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-hidden focus:border-blue-600"
              >
                <option value="all">All Capacities</option>
                {availableCapacities.map((cap) => (
                  <option key={cap} value={cap}>
                    {cap}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">Battery & Brand</th>
                    <th className="px-4 py-3">Variety</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Warranty</th>
                    <th className="px-4 py-3 text-center">Total IN</th>
                    <th className="px-4 py-3 text-center">In Stock</th>
                    <th className="px-4 py-3 text-right">Stock In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batteries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        No batteries match the selected variety/capacity.
                      </td>
                    </tr>
                  ) : (
                    batteries.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{b.name}</p>
                          <p className="text-xs text-slate-500">
                            {b.brand || '-'} • SKU: {b.sku}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                            {b.variety || 'General Battery'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                          {b.capacity_ah || '-'}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-emerald-700">
                          {b.warranty_months} Months
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-blue-700">
                          {b.total_in}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-emerald-700">
                          {b.stock_qty}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setStockInItem(b);
                              setQtyIn(1);
                              setEmptySent(0);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            <ArrowDownToLine className="h-3.5 w-3.5" /> Stock In
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Recent Stock Inward Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-base font-bold text-slate-900">Recent Stock Inward Entries</h2>
        {data.logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No inward entries recorded yet. Use the top-right "Add" menu or click "Stock In".
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2">Date</th>
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty IN</th>
                  <th className="py-2 text-center">Empty Sent</th>
                  <th className="py-2">Supplier / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 text-xs text-slate-500">{formatDate(l.created_at)}</td>
                    <td className="py-2 font-medium text-slate-900">
                      {l.product_name}
                      {l.variety ? ` (${l.variety} ${l.capacity_ah || ''})` : ''}
                    </td>
                    <td className="py-2 text-center font-bold text-emerald-700">
                      +{l.quantity_in}
                    </td>
                    <td className="py-2 text-center text-slate-600">{l.empty_sent}</td>
                    <td className="py-2 text-xs text-slate-500">
                      {l.supplier_name || '-'} {l.notes ? `• ${l.notes}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Cylinder Modal */}
      {addModalType === 'cylinder' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveCylinder}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-blue-700" />
                <h3 className="text-lg font-bold text-slate-900">Add Cylinder</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddModalType(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Brand *</label>
                <select
                  value={cylForm.brand}
                  onChange={(e) => setCylForm({ ...cylForm, brand: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {CYLINDER_BRANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cylinder Number</label>
                <input
                  type="text"
                  value={cylForm.cylinder_number}
                  onChange={(e) => setCylForm({ ...cylForm, cylinder_number: e.target.value })}
                  placeholder="e.g. CYL-19-101"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Size *</label>
                <select
                  value={cylForm.size}
                  onChange={(e) =>
                    setCylForm({
                      ...cylForm,
                      size: e.target.value,
                      rate: e.target.value === '19kg' ? 1750 : 520,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="19kg">19 KG Commercial</option>
                  <option value="5kg">5 KG Cylinder</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Received Date *</label>
                <input
                  type="date"
                  required
                  value={cylForm.received_date}
                  onChange={(e) => setCylForm({ ...cylForm, received_date: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cylinder Rate (₹) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={cylForm.rate}
                  onChange={(e) => setCylForm({ ...cylForm, rate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={cylForm.quantity}
                  onChange={(e) => setCylForm({ ...cylForm, quantity: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-2.5 font-semibold text-blue-900">
                  <input
                    type="checkbox"
                    checked={cylForm.is_full}
                    onChange={(e) => setCylForm({ ...cylForm, is_full: e.target.checked })}
                    className="h-4 w-4 rounded text-blue-700"
                  />
                  Full Cylinder (Uncheck if Empty)
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Save Cylinder
            </button>
          </form>
        </div>
      )}

      {/* Add Battery Modal */}
      {addModalType === 'battery' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveBattery}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-5 w-5 text-emerald-700" />
                <h3 className="text-lg font-bold text-slate-900">Add Battery</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddModalType(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Brand *</label>
                <select
                  value={batForm.brand}
                  onChange={(e) => setBatForm({ ...batForm, brand: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {BATTERY_BRANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Capacity *</label>
                <select
                  value={batForm.capacity_ah}
                  onChange={(e) => setBatForm({ ...batForm, capacity_ah: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {BATTERY_CAPACITIES.map((cap) => (
                    <option key={cap} value={cap}>
                      {cap}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Variety *</label>
                <select
                  value={batForm.variety}
                  onChange={(e) => setBatForm({ ...batForm, variety: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {BATTERY_VARIETIES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Warranty *</label>
                <select
                  value={batForm.warranty_months}
                  onChange={(e) => setBatForm({ ...batForm, warranty_months: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  {WARRANTY_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m} Months
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">
                  Model Name (Optional)
                </label>
                <input
                  type="text"
                  value={batForm.name}
                  onChange={(e) => setBatForm({ ...batForm, name: e.target.value })}
                  placeholder={`${batForm.brand} ${batForm.capacity_ah} ${batForm.variety}`}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Rate (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={batForm.sale_price}
                  onChange={(e) => setBatForm({ ...batForm, sale_price: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={batForm.stock_qty}
                  onChange={(e) => setBatForm({ ...batForm, stock_qty: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Save Battery
            </button>
          </form>
        </div>
      )}

      {/* Stock In Modal */}
      {stockInItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleStockInSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Record Stock Inward</h3>
              <button
                type="button"
                onClick={() => setStockInItem(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 rounded-xl bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-800">
              {stockInItem.name}
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Quantity Received (IN) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={qtyIn}
                  onChange={(e) => setQtyIn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              {stockInItem.category.startsWith('gas_') && (
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Empty Cylinders Sent to Plant
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={emptySent}
                    onChange={(e) => setEmptySent(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Supplier / Plant Name
                </label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Challan / Vehicle No."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Confirm Stock In
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
