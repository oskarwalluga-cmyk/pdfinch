# PDFinch — Monetization & Go-To-Market

PDFinch is a **private, offline PDF toolkit** sold as a **one-time purchase**.
The positioning gap it fills: free tools (PDFgear, iLovePDF's free tier) prove
huge demand and even market "local processing," but monetize at ~$0 and feel
clunky; premium incumbents (PDF Expert / Readdle, ~$36M revenue) are polished but
expensive **subscriptions**. Nobody owns **"paid, private, pleasant."** PDFinch
does: clean UX + 100% local processing + a fair one-time price.

## Target customer

- **Privacy-conscious professionals** — lawyers, accountants, healthcare, HR, and
  anyone handling contracts, financial statements, or PII who cannot upload
  documents to a random web tool.
- **Prosumers & small teams** who do PDF housekeeping weekly (merge, split,
  number, watermark) and resent recurring subscriptions for occasional use.
- **Offline / air-gapped environments** where a desktop app that never phones
  home is a hard requirement.

## Pricing

| Tier | Price | What you get |
|------|-------|--------------|
| **Free** | €0 | Merge, Split/extract, Reorder & delete, Rotate, Images → PDF, Extract text. Exports carry a subtle "Made with PDFinch" footer. |
| **Pro** | **€34 one-time** (≈ $37) | Everything in Free **plus** PDF → Images batch export, Add page numbers, Watermark/stamp, Compression, and removal of the output stamp. Free lifetime updates within the major version. |

- **One-time, not subscription.** This is the core differentiator and the main
  reason a frustrated subscriber switches.
- Optional **Teams 5-pack at €119** (≈ 30% off) for small offices.
- Anchored at €34 to sit clearly below an annual PDF-Expert subscription while
  reading as a "real product, not a toy."

## Pro feature list (gated)

Gated behind `isPro()` in [`src/pro.ts`](src/pro.ts):

1. **PDF → Images** — high-resolution PNG export of every page.
2. **Add page numbers** — position + format options.
3. **Watermark / stamp** — diagonal/centered text, adjustable opacity.
4. **Compress** — re-save + image down-sampling pass.
5. **Remove output metadata stamp** — clean, unbranded exports.

## How licensing is enforced

License keys are sold through **Gumroad** (or **Lemon Squeezy** — both supported).
The flow is implemented in [`src/pro.ts`](src/pro.ts):

1. Customer buys on the storefront and receives a key formatted
   `XXXX-XXXX-XXXX-XXXX`.
2. In the app, **Upgrade to Pro → Activate** stores the key in `localStorage`
   (`pdfinch.license`). `isPro()` reads it on every load; the UI un-gates Pro
   tools and stops stamping exports.
3. **`activateLicense(key)`** validates the format locally, then calls
   `verifyWithVendor(key)` — the documented integration point:
   - **Gumroad:** `POST https://api.gumroad.com/v2/licenses/verify`
     with `product_id` + `license_key`.
   - **Lemon Squeezy:** `POST https://api.lemonsqueezy.com/v1/licenses/validate`
     with `license_key` + `instance_name`.
4. Verification is **fail-open** by default (`ENFORCE_ONLINE = false`) so the
   offline desktop build never locks out a paying user when the network is
   unavailable. Flip `ENFORCE_ONLINE` to `true` and set `GUMROAD_PRODUCT_ID` to
   require strict online checks on activation.

Because all processing is client-side, the honest model is: the **storefront**
gates who gets a valid key, and the app trusts a well-formed, verified key. This
keeps the product friction-free and offline-first while still converting buyers.

## Distribution channels

- **Web / PWA** — the primary funnel at `pdfinch.app`. Installable, offline,
  zero-friction trial of all Free tools; in-app upsell to Pro.
- **Microsoft Store** — packaged via Tauri (Windows installer / MSIX).
- **Mac App Store** — packaged via Tauri (signed `.app` / `.dmg`).
- **Direct download** — signed installers from the site and GitHub Releases
  (built by `.github/workflows/release.yml` on every `v*` tag).
- **Gumroad / Lemon Squeezy** — checkout + license issuance.

## 3-step launch plan

1. **Polish & package (week 1–2).** Add a real screenshot to `docs/`, wire the
   Gumroad product ID into `pro.ts`, set `ENFORCE_ONLINE` per your risk appetite,
   and ship the PWA to `pdfinch.app`. Tag `v0.1.0` to trigger desktop installers.
2. **Seed the privacy angle (week 3).** Launch on Product Hunt, r/privacy,
   r/pdf, and Hacker News with the hook *"PDF toolkit that never uploads your
   files — one-time price, no subscription."* Publish 3 SEO posts targeting
   high-intent queries ("merge PDF offline", "remove PDF watermark privately",
   "PDF tools without uploading").
3. **Convert & expand (week 4+).** A/B test the in-app upsell copy and price
   (€29 vs €34 vs €39), add the Teams 5-pack, and submit to the Microsoft Store
   and Mac App Store for ongoing organic discovery.

---

Made by Oskar Walluga.
