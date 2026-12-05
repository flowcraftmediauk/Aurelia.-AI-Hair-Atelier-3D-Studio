import { useState, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Check, Columns2, Download, RotateCcw } from 'lucide-react';
import {
  ATELIER_SERVICES,
  HAIR_SHADE_PRESETS,
  HERO_PORTRAIT_IMAGE,
  type HairShadePreset,
  type HairSilhouetteId,
} from '../data/salonData';

export interface ActiveHairLook {
  name: string;
  silhouette: HairSilhouetteId;
  baseHex: string;
  highlightHex: string;
  sheenLevel: number;
  finishLabel: string;
  formulaNote?: string;
}

interface HairTryOnStageProps {
  activeLook: ActiveHairLook;
  presets: HairShadePreset[];
  customPortraitUrl: string | null;
  onSelectPreset: (preset: HairShadePreset) => void;
  onChangeSilhouette: (silhouette: HairSilhouetteId) => void;
  onBookLook: () => void;
}

interface StylePortraitOption {
  id: HairSilhouetteId;
  label: string;
  subtitle: string;
  image: string;
  objectPosition: string;
}

const STYLE_PORTRAITS: StylePortraitOption[] = [
  {
    id: 'waves',
    label: 'Cascading Waves',
    subtitle: 'Soft face-framing waves',
    image: HERO_PORTRAIT_IMAGE,
    objectPosition: 'object-center',
  },
  {
    id: 'lob',
    label: 'Clavicle Lob',
    subtitle: 'Collarbone layered balayage',
    image: ATELIER_SERVICES[1].image,
    objectPosition: 'object-top',
  },
  {
    id: 'bob',
    label: 'Sculpted Cut',
    subtitle: 'Sleek caramel face-frame',
    image: ATELIER_SERVICES[0].image,
    objectPosition: 'object-top',
  },
  {
    id: 'updo',
    label: 'Bridal Chignon',
    subtitle: 'Architectural low twist',
    image: ATELIER_SERVICES[3].image,
    objectPosition: 'object-center',
  },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 6 ? clean : '5e3824', 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function getLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export default function HairTryOnStage({
  activeLook,
  presets,
  customPortraitUrl,
  onSelectPreset,
  onChangeSilhouette,
  onBookLook,
}: HairTryOnStageProps) {
  const [compareSplit, setCompareSplit] = useState<number>(100);
  const [compareEnabled, setCompareEnabled] = useState<boolean>(false);
  const [tintIntensity, setTintIntensity] = useState<number>(0.72);
  const [glossBoost, setGlossBoost] = useState<boolean>(true);
  const [useCustomPhoto, setUseCustomPhoto] = useState<boolean>(true);
  const [imageError, setImageError] = useState<boolean>(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef<boolean>(false);

  const activePortrait =
    STYLE_PORTRAITS.find((p) => p.id === activeLook.silhouette) ?? STYLE_PORTRAITS[0];

  const displayImageUrl =
    customPortraitUrl && useCustomPhoto ? customPortraitUrl : activePortrait.image;

  const baseLum = getLuminance(activeLook.baseHex);
  const isDarkShade = baseLum < 0.28;
  const isLightShade = baseLum > 0.52;

  const updateSplitFromPointer = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100));
    setCompareSplit(pct);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!compareEnabled) return;
    draggingSplitRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromPointer(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!compareEnabled || !draggingSplitRef.current) return;
    updateSplitFromPointer(e.clientX);
  };

  const handlePointerUp = () => {
    draggingSplitRef.current = false;
  };

  const handleDownloadSnapshot = () => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = displayImageUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1125;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cover crop
      const imgAspect = img.width / img.height;
      const canvasAspect = canvas.width / canvas.height;
      let sx = 0,
        sy = 0,
        sw = img.width,
        sh = img.height;
      if (imgAspect > canvasAspect) {
        sw = img.height * canvasAspect;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / canvasAspect;
        sy = 0;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      // Apply subtle hair-zone pigment overlay
      ctx.save();
      ctx.globalAlpha = tintIntensity * 0.55;
      ctx.globalCompositeOperation = isDarkShade ? 'multiply' : 'soft-light';
      ctx.fillStyle = activeLook.baseHex;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      // Editorial bottom caption bar
      ctx.fillStyle = 'rgba(42, 36, 33, 0.88)';
      ctx.fillRect(32, canvas.height - 116, canvas.width - 64, 84);
      ctx.fillStyle = '#F5F0EA';
      ctx.font = '600 28px Georgia, serif';
      ctx.fillText(`Aurelia. — ${activeLook.name}`, 56, canvas.height - 74);
      ctx.fillStyle = '#D8C7B4';
      ctx.font = '18px sans-serif';
      ctx.fillText(
        `${activePortrait.label} · ${activeLook.finishLabel}`,
        56,
        canvas.height - 46
      );

      const link = document.createElement('a');
      link.download = `aurelia-look-${activeLook.silhouette}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
  };

  const activePresetMatch = HAIR_SHADE_PRESETS.find(
    (p) => p.baseHex.toLowerCase() === activeLook.baseHex.toLowerCase()
  );

  return (
    <div className="h-full rounded-[2rem] bg-[#FAF7F3] border border-[#2A2421]/10 p-4 sm:p-6 flex flex-col justify-between gap-5">
      {/* Main Girl Portrait Stage with Real-Time Hair Color & Style Preview */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`relative w-full h-[430px] sm:h-[490px] rounded-[1.5rem] overflow-hidden bg-[#EAE1D7] border border-[#2A2421]/10 select-none ${
          compareEnabled ? 'cursor-ew-resize' : ''
        }`}
      >
        {imageError ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE1D7] to-[#D8CBBF] text-[#2A2421] p-6 text-center">
            <span className="font-serif text-3xl">Aurelia.</span>
            <p className="text-xs text-[#5C534E] mt-1">{activePortrait.label}</p>
          </div>
        ) : (
          <>
            {/* Base Original Portrait (Left side when comparing) */}
            <img
              src={displayImageUrl}
              alt={`${activePortrait.label} hairstyle preview`}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className={`w-full h-full object-cover ${activePortrait.objectPosition}`}
            />

            {/* Styled Hair Color & Gloss Preview Layer (Clipped to compare divider when enabled) */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                clipPath: compareEnabled ? `inset(0 0 0 ${compareSplit}%)` : 'inset(0 0 0 0)',
              }}
            >
              {/* Primary Hair Color Tone Layer (feathered away from central face oval so skin stays natural) */}
              <div
                className="absolute inset-0 transition-colors duration-300"
                style={{
                  background: `radial-gradient(ellipse 36% 42% at 50% 44%, transparent 32%, ${activeLook.baseHex} 78%)`,
                  mixBlendMode: isDarkShade ? 'multiply' : 'color',
                  opacity: Math.min(0.88, tintIntensity * (isDarkShade ? 0.82 : 0.72)),
                }}
              />

              {/* Highlight Ribbon & Warmth/Coolness Glaze */}
              <div
                className="absolute inset-0 transition-colors duration-300"
                style={{
                  background: `radial-gradient(ellipse 40% 45% at 50% 44%, transparent 38%, ${activeLook.highlightHex} 86%)`,
                  mixBlendMode: isLightShade ? 'screen' : 'soft-light',
                  opacity: Math.min(0.75, tintIntensity * (isLightShade ? 0.42 : 0.65)),
                }}
              />

              {/* Silk Cuticle Gloss Sheen */}
              {glossBoost && (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(125deg, transparent 22%, rgba(255, 248, 236, 0.24) 44%, transparent 62%)',
                    mixBlendMode: 'soft-light',
                    opacity: activeLook.sheenLevel,
                  }}
                />
              )}
            </div>

            {/* Draggable Before / After Split Line */}
            {compareEnabled && (
              <>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white/95 shadow-sm"
                  style={{ left: `${compareSplit}%` }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-[#2A2421] border border-[#2A2421]/15 flex items-center justify-center shadow-md">
                    <Columns2 className="w-4 h-4" />
                  </div>
                </div>
                <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[#2A2421]/80 text-white text-[11px] font-medium px-3 py-1">
                  Original
                </span>
                <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-[#B59272]/95 text-white text-[11px] font-medium px-3 py-1">
                  {activeLook.name}
                </span>
              </>
            )}
          </>
        )}

        {/* Top Overlay Info & Quick Actions */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-3">
          <div className="rounded-2xl bg-[#FAF6F1]/92 border border-[#2A2421]/10 px-3.5 py-2 max-w-[260px]">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-[#2A2421]/20 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${activeLook.baseHex} 35%, ${activeLook.highlightHex} 100%)`,
                }}
              />
              <span className="text-[11px] font-medium text-[#9C7959] truncate">
                {activePortrait.label}
              </span>
            </div>
            <p className="font-serif text-lg sm:text-xl text-[#2A2421] leading-tight mt-0.5 truncate">
              {activeLook.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {customPortraitUrl && (
              <button
                type="button"
                onClick={() => setUseCustomPhoto((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  useCustomPhoto
                    ? 'bg-[#2A2421] text-white border-[#2A2421]'
                    : 'bg-[#FAF6F1]/94 text-[#2A2421] border-[#2A2421]/15'
                }`}
              >
                {useCustomPhoto ? 'My Selfie' : 'Studio Model'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setCompareEnabled((v) => {
                  const next = !v;
                  setCompareSplit(next ? 50 : 100);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                compareEnabled
                  ? 'bg-[#B59272] text-white border-[#B59272]'
                  : 'bg-[#FAF6F1]/94 text-[#2A2421] border-[#2A2421]/15 hover:bg-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Compare
            </button>

            <button
              type="button"
              onClick={handleDownloadSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#FAF6F1]/94 text-[#2A2421] border border-[#2A2421]/15 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Download styled look photo"
            >
              <Download className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Controls Below Portrait: 1. Check Hairstyle, 2. Change Hair Color, 3. Tone Strength & Gloss */}
      <div className="space-y-4">
        {/* 1. Hairstyle Switcher */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#5C534E]">
              1. Check Hairstyle Silhouette
            </span>
            <span className="text-[11px] text-[#7A6D64]">{activePortrait.subtitle}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {STYLE_PORTRAITS.map((style) => {
              const selected = activeLook.silhouette === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    setImageError(false);
                    setUseCustomPhoto(false);
                    onChangeSilhouette(style.id);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl p-2 border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#2A2421] text-[#FAF6F1] border-[#2A2421]'
                      : 'bg-white text-[#2A2421] border-[#2A2421]/12 hover:border-[#B59272]'
                  }`}
                >
                  <img
                    src={style.image}
                    alt={style.label}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover object-top shrink-0"
                  />
                  <span className="text-xs font-medium leading-tight">{style.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Hair Color Selector */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[#5C534E]">
              2. Change &amp; Check Hair Color
            </span>
            <span className="text-[11px] text-[#9C7959] font-medium truncate">
              {activeLook.formulaNote || activePresetMatch?.formulaNote || activeLook.finishLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {presets.map((preset) => {
              const selected =
                activeLook.baseHex.toLowerCase() === preset.baseHex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F5F0EA] border-[#B59272] ring-1 ring-[#B59272]'
                      : 'bg-white border-[#2A2421]/12 hover:border-[#B59272]'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full border border-[#2A2421]/20 shrink-0 flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${preset.baseHex} 35%, ${preset.highlightHex} 100%)`,
                    }}
                  >
                    {selected && <Check className="w-3 h-3 text-white drop-shadow" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#2A2421] truncate">{preset.name}</p>
                    <p className="text-[10px] text-[#7A6D64] truncate">{preset.toneFamily}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Shade Depth Slider, Gloss Toggle & Book CTA */}
        <div className="pt-2 border-t border-[#2A2421]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-[#5C534E]">
              <span>Color Depth</span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={tintIntensity}
                onChange={(e) => setTintIntensity(parseFloat(e.target.value))}
                className="w-24 accent-[#B59272] cursor-pointer"
                aria-label="Adjust hair color intensity"
              />
            </label>

            <button
              type="button"
              onClick={() => setGlossBoost((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                glossBoost
                  ? 'bg-[#EAE1D7] text-[#2A2421] border-[#B59272]'
                  : 'bg-white text-[#5C534E] border-[#2A2421]/15'
              }`}
            >
              {glossBoost ? 'Silk Gloss: On' : 'Silk Gloss: Off'}
            </button>

            <button
              type="button"
              onClick={() => {
                setTintIntensity(0.72);
                setGlossBoost(true);
                setCompareEnabled(false);
                onSelectPreset(presets[0]);
              }}
              className="inline-flex items-center gap-1 text-xs text-[#7A6D64] hover:text-[#2A2421] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <button
            type="button"
            onClick={onBookLook}
            className="rounded-full bg-[#B59272] hover:bg-[#9C7959] text-white text-xs font-medium px-5 py-2.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            Book This Look
          </button>
        </div>
      </div>
    </div>
  );
}
