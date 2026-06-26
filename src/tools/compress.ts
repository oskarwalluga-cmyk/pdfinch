import { PDFDocument } from 'pdf-lib';
import { el, downloadBlob, baseName, formatBytes } from '../util';
import { createDropzone, createStatus, panel, proGate } from '../ui';
import { loadPdfDocument, renderPageToCanvas, type PdfDoc } from '../pdfjs';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

export const compressTool: ToolDef = {
  id: 'compress',
  name: 'Compress (basic)',
  tagline: 'Re-save to shrink a PDF, with an optional image down-sampling pass.',
  pro: true,
  icon: '<path d="M12 3v6m0 0l-3-3m3 3l3-3M12 21v-6m0 0l-3 3m3-3l3 3M3 12h18" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    root.append(
      proGate(true, 'Reduce file size with a basic re-save and image down-sampling.', ctx.requestUpgrade, () =>
        buildUi(),
      ),
    );

    function buildUi(): HTMLElement {
      const container = el('div', {});
      let file: File | null = null;
      let srcBuf: ArrayBuffer | null = null;
      const status = createStatus();

      const dz = createDropzone({
        accept: 'application/pdf,.pdf',
        multiple: false,
        label: 'Drop a PDF here or click to choose',
        hint: 'Single PDF',
        onFiles: async (files) => {
          const f = files[0];
          if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
            status.set('Please choose a PDF file.', 'error');
            return;
          }
          file = f;
          srcBuf = await f.arrayBuffer();
          status.set(`Loaded ${f.name} — ${formatBytes(f.size)}.`, 'ok');
        },
      });

      const modeSel = el('select', {}, [
        el('option', { value: 'resave', selected: true } as any, ['Re-save (lossless cleanup)']),
        el('option', { value: 'rasterize' }, ['Down-sample (rasterize image-heavy pages)']),
      ]) as HTMLSelectElement;

      const dpiSel = el('select', {}, [
        el('option', { value: '96' }, ['96 DPI (smallest)']),
        el('option', { value: '120', selected: true } as any, ['120 DPI (balanced)']),
        el('option', { value: '150' }, ['150 DPI (clearer)']),
      ]) as HTMLSelectElement;

      const qualityInput = el('input', { type: 'number', min: '30', max: '95', value: '70' }) as HTMLInputElement;

      const note = el('p', { class: 'muted', style: 'margin:12px 0 0' } as any, [
        'This is a basic compressor. “Re-save” strips redundant data; “Down-sample” rasterizes each page to a JPEG at the chosen DPI — great for scans, but it removes selectable text. Advanced font subsetting and per-object compression are on the roadmap.',
      ]);

      async function resave() {
        const doc = await PDFDocument.load(srcBuf!, { ignoreEncryption: true });
        if (ctx.addStamp) await stampAsync(doc);
        return doc.save({ useObjectStreams: true });
      }

      async function rasterize() {
        const pdfDoc: PdfDoc = await loadPdfDocument(srcBuf!);
        const out = await PDFDocument.create();
        const dpi = parseInt(dpiSel.value, 10);
        const quality = Math.max(0.3, Math.min(0.95, (parseInt(qualityInput.value, 10) || 70) / 100));
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const pt = page.getViewport({ scale: 1 });
          // pt is in PDF points (72 per inch). Target px width for chosen DPI.
          const targetWidth = (pt.width / 72) * dpi;
          const canvas = await renderPageToCanvas(pdfDoc, i, targetWidth);
          const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
          const jpegBytes = await fetch(jpegDataUrl).then((r) => r.arrayBuffer());
          const img = await out.embedJpg(jpegBytes);
          const newPage = out.addPage([pt.width, pt.height]);
          newPage.drawImage(img, { x: 0, y: 0, width: pt.width, height: pt.height });
        }
        if (ctx.addStamp) await stampAsync(out);
        return out.save();
      }

      async function run() {
        if (!srcBuf || !file) {
          status.set('Add a PDF first.', 'error');
          return;
        }
        status.set('Compressing…', 'info', true);
        try {
          const bytes = modeSel.value === 'rasterize' ? await rasterize() : await resave();
          const before = file.size;
          const after = bytes.byteLength;
          const pct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
          downloadBlob(bytes, `${baseName(file.name)}-compressed.pdf`);
          if (after < before) {
            status.set(`Done: ${formatBytes(before)} → ${formatBytes(after)} (${pct}% smaller).`, 'ok');
          } else {
            status.set(
              `Done: ${formatBytes(before)} → ${formatBytes(after)}. This PDF was already well-optimized; try the down-sample mode for image-heavy files.`,
              'info',
            );
          }
        } catch (err) {
          console.error(err);
          status.set('Compression failed.', 'error');
        }
      }

      container.append(
        panel(
          dz,
          el('label', { class: 'field', style: 'margin-top:16px' } as any, [
            el('span', {}, ['Mode']),
            modeSel,
          ]),
          el('div', { class: 'inline-fields' }, [
            el('label', { class: 'field' }, [el('span', {}, ['Down-sample DPI']), dpiSel]),
            el('label', { class: 'field' }, [el('span', {}, ['JPEG quality (%)']), qualityInput]),
          ]),
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [
            el('button', { class: 'btn btn-primary', onclick: run }, ['Compress & download']),
          ]),
          note,
          status.node,
        ),
      );
      return container;
    }
  },
};
