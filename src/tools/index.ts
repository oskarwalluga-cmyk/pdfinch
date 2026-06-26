import type { ToolDef } from './types';
import { mergeTool } from './merge';
import { splitTool } from './split';
import { reorderTool } from './reorder';
import { rotateTool } from './rotate';
import { imagesToPdfTool } from './images-to-pdf';
import { pdfToImagesTool } from './pdf-to-images';
import { extractTextTool } from './extract-text';
import { pageNumbersTool } from './page-numbers';
import { watermarkTool } from './watermark';
import { compressTool } from './compress';

export const tools: ToolDef[] = [
  mergeTool,
  splitTool,
  reorderTool,
  rotateTool,
  imagesToPdfTool,
  pdfToImagesTool,
  extractTextTool,
  pageNumbersTool,
  watermarkTool,
  compressTool,
];

export function getTool(id: string): ToolDef | undefined {
  return tools.find((t) => t.id === id);
}

export type { ToolDef };
