import { el, clear, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel, proGate } from '../ui';
import { loadPdfDocument, renderPageToCanvas, type PdfDoc } from '../pdfjs';
import type { ToolDef } from './types';

export const pdfToImagesTool: ToolDef = {
  id: 'pdf-to-images',
  name: 'PDF → Images',
  tagline: 'Render every page to a PNG and download them.',
  pro: true,
  icon: '<rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M3 14l5-4 4 3 3-2 6 5" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/>',
  render(root, ctx) {
    root.append(
      proGate(
        true,
        'Export each PDF page as a high-resolution PNG image.',
        ctx.requestUpgrade,
        () => buildUi(),
      ),
    );

    function buildUi(): HTMLElement {
      const container = el('div', {});
      let pdfDoc: PdfDoc | null = null;
      let fileName = 'page';

      const status = createStatus();
      const gridWrap = el('div', {});
      const controls = el('div', {});

      const scaleSel = el('select', {}, [
        el('option', { value: '1.5' }, ['Standard (1.5×)']),
        el('option', { value: '2', selected: true } as any, ['High (2×)']),
        el('option', { value: '3' }, ['Very high (3×)']),
      ]) as HTMLSelectElement;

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
        fileName = baseName(f.name);
        status.set('Rendering pages…', 'info', true);
        try {
          const buf = await f.arrayBuffer();
          pdfDoc = await loadPdfDocument(buf);
          renderPreviews();
          renderControls();
          status.set(`Rendered ${pdfDoc.numPages} page(s). Download below.`, 'ok');
        } catch (err) {
          console.error(err);
          status.set('Could not open that PDF.', 'error');
        }
      }

      function renderPreviews() {
        clear(gridWrap);
        const grid = el('div', { class: 'thumb-grid' });
        gridWrap.append(grid);
        for (let i = 1; i <= pdfDoc!.numPages; i++) {
          const slot = el('div', { style: 'flex:1;display:grid;place-items:center;background:#fff;min-height:0' });
          const dl = el('button', { class: 'mini-btn', style: 'position:absolute;top:5px;right:5px', title: `Download page ${i}` } as any, ['⬇']);
          const cell = el('div', { class: 'thumb', style: 'cursor:default' } as any, [
            slot,
            el('div', { class: 'pg-label' }, [`Page ${i}`]),
            dl,
          ]);
          grid.append(cell);
          renderPageToCanvas(pdfDoc!, i, 200)
            .then((c) => slot.replaceChildren(c))
            .catch(() => (slot.textContent = '⚠'));
          dl.addEventListener('click', () => downloadPage(i));
        }
      }

      async function downloadPage(i: number) {
        const scale = parseFloat(scaleSel.value);
        const page = await pdfDoc!.getPage(i);
        const targetWidth = page.getViewport({ scale: 1 }).width * scale;
        const canvas = await renderPageToCanvas(pdfDoc!, i, targetWidth);
        await new Promise<void>((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) downloadBlob(blob, `${fileName}-p${String(i).padStart(2, '0')}.png`);
            resolve();
          }, 'image/png');
        });
      }

      function renderControls() {
        clear(controls);
        const allBtn = el('button', { class: 'btn btn-primary' }, ['Download all pages as PNG']);
        allBtn.addEventListener('click', async () => {
          allBtn.disabled = true;
          status.set('Exporting all pages…', 'info', true);
          try {
            for (let i = 1; i <= pdfDoc!.numPages; i++) {
              await downloadPage(i);
            }
            status.set(`Downloaded ${pdfDoc!.numPages} PNG file(s).`, 'ok');
          } catch (err) {
            console.error(err);
            status.set('Export failed.', 'error');
          } finally {
            allBtn.disabled = false;
          }
        });
        controls.append(
          panel(
            el('label', { class: 'field' }, [el('span', {}, ['Resolution']), scaleSel]),
            el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [allBtn]),
            el('p', { class: 'muted', style: 'margin:12px 0 0' } as any, [
              'Tip: hover any page thumbnail and click ⬇ to download just that page.',
            ]),
          ),
        );
      }

      container.append(panel(dz, status.node), gridWrap, controls);
      return container;
    }
  },
};
