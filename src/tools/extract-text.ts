import { el, downloadBlob, baseName } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import { loadPdfDocument } from '../pdfjs';
import type { ToolDef } from './types';

export const extractTextTool: ToolDef = {
  id: 'extract-text',
  name: 'Extract text',
  tagline: 'Pull selectable text out of a PDF and save it as .txt.',
  pro: false,
  icon: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  render(root) {
    let fileName = 'document';
    const status = createStatus();
    const output = el('textarea', {
      class: 'text-output',
      readOnly: true,
      placeholder: 'Extracted text will appear here…',
    }) as HTMLTextAreaElement;

    const dlBtn = el('button', { class: 'btn', disabled: true }, ['Download .txt']);
    const copyBtn = el('button', { class: 'btn', disabled: true }, ['Copy to clipboard']);

    const dz = createDropzone({
      accept: 'application/pdf,.pdf',
      multiple: false,
      label: 'Drop a PDF here or click to choose',
      hint: 'Text-based PDFs work best (not scans)',
      onFiles: (files) => extract(files[0]),
    });

    async function extract(f: File) {
      if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
        status.set('Please choose a PDF file.', 'error');
        return;
      }
      fileName = baseName(f.name);
      status.set('Extracting text…', 'info', true);
      output.value = '';
      try {
        const buf = await f.arrayBuffer();
        const doc = await loadPdfDocument(buf);
        const parts: string[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const content = await page.getTextContent();
          const text = content.items
            .map((it: any) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+\n/g, '\n');
          parts.push(`--- Page ${i} ---\n${text.trim()}`);
        }
        const full = parts.join('\n\n');
        output.value = full;
        const hasText = full.replace(/--- Page \d+ ---/g, '').trim().length > 0;
        if (hasText) {
          dlBtn.disabled = false;
          copyBtn.disabled = false;
          status.set(`Extracted text from ${doc.numPages} page(s).`, 'ok');
        } else {
          dlBtn.disabled = true;
          copyBtn.disabled = true;
          status.set('No selectable text found — this looks like a scanned/image PDF.', 'error');
        }
      } catch (err) {
        console.error(err);
        status.set('Could not extract text from that PDF.', 'error');
      }
    }

    dlBtn.addEventListener('click', () => {
      const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' });
      downloadBlob(blob, `${fileName}.txt`);
    });
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(output.value);
        status.set('Copied to clipboard.', 'ok');
      } catch {
        output.select();
        status.set('Select-all done — press Ctrl/Cmd+C to copy.', 'info');
      }
    });

    root.append(
      panel(
        dz,
        output,
        el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [dlBtn, copyBtn]),
        status.node,
      ),
    );
  },
};
