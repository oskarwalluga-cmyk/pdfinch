// Small shared helpers used across tools.

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v as string;
    else if (k === 'html') (node as HTMLElement).innerHTML = v as string;
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (v !== undefined && v !== null) {
      (node as any)[k] = v;
    }
  }
  for (const c of children) {
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

export function clear(node: HTMLElement) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Trigger a browser download of a Blob or byte array. */
export function downloadBlob(data: Blob | Uint8Array | ArrayBuffer, filename: string) {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([data instanceof Uint8Array ? data : new Uint8Array(data)], {
          type: 'application/octet-stream',
        });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke a tick later so the download has time to start.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function readFileAsArrayBuffer(file: File | Blob): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

/**
 * Parse a page-range string like "1-3,5,8-10" into a sorted, de-duplicated,
 * 1-based list of page numbers, clamped to [1, max]. Throws on malformed input.
 */
export function parseRanges(input: string, max: number): number[] {
  const out = new Set<number>();
  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) throw new Error('Enter at least one page or range.');
  for (const part of parts) {
    const m = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      let a = parseInt(m[1], 10);
      let b = parseInt(m[2], 10);
      if (a > b) [a, b] = [b, a];
      for (let i = a; i <= b; i++) if (i >= 1 && i <= max) out.add(i);
    } else if (/^\d+$/.test(part)) {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= max) out.add(n);
    } else {
      throw new Error(`Couldn't understand "${part}". Use pages like 1-3,5,8.`);
    }
  }
  const arr = [...out].sort((x, y) => x - y);
  if (arr.length === 0) throw new Error('No valid pages in that range.');
  return arr;
}

/** Replace the extension of a filename (keeps the base). */
export function withExt(name: string, ext: string): string {
  return name.replace(/\.[^.]+$/, '') + ext;
}

export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, '');
}
