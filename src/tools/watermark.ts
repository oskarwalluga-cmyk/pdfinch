import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { el, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel, proGate } from '../ui';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

export const watermarkTool: ToolDef = {
  id: 'watermark',
  name: 'Watermark / stamp',
  tagline: 'Add a diagonal or centered text watermark with opacity.',
  pro: true,
  icon: '<rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M7 17L17 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.7"/><path d="M9 19L19 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.4"/>',
  render(root, ctx) {
    root.append(
      proGate(true, 'Stamp confidential / draft watermarks across every page.', ctx.requestUpgrade, () =>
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
          status.set(`Loaded ${f.name}.`, 'ok');
        },
      });

      const textInput = el('input', { type: 'text', value: 'CONFIDENTIAL' }) as HTMLInputElement;
      const styleSel = el('select', {}, [
        el('option', { value: 'diagonal', selected: true } as any, ['Diagonal']),
        el('option', { value: 'center' }, ['Centered horizontal']),
      ]) as HTMLSelectElement;
      const opacityInput = el('input', { type: 'number', min: '5', max: '100', value: '20' }) as HTMLInputElement;
      const sizeInput = el('input', { type: 'number', min: '10', max: '160', value: '60' }) as HTMLInputElement;

      async function apply() {
        if (!srcBuf) {
          status.set('Add a PDF first.', 'error');
          return;
        }
        const text = textInput.value.trim();
        if (!text) {
          status.set('Enter some watermark text.', 'error');
          return;
        }
        status.set('Applying watermark…', 'info', true);
        try {
          const doc = await PDFDocument.load(srcBuf, { ignoreEncryption: true });
          const font = await doc.embedFont(StandardFonts.HelveticaBold);
          const opacity = Math.max(0.05, Math.min(1, (parseInt(opacityInput.value, 10) || 20) / 100));
          const size = Math.max(10, Math.min(160, parseInt(sizeInput.value, 10) || 60));
          const diagonal = styleSel.value === 'diagonal';
          for (const page of doc.getPages()) {
            const { width, height } = page.getSize();
            const tw = font.widthOfTextAtSize(text, size);
            if (diagonal) {
              page.drawText(text, {
                x: width / 2 - (tw / 2) * Math.cos(Math.PI / 4),
                y: height / 2 - (tw / 2) * Math.sin(Math.PI / 4),
                size,
                font,
                color: rgb(0.45, 0.45, 0.45),
                opacity,
                rotate: degrees(45),
              });
            } else {
              page.drawText(text, {
                x: (width - tw) / 2,
                y: height / 2 - size / 2,
                size,
                font,
                color: rgb(0.45, 0.45, 0.45),
                opacity,
              });
            }
          }
          if (ctx.addStamp) await stampAsync(doc);
          const bytes = await doc.save();
          downloadBlob(bytes, `${baseName(file!.name)}-watermarked.pdf`);
          status.set('Watermark applied to all pages.', 'ok');
        } catch (err) {
          console.error(err);
          status.set('Could not apply watermark.', 'error');
        }
      }

      container.append(
        panel(
          dz,
          el('label', { class: 'field', style: 'margin-top:16px' } as any, [
            el('span', {}, ['Watermark text']),
            textInput,
          ]),
          el('div', { class: 'inline-fields' }, [
            el('label', { class: 'field' }, [el('span', {}, ['Style']), styleSel]),
            el('label', { class: 'field' }, [el('span', {}, ['Opacity (%)']), opacityInput]),
            el('label', { class: 'field' }, [el('span', {}, ['Font size']), sizeInput]),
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
