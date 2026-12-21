import type { OrderReceipt, SizeLabel } from '../types/dairy.ts';
import { getTrayPieceCount } from './catalog.ts';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BASE_PRINT_STYLES = `
  @page { margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    color: #0d2433;
    background: #ffffff;
    margin: 0;
    padding: 0;
    font-size: 12px;
    line-height: 1.45;
  }
  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0a74b5;
    padding-bottom: 12px;
    margin-bottom: 16px;
  }
  .brand { font-size: 18px; font-weight: 800; color: #0a74b5; letter-spacing: -0.02em; }
  .brand-sub { font-size: 10px; color: #475569; margin-top: 2px; }
  .doc-badge {
    text-align: right;
    font-size: 11px;
  }
  .doc-badge strong { display: block; font-size: 14px; color: #0d2433; text-transform: uppercase; letter-spacing: 0.04em; }
  .meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    background: #f4fafe;
    border: 1px solid #cce6f5;
    padding: 10px 12px;
    margin-bottom: 16px;
  }
  .meta-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #0a74b5; }
  .meta-value { font-size: 12px; font-weight: 600; color: #0d2433; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th {
    text-align: left;
    background: #0d2433;
    color: #ffffff;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 8px 10px;
  }
  th.num, td.num { text-align: right; }
  td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  .totals {
    margin-top: 14px;
    margin-left: auto;
    width: 280px;
    border: 1px solid #cbd5e1;
    padding: 10px 12px;
  }
  .totals-row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 12px; }
  .totals-row.grand {
    border-top: 2px solid #0d2433;
    margin-top: 6px;
    padding-top: 6px;
    font-size: 14px;
    font-weight: 800;
    color: #0a74b5;
  }
  .check-box {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 1.5px solid #0d2433;
    vertical-align: middle;
  }
  .sign-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    margin-top: 28px;
  }
  .sign-line {
    border-top: 1px solid #0d2433;
    padding-top: 5px;
    font-size: 10px;
    color: #475569;
  }
  .footer-note {
    margin-top: 22px;
    padding-top: 8px;
    border-top: 1px dashed #cbd5e1;
    font-size: 10px;
    color: #64748b;
    text-align: center;
  }
  .summary-strip {
    display: flex;
    gap: 16px;
    background: #eef8fe;
    border: 1px solid #bde0f5;
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 11px;
  }
  .summary-strip strong { color: #0a74b5; }
`;

