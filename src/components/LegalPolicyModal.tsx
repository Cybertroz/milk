import React, { useEffect, useState } from 'react';
import { FileCheck2, ShieldCheck, ThermometerSnowflake, X } from 'lucide-react';

export type LegalPolicyTab = 'privacy' | 'terms' | 'returns';

interface LegalPolicyModalProps {
  isOpen: boolean;
  initialTab?: LegalPolicyTab;
  onClose: () => void;
}

export function LegalPolicyModal({
  isOpen,
  initialTab = 'privacy',
  onClose,
}: LegalPolicyModalProps) {
  const [activeTab, setActiveTab] = useState<LegalPolicyTab>(initialTab);

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d2433]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Limuru Dairy Legal Policies"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full max-w-2xl bg-white rounded-2xl border border-[#c3e8fb] shadow-[0_24px_80px_rgba(13,36,51,0.34)] overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#eef8fe] px-6 py-4 border-b border-[#c3e8fb] flex items-center justify-between shrink-0">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
              Governance &amp; Consumer Protection
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#0d2433]">
              Privacy Policy, Terms &amp; Cold-Chain Guarantee
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal policy modal"
            className="w-8 h-8 rounded-lg bg-white border border-[#c3e8fb] inline-flex items-center justify-center text-[#0d2433] hover:bg-[#dff1fb] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Policy Tabs */}
        <div className="px-6 py-3 bg-white border-b border-[#eef8fe] flex flex-wrap gap-2 shrink-0">
          {[
            { id: 'privacy' as const, label: 'Privacy Policy (DPA 2019)', Icon: ShieldCheck },
            { id: 'terms' as const, label: 'Terms & Conditions', Icon: FileCheck2 },
            { id: 'returns' as const, label: 'Cold-Chain Return Policy', Icon: ThermometerSnowflake },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0d2433] text-white'
                    : 'bg-[#eef8fe] text-[#0d2433]/80 hover:bg-[#dff1fb]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm leading-relaxed text-[#0d2433]/85">
          {activeTab === 'privacy' && (
            <>
              <h3 className="text-base font-bold text-[#0d2433]">
                Privacy Notice · Kenya Data Protection Act, 2019 Compliance
              </h3>
              <p>
                Limuru Dairy Farmers’ Co-operative Society Ltd. (&ldquo;Limuru Dairy&rdquo;, Maziwa House,
                P.O. Box 8-00217, Limuru) processes customer, stockist, and cooperative member data
                in accordance with the <strong>Kenya Data Protection Act, 2019</strong>.
              </p>
              <div className="space-y-2 bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl p-4">
                <div>
                  <strong>Data We Collect:</strong> Name, verified email address, M-Pesa phone number,
                  estate/street delivery address, and optional cooperative member numbers when
                  submitting orders, wholesale quotes, or veterinary dispatch requests.
                </div>
                <div>
                  <strong>Purpose &amp; Security:</strong> Information is used strictly to fulfill
                  cold-chain deliveries, issue Safaricom M-Pesa STK payment prompts, schedule LIMDA
                  Feeds or veterinary visits, and send order receipts. Payment PINs are never stored.
                </div>
                <div>
                  <strong>Your Rights:</strong> Under Sections 26–40 of the Data Protection Act, you
                  may request access, correction, or deletion of your contact records anytime via{' '}
                  <a href="mailto:info@limurudairy.co.ke" className="text-[#0a74b5] underline font-semibold">
                    info@limurudairy.co.ke
                  </a>{' '}
                  or 020-2010611.
                </div>
              </div>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <h3 className="text-base font-bold text-[#0d2433]">
                Terms &amp; Conditions of Sale &amp; Wholesale Supply
              </h3>
              <p>
                All Limuru Fresh 90-day whole milk, Relish yoghurt, and LIMDA animal ration orders are
                supplied directly by Limuru Dairy Farmers’ Co-operative Society Ltd.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Pricing &amp; Delivery Fees:</strong> Retail prices are listed in Kenyan
                  Shillings (KES). Household orders of KES 1,500 or above qualify for free scheduled
                  van delivery within Limuru, Kiambu corridors, and supported Nairobi estates.
                </li>
                <li>
                  <strong>Payment Methods:</strong> M-Pesa STK Push payments settle directly upon
                  PIN confirmation. Cash-on-delivery orders are payable upon physical inspection at
                  the doorstep.
                </li>
                <li>
                  <strong>Wholesale Quotes:</strong> Submitted institutional/wholesale crate estimates
                  remain valid for 7 calendar days subject to stock and cold-van scheduling.
                </li>
                <li>
                  <strong>Regulatory Standards:</strong> Every consumer batch carries KEBS
                  standardization marks and is licensed by the Kenya Dairy Board.
                </li>
              </ul>
            </>
          )}

          {activeTab === 'returns' && (
            <>
              <h3 className="text-base font-bold text-[#0d2433]">
                24-Hour Cold-Chain Return &amp; Replacement Policy
              </h3>
              <p>
                Our chilled fleet transports Relish yoghurts and Limuru Fresh pasteurized packs below
                4°C from our Limuru plant straight to your door or retail depot.
              </p>
              <div className="space-y-2 bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl p-4">
                <div>
                  <strong>Damaged or Compromised Packs:</strong> If any bottle or pouch arrives with
                  a broken tamper seal, temperature breach, or transit damage, report the batch code
                  within <strong>24 hours</strong> of delivery via <strong>0713-833814</strong> or{' '}
                  <strong>info@limurudairy.co.ke</strong>.
                </div>
                <div>
                  <strong>Same/Next-Van Replacement or M-Pesa Refund:</strong> Verified cold-chain
                  claims receive a full same-day replacement on the next scheduled dispatch van or a
                  direct M-Pesa refund within 24–48 business hours.
                </div>
              </div>
            </>
          )}
        </div>

        <div className="bg-[#eef8fe] px-6 py-3 border-t border-[#c3e8fb] flex items-center justify-between text-xs shrink-0">
          <span className="text-[#0d2433]/70">Maziwa House, Limuru · Kenya Dairy Board Licensed</span>
          <button
            type="button"
            onClick={onClose}
            className="font-bold text-[#0a74b5] hover:text-[#0d2433] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
