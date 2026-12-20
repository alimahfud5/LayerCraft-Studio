import React, { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ToolRail } from './components/ToolRail';
import { LayersPanel } from './components/LayersPanel';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal, ImportModal } from './components/Modals';
import { createSuratMasukDocument } from './data/suratMasukDocument';
import type {
  DropPosition,
  EditorTool,
  OrderDirection,
  ReferenceOverlayState,
  SvgDocument,
  SvgNode,
} from './types/svg';
import {
  createNodeId,
  deleteNode,
  duplicateNode,
  findNodeById,
  groupOrToggleAll,
  insertNode,
  moveNodeStep,
  reparentOrReorderNode,
  replaceColorInLayers,
  translateNodeBy,
  updateNode,
  updateNodeAttrs,
} from './utils/svgEngine';

const STORAGE_KEY = 'layercraft_surat_masuk_doc_v1';
const MAX_HISTORY = 40;

function loadInitialDocument(): SvgDocument {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SvgDocument;
      if (parsed && Array.isArray(parsed.layers) && parsed.width > 0 && parsed.height > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return createSuratMasukDocument();
}

export default function App() {
  const [doc, setDoc] = useState<SvgDocument>(loadInitialDocument);
  const [past, setPast] = useState<SvgDocument[]>([]);
  const [future, setFuture] = useState<SvgDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<EditorTool>('select');

  const [zoom, setZoom] = useState(0.54);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(false);

  const [reference, setReference] = useState<ReferenceOverlayState>({
    enabled: false,
    opacity: 0.45,
    position: 'front',
    splitCompare: false,
    splitPercent: 50,
  });

  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  // Persist document to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // Ignore quota errors
    }
  }, [doc]);

  const commitDoc = useCallback((updater: (prev: SvgDocument) => SvgDocument) => {
    setDoc((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [doc, ...f.slice(0, MAX_HISTORY - 1)]);
      setDoc(previous);
      return prevPast.slice(0, -1);
    });
  }, [doc]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), doc]);
      setDoc(next);
      return prevFuture.slice(1);
    });
  }, [doc]);

  const handleFitView = useCallback(
    (stageWidth: number, stageHeight: number) => {
      const pad = 48;
      const usableW = Math.max(120, stageWidth - pad);
      const usableH = Math.max(120, stageHeight - pad);
      const nextZoom = Math.max(
        0.15,
        Math.min(1.5, Math.min(usableW / doc.width, usableH / doc.height))
      );
      const scaledW = doc.width * nextZoom;
      const scaledH = doc.height * nextZoom;
      setZoom(nextZoom);
      setPan({
        x: Math.round((stageWidth - scaledW) / 2),
        y: Math.round((stageHeight - scaledH) / 2),
      });
    },
    [doc.width, doc.height]
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNode(prev.layers, id, (node) => ({ ...node, visible: !node.visible })),
      }));
    },
    [commitDoc]
  );

  const handleToggleLock = useCallback(
    (id: string) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNode(prev.layers, id, (node) => ({ ...node, locked: !node.locked })),
      }));
    },
    [commitDoc]
  );

  const handleToggleExpand = useCallback((id: string) => {
    setDoc((prev) => ({
      ...prev,
      layers: updateNode(prev.layers, id, (node) => ({
        ...node,
        expanded: !(node.expanded ?? false),
      })),
    }));
  }, []);

  const handleExpandAll = useCallback((expanded: boolean) => {
    setDoc((prev) => ({
      ...prev,
      layers: groupOrToggleAll(prev.layers, expanded),
    }));
  }, []);

  const handleRename = useCallback(
    (id: string, name: string) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNode(prev.layers, id, (node) => ({ ...node, name })),
      }));
    },
    [commitDoc]
  );

  const handleUpdateNodeMeta = useCallback(
    (id: string, patch: Partial<Pick<SvgNode, 'name' | 'visible' | 'locked' | 'text'>>) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNode(prev.layers, id, (node) => ({ ...node, ...patch })),
      }));
    },
    [commitDoc]
  );

  const handleUpdateNodeAttrs = useCallback(
    (id: string, patch: Record<string, string | null>) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNodeAttrs(prev.layers, id, patch),
      }));
    },
    [commitDoc]
  );

  const handleReorderStep = useCallback(
    (id: string, dir: OrderDirection) => {
      commitDoc((prev) => ({
        ...prev,
        layers: moveNodeStep(prev.layers, id, dir),
      }));
    },
    [commitDoc]
  );

  const handleDragReorder = useCallback(
    (dragId: string, targetId: string, pos: DropPosition) => {
      commitDoc((prev) => ({
        ...prev,
        layers: reparentOrReorderNode(prev.layers, dragId, targetId, pos),
      }));
    },
    [commitDoc]
  );

  const handleDuplicate = useCallback(
    (id: string) => {
      let createdId: string | null = null;
      commitDoc((prev) => {
        const res = duplicateNode(prev.layers, id);
        createdId = res.newId;
        if (!res.newId) return prev;
        return { ...prev, layers: res.layers };
      });
      if (createdId) {
        setSelectedId(createdId);
        flashNotice('Layer duplicated');
      }
    },
    [commitDoc, flashNotice]
  );

  const handleDelete = useCallback(
    (id: string) => {
      commitDoc((prev) => ({
        ...prev,
        layers: deleteNode(prev.layers, id),
      }));
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    [commitDoc]
  );

  const handleAddGroup = useCallback(() => {
    const newGroup: SvgNode = {
      id: createNodeId('group'),
      tag: 'g',
      name: 'New Group',
      visible: true,
      locked: false,
      expanded: true,
      attrs: {},
      children: [],
    };
    commitDoc((prev) => ({
      ...prev,
      layers: insertNode(prev.layers, newGroup),
    }));
    setSelectedId(newGroup.id);
    flashNotice('Added layer group');
  }, [commitDoc, flashNotice]);

  const handleCreateShape = useCallback(
    (node: SvgNode) => {
      commitDoc((prev) => {
        const selected = selectedId ? findNodeById(prev.layers, selectedId) : null;
        const parentId = selected?.tag === 'g' ? selected.id : null;
        return {
          ...prev,
          layers: insertNode(prev.layers, node, parentId),
        };
      });
      setSelectedId(node.id);
      setActiveTool('select');
    },
    [commitDoc, selectedId]
  );

  const handleMovePreview = useCallback((id: string, dx: number, dy: number) => {
    setDoc((prev) => ({
      ...prev,
      layers: updateNode(prev.layers, id, (node) => translateNodeBy(node, dx, dy)),
    }));
  }, []);

  const handleResizePreview = useCallback((id: string, attrs: Record<string, string>) => {
    setDoc((prev) => ({
      ...prev,
      layers: updateNodeAttrs(prev.layers, id, attrs),
    }));
  }, []);

  const handleCommitTransform = useCallback((snapshotBeforeDrag: SvgDocument) => {
    setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), snapshotBeforeDrag]);
    setFuture([]);
  }, []);

  const handleUpdateDocMeta = useCallback(
    (patch: Partial<Pick<SvgDocument, 'title' | 'width' | 'height' | 'background'>>) => {
      commitDoc((prev) => ({ ...prev, ...patch }));
    },
    [commitDoc]
  );

  const handleReplaceGlobalColor = useCallback(
    (fromHex: string, toHex: string) => {
      commitDoc((prev) => ({
        ...prev,
        layers: replaceColorInLayers(prev.layers, fromHex, toHex),
      }));
    },
    [commitDoc]
  );

  const handleReplaceNodeFromSvg = useCallback(
    (id: string, nextNode: SvgNode) => {
      commitDoc((prev) => ({
        ...prev,
        layers: updateNode(prev.layers, id, () => nextNode),
      }));
      flashNotice('Updated layer from SVG');
    },
    [commitDoc, flashNotice]
  );

  const handleReplaceDocument = useCallback(
    (nextDoc: SvgDocument) => {
      commitDoc(() => nextDoc);
      setSelectedId(null);
      flashNotice(`Loaded "${nextDoc.title}"`);
    },
    [commitDoc, flashNotice]
  );

  const handleResetDemo = useCallback(() => {
    const fresh = createSuratMasukDocument();
    commitDoc(() => fresh);
    setSelectedId(null);
    flashNotice('Reset to original screenshot layers');
  }, [commitDoc, flashNotice]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inField) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (inField || !selectedId) return;
        e.preventDefault();
        handleDuplicate(selectedId);
        return;
      }

      if (inField) return;

      if (e.key === 'Escape') {
        setSelectedId(null);
        setActiveTool('select');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDelete(selectedId);
      } else if (e.key.toLowerCase() === 'v') {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'h') {
        setActiveTool('hand');
      } else if (e.key.toLowerCase() === 'r') {
        setActiveTool('rect');
      } else if (e.key.toLowerCase() === 'o') {
        setActiveTool('ellipse');
      } else if (e.key.toLowerCase() === 'l') {
        setActiveTool('line');
      } else if (e.key.toLowerCase() === 't') {
        setActiveTool('text');
      } else if (e.key.toLowerCase() === 'g' && !e.metaKey && !e.ctrlKey) {
        handleAddGroup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDuplicate, handleDelete, handleAddGroup, selectedId]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0e1014] text-[#e6e9ef]">
      <TopBar
        docTitle={doc.title}
        onTitleChange={(title) => handleUpdateDocMeta({ title })}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        referenceEnabled={reference.enabled}
        onToggleReference={() =>
          setReference((r) => ({ ...r, enabled: !r.enabled }))
        }
        onOpenImport={() => setImportOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onResetDemo={handleResetDemo}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <ToolRail
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          onAddGroup={handleAddGroup}
        />

        {/* Desktop Left Layers Panel */}
        <div className="hidden h-full lg:flex">
          <LayersPanel
            layers={doc.layers}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggleVisibility={handleToggleVisibility}
            onToggleLock={handleToggleLock}
            onToggleExpand={handleToggleExpand}
            onExpandAll={handleExpandAll}
            onRename={handleRename}
            onReorderStep={handleReorderStep}
            onDragReorder={handleDragReorder}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onAddGroup={handleAddGroup}
          />
        </div>

        {/* Mobile Left Layers Drawer */}
        {leftOpen && (
          <div className="fixed inset-y-12 left-0 z-40 flex shadow-2xl lg:hidden">
            <LayersPanel
              layers={doc.layers}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedId(id);
                setLeftOpen(false);
              }}
              onToggleVisibility={handleToggleVisibility}
              onToggleLock={handleToggleLock}
              onToggleExpand={handleToggleExpand}
              onExpandAll={handleExpandAll}
              onRename={handleRename}
              onReorderStep={handleReorderStep}
              onDragReorder={handleDragReorder}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
              onAddGroup={handleAddGroup}
            />
          </div>
        )}

        <CanvasStage
          doc={doc}
          selectedId={selectedId}
          activeTool={activeTool}
          zoom={zoom}
          pan={pan}
          showGrid={showGrid}
          showRulers={showRulers}
          reference={reference}
          onZoomChange={setZoom}
          onPanChange={setPan}
          onFitView={handleFitView}
          onToggleGrid={() => setShowGrid((v) => !v)}
          onToggleRulers={() => setShowRulers((v) => !v)}
          onReferenceChange={(patch) => setReference((prev) => ({ ...prev, ...patch }))}
          onSelect={setSelectedId}
          onMovePreview={handleMovePreview}
          onResizePreview={handleResizePreview}
          onCommitTransform={handleCommitTransform}
          onCreateShape={handleCreateShape}
        />

        {/* Desktop Right Inspector Panel */}
        <div className="hidden h-full lg:flex">
          <InspectorPanel
            doc={doc}
            selectedId={selectedId}
            reference={reference}
            onUpdateNodeMeta={handleUpdateNodeMeta}
            onUpdateNodeAttrs={handleUpdateNodeAttrs}
            onReorderStep={handleReorderStep}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onUpdateDocMeta={handleUpdateDocMeta}
            onReferenceChange={(patch) => setReference((prev) => ({ ...prev, ...patch }))}
            onReplaceGlobalColor={handleReplaceGlobalColor}
            onReplaceNodeFromSvg={handleReplaceNodeFromSvg}
            onReplaceDocument={handleReplaceDocument}
          />
        </div>

        {/* Mobile Right Inspector Drawer */}
        {rightOpen && (
          <div className="fixed inset-y-12 right-0 z-40 flex shadow-2xl lg:hidden">
            <InspectorPanel
              doc={doc}
              selectedId={selectedId}
              reference={reference}
              onUpdateNodeMeta={handleUpdateNodeMeta}
              onUpdateNodeAttrs={handleUpdateNodeAttrs}
              onReorderStep={handleReorderStep}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
              onUpdateDocMeta={handleUpdateDocMeta}
              onReferenceChange={(patch) => setReference((prev) => ({ ...prev, ...patch }))}
              onReplaceGlobalColor={handleReplaceGlobalColor}
              onReplaceNodeFromSvg={handleReplaceNodeFromSvg}
              onReplaceDocument={handleReplaceDocument}
            />
          </div>
        )}

        {/* Quiet Action Feedback Toast */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-md border border-[#323a48] bg-[#1a1f28]/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
          >
            {notice}
          </div>
        )}
      </div>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleReplaceDocument}
      />

      <ExportModal
        open={exportOpen}
        doc={doc}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
