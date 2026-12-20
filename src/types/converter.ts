export type ConversionMode = 'color' | 'grayscale' | 'bw' | 'outline';

export type ConversionPresetId = 'logo' | 'poster' | 'photo' | 'document' | 'custom';

export type ConversionItemStatus = 'ready' | 'processing' | 'done' | 'error';

export type UploadKind = 'image' | 'pdf' | 'unsupported';

export interface ConversionSettings {
  mode: ConversionMode;
  preset: ConversionPresetId;
  numberOfColors: number;
  smoothness: number; // 0.1 to 4 (maps to ltres & qtres)
  minDetail: number; // 0 to 40 (maps to pathomit)
  blurRadius: number; // 0 to 5
  scale: number; // 0.5 to 2
  strokeWidth: number; // 0.5 to 4 (used heavily in outline mode)
  removeBackground: boolean;
  pdfScale: number; // 1 | 1.5 | 2 (DPI multiplier for PDF rendering)
  rightAngleEnhance: boolean;
}

export interface ConversionStats {
  pathCount: number;
  colorCount: number;
  byteSize: number;
  width: number;
  height: number;
  durationMs: number;
}

export interface ConversionItem {
  id: string;
  sourceName: string;
  displayName: string;
  kind: 'image' | 'pdf';
  mimeType: string;
  sourceBytes: number;
  pageNumber?: number;
  totalPages?: number;
  width: number;
  height: number;
  previewDataUrl: string; // Raster preview URL (original image or rendered PDF page)
  svgOutput: string | null;
  stats: ConversionStats | null;
  status: ConversionItemStatus;
  error: string | null;
}

export type ConverterViewMode = 'split' | 'side-by-side' | 'svg';
