import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Columns2,
  Copy,
  Download,
  FileImage,
  FileText,
  Grid,
  Layers,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ConversionItem,
  ConversionMode,
  ConversionPresetId,
  ConversionSettings,
  ConverterViewMode,
} from '../types/converter';
import {
  ACCEPTED_EXTENSIONS,
  CONVERSION_PRESETS,
  buildSvgFilename,
  formatBytes,
} from '../utils/converterEngine';
import { REFERENCE_SCREENSHOT_URL } from '../data/suratMasukDocument';

interface ConverterWorkspaceProps {
  items: ConversionItem[];
  selectedId: string | null;
  settings: ConversionSettings;
  isLoadingFiles: boolean;
  onSelectItem: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onLoadSampleEmblem: () => void;
  onLoadSampleScreenshot: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onSettingsChange: (patch: Partial<ConversionSettings>) => void;
  onConvertItem: (id: string) => void;
  onConvertAll: () => void;
  onDownloadItem: (item: ConversionItem) => void;
  onDownloadAllZip: () => void;
  onCopySvg: (item: ConversionItem) => Promise<boolean>;
  onOpenInLayerEditor: (item: ConversionItem) => void;
  onReloadPdfScale: (scale: number) => void;
}

const MODES: Array<{ id: ConversionMode; label: string }> = [
  { id: 'color', label: 'Warna' },
  { id: 'grayscale', label: 'Abu-abu' },
  { id: 'bw', label: 'Hitam Putih' },
  { id: 'outline', label: 'Garis' },
];

