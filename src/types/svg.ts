export type SvgTag =
  | 'g'
  | 'rect'
  | 'ellipse'
  | 'circle'
  | 'line'
  | 'path'
  | 'polygon'
  | 'polyline'
  | 'text';

export interface SvgNode {
  id: string;
  tag: SvgTag;
  name: string;
  visible: boolean;
  locked: boolean;
  expanded?: boolean;
  attrs: Record<string, string>;
  text?: string;
  children?: SvgNode[];
}

export interface SvgDocument {
  title: string;
  width: number;
  height: number;
  background: string;
  layers: SvgNode[];
}

export type EditorTool =
  | 'select'
  | 'hand'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'text'
  | 'group';

export type OrderDirection = 'up' | 'down' | 'front' | 'back';

export type DropPosition = 'before' | 'after' | 'inside';

export interface ColorSwatch {
  hex: string;
  count: number;
}

export interface LayerStats {
  groups: number;
  shapes: number;
  texts: number;
  total: number;
}

export interface ParsedTransform {
  tx: number;
  ty: number;
  rotate: number;
  cx: number;
  cy: number;
}

export interface ReferenceOverlayState {
  enabled: boolean;
  opacity: number;
  position: 'behind' | 'front';
  splitCompare: boolean;
  splitPercent: number;
}
