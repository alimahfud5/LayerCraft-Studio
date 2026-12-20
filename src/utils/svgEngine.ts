import type {
  ColorSwatch,
  DropPosition,
  LayerStats,
  OrderDirection,
  ParsedTransform,
  SvgDocument,
  SvgNode,
} from '../types/svg';

let internalCounter = 1;

export function createNodeId(prefix = 'layer'): string {
  internalCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${internalCounter.toString(36)}`;
}

export function findNodeById(layers: SvgNode[], id: string): SvgNode | null {
  for (const node of layers) {
    if (node.id === id) return node;
    if (node.children?.length) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function findAncestorIds(
  layers: SvgNode[],
  targetId: string,
  trail: string[] = []
): string[] | null {
  for (const node of layers) {
    if (node.id === targetId) return trail;
    if (node.children?.length) {
      const found = findAncestorIds(node.children, targetId, [...trail, node.id]);
      if (found) return found;
    }
  }
  return null;
}

export function isDescendant(
  layers: SvgNode[],
  ancestorId: string,
  possibleDescendantId: string
): boolean {
  const ancestor = findNodeById(layers, ancestorId);
  if (!ancestor?.children?.length) return false;
  return findNodeById(ancestor.children, possibleDescendantId) !== null;
}

export function isEffectivelyVisible(layers: SvgNode[], id: string): boolean {
  const node = findNodeById(layers, id);
  if (!node || !node.visible) return false;
  const ancestors = findAncestorIds(layers, id) ?? [];
  for (const ancId of ancestors) {
    const anc = findNodeById(layers, ancId);
    if (anc && !anc.visible) return false;
  }
  return true;
}

export function isEffectivelyLocked(layers: SvgNode[], id: string): boolean {
  const node = findNodeById(layers, id);
  if (!node) return false;
  if (node.locked) return true;
  const ancestors = findAncestorIds(layers, id) ?? [];
  for (const ancId of ancestors) {
    const anc = findNodeById(layers, ancId);
    if (anc?.locked) return true;
  }
  return false;
}

export function updateNode(
  layers: SvgNode[],
  id: string,
  updater: (node: SvgNode) => SvgNode
): SvgNode[] {
  let changed = false;
  const next = layers.map((node) => {
    if (node.id === id) {
      changed = true;
      return updater(node);
    }
    if (node.children) {
      const nextChildren = updateNode(node.children, id, updater);
      if (nextChildren !== node.children) {
        changed = true;
        return { ...node, children: nextChildren };
      }
    }
    return node;
  });
  return changed ? next : layers;
}

export function updateNodeAttrs(
  layers: SvgNode[],
  id: string,
  patch: Record<string, string | null>
): SvgNode[] {
  return updateNode(layers, id, (node) => {
    const attrs = { ...node.attrs };
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') {
        delete attrs[key];
      } else {
        attrs[key] = value;
      }
    }
    return { ...node, attrs };
  });
}

export function deleteNode(layers: SvgNode[], id: string): SvgNode[] {
  const next: SvgNode[] = [];
  let changed = false;
  for (const node of layers) {
    if (node.id === id) {
      changed = true;
      continue;
    }
    if (node.children) {
      const nextChildren = deleteNode(node.children, id);
      if (nextChildren !== node.children) {
        changed = true;
        next.push({ ...node, children: nextChildren });
        continue;
      }
    }
    next.push(node);
  }
  return changed ? next : layers;
}

export function cloneNodeWithNewIds(
  node: SvgNode,
  generateId: (prefix?: string) => string = createNodeId,
  offset = 0
): SvgNode {
  const attrs = { ...node.attrs };
  if (offset !== 0) {
    if (node.tag === 'rect' || node.tag === 'text') {
      const x = parseFloat(attrs.x ?? '0');
      const y = parseFloat(attrs.y ?? '0');
      if (Number.isFinite(x)) attrs.x = String(Math.round((x + offset) * 100) / 100);
      if (Number.isFinite(y)) attrs.y = String(Math.round((y + offset) * 100) / 100);
    } else if (node.tag === 'ellipse' || node.tag === 'circle') {
      const cx = parseFloat(attrs.cx ?? '0');
      const cy = parseFloat(attrs.cy ?? '0');
      if (Number.isFinite(cx)) attrs.cx = String(Math.round((cx + offset) * 100) / 100);
      if (Number.isFinite(cy)) attrs.cy = String(Math.round((cy + offset) * 100) / 100);
    } else if (node.tag === 'line') {
      for (const k of ['x1', 'x2', 'y1', 'y2'] as const) {
        const v = parseFloat(attrs[k] ?? '0');
        if (Number.isFinite(v)) attrs[k] = String(Math.round((v + offset) * 100) / 100);
      }
    } else {
      const t = parseTranslate(attrs.transform);
      attrs.transform = formatTranslate(t.tx + offset, t.ty + offset, t.rotate, t.cx, t.cy);
    }
  }
  return {
    ...node,
    id: generateId(node.tag),
    attrs,
    children: node.children?.map((child) => cloneNodeWithNewIds(child, generateId, 0)),
  };
}

export function duplicateNode(
  layers: SvgNode[],
  id: string,
  generateId: (prefix?: string) => string = createNodeId
): { layers: SvgNode[]; newId: string | null } {
  const index = layers.findIndex((n) => n.id === id);
  if (index !== -1) {
    const source = layers[index];
    const cloned = cloneNodeWithNewIds(source, generateId, 16);
    cloned.name = `${source.name} Copy`;
    const next = [...layers];
    next.splice(index + 1, 0, cloned);
    return { layers: next, newId: cloned.id };
  }

  for (let i = 0; i < layers.length; i++) {
    const node = layers[i];
    if (node.children) {
      const res = duplicateNode(node.children, id, generateId);
      if (res.newId) {
        const next = [...layers];
        next[i] = { ...node, children: res.layers };
        return { layers: next, newId: res.newId };
      }
    }
  }

  return { layers, newId: null };
}

export function moveNodeStep(
  layers: SvgNode[],
  id: string,
  direction: OrderDirection
): SvgNode[] {
  const index = layers.findIndex((n) => n.id === id);
  if (index !== -1) {
    if (layers.length < 2) return layers;
    const next = [...layers];
    const [item] = next.splice(index, 1);
    let targetIndex = index;
    // SVG paint order: higher index renders visually in front (higher in Layers panel)
    if (direction === 'up') targetIndex = Math.min(layers.length - 1, index + 1);
    if (direction === 'down') targetIndex = Math.max(0, index - 1);
    if (direction === 'front') targetIndex = layers.length - 1;
    if (direction === 'back') targetIndex = 0;
    if (targetIndex === index) return layers;
    next.splice(targetIndex, 0, item);
    return next;
  }

  let changed = false;
  const next = layers.map((node) => {
    if (!node.children) return node;
    const nextChildren = moveNodeStep(node.children, id, direction);
    if (nextChildren !== node.children) {
      changed = true;
      return { ...node, children: nextChildren };
    }
    return node;
  });
  return changed ? next : layers;
}

export function insertNode(
  layers: SvgNode[],
  newNode: SvgNode,
  parentId?: string | null,
  index?: number
): SvgNode[] {
  if (!parentId) {
    const next = [...layers];
    const pos = index !== undefined ? Math.max(0, Math.min(next.length, index)) : next.length;
    next.splice(pos, 0, newNode);
    return next;
  }
  return updateNode(layers, parentId, (parent) => {
    const children = [...(parent.children ?? [])];
    const pos =
      index !== undefined ? Math.max(0, Math.min(children.length, index)) : children.length;
    children.splice(pos, 0, newNode);
    return { ...parent, expanded: true, children };
  });
}

/**
 * Reorders or reparents `dragId` relative to `targetId`.
 * Note: Because the Layers panel lists nodes top-to-bottom (last SVG index first),
 * `'before'` in the UI means visually above target (higher SVG index),
 * and `'after'` means visually below target (lower SVG index).
 */
export function reparentOrReorderNode(
  layers: SvgNode[],
  dragId: string,
  targetId: string,
  position: DropPosition
): SvgNode[] {
  if (dragId === targetId) return layers;
  if (isDescendant(layers, dragId, targetId)) return layers;

  const dragNode = findNodeById(layers, dragId);
  if (!dragNode) return layers;

  const targetNode = findNodeById(layers, targetId);
  if (!targetNode) return layers;

  if (position === 'inside' && targetNode.tag !== 'g') {
    return layers;
  }

  const withoutDrag = deleteNode(layers, dragId);

  if (position === 'inside') {
    return insertNode(withoutDrag, dragNode, targetId);
  }

  const insertRelative = (list: SvgNode[]): { list: SvgNode[]; inserted: boolean } => {
    const idx = list.findIndex((n) => n.id === targetId);
    if (idx !== -1) {
      const next = [...list];
      // Visually above target = index + 1 in SVG paint order
      const insertAt = position === 'before' ? idx + 1 : idx;
      next.splice(insertAt, 0, dragNode);
      return { list: next, inserted: true };
    }
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.children) {
        const res = insertRelative(item.children);
        if (res.inserted) {
          const next = [...list];
          next[i] = { ...item, children: res.list };
          return { list: next, inserted: true };
        }
      }
    }
    return { list, inserted: false };
  };

  const result = insertRelative(withoutDrag);
  return result.inserted ? result.list : layers;
}

export function groupOrToggleAll(layers: SvgNode[], expanded: boolean): SvgNode[] {
  return layers.map((node) => {
    if (node.tag === 'g' && node.children) {
      return {
        ...node,
        expanded,
        children: groupOrToggleAll(node.children, expanded),
      };
    }
    return node;
  });
}

export function parseTranslate(transform?: string): ParsedTransform {
  if (!transform) return { tx: 0, ty: 0, rotate: 0, cx: 0, cy: 0 };
  let tx = 0;
  let ty = 0;
  let rotate = 0;
  let cx = 0;
  let cy = 0;

  const tMatch = transform.match(/translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/);
  if (tMatch) {
    tx = parseFloat(tMatch[1]) || 0;
    ty = parseFloat(tMatch[2] ?? '0') || 0;
  }

  const rMatch = transform.match(
    /rotate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+)[\s,]+([-\d.]+))?\s*\)/
  );
  if (rMatch) {
    rotate = parseFloat(rMatch[1]) || 0;
    cx = parseFloat(rMatch[2] ?? '0') || 0;
    cy = parseFloat(rMatch[3] ?? '0') || 0;
  }

  return { tx, ty, rotate, cx, cy };
}

export function formatTranslate(
  tx: number,
  ty: number,
  rotate = 0,
  cx = 0,
  cy = 0
): string {
  const parts: string[] = [];
  const rx = Math.round(tx * 100) / 100;
  const ry = Math.round(ty * 100) / 100;
  const rot = Math.round(rotate * 100) / 100;

  if (rx !== 0 || ry !== 0) {
    parts.push(`translate(${rx}, ${ry})`);
  }
  if (rot !== 0) {
    if (cx !== 0 || cy !== 0) {
      parts.push(`rotate(${rot} ${Math.round(cx * 100) / 100} ${Math.round(cy * 100) / 100})`);
    } else {
      parts.push(`rotate(${rot})`);
    }
  }
  return parts.join(' ');
}

export function translateNodeBy(node: SvgNode, dx: number, dy: number): SvgNode {
  const attrs = { ...node.attrs };
  if (node.tag === 'rect' || node.tag === 'text') {
    const x = parseFloat(attrs.x ?? '0');
    const y = parseFloat(attrs.y ?? '0');
    attrs.x = String(Math.round((x + dx) * 100) / 100);
    attrs.y = String(Math.round((y + dy) * 100) / 100);
  } else if (node.tag === 'ellipse' || node.tag === 'circle') {
    const cx = parseFloat(attrs.cx ?? '0');
    const cy = parseFloat(attrs.cy ?? '0');
    attrs.cx = String(Math.round((cx + dx) * 100) / 100);
    attrs.cy = String(Math.round((cy + dy) * 100) / 100);
  } else if (node.tag === 'line') {
    attrs.x1 = String(Math.round(((parseFloat(attrs.x1 ?? '0') || 0) + dx) * 100) / 100);
    attrs.y1 = String(Math.round(((parseFloat(attrs.y1 ?? '0') || 0) + dy) * 100) / 100);
    attrs.x2 = String(Math.round(((parseFloat(attrs.x2 ?? '0') || 0) + dx) * 100) / 100);
    attrs.y2 = String(Math.round(((parseFloat(attrs.y2 ?? '0') || 0) + dy) * 100) / 100);
  } else {
    const current = parseTranslate(attrs.transform);
    const nextTransform = formatTranslate(
      current.tx + dx,
      current.ty + dy,
      current.rotate,
      current.cx,
      current.cy
    );
    if (nextTransform) {
      attrs.transform = nextTransform;
    } else {
      delete attrs.transform;
    }
  }
  return { ...node, attrs };
}

export function normalizeHex(color?: string): string | null {
  if (!color) return null;
  const trimmed = color.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/);
  if (rgbMatch) {
    const r = Math.max(0, Math.min(255, parseInt(rgbMatch[1], 10)));
    const g = Math.max(0, Math.min(255, parseInt(rgbMatch[2], 10)));
    const b = Math.max(0, Math.min(255, parseInt(rgbMatch[3], 10)));
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  return null;
}

export function collectDocumentColors(layers: SvgNode[]): ColorSwatch[] {
  const counts = new Map<string, number>();
  const walk = (nodes: SvgNode[]) => {
    for (const node of nodes) {
      const fill = normalizeHex(node.attrs.fill);
      if (fill) counts.set(fill, (counts.get(fill) ?? 0) + 1);
      const stroke = normalizeHex(node.attrs.stroke);
      if (stroke) counts.set(stroke, (counts.get(stroke) ?? 0) + 1);
      if (node.children) walk(node.children);
    }
  };
  walk(layers);
  return [...counts.entries()]
    .map(([hex, count]) => ({ hex, count }))
    .sort((a, b) => b.count - a.count);
}

export function replaceColorInLayers(
  layers: SvgNode[],
  fromHex: string,
  toHex: string
): SvgNode[] {
  const target = normalizeHex(fromHex);
  const replacement = normalizeHex(toHex);
  if (!target || !replacement || target === replacement) return layers;

  let changed = false;
  const walk = (nodes: SvgNode[]): SvgNode[] =>
    nodes.map((node) => {
      let nodeChanged = false;
      const attrs = { ...node.attrs };
      if (normalizeHex(attrs.fill) === target) {
        attrs.fill = replacement;
        nodeChanged = true;
      }
      if (normalizeHex(attrs.stroke) === target) {
        attrs.stroke = replacement;
        nodeChanged = true;
      }
      let nextChildren = node.children;
      if (node.children) {
        const walked = walk(node.children);
        if (walked !== node.children) {
          nextChildren = walked;
          nodeChanged = true;
        }
      }
      if (nodeChanged) {
        changed = true;
        return { ...node, attrs, children: nextChildren };
      }
      return node;
    });

  const result = walk(layers);
  return changed ? result : layers;
}

export function countNodes(layers: SvgNode[]): LayerStats {
  const stats: LayerStats = { groups: 0, shapes: 0, texts: 0, total: 0 };
  const walk = (nodes: SvgNode[]) => {
    for (const node of nodes) {
      stats.total += 1;
      if (node.tag === 'g') stats.groups += 1;
      else if (node.tag === 'text') stats.texts += 1;
      else stats.shapes += 1;
      if (node.children) walk(node.children);
    }
  };
  walk(layers);
  return stats;
}

export function nodeMatchesQuery(node: SvgNode, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (node.name.toLowerCase().includes(q)) return true;
  if (node.tag.toLowerCase().includes(q)) return true;
  if (node.text?.toLowerCase().includes(q)) return true;
  if (node.children?.some((child) => nodeMatchesQuery(child, q))) return true;
  return false;
}

function escapeXmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeXmlText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function serializeSingleNode(
  node: SvgNode,
  indent = 2,
  omitHidden = false
): string {
  if (omitHidden && !node.visible) return '';
  const pad = ' '.repeat(indent);
  const attrEntries: Array<[string, string]> = [['id', node.id]];
  if (node.name) attrEntries.push(['data-layer-name', node.name]);

  for (const [key, val] of Object.entries(node.attrs)) {
    if (key === 'id' || key === 'data-layer-name' || key === 'display') continue;
    if (val !== undefined && val !== '') {
      attrEntries.push([key, val]);
    }
  }

  if (!node.visible && !omitHidden) {
    attrEntries.push(['display', 'none']);
  }

  const attrsStr = attrEntries
    .map(([k, v]) => `${k}="${escapeXmlAttr(v)}"`)
    .join(' ');

  if (node.tag === 'g') {
    const inner = (node.children ?? [])
      .map((child) => serializeSingleNode(child, indent + 2, omitHidden))
      .filter(Boolean)
      .join('\n');
    if (!inner) return `${pad}<g ${attrsStr} />`;
    return `${pad}<g ${attrsStr}>\n${inner}\n${pad}</g>`;
  }

  if (node.tag === 'text') {
    return `${pad}<text ${attrsStr}>${escapeXmlText(node.text ?? '')}</text>`;
  }

  return `${pad}<${node.tag} ${attrsStr} />`;
}

export function serializeSvgDocument(
  doc: SvgDocument,
  options: { omitHidden?: boolean } = {}
): string {
  const omitHidden = options.omitHidden ?? false;
  const bg =
    doc.background && doc.background !== 'transparent'
      ? `  <rect id="artboard-bg" data-layer-name="Artboard Background" x="0" y="0" width="${doc.width}" height="${doc.height}" fill="${escapeXmlAttr(doc.background)}" />\n`
      : '';
  const body = doc.layers
    .map((layer) => serializeSingleNode(layer, 2, omitHidden))
    .filter(Boolean)
    .join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${doc.width} ${doc.height}" width="${doc.width}" height="${doc.height}">`,
    `  <title>${escapeXmlText(doc.title)}</title>`,
    bg.trimEnd(),
    body,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}
