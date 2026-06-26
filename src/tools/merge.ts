import { PDFDocument } from 'pdf-lib';
import { el, clear, downloadBlob, formatBytes } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

interface MergeItem {
  id: number;
  file: File;
  pages: number;
}

export const mergeTool: ToolDef = {
  id: 'merge',
  name: 'Merge PDFs',
  tagline: 'Combine several PDFs into one. Drag to reorder.',
  pro: false,
  icon: '<path d="M4 4h9l3 3v3M4 4v16h12v-4M4 4H3m13 6v10h5V10h-5zm0 0l-2-2" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    let items: MergeItem[] = [];
    let nextId = 1;

    const status = createStatus();
    const listWrap = el('div', {});
    const mergeBtn = el('button', { class: 'btn btn-primary', disabled: true }, ['Merge & download']);
    const clearBtn = el('button', { class: 'btn', disabled: true }, ['Clear all']);

    const dz = createDropzone({
      accept: 'application/pdf,.pdf',
      multiple: true,
      label: 'Drop PDF files here or click to choose',
      hint: 'Add two or more PDFs',
      onFiles: addFiles,
    });

    async function addFiles(files: File[]) {
      const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      if (!pdfs.length) {
        status.set('Those weren’t PDF files.', 'error');
        return;
      }
      for (const file of pdfs) {
        let pages = 0;
        try {
          const buf = await file.arrayBuffer();
          const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
          pages = doc.getPageCount();
        } catch {
          pages = 0;
        }
        items.push({ id: nextId++, file, pages });
      }
      status.hide();
      renderList();
    }

    function renderList() {
      clear(listWrap);
      mergeBtn.disabled = items.length < 1;
      clearBtn.disabled = items.length === 0;
      if (!items.length) {
        listWrap.append(el('div', { class: 'empty' }, ['No files yet — add some PDFs above.']));
        return;
      }
      const ul = el('ul', { class: 'file-list' });
      items.forEach((item, idx) => {
        const li = el('li', { class: 'file-item', draggable: true } as any, [
          el('span', { class: 'grip', title: 'Drag to reorder', 'aria-hidden': 'true' } as any, ['⠿']),
          el('span', { class: 'fi-name', title: item.file.name }, [`${idx + 1}. ${item.file.name}`]),
          el('span', { class: 'fi-meta' }, [
            `${item.pages || '?'} pg · ${formatBytes(item.file.size)}`,
          ]),
          el('button', {
            class: 'mini-btn',
            title: 'Move up',
            disabled: idx === 0,
            onclick: () => move(idx, idx - 1),
          } as any, ['↑']),
          el('button', {
            class: 'mini-btn',
            title: 'Move down',
            disabled: idx === items.length - 1,
            onclick: () => move(idx, idx + 1),
          } as any, ['↓']),
          el('button', {
            class: 'mini-btn',
            title: 'Remove',
            onclick: () => {
              items = items.filter((x) => x.id !== item.id);
              renderList();
            },
          } as any, ['✕']),
        ]);

        // Native drag reordering
        li.addEventListener('dragstart', (e) => {
          (e.dataTransfer as DataTransfer).setData('text/plain', String(idx));
          li.classList.add('dragging');
        });
        li.addEventListener('dragend', () => li.classList.remove('dragging'));
        li.addEventListener('dragover', (e) => {
          e.preventDefault();
          li.classList.add('drop-target');
        });
        li.addEventListener('dragleave', () => li.classList.remove('drop-target'));
        li.addEventListener('drop', (e) => {
          e.preventDefault();
          li.classList.remove('drop-target');
          const from = parseInt((e.dataTransfer as DataTransfer).getData('text/plain'), 10);
          if (!Number.isNaN(from) && from !== idx) move(from, idx);
        });

        ul.append(li);
      });
      listWrap.append(ul);
    }

    function move(from: number, to: number) {
      if (to < 0 || to >= items.length) return;
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
      renderList();
    }

    mergeBtn.addEventListener('click', async () => {
      if (!items.length) return;
      mergeBtn.disabled = true;
      status.set('Merging…', 'info', true);
      try {
        const out = await PDFDocument.create();
        for (const item of items) {
          const buf = await item.file.arrayBuffer();
          const src = await PDFDocument.load(buf, { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        }
        if (ctx.addStamp) await stampAsync(out);
        const bytes = await out.save();
        downloadBlob(bytes, 'pdfinch-merged.pdf');
        status.set(`Merged ${items.length} file(s) into one PDF (${out.getPageCount()} pages).`, 'ok');
      } catch (err) {
        console.error(err);
        status.set('Something went wrong while merging. Is one of the files corrupt?', 'error');
      } finally {
        mergeBtn.disabled = items.length < 1;
      }
    });

    clearBtn.addEventListener('click', () => {
      items = [];
      status.hide();
      renderList();
    });

    renderList();
    root.append(
      panel(
        dz,
        listWrap,
        el('div', { class: 'btn-row' }, [mergeBtn, clearBtn]),
        status.node,
      ),
    );
  },
};
