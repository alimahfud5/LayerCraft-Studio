import type { ImageTracerOptions } from 'imagetracerjs';
import type {
  ConversionMode,
  ConversionPresetId,
  ConversionSettings,
  ConversionStats,
  UploadKind,
} from '../types/converter';

export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];

export const CONVERSION_PRESETS: Record<
  Exclude<ConversionPresetId, 'custom'>,
  { label: string; description: string; patch: Partial<ConversionSettings> }
> = {
  logo: {
    label: 'Logo / Ikon',
    description: 'Tepi tajam, warna solid bersih',
    patch: {
      mode: 'color',
      numberOfColors: 10,
      smoothness: 0.7,
      minDetail: 10,
      blurRadius: 0,
      rightAngleEnhance: true,
      strokeWidth: 1,
    },
  },
  poster: {
    label: 'Grafis / Ilustrasi',
    description: 'Seimbang untuk poster dan antarmuka',
    patch: {
      mode: 'color',
      numberOfColors: 18,
      smoothness: 1.0,
      minDetail: 8,
      blurRadius: 0,
      rightAngleEnhance: true,
      strokeWidth: 1,
    },
  },
  photo: {
    label: 'Foto Detail',
    description: 'Gradasi kaya untuk foto JPG/PNG',
    patch: {
      mode: 'color',
      numberOfColors: 36,
      smoothness: 1.2,
      minDetail: 6,
      blurRadius: 1,
      rightAngleEnhance: false,
      strokeWidth: 0.5,
    },
  },
  document: {
    label: 'Teks / Dokumen',
    description: 'Kontras hitam putih tajam untuk PDF & scan',
    patch: {
      mode: 'bw',
      numberOfColors: 2,
      smoothness: 0.6,
      minDetail: 4,
      blurRadius: 0,
      rightAngleEnhance: true,
      strokeWidth: 1,
    },
  },
};

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  mode: 'color',
  preset: 'poster',
  numberOfColors: 18,
  smoothness: 1.0,
  minDetail: 8,
  blurRadius: 0,
  scale: 1,
  strokeWidth: 1,
  removeBackground: false,
  pdfScale: 1.5,
  rightAngleEnhance: true,
};

export function classifyUploadFile(fileName: string, mimeType = ''): UploadKind {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lowerMime === 'image/jpeg' ||
    lowerMime === 'image/jpg' ||
    lowerMime === 'image/png' ||
    lowerMime === 'image/webp' ||
    /\.(jpe?g|png|webp)$/.test(lowerName)
  ) {
    return 'image';
  }
  return 'unsupported';
}

export function buildSvgFilename(
  sourceName: string,
  pageNumber?: number,
  totalPages?: number
): string {
  const stripped = sourceName.replace(/\.[^/.]+$/, '').trim() || 'hasil-vektor';
  const safeBase = stripped
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64) || 'hasil-vektor';

  if (pageNumber && totalPages && totalPages > 1) {
    return `${safeBase}-hal-${pageNumber}.svg`;
  }
  return `${safeBase}.svg`;
}

export function clampConversionSettings(input: ConversionSettings): ConversionSettings {
  const mode: ConversionMode =
    input.mode === 'color' ||
    input.mode === 'grayscale' ||
    input.mode === 'bw' ||
    input.mode === 'outline'
      ? input.mode
      : 'color';

  return {
    ...input,
    mode,
    numberOfColors: Math.max(2, Math.min(64, Math.round(input.numberOfColors || 16))),
    smoothness: Math.max(0.1, Math.min(5, Math.round((input.smoothness || 1) * 10) / 10)),
    minDetail: Math.max(0, Math.min(60, Math.round(input.minDetail ?? 8))),
    blurRadius: Math.max(0, Math.min(5, Math.round(input.blurRadius || 0))),
    scale: Math.max(0.25, Math.min(3, Math.round((input.scale || 1) * 100) / 100)),
    strokeWidth: Math.max(0.25, Math.min(6, Math.round((input.strokeWidth || 1) * 4) / 4)),
    pdfScale: input.pdfScale === 1 || input.pdfScale === 2 ? input.pdfScale : 1.5,
  };
}

export function buildGrayscalePalette(steps: number): Array<{ r: number; g: number; b: number; a: number }> {
  const count = Math.max(2, Math.min(64, Math.round(steps)));
  const pal: Array<{ r: number; g: number; b: number; a: number }> = [];
  for (let i = 0; i < count; i++) {
    const v = Math.round((i / (count - 1)) * 255);
    pal.push({ r: v, g: v, b: v, a: 255 });
  }
  return pal;
}

