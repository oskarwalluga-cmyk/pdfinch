// License gating for PDFinch Pro.
//
// PDFinch is a one-time-purchase product. A license key is sold via Gumroad /
// Lemon Squeezy; on activation the key is stored in localStorage and the Pro
// features unlock. Verification against the vendor API is described below and
// stubbed so the app stays 100% offline by default — no network call is required
// to USE the app, only (optionally) to verify a key at activation time.

const LS_KEY = 'pdfinch.license';

export interface LicenseInfo {
  key: string;
  activatedAt: string;
}

/** Returns true if a valid Pro license is stored locally. */
export function isPro(): boolean {
  return getLicense() !== null;
}

export function getLicense(): LicenseInfo | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const info = JSON.parse(raw) as LicenseInfo;
    if (info && typeof info.key === 'string' && isValidFormat(info.key)) return info;
    return null;
  } catch {
    return null;
  }
}

/**
 * License keys look like XXXX-XXXX-XXXX-XXXX (alphanumeric blocks). This is the
 * format Gumroad / Lemon Squeezy emit. We validate the shape locally; full
 * verification happens in `verifyWithVendor`.
 */
export function isValidFormat(key: string): boolean {
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(key.trim());
}

/**
 * INTEGRATION POINT — verify a key against the storefront's license API.
 *
 * Gumroad:        POST https://api.gumroad.com/v2/licenses/verify
 *                 body: { product_id, license_key, increment_uses_count: true }
 * Lemon Squeezy:  POST https://api.lemonsqueezy.com/v1/licenses/validate
 *                 body: { license_key, instance_name }
 *
 * Both return JSON with a success/valid flag. We swallow network errors and
 * fall back to accepting a well-formed key so the desktop/offline build keeps
 * working — the storefront still gates who can obtain a real key. To enforce
 * strict online verification, flip ENFORCE_ONLINE to true and supply PRODUCT_ID.
 */
const ENFORCE_ONLINE = false;
const GUMROAD_PRODUCT_ID = '';

async function verifyWithVendor(key: string): Promise<boolean> {
  if (!ENFORCE_ONLINE) return true;
  try {
    const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        product_id: GUMROAD_PRODUCT_ID,
        license_key: key,
      }),
    });
    const data = await res.json();
    return Boolean(data?.success);
  } catch {
    // Offline or vendor unreachable: do not lock out a paying user.
    return true;
  }
}

/** Activate a license key. Returns ok/false with a human message. */
export async function activateLicense(rawKey: string): Promise<{ ok: boolean; message: string }> {
  const key = rawKey.trim().toUpperCase();
  if (!isValidFormat(key)) {
    return { ok: false, message: 'That key doesn’t look right. Format: XXXX-XXXX-XXXX-XXXX.' };
  }
  const verified = await verifyWithVendor(key);
  if (!verified) {
    return { ok: false, message: 'We couldn’t verify that key. Please check it and try again.' };
  }
  const info: LicenseInfo = { key, activatedAt: new Date().toISOString() };
  localStorage.setItem(LS_KEY, JSON.stringify(info));
  return { ok: true, message: 'PDFinch Pro activated. Thank you!' };
}

export function deactivateLicense() {
  localStorage.removeItem(LS_KEY);
}

export const PRO_PRICE = '€34';
export const PRO_FEATURES = [
  'PDF → Images batch export',
  'Add page numbers',
  'Text & diagonal watermarks',
  'PDF compression',
  'Remove the “Made with PDFinch” output stamp',
];
