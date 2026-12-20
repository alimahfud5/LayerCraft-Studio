import DOMPurify from 'dompurify';
import type { SvgDocument, SvgNode, SvgTag } from '../types/svg';
import { createNodeId } from './svgEngine';

const SUPPORTED_TAGS = new Set<SvgTag>([
  'g',
  'rect',
  'ellipse',
  'circle',
  'line',
  'path',
  'polygon',
  'polyline',
  'text',
]);

export function sanitizeSvgMarkup(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true },
    ADD_ATTR: ['data-layer-name', 'target'],
  });
}

function elementToSvgNode(el: Element): SvgNode | null {
  const tagName = el.tagName.toLowerCase() as SvgTag;
  if (!SUPPORTED_TAGS.has(tagName)) return null;

  const attrs: Record<string, string> = {};
  let visible = true;
  let layerName = '';

  for (const attr of Array.from(el.attributes)) {
    const key = attr.name;
    const val = attr.value;
    if (key === 'id') continue;
    if (key === 'data-layer-name') {
      layerName = val;
      continue;
    }
    if (key === 'display' && val === 'none') {
      visible = false;
      continue;
    }
    attrs[key] = val;
  }

  const rawId = el.getAttribute('id');
  const id = rawId && rawId.trim().length > 0 ? rawId.trim() : createNodeId(tagName);

  const fallbackName =
    tagName === 'g'
      ? `Group ${id}`
      : tagName === 'text'
        ? (el.textContent ?? '').trim().slice(0, 28) || 'Text Layer'
        : `${tagName.charAt(0).toUpperCase()}${tagName.slice(1)}`;

  const node: SvgNode = {
    id,
    tag: tagName,
    name: layerName || fallbackName,
    visible,
    locked: false,
    attrs,
  };

  if (tagName === 'g') {
    const children: SvgNode[] = [];
    for (const child of Array.from(el.children)) {
      const converted = elementToSvgNode(child);
      if (converted) children.push(converted);
    }
    node.children = children;
    node.expanded = children.length <= 12;
  } else if (tagName === 'text') {
    node.text = el.textContent ?? '';
  }

  return node;
}

export function parseSvgStringToDocument(
  rawSvg: string,
  fallbackTitle = 'Imported Artwork'
): { doc: SvgDocument | null; error: string | null } {
  if (!rawSvg.trim()) {
    return { doc: null, error: 'Please paste or upload valid SVG markup.' };
  }

  const clean = sanitizeSvgMarkup(rawSvg);
  const parser = new DOMParser();
  const xml = parser.parseFromString(clean, 'image/svg+xml');
  const parserError = xml.querySelector('parsererror');
  if (parserError) {
    return { doc: null, error: 'Could not parse SVG XML. Please check for syntax errors.' };
  }

  const svgEl = xml.querySelector('svg');
  if (!svgEl) {
    return { doc: null, error: 'No root <svg> element found in the provided markup.' };
  }

  let width = 1200;
  let height = 800;
  const viewBox = svgEl.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map((n) => parseFloat(n));
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      width = parts[2];
      height = parts[3];
    }
  } else {
    const wAttr = parseFloat(svgEl.getAttribute('width') ?? '');
    const hAttr = parseFloat(svgEl.getAttribute('height') ?? '');
    if (Number.isFinite(wAttr) && wAttr > 0) width = wAttr;
    if (Number.isFinite(hAttr) && hAttr > 0) height = hAttr;
  }

  const titleEl = svgEl.querySelector(':scope > title');
  const title = titleEl?.textContent?.trim() || fallbackTitle;

  const layers: SvgNode[] = [];
  let background = 'transparent';

  for (const child of Array.from(svgEl.children)) {
    const tag = child.tagName.toLowerCase();
    if (tag === 'title' || tag === 'desc' || tag === 'defs') continue;
    if (
      tag === 'rect' &&
      child.getAttribute('id') === 'artboard-bg' &&
      child.getAttribute('fill')
    ) {
      background = child.getAttribute('fill') ?? 'transparent';
      continue;
    }
    const converted = elementToSvgNode(child);
    if (converted) layers.push(converted);
  }

  if (layers.length === 0) {
    return {
      doc: null,
      error: 'No supported vector layers (<g>, <rect>, <circle>, <path>, <text>, etc.) were found.',
    };
  }

  return {
    doc: { title, width, height, background, layers },
    error: null,
  };
}

export function parseSvgNodeFragment(rawFragment: string): {
  node: SvgNode | null;
  error: string | null;
} {
  const wrapped = `<svg xmlns="http://www.w3.org/2000/svg">${rawFragment}</svg>`;
  const clean = sanitizeSvgMarkup(wrapped);
  const parser = new DOMParser();
  const xml = parser.parseFromString(clean, 'image/svg+xml');
  if (xml.querySelector('parsererror')) {
    return { node: null, error: 'Invalid SVG snippet syntax.' };
  }
  const svgEl = xml.querySelector('svg');
  const firstChild = svgEl?.firstElementChild;
  if (!firstChild) {
    return { node: null, error: 'Snippet must contain a valid SVG element.' };
  }
  const node = elementToSvgNode(firstChild);
  if (!node) {
    return { node: null, error: `Unsupported SVG tag: <${firstChild.tagName}>.` };
  }
  return { node, error: null };
}

export function downloadSvgFile(svgMarkup: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.svg') ? filename : `${filename}.svg`;
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSvgToPng(
  svgMarkup: string,
  width: number,
  height: number,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const clean = sanitizeSvgMarkup(svgMarkup);
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Could not initialize 2D export context.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error('PNG encoding failed.'));
          return;
        }
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        const safeName = filename.toLowerCase().endsWith('.png') ? filename : `${filename}.png`;
        a.href = pngUrl;
        a.download = safeName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG for PNG export.'));
    };
    img.src = url;
  });
}