export function buildImageTracerOptions(raw: ConversionSettings): ImageTracerOptions {
  const s = clampConversionSettings(raw);

  const base: ImageTracerOptions = {
    ltres: s.smoothness,
    qtres: s.smoothness,
    pathomit: s.minDetail,
    rightangleenhance: s.rightAngleEnhance,
    numberofcolors: s.numberOfColors,
    mincolorratio: 0.015,
    colorquantcycles: 3,
    layering: 0,
    strokewidth: s.mode === 'outline' ? Math.max(1, s.strokeWidth) : 0.8,
    linefilter: false,
    scale: s.scale,
    roundcoords: 1,
    viewbox: true,
    desc: false,
    blurradius: s.blurRadius,
    blurdelta: 20,
  };

  if (s.mode === 'bw') {
    return {
      ...base,
      colorsampling: 0,
      numberofcolors: 2,
      pal: [
        { r: 17, g: 24, b: 39, a: 255 },
        { r: 255, g: 255, b: 255, a: 255 },
      ],
    };
  }

  if (s.mode === 'grayscale') {
    return {
      ...base,
      colorsampling: 0,
      pal: buildGrayscalePalette(s.numberOfColors),
    };
  }

  if (s.mode === 'outline') {
    return {
      ...base,
      colorsampling: 0,
      numberofcolors: 2,
      strokewidth: Math.max(1, s.strokeWidth),
      pal: [
        { r: 17, g: 24, b: 39, a: 255 },
        { r: 255, g: 255, b: 255, a: 0 },
      ],
    };
  }

  return {
    ...base,
    colorsampling: 2,
  };
}

export function ensureResponsiveViewBox(svg: string, fallbackW: number, fallbackH: number): string {
  const match = svg.match(/<svg\b[^>]*>/i);
  if (!match) return svg;

  let openTag = match[0];
  const vbMatch = openTag.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*["']/i);
  const wMatch = openTag.match(/\bwidth=["']([-\d.]+)(?:px)?["']/i);
  const hMatch = openTag.match(/\bheight=["']([-\d.]+)(?:px)?["']/i);

  const width = vbMatch ? parseFloat(vbMatch[3]) : wMatch ? parseFloat(wMatch[1]) : fallbackW;
  const height = vbMatch ? parseFloat(vbMatch[4]) : hMatch ? parseFloat(hMatch[1]) : fallbackH;

  if (!/xmlns=/i.test(openTag)) {
    openTag = openTag.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!vbMatch && width > 0 && height > 0) {
    openTag = openTag.replace('<svg', `<svg viewBox="0 0 ${width} ${height}"`);
  }

  return svg.replace(match[0], openTag);
}

export function convertSvgToOutlineOnly(svg: string, strokeWidth = 1.25): string {
  return svg.replace(/<path\b([^>]*)>/gi, (_full, attrs: string) => {
    const fillMatch = attrs.match(/\bfill=["']([^"']+)["']/i);
    const fillVal = fillMatch ? fillMatch[1] : '#111827';
    if (fillVal === 'none' || /rgba?\(\s*255\s*,\s*255\s*,\s*255/.test(fillVal)) {
      return '';
    }
    const cleaned = attrs
      .replace(/\bfill=["'][^"']*["']/gi, '')
      .replace(/\bstroke=["'][^"']*["']/gi, '')
      .replace(/\bstroke-width=["'][^"']*["']/gi, '')
      .trim();
    return `<path ${cleaned} fill="none" stroke="${fillVal}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round">`;
  }).replace(/<path\s+[^>]*><\/path>/gi, (m) => (m.includes('stroke=') ? m : ''));
}

/**
 * Removes paths matching the dominant background color (typically pure white
 * or the sampled corner RGB color passed in).
 */
export function stripBackgroundPaths(svg: string, bgHexOrRgb?: string | null): string {
  const normalizedTarget = bgHexOrRgb ? bgHexOrRgb.toLowerCase().replace(/\s+/g, '') : null;

  return svg.replace(/<path\b[^>]*?(?:\/>|><\/path>)/gi, (pathTag) => {
    const opacityMatch = pathTag.match(/\bopacity=["']([\d.]+)["']/i);
    if (opacityMatch && parseFloat(opacityMatch[1]) === 0) {
      return '';
    }
    const fillMatch = pathTag.match(/\bfill=["']([^"']+)["']/i);
    if (!fillMatch) return pathTag;
    const fill = fillMatch[1].toLowerCase().replace(/\s+/g, '');

    if (normalizedTarget && fill === normalizedTarget) {
      return '';
    }

    // Default fallback: strip pure/near-white opaque fills when no target given
    const rgbMatch = fill.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
    if (!normalizedTarget && rgbMatch) {
      const r = parseInt(rgbMatch[1], 10);
      const g = parseInt(rgbMatch[2], 10);
      const b = parseInt(rgbMatch[3], 10);
      if (r >= 245 && g >= 245 && b >= 245) {
        return '';
      }
    }
    if (!normalizedTarget && (fill === '#fff' || fill === '#ffffff')) {
      return '';
    }
    return pathTag;
  });
}

export function analyzeSvgOutput(
  svg: string,
  fallbackW: number,
  fallbackH: number,
  durationMs = 0
): ConversionStats {
  const paths = svg.match(/<path\b/gi) ?? [];
  const colors = new Set<string>();
  const colorRegex = /\b(?:fill|stroke)=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = colorRegex.exec(svg)) !== null) {
    const c = m[1].trim().toLowerCase();
    if (c && c !== 'none' && c !== 'transparent') {
      colors.add(c);
    }
  }

  const vbMatch = svg.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*["']/i);
  const width = vbMatch ? Math.round(parseFloat(vbMatch[3])) : fallbackW;
  const height = vbMatch ? Math.round(parseFloat(vbMatch[4])) : fallbackH;

  const byteSize =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(svg).length
      : svg.length;

  return {
    pathCount: paths.length,
    colorCount: colors.size,
    byteSize,
    width,
    height,
    durationMs: Math.round(durationMs),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function rgbToCss(r: number, g: number, b: number): string {
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}
