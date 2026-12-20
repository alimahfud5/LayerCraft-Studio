import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Circle,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  Lock,
  Minus,
  Search,
  Spline,
  Square,
  Trash2,
  Type,
  Unlock,
  X,
} from 'lucide-react';
import type { DropPosition, OrderDirection, SvgNode } from '../types/svg';
import { countNodes, nodeMatchesQuery } from '../utils/svgEngine';

interface LayersPanelProps {
  layers: SvgNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onExpandAll: (expanded: boolean) => void;
  onRename: (id: string, name: string) => void;
  onReorderStep: (id: string, dir: OrderDirection) => void;
  onDragReorder: (dragId: string, targetId: string, pos: DropPosition) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onAddGroup: () => void;
}

function getTagIcon(tag: SvgNode['tag']) {
  switch (tag) {
    case 'g':
      return Folder;
    case 'text':
      return Type;
    case 'circle':
    case 'ellipse':
      return Circle;
    case 'line':
      return Minus;
    case 'path':
    case 'polygon':
    case 'polyline':
      return Spline;
    default:
      return Square;
  }
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  selectedId,
  onSelect,
  onToggleVisibility,
  onToggleLock,
  onToggleExpand,
  onExpandAll,
  onRename,
  onReorderStep,
  onDragReorder,
  onDuplicate,
  onDelete,
  onAddGroup,
}) => {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: DropPosition;
  } | null>(null);

  const stats = useMemo(() => countNodes(layers), [layers]);

  const startRename = (node: SvgNode) => {
    setEditingId(node.id);
    setEditingText(node.name);
  };

  const commitRename = () => {
    if (editingId && editingText.trim()) {
      onRename(editingId, editingText.trim());
    }
    setEditingId(null);
  };

  const renderTree = (nodes: SvgNode[], depth: number, parentHidden: boolean) => {
    // Render top-to-bottom opposite SVG paint order (last child = visually on top)
    const reversed = [...nodes].reverse();

    return reversed.map((node) => {
      if (query.trim() && !nodeMatchesQuery(node, query)) {
        return null;
      }

      const Icon = getTagIcon(node.tag);
      const isSelected = node.id === selectedId;
      const isGroup = node.tag === 'g';
      const isExpanded = query.trim().length > 0 ? true : (node.expanded ?? false);
      const effectivelyHidden = parentHidden || !node.visible;
      const isDropHere = dropTarget?.id === node.id;

      return (
        <div key={node.id}>
          <div
            role="treeitem"
            aria-selected={isSelected}
            aria-expanded={isGroup ? isExpanded : undefined}
            draggable={editingId !== node.id}
            onDragStart={(e) => {
              e.stopPropagation();
              setDragId(node.id);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', node.id);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!dragId || dragId === node.id) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientY - rect.top) / rect.height;
              let pos: DropPosition = 'after';
              if (isGroup && ratio > 0.28 && ratio < 0.72) {
                pos = 'inside';
              } else if (ratio <= 0.5) {
                pos = 'before';
              } else {
                pos = 'after';
              }
              setDropTarget({ id: node.id, position: pos });
            }}
            onDragLeave={(e) => {
              e.stopPropagation();
              if (dropTarget?.id === node.id) {
                setDropTarget(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const droppedId = dragId || e.dataTransfer.getData('text/plain');
              if (droppedId && droppedId !== node.id && dropTarget) {
                onDragReorder(droppedId, node.id, dropTarget.position);
              }
              setDragId(null);
              setDropTarget(null);
            }}
            onDragEnd={() => {
              setDragId(null);
              setDropTarget(null);
            }}
            onClick={() => onSelect(node.id)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              startRename(node);
            }}
            className={`group relative flex h-8 cursor-pointer items-center gap-1 pr-2 text-xs transition-colors ${
              isSelected
                ? 'bg-[#3b82f6]/20 text-white'
                : 'text-[#c8d0dc] hover:bg-[#20252e] hover:text-white'
            } ${effectivelyHidden ? 'opacity-45' : ''} ${
              isDropHere && dropTarget.position === 'inside'
                ? 'ring-1 ring-inset ring-[#3b82f6] bg-[#3b82f6]/15'
                : ''
            }`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            {isDropHere && dropTarget.position === 'before' && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-2 left-2 h-0.5 bg-[#3b82f6]"
              />
            )}
            {isDropHere && dropTarget.position === 'after' && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 bottom-0 left-2 h-0.5 bg-[#3b82f6]"
              />
            )}

            {/* Expand/collapse chevron for groups */}
            {isGroup ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand(node.id);
                }}
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.name}`}
                className="flex h-5 w-4 shrink-0 items-center justify-center rounded text-[#7f8897] hover:text-white"
              >
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" aria-hidden="true" />
            )}

            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${
                isSelected ? 'text-[#60a5fa]' : isGroup ? 'text-[#e5cf62]' : 'text-[#7f8897]'
              }`}
            />

            {editingId === node.id ? (
              <input
                type="text"
                autoFocus
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') setEditingId(null);
                  e.stopPropagation();
                }}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Rename ${node.name}`}
                className="h-5 min-w-0 flex-1 rounded bg-[#0e1014] px-1.5 text-xs text-white outline-none ring-1 ring-[#3b82f6]"
              />
            ) : (
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
            )}

            {/* Right icon controls: Lock + Visibility */}
            <div
              className={`flex shrink-0 items-center gap-0.5 ${
                !node.visible || node.locked || isSelected
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
              } transition-opacity`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLock(node.id);
                }}
                aria-label={`${node.locked ? 'Unlock' : 'Lock'} ${node.name}`}
                title={node.locked ? 'Unlock layer' : 'Lock layer'}
                className={`flex h-5 w-5 items-center justify-center rounded hover:bg-[#2c3340] ${
                  node.locked ? 'text-[#e5cf62]' : 'text-[#7f8897] hover:text-white'
                }`}
              >
                {node.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(node.id);
                }}
                aria-label={`${node.visible ? 'Hide' : 'Show'} ${node.name}`}
                title={node.visible ? 'Hide layer' : 'Show layer'}
                className={`flex h-5 w-5 items-center justify-center rounded hover:bg-[#2c3340] ${
                  !node.visible ? 'text-[#f87171]' : 'text-[#7f8897] hover:text-white'
                }`}
              >
                {node.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
            </div>
          </div>

          {isGroup && isExpanded && node.children && node.children.length > 0 && (
            <div role="group">{renderTree(node.children, depth + 1, effectivelyHidden)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <aside
      aria-label="Layers"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[#252a33] bg-[#161920] sm:w-[268px]"
    >
      {/* Header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#252a33] px-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-white">Layers</h2>
          <span className="font-mono text-[11px] text-[#7f8897] tabular-nums">
            {stats.total}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onExpandAll(true)}
            aria-label="Expand all groups"
            title="Expand all groups"
            className="rounded px-1.5 py-0.5 text-[11px] text-[#8d96a6] transition-colors hover:bg-[#222731] hover:text-white"
          >
            Expand
          </button>
          <button
            type="button"
            onClick={() => onExpandAll(false)}
            aria-label="Collapse all groups"
            title="Collapse all groups"
            className="rounded px-1.5 py-0.5 text-[11px] text-[#8d96a6] transition-colors hover:bg-[#222731] hover:text-white"
          >
            Collapse
          </button>
          <button
            type="button"
            onClick={onAddGroup}
            aria-label="Add new layer group"
            title="Add new layer group"
            className="flex h-6 w-6 items-center justify-center rounded text-[#9aa3b2] transition-colors hover:bg-[#222731] hover:text-white"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="border-b border-[#252a33] p-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#6d7686]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter layers or text..."
            aria-label="Filter layers"
            className="h-7 w-full rounded-md border border-[#2a303b] bg-[#101318] pr-7 pl-8 text-xs text-white placeholder-[#6d7686] focus:border-[#3b82f6] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear layer filter"
              className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded text-[#7f8897] hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Layer Tree */}
      <div role="tree" aria-label="Document layer hierarchy" className="flex-1 overflow-y-auto py-1">
        {layers.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#7f8897]">
            No layers yet. Use the toolbar to draw a shape or import an SVG.
          </div>
        ) : (
          renderTree(layers, 0, false)
        )}
      </div>

      {/* Selected Layer Quick Action Bar */}
      <div className="flex h-10 shrink-0 items-center justify-between border-t border-[#252a33] px-2">
        <span className="truncate pl-1 text-[11px] text-[#7f8897]">
          {selectedId ? 'Order & actions' : 'Select a layer'}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => selectedId && onReorderStep(selectedId, 'up')}
            aria-label="Move selected layer forward"
            title="Bring Forward"
            className="flex h-7 w-7 items-center justify-center rounded text-[#a4adbc] transition-colors hover:bg-[#222731] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => selectedId && onReorderStep(selectedId, 'down')}
            aria-label="Move selected layer backward"
            title="Send Backward"
            className="flex h-7 w-7 items-center justify-center rounded text-[#a4adbc] transition-colors hover:bg-[#222731] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => selectedId && onDuplicate(selectedId)}
            aria-label="Duplicate selected layer"
            title="Duplicate (Ctrl+D)"
            className="flex h-7 w-7 items-center justify-center rounded text-[#a4adbc] transition-colors hover:bg-[#222731] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedId}
            onClick={() => selectedId && onDelete(selectedId)}
            aria-label="Delete selected layer"
            title="Delete (Backspace)"
            className="flex h-7 w-7 items-center justify-center rounded text-[#a4adbc] transition-colors hover:bg-[#3b1d22] hover:text-[#f87171] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
