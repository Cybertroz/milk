import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Send, X } from 'lucide-react';
import type { ContactInquiryRecord, ContactTopic } from '../types/dairy';
import { auth, saveInquiryToFirestore } from '../lib/firebase';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

interface ContactInquiryModalProps {
  isOpen: boolean;
  initialTopic?: ContactTopic;
  onClose: () => void;
}

const TOPICS: Array<{ id: ContactTopic; label: string }> = [
  { id: 'stockist-application', label: 'Apply as a Retail / Wholesale Stockist' },
  { id: 'wholesale', label: 'School / Institutional Supply' },
  { id: 'order-support', label: 'Order & Cold-Chain Support' },
  { id: 'farmer-desk', label: 'Farmer Membership & Collection Centres' },
  { id: 'media-general', label: 'General Cooperative Inquiry' },
];

export function ContactInquiryModal({
  isOpen,
  initialTopic = 'stockist-application',
  onClose,
}: ContactInquiryModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState<ContactTopic>(initialTopic);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ContactInquiryRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTopic(initialTopic);
      setError('');
    }
  }, [isOpen, initialTopic]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your full name or business name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please share a brief message (at least 10 characters).');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch(resolveApiUrl('/api/contact'), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          topic,
          message: message.trim(),
        }),
      });
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) {
        setError('Contact desk is offline in static preview. Please call 020-2010611.');
        return;
      }
      const data = (await res.json()) as {
        inquiry?: ContactInquiryRecord;
        error?: string;
        fieldErrors?: Record<string, string>;
      };
      if (!res.ok || !data.inquiry) {
        const firstFieldErr = data.fieldErrors ? Object.values(data.fieldErrors)[0] : undefined;
        setError(firstFieldErr || data.error || 'Could not submit inquiry right now.');
        return;
      }

      setReceipt(data.inquiry);
      if (auth.currentUser?.emailVerified) {
        void saveInquiryToFirestore(data.inquiry).catch(() => {});
      }
      setMessage('');
    } catch {
      setError('Network error while sending message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d2433]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Contact Limuru Dairy Desk"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full max-w-lg bg-white rounded-2xl border border-[#c3e8fb] shadow-[0_24px_80px_rgba(13,36,51,0.34)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0d2433] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-[#8fd5f7]" aria-hidden="true" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8fd5f7]">
                Maziwa House Desk
              </div>
              <h2 className="text-base font-bold">Send Message or Stockist Inquiry</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[80dvh] overflow-y-auto">
          {receipt ? (
            <div
              data-testid="contact-inquiry-receipt"
              className="bg-[#eef8fe] border border-[#8fd5f7] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2.5 text-[#0a74b5]">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider">
                    Inquiry Logged
                  </div>
                  <div className="text-sm font-extrabold text-[#0d2433] font-mono">
                    Ref #{receipt.inquiryId}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#0d2433]/80 leading-relaxed">
                Thank you, <strong>{receipt.name}</strong>. Our Limuru cooperative desk has logged
                your request and will respond via <strong>{receipt.email}</strong> or phone during
                dispatch hours.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReceipt(null)}
                  className="px-4 py-2 bg-white border border-[#c3e8fb] text-xs font-bold text-[#0d2433] cursor-pointer"
                >
                  Send Another
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#0d2433] text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="contact-topic" className="block text-xs font-semibold text-[#0d2433] mb-1">
                  Inquiry Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as ContactTopic)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                >
                  {TOPICS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#0d2433] mb-1">
                    Full Name / Shop Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ruaka Fresh Mart"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#0d2433] mb-1">
                    Phone (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0713833814"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-[#0d2433] mb-1">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#0d2433] mb-1">
                  Message &amp; Location Details
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your estate/shop location, estimated crate needs, or question..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#991b1b]" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-shine w-full rounded-xl inline-flex items-center justify-center gap-2 bg-[#0a74b5] hover:bg-[#0d2433] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-5 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Sending Inquiry...' : 'Submit Inquiry'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
