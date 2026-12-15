import { EventEmitter } from 'node:events';
import type { OrderReceipt } from '../types/dairy.ts';

export interface OrderRealtimePayload {
  order: OrderReceipt;
  reason:
    | 'initial'
    | 'created'
    | 'payment_updated'
    | 'status_updated'
    | 'notification_dispatched';
  timestamp: string;
}

class OrderRealtimeHub {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  subscribe(
    orderNumber: string,
    listener: (payload: OrderRealtimePayload) => void
  ): () => void {
    const channel = `order:${orderNumber.trim().toUpperCase()}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }

  publish(
    orderNumber: string,
    order: OrderReceipt,
    reason: OrderRealtimePayload['reason']
  ): void {
    const channel = `order:${orderNumber.trim().toUpperCase()}`;
    this.emitter.emit(channel, {
      order,
      reason,
      timestamp: new Date().toISOString(),
    } satisfies OrderRealtimePayload);
  }
}

export const orderRealtimeHub = new OrderRealtimeHub();
