import { PDFDocument } from 'pdf-lib';
import { el, clear, downloadBlob, parseRanges, baseName } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

export const splitTool: ToolDef = {
  id: 'split',
  name: 'Split / extract pages',
  tagline: 'Pull out page ranges, or split every N pages.',
  pro: false,
  icon: '<path d="M7 3v18M3 7h18M3 17h18" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M14 8l3 4-3 4" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    let file: File | null = null;
    let srcDoc: PDFDocument | null = null;
    let pageCount = 0;

    const status = createStatus();
    const controls = el('div', {});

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
      status.set('Reading…', 'info', true);
      try {
        const buf = await f.arrayBuffer();
        srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
        pageCount = srcDoc.getPageCount();
        file = f;
        status.hide();
        renderControls();
      } catch (err) {
        console.error(err);
        status.set('Could not read that PDF.', 'error');
      }
    }

    function renderControls() {
      clear(controls);
      if (!srcDoc || !file) return;

      const rangeInput = el('input', {
        type: 'text',
        placeholder: 'e.g. 1-3,5,8-10',
        value: `1-${pageCount}`,
      }) as HTMLInputElement;

      const everyInput = el('input', { type: 'number', min: '1', value: '1', max: String(pageCount) }) as HTMLInputElement;

      const extractBtn = el('button', { class: 'btn btn-primary' }, ['Extract pages → PDF']);
      const splitBtn = el('button', { class: 'btn' }, ['Split every N pages']);

      extractBtn.addEventListener('click', async () => {
        try {
          const pages = parseRanges(rangeInput.value, pageCount);
          status.set('Extracting…', 'info', true);
          const out = await PDFDocument.create();
          const copied = await out.copyPages(srcDoc!, pages.map((p) => p - 1));
          copied.forEach((p) => out.addPage(p));
          if (ctx.addStamp) await stampAsync(out);
          const bytes = await out.save();
          downloadBlob(bytes, `${baseName(file!.name)}-extract.pdf`);
          status.set(`Extracted ${pages.length} page(s).`, 'ok');
        } catch (err: any) {
          status.set(err.message || 'Extraction failed.', 'error');
        }
      });

      splitBtn.addEventListener('click', async () => {
        const n = parseInt(everyInput.value, 10);
        if (!n || n < 1) {
          status.set('Enter a chunk size of 1 or more.', 'error');
          return;
        }
        status.set('Splitting…', 'info', true);
        try {
          let part = 0;
          for (let start = 0; start < pageCount; start += n) {
            part++;
            const out = await PDFDocument.create();
            const idxs: number[] = [];
            for (let i = start; i < Math.min(start + n, pageCount); i++) idxs.push(i);
            const copied = await out.copyPages(srcDoc!, idxs);
            copied.forEach((p) => out.addPage(p));
            if (ctx.addStamp) await stampAsync(out);
            const bytes = await out.save();
            downloadBlob(bytes, `${baseName(file!.name)}-part${String(part).padStart(2, '0')}.pdf`);
          }
          status.set(`Created ${part} file(s) of up to ${n} pages each.`, 'ok');
        } catch (err) {
          console.error(err);
          status.set('Split failed.', 'error');
        }
      });

      controls.append(
        panel(
          el('p', { class: 'muted', style: 'margin-top:0' } as any, [
            `${file!.name} — ${pageCount} page(s).`,
          ]),
          el('label', { class: 'field' }, [
            el('span', {}, ['Pages to extract']),
            rangeInput,
          ]),
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [extractBtn]),
        ),
        panel(
          el('label', { class: 'field' }, [
            el('span', {}, ['Or split into chunks of N pages']),
            everyInput,
          ]),
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [splitBtn]),
        ),
      );
    }

    root.append(panel(dz, status.node), controls);
  },
};
