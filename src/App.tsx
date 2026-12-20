import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Download,
  Eye,
  FileImage,
  Layers,
  PanelLeft,
  PanelRight,
  Redo2,
  RotateCcw,
  Undo2,
  Upload,
} from 'lucide-react';
import { ToolRail } from './components/ToolRail';
import { LayersPanel } from './components/LayersPanel';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal, ImportModal } from './components/Modals';
import { ConverterWorkspace } from './components/ConverterWorkspace';
import {
  REFERENCE_SCREENSHOT_URL,
  createSuratMasukDocument,
} from './data/suratMasukDocument';
import type { ConversionItem, ConversionSettings } from './types/converter';
import type {
  DropPosition,
  EditorTool,
  OrderDirection,
  ReferenceOverlayState,
  SvgDocument,
  SvgNode,
} from './types/svg';
import {
  DEFAULT_CONVERSION_SETTINGS,
  buildSvgFilename,
  classifyUploadFile,
} from './utils/converterEngine';
import {
  createSampleEmblemItem,
  downloadZipBundle,
  loadImageFileToItem,
  loadImageUrlToItem,
  loadPdfFileToItems,
  vectorizeItemToSvg,
} from './utils/converterBrowser';
import { downloadSvgFile, parseSvgStringToDocument } from './utils/svgDom';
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

