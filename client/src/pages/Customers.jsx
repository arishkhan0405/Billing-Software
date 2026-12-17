import React, { useEffect, useState } from 'react';
import { Plus, Search, BookOpen, IndianRupee, X, Edit2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    gstin: '',
    address: '',
    customer_type: 'retail',
    credit_limit: 50000,
  });

  const [ledgerData, setLedgerData] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');

  const loadCustomers = async (q = search) => {
    const res = await apiRequest(`/api/customers?search=${encodeURIComponent(q)}`);
    setCustomers(res.customers || []);
  };

  useEffect(() => {
    loadCustomers('');
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({
      name: '',
      phone: '',
      email: '',
      gstin: '',
      address: '',
      customer_type: 'retail',
      credit_limit: 50000,
    });
    setShowForm(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      phone: c.phone || '',
      email: c.email || '',
      gstin: c.gstin || '',
      address: c.address || '',
      customer_type: c.customer_type || 'retail',
      credit_limit: c.credit_limit || 50000,
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editing) {
      await apiRequest(`/api/customers/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
    } else {
      await apiRequest('/api/customers', {
        method: 'POST',
        body: JSON.stringify(form),
      });
    }
    setShowForm(false);
    loadCustomers();
  };

  const openLedger = async (id) => {
    const res = await apiRequest(`/api/customers/${id}/ledger`);
    setLedgerData(res);
    setPayAmount(res.customer.current_balance > 0 ? res.customer.current_balance : '');
  };

  const handleLedgerPayment = async (e) => {
    e.preventDefault();
    await apiRequest(`/api/customers/${ledgerData.customer.id}/payment`, {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(payAmount),
        payment_method: payMethod,
        reference_no: payRef || null,
      }),
    });
    await openLedger(ledgerData.customer.id);
    loadCustomers();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers & Ledger</h1>
          <p className="text-sm text-slate-500">
            Manage retail, commercial & dealer accounts, empty cylinder holdings, and credit ledger
          </p>
        </div>
        <button
          onClick={openNew}
          className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadCustomers(e.target.value);
            }}
            placeholder="Search by name, phone, or GSTIN..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-hidden focus:border-blue-600"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3 text-center">Empty Held (19KG / 5KG)</th>
                <th className="px-4 py-3 text-right">Due Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.phone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-blue-700">
                      {c.customer_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{c.gstin || '-'}</td>
                  <td className="px-4 py-3 text-center text-xs font-medium text-slate-700">
                    {c.empty_19kg_held} / {c.empty_5kg_held}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-amber-700">
                    {formatCurrency(c.current_balance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => openLedger(c.id)}
                        className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <BookOpen className="h-3.5 w-3.5" /> Ledger
                      </button>
                      <button
                        onClick={() => openEdit(c)}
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

      {/* Add/Edit Customer Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Customer' : 'Add New Customer'}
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
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Phone *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Type</label>
                <select
                  value={form.customer_type}
                  onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="retail">Retail</option>
                  <option value="commercial">Commercial</option>
                  <option value="dealer">Dealer</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">GSTIN</label>
                <input
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Credit Limit (₹)</label>
                <input
                  type="number"
                  value={form.credit_limit}
                  onChange={(e) => setForm({ ...form, credit_limit: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Save Customer
            </button>
          </form>
        </div>
      )}

      {/* Customer Ledger Modal */}
      {ledgerData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-blue-50 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-blue-900">
                  {ledgerData.customer.name} — Ledger
                </h3>
                <p className="text-xs text-slate-600">
                  Current Balance Due:{' '}
                  <strong className="text-amber-700">
                    {formatCurrency(ledgerData.customer.current_balance)}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setLedgerData(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-blue-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Record Payment Bar */}
              <form
                onSubmit={handleLedgerPayment}
                className="grid gap-2 rounded-xl border border-blue-200 bg-blue-50/40 p-4 sm:grid-cols-4"
              >
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank</option>
                </select>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Ref / Notes"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <IndianRupee className="h-4 w-4" /> Receive
                </button>
              </form>

              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2">Date</th>
                    <th className="py-2">Description</th>
                    <th className="py-2 text-right">Debit (+)</th>
                    <th className="py-2 text-right">Credit (-)</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerData.ledger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No ledger transactions yet.
                      </td>
                    </tr>
                  ) : (
                    ledgerData.ledger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-2 text-xs text-slate-500">
                          {formatDate(entry.created_at)}
                        </td>
                        <td className="py-2 font-medium text-slate-800">{entry.description}</td>
                        <td className="py-2 text-right text-red-600">
                          {Number(entry.debit_amount) > 0
                            ? formatCurrency(entry.debit_amount)
                            : '-'}
                        </td>
                        <td className="py-2 text-right text-emerald-700">
                          {Number(entry.credit_amount) > 0
                            ? formatCurrency(entry.credit_amount)
                            : '-'}
                        </td>
                        <td className="py-2 text-right font-bold">
                          {formatCurrency(entry.balance_after)}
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
    </div>
  );
}
