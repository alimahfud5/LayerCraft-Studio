import React from 'react';
import {
  Circle,
  FolderPlus,
  Hand,
  Minus,
  MousePointer2,
  Square,
  Type,
} from 'lucide-react';
import type { EditorTool } from '../types/svg';

interface ToolRailProps {
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  onAddGroup: () => void;
}

const TOOLS: Array<{
  id: EditorTool;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'select', label: 'Select & Move', shortcut: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Pan Canvas', shortcut: 'H', icon: Hand },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: Square },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
];

export const ToolRail: React.FC<ToolRailProps> = ({
  activeTool,
  onSelectTool,
  onAddGroup,
}) => {
  return (
    <aside
      aria-label="Vector tools"
      className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-[#252a33] bg-[#14171c] py-2"
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => onSelectTool(tool.id)}
            aria-label={`${tool.label} (${tool.shortcut})`}
            aria-pressed={active}
            title={`${tool.label} (${tool.shortcut})`}
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              active
                ? 'bg-[#3b82f6] text-white'
                : 'text-[#9aa3b2] hover:bg-[#222731] hover:text-white'
            }`}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}

      <div className="my-1.5 h-px w-5 bg-[#2a303b]" aria-hidden="true" />

      <button
        type="button"
        onClick={onAddGroup}
        aria-label="New Layer Group"
        title="New Layer Group (G)"
        className="flex h-8 w-8 items-center justify-center rounded-md text-[#9aa3b2] transition-colors hover:bg-[#222731] hover:text-white"
      >
        <FolderPlus className="h-4 w-4" />
      </button>
    </aside>
  );
};
