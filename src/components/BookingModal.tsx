import { useEffect, useState, type FormEvent } from 'react';
import { X, CheckCircle2, Calendar, Clock } from 'lucide-react';
import {
  ATELIER_SERVICES,
  STUDIO_BRANCHES,
  STYLIST_PROFILES,
  type ServiceCategory,
} from '../data/salonData';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialServiceId?: ServiceCategory['id'];
  initialTreatmentName?: string;
  initialStylistName?: string;
  initialFormula?: string;
  initialBranchId?: string;
}

interface BookedRecord {
  confirmationCode: string;
  clientName: string;
  serviceId: string;
  treatmentName?: string;
  branchId: string;
  stylistId: string;
  date: string;
  timeSlot: string;
  aiFormula?: string;
}

const TIME_SLOTS = ['10:00', '11:30', '13:30', '15:00', '16:45', '18:15'];

export default function BookingModal({
  isOpen,
  onClose,
  initialServiceId = 'hairdressing',
  initialTreatmentName,
  initialStylistName,
  initialFormula,
  initialBranchId = 'mayfair',
}: BookingModalProps) {
  const [branchId, setBranchId] = useState(initialBranchId);
  const [serviceId, setServiceId] = useState<ServiceCategory['id']>(initialServiceId);
  const [treatmentName, setTreatmentName] = useState(initialTreatmentName || '');
  const [stylistId, setStylistId] = useState(STYLIST_PROFILES[0].id);
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split('T')[0];
  });
  const [timeSlot, setTimeSlot] = useState('11:30');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [aiFormula, setAiFormula] = useState(initialFormula || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationCode, setConfirmationCode] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [myBookings, setMyBookings] = useState<BookedRecord[]>([]);

  useEffect(() => {
    if (isOpen) {
      setServiceId(initialServiceId);
      setTreatmentName(initialTreatmentName || '');
      setBranchId(initialBranchId);
      setAiFormula(initialFormula || '');
      if (initialStylistName) {
        const match = STYLIST_PROFILES.find(
          (s) => s.name.toLowerCase() === initialStylistName.toLowerCase()
        );
        if (match) setStylistId(match.id);
      }
      setConfirmationCode(null);
      setError(null);
      setShowHistory(false);
      fetch('/api/bookings')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.bookings) setMyBookings(data.bookings);
        })
        .catch(() => {});
    }
  }, [
    isOpen,
    initialServiceId,
    initialTreatmentName,
    initialStylistName,
    initialFormula,
    initialBranchId,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedService = ATELIER_SERVICES.find((s) => s.id === serviceId) ?? ATELIER_SERVICES[0];
  const selectedBranch = STUDIO_BRANCHES.find((b) => b.id === branchId) ?? STUDIO_BRANCHES[0];
  const selectedStylist = STYLIST_PROFILES.find((s) => s.id === stylistId) ?? STYLIST_PROFILES[0];
  const activeTreatment =
    selectedService.treatments.find((t) => t.name === treatmentName) ??
    selectedService.treatments[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName,
          clientEmail,
          clientPhone,
          branchId,
          serviceId,
          treatmentName: activeTreatment.name,
          stylistId,
          date,
          timeSlot,
          aiFormula: aiFormula.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not complete reservation.');
      }
      setConfirmationCode(data.booking.confirmationCode);
      setMyBookings((prev) => [data.booking, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="relative w-full max-w-2xl rounded-[2rem] bg-[#F5F0EA] border border-[#2A2421]/15 p-6 sm:p-8 text-[#2A2421] my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-[#5C534E] hover:text-[#2A2421] hover:bg-[#EAE1D7] transition-colors"
          aria-label="Close booking dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {myBookings.length > 0 && !confirmationCode && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-xs font-medium text-[#9C7959] hover:text-[#2A2421] underline underline-offset-4 cursor-pointer tabular-nums"
            >
              {showHistory
                ? 'Back to Reservation Form'
                : `View Confirmed Reservations (${myBookings.length})`}
            </button>
          </div>
        )}

        {showHistory ? (
          <div className="space-y-3 py-2">
            <h3 id="booking-modal-title" className="font-serif text-3xl">
              Confirmed Appointments
            </h3>
            {myBookings.map((b) => {
              const br = STUDIO_BRANCHES.find((x) => x.id === b.branchId);
              const st = STYLIST_PROFILES.find((x) => x.id === b.stylistId);
              return (
                <div
                  key={b.confirmationCode}
                  className="rounded-2xl bg-white border border-[#2A2421]/10 p-4 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs text-[#9C7959] font-medium tabular-nums">
                    <span>{b.confirmationCode}</span>
                    <span>
                      {b.date} · {b.timeSlot}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#2A2421]">
                    {b.treatmentName || b.serviceId}
                  </p>
                  <p className="text-xs text-[#5C534E]">
                    {br?.district} · {st?.name} · Guest: {b.clientName}
                  </p>
                  {b.aiFormula && (
                    <p className="text-[11px] text-[#7A6D64]">Formula: {b.aiFormula}</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : confirmationCode ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#B59272] mx-auto" />
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A6D64]">
              Reservation Confirmed · {confirmationCode}
            </p>
            <h3 id="booking-modal-title" className="font-serif text-3xl sm:text-4xl">
              We look forward to welcoming you, {clientName}.
            </h3>
            <p className="text-sm text-[#5C534E] max-w-md mx-auto leading-relaxed">
              Your {activeTreatment.name} with {selectedStylist.name} at {selectedBranch.district}{' '}
              is reserved for <span className="font-medium text-[#2A2421]">{date}</span> at{' '}
              <span className="font-medium text-[#2A2421] tabular-nums">{timeSlot}</span>.
            </p>
            {aiFormula && (
              <div className="inline-block rounded-xl bg-white border border-[#2A2421]/10 px-4 py-2 text-xs text-[#5C534E]">
                Attached AI Formula: <span className="font-medium text-[#2A2421]">{aiFormula}</span>
              </div>
            )}
            <div className="pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-8 py-3 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-xs text-[#7A6D64]">Private Atelier Appointment</p>
            <h3 id="booking-modal-title" className="font-serif text-3xl sm:text-4xl mt-0.5">
              Reserve Your Session
            </h3>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1.5">
                    Atelier Location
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

                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1.5">
                    Discipline
                  </span>
                  <select
                    value={serviceId}
                    onChange={(e) => {
                      const nextId = e.target.value as ServiceCategory['id'];
                      setServiceId(nextId);
                      setTreatmentName('');
                    }}
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  >
                    {ATELIER_SERVICES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block sm:col-span-2">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1.5">
                    Specific Treatment
                  </span>
                  <select
                    value={activeTreatment.name}
                    onChange={(e) => setTreatmentName(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  >
                    {selectedService.treatments.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} — {t.duration} ({t.price})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1.5">
                    Master Stylist
                  </span>
                  <select
                    value={stylistId}
                    onChange={(e) => setStylistId(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  >
                    {STYLIST_PROFILES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} — {st.role.split('·')[0].trim()}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#5C534E] mb-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Preferred Date
                  </span>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#B59272]"
                  />
                </label>
              </div>

              <div>
                <span className="flex items-center gap-1.5 text-xs font-medium text-[#5C534E] mb-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Available Time Slots
                </span>
                <div className="flex flex-wrap gap-2">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setTimeSlot(slot)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                        timeSlot === slot
                          ? 'bg-[#2A2421] text-white border-[#2A2421]'
                          : 'bg-white text-[#5C534E] border-[#2A2421]/15 hover:border-[#B59272]'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {aiFormula && (
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1.5">
                    Attached AI Look / Shade Formula
                  </span>
                  <input
                    type="text"
                    value={aiFormula}
                    onChange={(e) => setAiFormula(e.target.value)}
                    className="w-full rounded-xl bg-white border border-[#B59272]/40 px-3.5 py-2 text-sm text-[#2A2421]"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">Full Name</span>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Clara Moreau"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">Email</span>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="clara@domain.com"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-[#5C534E] mb-1">Phone</span>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+44 7700 900123"
                    className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#B59272]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Personal Preferences (optional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred beverage, quiet chair, or allergy notes"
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

              <div className="flex items-center justify-between gap-4 pt-2">
                <p className="text-xs text-[#7A6D64] tabular-nums">
                  {activeTreatment.duration} · {activeTreatment.price}
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#B59272] hover:bg-[#9C7959] disabled:opacity-60 text-white text-sm font-medium px-7 py-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submitting ? 'Confirming...' : 'Confirm Appointment'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
