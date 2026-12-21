import type { AdminRole, OrderReceipt } from '../types/dairy.ts';
import { normalizeKenyanPhone, sanitizeTextInput } from './security.ts';

export function normalizeCpanelUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 48);
}

export function getAdminRoleLabel(role: AdminRole): string {
  switch (role) {
    case 'owner':
      return 'Owner Admin';
    case 'tracker':
      return 'Order Tracker';
    case 'sales':
      return 'Sales Delivery (WhatsApp)';
    case 'dispatcher':
    default:
      return 'Dispatch Staff';
  }
}

export function toWhatsAppDigits(rawPhone: string): string {
  const normalized = normalizeKenyanPhone(rawPhone);
  if (normalized) return normalized;
  return rawPhone.replace(/\D/g, '').slice(0, 15);
}

/**
 * Builds a clean, safe WhatsApp click-to-chat delivery message for a salesperson
 * delivering a Limuru Dairy order directly to the customer.
 */
export function buildCustomerWhatsAppDeliveryText(
  order: OrderReceipt,
  salesPersonName?: string
): string {
  const itemsText = order.items
    .map((item) => `• ${item.name} (${item.size}) × ${item.quantity}`)
    .join('\n');
  const paymentLine =
    order.paymentStatus === 'paid'
      ? `Payment: PAID (${order.paymentMethod === 'mpesa' ? `M-Pesa${order.mpesaReceiptNumber ? ` #${order.mpesaReceiptNumber}` : ''}` : 'Settled'})`
      : `Amount Due on Delivery: KES ${order.totalKes} (${order.paymentMethod === 'mpesa' ? 'M-Pesa Till' : 'Cash / M-Pesa'})`;

  const lines = [
    `Hello ${sanitizeTextInput(order.customerName, 80)},`,
    `This is ${sanitizeTextInput(salesPersonName || 'Limuru Dairy Dispatch', 80)} from Limuru Dairy with your order #${order.orderNumber}.`,
    '',
    itemsText,
    '',
    `Delivery Area: ${sanitizeTextInput(order.deliveryZoneLabel || 'Limuru / Nairobi', 80)}`,
    `Address: ${sanitizeTextInput(order.address, 180)}`,
    order.deliveryWindowLabel ? `Window: ${sanitizeTextInput(order.deliveryWindowLabel, 80)}` : '',
    paymentLine,
    order.trackingNotes ? `Note: ${sanitizeTextInput(order.trackingNotes, 180)}` : '',
    '',
    'Please confirm if you are ready to receive your chilled delivery.',
  ].filter((l) => l !== '');

  return lines.join('\n');
}

export function buildCustomerWhatsAppDeliveryUrl(
  order: OrderReceipt,
  salesPersonName?: string
): string {
  const digits = toWhatsAppDigits(order.phone);
  if (!digits) return '';
  const message = buildCustomerWhatsAppDeliveryText(order, salesPersonName);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds a prefilled WhatsApp message from Dispatch/cPanel to an assigned salesperson
 * with full delivery details, customer contact, items, and payment status.
 */
export function buildSalesAssignmentWhatsAppUrl(
  order: OrderReceipt,
  salesPhone: string,
  salesName: string
): string {
  const digits = toWhatsAppDigits(salesPhone);
  if (!digits) return '';
  const itemsText = order.items
    .map((item) => `- ${item.name} (${item.size}) x${item.quantity}`)
    .join('\n');
  const paymentLine =
    order.paymentStatus === 'paid'
      ? `PAID via M-Pesa${order.mpesaReceiptNumber ? ` (${order.mpesaReceiptNumber})` : ''}`
      : `COLLECT KES ${order.totalKes} (${order.paymentMethod === 'mpesa' ? 'M-Pesa Till' : 'Cash'})`;

  const message = [
    `Hi ${sanitizeTextInput(salesName, 60)}, new delivery assigned from Site cPanel:`,
    `Order: #${order.orderNumber}`,
    `Customer: ${sanitizeTextInput(order.customerName, 80)} (${sanitizeTextInput(order.phone, 24)})`,
    `Zone: ${sanitizeTextInput(order.deliveryZoneLabel || 'N/A', 80)}`,
    `Address: ${sanitizeTextInput(order.address, 180)}`,
    `Items:\n${itemsText}`,
    `Payment: ${paymentLine}`,
    order.trackingNotes ? `Tracking Note: ${sanitizeTextInput(order.trackingNotes, 160)}` : '',
    `Please contact customer on WhatsApp and mark Dispatched/Delivered in cPanel.`,
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
