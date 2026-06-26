import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { el, clear } from './util';
import { tools, getTool } from './tools';
import type { ToolContext } from './tools/types';
import {
  isPro,
  activateLicense,
  deactivateLicense,
  getLicense,
  PRO_PRICE,
  PRO_FEATURES,
} from './pro';

// ---------- Service worker (PWA) ----------
registerSW({ immediate: true });

// ---------- Theme ----------
const THEME_KEY = 'pdfinch.theme';
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.setAttribute('data-theme', saved);
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  }
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  updateThemeBtn();
}
let themeBtn: HTMLButtonElement;
function updateThemeBtn() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  themeBtn.textContent = dark ? '☀️' : '🌙';
  themeBtn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  themeBtn.setAttribute('aria-label', themeBtn.title);
}

initTheme();

// ---------- Routing (hash based) ----------
function currentRoute(): string {
  return location.hash.replace(/^#\/?/, '');
}
function go(route: string) {
  location.hash = route ? `#/${route}` : '#/';
}

// ---------- App scaffold ----------
const app = document.getElementById('app')!;

const proPill = el('button', { class: 'pro-pill' }) as HTMLButtonElement;
proPill.addEventListener('click', () => {
  if (isPro()) openProModal();
  else openProModal();
});
function updateProPill() {
  if (isPro()) {
    proPill.classList.add('is-pro');
    proPill.innerHTML = '✓ Pro';
  } else {
    proPill.classList.remove('is-pro');
    proPill.innerHTML = 'Upgrade to <span class="full">&nbsp;</span>Pro';
  }
}

themeBtn = el('button', { class: 'icon-btn', onclick: toggleTheme }) as HTMLButtonElement;

const brand = el('button', { class: 'brand', onclick: () => go('') }, [
  el('img', { src: './icon.svg', alt: '' }),
  el('span', { html: 'PDF<span class="tld">inch</span>' } as any),
]);

const topbar = el('header', { class: 'topbar' }, [
  el('div', { class: 'topbar-inner' }, [
    brand,
    el('div', { class: 'spacer' }),
    proPill,
    themeBtn,
  ]),
]);

const main = el('main', { id: 'view' });

const footer = el('footer', { class: 'footer' }, [
  el('div', {}, [
    'PDFinch — your files never leave your device. ',
    el('a', { href: 'https://github.com/oskarwalluga/pdfinch', target: '_blank', rel: 'noopener' }, [
      'Source',
    ]),
    ' · Made by Oskar Walluga',
  ]),
]);

app.append(topbar, main, footer);

// ---------- Privacy banner ----------
function privacyBanner(): HTMLElement {
  return el('div', { class: 'privacy-banner' }, [
    el('span', { class: 'lock', 'aria-hidden': 'true' } as any, ['🔒']),
    el('span', {}, [
      el('strong', {}, ['Nothing is uploaded.']),
      ' All processing happens locally on your device — your PDFs never touch a server.',
    ]),
  ]);
}

// ---------- Tool context ----------
const ctx: ToolContext = {
  requestUpgrade: () => openProModal(),
  get addStamp() {
    // Pro users have no stamp; free users get the subtle footer stamp.
    return !isPro();
  },
} as ToolContext;

// ---------- Views ----------
function renderHome() {
  clear(main);
  main.append(privacyBanner());
  main.append(
    el('section', { class: 'hero' }, [
      el('h1', {}, ['Your private PDF toolkit']),
      el('p', {}, [
        'Merge, split, convert and clean up PDFs right in your browser. Fast, offline, and completely private.',
      ]),
    ]),
  );

  const grid = el('div', { class: 'tool-grid' });
  for (const tool of tools) {
    const card = el('button', { class: 'tool-card', onclick: () => go(tool.id) }, [
      el('div', {
        class: 'ico',
        html: `<svg viewBox="0 0 24 24" aria-hidden="true">${tool.icon}</svg>`,
      } as any),
      el('h3', {}, [tool.name]),
      el('p', {}, [tool.tagline]),
    ]);
    if (tool.pro) card.append(el('span', { class: 'badge-pro' }, ['Pro']));
    grid.append(card);
  }
  main.append(grid);
}

function renderTool(id: string) {
  const tool = getTool(id);
  if (!tool) {
    go('');
    return;
  }
  clear(main);
  main.append(privacyBanner());
  main.append(
    el('div', { class: 'tool-head' }, [
      el('button', { class: 'back-btn', onclick: () => go('') }, ['← All tools']),
      el('h2', {}, [tool.name]),
    ]),
  );
  main.append(el('p', { class: 'tool-sub' }, [tool.tagline]));

  const toolRoot = el('div', {});
  main.append(toolRoot);
  try {
    tool.render(toolRoot, ctx);
  } catch (err) {
    console.error(err);
    toolRoot.append(el('div', { class: 'status show error' }, ['This tool failed to load.']));
  }
}

function route() {
  const r = currentRoute();
  if (!r) renderHome();
  else renderTool(r);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);

// ---------- Pro modal ----------
function openProModal() {
  const pro = isPro();
  const lic = getLicense();

  const backdrop = el('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  const keyInput = el('input', {
    type: 'text',
    placeholder: 'XXXX-XXXX-XXXX-XXXX',
    autocomplete: 'off',
  }) as HTMLInputElement;
  const msg = el('div', { class: 'status', style: 'margin-top:4px' } as any);

  const activateBtn = el('button', { class: 'btn btn-primary' }, ['Activate']);
  activateBtn.addEventListener('click', async () => {
    activateBtn.disabled = true;
    const res = await activateLicense(keyInput.value);
    msg.className = `status show ${res.ok ? 'ok' : 'error'}`;
    msg.textContent = res.message;
    activateBtn.disabled = false;
    if (res.ok) {
      updateProPill();
      setTimeout(() => {
        close();
        route();
      }, 900);
    }
  });

  const modal = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' } as any);

  if (pro) {
    modal.append(
      el('h3', {}, ['PDFinch Pro is active ✓']),
      el('p', {}, [`Thank you for supporting PDFinch. Key: ${lic?.key ?? ''}`]),
      el('div', { class: 'btn-row', style: 'margin-top:0' } as any, [
        el('button', { class: 'btn', onclick: close }, ['Close']),
        el('button', {
          class: 'btn btn-danger',
          onclick: () => {
            deactivateLicense();
            updateProPill();
            close();
            route();
          },
        }, ['Deactivate on this device']),
      ]),
    );
  } else {
    modal.append(
      el('h3', {}, ['Upgrade to PDFinch Pro']),
      el('p', {}, ['One-time purchase. No subscription. Unlocks:']),
      el('ul', {}, PRO_FEATURES.map((f) => el('li', {}, [f]))),
      el('div', { style: 'margin-bottom:16px' }, [
        el('span', { class: 'price' }, [PRO_PRICE, el('small', {}, [' one-time'])]),
      ]),
      el('div', { class: 'btn-row', style: 'margin-top:0;margin-bottom:14px' } as any, [
        el('a', {
          class: 'btn btn-primary',
          href: 'https://oskarwalluga.gumroad.com/l/pdfinch',
          target: '_blank',
          rel: 'noopener',
        }, ['Buy a license →']),
      ]),
      el('label', { class: 'field' }, [
        el('span', {}, ['Already have a key? Activate it:']),
        keyInput,
      ]),
      msg,
      el('div', { class: 'btn-row', style: 'margin-top:10px' } as any, [
        activateBtn,
        el('button', { class: 'btn', onclick: close }, ['Maybe later']),
      ]),
    );
  }

  backdrop.append(modal);
  document.body.append(backdrop);
  if (!pro) keyInput.focus();
  // Esc to close
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', onKey);
    }
  };
  document.addEventListener('keydown', onKey);
}

// ---------- Boot ----------
updateThemeBtn();
updateProPill();
route();
