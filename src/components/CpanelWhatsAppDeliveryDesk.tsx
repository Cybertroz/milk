import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Truck,
  UserCheck,
} from 'lucide-react';
import type { AdminRole, OrderReceipt, SalesRosterMember } from '../types/dairy';
import {
  buildCustomerWhatsAppDeliveryText,
  buildCustomerWhatsAppDeliveryUrl,
  buildSalesAssignmentWhatsAppUrl,
} from '../utils/whatsappDispatch';
import { buildPrintableDeliveryNoteHtml, printHtmlViaIframe } from '../utils/printDispatch';

interface CpanelWhatsAppDeliveryDeskProps {
  orders: OrderReceipt[];
  role: AdminRole;
  actor: string;
  salesRoster: SalesRosterMember[];
  onUpdateStatus: (
    orderNumber: string,
    status: NonNullable<OrderReceipt['status']>,
    trackingNotes?: string
  ) => Promise<void>;
  onAssignOrder?: (
    orderNumber: string,
    salesUserId: string | null,
    trackingNotes?: string
  ) => Promise<void>;
}

export const CpanelWhatsAppDeliveryDesk: React.FC<CpanelWhatsAppDeliveryDeskProps> = ({
  orders,
  role,
  actor,
  salesRoster,
  onUpdateStatus,
  onAssignOrder,
}) => {
  const isSalesOnly = role === 'sales';
  const [stageFilter, setStageFilter] = useState<'active' | 'delivered' | 'all'>('active');
  const [selectedSalesId, setSelectedSalesId] = useState<string>('all');
  const [notesDraftByOrder, setNotesDraftByOrder] = useState<Record<string, string>>({});
  const [copiedOrderNum, setCopiedOrderNum] = useState<string | null>(null);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);

  // Scope base list: Salespeople see all their server-returned assigned orders; Trackers/Owners see assigned orders (or filterable)
  const relevantOrders = useMemo(() => {
    const base = isSalesOnly
      ? orders
      : orders.filter((o) => Boolean(o.assignedSalesUserId));

    return base.filter((o) => {
      if (!isSalesOnly && selectedSalesId !== 'all' && o.assignedSalesUserId !== selectedSalesId) {
        return false;
      }
      if (stageFilter === 'active') return o.status !== 'delivered';
      if (stageFilter === 'delivered') return o.status === 'delivered';
      return true;
    });
  }, [orders, isSalesOnly, selectedSalesId, stageFilter]);

  const codToCollectKes = useMemo(
    () =>
      relevantOrders
        .filter((o) => o.paymentStatus !== 'paid' && o.status !== 'delivered')
        .reduce((acc, o) => acc + o.totalKes, 0),
    [relevantOrders]
  );

  const deliveredCount = useMemo(
    () =>
      (isSalesOnly ? orders : orders.filter((o) => Boolean(o.assignedSalesUserId))).filter(
        (o) => o.status === 'delivered'
      ).length,
    [orders, isSalesOnly]
  );

  const activeCount = useMemo(
    () =>
      (isSalesOnly ? orders : orders.filter((o) => Boolean(o.assignedSalesUserId))).filter(
        (o) => o.status !== 'delivered'
      ).length,
    [orders, isSalesOnly]
  );

  const handleCopyWhatsAppMsg = (ord: OrderReceipt) => {
    const text = buildCustomerWhatsAppDeliveryText(ord, ord.assignedSalesName || actor);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedOrderNum(ord.orderNumber);
    window.setTimeout(() => {
      setCopiedOrderNum((curr) => (curr === ord.orderNumber ? null : curr));
    }, 1800);
  };

  return (
    <div data-testid="whatsapp-delivery-desk" className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-emerald-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Ready for WhatsApp Delivery
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
            {activeCount}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">
            {isSalesOnly ? 'Assigned to your delivery queue' : 'Assigned across salespeople'}
          </div>
        </div>

        <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
            Completed Deliveries
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
            {deliveredCount}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">Delivered &amp; signed off</div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-amber-200 rounded-2xl p-5 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            Cash to Collect (Pending / COD)
          </div>
          <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
            KES {codToCollectKes.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-0.5">Unpaid deliveries in active view</div>
        </div>
      </div>

      {/* Desk Header & Filters */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0d2433]">
                {isSalesOnly
                  ? 'My Orders to Deliver via WhatsApp'
                  : 'Sales WhatsApp Delivery Assignments'}
              </h2>
              <p className="text-xs text-slate-600">
                {isSalesOnly
                  ? 'Message customers directly on WhatsApp with prefilled delivery details, print driver notes, and mark orders Dispatched or Delivered.'
                  : 'Monitor every order assigned to salespeople for WhatsApp delivery.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSalesOnly && salesRoster.length > 0 && (
              <select
                value={selectedSalesId}
                onChange={(e) => setSelectedSalesId(e.target.value)}
                aria-label="Filter by Salesperson"
                className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/60 px-3 py-2 text-xs font-bold text-[#0d2433]"
              >
                <option value="all">All Salespeople</option>
                {salesRoster.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role})
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex rounded-xl bg-[#eef8fe] p-1 border border-[#c3e8fb]">
              {(
                [
                  { id: 'active', label: `Active (${activeCount})` },
                  { id: 'delivered', label: `Delivered (${deliveredCount})` },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStageFilter(t.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    stageFilter === t.id
                      ? 'bg-[#0a74b5] text-white'
                      : 'text-[#0d2433] hover:bg-white/70'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {relevantOrders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c3e8fb] bg-[#f8fcff] p-8 text-center space-y-1">
            <p className="text-sm font-bold text-[#0d2433]">
              {isSalesOnly
                ? 'No orders currently assigned to your WhatsApp queue.'
                : 'No orders assigned to salespeople yet.'}
            </p>
            <p className="text-xs text-slate-500">
              {isSalesOnly
                ? 'When an Order Tracker or Owner Admin assigns an order to you from cPanel, it appears here automatically.'
                : 'Open the Orders Queue tab to assign orders to active salespeople.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {relevantOrders.map((ord) => {
              const isPaid = ord.paymentStatus === 'paid';
              const waCustomerUrl = buildCustomerWhatsAppDeliveryUrl(
                ord,
                ord.assignedSalesName || actor
              );
              const noteDraft =
                notesDraftByOrder[ord.orderNumber] ?? ord.trackingNotes ?? '';
              const isBusy = busyOrder === ord.orderNumber;

              return (
                <article
                  key={ord.orderNumber}
                  data-testid={`whatsapp-order-card-${ord.orderNumber}`}
                  className="rounded-2xl border border-[#c3e8fb] bg-[#fafdff] p-5 space-y-3.5 shadow-sm flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef8fe] pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-[#0a74b5]">
                          #{ord.orderNumber}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            ord.status === 'delivered'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'dispatched'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {ord.status || 'confirmed'}
                        </span>
                      </div>

                      <span
                        className={`rounded px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase ${
                          isPaid
                            ? 'bg-emerald-700 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {isPaid
                          ? `PAID · KES ${ord.totalKes.toLocaleString()}`
                          : `COLLECT KES ${ord.totalKes.toLocaleString()}`}
                      </span>
                    </div>

                    {/* Customer & Address */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm text-[#0d2433]">{ord.customerName}</strong>
                        <a
                          href={`tel:${ord.phone}`}
                          className="inline-flex items-center gap-1 font-mono font-bold text-[#0a74b5] hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{ord.phone}</span>
                        </a>
                      </div>

                      <div className="flex items-start gap-1.5 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-[#0a74b5] shrink-0 mt-0.5" />
                        <span>
                          {ord.deliveryZoneLabel ? <strong>{ord.deliveryZoneLabel}: </strong> : null}
                          {ord.address}
                          {ord.deliveryWindowLabel ? ` (${ord.deliveryWindowLabel})` : ''}
                        </span>
                      </div>

                      {ord.assignedSalesName && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#eef8fe] px-2.5 py-1.5 text-[11px] text-[#0d2433]">
                          <span className="inline-flex items-center gap-1 font-bold text-[#0a74b5]">
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>
                              Salesperson: {ord.assignedSalesName}
                              {ord.assignedSalesPhone ? ` (${ord.assignedSalesPhone})` : ''}
                            </span>
                          </span>
                          {!isSalesOnly && ord.assignedSalesPhone && (
                            <a
                              href={buildSalesAssignmentWhatsAppUrl(
                                ord,
                                ord.assignedSalesPhone,
                                ord.assignedSalesName
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-emerald-700 hover:underline"
                            >
                              Ping Salesperson on WhatsApp →
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Items Breakdown */}
                    <div className="rounded-xl bg-white border border-[#c3e8fb]/70 p-3 space-y-1 text-xs">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Crates / Items to Deliver
                      </div>
                      {ord.items.map((item, idx) => (
                        <div key={`${item.name}-${idx}`} className="flex justify-between gap-2">
                          <span className="text-[#0d2433] font-medium">
                            {item.quantity} × {item.name} ({item.size})
                          </span>
                          <span className="font-semibold text-slate-600 tabular-nums">
                            KES {item.lineTotalKes.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Tracking Notes */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Delivery note (gate code, rider, handoff)..."
                        value={noteDraft}
                        onChange={(e) =>
                          setNotesDraftByOrder((prev) => ({
                            ...prev,
                            [ord.orderNumber]: e.target.value,
                          }))
                        }
                        className="flex-1 rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs text-[#0d2433]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyOrder(ord.orderNumber);
                          try {
                            if (onAssignOrder && !isSalesOnly) {
                              await onAssignOrder(
                                ord.orderNumber,
                                ord.assignedSalesUserId || null,
                                noteDraft
                              );
                            } else {
                              await onUpdateStatus(
                                ord.orderNumber,
                                ord.status || 'dispatched',
                                noteDraft
                              );
                            }
                          } finally {
                            setBusyOrder(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#c3e8fb] bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white px-2.5 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save Note</span>
                      </button>
                    </div>
                  </div>

                  {/* Primary WhatsApp & Dispatch Action Bar */}
                  <div className="pt-2 border-t border-[#eef8fe] flex flex-wrap items-center gap-2">
                    <a
                      href={waCustomerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`wa-deliver-btn-${ord.orderNumber}`}
                      className="flex-1 min-w-[175px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Deliver via WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopyWhatsAppMsg(ord)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#c3e8fb] bg-white hover:bg-[#eef8fe] px-3 py-2.5 text-xs font-bold text-[#0d2433] cursor-pointer"
                    >
                      {copiedOrderNum === ord.orderNumber ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#0a74b5]" />
                      )}
                      <span>{copiedOrderNum === ord.orderNumber ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => printHtmlViaIframe(buildPrintableDeliveryNoteHtml(ord))}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#c3e8fb] bg-white hover:bg-[#eef8fe] px-3 py-2.5 text-xs font-bold text-[#0d2433] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#0a74b5]" />
                      <span>Note</span>
                    </button>

                    {ord.status !== 'dispatched' && ord.status !== 'delivered' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyOrder(ord.orderNumber);
                          try {
                            await onUpdateStatus(ord.orderNumber, 'dispatched', noteDraft);
                          } finally {
                            setBusyOrder(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white px-3 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Mark Dispatched</span>
                      </button>
                    )}

                    {ord.status !== 'delivered' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid={`wa-mark-delivered-${ord.orderNumber}`}
                        onClick={async () => {
                          setBusyOrder(ord.orderNumber);
                          try {
                            await onUpdateStatus(ord.orderNumber, 'delivered', noteDraft);
                          } finally {
                            setBusyOrder(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0d2433] hover:bg-emerald-700 text-white px-3 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Delivered</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
