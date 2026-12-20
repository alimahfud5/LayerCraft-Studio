import test from 'node:test';
import assert from 'node:assert/strict';
import type { SvgDocument, SvgNode } from '../types/svg';
import {
  collectDocumentColors,
  countNodes,
  deleteNode,
  duplicateNode,
  findNodeById,
  formatTranslate,
  isEffectivelyLocked,
  isEffectivelyVisible,
  moveNodeStep,
  normalizeHex,
  parseTranslate,
  reparentOrReorderNode,
  replaceColorInLayers,
  serializeSvgDocument,
  translateNodeBy,
  updateNode,
  updateNodeAttrs,
} from './svgEngine';

function makeSampleLayers(): SvgNode[] {
  return [
    {
      id: 'bg-group',
      tag: 'g',
      name: 'Background',
      visible: true,
      locked: false,
      expanded: true,
      attrs: {},
      children: [
        {
          id: 'bg-rect',
          tag: 'rect',
          name: 'Backdrop',
          visible: true,
          locked: false,
          attrs: { x: '0', y: '0', width: '100', height: '100', fill: '#2a3037' },
        },
      ],
    },
    {
      id: 'title-group',
      tag: 'g',
      name: 'Header',
      visible: true,
      locked: false,
      expanded: true,
      attrs: {},
      children: [
        {
          id: 'title-text',
          tag: 'text',
          name: 'Title',
          visible: true,
          locked: false,
          attrs: { x: '20', y: '40', fill: '#e5d067', 'font-size': '20' },
          text: 'Data Semua Surat Masuk',
        },
      ],
    },
    {
      id: 'badge-rect',
      tag: 'rect',
      name: 'Accent Button',
      visible: true,
      locked: false,
      attrs: { x: '10', y: '10', width: '50', height: '24', fill: '#e5d067' },
    },
  ];
}

test('finds and updates nested nodes immutably', () => {
  const initial = makeSampleLayers();
  assert.equal(findNodeById(initial, 'title-text')?.text, 'Data Semua Surat Masuk');

  const updated = updateNode(initial, 'title-text', (node) => ({
    ...node,
    text: 'Surat Masuk Terbaru',
  }));
  assert.equal(findNodeById(updated, 'title-text')?.text, 'Surat Masuk Terbaru');
  assert.equal(findNodeById(initial, 'title-text')?.text, 'Data Semua Surat Masuk');

  const recolored = updateNodeAttrs(updated, 'title-text', {
    fill: '#ffffff',
    'font-size': null,
  });
  assert.equal(findNodeById(recolored, 'title-text')?.attrs.fill, '#ffffff');
  assert.equal(findNodeById(recolored, 'title-text')?.attrs['font-size'], undefined);
});

test('effective visibility and lock propagate from parent group', () => {
  const initial = makeSampleLayers();
  const hidden = updateNode(initial, 'bg-group', (n) => ({ ...n, visible: false }));
  assert.equal(isEffectivelyVisible(hidden, 'bg-rect'), false);
  assert.equal(isEffectivelyVisible(hidden, 'title-text'), true);

  const locked = updateNode(hidden, 'title-group', (n) => ({ ...n, locked: true }));
  assert.equal(isEffectivelyLocked(locked, 'title-text'), true);
  assert.equal(isEffectivelyLocked(locked, 'badge-rect'), false);
});

test('reorders layers in SVG paint order (up brings forward)', () => {
  const initial = makeSampleLayers();
  const movedUp = moveNodeStep(initial, 'bg-group', 'up');
  assert.deepEqual(
    movedUp.map((n) => n.id),
    ['title-group', 'bg-group', 'badge-rect']
  );

  const movedFront = moveNodeStep(initial, 'bg-group', 'front');
  assert.deepEqual(
    movedFront.map((n) => n.id),
    ['title-group', 'badge-rect', 'bg-group']
  );

  const movedBack = moveNodeStep(movedFront, 'bg-group', 'back');
  assert.deepEqual(
    movedBack.map((n) => n.id),
    ['bg-group', 'title-group', 'badge-rect']
  );
});

