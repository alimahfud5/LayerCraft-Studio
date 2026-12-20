import ImageTracer from 'imagetracerjs';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ConversionItem, ConversionSettings, ConversionStats } from '../types/converter';
import {
  analyzeSvgOutput,
  buildImageTracerOptions,
  buildSvgFilename,
  convertSvgToOutlineOnly,
  ensureResponsiveViewBox,
  rgbToCss,
  stripBackgroundPaths,
} from './converterEngine';
import { sanitizeSvgMarkup } from './svgDom';

// Bundle the pdf.js worker locally with Vite so PDF rendering works offline & in iframes
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_TRACE_DIMENSION = 1280;

let seq = 1;
function makeItemId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca gambar.'));
    img.src = src;
  });
}

function computeFittedSize(w: number, h: number, maxDim = MAX_TRACE_DIMENSION) {
  if (w <= maxDim && h <= maxDim) return { width: w, height: h };
  const ratio = Math.min(maxDim / w, maxDim / h);
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
  };
}

export async function loadImageFileToItem(file: File): Promise<ConversionItem> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const { width, height } = computeFittedSize(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height
    );
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Konteks kanvas tidak tersedia.');
    ctx.drawImage(img, 0, 0, width, height);
    const previewDataUrl = canvas.toDataURL('image/png');

    return {
      id: makeItemId('img'),
      sourceName: file.name,
      displayName: file.name,
      kind: 'image',
      mimeType: file.type || 'image/png',
      sourceBytes: file.size,
      width,
      height,
      previewDataUrl,
      svgOutput: null,
      stats: null,
      status: 'ready',
      error: null,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadImageUrlToItem(
  url: string,
  fileName: string
): Promise<ConversionItem> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error('Gagal memuat gambar contoh.');
  const blob = await resp.blob();
  const file = new File([blob], fileName, { type: blob.type || 'image/png' });
  return loadImageFileToItem(file);
}

export async function loadPdfFileToItems(
  file: File,
  pdfScale = 1.5,
  maxPages = 20
): Promise<ConversionItem[]> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const pagesToRender = Math.min(totalPages, maxPages);
  const items: ConversionItem[] = [];

  for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: pdfScale });
    const fitted = computeFittedSize(baseViewport.width, baseViewport.height, MAX_TRACE_DIMENSION);
    const effectiveScale = (fitted.width / baseViewport.width) * pdfScale;
    const viewport = page.getViewport({ scale: effectiveScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // White backdrop so transparent PDF backgrounds trace cleanly
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport,
    }).promise;

    const previewDataUrl = canvas.toDataURL('image/png');
    items.push({
      id: makeItemId('pdf'),
      sourceName: file.name,
      displayName: totalPages > 1 ? `${file.name} (Hal. ${pageNum}/${totalPages})` : file.name,
      kind: 'pdf',
      mimeType: 'application/pdf',
      sourceBytes: file.size,
      pageNumber: pageNum,
      totalPages,
      width: canvas.width,
      height: canvas.height,
      previewDataUrl,
      svgOutput: null,
      stats: null,
      status: 'ready',
      error: null,
    });
  }

  await pdf.cleanup();
  await loadingTask.destroy();
  return items;
}

function sampleDominantCornerColor(imgData: ImageData): string | null {
  const { data, width, height } = imgData;
  if (width < 4 || height < 4) return null;

  const coords = [
    [1, 1],
    [width - 2, 1],
    [1, height - 2],
    [width - 2, height - 2],
  ];
  const counts = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (const [x, y] of coords) {
    const idx = (y * width + x) * 4;
    const a = data[idx + 3];
    if (a < 32) continue;
    // Bucket slightly so JPEG compression noise groups together
    const r = Math.round(data[idx] / 8) * 8;
    const g = Math.round(data[idx + 1] / 8) * 8;
    const b = Math.round(data[idx + 2] / 8) * 8;
    const key = `${r},${g},${b}`;
    const prev = counts.get(key);
    counts.set(key, {
      count: (prev?.count ?? 0) + 1,
      r: data[idx],
      g: data[idx + 1],
      b: data[idx + 2],
    });
  }

  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  return best ? rgbToCss(best.r, best.g, best.b) : null;
}

