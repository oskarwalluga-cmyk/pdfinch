import { PDFDocument } from 'pdf-lib';
import { el, clear, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import { loadPdfDocument, renderPageToCanvas, type PdfDoc } from '../pdfjs';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

interface PageState {
  origIndex: number; // 0-based index in source
  del: boolean;
}

export const reorderTool: ToolDef = {
  id: 'reorder',
  name: 'Reorder & delete pages',
  tagline: 'Drag thumbnails to reorder, mark pages to delete, export.',
  pro: false,
  icon: '<rect x="3" y="3" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.7" fill="none"/><rect x="14" y="3" width="7" height="9" rx="1.5" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M7 16v4m-2-2l2 2 2-2M17 20v-4m-2 2l2-2 2 2" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    let file: File | null = null;
    let srcBuf: ArrayBuffer | null = null;
    let pdfDoc: PdfDoc | null = null;
    let pages: PageState[] = [];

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
      status.set('Rendering thumbnails…', 'info', true);
      try {
        srcBuf = await f.arrayBuffer();
        pdfDoc = await loadPdfDocument(srcBuf);
        file = f;
        pages = Array.from({ length: pdfDoc.numPages }, (_, i) => ({ origIndex: i, del: false }));
        await renderGrid();
        status.hide();
        renderActions();
      } catch (err) {
        console.error(err);
        status.set('Could not open that PDF.', 'error');
      }
    }

    async function renderGrid() {
      clear(gridWrap);
      const grid = el('div', { class: 'thumb-grid' });
      gridWrap.append(grid);
      // Render placeholders first, then fill canvases.
      pages.forEach((p, idx) => {
        const cell = buildCell(p, idx);
        grid.append(cell.node);
        // Lazily render the page canvas.
        renderPageToCanvas(pdfDoc!, p.origIndex + 1, 200)
          .then((canvas) => {
            canvas.setAttribute('aria-hidden', 'true');
            cell.canvasSlot.replaceChildren(canvas);
          })
          .catch(() => {
            cell.canvasSlot.textContent = '⚠';
          });
      });
    }

    function buildCell(p: PageState, idx: number) {
      const canvasSlot = el('div', {
        style: 'flex:1;display:grid;place-items:center;background:#fff;min-height:0;color:#aaa',
      });
      const node = el(
        'div',
        {
          class: 'thumb' + (p.del ? ' marked-delete' : ''),
          draggable: true,
          tabIndex: 0,
          role: 'button',
          title: p.del ? 'Marked for deletion — click to keep' : 'Click to mark for deletion',
          'aria-pressed': String(p.del),
        } as any,
        [
          canvasSlot,
          el('div', { class: 'pg-label' }, [`Page ${p.origIndex + 1}`]),
        ],
      );
      if (p.del) node.append(el('span', { class: 'del-flag' }, ['DELETE']));

      const toggle = () => {
        p.del = !p.del;
        node.classList.toggle('marked-delete', p.del);
        node.setAttribute('aria-pressed', String(p.del));
        node.querySelector('.del-flag')?.remove();
        if (p.del) node.append(el('span', { class: 'del-flag' }, ['DELETE']));
        updateCount();
      };
      node.addEventListener('click', toggle);
      node.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });

      // Drag to reorder
      node.addEventListener('dragstart', (e) => {
        (e.dataTransfer as DataTransfer).setData('text/plain', String(idx));
        node.classList.add('dragging');
      });
      node.addEventListener('dragend', () => node.classList.remove('dragging'));
      node.addEventListener('dragover', (e) => {
        e.preventDefault();
        node.classList.add('drop-target');
      });
      node.addEventListener('dragleave', () => node.classList.remove('drop-target'));
      node.addEventListener('drop', (e) => {
        e.preventDefault();
        node.classList.remove('drop-target');
        const from = parseInt((e.dataTransfer as DataTransfer).getData('text/plain'), 10);
        if (!Number.isNaN(from) && from !== idx) {
          const [moved] = pages.splice(from, 1);
          pages.splice(idx, 0, moved);
          renderGrid();
        }
      });

      return { node, canvasSlot };
    }

    const countLabel = el('span', { class: 'muted' });
    function updateCount() {
      const keep = pages.filter((p) => !p.del).length;
      countLabel.textContent = `${keep} page(s) will be kept, ${pages.length - keep} deleted.`;
    }

    function renderActions() {
      clear(actions);
      const exportBtn = el('button', { class: 'btn btn-primary' }, ['Export PDF']);
      exportBtn.addEventListener('click', exportPdf);
      actions.append(
        panel(
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [exportBtn, countLabel]),
          status.node,
        ),
      );
      updateCount();
    }

    async function exportPdf() {
      const keep = pages.filter((p) => !p.del);
      if (!keep.length) {
        status.set('You can’t delete every page.', 'error');
        return;
      }
      status.set('Building PDF…', 'info', true);
      try {
        const src = await PDFDocument.load(srcBuf!, { ignoreEncryption: true });
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, keep.map((p) => p.origIndex));
        copied.forEach((p) => out.addPage(p));
        if (ctx.addStamp) await stampAsync(out);
        const bytes = await out.save();
        downloadBlob(bytes, `${baseName(file!.name)}-edited.pdf`);
        status.set(`Exported ${keep.length} page(s) in your chosen order.`, 'ok');
      } catch (err) {
        console.error(err);
        status.set('Export failed.', 'error');
      }
    }

    root.append(panel(dz, status.node), gridWrap, actions);
  },
};
