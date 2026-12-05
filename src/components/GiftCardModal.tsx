import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Gift, X } from 'lucide-react';
import { STUDIO_BRANCHES } from '../data/salonData';
import TiltCard3D from './TiltCard3D';

interface GiftCardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GIFT_AMOUNTS = [150, 250, 400, 650];

export default function GiftCardModal({ isOpen, onClose }: GiftCardModalProps) {
  const [amount, setAmount] = useState<number>(250);
  const [branchId, setBranchId] = useState<string>(STUDIO_BRANCHES[0].id);
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('Enjoy an afternoon of bespoke calm and artistry.');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedCode, setIssuedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIssuedCode(null);
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedBranch = STUDIO_BRANCHES.find((b) => b.id === branchId) ?? STUDIO_BRANCHES[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/gift-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount,
          branchId,
          recipientName,
          recipientEmail,
          senderName,
          message,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not issue gift card.');
      }
      setIssuedCode(data.giftCard.cardCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue gift card.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-card-title"
    >
      <div className="relative w-full max-w-xl rounded-[2rem] bg-[#F5F0EA] border border-[#2A2421]/15 p-6 sm:p-8 text-[#2A2421] my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-[#5C534E] hover:text-[#2A2421] hover:bg-[#EAE1D7] transition-colors"
          aria-label="Close gift card dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {issuedCode ? (
          <div className="py-5 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#B59272] mx-auto" />
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A6D64]">
              Digital Invitation Issued · {issuedCode}
            </p>
            <h3 id="gift-card-title" className="font-serif text-3xl">
              Gift Card Prepared for {recipientName}
            </h3>
            <p className="text-sm text-[#5C534E] max-w-md mx-auto">
              A bespoke £{amount} invitation redeemable at {selectedBranch.district} has been logged
              for {recipientEmail}.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-7 py-3 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 text-xs text-[#7A6D64]">
              <Gift className="w-4 h-4 text-[#B59272]" />
              <span>Atelier Gift Experience</span>
            </div>
            <h3 id="gift-card-title" className="font-serif text-3xl mt-1">
              Compose a Gift Invitation
            </h3>

            {/* Live 3D Tilting Metallic Card Preview */}
            <div className="mt-5">
              <TiltCard3D maxTilt={10} className="rounded-2xl">
                <div className="rounded-2xl bg-gradient-to-br from-[#352C27] via-[#261F1B] to-[#4A3B31] text-[#F5F0EA] p-6 border border-[#C8A47C]/35 flex flex-col justify-between min-h-[168px]">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-serif text-2xl tracking-tight">Aurelia.</p>
                      <p className="text-[11px] text-[#D8C7B4] mt-0.5">
                        {selectedBranch.district}
                      </p>
                    </div>
                    <p className="font-serif text-3xl text-[#E4C29A] tabular-nums">£{amount}</p>
                  </div>
                  <div className="mt-6 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#B8A898]">Prepared for</p>
                      <p className="text-sm font-medium truncate">
                        {recipientName.trim() || 'Your Honored Guest'}
                      </p>
                    </div>
                    <p className="text-[11px] text-[#D8C7B4] shrink-0">
                      {senderName.trim() ? `From ${senderName}` : 'Bespoke Hair Atelier'}
                    </p>
                  </div>
                </div>
              </TiltCard3D>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                {GIFT_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(val)}
                    className={`px-4 py-2 rounded-full text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                      amount === val
                        ? 'bg-[#2A2421] text-white border-[#2A2421]'
                        : 'bg-white text-[#5C534E] border-[#2A2421]/15 hover:border-[#B59272]'
                    }`}
                  >
                    £{val}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">
                    Recipient Name
                  </span>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Sophia Laurent"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">
                    Recipient Email
                  </span>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="sophia@domain.com"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">Your Name</span>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Elena"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">
                    Preferred Branch
                  </span>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  >
                    {STUDIO_BRANCHES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.district}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Personal Note
                </span>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                />
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F0] border border-[#D48C82] px-3.5 py-2 text-xs text-[#7D2B22]"
                >
                  {error}
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#B59272] hover:bg-[#9C7959] disabled:opacity-60 text-white text-sm font-medium px-7 py-3 transition-colors cursor-pointer"
                >
                  {submitting ? 'Issuing Invitation...' : `Issue £${amount} Gift Card`}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
