import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  OrderDirection,
  ReferenceOverlayState,
  SvgDocument,
  SvgNode,
} from '../types/svg';
import {
  collectDocumentColors,
  countNodes,
  findNodeById,
  formatTranslate,
  normalizeHex,
  parseTranslate,
  serializeSingleNode,
  serializeSvgDocument,
} from '../utils/svgEngine';
import { parseSvgNodeFragment, parseSvgStringToDocument } from '../utils/svgDom';

interface InspectorPanelProps {
  doc: SvgDocument;
  selectedId: string | null;
  reference: ReferenceOverlayState;
  onUpdateNodeMeta: (id: string, patch: Partial<Pick<SvgNode, 'name' | 'visible' | 'locked' | 'text'>>) => void;
  onUpdateNodeAttrs: (id: string, patch: Record<string, string | null>) => void;
  onReorderStep: (id: string, dir: OrderDirection) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdateDocMeta: (patch: Partial<Pick<SvgDocument, 'title' | 'width' | 'height' | 'background'>>) => void;
  onReferenceChange: (patch: Partial<ReferenceOverlayState>) => void;
  onReplaceGlobalColor: (fromHex: string, toHex: string) => void;
  onReplaceNodeFromSvg: (id: string, nextNode: SvgNode) => void;
  onReplaceDocument: (nextDoc: SvgDocument) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  selectedId,
  reference,
  onUpdateNodeMeta,
  onUpdateNodeAttrs,
  onReorderStep,
  onDuplicate,
  onDelete,
  onUpdateDocMeta,
  onReferenceChange,
  onReplaceGlobalColor,
  onReplaceNodeFromSvg,
  onReplaceDocument,
}) => {
  const [tab, setTab] = useState<'design' | 'code'>('design');
  const [codeDraft, setCodeDraft] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedNode = useMemo(
    () => (selectedId ? findNodeById(doc.layers, selectedId) : null),
    [doc.layers, selectedId]
  );

  const palette = useMemo(() => collectDocumentColors(doc.layers), [doc.layers]);
  const stats = useMemo(() => countNodes(doc.layers), [doc.layers]);

  const liveCode = useMemo(() => {
    if (selectedNode) return serializeSingleNode(selectedNode, 0, false);
    return serializeSvgDocument(doc);
  }, [doc, selectedNode]);

  useEffect(() => {
    setCodeDraft(liveCode);
    setCodeError(null);
  }, [liveCode, tab]);

  const handleApplyCode = () => {
    if (selectedNode) {
      const { node, error } = parseSvgNodeFragment(codeDraft);
      if (error || !node) {
        setCodeError(error ?? 'Could not parse element markup.');
        return;
      }
      onReplaceNodeFromSvg(selectedNode.id, { ...node, id: selectedNode.id });
      setCodeError(null);
    } else {
      const { doc: nextDoc, error } = parseSvgStringToDocument(codeDraft, doc.title);
      if (error || !nextDoc) {
        setCodeError(error ?? 'Could not parse SVG document.');
        return;
      }
      onReplaceDocument(nextDoc);
      setCodeError(null);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCodeError('Clipboard permission denied.');
    }
  };

  const renderColorRow = (
    label: string,
    attr: 'fill' | 'stroke',
    defaultHex: string
  ) => {
    if (!selectedNode) return null;
    const raw = selectedNode.attrs[attr] ?? (attr === 'fill' ? defaultHex : 'none');
    const isNone = !raw || raw === 'none' || raw === 'transparent';
    const pickerHex = normalizeHex(raw) ?? defaultHex;

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-[#9aa3b2]">{label}</span>
          <button
            type="button"
            onClick={() =>
              onUpdateNodeAttrs(selectedNode.id, { [attr]: isNone ? defaultHex : 'none' })
            }
            className="text-[11px] text-[#7f8897] transition-colors hover:text-white"
          >
            {isNone ? 'Add' : 'Remove'}
          </button>
        </div>
        {!isNone && (
          <div className="flex items-center gap-2">
            <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-[#343c4a]">
              <input
                type="color"
                value={pickerHex}
                onChange={(e) =>
                  onUpdateNodeAttrs(selectedNode.id, { [attr]: e.target.value })
                }
                aria-label={`${label} color picker`}
                className="h-10 w-10 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
            <input
              type="text"
              value={raw}
              onChange={(e) =>
                onUpdateNodeAttrs(selectedNode.id, { [attr]: e.target.value })
              }
              aria-label={`${label} color hex`}
              className="h-7 min-w-0 flex-1 rounded border border-[#2a303b] bg-[#101318] px-2 font-mono text-xs text-white focus:border-[#3b82f6] focus:outline-none"
            />
          </div>
        )}
      </div>
    );
  };

  const renderNumberInput = (
    label: string,
    value: string,
    onChange: (val: string) => void,
    step = '1'
  ) => (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] text-[#7f8897]">{label}</span>
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-full rounded border border-[#2a303b] bg-[#101318] px-2 font-mono text-xs text-white tabular-nums focus:border-[#3b82f6] focus:outline-none"
      />
    </label>
  );

  const parsedTransform = selectedNode ? parseTranslate(selectedNode.attrs.transform) : null;
  const opacityVal = selectedNode ? parseFloat(selectedNode.attrs.opacity ?? '1') : 1;

  return (
    <aside
      aria-label="Inspector"
      className="flex h-full w-68 shrink-0 flex-col border-l border-[#252a33] bg-[#161920] sm:w-[284px]"
    >
      {/* Tabs */}
      <div className="flex h-10 shrink-0 items-center border-b border-[#252a33] px-2">
        <button
          type="button"
          onClick={() => setTab('design')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
            tab === 'design'
              ? 'bg-[#222731] text-white'
              : 'text-[#8892a2] hover:text-white'
          }`}
        >
          Design
        </button>
        <button
          type="button"
          onClick={() => setTab('code')}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
            tab === 'code'
              ? 'bg-[#222731] text-white'
              : 'text-[#8892a2] hover:text-white'
          }`}
        >
          SVG Code
        </button>
      </div>

      {tab === 'code' ? (
        <div className="flex flex-1 flex-col overflow-hidden p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#9aa3b2]">
              {selectedNode ? `Selected <${selectedNode.tag}>` : 'Full document'}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#9aa3b2] hover:bg-[#222731] hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-[#4ade80]" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <textarea
            value={codeDraft}
            onChange={(e) => setCodeDraft(e.target.value)}
            spellCheck={false}
            aria-label="Editable SVG source code"
            className="flex-1 resize-none rounded-md border border-[#2a303b] bg-[#0d1015] p-2.5 font-mono text-[11px] leading-relaxed text-[#c9d4e4] focus:border-[#3b82f6] focus:outline-none"
          />
          {codeError && (
            <p role="alert" className="mt-2 text-[11px] text-[#f87171]">
              {codeError}
            </p>
          )}
          <button
            type="button"
            onClick={handleApplyCode}
            className="mt-2.5 h-8 w-full rounded-md bg-[#3b82f6] text-xs font-semibold text-white transition-colors hover:bg-[#2563eb]"
          >
            Apply SVG Changes
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {selectedNode ? (
            <>
              {/* Identity & Quick Controls */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#60a5fa]">
                    &lt;{selectedNode.tag}&gt;
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNodeMeta(selectedNode.id, { visible: !selectedNode.visible })
                      }
                      aria-label={selectedNode.visible ? 'Hide selected layer' : 'Show selected layer'}
                      className="flex h-6 w-6 items-center justify-center rounded text-[#9aa3b2] hover:bg-[#222731] hover:text-white"
                    >
                      {selectedNode.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-[#f87171]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNodeMeta(selectedNode.id, { locked: !selectedNode.locked })
                      }
                      aria-label={selectedNode.locked ? 'Unlock selected layer' : 'Lock selected layer'}
                      className="flex h-6 w-6 items-center justify-center rounded text-[#9aa3b2] hover:bg-[#222731] hover:text-white"
                    >
                      {selectedNode.locked ? <Lock className="h-3.5 w-3.5 text-[#e5cf62]" /> : <Unlock className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={selectedNode.name}
                  onChange={(e) => onUpdateNodeMeta(selectedNode.id, { name: e.target.value })}
                  aria-label="Selected layer name"
                  className="h-8 w-full rounded-md border border-[#2a303b] bg-[#101318] px-2.5 text-xs font-medium text-white focus:border-[#3b82f6] focus:outline-none"
                />

                {/* Layer Ordering */}
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { dir: 'front', label: 'Front', icon: ArrowUpToLine },
                      { dir: 'up', label: 'Forward', icon: ArrowUp },
                      { dir: 'down', label: 'Backward', icon: ArrowDown },
                      { dir: 'back', label: 'Back', icon: ArrowDownToLine },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.dir}
                        type="button"
                        onClick={() => onReorderStep(selectedNode.id, item.dir)}
                        aria-label={`Move layer ${item.label}`}
                        title={item.label}
                        className="flex h-7 items-center justify-center rounded border border-[#2a303b] bg-[#1b2029] text-[#a9b3c4] transition-colors hover:border-[#3c4658] hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              </section>

              <hr className="border-[#252a33]" />

              {/* Live Text Copy Editor */}
              {selectedNode.tag === 'text' && (
                <>
                  <section className="space-y-2.5">
                    <h3 className="text-[11px] font-semibold text-white">Typography</h3>
                    <textarea
                      rows={3}
                      value={selectedNode.text ?? ''}
                      onChange={(e) =>
                        onUpdateNodeMeta(selectedNode.id, { text: e.target.value })
                      }
                      aria-label="Text content"
                      className="w-full resize-y rounded-md border border-[#2a303b] bg-[#101318] p-2 text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {renderNumberInput(
                        'Size',
                        selectedNode.attrs['font-size'] ?? '12',
                        (v) => onUpdateNodeAttrs(selectedNode.id, { 'font-size': v })
                      )}
                      <label className="flex flex-col gap-1">
                        <span className="text-[10px] text-[#7f8897]">Weight</span>
                        <select
                          value={selectedNode.attrs['font-weight'] ?? '400'}
                          onChange={(e) =>
                            onUpdateNodeAttrs(selectedNode.id, { 'font-weight': e.target.value })
                          }
                          aria-label="Font weight"
                          className="h-7 rounded border border-[#2a303b] bg-[#101318] px-1.5 text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                        >
                          <option value="400">Regular</option>
                          <option value="500">Medium</option>
                          <option value="600">SemiBold</option>
                          <option value="700">Bold</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[#7f8897]">Anchor</span>
                      <div className="flex items-center gap-1 rounded bg-[#101318] p-0.5">
                        {(
                          [
                            { val: 'start', label: 'Align left', icon: AlignLeft },
                            { val: 'middle', label: 'Align center', icon: AlignCenter },
                            { val: 'end', label: 'Align right', icon: AlignRight },
                          ] as const
                        ).map((a) => {
                          const Icon = a.icon;
                          const active = (selectedNode.attrs['text-anchor'] ?? 'start') === a.val;
                          return (
                            <button
                              key={a.val}
                              type="button"
                              aria-label={a.label}
                              onClick={() =>
                                onUpdateNodeAttrs(selectedNode.id, { 'text-anchor': a.val })
                              }
                              className={`flex h-6 w-7 items-center justify-center rounded transition-colors ${
                                active
                                  ? 'bg-[#2a3140] text-white'
                                  : 'text-[#7f8897] hover:text-white'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                  <hr className="border-[#252a33]" />
                </>
              )}

              {/* Geometry / Transform */}
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-semibold text-white">Layout &amp; Transform</h3>
                {selectedNode.tag === 'rect' && (
                  <div className="grid grid-cols-2 gap-2">
                    {renderNumberInput('X', selectedNode.attrs.x ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { x: v })
                    )}
                    {renderNumberInput('Y', selectedNode.attrs.y ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { y: v })
                    )}
                    {renderNumberInput('Width', selectedNode.attrs.width ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { width: v })
                    )}
                    {renderNumberInput('Height', selectedNode.attrs.height ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { height: v })
                    )}
                    {renderNumberInput('Radius', selectedNode.attrs.rx ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { rx: v })
                    )}
                  </div>
                )}

                {selectedNode.tag === 'text' && (
                  <div className="grid grid-cols-2 gap-2">
                    {renderNumberInput('X', selectedNode.attrs.x ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { x: v })
                    )}
                    {renderNumberInput('Y', selectedNode.attrs.y ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { y: v })
                    )}
                  </div>
                )}

                {selectedNode.tag === 'circle' && (
                  <div className="grid grid-cols-2 gap-2">
                    {renderNumberInput('Center X', selectedNode.attrs.cx ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { cx: v })
                    )}
                    {renderNumberInput('Center Y', selectedNode.attrs.cy ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { cy: v })
                    )}
                    {renderNumberInput('Radius', selectedNode.attrs.r ?? '10', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { r: v })
                    )}
                  </div>
                )}

                {selectedNode.tag === 'ellipse' && (
                  <div className="grid grid-cols-2 gap-2">
                    {renderNumberInput('Center X', selectedNode.attrs.cx ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { cx: v })
                    )}
                    {renderNumberInput('Center Y', selectedNode.attrs.cy ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { cy: v })
                    )}
                    {renderNumberInput('Radius X', selectedNode.attrs.rx ?? '10', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { rx: v })
                    )}
                    {renderNumberInput('Radius Y', selectedNode.attrs.ry ?? '10', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { ry: v })
                    )}
                  </div>
                )}

                {selectedNode.tag === 'line' && (
                  <div className="grid grid-cols-2 gap-2">
                    {renderNumberInput('X1', selectedNode.attrs.x1 ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { x1: v })
                    )}
                    {renderNumberInput('Y1', selectedNode.attrs.y1 ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { y1: v })
                    )}
                    {renderNumberInput('X2', selectedNode.attrs.x2 ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { x2: v })
                    )}
                    {renderNumberInput('Y2', selectedNode.attrs.y2 ?? '0', (v) =>
                      onUpdateNodeAttrs(selectedNode.id, { y2: v })
                    )}
                  </div>
                )}

                {parsedTransform && (selectedNode.tag === 'g' || selectedNode.tag === 'path' || selectedNode.tag === 'polygon') && (
                  <div className="grid grid-cols-3 gap-2">
                    {renderNumberInput('Offset X', String(parsedTransform.tx), (v) =>
                      onUpdateNodeAttrs(selectedNode.id, {
                        transform:
                          formatTranslate(
                            parseFloat(v) || 0,
                            parsedTransform.ty,
                            parsedTransform.rotate,
                            parsedTransform.cx,
                            parsedTransform.cy
                          ) || null,
                      })
                    )}
                    {renderNumberInput('Offset Y', String(parsedTransform.ty), (v) =>
                      onUpdateNodeAttrs(selectedNode.id, {
                        transform:
                          formatTranslate(
                            parsedTransform.tx,
                            parseFloat(v) || 0,
                            parsedTransform.rotate,
                            parsedTransform.cx,
                            parsedTransform.cy
                          ) || null,
                      })
                    )}
                    {renderNumberInput('Rotate°', String(parsedTransform.rotate), (v) =>
                      onUpdateNodeAttrs(selectedNode.id, {
                        transform:
                          formatTranslate(
                            parsedTransform.tx,
                            parsedTransform.ty,
                            parseFloat(v) || 0,
                            parsedTransform.cx,
                            parsedTransform.cy
                          ) || null,
                      })
                    )}
                  </div>
                )}

                {/* Opacity Slider */}
                <label className="flex flex-col gap-1 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9aa3b2]">Opacity</span>
                    <span className="font-mono text-[#d5dce6] tabular-nums">
                      {Math.round(opacityVal * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={Number.isFinite(opacityVal) ? opacityVal : 1}
                    onChange={(e) =>
                      onUpdateNodeAttrs(selectedNode.id, { opacity: e.target.value })
                    }
                    className="h-1 w-full accent-[#3b82f6]"
                  />
                </label>
              </section>

              <hr className="border-[#252a33]" />

              {/* Fill & Stroke */}
              {selectedNode.tag !== 'g' && (
                <>
                  <section className="space-y-3">
                    <h3 className="text-[11px] font-semibold text-white">Appearance</h3>
                    {renderColorRow('Fill', 'fill', '#e7cf64')}
                    {renderColorRow('Stroke', 'stroke', '#5b636c')}
                    {selectedNode.attrs.stroke && selectedNode.attrs.stroke !== 'none' && (
                      <div className="grid grid-cols-2 gap-2">
                        {renderNumberInput(
                          'Stroke Width',
                          selectedNode.attrs['stroke-width'] ?? '1',
                          (v) => onUpdateNodeAttrs(selectedNode.id, { 'stroke-width': v }),
                          '0.5'
                        )}
                        <label className="flex flex-col gap-1">
                          <span className="text-[10px] text-[#7f8897]">Dash</span>
                          <select
                            value={selectedNode.attrs['stroke-dasharray'] ?? ''}
                            onChange={(e) =>
                              onUpdateNodeAttrs(selectedNode.id, {
                                'stroke-dasharray': e.target.value || null,
                              })
                            }
                            aria-label="Stroke dash style"
                            className="h-7 rounded border border-[#2a303b] bg-[#101318] px-1.5 text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                          >
                            <option value="">Solid</option>
                            <option value="6 4">Dashed</option>
                            <option value="2 3">Dotted</option>
                          </select>
                        </label>
                      </div>
                    )}
                  </section>
                  <hr className="border-[#252a33]" />
                </>
              )}

              {/* Quick Layer Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicate(selectedNode.id)}
                  className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#2d333f] text-xs font-medium text-[#c8d0dc] transition-colors hover:border-[#3e4656] hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(selectedNode.id)}
                  className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#47252b] text-xs font-medium text-[#fca5a5] transition-colors hover:bg-[#3b1d22]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </>
          ) : (
            /* Empty Selection: Document & Reference Settings */
            <>
              <section className="space-y-2.5">
                <h3 className="text-[11px] font-semibold text-white">Artboard</h3>
                <div className="flex items-center gap-2 text-xs text-[#8892a2]">
                  <span>{stats.groups} groups</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.shapes} shapes</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.texts} texts</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {renderNumberInput('Width', String(doc.width), (v) =>
                    onUpdateDocMeta({ width: Math.max(100, parseInt(v, 10) || 1520) })
                  )}
                  {renderNumberInput('Height', String(doc.height), (v) =>
                    onUpdateDocMeta({ height: Math.max(100, parseInt(v, 10) || 900) })
                  )}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#9aa3b2]">Background</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocMeta({
                        background: doc.background === 'transparent' ? '#2a3037' : 'transparent',
                      })
                    }
                    className="text-[11px] text-[#7f8897] hover:text-white"
                  >
                    {doc.background === 'transparent' ? 'Make Solid' : 'Transparent'}
                  </button>
                </div>
                {doc.background !== 'transparent' && (
                  <div className="flex items-center gap-2">
                    <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-[#343c4a]">
                      <input
                        type="color"
                        value={normalizeHex(doc.background) ?? '#2a3037'}
                        onChange={(e) => onUpdateDocMeta({ background: e.target.value })}
                        aria-label="Artboard background color picker"
                        className="h-10 w-10 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                    <input
                      type="text"
                      value={doc.background}
                      onChange={(e) => onUpdateDocMeta({ background: e.target.value })}
                      aria-label="Artboard background hex"
                      className="h-7 min-w-0 flex-1 rounded border border-[#2a303b] bg-[#101318] px-2 font-mono text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                )}
              </section>

              <hr className="border-[#252a33]" />

              {/* Reference Screenshot Overlay Controls */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold text-white">Reference Overlay</h3>
                  <button
                    type="button"
                    onClick={() => onReferenceChange({ enabled: !reference.enabled })}
                    aria-pressed={reference.enabled}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      reference.enabled
                        ? 'bg-[#3b82f6]/20 text-[#93c5fd]'
                        : 'bg-[#222731] text-[#8892a2] hover:text-white'
                    }`}
                  >
                    {reference.enabled ? 'On' : 'Off'}
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-[#7f8897]">
                  Compare your editable vector layers against the original attached screenshot.
                </p>
                {reference.enabled && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-1 rounded-md bg-[#101318] p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onReferenceChange({ splitCompare: false, position: 'front' })
                        }
                        className={`rounded py-1 text-[11px] font-medium ${
                          !reference.splitCompare && reference.position === 'front'
                            ? 'bg-[#222937] text-white'
                            : 'text-[#8892a2] hover:text-white'
                        }`}
                      >
                        Onion Skin
                      </button>
                      <button
                        type="button"
                        onClick={() => onReferenceChange({ splitCompare: true })}
                        className={`rounded py-1 text-[11px] font-medium ${
                          reference.splitCompare
                            ? 'bg-[#222937] text-white'
                            : 'text-[#8892a2] hover:text-white'
                        }`}
                      >
                        Split Wipe
                      </button>
                    </div>
                    {!reference.splitCompare && (
                      <>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#9aa3b2]">Overlay Opacity</span>
                          <span className="font-mono text-[#d5dce6] tabular-nums">
                            {Math.round(reference.opacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={reference.opacity}
                          onChange={(e) =>
                            onReferenceChange({ opacity: parseFloat(e.target.value) })
                          }
                          aria-label="Inspector reference opacity"
                          className="h-1 w-full accent-[#3b82f6]"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReferenceChange({ position: 'behind' })}
                            className={`h-7 rounded border text-[11px] ${
                              reference.position === 'behind'
                                ? 'border-[#3b82f6]/60 bg-[#3b82f6]/15 text-[#93c5fd]'
                                : 'border-[#2a303b] text-[#9aa3b2] hover:text-white'
                            }`}
                          >
                            Behind
                          </button>
                          <button
                            type="button"
                            onClick={() => onReferenceChange({ position: 'front' })}
                            className={`h-7 rounded border text-[11px] ${
                              reference.position === 'front'
                                ? 'border-[#3b82f6]/60 bg-[#3b82f6]/15 text-[#93c5fd]'
                                : 'border-[#2a303b] text-[#9aa3b2] hover:text-white'
                            }`}
                          >
                            In Front
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </section>

              <hr className="border-[#252a33]" />

              {/* Global Document Palette */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold text-white">Document Colors</h3>
                  <span className="text-[10px] text-[#7f8897]">Recolor globally</span>
                </div>
                <div className="space-y-1.5">
                  {palette.slice(0, 10).map((swatch) => (
                    <div key={swatch.hex} className="flex items-center gap-2">
                      <label className="relative flex h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded border border-[#343c4a]">
                        <input
                          type="color"
                          value={swatch.hex}
                          onChange={(e) => onReplaceGlobalColor(swatch.hex, e.target.value)}
                          aria-label={`Replace global color ${swatch.hex}`}
                          className="h-9 w-9 cursor-pointer border-0 bg-transparent p-0"
                        />
                      </label>
                      <span className="flex-1 font-mono text-[11px] text-[#c8d0dc]">
                        {swatch.hex}
                      </span>
                      <span className="font-mono text-[10px] text-[#7f8897] tabular-nums">
                        ×{swatch.count}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
