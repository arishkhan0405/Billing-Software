import React, { useEffect, useState } from 'react';
import { Truck, RotateCcw, ShoppingBag, Plus } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';

export default function Operations() {
  const [tab, setTab] = useState('deliveries'); // 'deliveries' | 'purchases' | 'returns'
  const [deliveries, setDeliveries] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [returns, setReturns] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // Purchase form
  const [purSupplier, setPurSupplier] = useState('');
  const [purPhone, setPurPhone] = useState('');
  const [purProductId, setPurProductId] = useState('');
  const [purQty, setPurQty] = useState(1);
  const [purEmptySent, setPurEmptySent] = useState(0);
  const [purCost, setPurCost] = useState(0);

  // Return form
  const [retInvoiceId, setRetInvoiceId] = useState('');
  const [retCustomerId, setRetCustomerId] = useState('');
  const [retProductId, setRetProductId] = useState('');
  const [retQty, setRetQty] = useState(1);
  const [retRefund, setRetRefund] = useState(0);
  const [retMode, setRetMode] = useState('cash');
  const [retReason, setRetReason] = useState('');

  const loadAll = async () => {
    const [dRes, pRes, rRes, prodRes, custRes, invRes] = await Promise.all([
      apiRequest('/api/deliveries'),
      apiRequest('/api/purchases'),
      apiRequest('/api/returns'),
      apiRequest('/api/products'),
      apiRequest('/api/customers'),
      apiRequest('/api/invoices?limit=50'),
    ]);
    setDeliveries(dRes.deliveries || []);
    setPurchases(pRes.purchases || []);
    setReturns(rRes.returns || []);
    setProducts(prodRes.products || []);
    setCustomers(custRes.customers || []);
    setInvoices(invRes.invoices || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateDelivery = async (id, status, driverName, vehicle) => {
    await apiRequest(`/api/deliveries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        driver_name: driverName,
        vehicle_number: vehicle,
      }),
    });
    loadAll();
  };

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    if (!purProductId) return;
    await apiRequest('/api/purchases', {
      method: 'POST',
      body: JSON.stringify({
        supplier_name: purSupplier,
        supplier_phone: purPhone || null,
        paid_amount: Number(purCost) * Number(purQty),
        items: [
          {
            product_id: Number(purProductId),
            quantity: Number(purQty),
            empty_sent_qty: Number(purEmptySent) || 0,
            unit_cost: Number(purCost),
          },
        ],
      }),
    });
    setPurSupplier('');
    setPurPhone('');
    setPurQty(1);
    setPurEmptySent(0);
    loadAll();
  };

  const handleCreateReturn = async (e) => {
    e.preventDefault();
    if (!retProductId) return;
    await apiRequest('/api/returns', {
      method: 'POST',
      body: JSON.stringify({
        invoice_id: retInvoiceId ? Number(retInvoiceId) : null,
        customer_id: retCustomerId ? Number(retCustomerId) : null,
        product_id: Number(retProductId),
        quantity: Number(retQty),
        refund_amount: Number(retRefund),
        refund_mode: retMode,
        reason: retReason || null,
      }),
    });
    setRetQty(1);
    setRetRefund(0);
    setRetReason('');
    loadAll();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Purchases, Sales Returns & Delivery
        </h1>
        <p className="text-sm text-slate-500">
          Manage supplier stock inward, customer sales returns, and cylinder/battery delivery dispatch
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'deliveries', label: 'Delivery Management', icon: Truck },
          { id: 'purchases', label: 'Purchase Inward', icon: ShoppingBag },
          { id: 'returns', label: 'Sales Returns', icon: RotateCcw },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'deliveries' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Customer & Address</th>
                  <th className="px-4 py-3">Driver / Vehicle</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No scheduled deliveries yet. Enable delivery during billing!
                    </td>
                  </tr>
                ) : (
                  deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-semibold text-blue-700">
                        {d.invoice_number}
                        <p className="text-xs font-normal text-slate-500">
                          {formatCurrency(d.total_amount)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{d.customer_name}</p>
                        <p className="text-xs text-slate-500">
                          {d.delivery_address || 'Address not specified'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {d.driver_name || 'Unassigned'} {d.vehicle_number ? `(${d.vehicle_number})` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                            d.status === 'delivered'
                              ? 'bg-emerald-100 text-emerald-700'
                              : d.status === 'out_for_delivery'
                              ? 'bg-blue-100 text-blue-700'
                              : d.status === 'cancelled'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {d.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {d.status === 'pending' && (
                            <button
                              onClick={() =>
                                updateDelivery(d.id, 'out_for_delivery', 'Delivery Van 1', 'MH-12-AB-1020')
                              }
                              className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Dispatch
                            </button>
                          )}
                          {d.status !== 'delivered' && d.status !== 'cancelled' && (
                            <button
                              onClick={() => updateDelivery(d.id, 'delivered', d.driver_name, d.vehicle_number)}
                              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Mark Delivered
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'purchases' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreatePurchase}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
          >
            <h3 className="text-base font-bold text-slate-900">Record Supplier Purchase</h3>
            <input
              required
              value={purSupplier}
              onChange={(e) => setPurSupplier(e.target.value)}
              placeholder="Supplier / Plant Name *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={purPhone}
              onChange={(e) => setPurPhone(e.target.value)}
              placeholder="Supplier Phone"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              required
              value={purProductId}
              onChange={(e) => {
                setPurProductId(e.target.value);
                const p = products.find((x) => String(x.id) === e.target.value);
                if (p) setPurCost(p.purchase_price);
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Product *</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {p.stock_qty})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-slate-500">Qty In</label>
                <input
                  type="number"
                  min="1"
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-500">Empty Sent</label>
                <input
                  type="number"
                  min="0"
                  value={purEmptySent}
                  onChange={(e) => setPurEmptySent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-slate-500">Unit Cost</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={purCost}
                  onChange={(e) => setPurCost(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" /> Add Purchase & Update Stock
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">Purchase #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total (incl. GST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-blue-700">{p.purchase_number}</td>
                    <td className="px-4 py-3">{p.supplier_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(p.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'returns' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateReturn}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
          >
            <h3 className="text-base font-bold text-slate-900">Record Sales Return</h3>
            <select
              value={retInvoiceId}
              onChange={(e) => setRetInvoiceId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Link Invoice (Optional)</option>
              {invoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoice_number} — {inv.customer_name}
                </option>
              ))}
            </select>
            <select
              value={retCustomerId}
              onChange={(e) => setRetCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Customer (For Credit Adjust)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              required
              value={retProductId}
              onChange={(e) => {
                setRetProductId(e.target.value);
                const p = products.find((x) => String(x.id) === e.target.value);
                if (p) setRetRefund(p.sale_price);
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select Returned Product *</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                value={retQty}
                onChange={(e) => setRetQty(e.target.value)}
                placeholder="Qty"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={retRefund}
                onChange={(e) => setRetRefund(e.target.value)}
                placeholder="Refund (₹)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <select
              value={retMode}
              onChange={(e) => setRetMode(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="cash">Cash Refund</option>
              <option value="upi">UPI Refund</option>
              <option value="credit_adjust">Adjust Customer Ledger</option>
            </select>
            <input
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              placeholder="Reason for return"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Submit Return
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">Return #</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returns.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold text-blue-700">{r.return_number}</td>
                    <td className="px-4 py-3">{r.product_name}</td>
                    <td className="px-4 py-3">{r.quantity}</td>
                    <td className="px-4 py-3 text-xs uppercase">{r.refund_mode}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(r.refund_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
