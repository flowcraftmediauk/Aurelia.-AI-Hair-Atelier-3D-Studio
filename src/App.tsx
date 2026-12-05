import { useState } from 'react';
import { ArrowRight, Check, Copy, Menu, Play, X } from 'lucide-react';
import {
  ATELIER_SERVICES,
  HAIR_SHADE_PRESETS,
  HERO_PORTRAIT_IMAGE,
  LOOKBOOK_ENTRIES,
  STUDIO_BRANCHES,
  STUDIO_INTERIOR_IMAGE,
  STYLIST_PROFILES,
  type AIConsultationResult,
  type HairShadePreset,
  type HairSilhouetteId,
  type LookbookEntry,
  type ServiceCategory,
} from './data/salonData';
import HeroSculpture3D from './components/HeroSculpture3D';
import HairTryOnStage, { type ActiveHairLook } from './components/HairTryOnStage';
import AIConsultationPanel from './components/AIConsultationPanel';
import BookingModal from './components/BookingModal';
import GiftCardModal from './components/GiftCardModal';
import TiltCard3D from './components/TiltCard3D';
import CircularStamp from './components/CircularStamp';

function ImageWithFallback({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE1D7] to-[#D8CBBF] text-[#5C534E] p-6 text-center ${className}`}
      >
        <span className="font-serif text-xl text-[#2A2421]">Aurelia.</span>
        <span className="text-xs mt-1 max-w-[18ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function App() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<ServiceCategory['id']>('hairdressing');
  const [customPortraitUrl, setCustomPortraitUrl] = useState<string | null>(null);
  const [activeLook, setActiveLook] = useState<ActiveHairLook>({
    name: HAIR_SHADE_PRESETS[0].name,
    silhouette: HAIR_SHADE_PRESETS[0].silhouette,
    baseHex: HAIR_SHADE_PRESETS[0].baseHex,
    highlightHex: HAIR_SHADE_PRESETS[0].highlightHex,
    sheenLevel: HAIR_SHADE_PRESETS[0].sheenLevel,
    finishLabel: HAIR_SHADE_PRESETS[0].finishLabel,
    formulaNote: HAIR_SHADE_PRESETS[0].formulaNote,
  });

  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingPrefill, setBookingPrefill] = useState<{
    serviceId?: ServiceCategory['id'];
    treatmentName?: string;
    stylistName?: string;
    formula?: string;
    branchId?: string;
  }>({});
  const [studioTourOpen, setStudioTourOpen] = useState(false);
  const [giftCardOpen, setGiftCardOpen] = useState(false);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

  const activeService =
    ATELIER_SERVICES.find((s) => s.id === selectedServiceId) ?? ATELIER_SERVICES[0];

  const openBooking = (opts?: {
    serviceId?: ServiceCategory['id'];
    treatmentName?: string;
    stylistName?: string;
    formula?: string;
    branchId?: string;
  }) => {
    setBookingPrefill(opts ?? {});
    setBookingOpen(true);
  };

  const handleSelectPreset = (preset: HairShadePreset) => {
    setActiveLook((prev) => ({
      ...prev,
      name: preset.name,
      baseHex: preset.baseHex,
      highlightHex: preset.highlightHex,
      sheenLevel: preset.sheenLevel,
      finishLabel: preset.finishLabel,
      formulaNote: preset.formulaNote,
    }));
  };

  const handleChangeSilhouette = (silhouette: HairSilhouetteId) => {
    setActiveLook((prev) => ({
      ...prev,
      silhouette,
    }));
  };

  const handleCustomColorChange = (baseHex: string, highlightHex: string) => {
    setActiveLook((prev) => ({
      ...prev,
      name: `Custom Shade (${baseHex.toUpperCase()})`,
      baseHex,
      highlightHex,
      finishLabel: 'Custom Atelier Pigment',
      formulaNote: `Bespoke ${baseHex.toUpperCase()} blend with sunlit ribbon lift`,
    }));
  };

  const handleAIRecommendation = (rec: AIConsultationResult) => {
    const validSil: HairSilhouetteId =
      rec.silhouetteStyle === 'bob' ||
      rec.silhouetteStyle === 'lob' ||
      rec.silhouetteStyle === 'waves' ||
      rec.silhouetteStyle === 'updo'
        ? rec.silhouetteStyle
        : 'waves';

    const cleanBase = String(rec.baseHex || '').trim().replace(/^#/, '');
    const cleanHl = String(rec.highlightHex || '').trim().replace(/^#/, '');

    setActiveLook({
      name: rec.colorFormula || rec.lookTitle,
      silhouette: validSil,
      baseHex: /^[0-9a-fA-F]{6}$/.test(cleanBase) ? `#${cleanBase}` : '#5E3824',
      highlightHex: /^[0-9a-fA-F]{6}$/.test(cleanHl) ? `#${cleanHl}` : '#C28A5B',
      sheenLevel: Math.min(0.98, Math.max(0.35, rec.sheenLevel || 0.85)),
      finishLabel: 'AI Calibrated Finish',
      formulaNote: rec.cutArchitecture,
    });
  };

  const handleBookAIRecommendation = (rec: AIConsultationResult) => {
    openBooking({
      serviceId: rec.recommendedServiceId,
      stylistName: rec.recommendedStylist,
      formula: `${rec.lookTitle} — ${rec.colorFormula}`,
    });
  };

  const handlePreviewLookbook = (entry: LookbookEntry) => {
    setActiveLook({
      name: entry.title,
      silhouette: entry.silhouette,
      baseHex: entry.baseHex,
      highlightHex: entry.highlightHex,
      sheenLevel: entry.sheenLevel,
      finishLabel: 'Lookbook Signature',
      formulaNote: entry.formulaUsed,
    });
    document.getElementById('ai-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyEmail = (id: string, email: string) => {
    navigator.clipboard?.writeText(email).catch(() => {});
    setCopiedEmailId(id);
    window.setTimeout(() => {
      setCopiedEmailId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  return (
    <div id="top" className="min-h-screen bg-[#F5F0EA] text-[#2A2421]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#F5F0EA]/95 border-b border-[#2A2421]/8">
        <div className="max-w-[1220px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#top"
            className="font-serif text-3xl tracking-tight text-[#2A2421] whitespace-nowrap shrink-0"
          >
            Aurelia.
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm text-[#5C534E]"
          >
            <a
              href="#services"
              className="hover:text-[#2A2421] transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#ai-studio"
              className="hover:text-[#2A2421] transition-colors whitespace-nowrap shrink-0"
            >
              AI Hair Studio
            </a>
            <a
              href="#atelier"
              className="hover:text-[#2A2421] transition-colors whitespace-nowrap shrink-0"
            >
              Atelier
            </a>
            <a
              href="#stylists"
              className="hover:text-[#2A2421] transition-colors whitespace-nowrap shrink-0"
            >
              Stylists
            </a>
            <a
              href="#lookbook"
              className="hover:text-[#2A2421] transition-colors whitespace-nowrap shrink-0"
            >
              Lookbook
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openBooking()}
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-xs font-medium px-5 py-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book Visit
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#2A2421] hover:bg-[#EAE1D7]"
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-[#2A2421]/10 bg-[#F5F0EA] px-6 py-4 space-y-3">
            <div className="flex flex-col gap-2.5 text-sm text-[#2A2421]">
              <a href="#services" onClick={() => setMobileNavOpen(false)}>
                Services
              </a>
              <a href="#ai-studio" onClick={() => setMobileNavOpen(false)}>
                AI Hair Studio
              </a>
              <a href="#atelier" onClick={() => setMobileNavOpen(false)}>
                Atelier
              </a>
              <a href="#stylists" onClick={() => setMobileNavOpen(false)}>
                Stylists
              </a>
              <a href="#lookbook" onClick={() => setMobileNavOpen(false)}>
                Lookbook
              </a>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                openBooking();
              }}
              className="w-full rounded-full bg-[#B59272] text-white text-sm font-medium px-5 py-2.5"
            >
              Book Visit
            </button>
          </div>
        )}
      </header>

      <main>
        {/* HOME PAGE HERO — Signature 3D Brushed-Brass & Silk Halo around Arched Portrait */}
        <section className="relative overflow-hidden pt-10 pb-16 lg:pt-14 lg:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 bottom-8 w-[380px] h-[380px] rounded-full bg-[#ECE3D8]/75"
          />

          <div className="relative max-w-[1220px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-8">
            <div className="lg:col-span-6 space-y-8">
              <div className="space-y-2">
                <p className="text-xs text-[#7A6D64]">
                  Mayfair · Chelsea · London Bespoke Hair Atelier
                </p>
                <h1
                  className="font-serif font-normal text-[#2A2421] tracking-tight leading-[0.98]"
                  style={{
                    fontSize: 'clamp(2.85rem, 5.2vw, 4.75rem)',
                    textWrap: 'balance',
                  }}
                >
                  AI Hair
                  <br />
                  studio
                  <br />
                  &ldquo;Aurelia.&rdquo;
                </h1>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-lg">
                <a
                  href="#ai-studio"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-7 py-3.5 transition-colors whitespace-nowrap shrink-0"
                >
                  Try Hair &amp; Color AI
                  <ArrowRight className="w-4 h-4" />
                </a>
                <p className="text-xs sm:text-sm text-[#5C534E] leading-relaxed">
                  Comfort, individual proportion diagnostics, and bespoke color artistry tailored
                  to your natural movement.
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#7A6D64] tabular-nums">
                <a href="tel:+442079460812" className="hover:text-[#2A2421] transition-colors">
                  Mayfair: +44 20 7946 0812
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:+442079460495" className="hover:text-[#2A2421] transition-colors">
                  Chelsea: +44 20 7946 0495
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 relative flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[440px] aspect-[3/4]">
                <div className="hidden sm:block absolute -top-10 -left-12 w-56 h-56 z-20">
                  <CircularStamp />
                </div>

                <div className="relative w-full h-full rounded-t-full overflow-hidden bg-[#EAE1D7] border border-[#2A2421]/10">
                  <ImageWithFallback
                    src={HERO_PORTRAIT_IMAGE}
                    alt="Editorial beauty portrait with luminous chestnut-bronze waves at Aurelia salon"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                {/* Home Page 3D Brushed-Brass & Silk Halo */}
                <div className="absolute -inset-6 z-10">
                  <HeroSculpture3D />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SERVICES SECTION — 4 iconic arched 3D-tilt cards + interactive treatment menu */}
        <section id="services" className="bg-[#FAF7F3] py-16 lg:py-24 border-y border-[#2A2421]/8">
          <div className="max-w-[1220px] mx-auto px-6">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="font-serif text-3xl sm:text-4xl tracking-wide text-[#2A2421] uppercase">
                Atelier &ldquo;Aurelia&rdquo; Services
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {ATELIER_SERVICES.map((service) => {
                const isSelected = selectedServiceId === service.id;
                return (
                  <TiltCard3D key={service.id} maxTilt={7} className="rounded-t-full">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        if (window.innerWidth < 1024) {
                          document
                            .getElementById('service-options-panel')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }
                      }}
                      className="w-full group text-left focus:outline-none cursor-pointer"
                    >
                      <div
                        className={`relative aspect-[3/4] w-full rounded-t-full overflow-hidden bg-[#EAE1D7] transition-all duration-200 ${
                          isSelected
                            ? 'ring-2 ring-[#B59272] ring-offset-4 ring-offset-[#FAF7F3]'
                            : 'border border-[#2A2421]/10'
                        }`}
                      >
                        <ImageWithFallback
                          src={service.image}
                          alt={service.imageAlt}
                          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="mt-4 flex items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-medium transition-colors ${
                            isSelected ? 'text-[#9C7959]' : 'text-[#2A2421] group-hover:text-[#9C7959]'
                          }`}
                        >
                          {service.title}
                        </span>
                        <span className="text-xs text-[#7A6D64] tabular-nums shrink-0">
                          from {service.startingPrice}
                        </span>
                      </div>
                      <p className="text-xs text-[#7A6D64] mt-0.5 tabular-nums">
                        {service.duration} · {isSelected ? 'Selected below' : 'View treatments'}
                      </p>
                    </button>
                  </TiltCard3D>
                );
              })}
            </div>

            {/* Interactive Service Detail Panel */}
            <div
              id="service-options-panel"
              className="mt-10 rounded-3xl bg-[#F5F0EA] border border-[#2A2421]/10 p-6 lg:p-8"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#2A2421]/10 pb-5">
                <div>
                  <p className="text-xs text-[#7A6D64]">
                    Selected Discipline · {activeService.duration} · Starting at{' '}
                    <span className="tabular-nums">{activeService.startingPrice}</span>
                  </p>
                  <h3 className="font-serif text-2xl sm:text-3xl text-[#2A2421] mt-1">
                    {activeService.title}
                  </h3>
                  <p className="text-sm text-[#5C534E] mt-1.5 max-w-2xl leading-relaxed">
                    {activeService.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openBooking({ serviceId: activeService.id })}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-xs font-medium px-6 py-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Book {activeService.shortLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                {activeService.treatments.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-2xl bg-[#FAF7F3] border border-[#2A2421]/8 p-5 flex flex-col justify-between hover:border-[#B59272]/60 transition-colors"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="text-sm font-semibold text-[#2A2421]">{item.name}</h4>
                        <span className="text-sm font-medium text-[#9C7959] tabular-nums shrink-0">
                          {item.price}
                        </span>
                      </div>
                      <p className="text-xs text-[#7A6D64] mt-1 tabular-nums">{item.duration}</p>
                      <p className="text-xs text-[#5C534E] mt-2.5 leading-relaxed">{item.detail}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#2A2421]/8">
                      <button
                        type="button"
                        onClick={() =>
                          openBooking({
                            serviceId: activeService.id,
                            treatmentName: item.name,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A2421] hover:text-[#9C7959] transition-colors cursor-pointer"
                      >
                        Reserve this treatment
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-8 text-center text-xs text-[#7A6D64] max-w-lg mx-auto leading-relaxed">
              Visits to the atelier include complimentary proportion diagnostics &amp; botanical
              scalp mapping prior to every appointment.
            </p>
          </div>
        </section>

        {/* AI HAIR & COLOR TRY-ON STUDIO — Real Girl Portraits + Shade Change + Hair Check */}
        <section id="ai-studio" className="py-16 lg:py-24 bg-[#F5F0EA]">
          <div className="max-w-[1220px] mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs text-[#7A6D64]">
                  Virtual Shade Try-On &amp; AI Style Advisor
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#2A2421] mt-1">
                  AI Hair &amp; Color Try-On Studio
                </h2>
              </div>
              <p className="text-sm text-[#5C534E] max-w-md leading-relaxed">
                Preview hairstyles, change and compare hair colors on real editorial portraits or
                your own selfie, and consult our AI director for a bespoke formula.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-8">
              <div className="lg:col-span-7">
                <HairTryOnStage
                  activeLook={activeLook}
                  presets={HAIR_SHADE_PRESETS}
                  customPortraitUrl={customPortraitUrl}
                  onSelectPreset={handleSelectPreset}
                  onChangeSilhouette={handleChangeSilhouette}
                  onCustomColorChange={handleCustomColorChange}
                  onBookLook={() =>
                    openBooking({
                      serviceId:
                        activeLook.silhouette === 'updo'
                          ? 'editorial-styling'
                          : activeLook.silhouette === 'bob'
                            ? 'hairdressing'
                            : 'color-artistry',
                      formula: `${activeLook.name} (${activeLook.silhouette})`,
                    })
                  }
                />
              </div>
              <div className="lg:col-span-5">
                <AIConsultationPanel
                  onRecommendationReady={handleAIRecommendation}
                  onBookRecommendation={handleBookAIRecommendation}
                  onCustomPortraitChange={setCustomPortraitUrl}
                />
              </div>
            </div>
          </div>
        </section>

        {/* ATELIER STORY & SHOWCASE */}
        <section id="atelier" className="bg-[#E6DDD3] py-16 lg:py-24 border-y border-[#2A2421]/8">
          <div className="max-w-[1220px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 items-center gap-12">
            <div className="lg:col-span-5 relative flex justify-center">
              <div className="relative w-full max-w-[390px] aspect-[3/4]">
                <div className="hidden sm:block absolute -top-9 -left-10 w-52 h-52 z-10">
                  <CircularStamp text="WE CREATE BEAUTY AND WELL-BEING · AURELIA ATELIER · " />
                </div>

                <div className="relative w-full h-full rounded-t-full overflow-hidden bg-[#D9CEC2] border border-[#2A2421]/10">
                  <ImageWithFallback
                    src={HERO_PORTRAIT_IMAGE}
                    alt="Aurelia Hair Atelier signature look"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setStudioTourOpen(true)}
                  aria-label="Open Atelier Interior Tour"
                  className="absolute bottom-6 right-5 z-20 w-16 h-16 rounded-full bg-[#F5F0EA]/95 hover:bg-white text-[#2A2421] border border-[#2A2421]/15 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-[#2A2421] ml-0.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <h2 className="font-serif text-3xl sm:text-4xl text-[#2A2421] uppercase leading-tight max-w-md">
                Beauty Studio in Mayfair &amp; Chelsea &ldquo;Aurelia.&rdquo;
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <article className="space-y-3">
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#D9CEC2] border border-[#2A2421]/10">
                    <ImageWithFallback
                      src={STUDIO_INTERIOR_IMAGE}
                      alt="Aurelia travertine and brushed brass hair salon interior"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-[#4A423C] leading-relaxed">
                    A thoughtful gift for someone you cherish is our Atelier Gift Card, redeemable
                    for any bespoke cut, dimensional gloss, or Japanese head spa ritual.
                  </p>
                  <button
                    type="button"
                    onClick={() => setGiftCardOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A2421] hover:text-[#9C7959] underline underline-offset-4 cursor-pointer"
                  >
                    Compose Gift Card
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </article>

                <article className="space-y-3">
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#D9CEC2] border border-[#2A2421]/10">
                    <ImageWithFallback
                      src={ATELIER_SERVICES[1].image}
                      alt="Stylist crafting dimensional honey-champagne waves"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-[#4A423C] leading-relaxed">
                    Every guest is unique, and so should be their silhouette. Step inside our calm
                    Mayfair &amp; Chelsea suites designed around natural daylight mirrors.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStudioTourOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A2421] hover:text-[#9C7959] underline underline-offset-4 cursor-pointer"
                  >
                    View Salon Suite
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </article>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <button
                  type="button"
                  onClick={() => openBooking()}
                  className="inline-flex items-center gap-2.5 rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-7 py-3.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Contact us
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-xs text-[#5C534E] space-y-1 tabular-nums">
                  <p>
                    <a href="tel:+442079460812" className="hover:text-[#2A2421]">
                      Mayfair: +44 20 7946 0812
                    </a>
                  </p>
                  <p>
                    <a href="tel:+442079460495" className="hover:text-[#2A2421]">
                      Chelsea: +44 20 7946 0495
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MASTER STYLISTS */}
        <section id="stylists" className="py-16 lg:py-24 bg-[#FAF7F3]">
          <div className="max-w-[1220px] mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <p className="text-xs text-[#7A6D64]">Atelier Directors</p>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#2A2421] mt-1">
                  Master Stylists &amp; Color Chemists
                </h2>
              </div>
              <p className="text-sm text-[#5C534E] max-w-md">
                Each senior artist specializes in pairing AI spectrophotometric pigment blends with
                hand-finished sculptural cutting.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {STYLIST_PROFILES.map((stylist) => (
                <TiltCard3D key={stylist.id} maxTilt={5} className="rounded-3xl">
                  <div className="h-full rounded-3xl bg-[#F5F0EA] border border-[#2A2421]/10 p-6 flex flex-col justify-between">
                    <div>
                      <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#EAE1D7] mb-5">
                        <ImageWithFallback
                          src={stylist.avatarImage}
                          alt={`${stylist.name} portrait`}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <p className="text-xs text-[#7A6D64]">{stylist.experience}</p>
                      <h3 className="font-serif text-2xl text-[#2A2421] mt-1">{stylist.name}</h3>
                      <p className="text-xs font-medium text-[#9C7959] mt-0.5">{stylist.role}</p>
                      <p className="text-sm text-[#5C534E] leading-relaxed mt-3">{stylist.bio}</p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#2A2421]/10 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#7A6D64] truncate">{stylist.specialty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          openBooking({
                            stylistName: stylist.name,
                            branchId: stylist.branchId,
                          })
                        }
                        className="text-xs font-medium text-[#2A2421] hover:text-[#9C7959] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Reserve
                      </button>
                    </div>
                  </div>
                </TiltCard3D>
              ))}
            </div>
          </div>
        </section>

        {/* LOOKBOOK & CLIENT TRANSFORMATIONS */}
        <section id="lookbook" className="py-16 lg:py-24 bg-[#F5F0EA] border-t border-[#2A2421]/8">
          <div className="max-w-[1220px] mx-auto px-6">
            <div className="text-center max-w-xl mx-auto mb-12">
              <p className="text-xs text-[#7A6D64]">Selected Transformations</p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#2A2421] mt-1">
                Editorial Lookbook &amp; Guest Notes
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {LOOKBOOK_ENTRIES.map((entry) => (
                <TiltCard3D key={entry.id} maxTilt={5} className="rounded-3xl">
                  <article className="h-full rounded-3xl bg-[#FAF7F3] border border-[#2A2421]/10 overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="aspect-[4/3] overflow-hidden bg-[#EAE1D7]">
                        <ImageWithFallback
                          src={entry.image}
                          alt={entry.title}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="p-6">
                        <p className="text-xs text-[#9C7959] font-medium tabular-nums">
                          {entry.outcomeMetric}
                        </p>
                        <h3 className="font-serif text-2xl text-[#2A2421] mt-1">{entry.title}</h3>
                        <p className="text-sm text-[#5C534E] leading-relaxed mt-3">
                          &ldquo;{entry.clientQuote}&rdquo;
                        </p>
                      </div>
                    </div>
                    <div className="px-6 pb-6 pt-3 border-t border-[#2A2421]/8 space-y-3">
                      <div>
                        <p className="text-xs font-semibold text-[#2A2421]">{entry.clientName}</p>
                        <p className="text-xs text-[#7A6D64] mt-0.5">{entry.clientRole}</p>
                        <p className="text-[11px] text-[#7A6D64] mt-1">{entry.formulaUsed}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2A2421]/6">
                        <button
                          type="button"
                          onClick={() => handlePreviewLookbook(entry)}
                          className="text-xs font-medium text-[#9C7959] hover:text-[#2A2421] underline underline-offset-4 cursor-pointer"
                        >
                          Try This Look
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openBooking({
                              serviceId: entry.serviceId,
                              stylistName: entry.stylistName,
                              formula: entry.formulaUsed,
                            })
                          }
                          className="text-xs font-medium text-[#2A2421] hover:text-[#9C7959] cursor-pointer"
                        >
                          Book Look →
                        </button>
                      </div>
                    </div>
                  </article>
                </TiltCard3D>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* EDITORIAL FOOTER */}
      <footer className="bg-[#DDD2C6] text-[#2A2421] py-12 border-t border-[#2A2421]/10">
        <div className="max-w-[1220px] mx-auto px-6 grid grid-cols-1 md:grid-cols-12 gap-8 items-end">
          {STUDIO_BRANCHES.map((branch) => (
            <div key={branch.id} className="md:col-span-4 space-y-1.5">
              <p className="text-sm font-semibold">{branch.district}</p>
              <p className="text-xs text-[#4A423C]">{branch.address}</p>
              <p className="text-xs text-[#5C534E]">{branch.hours}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                  className="text-xs text-[#2A2421] font-medium tabular-nums hover:text-[#9C7959]"
                >
                  {branch.phone}
                </a>
                <span aria-hidden="true" className="text-[#7A6D64]">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyEmail(branch.id, branch.email)}
                  className="inline-flex items-center gap-1 text-xs text-[#4A423C] hover:text-[#2A2421] cursor-pointer"
                >
                  {copiedEmailId === branch.id ? (
                    <>
                      <Check className="w-3 h-3 text-[#9C7959]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      {branch.email}
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}

          <div className="md:col-span-4 md:text-right space-y-2">
            <div className="flex md:justify-end gap-4 text-xs text-[#4A423C]">
              <button
                type="button"
                onClick={() => setGiftCardOpen(true)}
                className="hover:text-[#2A2421] underline underline-offset-4 cursor-pointer"
              >
                Gift Cards
              </button>
              <button
                type="button"
                onClick={() => setStudioTourOpen(true)}
                className="hover:text-[#2A2421] underline underline-offset-4 cursor-pointer"
              >
                Salon Suite
              </button>
            </div>
            <div>
              <p className="text-xs text-[#5C534E]">AI Hair studio &ldquo;Aurelia.&rdquo;</p>
              <p className="font-serif text-4xl tracking-tight text-[#4A423C]">Aurelia.</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Editorial Salon Suite Modal */}
      {studioTourOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/65 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="studio-tour-title"
        >
          <div className="relative w-full max-w-2xl rounded-[2rem] bg-[#F5F0EA] border border-[#2A2421]/15 overflow-hidden text-[#2A2421] my-auto">
            <button
              type="button"
              onClick={() => setStudioTourOpen(false)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-[#F5F0EA]/95 text-[#2A2421] hover:bg-white transition-colors cursor-pointer"
              aria-label="Close salon suite dialog"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="aspect-[16/10] bg-[#EAE1D7]">
              <ImageWithFallback
                src={STUDIO_INTERIOR_IMAGE}
                alt="Inside Aurelia Mayfair Atelier"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 space-y-3">
              <p className="text-xs text-[#7A6D64]">Mayfair &amp; Chelsea · Architectural Suite</p>
              <h3 id="studio-tour-title" className="font-serif text-3xl">
                Designed for Calm, Light &amp; Precision
              </h3>
              <p className="text-sm text-[#5C534E] leading-relaxed">
                Our suites pair honed travertine acoustics, herringbone oak floors, and daylight
                mirrors engineered for accurate hair color and effortless comfort.
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setStudioTourOpen(false);
                    openBooking();
                  }}
                  className="rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-6 py-2.5 transition-colors cursor-pointer"
                >
                  Book a Studio Visit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Appointment Booking Modal */}
      <BookingModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        initialServiceId={bookingPrefill.serviceId}
        initialTreatmentName={bookingPrefill.treatmentName}
        initialStylistName={bookingPrefill.stylistName}
        initialFormula={bookingPrefill.formula}
        initialBranchId={bookingPrefill.branchId}
      />

      {/* Gift Card Configurator Modal */}
      <GiftCardModal isOpen={giftCardOpen} onClose={() => setGiftCardOpen(false)} />
    </div>
  );
}
