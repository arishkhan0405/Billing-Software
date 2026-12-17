import React, { useEffect, useState } from 'react';
import { Search, Printer, IndianRupee, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import InvoicePrintModal from '../components/InvoicePrintModal';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [printId, setPrintId] = useState(null);
  const [payInvoice, setPayInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');

  const loadInvoices = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(
        `/api/invoices?search=${encodeURIComponent(search)}&status=${status}`
      );
      setInvoices(res.invoices || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, [status]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadInvoices();
  };

  const handleCollectPayment = async (e) => {
    e.preventDefault();
    await apiRequest(`/api/invoices/${payInvoice.id}/payments`, {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(payAmount),
        payment_method: payMethod,
        reference_no: payRef || null,
      }),
    });
    setPayInvoice(null);
    setPayAmount('');
    setPayRef('');
    loadInvoices();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Invoices & Payments</h1>
        <p className="text-sm text-slate-500">
          View all tax invoices, collect pending balances, print A4/Thermal receipts, or download PDFs
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice #, customer name, phone..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-hidden focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Search
          </button>
        </form>

        <div className="flex gap-1.5">
          {['all', 'paid', 'partial', 'unpaid'].map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                status === s
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-blue-700">{inv.invoice_number}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{inv.customer_name}</p>
                      {inv.customer_phone && (
                        <p className="text-xs text-slate-500">{inv.customer_phone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(inv.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold uppercase text-slate-600">
                      {inv.payment_method}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(inv.total_amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700">
                      {formatCurrency(inv.paid_amount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-amber-700">
                      {formatCurrency(inv.balance_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          inv.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : inv.payment_status === 'partial'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {inv.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {Number(inv.balance_amount) > 0 && (
                          <button
                            onClick={() => {
                              setPayInvoice(inv);
                              setPayAmount(inv.balance_amount);
                            }}
                            className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <IndianRupee className="h-3.5 w-3.5" /> Pay
                          </button>
                        )}
                        <button
                          onClick={() => setPrintId(inv.id)}
                          className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Printer className="h-3.5 w-3.5" /> Print / PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {payInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCollectPayment}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Collect Payment — {payInvoice.invoice_number}
              </h3>
              <button
                type="button"
                onClick={() => setPayInvoice(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <p className="text-slate-600">
                Balance Due: <strong>{formatCurrency(payInvoice.balance_amount)}</strong>
              </p>
              <div>
                <label className="text-xs font-semibold text-slate-600">Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={payInvoice.balance_amount}
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Reference No.</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Optional UPI/Bank Ref"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-700 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              Record Payment
            </button>
          </form>
        </div>
      )}

      {printId && <InvoicePrintModal invoiceId={printId} onClose={() => setPrintId(null)} />}
    </div>
  );
}
