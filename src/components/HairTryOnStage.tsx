import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, Columns2, Download, Eye, Palette, RotateCcw } from 'lucide-react';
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
  onCustomColorChange: (baseHex: string, highlightHex: string) => void;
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

function deriveHighlightHex(baseHex: string): string {
  const { r, g, b } = hexToRgb(baseHex);
  const lift = (v: number) => Math.min(255, Math.round(v + (255 - v) * 0.36));
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(lift(r))}${toHex(lift(g))}${toHex(lift(b))}`;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function ellipseDist(
  nx: number,
  ny: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): number {
  const dx = (nx - cx) / rx;
  const dy = (ny - cy) / ry;
  return Math.sqrt(dx * dx + dy * dy);
}

interface MaskCache {
  url: string;
  silhouette: HairSilhouetteId;
  isCustom: boolean;
  width: number;
  height: number;
  sourcePixels: Uint8ClampedArray;
  hairMask: Float32Array;
  avgHairLuma: number;
}

function buildHairMask(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  silhouette: HairSilhouetteId,
  isCustom: boolean
): { mask: Float32Array; avgHairLuma: number } {
  const rawMask = new Float32Array(w * h);
  let lumaSum = 0;
  let weightSum = 0;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = y * w + x;
      const p = idx * 4;
      const r = pixels[p];
      const g = pixels[p + 1];
      const b = pixels[p + 2];

      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxc = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minc = r < g ? (r < b ? r : b) : g < b ? g : b;
      const chroma = maxc - minc;
      const warmDiff = r - b;

      let regionWeight = 0;
      let exclusion = 0;

      if (isCustom) {
        const outer = 1 - smoothstep(0.88, 1.25, ellipseDist(nx, ny, 0.5, 0.38, 0.44, 0.46));
        const faceCut = 1 - smoothstep(0.75, 1.05, ellipseDist(nx, ny, 0.5, 0.36, 0.145, 0.175));
        const neckCut = 1 - smoothstep(0.75, 1.1, ellipseDist(nx, ny, 0.5, 0.72, 0.22, 0.26));
        regionWeight = outer;
        exclusion = Math.max(faceCut, neckCut);
      } else if (silhouette === 'waves') {
        const hairEnv = 1 - smoothstep(0.95, 1.22, ellipseDist(nx, ny, 0.49, 0.38, 0.44, 0.42));
        const crownEnv = 1 - smoothstep(0.85, 1.15, ellipseDist(nx, ny, 0.48, 0.16, 0.26, 0.14));
        const faceCut = 1 - smoothstep(0.78, 1.08, ellipseDist(nx, ny, 0.54, 0.305, 0.125, 0.145));
        const neckHandCut =
          1 - smoothstep(0.76, 1.08, ellipseDist(nx, ny, 0.51, 0.58, 0.14, 0.22));
        const blouseCut = ny > 0.54 ? smoothstep(0.54, 0.68, ny) * (1 - smoothstep(0.16, 0.28, Math.abs(nx - 0.5))) : 0;
        const chairCut = smoothstep(0.76, 0.88, ny);
        regionWeight = Math.max(hairEnv, crownEnv) * (1 - chairCut);
        exclusion = Math.max(faceCut, neckHandCut, blouseCut);
      } else if (silhouette === 'lob') {
        const hairEnv = 1 - smoothstep(0.92, 1.22, ellipseDist(nx, ny, 0.49, 0.46, 0.41, 0.47));
        const faceCut = 1 - smoothstep(0.78, 1.08, ellipseDist(nx, ny, 0.46, 0.285, 0.12, 0.142));
        const chestCut = 1 - smoothstep(0.74, 1.08, ellipseDist(nx, ny, 0.51, 0.6, 0.125, 0.18));
        const shoulderRightCut =
          1 - smoothstep(0.75, 1.08, ellipseDist(nx, ny, 0.87, 0.72, 0.14, 0.18));
        regionWeight = hairEnv;
        exclusion = Math.max(faceCut, chestCut, shoulderRightCut);
      } else if (silhouette === 'bob') {
        const hairEnv = 1 - smoothstep(0.9, 1.2, ellipseDist(nx, ny, 0.5, 0.42, 0.28, 0.34));
        const faceCut = 1 - smoothstep(0.78, 1.06, ellipseDist(nx, ny, 0.49, 0.295, 0.115, 0.138));
        const torsoCut = 1 - smoothstep(0.72, 1.06, ellipseDist(nx, ny, 0.5, 0.71, 0.21, 0.29));
        regionWeight = hairEnv;
        exclusion = Math.max(faceCut, torsoCut);
      } else {
        // Bridal Chignon (side profile facing right)
        const hairEnv = 1 - smoothstep(0.88, 1.16, ellipseDist(nx, ny, 0.47, 0.34, 0.32, 0.23));
        const faceCut = 1 - smoothstep(0.75, 1.05, ellipseDist(nx, ny, 0.69, 0.38, 0.15, 0.17));
        const neckCut = 1 - smoothstep(0.72, 1.05, ellipseDist(nx, ny, 0.53, 0.66, 0.26, 0.24));
        regionWeight = hairEnv;
        exclusion = Math.max(faceCut, neckCut);
      }

      if (regionWeight <= 0.02 || exclusion >= 0.96) {
        rawMask[idx] = 0;
        continue;
      }

      // Reject light neutral studio walls and ivory/white clothing
      const isBrightNeutral =
        smoothstep(158, 198, luma) * (1 - smoothstep(22, 46, chroma)) * (1 - smoothstep(26, 48, warmDiff));
      const isPureHighlightWall = smoothstep(214, 242, luma) * (1 - smoothstep(28, 52, chroma));

      // Reject smooth skin pixels even near jawline / neck / ear
      const isSkinTone =
        r > g &&
        g > b &&
        r - g >= 8 &&
        r - g <= 52 &&
        g - b >= 4 &&
        g - b <= 42 &&
        luma > 112 &&
        luma < 228
          ? smoothstep(112, 145, luma) * (1 - smoothstep(0.28, 0.48, chroma / Math.max(1, maxc)))
          : 0;

      // Hair likelihood: darker/richer pixels or golden-blonde strand tones
      const hairDarkScore = 1 - smoothstep(125, 185, luma);
      const hairGoldStrandScore =
        smoothstep(24, 52, warmDiff) * smoothstep(26, 52, chroma) * (1 - smoothstep(192, 226, luma));
      const colorHairScore = clamp01(Math.max(hairDarkScore, hairGoldStrandScore));

      const wallPenalty = Math.max(isBrightNeutral, isPureHighlightWall);
      const wVal = clamp01(
        regionWeight *
          (1 - exclusion) *
          (1 - wallPenalty) *
          (1 - isSkinTone * 0.82) *
          (0.25 + 0.75 * colorHairScore)
      );

      rawMask[idx] = wVal;
      if (wVal > 0.35) {
        lumaSum += luma * wVal;
        weightSum += wVal;
      }
    }
  }

  // Fast separable 3x3 box blur for soft hairline anti-aliasing
  const blurred = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      blurred[i] =
        (rawMask[i - w - 1] +
          rawMask[i - w] +
          rawMask[i - w + 1] +
          rawMask[i - 1] +
          rawMask[i] * 2 +
          rawMask[i + 1] +
          rawMask[i + w - 1] +
          rawMask[i + w] +
          rawMask[i + w + 1]) /
        10;
    }
  }

  return {
    mask: blurred,
    avgHairLuma: weightSum > 10 ? lumaSum / weightSum : 105,
  };
}

function renderStyledHairCanvas(
  canvas: HTMLCanvasElement,
  cache: MaskCache,
  baseHex: string,
  highlightHex: string,
  sheenLevel: number,
  tintIntensity: number,
  glossBoost: boolean
) {
  const { width, height, sourcePixels, hairMask, avgHairLuma } = cache;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const out = ctx.createImageData(width, height);
  const dst = out.data;

  const base = hexToRgb(baseHex);
  const hl = hexToRgb(highlightHex);
  const baseLuma = 0.299 * base.r + 0.587 * base.g + 0.114 * base.b;
  const isVeryLightTarget = baseLuma > 135;
  const safeAvgLuma = Math.max(42, avgHairLuma);

  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    const sr = sourcePixels[p];
    const sg = sourcePixels[p + 1];
    const sb = sourcePixels[p + 2];
    const sa = sourcePixels[p + 3];

    const m = hairMask[i] * tintIntensity;
    if (m <= 0.01) {
      dst[p] = sr;
      dst[p + 1] = sg;
      dst[p + 2] = sb;
      dst[p + 3] = sa;
      continue;
    }

    const srcLuma = 0.299 * sr + 0.587 * sg + 0.114 * sb;
    const strandRatio = Math.min(1.65, Math.max(0.28, srcLuma / safeAvgLuma));
    const hlMix = clamp01((strandRatio - 0.85) * 1.15);

    const tr = base.r * (1 - hlMix) + hl.r * hlMix;
    const tg = base.g * (1 - hlMix) + hl.g * hlMix;
    const tb = base.b * (1 - hlMix) + hl.b * hlMix;

    const shadeScale = isVeryLightTarget
      ? 0.48 + 0.58 * strandRatio
      : 0.34 + 0.68 * strandRatio;

    let nr = tr * shadeScale;
    let ng = tg * shadeScale;
    let nb = tb * shadeScale;

    if (glossBoost && strandRatio > 1.06) {
      const shimmer = (strandRatio - 1.06) * 24 * sheenLevel;
      nr += shimmer;
      ng += shimmer * 0.96;
      nb += shimmer * 0.88;
    }

    dst[p] = Math.min(255, Math.max(0, Math.round(sr * (1 - m) + nr * m)));
    dst[p + 1] = Math.min(255, Math.max(0, Math.round(sg * (1 - m) + ng * m)));
    dst[p + 2] = Math.min(255, Math.max(0, Math.round(sb * (1 - m) + nb * m)));
    dst[p + 3] = sa;
  }

  ctx.putImageData(out, 0, 0);
}

export default function HairTryOnStage({
  activeLook,
  presets,
  customPortraitUrl,
  onSelectPreset,
  onChangeSilhouette,
  onCustomColorChange,
  onBookLook,
}: HairTryOnStageProps) {
  const [compareSplit, setCompareSplit] = useState<number>(50);
  const [compareEnabled, setCompareEnabled] = useState<boolean>(false);
  const [holdOriginal, setHoldOriginal] = useState<boolean>(false);
  const [tintIntensity, setTintIntensity] = useState<number>(0.85);
  const [glossBoost, setGlossBoost] = useState<boolean>(true);
  const [useCustomPhoto, setUseCustomPhoto] = useState<boolean>(true);
  const [imageError, setImageError] = useState<boolean>(false);
  const [processing, setProcessing] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const styledCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCacheRef = useRef<MaskCache | null>(null);
  const draggingSplitRef = useRef<boolean>(false);

  const activePortrait =
    STYLE_PORTRAITS.find((p) => p.id === activeLook.silhouette) ?? STYLE_PORTRAITS[0];

  const isShowingCustom = Boolean(customPortraitUrl && useCustomPhoto);
  const displayImageUrl = isShowingCustom ? customPortraitUrl! : activePortrait.image;

  // Auto-activate custom selfie whenever user uploads a new portrait
  useEffect(() => {
    if (customPortraitUrl) {
      setUseCustomPhoto(true);
      setImageError(false);
    }
  }, [customPortraitUrl]);

  // Decode source image & build cached hair mask whenever portrait/silhouette changes
  useEffect(() => {
    let cancelled = false;
    setImageError(false);
    setProcessing(true);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const maxDim = 760;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 760, img.naturalHeight || 760));
      const w = Math.max(120, Math.round((img.naturalWidth || 640) * scale));
      const h = Math.max(120, Math.round((img.naturalHeight || 800) * scale));

      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const offCtx = offscreen.getContext('2d');
      if (!offCtx) {
        setProcessing(false);
        return;
      }

      offCtx.drawImage(img, 0, 0, w, h);
      const imgData = offCtx.getImageData(0, 0, w, h);
      const { mask, avgHairLuma } = buildHairMask(
        imgData.data,
        w,
        h,
        activeLook.silhouette,
        isShowingCustom
      );

      const cache: MaskCache = {
        url: displayImageUrl,
        silhouette: activeLook.silhouette,
        isCustom: isShowingCustom,
        width: w,
        height: h,
        sourcePixels: imgData.data,
        hairMask: mask,
        avgHairLuma,
      };
      maskCacheRef.current = cache;

      if (styledCanvasRef.current) {
        renderStyledHairCanvas(
          styledCanvasRef.current,
          cache,
          activeLook.baseHex,
          activeLook.highlightHex,
          activeLook.sheenLevel,
          tintIntensity,
          glossBoost
        );
      }
      setProcessing(false);
    };

    img.onerror = () => {
      if (cancelled) return;
      setImageError(true);
      setProcessing(false);
    };

    img.src = displayImageUrl;
    return () => {
      cancelled = true;
    };
  }, [displayImageUrl, activeLook.silhouette, isShowingCustom]);

  // Re-render hair pigment instantly when shade, depth, or gloss changes
  useEffect(() => {
    const cache = maskCacheRef.current;
    const canvas = styledCanvasRef.current;
    if (!cache || !canvas || cache.url !== displayImageUrl) return;

    renderStyledHairCanvas(
      canvas,
      cache,
      activeLook.baseHex,
      activeLook.highlightHex,
      activeLook.sheenLevel,
      tintIntensity,
      glossBoost
    );
  }, [
    displayImageUrl,
    activeLook.baseHex,
    activeLook.highlightHex,
    activeLook.sheenLevel,
    tintIntensity,
    glossBoost,
  ]);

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
    const sourceCanvas = styledCanvasRef.current;
    if (!sourceCanvas || sourceCanvas.width === 0) return;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = 900;
    outCanvas.height = 1125;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    const imgAspect = sourceCanvas.width / sourceCanvas.height;
    const canvasAspect = outCanvas.width / outCanvas.height;
    let sx = 0,
      sy = 0,
      sw = sourceCanvas.width,
      sh = sourceCanvas.height;
    if (imgAspect > canvasAspect) {
      sw = sourceCanvas.height * canvasAspect;
      sx = (sourceCanvas.width - sw) / 2;
    } else {
      sh = sourceCanvas.width / canvasAspect;
      sy = 0;
    }
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height);

    ctx.fillStyle = 'rgba(42, 36, 33, 0.88)';
    ctx.fillRect(32, outCanvas.height - 116, outCanvas.width - 64, 84);
    ctx.fillStyle = '#F5F0EA';
    ctx.font = '600 28px Georgia, serif';
    ctx.fillText(`Aurelia. — ${activeLook.name}`, 56, outCanvas.height - 74);
    ctx.fillStyle = '#D8C7B4';
    ctx.font = '18px sans-serif';
    ctx.fillText(
      `${isShowingCustom ? 'Custom Portrait' : activePortrait.label} · ${activeLook.finishLabel}`,
      56,
      outCanvas.height - 46
    );

    const link = document.createElement('a');
    link.download = `aurelia-look-${activeLook.silhouette}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
  };

  const activePresetMatch = HAIR_SHADE_PRESETS.find(
    (p) => p.baseHex.toLowerCase() === activeLook.baseHex.toLowerCase()
  );

  return (
    <div className="h-full rounded-[2rem] bg-[#FAF7F3] border border-[#2A2421]/10 p-4 sm:p-6 flex flex-col justify-between gap-5">
      {/* Main Girl Portrait Stage with Pixel-Selective Hair Recolor & Compare */}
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
            {/* Base Original Unedited Portrait */}
            <img
              src={displayImageUrl}
              alt={`${isShowingCustom ? 'Uploaded portrait' : activePortrait.label} hairstyle preview`}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className={`w-full h-full object-cover ${
                isShowingCustom ? 'object-center' : activePortrait.objectPosition
              }`}
            />

            {/* Pixel-Accurate Hair-Only Recolored Canvas */}
            <canvas
              ref={styledCanvasRef}
              className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${
                isShowingCustom ? 'object-center' : activePortrait.objectPosition
              } ${holdOriginal || processing ? 'opacity-0' : 'opacity-100'}`}
              style={{
                clipPath: compareEnabled ? `inset(0 0 0 ${compareSplit}%)` : 'inset(0 0 0 0)',
              }}
            />

            {/* Draggable Before / After Split Divider */}
            {compareEnabled && !holdOriginal && (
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
                  Original Hair
                </span>
                <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-[#B59272]/95 text-white text-[11px] font-medium px-3 py-1">
                  {activeLook.name}
                </span>
              </>
            )}
          </>
        )}

        {/* Top Overlay Info & Quick Check Actions */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-3">
          <div className="rounded-2xl bg-[#FAF6F1]/92 border border-[#2A2421]/10 px-3.5 py-2 max-w-[255px]">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-[#2A2421]/20 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${activeLook.baseHex} 35%, ${activeLook.highlightHex} 100%)`,
                }}
              />
              <span className="text-[11px] font-medium text-[#9C7959] truncate">
                {isShowingCustom ? 'Your Portrait' : activePortrait.label}
              </span>
            </div>
            <p className="font-serif text-lg sm:text-xl text-[#2A2421] leading-tight mt-0.5 truncate">
              {holdOriginal ? 'Original Uncolored Hair' : activeLook.name}
            </p>
          </div>

          <div
            className="flex flex-wrap items-center justify-end gap-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {customPortraitUrl && (
              <button
                type="button"
                onClick={() => setUseCustomPhoto((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  useCustomPhoto
                    ? 'bg-[#2A2421] text-white border-[#2A2421]'
                    : 'bg-[#FAF6F1]/94 text-[#2A2421] border-[#2A2421]/15 hover:bg-white'
                }`}
              >
                {useCustomPhoto ? 'My Selfie' : 'Studio Model'}
              </button>
            )}

            <button
              type="button"
              onMouseDown={() => setHoldOriginal(true)}
              onMouseUp={() => setHoldOriginal(false)}
              onMouseLeave={() => setHoldOriginal(false)}
              onTouchStart={() => setHoldOriginal(true)}
              onTouchEnd={() => setHoldOriginal(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                holdOriginal
                  ? 'bg-[#2A2421] text-white border-[#2A2421]'
                  : 'bg-[#FAF6F1]/94 text-[#2A2421] border-[#2A2421]/15 hover:bg-white'
              }`}
              title="Press and hold to inspect original uncolored hair"
            >
              <Eye className="w-3.5 h-3.5" />
              Original
            </button>

            <button
              type="button"
              onClick={() => {
                setCompareEnabled((v) => {
                  const next = !v;
                  if (next) setCompareSplit(50);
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
              Split Check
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

      {/* Interactive Options: 1. Hairstyle Check, 2. Hair Color & Custom Picker, 3. Depth & Gloss */}
      <div className="space-y-4">
        {/* 1. Hairstyle Silhouette Switcher */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#5C534E]">
              1. Check Hairstyle Silhouette
            </span>
            <span className="text-[11px] text-[#7A6D64]">{activePortrait.subtitle}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {STYLE_PORTRAITS.map((style) => {
              const selected = !isShowingCustom && activeLook.silhouette === style.id;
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

        {/* 2. Hair Color Selector + Custom Shade Picker */}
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

        {/* 3. Custom Shade Picker, Color Depth Slider, Gloss Toggle & Book CTA */}
        <div className="pt-2 border-t border-[#2A2421]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <label className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2A2421]/15 px-3 py-1.5 text-xs font-medium text-[#2A2421] hover:border-[#B59272] cursor-pointer">
              <Palette className="w-3.5 h-3.5 text-[#9C7959]" />
              <span>Custom Shade</span>
              <input
                type="color"
                value={activeLook.baseHex}
                onChange={(e) => {
                  const chosen = e.target.value;
                  onCustomColorChange(chosen, deriveHighlightHex(chosen));
                }}
                className="w-5 h-5 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                aria-label="Pick a custom hair color"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-[#5C534E]">
              <span>Depth {Math.round(tintIntensity * 100)}%</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={tintIntensity}
                onChange={(e) => setTintIntensity(parseFloat(e.target.value))}
                className="w-20 sm:w-24 accent-[#B59272] cursor-pointer tabular-nums"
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
                setTintIntensity(0.85);
                setGlossBoost(true);
                setCompareEnabled(false);
                setHoldOriginal(false);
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
