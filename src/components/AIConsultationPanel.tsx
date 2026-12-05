import { useState, useRef, useEffect, type ChangeEvent, type FormEvent } from 'react';
import { Sparkles, Upload, X, ArrowRight, Check, Bookmark, Trash2 } from 'lucide-react';
import type { AIConsultationResult } from '../data/salonData';

interface AIConsultationPanelProps {
  onRecommendationReady: (result: AIConsultationResult) => void;
  onBookRecommendation: (result: AIConsultationResult) => void;
  onCustomPortraitChange?: (dataUrl: string | null) => void;
}

const FACE_SHAPES = ['Oval', 'Round', 'Square', 'Heart', 'Diamond', 'Oblong'];
const HAIR_TEXTURES = ['Fine & Straight', 'Medium Wavy', 'Thick & Coarse', 'Defined Curls'];
const HAIR_LENGTHS = ['Chin / French Bob', 'Collarbone Lob', 'Mid-Back Layers', 'Long'];
const CURRENT_TONES = [
  'Virgin Dark Brunette',
  'Warm Chestnut',
  'Brassy / Grown-out Blonde',
  'Natural Auburn / Copper',
  'Color-Treated Black',
];
const VIBE_GOALS = [
  'Sunlit Champagne Balayage',
  'Warm Chestnut Soft Layers',
  'Liquid Espresso Mirror Gloss',
  'Spiced Copper Dimension',
  'Sculpted French Bob',
];
const MAINTENANCE_LEVELS = [
  'Low · Every 12–16 weeks',
  'Balanced · Every 8–10 weeks',
  'Editorial · Every 4–6 weeks',
];

const QUICK_MUSE_PROFILES = [
  {
    label: 'Warm Autumn',
    faceShape: 'Oval',
    hairTexture: 'Medium Wavy',
    hairLength: 'Mid-Back Layers',
    currentTone: 'Warm Chestnut',
    vibeGoal: 'Spiced Copper Dimension',
    maintenanceLevel: 'Balanced · Every 8–10 weeks',
  },
  {
    label: 'Parisian Bob',
    faceShape: 'Heart',
    hairTexture: 'Fine & Straight',
    hairLength: 'Chin / French Bob',
    currentTone: 'Virgin Dark Brunette',
    vibeGoal: 'Sculpted French Bob',
    maintenanceLevel: 'Editorial · Every 4–6 weeks',
  },
  {
    label: 'Sunlit Blonde',
    faceShape: 'Square',
    hairTexture: 'Medium Wavy',
    hairLength: 'Collarbone Lob',
    currentTone: 'Brassy / Grown-out Blonde',
    vibeGoal: 'Sunlit Champagne Balayage',
    maintenanceLevel: 'Low · Every 12–16 weeks',
  },
];

const SAVED_LOOKS_KEY = 'aurelia_saved_ai_looks_v1';

