import { PDFDocument, PageSizes } from 'pdf-lib';
import { el, clear, downloadBlob, formatBytes } from '../util';
import { createDropzone, createStatus, panel } from '../ui';
import type { ToolDef } from './types';
import { stampAsync } from './stamp';

interface ImgItem {
  id: number;
  file: File;
  url: string;
}

export const imagesToPdfTool: ToolDef = {
  id: 'images-to-pdf',
  name: 'Images → PDF',
  tagline: 'Turn PNG/JPG images into a single PDF. Drag to reorder.',
  pro: false,
  icon: '<rect x="3" y="4" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.7" fill="none"/><circle cx="8.5" cy="9" r="1.6" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M5 16l4-4 3 3 3-3 4 4" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  render(root, ctx) {
    let items: ImgItem[] = [];
    let nextId = 1;

    const status = createStatus();
    const listWrap = el('div', {});

    const dz = createDropzone({
      accept: 'image/png,image/jpeg,.png,.jpg,.jpeg',
      multiple: true,
      label: 'Drop PNG / JPG images here or click to choose',
      hint: 'Add one or more images',
      onFiles: addFiles,
    });

    const pageSizeSel = el('select', {}, [
      el('option', { value: 'fit' }, ['Page fits each image']),
      el('option', { value: 'a4' }, ['A4 (image scaled to fit)']),
      el('option', { value: 'letter' }, ['US Letter (image scaled to fit)']),
    ]) as HTMLSelectElement;

    const marginInput = el('input', { type: 'number', min: '0', max: '100', value: '0' }) as HTMLInputElement;

    function addFiles(files: File[]) {
      const imgs = files.filter((f) => /^image\/(png|jpeg)$/.test(f.type) || /\.(png|jpe?g)$/i.test(f.name));
      if (!imgs.length) {
        status.set('Those weren’t PNG or JPG images.', 'error');
        return;
      }
      for (const file of imgs) {
        items.push({ id: nextId++, file, url: URL.createObjectURL(file) });
      }
      status.hide();
      renderList();
    }

    function renderList() {
      clear(listWrap);
      if (!items.length) {
        listWrap.append(el('div', { class: 'empty' }, ['No images yet.']));
        return;
      }
      const ul = el('ul', { class: 'file-list' });
      items.forEach((item, idx) => {
        const li = el('li', { class: 'file-item', draggable: true } as any, [
          el('span', { class: 'grip', 'aria-hidden': 'true' } as any, ['⠿']),
          el('img', { class: 'fi-thumb', src: item.url, alt: '' }),
          el('span', { class: 'fi-name', title: item.file.name }, [`${idx + 1}. ${item.file.name}`]),
          el('span', { class: 'fi-meta' }, [formatBytes(item.file.size)]),
          el('button', { class: 'mini-btn', title: 'Move up', disabled: idx === 0, onclick: () => move(idx, idx - 1) } as any, ['↑']),
          el('button', { class: 'mini-btn', title: 'Move down', disabled: idx === items.length - 1, onclick: () => move(idx, idx + 1) } as any, ['↓']),
          el('button', {
            class: 'mini-btn',
            title: 'Remove',
            onclick: () => {
              URL.revokeObjectURL(item.url);
              items = items.filter((x) => x.id !== item.id);
              renderList();
            },
          } as any, ['✕']),
        ]);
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

    async function build() {
      if (!items.length) {
        status.set('Add at least one image first.', 'error');
        return;
      }
      status.set('Building PDF…', 'info', true);
      try {
        const out = await PDFDocument.create();
        const mode = pageSizeSel.value;
        const margin = Math.max(0, Math.min(100, parseInt(marginInput.value, 10) || 0));
        for (const item of items) {
          const buf = await item.file.arrayBuffer();
          const isPng = item.file.type === 'image/png' || /\.png$/i.test(item.file.name);
          const img = isPng ? await out.embedPng(buf) : await out.embedJpg(buf);

          if (mode === 'fit') {
            const page = out.addPage([img.width + margin * 2, img.height + margin * 2]);
            page.drawImage(img, { x: margin, y: margin, width: img.width, height: img.height });
          } else {
            const size = mode === 'a4' ? PageSizes.A4 : PageSizes.Letter;
            const page = out.addPage(size);
            const maxW = size[0] - margin * 2;
            const maxH = size[1] - margin * 2;
            const scale = Math.min(maxW / img.width, maxH / img.height, 1);
            const w = img.width * scale;
            const h = img.height * scale;
            page.drawImage(img, {
              x: (size[0] - w) / 2,
              y: (size[1] - h) / 2,
              width: w,
              height: h,
            });
          }
        }
        if (ctx.addStamp) await stampAsync(out);
        const bytes = await out.save();
        downloadBlob(bytes, 'pdfinch-images.pdf');
        status.set(`Created a PDF from ${items.length} image(s).`, 'ok');
      } catch (err) {
        console.error(err);
        status.set('Could not build the PDF. Are all files valid PNG/JPG?', 'error');
      }
    }

    renderList();
    root.append(
      panel(
        dz,
        listWrap,
        el('div', { class: 'inline-fields', style: 'margin-top:16px' } as any, [
          el('label', { class: 'field' }, [el('span', {}, ['Page size']), pageSizeSel]),
          el('label', { class: 'field' }, [el('span', {}, ['Margin (pt)']), marginInput]),
        ]),
        el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [
          el('button', { class: 'btn btn-primary', onclick: build }, ['Create PDF & download']),
        ]),
        status.node,
      ),
    );
  },
};
