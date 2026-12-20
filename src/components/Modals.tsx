import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Upload, X } from 'lucide-react';
import type { SvgDocument } from '../types/svg';
import { serializeSvgDocument } from '../utils/svgEngine';
import {
  downloadSvgFile,
  exportSvgToPng,
  parseSvgStringToDocument,
} from '../utils/svgDom';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (doc: SvgDocument) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ open, onClose, onImport }) => {
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const content = await file.text();
      setRawText(content);
      const { doc, error: parseErr } = parseSvgStringToDocument(
        content,
        file.name.replace(/\.svg$/i, '')
      );
      if (parseErr || !doc) {
        setError(parseErr ?? 'Invalid SVG file.');
        return;
      }
      onImport(doc);
      onClose();
      setRawText('');
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const handlePasteImport = () => {
    const { doc, error: parseErr } = parseSvgStringToDocument(rawText, 'Imported SVG');
    if (parseErr || !doc) {
      setError(parseErr ?? 'Invalid SVG markup.');
      return;
    }
    onImport(doc);
    onClose();
    setRawText('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[#2a313e] bg-[#161a22] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="import-modal-title" className="text-sm font-semibold text-white">
            Import SVG Layers
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#8892a2] hover:bg-[#222834] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".svg,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mb-4 flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#363f4f] bg-[#11151b] py-6 text-xs text-[#9aa3b2] transition-colors hover:border-[#3b82f6] hover:text-white"
        >
          <Upload className="h-5 w-5 text-[#60a5fa]" />
          <span>Choose an .svg file from your computer</span>
        </button>

        <label className="mb-1.5 block text-xs text-[#9aa3b2]">
          Or paste SVG markup directly
        </label>
        <textarea
          rows={6}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setError(null);
          }}
          placeholder='<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg">...</svg>'
          spellCheck={false}
          className="w-full resize-none rounded-md border border-[#2a303b] bg-[#0e1116] p-2.5 font-mono text-[11px] text-[#c9d4e4] placeholder-[#566070] focus:border-[#3b82f6] focus:outline-none"
        />

        {error && (
          <p role="alert" className="mt-2 text-xs text-[#f87171]">
            {error}
          </p>
        )}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md px-3 text-xs font-medium text-[#9aa3b2] hover:bg-[#222834] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePasteImport}
            disabled={!rawText.trim()}
            className="h-8 rounded-md bg-[#3b82f6] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Import Markup
          </button>
        </div>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  doc: SvgDocument;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, doc, onClose }) => {
  const [filename, setFilename] = useState('surat-masuk-layers');
  const [omitHidden, setOmitHidden] = useState(true);
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const svgOutput = useMemo(
    () => serializeSvgDocument(doc, { omitHidden }),
    [doc, omitHidden]
  );

  if (!open) return null;

  const sizeKb = (new Blob([svgOutput]).size / 1024).toFixed(1);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(svgOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Could not copy SVG markup to clipboard.');
    }
  };

  const handleDownloadPng = async () => {
    setExportingPng(true);
    setError(null);
    try {
      await exportSvgToPng(svgOutput, doc.width, doc.height, filename || 'artwork');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-[#2a313e] bg-[#161a22] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="export-modal-title" className="text-sm font-semibold text-white">
            Export Artwork
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#8892a2] hover:bg-[#222834] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-[#9aa3b2]">File name</span>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="h-8 rounded-md border border-[#2a303b] bg-[#0e1116] px-2.5 text-xs text-white focus:border-[#3b82f6] focus:outline-none"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between text-xs text-[#c8d0dc]">
            <span>Exclude hidden layers</span>
            <input
              type="checkbox"
              checked={omitHidden}
              onChange={(e) => setOmitHidden(e.target.checked)}
              className="h-4 w-4 accent-[#3b82f6]"
            />
          </label>

          <div className="flex items-center justify-between border-t border-[#252a33] pt-3 text-xs text-[#8892a2]">
            <span>
              {doc.width} × {doc.height} px
            </span>
            <span className="font-mono tabular-nums">{sizeKb} KB SVG</span>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#f87171]">
              {error}
            </p>
          )}

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                downloadSvgFile(svgOutput, filename || 'artwork');
                onClose();
              }}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[#3b82f6] text-xs font-semibold text-white transition-colors hover:bg-[#2563eb]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .svg
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exportingPng}
                className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#2d3442] text-xs font-medium text-[#c8d0dc] hover:bg-[#222834] hover:text-white disabled:opacity-50"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {exportingPng ? 'Rendering...' : 'Download .png'}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#2d3442] text-xs font-medium text-[#c8d0dc] hover:bg-[#222834] hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy SVG'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
