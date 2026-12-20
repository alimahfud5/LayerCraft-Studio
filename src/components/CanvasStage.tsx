import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Eye, Grid, Maximize2, Minus, Plus, Ruler } from 'lucide-react';
import type {
  EditorTool,
  ReferenceOverlayState,
  SvgDocument,
  SvgNode,
} from '../types/svg';
import { REFERENCE_SCREENSHOT_URL } from '../data/suratMasukDocument';
import {
  createNodeId,
  findNodeById,
  isEffectivelyLocked,
  isEffectivelyVisible,
} from '../utils/svgEngine';

interface CanvasStageProps {
  doc: SvgDocument;
  selectedId: string | null;
  activeTool: EditorTool;
  zoom: number;
  pan: { x: number; y: number };
  showGrid: boolean;
  showRulers: boolean;
  reference: ReferenceOverlayState;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onFitView: (stageWidth: number, stageHeight: number) => void;
  onToggleGrid: () => void;
  onToggleRulers: () => void;
  onReferenceChange: (patch: Partial<ReferenceOverlayState>) => void;
  onSelect: (id: string | null) => void;
  onMovePreview: (id: string, dx: number, dy: number) => void;
  onResizePreview: (id: string, attrs: Record<string, string>) => void;
  onCommitTransform: (snapshotBeforeDrag: SvgDocument) => void;
  onCreateShape: (node: SvgNode) => void;
}

interface SelectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function attrsToReactProps(attrs: Record<string, string>): Record<string, string | number> {
  const map: Record<string, string> = {
    'stroke-width': 'strokeWidth',
    'stroke-dasharray': 'strokeDasharray',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
    'stroke-opacity': 'strokeOpacity',
    'fill-opacity': 'fillOpacity',
    'fill-rule': 'fillRule',
    'clip-rule': 'clipRule',
    'font-size': 'fontSize',
    'font-weight': 'fontWeight',
    'font-family': 'fontFamily',
    'font-style': 'fontStyle',
    'text-anchor': 'textAnchor',
    'dominant-baseline': 'dominantBaseline',
    'letter-spacing': 'letterSpacing',
    'pointer-events': 'pointerEvents',
    'vector-effect': 'vectorEffect',
  };

  const out: Record<string, string | number> = {};
  for (const [key, val] of Object.entries(attrs)) {
    if (key === 'style' || key.startsWith('on')) continue;
    const reactKey = map[key] ?? key;
    out[reactKey] = val;
  }
  return out;
}

