import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  Users,
  Flame,
  BatteryCharging,
  Clock,
  AlertTriangle,
  Truck,
  Plus,
  Printer,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import InvoicePrintModal from '../components/InvoicePrintModal';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [printInvoiceId, setPrintInvoiceId] = useState(null);

  useEffect(() => {
    apiRequest('/api/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading dashboard metrics...</div>;
  }

  if (!data) {
    return <div className="py-12 text-center text-red-500">Failed to load dashboard.</div>;
  }

  const cards = [
    {
      title: "Today's Sales",
      value: formatCurrency(data.todaySales.total),
      sub: `${data.todaySales.count} invoices today`,
      icon: IndianRupee,
      accent: 'bg-blue-50 text-blue-700',
    },
    {
      title: 'Monthly Sales',
      value: formatCurrency(data.monthSales.total),
      sub: `${data.monthSales.count} invoices this month`,
      icon: IndianRupee,
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      title: 'Pending Payments',
      value: formatCurrency(data.pendingPayments.total_due),
      sub: `${data.pendingPayments.due_customers} customers with dues`,
      icon: Clock,
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Total Customers',
      value: data.totalCustomers,
      sub: `${data.pendingDeliveriesCount} pending deliveries`,
      icon: Users,
      accent: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Overview</h1>
          <p className="text-sm text-slate-500">
            Real-time sales, gas & battery stock, and pending customer payments
          </p>
        </div>
        <Link
          to="/billing"
          className="flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          New Invoice
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {c.title}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">{c.value}</p>
                  <p className="mt-1 text-xs text-slate-500">{c.sub}</p>
                </div>
                <div className={`rounded-xl p-3 ${c.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stock Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-2.5 text-blue-700">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Gas Cylinder Stock</p>
              <p className="text-xl font-bold text-slate-900">
                {data.gasStock.filled_cylinders} Filled / {data.gasStock.empty_cylinders} Empty
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="text-slate-500">19 KG Commercial:</span>{' '}
              <strong className="text-blue-700">{data.gasStock.filled_19kg}</strong>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <span className="text-slate-500">5 KG Cylinders:</span>{' '}
              <strong className="text-blue-700">{data.gasStock.filled_5kg}</strong>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
              <BatteryCharging className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Battery Stock</p>
              <p className="text-xl font-bold text-slate-900">
                {data.batteryStock.total_batteries} Units Available
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link
              to="/stock"
              className="inline-block text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage Gas & Battery Inventory →
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Active Deliveries</p>
              <p className="text-xl font-bold text-slate-900">
                {data.pendingDeliveriesCount} Pending / In-Transit
              </p>
            </div>
          </div>
          <div className="mt-4">
            <Link
              to="/operations"
              className="inline-block text-xs font-semibold text-blue-700 hover:underline"
            >
              Open Delivery Dispatch →
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Invoices & Low Stock */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Invoices</h2>
            <Link to="/invoices" className="text-xs font-semibold text-blue-700 hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5">Invoice #</th>
                  <th className="py-2.5">Customer</th>
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5 text-right">Total</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5 text-right">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No invoices yet. Create your first bill!
                    </td>
                  </tr>
                ) : (
                  data.recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-semibold text-blue-700">{inv.invoice_number}</td>
                      <td className="py-2.5">{inv.customer_name}</td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {formatDate(inv.created_at)}
                      </td>
                      <td className="py-2.5 text-right font-semibold">
                        {formatCurrency(inv.total_amount)}
                      </td>
                      <td className="py-2.5">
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
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => setPrintInvoiceId(inv.id)}
                          className="rounded-lg p-1.5 text-blue-700 hover:bg-blue-50"
                          title="Print / PDF"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">Low Stock Alerts</h2>
          </div>
          {data.lowStockItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              All products are sufficiently stocked.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-sm font-semibold text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-500">SKU: {item.sku}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                    {item.stock_qty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {printInvoiceId && (
        <InvoicePrintModal
          invoiceId={printInvoiceId}
          onClose={() => setPrintInvoiceId(null)}
        />
      )}
    </div>
  );
}
