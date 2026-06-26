// Centralised pdf.js loader for Vite.
//
// We import the worker as a URL via Vite's `?url` suffix and hand it to pdf.js
// through `workerSrc`. This bundles the worker into the build so the app works
// fully offline (no CDN fetch), under Tauri's file:// scheme as well.
import * as pdfjsLib from 'pdfjs-dist';
// The `.mjs` worker is the ES-module build that ships with pdfjs-dist v4.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjsLib };

export type PdfDoc = Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;

/** Load a pdf.js document from raw bytes. Clones the buffer so the
 *  original ArrayBuffer stays usable by pdf-lib afterwards. */
export async function loadPdfDocument(data: ArrayBuffer | Uint8Array): Promise<PdfDoc> {
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const task = pdfjsLib.getDocument({ data: bytes });
  return task.promise;
}

/** Render a single page to a canvas at the given target width (px). */
export async function renderPageToCanvas(
  doc: PdfDoc,
  pageNumber: number,
  targetWidth: number,
  rotationOffset = 0,
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1, rotation: (page.rotate + rotationOffset) % 360 });
  const scale = targetWidth / baseViewport.width;
  const viewport = page.getViewport({ scale, rotation: (page.rotate + rotationOffset) % 360 });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d')!;
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}