function wrapHtmlDocument(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>${BASE_PRINT_STYLES}</style>
</head>
<body>${body}</body>
</html>`;
}

function formatKes(amount: number): string {
  return `KES ${Math.max(0, Math.round(Number(amount) || 0)).toLocaleString('en-KE')}`;
}

export function buildPrintableOrderInvoiceHtml(order: OrderReceipt): string {
  const rows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td>${escapeHtml(item.size)}</td>
        <td class="num">${escapeHtml(item.quantity)}</td>
        <td class="num">${escapeHtml(formatKes(item.lineTotalKes))}</td>
      </tr>`
    )
    .join('');

  const discountRow =
    order.discountKes && order.discountKes > 0
      ? `<div class="totals-row"><span>Promo ${escapeHtml(order.promoCode || '')}</span><span>-${escapeHtml(formatKes(order.discountKes))}</span></div>`
      : '';

  const paymentBadge =
    order.paymentStatus === 'paid'
      ? `PAID${order.mpesaReceiptNumber ? ` (${escapeHtml(order.mpesaReceiptNumber)})` : ''}`
      : order.paymentMethod === 'cash'
        ? 'CASH ON DELIVERY'
        : 'M-PESA PENDING';

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">Limuru Dairy Farmers' Co-operative Society Ltd.</div>
        <div class="brand-sub">Maziwa House, 4th Floor · P.O. Box 8-00217, Limuru · Tel: 020-2010611 / 0713-833814</div>
        <div class="brand-sub">info@limurudairy.co.ke · Limuru Fresh &amp; Relish Dairy</div>
      </div>
      <div class="doc-badge">
        <strong>Customer Invoice</strong>
        <div>Ref: ${escapeHtml(order.orderNumber)}</div>
        <div>${escapeHtml(order.placedAt)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Bill / Deliver To</div>
        <div class="meta-value">${escapeHtml(order.customerName)}</div>
        <div>Phone: ${escapeHtml(order.phone)}</div>
        ${order.customerEmail ? `<div>Email: ${escapeHtml(order.customerEmail)}</div>` : ''}
        <div>Location: ${escapeHtml(order.address)}</div>
      </div>
      <div>
        <div class="meta-label">Dispatch &amp; Payment</div>
        <div class="meta-value">${escapeHtml(order.deliveryZoneLabel || 'Standard Route')}</div>
        <div>Window: ${escapeHtml(order.deliveryWindowLabel || order.estimatedDelivery || 'Daily chilled dispatch')}</div>
        <div>Stage: ${escapeHtml((order.status || 'confirmed').toUpperCase())}</div>
        <div>Payment: <strong>${paymentBadge}</strong></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;">#</th>
          <th>Product</th>
          <th style="width:90px;">Pack Size</th>
          <th class="num" style="width:70px;">Qty</th>
          <th class="num" style="width:120px;">Line Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Subtotal</span><span>${escapeHtml(formatKes(order.subtotalKes))}</span></div>
      ${discountRow}
      <div class="totals-row"><span>Delivery Fee</span><span>${order.deliveryFeeKes === 0 ? 'FREE' : escapeHtml(formatKes(order.deliveryFeeKes))}</span></div>
      <div class="totals-row grand"><span>Total Due</span><span>${escapeHtml(formatKes(order.totalKes))}</span></div>
    </div>

    <div class="footer-note">
      Thank you for supporting 11,850 smallholder dairy families in Limuru &amp; Kiambu County. Keep Relish yoghurts chilled below 4°C.
    </div>
  `;

  return wrapHtmlDocument(`Invoice ${order.orderNumber} - Limuru Dairy`, body);
}

export function buildPrintableDeliveryNoteHtml(order: OrderReceipt): string {
  const rows = order.items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;"><span class="check-box"></span></td>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td>${escapeHtml(item.size)}</td>
        <td class="num"><strong>${escapeHtml(item.quantity)}</strong></td>
        <td>${escapeHtml(formatTrayNote(item.size, item.quantity))}</td>
      </tr>`
    )
    .join('');

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">Limuru Dairy · Delivery Note</div>
        <div class="brand-sub">Maziwa House Cold-Chain Dispatch · Tel: 020-2010611 / 0713-833814</div>
      </div>
      <div class="doc-badge">
        <strong>Driver Handover</strong>
        <div>Order: ${escapeHtml(order.orderNumber)}</div>
        <div>${escapeHtml(order.placedAt)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Recipient &amp; Drop Location</div>
        <div class="meta-value">${escapeHtml(order.customerName)}</div>
        <div>Phone: ${escapeHtml(order.phone)}</div>
        <div>Address: ${escapeHtml(order.address)}</div>
      </div>
      <div>
        <div class="meta-label">Route &amp; Collection</div>
        <div class="meta-value">${escapeHtml(order.deliveryZoneLabel || 'Standard Route')}</div>
        <div>Window: ${escapeHtml(order.deliveryWindowLabel || order.estimatedDelivery || 'Daily route')}</div>
        <div>Collect Cash: <strong>${order.paymentMethod === 'cash' && order.paymentStatus !== 'paid' ? escapeHtml(formatKes(order.totalKes)) : 'NONE (Prepaid / M-Pesa)'}</strong></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:44px;text-align:center;">Chk</th>
          <th style="width:36px;">#</th>
          <th>Product</th>
          <th style="width:80px;">Size</th>
          <th class="num" style="width:60px;">Qty</th>
          <th style="width:150px;">Tray Breakdown</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="summary-strip" style="margin-top:16px;">
      <span><span class="check-box"></span> Cold-chain van temp &le; 4°C verified</span>
      <span><span class="check-box"></span> Seals &amp; expiry dates checked</span>
      <span><span class="check-box"></span> Crates accounted for</span>
    </div>

    <div class="sign-grid">
      <div><div class="sign-line">Driver / Dispatcher Name, Signature &amp; Time</div></div>
      <div><div class="sign-line">Received in Good Order (Customer Name &amp; Signature)</div></div>
    </div>
  `;

  return wrapHtmlDocument(`Delivery Note ${order.orderNumber} - Limuru Dairy`, body);
}

function formatTrayNote(size: SizeLabel, quantity: number): string {
  const traySize = getTrayPieceCount(size);
  if (!traySize) return `${quantity} pcs`;
  const trays = Math.floor(quantity / traySize);
  const loose = quantity % traySize;
  if (trays === 0) return `${loose} loose`;
  if (loose === 0) return `${trays} tray${trays > 1 ? 's' : ''} (${traySize}/tray)`;
  return `${trays} tray${trays > 1 ? 's' : ''} + ${loose} loose`;
}

export interface AggregatedPickLine {
  name: string;
  size: SizeLabel;
  totalUnits: number;
  trayBreakdown: string;
  orderRefs: string[];
}

export function aggregateOrdersForPickList(orders: OrderReceipt[]): AggregatedPickLine[] {
  const map = new Map<string, { name: string; size: SizeLabel; totalUnits: number; orderRefs: Set<string> }>();
  for (const order of orders) {
    for (const item of order.items) {
      const key = `${item.name.trim().toLowerCase()}|${item.size}`;
      const existing = map.get(key);
      if (existing) {
        existing.totalUnits += item.quantity;
        existing.orderRefs.add(order.orderNumber);
      } else {
        map.set(key, {
          name: item.name,
          size: item.size,
          totalUnits: item.quantity,
          orderRefs: new Set([order.orderNumber]),
        });
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => a.name.localeCompare(b.name) || a.size.localeCompare(b.size))
    .map((entry) => ({
      name: entry.name,
      size: entry.size,
      totalUnits: entry.totalUnits,
      trayBreakdown: formatTrayNote(entry.size, entry.totalUnits),
      orderRefs: Array.from(entry.orderRefs),
    }));
}

export function buildPrintablePickListHtml(
  orders: OrderReceipt[],
  title = 'Daily Crate Pick-List'
): string {
  const lines = aggregateOrdersForPickList(orders);
  const totalUnits = lines.reduce((sum, l) => sum + l.totalUnits, 0);
  const generatedAt = new Date().toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });

  const skuRows =
    lines.length > 0
      ? lines
          .map(
            (line) => `
        <tr>
          <td style="text-align:center;"><span class="check-box"></span></td>
          <td><strong>${escapeHtml(line.name)}</strong></td>
          <td>${escapeHtml(line.size)}</td>
          <td class="num"><strong>${escapeHtml(line.totalUnits)}</strong></td>
          <td>${escapeHtml(line.trayBreakdown)}</td>
          <td style="font-size:10px;color:#475569;">${escapeHtml(line.orderRefs.join(', '))}</td>
        </tr>`
          )
          .join('')
      : `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">No orders selected for picking.</td></tr>`;

  const routeRows = orders
    .map(
      (order, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(order.orderNumber)}</strong></td>
        <td>${escapeHtml(order.customerName)} (${escapeHtml(order.phone)})</td>
        <td>${escapeHtml(order.deliveryZoneLabel || 'Standard')} · ${escapeHtml(order.deliveryWindowLabel || '')}</td>
        <td>${escapeHtml((order.status || 'confirmed').toUpperCase())}</td>
        <td class="num">${order.paymentMethod === 'cash' && order.paymentStatus !== 'paid' ? escapeHtml(formatKes(order.totalKes)) : 'Prepaid'}</td>
      </tr>`
    )
    .join('');

  const body = `
    <div class="doc-header">
      <div>
        <div class="brand">Limuru Dairy · Maziwa House Dispatch</div>
        <div class="brand-sub">Cold-Store Picking &amp; Crate Loading Sheet</div>
      </div>
      <div class="doc-badge">
        <strong>${escapeHtml(title)}</strong>
        <div>Generated: ${escapeHtml(generatedAt)}</div>
      </div>
    </div>

    <div class="summary-strip">
      <span>Orders Included: <strong>${orders.length}</strong></span>
      <span>Unique SKUs: <strong>${lines.length}</strong></span>
      <span>Total Units: <strong>${totalUnits}</strong></span>
    </div>

    <div class="meta-label" style="margin-bottom:4px;">1. Consolidated Cold-Store Crate Picking</div>
    <table>
      <thead>
        <tr>
          <th style="width:44px;text-align:center;">Picked</th>
          <th>Product</th>
          <th style="width:76px;">Size</th>
          <th class="num" style="width:72px;">Total Units</th>
          <th style="width:155px;">Trays + Loose</th>
          <th>Order Refs</th>
        </tr>
      </thead>
      <tbody>${skuRows}</tbody>
    </table>

    <div class="meta-label" style="margin:20px 0 4px;">2. Dispatch Route Manifest</div>
    <table>
      <thead>
        <tr>
          <th style="width:32px;">#</th>
          <th style="width:110px;">Order</th>
          <th>Customer</th>
          <th>Zone &amp; Window</th>
          <th style="width:88px;">Stage</th>
          <th class="num" style="width:92px;">Cash Due</th>
        </tr>
      </thead>
      <tbody>${routeRows}</tbody>
    </table>

    <div class="sign-grid">
      <div><div class="sign-line">Cold-Store Clerk (Packed &amp; Verified)</div></div>
      <div><div class="sign-line">Dispatch Supervisor / Driver Loaded</div></div>
    </div>
  `;

  return wrapHtmlDocument(`${title} - Limuru Dairy`, body);
}

/**
 * Prints sanitized HTML using a hidden sandboxed iframe (never window.open / popups).
 */
export function printHtmlViaIframe(html: string): boolean {
  if (typeof document === 'undefined') return false;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };
  document.body.appendChild(iframe);
  return true;
}