function getSvgBoxInRoot(
  svgRoot: SVGSVGElement,
  el: SVGGraphicsElement
): SelectionBox | null {
  try {
    const bbox = el.getBBox();
    const elCtm = el.getCTM();
    const rootCtm = svgRoot.getCTM();
    if (!elCtm || !rootCtm) {
      return { x: bbox.x, y: bbox.y, width: Math.max(4, bbox.width), height: Math.max(4, bbox.height) };
    }
    const matrix = rootCtm.inverse().multiply(elCtm);
    const corners = [
      new DOMPoint(bbox.x, bbox.y).matrixTransform(matrix),
      new DOMPoint(bbox.x + bbox.width, bbox.y).matrixTransform(matrix),
      new DOMPoint(bbox.x, bbox.y + bbox.height).matrixTransform(matrix),
      new DOMPoint(bbox.x + bbox.width, bbox.y + bbox.height).matrixTransform(matrix),
    ];
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return {
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
    };
  } catch {
    return null;
  }
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  doc,
  selectedId,
  activeTool,
  zoom,
  pan,
  showGrid,
  showRulers,
  reference,
  onZoomChange,
  onPanChange,
  onFitView,
  onToggleGrid,
  onToggleRulers,
  onReferenceChange,
  onSelect,
  onMovePreview,
  onResizePreview,
  onCommitTransform,
  onCreateShape,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const [drawDraft, setDrawDraft] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const dragStateRef = useRef<{
    mode: 'pan' | 'move' | 'resize' | 'draw' | 'split';
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    lastSvgX: number;
    lastSvgY: number;
    startSvgX: number;
    startSvgY: number;
    nodeId?: string;
    handle?: 'nw' | 'ne' | 'sw' | 'se';
    snapshot?: SvgDocument;
    initialAttrs?: Record<string, string>;
    moved: boolean;
  } | null>(null);

  // Measure selected element bounding box
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg || !selectedId || !isEffectivelyVisible(doc.layers, selectedId)) {
      setSelectionBox(null);
      return;
    }
    const target = svg.querySelector(`[data-node-id="${CSS.escape(selectedId)}"]`);
    if (target instanceof SVGGraphicsElement) {
      setSelectionBox(getSvgBoxInRoot(svg, target));
    } else {
      setSelectionBox(null);
    }
  }, [doc, selectedId, zoom]);

  // Initial fit on mount
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    onFitView(el.clientWidth, el.clientHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Spacebar temporary pan tool
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setSpacePressed(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * doc.width,
      y: ((clientY - rect.top) / rect.height) * doc.height,
    };
  }, [doc.width, doc.height]);

  const effectiveTool = spacePressed ? 'hand' : activeTool;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || effectiveTool === 'hand') {
      e.preventDefault();
      stageRef.current?.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        lastSvgX: 0,
        lastSvgY: 0,
        startSvgX: 0,
        startSvgY: 0,
        moved: false,
      };
      return;
    }

    const pt = clientToSvg(e.clientX, e.clientY);

    if (effectiveTool === 'text') {
      e.preventDefault();
      const newText: SvgNode = {
        id: createNodeId('text'),
        tag: 'text',
        name: 'Text Label',
        visible: true,
        locked: false,
        attrs: {
          x: String(Math.round(pt.x)),
          y: String(Math.round(pt.y)),
          fill: '#e7cf64',
          'font-size': '20',
          'font-weight': '600',
          'font-family': 'Plus Jakarta Sans, Arial, sans-serif',
        },
        text: 'Editable Label',
      };
      onCreateShape(newText);
      return;
    }

    if (effectiveTool === 'rect' || effectiveTool === 'ellipse' || effectiveTool === 'line') {
      e.preventDefault();
      stageRef.current?.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        mode: 'draw',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        lastSvgX: pt.x,
        lastSvgY: pt.y,
        startSvgX: pt.x,
        startSvgY: pt.y,
        moved: false,
      };
      setDrawDraft({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
      return;
    }

    // Clicked on empty background
    if (e.target === e.currentTarget || (e.target as Element).getAttribute('data-stage-bg') === 'true') {
      onSelect(null);
    }
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGElement>, nodeId: string) => {
    if (effectiveTool !== 'select' || e.button !== 0) return;
    e.stopPropagation();

    const locked = isEffectivelyLocked(doc.layers, nodeId);
    onSelect(nodeId);
    if (locked) return;

    const pt = clientToSvg(e.clientX, e.clientY);
    stageRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'move',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      lastSvgX: pt.x,
      lastSvgY: pt.y,
      startSvgX: pt.x,
      startSvgY: pt.y,
      nodeId,
      snapshot: doc,
      moved: false,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<SVGRectElement>,
    handle: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (!selectedId || isEffectivelyLocked(doc.layers, selectedId)) return;
    const node = findNodeById(doc.layers, selectedId);
    if (!node || !['rect', 'ellipse', 'circle'].includes(node.tag)) return;

    e.stopPropagation();
    const pt = clientToSvg(e.clientX, e.clientY);
    stageRef.current?.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode: 'resize',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      lastSvgX: pt.x,
      lastSvgY: pt.y,
      startSvgX: pt.x,
      startSvgY: pt.y,
      nodeId: selectedId,
      handle,
      snapshot: doc,
      initialAttrs: { ...node.attrs },
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      onPanChange({ x: drag.startPanX + dx, y: drag.startPanY + dy });
      return;
    }

    if (drag.mode === 'split') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const pct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
      onReferenceChange({ splitPercent: pct });
      return;
    }

    const pt = clientToSvg(e.clientX, e.clientY);

    if (drag.mode === 'draw') {
      drag.lastSvgX = pt.x;
      drag.lastSvgY = pt.y;
      drag.moved = true;
      setDrawDraft({
        startX: drag.startSvgX,
        startY: drag.startSvgY,
        curX: pt.x,
        curY: pt.y,
      });
      return;
    }

    if (drag.mode === 'move' && drag.nodeId) {
      const dx = pt.x - drag.lastSvgX;
      const dy = pt.y - drag.lastSvgY;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        drag.lastSvgX = pt.x;
        drag.lastSvgY = pt.y;
        drag.moved = true;
        onMovePreview(drag.nodeId, dx, dy);
      }
      return;
    }

    if (drag.mode === 'resize' && drag.nodeId && drag.initialAttrs && drag.handle) {
      const dx = pt.x - drag.startSvgX;
      const dy = pt.y - drag.startSvgY;
      const node = findNodeById(doc.layers, drag.nodeId);
      if (!node) return;
      drag.moved = true;

      if (node.tag === 'rect') {
        let x = parseFloat(drag.initialAttrs.x ?? '0');
        let y = parseFloat(drag.initialAttrs.y ?? '0');
        let w = parseFloat(drag.initialAttrs.width ?? '10');
        let h = parseFloat(drag.initialAttrs.height ?? '10');
        if (drag.handle.includes('e')) w = Math.max(8, w + dx);
        if (drag.handle.includes('s')) h = Math.max(8, h + dy);
        if (drag.handle.includes('w')) {
          const nw = Math.max(8, w - dx);
          x += w - nw;
          w = nw;
        }
        if (drag.handle.includes('n')) {
          const nh = Math.max(8, h - dy);
          y += h - nh;
          h = nh;
        }
        onResizePreview(drag.nodeId, {
          x: String(Math.round(x * 10) / 10),
          y: String(Math.round(y * 10) / 10),
          width: String(Math.round(w * 10) / 10),
          height: String(Math.round(h * 10) / 10),
        });
      } else if (node.tag === 'circle') {
        const baseR = parseFloat(drag.initialAttrs.r ?? '12');
        const delta = Math.max(dx, dy);
        onResizePreview(drag.nodeId, {
          r: String(Math.max(4, Math.round((baseR + delta) * 10) / 10)),
        });
      } else if (node.tag === 'ellipse') {
        const rx = parseFloat(drag.initialAttrs.rx ?? '20');
        const ry = parseFloat(drag.initialAttrs.ry ?? '12');
        onResizePreview(drag.nodeId, {
          rx: String(Math.max(4, Math.round((rx + dx * 0.5) * 10) / 10)),
          ry: String(Math.max(4, Math.round((ry + dy * 0.5) * 10) / 10)),
        });
      }
    }
  };

  const handlePointerUp = () => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (!drag) return;

    if ((drag.mode === 'move' || drag.mode === 'resize') && drag.moved && drag.snapshot) {
      onCommitTransform(drag.snapshot);
    }

    if (drag.mode === 'draw') {
      const x1 = drag.startSvgX;
      const y1 = drag.startSvgY;
      const x2 = drag.lastSvgX;
      const y2 = drag.lastSvgY;
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const width = Math.abs(x2 - x1);
      const height = Math.abs(y2 - y1);
      setDrawDraft(null);

      if (activeTool === 'rect') {
        onCreateShape({
          id: createNodeId('rect'),
          tag: 'rect',
          name: 'Rectangle',
          visible: true,
          locked: false,
          attrs: {
            x: String(Math.round(left)),
            y: String(Math.round(top)),
            width: String(Math.round(Math.max(48, width))),
            height: String(Math.round(Math.max(36, height))),
            rx: '6',
            fill: '#3b82f6',
            opacity: '0.85',
          },
        });
      } else if (activeTool === 'ellipse') {
        const rx = Math.round(Math.max(28, width / 2));
        const ry = Math.round(Math.max(28, height / 2));
        onCreateShape({
          id: createNodeId('ellipse'),
          tag: 'ellipse',
          name: 'Ellipse',
          visible: true,
          locked: false,
          attrs: {
            cx: String(Math.round(width > 8 ? left + width / 2 : x1)),
            cy: String(Math.round(height > 8 ? top + height / 2 : y1)),
            rx: String(rx),
            ry: String(ry),
            fill: '#5da683',
            opacity: '0.9',
          },
        });
      } else if (activeTool === 'line') {
        onCreateShape({
          id: createNodeId('line'),
          tag: 'line',
          name: 'Line',
          visible: true,
          locked: false,
          attrs: {
            x1: String(Math.round(x1)),
            y1: String(Math.round(y1)),
            x2: String(Math.round(width > 6 || height > 6 ? x2 : x1 + 140)),
            y2: String(Math.round(width > 6 || height > 6 ? y2 : y1)),
            stroke: '#e7cf64',
            'stroke-width': '3',
            'stroke-linecap': 'round',
          },
        });
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      onZoomChange(Math.max(0.15, Math.min(4, zoom * factor)));
    } else {
      onPanChange({ x: pan.x - e.deltaX, y: pan.y - e.deltaY });
    }
  };

  const renderNode = (node: SvgNode): React.ReactNode => {
    if (!node.visible) return null;
    const props = attrsToReactProps(node.attrs);
    const common = {
      id: node.id,
      'data-node-id': node.id,
      onPointerDown: (e: React.PointerEvent<SVGElement>) => handleNodePointerDown(e, node.id),
      style: {
        cursor:
          effectiveTool === 'hand'
            ? 'grab'
            : effectiveTool === 'select'
              ? isEffectivelyLocked(doc.layers, node.id)
                ? 'not-allowed'
                : 'move'
              : 'crosshair',
      },
    };

    switch (node.tag) {
      case 'g':
        return (
          <g key={node.id} {...props} {...common}>
            {(node.children ?? []).map(renderNode)}
          </g>
        );
      case 'rect':
        return <rect key={node.id} {...props} {...common} />;
      case 'circle':
        return <circle key={node.id} {...props} {...common} />;
      case 'ellipse':
        return <ellipse key={node.id} {...props} {...common} />;
      case 'line':
        return <line key={node.id} {...props} {...common} />;
      case 'path':
        return <path key={node.id} {...props} {...common} />;
      case 'polygon':
        return <polygon key={node.id} {...props} {...common} />;
      case 'polyline':
        return <polyline key={node.id} {...props} {...common} />;
      case 'text':
        return (
          <text key={node.id} {...props} {...common}>
            {node.text ?? ''}
          </text>
        );
      default:
        return null;
    }
  };

  const scaledW = doc.width * zoom;
  const scaledH = doc.height * zoom;
  const selectedNode = selectedId ? findNodeById(doc.layers, selectedId) : null;
  const canResizeSelected =
    selectedNode &&
    ['rect', 'circle', 'ellipse'].includes(selectedNode.tag) &&
    !isEffectivelyLocked(doc.layers, selectedNode.id);

  const handleSize = Math.max(5, 7 / zoom);
  const strokeW = Math.max(1, 1.5 / zoom);

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-[#0e1014]">
      <div
        ref={stageRef}
        data-testid="canvas-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`relative flex-1 overflow-hidden ${showGrid ? 'canvas-stage-dots' : 'bg-[#0e1014]'}`}
        style={{
          cursor:
            effectiveTool === 'hand'
              ? 'grab'
              : effectiveTool === 'select'
                ? 'default'
                : 'crosshair',
          touchAction: 'none',
        }}
      >
        {/* Optional Coordinate Rulers */}
        {showRulers && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-5 z-20 h-5 overflow-hidden border-b border-[#262c36] bg-[#14171c]/95 font-mono text-[9px] text-[#7a8494]"
            >
              {Array.from({ length: Math.ceil(doc.width / 200) + 1 }).map((_, idx) => {
                const coord = idx * 200;
                const left = pan.x + coord * zoom - 20;
                return (
                  <span
                    key={coord}
                    style={{ left: `${left}px` }}
                    className="absolute top-0 h-full border-l border-[#343c4a] pl-1 leading-5 tabular-nums"
                  >
                    {coord}
                  </span>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-5 bottom-0 left-0 z-20 w-7 overflow-hidden border-r border-[#262c36] bg-[#14171c]/95 font-mono text-[8px] text-[#7a8494]"
            >
              {Array.from({ length: Math.ceil(doc.height / 200) + 1 }).map((_, idx) => {
                const coord = idx * 200;
                const top = pan.y + coord * zoom - 20;
                return (
                  <span
                    key={coord}
                    style={{ top: `${top}px` }}
                    className="absolute left-0 w-full border-t border-[#343c4a] pt-0.5 text-center leading-none tabular-nums"
                  >
                    {coord}
                  </span>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 z-30 h-5 w-7 border-r border-b border-[#262c36] bg-[#14171c]"
            />
          </>
        )}

        {/* Transformed Artboard */}
        <div
          data-stage-bg="true"
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
            width: `${scaledW}px`,
            height: `${scaledH}px`,
          }}
        >
          <div className="artboard-checker relative h-full w-full shadow-[0_24px_70px_rgba(0,0,0,0.65)] ring-1 ring-white/10">
            {/* Reference PNG behind vector layers */}
            {reference.enabled && reference.position === 'behind' && (
              <img
                src={REFERENCE_SCREENSHOT_URL}
                alt="Original screenshot reference"
                draggable={false}
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
                style={{ opacity: reference.opacity }}
              />
            )}

            {/* Live Editable SVG Canvas */}
            <svg
              ref={svgRef}
              data-testid="svg-artboard"
              aria-label="Editable vector artboard"
              viewBox={`0 0 ${doc.width} ${doc.height}`}
              width={scaledW}
              height={scaledH}
              className="relative z-10 block h-full w-full"
            >
              {doc.background && doc.background !== 'transparent' && (
                <rect
                  data-stage-bg="true"
                  x={0}
                  y={0}
                  width={doc.width}
                  height={doc.height}
                  fill={doc.background}
                  onPointerDown={() => onSelect(null)}
                />
              )}

              {doc.layers.map(renderNode)}

              {/* Active Draw Draft Preview */}
              {drawDraft && activeTool === 'rect' && (
                <rect
                  x={Math.min(drawDraft.startX, drawDraft.curX)}
                  y={Math.min(drawDraft.startY, drawDraft.curY)}
                  width={Math.abs(drawDraft.curX - drawDraft.startX)}
                  height={Math.abs(drawDraft.curY - drawDraft.startY)}
                  fill="#3b82f6"
                  fillOpacity={0.2}
                  stroke="#60a5fa"
                  strokeWidth={strokeW}
                  strokeDasharray={`${4 / zoom} ${4 / zoom}`}
                  pointerEvents="none"
                />
              )}
              {drawDraft && activeTool === 'ellipse' && (
                <ellipse
                  cx={(drawDraft.startX + drawDraft.curX) / 2}
                  cy={(drawDraft.startY + drawDraft.curY) / 2}
                  rx={Math.abs(drawDraft.curX - drawDraft.startX) / 2}
                  ry={Math.abs(drawDraft.curY - drawDraft.startY) / 2}
                  fill="#5da683"
                  fillOpacity={0.2}
                  stroke="#6ee7b7"
                  strokeWidth={strokeW}
                  strokeDasharray={`${4 / zoom} ${4 / zoom}`}
                  pointerEvents="none"
                />
              )}
              {drawDraft && activeTool === 'line' && (
                <line
                  x1={drawDraft.startX}
                  y1={drawDraft.startY}
                  x2={drawDraft.curX}
                  y2={drawDraft.curY}
                  stroke="#e7cf64"
                  strokeWidth={Math.max(2, strokeW * 1.5)}
                  pointerEvents="none"
                />
              )}

              {/* Active Selection Bounding Box */}
              {selectionBox && (
                <g pointerEvents="none">
                  <rect
                    x={selectionBox.x - 1 / zoom}
                    y={selectionBox.y - 1 / zoom}
                    width={selectionBox.width + 2 / zoom}
                    height={selectionBox.height + 2 / zoom}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth={strokeW}
                  />
                  {canResizeSelected && (
                    <>
                      {(
                        [
                          { id: 'nw', x: selectionBox.x, y: selectionBox.y, cursor: 'nwse-resize' },
                          {
                            id: 'ne',
                            x: selectionBox.x + selectionBox.width,
                            y: selectionBox.y,
                            cursor: 'nesw-resize',
                          },
                          {
                            id: 'sw',
                            x: selectionBox.x,
                            y: selectionBox.y + selectionBox.height,
                            cursor: 'nesw-resize',
                          },
                          {
                            id: 'se',
                            x: selectionBox.x + selectionBox.width,
                            y: selectionBox.y + selectionBox.height,
                            cursor: 'nwse-resize',
                          },
                        ] as const
                      ).map((h) => (
                        <rect
                          key={h.id}
                          x={h.x - handleSize / 2}
                          y={h.y - handleSize / 2}
                          width={handleSize}
                          height={handleSize}
                          fill="#ffffff"
                          stroke="#3b82f6"
                          strokeWidth={strokeW}
                          pointerEvents="all"
                          style={{ cursor: h.cursor }}
                          onPointerDown={(e) => handleResizePointerDown(e, h.id)}
                        />
                      ))}
                    </>
                  )}
                </g>
              )}
            </svg>

            {/* Reference PNG overlaid in front or split-compare */}
            {reference.enabled && (reference.position === 'front' || reference.splitCompare) && (
              <div
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                style={
                  reference.splitCompare
                    ? { clipPath: `inset(0 ${100 - reference.splitPercent}% 0 0)` }
                    : undefined
                }
              >
                <img
                  src={REFERENCE_SCREENSHOT_URL}
                  alt="Original screenshot comparison overlay"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-full w-full select-none object-fill"
                  style={{ opacity: reference.splitCompare ? 1 : reference.opacity }}
                />
              </div>
            )}

            {/* Draggable Split Compare Handle */}
            {reference.enabled && reference.splitCompare && (
              <div
                role="slider"
                aria-label="Reference split compare slider"
                aria-valuemin={2}
                aria-valuemax={98}
                aria-valuenow={Math.round(reference.splitPercent)}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  stageRef.current?.setPointerCapture(e.pointerId);
                  dragStateRef.current = {
                    mode: 'split',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startPanX: pan.x,
                    startPanY: pan.y,
                    lastSvgX: 0,
                    lastSvgY: 0,
                    startSvgX: 0,
                    startSvgY: 0,
                    moved: false,
                  };
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') {
                    onReferenceChange({ splitPercent: Math.max(2, reference.splitPercent - 4) });
                  } else if (e.key === 'ArrowRight') {
                    onReferenceChange({ splitPercent: Math.min(98, reference.splitPercent + 4) });
                  }
                }}
                style={{ left: `${reference.splitPercent}%` }}
                className="absolute top-0 bottom-0 z-30 w-0.5 -translate-x-1/2 cursor-ew-resize bg-[#3b82f6]"
              >
                <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#3b82f6] bg-[#14171c] text-[10px] font-semibold text-white shadow-lg">
                  ↔
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quiet Bottom Stage Controls */}
      <div className="flex h-9 shrink-0 items-center justify-between border-t border-[#252a33] bg-[#14171c] px-3 text-xs text-[#9aa3b2]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.15, zoom / 1.15))}
            aria-label="Zoom out"
            className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#222731] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            data-testid="zoom-readout"
            className="w-11 text-center font-mono text-[11px] text-[#d5dce6] tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(4, zoom * 1.15))}
            aria-label="Zoom in"
            className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#222731] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const el = stageRef.current;
              if (el) onFitView(el.clientWidth, el.clientHeight);
            }}
            aria-label="Fit canvas to viewport"
            className="flex h-6 items-center gap-1 rounded px-2 text-[11px] hover:bg-[#222731] hover:text-white"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
        </div>

        {reference.enabled && !reference.splitCompare && (
          <div className="hidden items-center gap-2 sm:flex">
            <Eye className="h-3 w-3 text-[#60a5fa]" />
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={reference.opacity}
              onChange={(e) => onReferenceChange({ opacity: parseFloat(e.target.value) })}
              aria-label="Reference overlay opacity"
              className="h-1 w-24 accent-[#3b82f6]"
            />
            <span className="w-8 font-mono text-[11px] tabular-nums">
              {Math.round(reference.opacity * 100)}%
            </span>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleGrid}
            aria-label="Toggle canvas dot grid"
            aria-pressed={showGrid}
            className={`flex h-6 items-center gap-1 rounded px-2 text-[11px] transition-colors ${
              showGrid
                ? 'bg-[#222834] text-white'
                : 'text-[#8892a2] hover:bg-[#222731] hover:text-white'
            }`}
          >
            <Grid className="h-3 w-3" />
            <span className="hidden sm:inline">Grid</span>
          </button>
          <button
            type="button"
            onClick={onToggleRulers}
            aria-label="Toggle rulers"
            aria-pressed={showRulers}
            className={`flex h-6 items-center gap-1 rounded px-2 text-[11px] transition-colors ${
              showRulers
                ? 'bg-[#222834] text-white'
                : 'text-[#8892a2] hover:bg-[#222731] hover:text-white'
            }`}
          >
            <Ruler className="h-3 w-3" />
            <span className="hidden sm:inline">Rulers</span>
          </button>
        </div>
      </div>
    </main>
  );
};
