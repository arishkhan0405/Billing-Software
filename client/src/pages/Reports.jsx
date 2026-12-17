import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate, CATEGORY_LABELS } from '../utils/format';
import { downloadReportPDF } from '../utils/pdf';

export default function Reports() {
  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/reports?period=${period}`)
      .then(setReport)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [period]);

  const exportCSV = () => {
    if (!report) return;
    const headers = ['Invoice Number', 'Customer', 'Date', 'Mode', 'Status', 'Subtotal', 'GST', 'Total', 'Paid', 'Balance'];
    const rows = report.invoices.map((i) => [
      i.invoice_number,
      `"${i.customer_name}"`,
      i.created_at,
      i.payment_method,
      i.payment_status,
      i.subtotal,
      i.gst_amount,
      i.total_amount,
      i.paid_amount,
      i.balance_amount,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-report-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Daily, Weekly & Monthly Reports</h1>
          <p className="text-sm text-slate-500">
            Sales, GST, collection, and category-wise breakdown with PDF & CSV export
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportCSV}
            disabled={!report}
            className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
          >
            <FileSpreadsheet className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={() => report && downloadReportPDF(report)}
            disabled={!report}
            className="flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        {['daily', 'weekly', 'monthly'].map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold capitalize transition ${
              period === p
                ? 'bg-blue-700 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
            }`}
          >
            {p} Report
          </button>
        ))}
      </div>

      {loading || !report ? (
        <div className="py-12 text-center text-slate-500">Loading report...</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Invoices</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{report.summary.invoice_count}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Sales</p>
              <p className="mt-1 text-xl font-bold text-blue-700">
                {formatCurrency(report.summary.total_sales)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Total GST</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatCurrency(report.summary.gst_total)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Collected</p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {formatCurrency(report.summary.total_collected)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">Pending Due</p>
              <p className="mt-1 text-xl font-bold text-amber-700">
                {formatCurrency(report.summary.total_pending)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-base font-bold text-slate-900">By Payment Method</h3>
              <div className="space-y-2 text-sm">
                {report.byPayment.map((row) => (
                  <div
                    key={row.payment_method}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5"
                  >
                    <span className="font-semibold uppercase text-slate-700">
                      {row.payment_method} ({row.count})
                    </span>
                    <span className="font-bold text-blue-700">{formatCurrency(row.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-base font-bold text-slate-900">By Product Category</h3>
              <div className="space-y-2 text-sm">
                {report.byCategory.map((row) => (
                  <div
                    key={row.category}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5"
                  >
                    <span className="font-semibold text-slate-700">
                      {CATEGORY_LABELS[row.category] || row.category} ({row.qty_sold} units)
                    </span>
                    <span className="font-bold text-blue-700">{formatCurrency(row.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-2.5 font-semibold text-blue-700">{i.invoice_number}</td>
                    <td className="px-4 py-2.5">{i.customer_name}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{formatDate(i.created_at)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(i.gst_amount)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatCurrency(i.total_amount)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-700">
                      {formatCurrency(i.balance_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