export async function vectorizeItemToSvg(
  item: ConversionItem,
  settings: ConversionSettings
): Promise<{ svgOutput: string; stats: ConversionStats }> {
  const start = performance.now();
  const img = await loadHtmlImage(item.previewDataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = item.width;
  canvas.height = item.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat membuat konteks kanvas untuk proses vektorisasi.');
  }
  ctx.drawImage(img, 0, 0, item.width, item.height);
  const imgData = ctx.getImageData(0, 0, item.width, item.height);

  // Sample corner color before tracing so background stripping is accurate
  const cornerBg = settings.removeBackground ? sampleDominantCornerColor(imgData) : null;

  const tracerOptions = buildImageTracerOptions(settings);
  let svg = ImageTracer.imagedataToSVG(imgData, tracerOptions);

  if (settings.mode === 'outline') {
    svg = convertSvgToOutlineOnly(svg, Math.max(0.75, settings.strokeWidth));
  }

  if (settings.removeBackground) {
    // Strip exact sampled corner color first, then pure/near-white fallback if close
    svg = stripBackgroundPaths(svg, cornerBg);
    if (cornerBg && /^rgb\(2[45]\d,2[45]\d,2[45]\d\)$/.test(cornerBg.replace(/\s+/g, ''))) {
      svg = stripBackgroundPaths(svg, null);
    }
  }

  svg = ensureResponsiveViewBox(svg, item.width, item.height);
  svg = sanitizeSvgMarkup(svg);

  const durationMs = performance.now() - start;
  const stats = analyzeSvgOutput(svg, item.width, item.height, durationMs);

  return { svgOutput: svg, stats };
}

export function createSampleEmblemItem(): ConversionItem {
  const width = 640;
  const height = 480;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp light studio background
    ctx.fillStyle = '#f6f7f9';
    ctx.fillRect(0, 0, width, height);

    // Subtle concentric rings
    ctx.strokeStyle = '#dbe3f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(320, 225, 165, 0, Math.PI * 2);
    ctx.stroke();

    // Outer shield
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.moveTo(320, 74);
    ctx.lineTo(436, 122);
    ctx.lineTo(416, 286);
    ctx.lineTo(320, 368);
    ctx.lineTo(224, 286);
    ctx.lineTo(204, 122);
    ctx.closePath();
    ctx.fill();

    // Inner gold bevel shield
    ctx.fillStyle = '#e5b84b';
    ctx.beginPath();
    ctx.moveTo(320, 102);
    ctx.lineTo(408, 140);
    ctx.lineTo(392, 272);
    ctx.lineTo(320, 336);
    ctx.lineTo(248, 272);
    ctx.lineTo(232, 140);
    ctx.closePath();
    ctx.fill();

    // Center navy core
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(320, 214, 58, 0, Math.PI * 2);
    ctx.fill();

    // Geometric mint leaf / mountain emblem inside
    ctx.fillStyle = '#5da683';
    ctx.beginPath();
    ctx.moveTo(278, 236);
    ctx.lineTo(312, 178);
    ctx.lineTo(334, 212);
    ctx.lineTo(348, 192);
    ctx.lineTo(366, 236);
    ctx.closePath();
    ctx.fill();

    // Accent sun circle
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(346, 176, 10, 0, Math.PI * 2);
    ctx.fill();

    // Bold ribbon bar
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.roundRect(190, 392, 260, 44, 10);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONTOH VEKTOR', 320, 415);
  }

  const dataUrl = canvas.toDataURL('image/png');
  return {
    id: makeItemId('sample'),
    sourceName: 'contoh-logo-vektor.png',
    displayName: 'contoh-logo-vektor.png',
    kind: 'image',
    mimeType: 'image/png',
    sourceBytes: Math.round((dataUrl.length * 3) / 4),
    width,
    height,
    previewDataUrl: dataUrl,
    svgOutput: null,
    stats: null,
    status: 'ready',
    error: null,
  };
}

export async function downloadZipBundle(
  items: ConversionItem[],
  zipName = 'hasil-konversi-svg.zip'
): Promise<number> {
  const ready = items.filter((item) => item.svgOutput);
  if (ready.length === 0) return 0;

  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of ready) {
    let fname = buildSvgFilename(item.sourceName, item.pageNumber, item.totalPages);
    const seen = usedNames.get(fname) ?? 0;
    usedNames.set(fname, seen + 1);
    if (seen > 0) {
      fname = fname.replace(/\.svg$/i, `-${seen + 1}.svg`);
    }
    zip.file(fname, item.svgOutput ?? '');
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return ready.length;
}
