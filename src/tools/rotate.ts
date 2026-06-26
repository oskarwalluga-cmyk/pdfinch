import { PDFDocument, degrees } from 'pdf-lib';
import { el, clear, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import { loadPdfDocument, renderPageToCanvas, type PdfDoc } from '../pdfjs';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

interface PageRot {
  origIndex: number;
  rot: number; // 0/90/180/270 added rotation
  selected: boolean;
}

export const rotateTool: ToolDef = {
  id: 'rotate',
  name: 'Rotate pages',
  tagline: 'Select pages and rotate them 90°, 180° or 270°.',
  pro: false,
  icon: '<path d="M21 12a9 9 0 11-3-6.7M21 3v5h-5" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    let file: File | null = null;
    let srcBuf: ArrayBuffer | null = null;
    let pdfDoc: PdfDoc | null = null;
    let pages: PageRot[] = [];
    const cells = new Map<number, { node: HTMLElement; slot: HTMLElement }>();

    const status = createStatus();
    const gridWrap = el('div', {});
    const actions = el('div', {});

    const dz = createDropzone({
      accept: 'application/pdf,.pdf',
      multiple: false,
      label: 'Drop a PDF here or click to choose',
      hint: 'Single PDF',
      onFiles: (files) => loadFile(files[0]),
    });

    async function loadFile(f: File) {
      if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
        status.set('Please choose a PDF file.', 'error');
        return;
      }
      status.set('Rendering…', 'info', true);
      try {
        srcBuf = await f.arrayBuffer();
        pdfDoc = await loadPdfDocument(srcBuf);
        file = f;
        pages = Array.from({ length: pdfDoc.numPages }, (_, i) => ({ origIndex: i, rot: 0, selected: false }));
        renderGrid();
        status.hide();
        renderActions();
      } catch (err) {
        console.error(err);
        status.set('Could not open that PDF.', 'error');
      }
    }

    function renderGrid() {
      clear(gridWrap);
      cells.clear();
      const grid = el('div', { class: 'thumb-grid' });
      gridWrap.append(grid);
      pages.forEach((p, idx) => {
        const slot = el('div', { style: 'flex:1;display:grid;place-items:center;background:#fff;min-height:0' });
        const node = el(
          'div',
          { class: 'thumb', tabIndex: 0, role: 'button', 'aria-pressed': 'false' } as any,
          [slot, el('div', { class: 'pg-label' }, [`Page ${p.origIndex + 1}`])],
        );
        const select = () => {
          p.selected = !p.selected;
          node.classList.toggle('selected', p.selected);
          node.setAttribute('aria-pressed', String(p.selected));
        };
        node.addEventListener('click', select);
        node.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            select();
          }
        });
        grid.append(node);
        cells.set(idx, { node, slot });
        renderThumb(idx);
      });
    }

    function renderThumb(idx: number) {
      const p = pages[idx];
      const cell = cells.get(idx);
      if (!cell) return;
      renderPageToCanvas(pdfDoc!, p.origIndex + 1, 200, p.rot)
        .then((canvas) => {
          cell.slot.replaceChildren(canvas);
          cell.node.querySelector('.pg-rot')?.remove();
          if (p.rot !== 0) cell.node.append(el('span', { class: 'pg-rot' }, [`${p.rot}°`]));
        })
        .catch(() => {
          cell.slot.textContent = '⚠';
        });
    }

    function applyRotation(delta: number) {
      const targets = pages.some((p) => p.selected) ? pages.filter((p) => p.selected) : pages;
      targets.forEach((p) => {
        p.rot = (p.rot + delta + 360) % 360;
      });
      targets.forEach((p) => renderThumb(pages.indexOf(p)));
    }

    function renderActions() {
      clear(actions);
      const note = el('p', { class: 'muted', style: 'margin-top:0' } as any, [
        'Click pages to select them. With nothing selected, rotation applies to all pages.',
      ]);
      const r90 = el('button', { class: 'btn', onclick: () => applyRotation(90) }, ['Rotate 90° ↻']);
      const r180 = el('button', { class: 'btn', onclick: () => applyRotation(180) }, ['Rotate 180°']);
      const r270 = el('button', { class: 'btn', onclick: () => applyRotation(270) }, ['Rotate 270° ↺']);
      const exportBtn = el('button', { class: 'btn btn-primary', onclick: exportPdf }, ['Export PDF']);
      actions.append(
        panel(
          note,
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [r90, r180, r270, exportBtn]),
          status.node,
        ),
      );
    }

    async function exportPdf() {
      status.set('Building PDF…', 'info', true);
      try {
        const src = await PDFDocument.load(srcBuf!, { ignoreEncryption: true });
        const docPages = src.getPages();
        pages.forEach((p) => {
          if (p.rot !== 0) {
            const page = docPages[p.origIndex];
            const current = page.getRotation().angle;
            page.setRotation(degrees((current + p.rot) % 360));
          }
        });
        if (ctx.addStamp) await stampAsync(src);
        const bytes = await src.save();
        downloadBlob(bytes, `${baseName(file!.name)}-rotated.pdf`);
        status.set('Exported rotated PDF.', 'ok');
      } catch (err) {
        console.error(err);
        status.set('Export failed.', 'error');
      }
    }

    root.append(panel(dz, status.node), gridWrap, actions);
  },
};
