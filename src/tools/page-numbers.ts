import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { el, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel, proGate } from '../ui';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

export const pageNumbersTool: ToolDef = {
  id: 'page-numbers',
  name: 'Add page numbers',
  tagline: 'Stamp page numbers in the position and format you choose.',
  pro: true,
  icon: '<rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M9 17h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><text x="12" y="13" font-size="8" fill="currentColor" text-anchor="middle" font-family="sans-serif">7</text>',
  render(root, ctx) {
    root.append(
      proGate(true, 'Number your pages with full control over position and style.', ctx.requestUpgrade, () =>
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
          status.set(`Loaded ${f.name}. Choose options and apply.`, 'ok');
        },
      });

      const posSel = el('select', {}, [
        el('option', { value: 'bottom-center', selected: true } as any, ['Bottom center']),
        el('option', { value: 'bottom-right' }, ['Bottom right']),
        el('option', { value: 'bottom-left' }, ['Bottom left']),
        el('option', { value: 'top-center' }, ['Top center']),
        el('option', { value: 'top-right' }, ['Top right']),
        el('option', { value: 'top-left' }, ['Top left']),
      ]) as HTMLSelectElement;

      const fmtSel = el('select', {}, [
        el('option', { value: 'n' }, ['1']),
        el('option', { value: 'n-of-n', selected: true } as any, ['1 / N']),
        el('option', { value: 'page-n' }, ['Page 1']),
        el('option', { value: 'page-n-of-n' }, ['Page 1 of N']),
      ]) as HTMLSelectElement;

      const sizeInput = el('input', { type: 'number', min: '6', max: '48', value: '11' }) as HTMLInputElement;
      const startInput = el('input', { type: 'number', min: '1', value: '1' }) as HTMLInputElement;

      function label(i: number, total: number): string {
        switch (fmtSel.value) {
          case 'n':
            return `${i}`;
          case 'page-n':
            return `Page ${i}`;
          case 'page-n-of-n':
            return `Page ${i} of ${total}`;
          case 'n-of-n':
          default:
            return `${i} / ${total}`;
        }
      }

      async function apply() {
        if (!srcBuf) {
          status.set('Add a PDF first.', 'error');
          return;
        }
        status.set('Adding page numbers…', 'info', true);
        try {
          const doc = await PDFDocument.load(srcBuf, { ignoreEncryption: true });
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const size = Math.max(6, Math.min(48, parseInt(sizeInput.value, 10) || 11));
          const start = Math.max(1, parseInt(startInput.value, 10) || 1);
          const pages = doc.getPages();
          const total = pages.length + start - 1;
          const margin = 28;
          pages.forEach((page, idx) => {
            const num = start + idx;
            const text = label(num, total);
            const tw = font.widthOfTextAtSize(text, size);
            const { width, height } = page.getSize();
            const [vpos, hpos] = posSel.value.split('-');
            let x = margin;
            if (hpos === 'center') x = (width - tw) / 2;
            else if (hpos === 'right') x = width - tw - margin;
            let y = vpos === 'top' ? height - margin : margin - size + 4;
            page.drawText(text, { x, y, size, font, color: rgb(0.25, 0.28, 0.27) });
          });
          if (ctx.addStamp) await stampAsync(doc);
          const bytes = await doc.save();
          downloadBlob(bytes, `${baseName(file!.name)}-numbered.pdf`);
          status.set(`Numbered ${pages.length} page(s).`, 'ok');
        } catch (err) {
          console.error(err);
          status.set('Could not add page numbers.', 'error');
        }
      }

      container.append(
        panel(
          dz,
          el('div', { class: 'inline-fields', style: 'margin-top:16px' } as any, [
            el('label', { class: 'field' }, [el('span', {}, ['Position']), posSel]),
            el('label', { class: 'field' }, [el('span', {}, ['Format']), fmtSel]),
          ]),
          el('div', { class: 'inline-fields' }, [
            el('label', { class: 'field' }, [el('span', {}, ['Font size']), sizeInput]),
            el('label', { class: 'field' }, [el('span', {}, ['Start at']), startInput]),
          ]),
          el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [
            el('button', { class: 'btn btn-primary', onclick: apply }, ['Apply & download']),
          ]),
          status.node,
        ),
      );
      return container;
    }
  },
};