export default function AIConsultationPanel({
  onRecommendationReady,
  onBookRecommendation,
  onCustomPortraitChange,
}: AIConsultationPanelProps) {
  const [faceShape, setFaceShape] = useState('Oval');
  const [hairTexture, setHairTexture] = useState('Medium Wavy');
  const [hairLength, setHairLength] = useState('Collarbone Lob');
  const [currentTone, setCurrentTone] = useState('Warm Chestnut');
  const [vibeGoal, setVibeGoal] = useState('Sunlit Champagne Balayage');
  const [maintenanceLevel, setMaintenanceLevel] = useState('Balanced · Every 8–10 weeks');
  const [notes, setNotes] = useState('');
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIConsultationResult | null>(null);
  const [savedLooks, setSavedLooks] = useState<AIConsultationResult[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_LOOKS_KEY);
      return raw ? (JSON.parse(raw) as AIConsultationResult[]) : [];
    } catch {
      return [];
    }
  });
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(savedLooks));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedLooks]);

  const applyMusePreset = (muse: (typeof QUICK_MUSE_PROFILES)[number]) => {
    setFaceShape(muse.faceShape);
    setHairTexture(muse.hairTexture);
    setHairLength(muse.hairLength);
    setCurrentTone(muse.currentTone);
    setVibeGoal(muse.vibeGoal);
    setMaintenanceLevel(muse.maintenanceLevel);
    setResult(null);
    setShowSavedDrawer(false);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Please choose a portrait image smaller than 6 MB.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPreview(reader.result);
        setUploadedMime(file.type || 'image/jpeg');
        onCustomPortraitChange?.(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          faceShape,
          hairTexture,
          hairLength,
          currentTone,
          vibeGoal,
          maintenanceLevel,
          notes: notes.trim() || undefined,
          imageBase64: uploadedPreview || undefined,
          imageMimeType: uploadedMime || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not complete consultation.');
      }

      const rec = data.recommendation as AIConsultationResult;
      setResult(rec);
      setShowSavedDrawer(false);
      onRecommendationReady(rec);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Hair Consultant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isCurrentSaved =
    result !== null &&
    savedLooks.some(
      (item) => item.lookTitle === result.lookTitle && item.colorFormula === result.colorFormula
    );

  const toggleSaveLook = () => {
    if (!result) return;
    if (isCurrentSaved) {
      setSavedLooks((prev) =>
        prev.filter(
          (item) =>
            !(item.lookTitle === result.lookTitle && item.colorFormula === result.colorFormula)
        )
      );
    } else {
      setSavedLooks((prev) => [result, ...prev].slice(0, 6));
    }
  };

  return (
    <div className="h-full rounded-[2rem] bg-[#FAF7F3] border border-[#2A2421]/10 p-6 lg:p-8 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3 border-b border-[#2A2421]/10 pb-4">
          <div>
            <p className="text-xs font-medium text-[#7A6D64]">
              AI Diagnostic &amp; Color Chemist
            </p>
            <h3 className="font-serif text-2xl lg:text-3xl text-[#2A2421] mt-0.5">
              Bespoke Formula Studio
            </h3>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {savedLooks.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSavedDrawer((v) => !v)}
                className="text-xs font-medium text-[#9C7959] hover:text-[#2A2421] underline underline-offset-4 whitespace-nowrap cursor-pointer tabular-nums"
              >
                {showSavedDrawer ? 'Back' : `Saved (${savedLooks.length})`}
              </button>
            )}
            {result && !showSavedDrawer && (
              <button
                type="button"
                onClick={() => setResult(null)}
                className="text-xs font-medium text-[#7A6D64] hover:text-[#2A2421] underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Adjust
              </button>
            )}
          </div>
        </div>

        {showSavedDrawer ? (
          <div className="mt-5 space-y-3">
            <p className="text-xs text-[#7A6D64]">
              Saved AI Formulas (click to preview shade &amp; hairstyle)
            </p>
            {savedLooks.map((look, index) => (
              <div
                key={`${look.lookTitle}-${index}`}
                className="rounded-2xl bg-white border border-[#2A2421]/10 p-4 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    setResult(look);
                    setShowSavedDrawer(false);
                    onRecommendationReady(look);
                  }}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <span
                    className="w-7 h-7 rounded-full border border-[#2A2421]/20 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${look.baseHex} 35%, ${look.highlightHex} 100%)`,
                    }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2A2421] truncate">{look.lookTitle}</p>
                    <p className="text-xs text-[#7A6D64] truncate">
                      {look.colorFormula} · {look.estimatedPrice}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSavedLooks((prev) => prev.filter((_, idx) => idx !== index))
                  }
                  className="p-1.5 rounded-lg text-[#7A6D64] hover:text-[#7D2B22] hover:bg-[#F5F0EA]"
                  aria-label="Delete saved formula"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        ) : !result ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              <span className="text-[11px] text-[#7A6D64] mr-1">Quick Muse:</span>
              {QUICK_MUSE_PROFILES.map((muse) => (
                <button
                  key={muse.label}
                  type="button"
                  onClick={() => applyMusePreset(muse)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#EAE1D7] hover:bg-[#DDD2C6] text-[#2A2421] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {muse.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Face Shape
                </span>
                <select
                  value={faceShape}
                  onChange={(e) => setFaceShape(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
                >
                  {FACE_SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Hair Texture
                </span>
                <select
                  value={hairTexture}
                  onChange={(e) => setHairTexture(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
                >
                  {HAIR_TEXTURES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Current Length
                </span>
                <select
                  value={hairLength}
                  onChange={(e) => setHairLength(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
                >
                  {HAIR_LENGTHS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#5C534E] mb-1">
                  Current Tone
                </span>
                <select
                  value={currentTone}
                  onChange={(e) => setCurrentTone(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
                >
                  {CURRENT_TONES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-[#5C534E] mb-1">
                Desired Aesthetic Direction
              </span>
              <select
                value={vibeGoal}
                onChange={(e) => setVibeGoal(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
              >
                {VIBE_GOALS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-[#5C534E] mb-1">
                Salon Maintenance Cadence
              </span>
              <select
                value={maintenanceLevel}
                onChange={(e) => setMaintenanceLevel(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] focus:outline-none focus:border-[#B59272]"
              >
                {MAINTENANCE_LEVELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="block text-xs font-medium text-[#5C534E] mb-1">
                Optional Portrait Photo (try shades directly on your photo)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
              {uploadedPreview ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#2A2421]/15 p-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={uploadedPreview}
                      alt="Uploaded guest portrait"
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                    <span className="text-xs text-[#2A2421] truncate">
                      Portrait loaded on preview &amp; AI
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedPreview(null);
                      setUploadedMime(null);
                      onCustomPortraitChange?.(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1.5 rounded-lg text-[#7A6D64] hover:text-[#2A2421] hover:bg-[#F5F0EA]"
                    aria-label="Remove uploaded portrait"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#2A2421]/25 bg-white/70 px-4 py-2.5 text-xs font-medium text-[#5C534E] hover:border-[#B59272] hover:text-[#2A2421] transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload Selfie or Reference Look
                </button>
              )}
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-[#5C534E] mb-1">
                Styling Notes (optional)
              </span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Prefer air-dry texture, subtle warm framing..."
                className="w-full rounded-xl bg-white border border-[#2A2421]/15 px-3 py-2 text-sm text-[#2A2421] placeholder:text-[#9A8F86] focus:outline-none focus:border-[#B59272]"
              />
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDF2F0] border border-[#D48C82] px-3.5 py-2.5 text-xs text-[#7D2B22]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B59272] hover:bg-[#9C7959] disabled:opacity-60 text-white text-sm font-medium px-6 py-3.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Composing Hair & Color Formula...' : 'Generate AI Hair & Color Look'}
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-7 h-7 rounded-full border border-[#2A2421]/20 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${result.baseHex} 35%, ${result.highlightHex} 100%)`,
                  }}
                />
                <div>
                  <p className="text-xs text-[#7A6D64]">{result.colorFormula}</p>
                  <h4 className="font-serif text-2xl text-[#2A2421] leading-snug">
                    {result.lookTitle}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSaveLook}
                className={`p-2 rounded-full border transition-colors shrink-0 cursor-pointer ${
                  isCurrentSaved
                    ? 'bg-[#B59272] text-white border-[#B59272]'
                    : 'bg-white text-[#5C534E] border-[#2A2421]/15 hover:border-[#B59272]'
                }`}
                aria-label={isCurrentSaved ? 'Remove from saved formulas' : 'Save formula'}
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#5C534E] leading-relaxed">{result.stylistRationale}</p>

            <div className="border-t border-[#2A2421]/10 pt-4 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#7A6D64]">Cut Architecture</span>
                <span className="font-medium text-[#2A2421] text-right max-w-[68%]">
                  {result.cutArchitecture}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#7A6D64]">Matched Director</span>
                <span className="font-medium text-[#2A2421]">{result.recommendedStylist}</span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                <span className="text-[#7A6D64]">Session &amp; Investment</span>
                <span className="font-medium text-[#2A2421]">
                  {result.estimatedDuration} · {result.estimatedPrice}
                </span>
              </div>
            </div>

            <div className="border-t border-[#2A2421]/10 pt-4">
              <p className="text-xs font-medium text-[#5C534E] mb-2">3-Step Atelier Ritual</p>
              <ul className="space-y-1.5">
                {result.ritualSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-[#473F3A]">
                    <Check className="w-3.5 h-3.5 text-[#B59272] shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onBookRecommendation(result)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-sm font-medium px-5 py-3 transition-colors whitespace-nowrap cursor-pointer"
              >
                Book This Formula
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onRecommendationReady(result)}
                className="inline-flex items-center justify-center rounded-full border border-[#2A2421]/20 hover:border-[#2A2421]/45 text-[#2A2421] text-xs font-medium px-4 py-3 transition-colors whitespace-nowrap cursor-pointer"
              >
                Apply to Preview
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-5 pt-3 border-t border-[#2A2421]/10 text-[11px] text-[#7A6D64]">
        Selecting Generate updates the portrait hairstyle, pigment tone, and gloss finish.
      </p>
    </div>
  );
}
