import React, { useEffect, useState } from 'react';
import { X, Printer, Download, FileText, Receipt } from 'lucide-react';
import { apiRequest } from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import { downloadInvoicePDF } from '../utils/pdf';

export default function InvoicePrintModal({ invoiceId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('a4'); // 'a4' | 'thermal'

  useEffect(() => {
    if (!invoiceId) return;
    setLoading(true);
    apiRequest(`/api/invoices/${invoiceId}`)
      .then((res) => setData(res))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [invoiceId]);

  if (!invoiceId) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    if (data) downloadInvoicePDF(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-blue-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('a4')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                mode === 'a4'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-blue-100'
              }`}
            >
              <FileText className="h-4 w-4" />
              A4 Tax Invoice
            </button>
            <button
              onClick={() => setMode('thermal')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                mode === 'thermal'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-blue-100'
              }`}
            >
              <Receipt className="h-4 w-4" />
              80mm Thermal
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              disabled={!data}
              className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-sm font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              PDF Download
            </button>
            <button
              onClick={handlePrint}
              disabled={!data}
              className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Content */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-6">
          {loading ? (
            <div className="py-20 text-center text-slate-500">Loading invoice...</div>
          ) : !data ? (
            <div className="py-20 text-center text-red-500">Failed to load invoice</div>
          ) : (
            <div
              id="printable-invoice"
              className={`mx-auto bg-white shadow-sm ${
                mode === 'thermal'
                  ? 'thermal-receipt w-[80mm] border border-slate-200 p-4 font-mono text-xs'
                  : 'a4-invoice max-w-[210mm] rounded-xl border border-slate-200 p-8'
              }`}
            >
              {mode === 'a4' ? (
                <div>
                  {/* A4 Header */}
                  <div className="flex items-start justify-between border-b-2 border-blue-700 pb-5">
                    <div>
                      <h2 className="text-2xl font-bold text-blue-800">
                        {data.settings?.company_name || 'BlueFlame LPG & Power Solutions'}
                      </h2>
                      <p className="text-sm text-slate-600">{data.settings?.tagline}</p>
                      <p className="mt-1 text-xs text-slate-500">{data.settings?.address}</p>
                      <p className="text-xs text-slate-500">
                        GSTIN: {data.settings?.gstin || '-'} | Phone: {data.settings?.phone}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-lg bg-blue-700 px-3 py-1 text-sm font-bold tracking-wide text-white">
                        TAX INVOICE
                      </span>
                      <p className="mt-2 text-base font-bold text-slate-900">
                        {data.invoice.invoice_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        Date: {formatDate(data.invoice.created_at)}
                      </p>
                    </div>
                  </div>

                  {/* Customer & Payment Info */}
                  <div className="my-5 grid grid-cols-2 gap-6 rounded-xl bg-slate-50 p-4 text-sm">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        Bill To
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {data.invoice.customer_name}
                      </p>
                      {data.invoice.customer_phone && (
                        <p className="text-xs text-slate-600">
                          Phone: {data.invoice.customer_phone}
                        </p>
                      )}
                      {data.invoice.customer_gstin && (
                        <p className="text-xs text-slate-600">
                          GSTIN: {data.invoice.customer_gstin}
                        </p>
                      )}
                      {data.invoice.customer_address && (
                        <p className="text-xs text-slate-600">{data.invoice.customer_address}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        Payment Details
                      </p>
                      <p className="mt-1 text-xs text-slate-700">
                        Method:{' '}
                        <span className="font-semibold uppercase">
                          {data.invoice.payment_method}
                        </span>
                      </p>
                      <p className="text-xs text-slate-700">
                        Status:{' '}
                        <span className="font-semibold uppercase">
                          {data.invoice.payment_status}
                        </span>
                      </p>
                      {data.invoice.upi_reference && (
                        <p className="text-xs text-slate-600">
                          UPI Ref: {data.invoice.upi_reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items Table */}
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-blue-700 text-left text-xs uppercase text-white">
                        <th className="px-3 py-2.5">#</th>
                        <th className="px-3 py-2.5">Item Description</th>
                        <th className="px-3 py-2.5">HSN</th>
                        <th className="px-3 py-2.5 text-right">Qty</th>
                        <th className="px-3 py-2.5 text-right">Rate</th>
                        <th className="px-3 py-2.5 text-right">GST</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.items.map((item, idx) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-900">{item.product_name}</p>
                            {item.serial_number && (
                              <p className="text-xs text-slate-500">S/N: {item.serial_number}</p>
                            )}
                            {item.empty_returned_qty > 0 && (
                              <p className="text-xs text-blue-600">
                                Empty Cylinders Returned: {item.empty_returned_qty}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {item.hsn_code || '-'}
                          </td>
                          <td className="px-3 py-2.5 text-right">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-right">
                            {formatCurrency(item.unit_price)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs">
                            {item.gst_rate}% ({formatCurrency(item.gst_amount)})
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {formatCurrency(item.line_total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Totals */}
                  <div className="mt-6 flex justify-end">
                    <div className="w-72 space-y-1.5 text-sm">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span>{formatCurrency(data.invoice.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Discount</span>
                        <span>- {formatCurrency(data.invoice.discount_amount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST</span>
                        <span>{formatCurrency(data.invoice.cgst_amount)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST</span>
                        <span>{formatCurrency(data.invoice.sgst_amount)}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-blue-800">
                        <span>Grand Total</span>
                        <span>{formatCurrency(data.invoice.total_amount)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>Paid Amount</span>
                        <span>{formatCurrency(data.invoice.paid_amount)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-amber-700">
                        <span>Balance Due</span>
                        <span>{formatCurrency(data.invoice.balance_amount)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* 80mm Thermal Receipt */
                <div className="text-slate-900">
                  <div className="border-b border-dashed border-slate-400 pb-2 text-center">
                    <p className="text-sm font-bold uppercase">
                      {data.settings?.company_name || 'BlueFlame LPG & Power'}
                    </p>
                    <p className="text-[10px]">{data.settings?.address}</p>
                    <p className="text-[10px]">
                      Ph: {data.settings?.phone} | GST: {data.settings?.gstin}
                    </p>
                  </div>

                  <div className="border-b border-dashed border-slate-400 py-2 text-[11px]">
                    <p>
                      <strong>Inv:</strong> {data.invoice.invoice_number}
                    </p>
                    <p>
                      <strong>Date:</strong> {formatDate(data.invoice.created_at)}
                    </p>
                    <p>
                      <strong>Cust:</strong> {data.invoice.customer_name}
                    </p>
                  </div>

                  <div className="border-b border-dashed border-slate-400 py-2">
                    <div className="mb-1 flex justify-between font-bold">
                      <span>Item</span>
                      <span>Amt</span>
                    </div>
                    {data.items.map((item) => (
                      <div key={item.id} className="mb-1.5">
                        <div className="flex justify-between">
                          <span className="pr-2">{item.product_name}</span>
                          <span>{Number(item.line_total).toFixed(2)}</span>
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {item.quantity} x {Number(item.unit_price).toFixed(2)} (GST {item.gst_rate}%)
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-0.5 border-b border-dashed border-slate-400 py-2">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{Number(data.invoice.subtotal).toFixed(2)}</span>
                    </div>
                    {Number(data.invoice.discount_amount) > 0 && (
                      <div className="flex justify-between">
                        <span>Discount</span>
                        <span>-{Number(data.invoice.discount_amount).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>GST (CGST+SGST)</span>
                      <span>{Number(data.invoice.gst_amount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold">
                      <span>TOTAL</span>
                      <span>Rs.{Number(data.invoice.total_amount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Paid ({data.invoice.payment_method.toUpperCase()})</span>
                      <span>{Number(data.invoice.paid_amount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Balance</span>
                      <span>{Number(data.invoice.balance_amount).toFixed(2)}</span>
                    </div>
                  </div>

                  <p className="pt-2 text-center text-[10px]">Thank you! Visit again.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