test('reparentOrReorderNode prevents circular drop and supports nesting', () => {
  const initial = makeSampleLayers();
  // Dropping parent into its own child must be a no-op
  const circular = reparentOrReorderNode(initial, 'bg-group', 'bg-rect', 'before');
  assert.deepEqual(circular, initial);

  // Move badge-rect inside title-group
  const nested = reparentOrReorderNode(initial, 'badge-rect', 'title-group', 'inside');
  assert.equal(nested.length, 2);
  assert.deepEqual(
    findNodeById(nested, 'title-group')?.children?.map((c) => c.id),
    ['title-text', 'badge-rect']
  );
});

test('duplicateNode clones deeply with fresh IDs and deleteNode removes cleanly', () => {
  const initial = makeSampleLayers();
  let seq = 0;
  const { layers, newId } = duplicateNode(initial, 'badge-rect', (p) => `${p}-copy-${++seq}`);
  assert.equal(newId, 'rect-copy-1');
  assert.equal(layers.length, 4);
  assert.equal(findNodeById(layers, 'rect-copy-1')?.attrs.x, '26');
  assert.equal(findNodeById(layers, 'rect-copy-1')?.name, 'Accent Button Copy');

  const removed = deleteNode(layers, 'rect-copy-1');
  assert.equal(removed.length, 3);
  assert.equal(findNodeById(removed, 'rect-copy-1'), null);
});

test('transform parsing, formatting, and translating nodes', () => {
  assert.deepEqual(parseTranslate('translate(12, -8.5) rotate(15 50 60)'), {
    tx: 12,
    ty: -8.5,
    rotate: 15,
    cx: 50,
    cy: 60,
  });
  assert.equal(formatTranslate(10, 20, 45, 50, 50), 'translate(10, 20) rotate(45 50 50)');

  const rect = makeSampleLayers()[2];
  const movedRect = translateNodeBy(rect, 15, -5);
  assert.equal(movedRect.attrs.x, '25');
  assert.equal(movedRect.attrs.y, '5');

  const group = makeSampleLayers()[0];
  const movedGroup = translateNodeBy(group, 30, 40);
  assert.equal(movedGroup.attrs.transform, 'translate(30, 40)');
});

test('color normalization, palette collection, and global replacement', () => {
  assert.equal(normalizeHex('#abc'), '#aabbcc');
  assert.equal(normalizeHex('#2A3037'), '#2a3037');
  assert.equal(normalizeHex('rgb(30, 58, 95)'), '#1e3a5f');
  assert.equal(normalizeHex('none'), null);

  const layers = makeSampleLayers();
  const palette = collectDocumentColors(layers);
  assert.equal(palette[0].hex, '#e5d067');
  assert.equal(palette[0].count, 2);

  const recolored = replaceColorInLayers(layers, '#e5d067', '#5ea882');
  assert.equal(findNodeById(recolored, 'title-text')?.attrs.fill, '#5ea882');
  assert.equal(findNodeById(recolored, 'badge-rect')?.attrs.fill, '#5ea882');
});

test('counts nodes and serializes valid escaped SVG document', () => {
  const doc: SvgDocument = {
    title: 'Test & <Export>',
    width: 1520,
    height: 900,
    background: '#2a3037',
    layers: makeSampleLayers(),
  };

  assert.deepEqual(countNodes(doc.layers), {
    groups: 2,
    shapes: 2,
    texts: 1,
    total: 5,
  });

  const hiddenLayers = updateNode(doc.layers, 'badge-rect', (n) => ({ ...n, visible: false }));
  const fullSvg = serializeSvgDocument({ ...doc, layers: hiddenLayers });
  assert.match(fullSvg, /viewBox="0 0 1520 900"/);
  assert.match(fullSvg, /<title>Test &amp; &lt;Export&gt;<\/title>/);
  assert.match(fullSvg, /display="none"/);

  const exportOnlyVisible = serializeSvgDocument(
    { ...doc, layers: hiddenLayers },
    { omitHidden: true }
  );
  assert.doesNotMatch(exportOnlyVisible, /id="badge-rect"/);
});
