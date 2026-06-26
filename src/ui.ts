import { el, clear } from './util';
import { isPro, PRO_PRICE } from './pro';

/** A reusable drag-and-drop file input zone. */
export function createDropzone(opts: {
  accept: string;
  multiple: boolean;
  label: string;
  hint: string;
  onFiles: (files: File[]) => void;
}): HTMLElement {
  const input = el('input', {
    type: 'file',
    accept: opts.accept,
    multiple: opts.multiple,
    style: 'display:none',
  });
  input.addEventListener('change', () => {
    if (input.files && input.files.length) {
      opts.onFiles([...input.files]);
      input.value = '';
    }
  });

  const zone = el(
    'div',
    {
      class: 'dropzone',
      role: 'button',
      tabIndex: 0,
      'aria-label': opts.label,
    } as any,
    [
      el('span', { class: 'dz-emoji', 'aria-hidden': 'true' } as any, ['📄']),
      el('div', {}, [el('strong', {}, [opts.label])]),
      el('div', { class: 'hint' }, [opts.hint]),
      input,
    ],
  );

  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('dragover');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e: DragEvent) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const files = e.dataTransfer?.files;
    if (files && files.length) opts.onFiles([...files]);
  });

  return zone;
}

export type StatusKind = 'info' | 'error' | 'ok';

/** A status line element with a setter. */
export function createStatus(): { node: HTMLElement; set: (msg: string, kind?: StatusKind, busy?: boolean) => void; hide: () => void } {
  const node = el('div', { class: 'status', role: 'status', 'aria-live': 'polite' } as any);
  function set(msg: string, kind: StatusKind = 'info', busy = false) {
    clear(node);
    node.className = `status show ${kind}`;
    if (busy) node.append(el('span', { class: 'spinner' }));
    node.append(document.createTextNode(msg));
  }
  function hide() {
    node.className = 'status';
    clear(node);
  }
  return { node, set, hide };
}

/** Standard panel wrapper. */
export function panel(...children: (Node | string)[]): HTMLElement {
  return el('div', { class: 'panel' }, children);
}

/** A small inline upsell banner for use inside Pro tools. */
export function upsell(onUpgrade: () => void, blurb: string): HTMLElement {
  return el('div', { class: 'upsell' }, [
    el('div', { class: 'grow' }, [
      el('h4', {}, ['This is a Pro tool']),
      el('p', {}, [blurb + ` Unlock everything for a one-time ${PRO_PRICE}.`]),
    ]),
    el('button', { class: 'btn btn-primary', onclick: onUpgrade }, ['Upgrade to Pro']),
  ]);
}

/** Wrap tool content; if the tool is Pro and the user isn't, render a gate. */
export function proGate(
  isProTool: boolean,
  blurb: string,
  onUpgrade: () => void,
  render: () => HTMLElement,
): HTMLElement {
  if (isProTool && !isPro()) {
    return el('div', {}, [upsell(onUpgrade, blurb)]);
  }
  const wrap = el('div', {});
  if (isProTool) {
    // Pro user using a pro tool: small confirmation chip.
    wrap.append(
      el('div', { class: 'status show ok', style: 'margin-bottom:14px' } as any, ['✓ Pro unlocked']),
    );
  }
  wrap.append(render());
  return wrap;
}