type AppMode = 'converter' | 'editor';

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
  const [appMode, setAppMode] = useState<AppMode>('converter');

  // --- Converter State ---
  const [queue, setQueue] = useState<ConversionItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ConversionSettings>(DEFAULT_CONVERSION_SETTINGS);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);

  // --- Layer Editor State ---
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
    }, 2600);
  }, []);

  // Persist editor document
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // Ignore quota errors
    }
  }, [doc]);

  // --- Converter Handlers ---
  const runConversionForItem = useCallback(
    async (item: ConversionItem, activeSettings: ConversionSettings) => {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'processing', error: null } : q))
      );
      try {
        const { svgOutput, stats } = await vectorizeItemToSvg(item, activeSettings);
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, svgOutput, stats, status: 'done', error: null }
              : q
          )
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal mengonversi file menjadi SVG.';
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', error: message } : q
          )
        );
      }
    },
    []
  );

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setIsLoadingFiles(true);
      const added: ConversionItem[] = [];
      let skipped = 0;

      for (const file of files) {
        const kind = classifyUploadFile(file.name, file.type);
        try {
          if (kind === 'image') {
            added.push(await loadImageFileToItem(file));
          } else if (kind === 'pdf') {
            const pdfItems = await loadPdfFileToItems(file, settings.pdfScale);
            added.push(...pdfItems);
          } else {
            skipped += 1;
          }
        } catch (err) {
          flashNotice(
            err instanceof Error ? err.message : `Gagal membaca ${file.name}`
          );
        }
      }

      setIsLoadingFiles(false);

      if (added.length > 0) {
        setQueue((prev) => [...prev, ...added]);
        setActiveItemId(added[0].id);
        setAppMode('converter');
        // Auto-convert the first added item immediately for instant feedback
        void runConversionForItem(added[0], settings);
        if (added.length > 1) {
          flashNotice(`${added.length} halaman/file ditambahkan`);
        }
      } else if (skipped > 0) {
        flashNotice('Format tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.');
      }
    },
    [flashNotice, runConversionForItem, settings]
  );

  const handleLoadSampleEmblem = useCallback(() => {
    const sample = createSampleEmblemItem();
    setQueue((prev) => [sample, ...prev]);
    setActiveItemId(sample.id);
    setSettings((prev) => ({
      ...prev,
      preset: 'logo',
      mode: 'color',
      numberOfColors: 10,
      smoothness: 0.7,
      minDetail: 10,
      blurRadius: 0,
      removeBackground: false,
    }));
    void runConversionForItem(sample, {
      ...settings,
      preset: 'logo',
      mode: 'color',
      numberOfColors: 10,
      smoothness: 0.7,
      minDetail: 10,
      blurRadius: 0,
      removeBackground: false,
    });
  }, [runConversionForItem, settings]);

  const handleLoadSampleScreenshot = useCallback(async () => {
    setIsLoadingFiles(true);
    try {
      const item = await loadImageUrlToItem(
        REFERENCE_SCREENSHOT_URL,
        '482_surat_masuk.png'
      );
      setQueue((prev) => [item, ...prev]);
      setActiveItemId(item.id);
      void runConversionForItem(item, settings);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal memuat screenshot.');
    } finally {
      setIsLoadingFiles(false);
    }
  }, [flashNotice, runConversionForItem, settings]);

  const handleConvertItem = useCallback(
    (id: string) => {
      const item = queue.find((q) => q.id === id);
      if (!item) return;
      void runConversionForItem(item, settings);
    },
    [queue, runConversionForItem, settings]
  );

  const handleConvertAll = useCallback(async () => {
    for (const item of queue) {
      await runConversionForItem(item, settings);
    }
    flashNotice(`Selesai mengonversi ${queue.length} file`);
  }, [flashNotice, queue, runConversionForItem, settings]);

  const handleRemoveItem = useCallback((id: string) => {
    setQueue((prev) => {
      const next = prev.filter((item) => item.id !== id);
      setActiveItemId((curr) => (curr === id ? (next[0]?.id ?? null) : curr));
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setQueue([]);
    setActiveItemId(null);
  }, []);

  const handleDownloadItem = useCallback(
    (item: ConversionItem) => {
      if (!item.svgOutput) return;
      const filename = buildSvgFilename(item.sourceName, item.pageNumber, item.totalPages);
      downloadSvgFile(item.svgOutput, filename);
      flashNotice(`Mengunduh ${filename}`);
    },
    [flashNotice]
  );

  const handleDownloadAllZip = useCallback(async () => {
    const count = await downloadZipBundle(queue);
    if (count > 0) {
      flashNotice(`Mengunduh ${count} file SVG dalam arsip ZIP`);
    }
  }, [flashNotice, queue]);

  const handleCopySvg = useCallback(
    async (item: ConversionItem) => {
      if (!item.svgOutput) return false;
      try {
        await navigator.clipboard.writeText(item.svgOutput);
        flashNotice('Kode SVG disalin ke clipboard');
        return true;
      } catch {
        flashNotice('Gagal menyalin kode SVG');
        return false;
      }
    },
    [flashNotice]
  );

  const handleOpenInLayerEditor = useCallback(
    (item: ConversionItem) => {
      if (!item.svgOutput) return;
      const title = buildSvgFilename(item.sourceName, item.pageNumber, item.totalPages).replace(
        /\.svg$/i,
        ''
      );
      const { doc: parsed, error } = parseSvgStringToDocument(item.svgOutput, title);
      if (error || !parsed) {
        flashNotice(error ?? 'Gagal membuka SVG di editor layer.');
        return;
      }
      setDoc(parsed);
      setPast([]);
      setFuture([]);
      setSelectedId(null);
      setAppMode('editor');
      flashNotice('SVG dibuka di Editor Layer');
    },
    [flashNotice]
  );

  const handleReloadPdfScale = useCallback(
    (scale: number) => {
      setSettings((prev) => ({ ...prev, pdfScale: scale }));
      flashNotice(`Skala PDF diubah ke ${scale}x (berlaku saat unggah PDF berikutnya)`);
    },
    [flashNotice]
  );

  // --- Layer Editor Handlers ---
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
        flashNotice('Layer diduplikasi');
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
      name: 'Grup Baru',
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
    flashNotice('Grup layer ditambahkan');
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
      flashNotice('Layer diperbarui dari SVG');
    },
    [commitDoc, flashNotice]
  );

  const handleReplaceDocument = useCallback(
    (nextDoc: SvgDocument) => {
      commitDoc(() => nextDoc);
      setSelectedId(null);
      flashNotice(`Membuka "${nextDoc.title}"`);
    },
    [commitDoc, flashNotice]
  );

  const handleResetDemo = useCallback(() => {
    const fresh = createSuratMasukDocument();
    commitDoc(() => fresh);
    setSelectedId(null);
    flashNotice('Direset ke layer screenshot awal');
  }, [commitDoc, flashNotice]);

  // Keyboard shortcuts strictly active in Editor mode
  useEffect(() => {
    if (appMode !== 'editor') return;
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
      } else if (e.key.toLowerCase() === 'v') setActiveTool('select');
      else if (e.key.toLowerCase() === 'h') setActiveTool('hand');
      else if (e.key.toLowerCase() === 'r') setActiveTool('rect');
      else if (e.key.toLowerCase() === 'o') setActiveTool('ellipse');
      else if (e.key.toLowerCase() === 'l') setActiveTool('line');
      else if (e.key.toLowerCase() === 't') setActiveTool('text');
      else if (e.key.toLowerCase() === 'g' && !e.metaKey && !e.ctrlKey) handleAddGroup();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appMode, handleUndo, handleRedo, handleDuplicate, handleDelete, handleAddGroup, selectedId]);

  const doneCount = queue.filter((i) => i.status === 'done' && i.svgOutput).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0e1014] text-[#e6e9ef]">
      {/* Unified Studio Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#252a33] bg-[#14171c] px-2.5 sm:gap-6 sm:px-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex min-w-0 items-center gap-2">
          {appMode === 'editor' && (
            <button
              type="button"
              onClick={() => setLeftOpen((v) => !v)}
              aria-label={leftOpen ? 'Tutup panel layer' : 'Buka panel layer'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9aa3b2] hover:bg-[#222731] hover:text-white lg:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}
          <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#3b82f6]/15 text-[#60a5fa] sm:flex">
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true">
              <path d="M10 2.5L17.5 6.8L10 11L2.5 6.8L10 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M3 10.6L10 14.6L17 10.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3 14.2L10 18L17 14.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
            </svg>
          </span>
          <span className="whitespace-nowrap shrink-0 text-[14px] font-semibold tracking-tight text-white sm:text-[15px]">
            LayerCraft
          </span>
        </div>

        {/* Zone 2: Clean Mode Switcher */}
        <nav aria-label="Mode aplikasi" className="flex items-center gap-1 rounded-md bg-[#0e1116] p-0.5">
          <button
            type="button"
            onClick={() => setAppMode('converter')}
            aria-current={appMode === 'converter' ? 'page' : undefined}
            className={`flex h-7 items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-2.5 text-xs font-medium transition-colors sm:px-3 ${
              appMode === 'converter'
                ? 'bg-[#222834] text-white'
                : 'text-[#8892a2] hover:text-white'
            }`}
          >
            <FileImage className="h-3.5 w-3.5" />
            <span>Konversi</span>
          </button>
          <button
            type="button"
            onClick={() => setAppMode('editor')}
            aria-current={appMode === 'editor' ? 'page' : undefined}
            className={`flex h-7 items-center gap-1.5 whitespace-nowrap shrink-0 rounded px-2.5 text-xs font-medium transition-colors sm:px-3 ${
              appMode === 'editor'
                ? 'bg-[#222834] text-white'
                : 'text-[#8892a2] hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Editor Layer</span>
          </button>
        </nav>

        {/* Zone 3: Contextual Primary Action */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {appMode === 'converter' ? (
            doneCount > 1 ? (
              <button
                type="button"
                onClick={handleDownloadAllZip}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#3b82f6] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#2563eb]"
              >
                <Archive className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Unduh ZIP ({doneCount})</span>
                <span className="sm:hidden">ZIP</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAppMode('editor')}
                className="hidden h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#2d333f] px-3 text-xs font-medium text-[#c8d0dc] transition-colors hover:border-[#3f495c] hover:text-white sm:flex"
              >
                <Layers className="h-3.5 w-3.5" />
                Buka Editor
              </button>
            )
          ) : (
            <>
              <div className="hidden items-center gap-0.5 md:flex">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={past.length === 0}
                  aria-label="Undo"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#b4bcc8] hover:bg-[#222731] hover:text-white disabled:opacity-30"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  aria-label="Redo"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#b4bcc8] hover:bg-[#222731] hover:text-white disabled:opacity-30"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  aria-label="Reset document"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#9aa3b2] hover:bg-[#222731] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setReference((r) => ({ ...r, enabled: !r.enabled }))}
                aria-label="Toggle reference image overlay"
                className={`hidden h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2.5 text-xs font-medium sm:flex ${
                  reference.enabled
                    ? 'border-[#3b82f6]/60 bg-[#3b82f6]/15 text-[#93c5fd]'
                    : 'border-[#2d333f] text-[#b4bcc8] hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Referensi</span>
              </button>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                aria-label="Import SVG file"
                className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#2d333f] px-2 text-xs font-medium text-[#c8d0dc] hover:bg-[#1f242e] hover:text-white sm:px-2.5"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Impor</span>
              </button>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                aria-label="Export SVG or PNG"
                className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#3b82f6] px-2.5 text-xs font-semibold text-white hover:bg-[#2563eb] sm:px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Ekspor</span>
              </button>
              <button
                type="button"
                onClick={() => setRightOpen((v) => !v)}
                aria-label={rightOpen ? 'Tutup inspektor' : 'Buka inspektor'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9aa3b2] hover:bg-[#222731] hover:text-white lg:hidden"
              >
                <PanelRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      {appMode === 'converter' ? (
        <ConverterWorkspace
          items={queue}
          selectedId={activeItemId}
          settings={settings}
          isLoadingFiles={isLoadingFiles}
          onSelectItem={setActiveItemId}
          onAddFiles={handleAddFiles}
          onLoadSampleEmblem={handleLoadSampleEmblem}
          onLoadSampleScreenshot={handleLoadSampleScreenshot}
          onRemoveItem={handleRemoveItem}
          onClearAll={handleClearAll}
          onSettingsChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onConvertItem={handleConvertItem}
          onConvertAll={handleConvertAll}
          onDownloadItem={handleDownloadItem}
          onDownloadAllZip={handleDownloadAllZip}
          onCopySvg={handleCopySvg}
          onOpenInLayerEditor={handleOpenInLayerEditor}
          onReloadPdfScale={handleReloadPdfScale}
        />
      ) : (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <ToolRail
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            onAddGroup={handleAddGroup}
          />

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
        </div>
      )}

      {/* Quiet Toast Feedback */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-md border border-[#323a48] bg-[#1a1f28]/95 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          {notice}
        </div>
      )}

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
