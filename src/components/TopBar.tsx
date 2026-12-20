import React from 'react';
import {
  Download,
  Eye,
  PanelLeft,
  PanelRight,
  Redo2,
  RotateCcw,
  Undo2,
  Upload,
} from 'lucide-react';

interface TopBarProps {
  docTitle: string;
  onTitleChange: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  referenceEnabled: boolean;
  onToggleReference: () => void;
  onOpenImport: () => void;
  onOpenExport: () => void;
  onResetDemo: () => void;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  docTitle,
  onTitleChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  referenceEnabled,
  onToggleReference,
  onOpenImport,
  onOpenExport,
  onResetDemo,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
}) => {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#252a33] bg-[#14171c] px-2 sm:gap-4 sm:px-3">
      {/* Left: Brand wordmark + mobile drawer toggles */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onToggleLeft}
          aria-label={leftOpen ? 'Hide layers panel' : 'Show layers panel'}
          aria-pressed={leftOpen}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9aa3b2] transition-colors hover:bg-[#222731] hover:text-white lg:hidden"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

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

        <span className="hidden h-4 w-px bg-[#2a303b] sm:block" aria-hidden="true" />

        <input
          type="text"
          value={docTitle}
          onChange={(e) => onTitleChange(e.target.value)}
          aria-label="Document title"
          className="hidden h-7 w-48 truncate rounded px-2 text-xs font-medium text-[#c8d0dc] transition-colors hover:bg-[#1e232b] focus:bg-[#1e232b] focus:text-white focus:outline-none focus:ring-1 focus:ring-[#3b82f6] md:block lg:w-64"
        />
      </div>

      {/* Center: Undo/Redo & Reset */}
      <div className="hidden items-center gap-1 sm:flex">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#b4bcc8] transition-colors hover:bg-[#222731] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#b4bcc8] transition-colors hover:bg-[#222731] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onResetDemo}
          aria-label="Reset document"
          title="Reset to original screenshot layers"
          className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 text-xs font-medium text-[#9aa3b2] transition-colors hover:bg-[#222731] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Right: Reference / Import / Export */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleReference}
          aria-pressed={referenceEnabled}
          aria-label="Toggle reference image overlay"
          className={`flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2 text-xs font-medium transition-colors sm:px-2.5 ${
            referenceEnabled
              ? 'border-[#3b82f6]/60 bg-[#3b82f6]/15 text-[#93c5fd]'
              : 'border-[#2d333f] bg-transparent text-[#b4bcc8] hover:border-[#3d4554] hover:text-white'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Reference</span>
        </button>

        <button
          type="button"
          onClick={onOpenImport}
          aria-label="Import SVG file"
          className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#2d333f] px-2 text-xs font-medium text-[#c8d0dc] transition-colors hover:border-[#3d4554] hover:bg-[#1f242e] hover:text-white sm:px-2.5"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Import</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          aria-label="Export SVG or PNG"
          className="flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#3b82f6] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563eb] sm:px-3"
        >
          <Download className="h-3.5 w-3.5" />
          Export
        </button>

        <button
          type="button"
          onClick={onToggleRight}
          aria-label={rightOpen ? 'Hide inspector panel' : 'Show inspector panel'}
          aria-pressed={rightOpen}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#9aa3b2] transition-colors hover:bg-[#222731] hover:text-white lg:hidden"
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