export const ConverterWorkspace: React.FC<ConverterWorkspaceProps> = ({
  items,
  selectedId,
  settings,
  isLoadingFiles,
  onSelectItem,
  onAddFiles,
  onLoadSampleEmblem,
  onLoadSampleScreenshot,
  onRemoveItem,
  onClearAll,
  onSettingsChange,
  onConvertItem,
  onConvertAll,
  onDownloadItem,
  onDownloadAllZip,
  onCopySvg,
  onOpenInLayerEditor,
  onReloadPdfScale,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [viewMode, setViewMode] = useState<ConverterViewMode>('split');
  const [splitPct, setSplitPct] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [checkerBg, setCheckerBg] = useState(true);
  const [copied, setCopied] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'queue' | 'settings'>('none');
  const draggingSplitRef = useRef(false);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  const doneCount = useMemo(
    () => items.filter((i) => i.status === 'done' && i.svgOutput).length,
    [items]
  );

  const svgDataUrl = useMemo(() => {
    if (!selectedItem?.svgOutput) return null;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(selectedItem.svgOutput)}`;
  }, [selectedItem?.svgOutput]);

  useEffect(() => {
    setZoom(1);
    setSplitPct(50);
  }, [selectedItem?.id]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplitRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    setSplitPct(pct);
  };

  const handleCopy = async () => {
    if (!selectedItem) return;
    const ok = await onCopySvg(selectedItem);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const triggerFilePicker = () => fileInputRef.current?.click();

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept={ACCEPTED_EXTENSIONS.join(',')}
      aria-label="Pilih file JPG, PNG, WebP, atau PDF"
      className="hidden"
      onChange={(e) => {
        if (e.target.files?.length) {
          onAddFiles(e.target.files);
          e.target.value = '';
        }
      }}
    />
  );

  // Clean Empty Upload Screen
  if (items.length === 0) {
    return (
      <main
        className="canvas-stage-dots relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-8"
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        {hiddenFileInput}

        <div
          className={`w-full max-w-2xl rounded-2xl border bg-[#14171d]/95 p-8 text-center transition-colors sm:p-12 ${
            dragActive
              ? 'border-[#3b82f6] bg-[#172133]'
              : 'border-[#252b36]'
          }`}
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#3b82f6]/15 text-[#60a5fa]">
            {isLoadingFiles ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : (
              <Upload className="h-7 w-7" />
            )}
          </div>

          <h1 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Ubah JPG, PNG, dan PDF ke SVG
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-balance text-sm leading-relaxed text-[#9aa3b2]">
            Seret file gambar atau dokumen PDF multi-halaman untuk diubah menjadi vektor SVG tajam yang siap diunduh dan diedit per layer.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={triggerFilePicker}
              disabled={isLoadingFiles}
              className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3b82f6] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2563eb] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Pilih File
            </button>
            <button
              type="button"
              onClick={onLoadSampleEmblem}
              disabled={isLoadingFiles}
              className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[#2f3644] bg-[#1a1f27] px-4 text-sm font-medium text-[#d3dae6] transition-colors hover:border-[#414a5c] hover:text-white disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-[#e5cf62]" />
              Coba Logo Contoh
            </button>
            <button
              type="button"
              onClick={onLoadSampleScreenshot}
              disabled={isLoadingFiles}
              className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[#2f3644] bg-transparent px-4 text-sm font-medium text-[#b4bcc8] transition-colors hover:border-[#414a5c] hover:text-white disabled:opacity-50"
            >
              <FileImage className="h-4 w-4" />
              Pakai Screenshot
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-[#222832] pt-6 text-xs text-[#7f8897]">
            <span>Format JPG, PNG, WebP, dan PDF</span>
            <span aria-hidden="true">·</span>
            <span>Dukungan PDF multi-halaman</span>
            <span aria-hidden="true">·</span>
            <span>Proses lokal di browser Anda</span>
          </div>
        </div>

        {/* Quiet preview strip showing the user's attached screenshot ready to convert */}
        <div className="mt-5 flex items-center gap-3 text-xs text-[#7f8897]">
          <img
            src={REFERENCE_SCREENSHOT_URL}
            alt="Pratinjau screenshot terlampir"
            referrerPolicy="no-referrer"
            className="h-8 w-14 rounded border border-[#29303c] object-cover opacity-80"
          />
          <span>Screenshot Anda siap dikonversi ke vektor kapan saja.</span>
        </div>
      </main>
    );
  }

  const renderQueuePanel = () => (
    <aside
      aria-label="Antrean file"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[#252a33] bg-[#161920]"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#252a33] px-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xs font-semibold text-white">Daftar File</h2>
          <span className="font-mono text-[11px] text-[#7f8897] tabular-nums">{items.length}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={triggerFilePicker}
            className="flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium text-[#93c5fd] hover:bg-[#222731]"
          >
            <Plus className="h-3 w-3" />
            Tambah
          </button>
          <button
            type="button"
            onClick={onClearAll}
            aria-label="Hapus semua file"
            title="Hapus semua file"
            className="flex h-6 w-6 items-center justify-center rounded text-[#7f8897] hover:bg-[#3b1d22] hover:text-[#f87171]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {items.map((item) => {
          const active = item.id === selectedItem?.id;
          return (
            <div
              key={item.id}
              onClick={() => {
                onSelectItem(item.id);
                setMobilePanel('none');
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectItem(item.id);
                  setMobilePanel('none');
                }
              }}
              className={`group flex cursor-pointer items-center gap-2.5 rounded-lg p-2 transition-colors ${
                active
                  ? 'bg-[#3b82f6]/18 text-white ring-1 ring-[#3b82f6]/40'
                  : 'text-[#c8d0dc] hover:bg-[#1f242e]'
              }`}
            >
              <div className="artboard-checker relative h-11 w-11 shrink-0 overflow-hidden rounded border border-[#2d333f]">
                <img
                  src={item.previewDataUrl}
                  alt={item.displayName}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">{item.displayName}</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#7f8897]">
                  <span className="font-mono tabular-nums">
                    {item.width}×{item.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      item.status === 'done'
                        ? 'text-[#4ade80]'
                        : item.status === 'error'
                          ? 'text-[#f87171]'
                          : item.status === 'processing'
                            ? 'text-[#60a5fa]'
                            : 'text-[#9aa3b2]'
                    }
                  >
                    {item.status === 'done'
                      ? 'Selesai'
                      : item.status === 'processing'
                        ? 'Proses...'
                        : item.status === 'error'
                          ? 'Gagal'
                          : 'Siap'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveItem(item.id);
                }}
                aria-label={`Hapus ${item.displayName}`}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#7f8897] opacity-0 transition-opacity hover:bg-[#3b1d22] hover:text-[#f87171] group-hover:opacity-100 focus:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {items.length > 1 && (
        <div className="border-t border-[#252a33] p-2.5">
          <button
            type="button"
            onClick={onConvertAll}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#2f3644] bg-[#1b2029] text-xs font-medium text-white transition-colors hover:border-[#3f495c] hover:bg-[#232936]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Konversi Semua ({items.length})
          </button>
        </div>
      )}
    </aside>
  );

  const renderSettingsPanel = () => (
    <aside
      aria-label="Pengaturan konversi"
      className="flex h-full w-72 shrink-0 flex-col border-l border-[#252a33] bg-[#161920] sm:w-[292px]"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#252a33] px-3.5">
        <h2 className="text-xs font-semibold text-white">Pengaturan Vektor</h2>
        <button
          type="button"
          onClick={() => setMobilePanel('none')}
          aria-label="Tutup pengaturan"
          className="flex h-6 w-6 items-center justify-center rounded text-[#8892a2] hover:text-white lg:hidden"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
        {/* Preset Kualitas */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold text-[#c8d0dc]">Preset Kualitas</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(CONVERSION_PRESETS) as Array<Exclude<ConversionPresetId, 'custom'>>).map(
              (presetId) => {
                const preset = CONVERSION_PRESETS[presetId];
                const active = settings.preset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() =>
                      onSettingsChange({
                        ...preset.patch,
                        preset: presetId,
                      })
                    }
                    className={`rounded-md border px-2 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#3b82f6]/70 bg-[#3b82f6]/15 text-white'
                        : 'border-[#272d38] bg-[#11151b] text-[#9aa3b2] hover:border-[#394252] hover:text-white'
                    }`}
                  >
                    <div className="truncate text-[11px] font-medium">{preset.label}</div>
                  </button>
                );
              }
            )}
          </div>
        </section>

        {/* Mode Vektor */}
        <section className="space-y-2">
          <h3 className="text-[11px] font-semibold text-[#c8d0dc]">Mode Warna</h3>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-[#101318] p-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onSettingsChange({
                    mode: m.id,
                    preset: 'custom',
                    numberOfColors:
                      m.id === 'bw' || m.id === 'outline'
                        ? 2
                        : settings.numberOfColors <= 4
                          ? 16
                          : settings.numberOfColors,
                  })
                }
                aria-pressed={settings.mode === m.id}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors ${
                  settings.mode === m.id
                    ? 'bg-[#232a36] text-white'
                    : 'text-[#8892a2] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </section>

        <hr className="border-[#252a33]" />

        {/* Sliders */}
        <section className="space-y-3.5">
          {settings.mode !== 'bw' && settings.mode !== 'outline' && (
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#a4adbc]">Jumlah Warna</span>
                <span className="font-mono text-white tabular-nums">{settings.numberOfColors}</span>
              </div>
              <input
                type="range"
                min={2}
                max={64}
                step={1}
                value={settings.numberOfColors}
                aria-label="Jumlah Warna"
                onChange={(e) =>
                  onSettingsChange({
                    numberOfColors: parseInt(e.target.value, 10),
                    preset: 'custom',
                  })
                }
                className="h-1 w-full accent-[#3b82f6]"
              />
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#a4adbc]">Kehalusan Kurva</span>
              <span className="font-mono text-white tabular-nums">
                {settings.smoothness.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.5}
              step={0.1}
              value={settings.smoothness}
              aria-label="Kehalusan Kurva"
              onChange={(e) =>
                onSettingsChange({
                  smoothness: parseFloat(e.target.value),
                  preset: 'custom',
                })
              }
              className="h-1 w-full accent-[#3b82f6]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#a4adbc]">Buang Bintik Kecil</span>
              <span className="font-mono text-white tabular-nums">{settings.minDetail}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={36}
              step={1}
              value={settings.minDetail}
              aria-label="Buang Bintik Kecil"
              onChange={(e) =>
                onSettingsChange({
                  minDetail: parseInt(e.target.value, 10),
                  preset: 'custom',
                })
              }
              className="h-1 w-full accent-[#3b82f6]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#a4adbc]">Haluskan Noise (Blur)</span>
              <span className="font-mono text-white tabular-nums">{settings.blurRadius}</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={settings.blurRadius}
              aria-label="Haluskan Noise"
              onChange={(e) =>
                onSettingsChange({
                  blurRadius: parseInt(e.target.value, 10),
                  preset: 'custom',
                })
              }
              className="h-1 w-full accent-[#3b82f6]"
            />
          </label>

          {settings.mode === 'outline' && (
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#a4adbc]">Tebal Garis</span>
                <span className="font-mono text-white tabular-nums">{settings.strokeWidth}px</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4}
                step={0.25}
                value={settings.strokeWidth}
                aria-label="Tebal Garis"
                onChange={(e) =>
                  onSettingsChange({
                    strokeWidth: parseFloat(e.target.value),
                    preset: 'custom',
                  })
                }
                className="h-1 w-full accent-[#3b82f6]"
              />
            </label>
          )}

          {selectedItem?.kind === 'pdf' && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] text-[#a4adbc]">Resolusi Render PDF</span>
              <div className="grid grid-cols-3 gap-1 rounded-md bg-[#101318] p-1">
                {([1, 1.5, 2] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onReloadPdfScale(sc)}
                    className={`rounded py-1 font-mono text-[11px] ${
                      settings.pdfScale === sc
                        ? 'bg-[#232a36] text-white'
                        : 'text-[#8892a2] hover:text-white'
                    }`}
                  >
                    {sc}x
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between pt-1 text-xs text-[#c8d0dc]">
            <span>Hapus latar belakang</span>
            <input
              type="checkbox"
              checked={settings.removeBackground}
              onChange={(e) =>
                onSettingsChange({
                  removeBackground: e.target.checked,
                  preset: 'custom',
                })
              }
              className="h-4 w-4 accent-[#3b82f6]"
            />
          </label>
        </section>

        <hr className="border-[#252a33]" />

        {/* Actions */}
        <section className="space-y-2">
          <button
            type="button"
            disabled={!selectedItem || selectedItem.status === 'processing'}
            onClick={() => selectedItem && onConvertItem(selectedItem.id)}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[#3b82f6] text-xs font-semibold text-white transition-colors hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {selectedItem?.status === 'processing' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Memproses SVG...
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                {selectedItem?.svgOutput ? 'Konversi Ulang' : 'Konversi ke SVG'}
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!selectedItem?.svgOutput}
            onClick={() => selectedItem && onDownloadItem(selectedItem)}
            className="flex h-8 w-full items-center justify-center gap-2 rounded-md border border-[#2f3644] bg-[#1b2029] text-xs font-medium text-white transition-colors hover:border-[#414c61] hover:bg-[#232936] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh .svg
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!selectedItem?.svgOutput}
              onClick={handleCopy}
              className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#2a303b] text-xs font-medium text-[#c8d0dc] transition-colors hover:bg-[#222731] hover:text-white disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Disalin' : 'Salin Kode'}
            </button>
            <button
              type="button"
              disabled={!selectedItem?.svgOutput}
              onClick={() => selectedItem && onOpenInLayerEditor(selectedItem)}
              className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#2a303b] text-xs font-medium text-[#c8d0dc] transition-colors hover:bg-[#222731] hover:text-white disabled:opacity-40"
            >
              <Layers className="h-3.5 w-3.5" />
              Edit Layer
            </button>
          </div>

          {doneCount > 1 && (
            <button
              type="button"
              onClick={onDownloadAllZip}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-[#2f4538] bg-[#14251c] text-xs font-medium text-[#86efac] transition-colors hover:bg-[#1a3326]"
            >
              <Archive className="h-3.5 w-3.5" />
              Unduh Semua ZIP ({doneCount})
            </button>
          )}
        </section>
      </div>
    </aside>
  );

  return (
    <div
      className="relative flex min-h-0 flex-1 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {hiddenFileInput}

      {/* Desktop Left Queue */}
      <div className="hidden h-full lg:flex">{renderQueuePanel()}</div>

      {/* Mobile Queue Drawer */}
      {mobilePanel === 'queue' && (
        <div className="fixed inset-y-12 left-0 z-40 flex shadow-2xl lg:hidden">
          {renderQueuePanel()}
        </div>
      )}

      {/* Center Live Comparison & Preview Stage */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0e1014]">
        {/* Stage Toolbar */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#252a33] bg-[#14171c] px-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobilePanel((p) => (p === 'queue' ? 'none' : 'queue'))}
              className="flex h-7 items-center gap-1 rounded border border-[#2a303b] px-2 text-[11px] text-[#c8d0dc] lg:hidden"
            >
              <FileText className="h-3 w-3" />
              File ({items.length})
            </button>
            <span className="hidden truncate text-xs font-medium text-[#d5dce6] sm:block">
              {selectedItem ? buildSvgFilename(selectedItem.sourceName, selectedItem.pageNumber, selectedItem.totalPages) : ''}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-md bg-[#0e1116] p-0.5">
            {(
              [
                { id: 'split', label: 'Perbandingan', icon: SplitSquareHorizontal },
                { id: 'side-by-side', label: 'Berdampingan', icon: Columns2 },
                { id: 'svg', label: 'Hasil SVG', icon: FileImage },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id)}
                  className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-[11px] font-medium transition-colors ${
                    viewMode === v.id
                      ? 'bg-[#222834] text-white'
                      : 'text-[#8892a2] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCheckerBg((v) => !v)}
              aria-label="Ubah latar kotak transparan"
              aria-pressed={checkerBg}
              className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                checkerBg
                  ? 'border-[#3b82f6]/50 bg-[#3b82f6]/15 text-[#93c5fd]'
                  : 'border-[#2a303b] text-[#8892a2] hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobilePanel((p) => (p === 'settings' ? 'none' : 'settings'))}
              className="flex h-7 items-center gap-1 rounded border border-[#2a303b] px-2 text-[11px] text-[#c8d0dc] lg:hidden"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Atur
            </button>
          </div>
        </div>

        {/* Preview Canvas Area */}
        <div
          ref={previewWrapRef}
          className="canvas-stage-dots relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6"
        >
          {selectedItem?.error && (
            <div
              role="alert"
              className="max-w-sm rounded-lg border border-[#5c282e] bg-[#2a1518] p-4 text-center text-xs text-[#fca5a5]"
            >
              {selectedItem.error}
            </div>
          )}

          {selectedItem && !selectedItem.error && (
            <>
              {viewMode === 'side-by-side' ? (
                <div className="grid w-full max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="flex flex-col overflow-hidden rounded-lg border border-[#272e3a] bg-[#14171c]">
                    <div className="border-b border-[#222832] px-3 py-1.5 text-[11px] font-medium text-[#9aa3b2]">
                      Asli ({selectedItem.kind === 'pdf' ? 'PDF' : 'Raster'})
                    </div>
                    <div
                      className={`flex aspect-[4/3] items-center justify-center p-3 ${
                        checkerBg ? 'artboard-checker' : 'bg-[#0e1014]'
                      }`}
                    >
                      <img
                        src={selectedItem.previewDataUrl}
                        alt="File asli"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col overflow-hidden rounded-lg border border-[#272e3a] bg-[#14171c]">
                    <div className="border-b border-[#222832] px-3 py-1.5 text-[11px] font-medium text-[#93c5fd]">
                      Hasil Vektor SVG
                    </div>
                    <div
                      className={`relative flex aspect-[4/3] items-center justify-center p-3 ${
                        checkerBg ? 'artboard-checker' : 'bg-[#0e1014]'
                      }`}
                    >
                      {svgDataUrl ? (
                        <img
                          data-testid="converted-svg-preview"
                          src={svgDataUrl}
                          alt="Hasil SVG"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-xs text-[#8892a2]">
                          {selectedItem.status === 'processing' && (
                            <Loader2 className="h-5 w-5 animate-spin text-[#60a5fa]" />
                          )}
                          <span>
                            {selectedItem.status === 'processing'
                              ? 'Mengonversi ke SVG...'
                              : 'Klik "Konversi ke SVG" untuk mulai'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`relative overflow-hidden rounded-lg border border-[#2b323e] shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${
                    checkerBg ? 'artboard-checker' : 'bg-[#ffffff]'
                  }`}
                  style={{
                    width: `min(100%, ${Math.round(Math.min(920, selectedItem.width) * zoom)}px)`,
                    aspectRatio: `${selectedItem.width} / ${selectedItem.height}`,
                    touchAction: viewMode === 'split' ? 'none' : 'auto',
                  }}
                  onPointerMove={viewMode === 'split' ? handleSplitPointerMove : undefined}
                  onPointerUp={() => {
                    draggingSplitRef.current = false;
                  }}
                  onPointerCancel={() => {
                    draggingSplitRef.current = false;
                  }}
                >
                  {/* Base layer: converted SVG (or original if not converted yet) */}
                  {svgDataUrl ? (
                    <img
                      data-testid="converted-svg-preview"
                      src={svgDataUrl}
                      alt="Hasil vektor SVG"
                      draggable={false}
                      className="h-full w-full select-none object-contain"
                    />
                  ) : (
                    <img
                      src={selectedItem.previewDataUrl}
                      alt="Pratinjau file asli"
                      draggable={false}
                      className="h-full w-full select-none object-contain"
                    />
                  )}

                  {/* Left split overlay: original raster */}
                  {viewMode === 'split' && svgDataUrl && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                      >
                        <img
                          src={selectedItem.previewDataUrl}
                          alt="Pratinjau asli untuk perbandingan"
                          draggable={false}
                          className="h-full w-full select-none object-contain"
                        />
                        <span className="absolute top-2.5 left-2.5 rounded bg-[#0e1014]/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                          Asli
                        </span>
                      </div>
                      <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-[#0e1014]/80 px-2 py-0.5 text-[10px] font-medium text-[#93c5fd] backdrop-blur-xs">
                        SVG
                      </span>
                      <div
                        role="slider"
                        aria-label="Geser perbandingan Asli dan SVG"
                        aria-valuemin={4}
                        aria-valuemax={96}
                        aria-valuenow={Math.round(splitPct)}
                        tabIndex={0}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
                          draggingSplitRef.current = true;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(4, p - 5));
                          if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(96, p + 5));
                        }}
                        style={{ left: `${splitPct}%` }}
                        className="absolute top-0 bottom-0 z-20 w-0.5 -translate-x-1/2 cursor-ew-resize bg-[#3b82f6]"
                      >
                        <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#3b82f6] bg-[#14171c] text-[10px] font-semibold text-white shadow-lg">
                          ↔
                        </div>
                      </div>
                    </>
                  )}

                  {selectedItem.status === 'processing' && (
                    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0e1014]/55 backdrop-blur-[1px]">
                      <div className="flex items-center gap-2 rounded-lg border border-[#2f3644] bg-[#14171c] px-4 py-2 text-xs font-medium text-white shadow-xl">
                        <Loader2 className="h-4 w-4 animate-spin text-[#60a5fa]" />
                        Mengonversi ke vektor SVG...
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Quiet Stats & Zoom Bar */}
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-[#252a33] bg-[#14171c] px-3 text-[11px] text-[#9aa3b2]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.15) * 100) / 100))}
              aria-label="Perkecil pratinjau"
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#222731] hover:text-white"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-10 text-center font-mono text-[#d5dce6] tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.15) * 100) / 100))}
              aria-label="Perbesar pratinjau"
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#222731] hover:text-white"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Sesuaikan ukuran pratinjau"
              className="hidden h-6 items-center gap-1 rounded px-2 hover:bg-[#222731] hover:text-white sm:flex"
            >
              <Maximize2 className="h-3 w-3" />
              Fit
            </button>
          </div>

          {selectedItem?.stats ? (
            <div
              data-testid="conversion-stats"
              className="flex items-center gap-2 font-mono text-[11px] tabular-nums"
            >
              <span>{selectedItem.stats.pathCount} path</span>
              <span aria-hidden="true" className="text-[#4a5363]">·</span>
              <span>{selectedItem.stats.colorCount} warna</span>
              <span aria-hidden="true" className="hidden text-[#4a5363] sm:inline">·</span>
              <span className="hidden sm:inline">{formatBytes(selectedItem.stats.byteSize)}</span>
            </div>
          ) : (
            <span className="text-[#7f8897]">
              {selectedItem ? `${selectedItem.width} × ${selectedItem.height} px` : ''}
            </span>
          )}
        </div>
      </main>

      {/* Desktop Right Settings */}
      <div className="hidden h-full lg:flex">{renderSettingsPanel()}</div>

      {/* Mobile Settings Drawer */}
      {mobilePanel === 'settings' && (
        <div className="fixed inset-y-12 right-0 z-40 flex shadow-2xl lg:hidden">
          {renderSettingsPanel()}
        </div>
      )}

      {/* Drag Overlay */}
      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center border-2 border-dashed border-[#3b82f6] bg-[#0e1014]/80 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 text-white">
            <Upload className="h-8 w-8 text-[#60a5fa]" />
            <span className="text-sm font-semibold">Lepas file JPG, PNG, atau PDF di sini</span>
          </div>
        </div>
      )}
    </div>
  );
};
