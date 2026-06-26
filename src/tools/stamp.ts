import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Add a tiny "Made with PDFinch" footer stamp to the last page.
 * Free tier gets this; Pro removes it. Kept deliberately subtle.
 * Embeds Helvetica because pdf-lib requires a font to draw text.
 */
export async function stampAsync(doc: PDFDocument) {
  try {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    if (!pages.length) return;
    const page = pages[pages.length - 1];
    const { width } = page.getSize();
    const text = 'Made with PDFinch — pdfinch.app';
    const size = 7;
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: width - w - 16,
      y: 10,
      size,
      font,
      color: rgb(0.6, 0.64, 0.63),
    });
  } catch {
    /* non-fatal */
  }
}
