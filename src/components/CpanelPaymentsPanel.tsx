import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Printer,
  Search,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { OrderReceipt } from '../types/dairy';
import { downloadCsvFile } from '../utils/csvExport';
import { buildPrintableOrderInvoiceHtml, printHtmlViaIframe } from '../utils/printDispatch';

interface CpanelPaymentsPanelProps {
  orders: OrderReceipt[];
}

type PaymentFilter = 'all' | 'paid' | 'pending' | 'cod' | 'failed';

export const CpanelPaymentsPanel: React.FC<CpanelPaymentsPanelProps> = ({ orders }) => {
  const [filter, setFilter] = useState<PaymentFilter>('all');
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    let mpesaPaidKes = 0;
    let mpesaPaidCount = 0;
    let codTotalKes = 0;
    let codDeliveredKes = 0;
    let codCount = 0;
    let pendingStkCount = 0;
    let pendingStkKes = 0;
    let failedCount = 0;

    for (const o of orders) {
      if (o.paymentMethod === 'mpesa') {
        if (o.paymentStatus === 'paid') {
          mpesaPaidKes += o.totalKes;
          mpesaPaidCount += 1;
        } else if (o.paymentStatus === 'failed' || o.paymentStatus === 'cancelled') {
          failedCount += 1;
        } else {
          pendingStkCount += 1;
          pendingStkKes += o.totalKes;
        }
      } else {
        codCount += 1;
        codTotalKes += o.totalKes;
        if (o.status === 'delivered' || o.paymentStatus === 'paid') {
          codDeliveredKes += o.totalKes;
        }
      }
    }

    return {
      mpesaPaidKes,
      mpesaPaidCount,
      codTotalKes,
      codDeliveredKes,
      codCount,
      pendingStkCount,
      pendingStkKes,
      failedCount,
      settledTotalKes: mpesaPaidKes + codDeliveredKes,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'paid' && o.paymentStatus !== 'paid') return false;
      if (
        filter === 'pending' &&
        (o.paymentMethod !== 'mpesa' ||
          o.paymentStatus === 'paid' ||
          o.paymentStatus === 'failed' ||
          o.paymentStatus === 'cancelled')
      ) {
        return false;
      }
      if (filter === 'cod' && o.paymentMethod !== 'cash') return false;
      if (
        filter === 'failed' &&
        o.paymentStatus !== 'failed' &&
        o.paymentStatus !== 'cancelled'
      ) {
        return false;
      }

      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        (o.mpesaReceiptNumber || '').toLowerCase().includes(q)
      );
    });
  }, [orders, filter, search]);

  return (
    <div data-testid="cpanel-payments-panel" className="space-y-6">
      {/* KPI Ledger Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-emerald-700 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">M-Pesa Settled</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums">
            KES {stats.mpesaPaidKes.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            {stats.mpesaPaidCount} verified STK receipts
          </div>
        </div>

        <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-[#0a74b5] mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Cash on Delivery</span>
            <Wallet className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums">
            KES {stats.codTotalKes.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            {stats.codCount} COD orders · KES {stats.codDeliveredKes.toLocaleString()} collected
          </div>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-amber-700 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pending STK Push</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums">
            KES {stats.pendingStkKes.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            {stats.pendingStkCount} awaiting customer PIN
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Failed / Cancelled</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums">
            {stats.failedCount}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            Total settled: KES {stats.settledTotalKes.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filter & Ledger Table */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#eef8fe] pb-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#0a74b5]" />
            <div>
              <h2 className="text-base font-bold text-[#0d2433]">Payments Made Ledger</h2>
              <p className="text-xs text-slate-600">
                Real-time Safaricom Daraja M-Pesa callbacks, receipt numbers, and Cash on Delivery collection tracking.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Order #, M-Pesa receipt, customer..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#c3e8fb] bg-[#eef8fe]/50 text-[#0d2433] w-56"
              />
            </div>

            <button
              type="button"
              disabled={filteredOrders.length === 0}
              onClick={() =>
                downloadCsvFile(
                  `limuru-payments-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    'Order #',
                    'Placed At',
                    'Customer',
                    'Phone',
                    'Method',
                    'Payment Status',
                    'Amount (KES)',
                    'M-Pesa Receipt',
                    'Paid At',
                    'Order Stage',
                    'Assigned Salesperson',
                  ],
                  filteredOrders.map((o) => [
                    o.orderNumber,
                    o.placedAt,
                    o.customerName,
                    o.phone,
                    o.paymentMethod,
                    o.paymentStatus ?? 'pending',
                    o.totalKes,
                    o.mpesaReceiptNumber ?? '',
                    o.mpesaCallbackReceivedAt ?? '',
                    o.status ?? 'confirmed',
                    o.assignedSalesName ?? '',
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Payments CSV</span>
            </button>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${orders.length})` },
              { id: 'paid', label: `Paid M-Pesa (${stats.mpesaPaidCount})` },
              { id: 'cod', label: `Cash on Delivery (${stats.codCount})` },
              { id: 'pending', label: `Pending STK (${stats.pendingStkCount})` },
              { id: 'failed', label: `Failed / Cancelled (${stats.failedCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                filter === item.id
                  ? 'bg-[#0a74b5] text-white'
                  : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No matching payment records found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Method</th>
                  <th className="p-3">Payment Status</th>
                  <th className="p-3">M-Pesa Receipt / Timestamp</th>
                  <th className="p-3">Amount (KES)</th>
                  <th className="p-3">Dispatch Stage</th>
                  <th className="p-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef8fe]">
                {filteredOrders.map((ord) => {
                  const isPaid = ord.paymentStatus === 'paid';
                  const isFailed =
                    ord.paymentStatus === 'failed' || ord.paymentStatus === 'cancelled';
                  return (
                    <tr key={ord.orderNumber} className="hover:bg-[#f7fbff]">
                      <td className="p-3 font-mono font-bold text-[#0a74b5]">
                        #{ord.orderNumber}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-[#0d2433]">{ord.customerName}</div>
                        <div className="text-[11px] text-slate-500">{ord.phone}</div>
                      </td>
                      <td className="p-3">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0d2433]">
                          {ord.paymentMethod === 'mpesa' ? (
                            <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <Wallet className="w-3.5 h-3.5 text-[#0a74b5]" />
                          )}
                          <span>
                            {ord.paymentMethod === 'mpesa' ? 'M-Pesa STK' : 'Cash on Delivery'}
                          </span>
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-800'
                              : isFailed
                                ? 'bg-rose-100 text-rose-800'
                                : ord.paymentMethod === 'cash' &&
                                    ord.status === 'delivered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ord.paymentMethod === 'cash' && ord.status === 'delivered'
                            ? 'collected (cod)'
                            : ord.paymentStatus || 'pending'}
                        </span>
                      </td>
                      <td className="p-3">
                        {ord.mpesaReceiptNumber ? (
                          <div>
                            <div className="font-mono font-bold text-emerald-800">
                              {ord.mpesaReceiptNumber}
                            </div>
                            {ord.mpesaCallbackReceivedAt && (
                              <div className="text-[10.5px] text-slate-500">{ord.mpesaCallbackReceivedAt}</div>
                            )}
                          </div>
                        ) : ord.mpesaResultCode !== undefined ? (
                          <span className="text-[11px] text-slate-600">Result: {ord.mpesaResultCode}</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {ord.placedAt}
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-extrabold text-[#0d2433] tabular-nums">
                        KES {ord.totalKes.toLocaleString()}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eef8fe] text-[#0a74b5]">
                          {ord.status || 'confirmed'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => printHtmlViaIframe(buildPrintableOrderInvoiceHtml(ord))}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c3e8fb] bg-white hover:bg-[#0a74b5] hover:text-white px-2.5 py-1 text-[10.5px] font-bold text-[#0d2433] cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Invoice</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
