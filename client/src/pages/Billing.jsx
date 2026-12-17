import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  AlertCircle,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, CATEGORY_LABELS } from '../utils/format';
import InvoicePrintModal from '../components/InvoicePrintModal';

export default function Billing() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');

  // Cart & Billing state
  const [cart, setCart] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('Walk-in Customer');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [deliveryRequired, setDeliveryRequired] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdInvoiceId, setCreatedInvoiceId] = useState(null);

  const loadData = async () => {
    const [pRes, cRes] = await Promise.all([
      apiRequest('/api/products'),
      apiRequest('/api/customers'),
    ]);
    setProducts(pRes.products || []);
    setCustomers(cRes.customers || []);
  };

  useEffect(() => {
    loadData().catch((e) => setError(e.message));
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catMatch = category === 'all' || p.category === category;
      const q = search.trim().toLowerCase();
      const qMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [products, category, search]);

  const addToCart = (prod) => {
    if (prod.stock_qty <= 0) {
      setError(`${prod.name} is out of stock.`);
      return;
    }
    setError('');
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        if (next[idx].quantity < prod.stock_qty) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        }
        return next;
      }
      return [
        ...prev,
        {
          product_id: prod.id,
          name: prod.name,
          category: prod.category,
          max_stock: prod.stock_qty,
          quantity: 1,
          empty_returned_qty: prod.category.startsWith('gas_') && prod.sku.includes('COM') || prod.sku.includes('FTL') ? 1 : 0,
          unit_price: Number(prod.sale_price),
          gst_rate: Number(prod.gst_rate),
          serial_number: '',
        },
      ];
    });
  };

  const updateCartItem = (productId, field, value) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product_id !== productId) return item;
        if (field === 'quantity') {
          const qty = Math.max(1, Math.min(item.max_stock, Number(value) || 1));
          return { ...item, quantity: qty };
        }
        return { ...item, [field]: value };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((i) => i.product_id !== productId));
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let gst = 0;
    for (const item of cart) {
      const base = Number(item.unit_price) * Number(item.quantity);
      const itemGst = (base * Number(item.gst_rate)) / 100;
      subtotal += base;
      gst += itemGst;
    }
    const disc = Math.max(0, Number(discount) || 0);
    const grandTotal = Math.max(0, subtotal - disc + gst);
    let paid = 0;
    if (paymentMethod === 'cash' || paymentMethod === 'upi') paid = grandTotal;
    else if (paymentMethod === 'partial') paid = Math.min(grandTotal, Math.max(0, Number(paidAmount) || 0));
    const balance = Math.max(0, grandTotal - paid);

    return { subtotal, gst, discount: disc, grandTotal, paid, balance };
  }, [cart, discount, paymentMethod, paidAmount]);

  const selectedCustomer = customers.find((c) => String(c.id) === String(selectedCustomerId));

  const handleCustomerChange = (cid) => {
    setSelectedCustomerId(cid);
    const cust = customers.find((c) => String(c.id) === String(cid));
    if (cust && cust.address) {
      setDeliveryAddress(cust.address);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (cart.length === 0) {
      setError('Add at least one product to the invoice.');
      return;
    }
    if (totals.balance > 0 && !selectedCustomerId) {
      setError('Please select a registered customer for Credit or Partial payment.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_id: selectedCustomerId ? Number(selectedCustomerId) : null,
        customer_name: selectedCustomer ? selectedCustomer.name : walkInName || 'Walk-in Customer',
        customer_phone: selectedCustomer ? selectedCustomer.phone : walkInPhone || null,
        discount_amount: totals.discount,
        payment_method: paymentMethod,
        paid_amount: totals.paid,
        upi_reference: paymentMethod === 'upi' ? upiRef : null,
        delivery_required: deliveryRequired,
        delivery_address: deliveryRequired ? deliveryAddress : null,
        notes,
        items: cart.map((i) => ({
          product_id: i.product_id,
          quantity: Number(i.quantity),
          empty_returned_qty: Number(i.empty_returned_qty) || 0,
          unit_price: Number(i.unit_price),
          serial_number: i.serial_number || null,
        })),
      };

      const res = await apiRequest('/api/invoices', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCreatedInvoiceId(res.invoice.id);
      setCart([]);
      setDiscount(0);
      setPaidAmount('');
      setUpiRef('');
      setNotes('');
      setDeliveryRequired(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Common Billing (POS)</h1>
        <p className="text-sm text-slate-500">
          Bill 19 KG Commercial Gas, 5 KG Cylinders, Batteries & Accessories in one invoice
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Product Picker */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search gas, battery, SKU, brand..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-hidden focus:border-blue-600"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'gas_19kg', label: '19 KG Gas' },
                  { id: 'gas_5kg', label: '5 KG Gas' },
                  { id: 'battery', label: 'Batteries' },
                  { id: 'other', label: 'Other' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      category === tab.id
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  disabled={p.stock_qty <= 0}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-left transition hover:border-blue-500 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-800">
                        {CATEGORY_LABELS[p.category] || p.category}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          p.stock_qty <= p.min_stock_alert ? 'text-amber-600' : 'text-emerald-700'
                        }`}
                      >
                        Stock: {p.stock_qty}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.brand ? `${p.brand} • ` : ''}SKU: {p.sku} • GST {p.gst_rate}%
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-base font-bold text-blue-700">
                      {formatCurrency(p.sale_price)}
                    </span>
                    <span className="flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white">
                      <Plus className="h-3.5 w-3.5" /> Add
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Invoice Cart & Checkout */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Invoice Items ({cart.length})
                </h2>
              </div>
            </div>

            {/* Customer Selection */}
            <div className="mb-4 space-y-2.5 rounded-xl bg-blue-50/60 p-3.5">
              <label className="block text-xs font-bold uppercase text-blue-800">
                Customer
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm outline-hidden focus:border-blue-600"
              >
                <option value="">Walk-in Customer (Cash / UPI)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) — Bal: {formatCurrency(c.current_balance)}
                  </option>
                ))}
              </select>

              {!selectedCustomerId && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Customer Name"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>

            {/* Cart Items */}
            {cart.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                Click any product on the left to add it to this bill.
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={item.product_id}
                    className="rounded-xl border border-slate-200 p-3 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product_id)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-slate-500">Qty</label>
                        <input
                          type="number"
                          min="1"
                          max={item.max_stock}
                          value={item.quantity}
                          onChange={(e) =>
                            updateCartItem(item.product_id, 'quantity', e.target.value)
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1"
                        />
                      </div>
                      <div>
                        <label className="text-slate-500">Rate (₹)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) =>
                            updateCartItem(item.product_id, 'unit_price', e.target.value)
                          }
                          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1"
                        />
                      </div>
                      <div>
                        <label className="text-slate-500">
                          {item.category.startsWith('gas_') ? 'Empty Ret.' : 'GST %'}
                        </label>
                        {item.category.startsWith('gas_') ? (
                          <input
                            type="number"
                            min="0"
                            value={item.empty_returned_qty}
                            onChange={(e) =>
                              updateCartItem(
                                item.product_id,
                                'empty_returned_qty',
                                e.target.value
                              )
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1"
                          />
                        ) : (
                          <input
                            type="text"
                            disabled
                            value={`${item.gst_rate}%`}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1"
                          />
                        )}
                      </div>
                    </div>
                    {item.category === 'battery' && (
                      <input
                        type="text"
                        value={item.serial_number}
                        onChange={(e) =>
                          updateCartItem(item.product_id, 'serial_number', e.target.value)
                        }
                        placeholder="Battery Serial No. (for warranty)"
                        className="mt-2 w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Totals & Payment */}
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-right text-sm"
                />
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST (CGST + SGST)</span>
                <span>{formatCurrency(totals.gst)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold text-blue-800">
                <span>Grand Total</span>
                <span>{formatCurrency(totals.grandTotal)}</span>
              </div>
            </div>

            {/* Payment Mode */}
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-bold uppercase text-slate-600">
                Payment Method
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['cash', 'upi', 'credit', 'partial'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-xl py-2 text-xs font-bold uppercase transition ${
                      paymentMethod === m
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {paymentMethod === 'upi' && (
                <input
                  type="text"
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  placeholder="UPI Transaction / Reference ID"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              )}

              {paymentMethod === 'partial' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-500">Paid Now (₹)</label>
                    <input
                      type="number"
                      min="0"
                      max={totals.grandTotal}
                      step="0.01"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Balance Due</label>
                    <input
                      type="text"
                      disabled
                      value={formatCurrency(totals.balance)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800"
                    />
                  </div>
                </div>
              )}

              {/* Delivery Toggle */}
              <div className="rounded-xl border border-slate-200 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={deliveryRequired}
                    onChange={(e) => setDeliveryRequired(e.target.checked)}
                    className="h-4 w-4 rounded text-blue-700"
                  />
                  <Truck className="h-4 w-4 text-blue-700" />
                  Schedule Home / Commercial Delivery
                </label>
                {deliveryRequired && (
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Delivery Address"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-3 text-sm font-bold text-white shadow-md transition hover:bg-blue-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                {submitting ? 'Generating Invoice...' : 'Save Invoice & Print'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {createdInvoiceId && (
        <InvoicePrintModal
          invoiceId={createdInvoiceId}
          onClose={() => setCreatedInvoiceId(null)}
        />
      )}
    </div>
  );
}
