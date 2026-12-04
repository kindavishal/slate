import { toBlob } from 'html-to-image';

export async function renderElementToBlob(
  node: HTMLElement,
  options: { format: 'png' | 'jpeg'; scale: 2 | 3 },
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const baseConfig = {
    pixelRatio: options.scale,
    cacheBust: true,
    type: options.format === 'jpeg' ? 'image/jpeg' : 'image/png',
    quality: options.format === 'jpeg' ? 0.94 : 1,
  };

  let blob: Blob | null = null;
  try {
    blob = await toBlob(node, baseConfig);
  } catch {
    // Graceful retry skipping external stylesheet font scraping if a third-party stylesheet blocks CORS
    blob = await toBlob(node, {
      ...baseConfig,
      skipFonts: true,
    });
  }

  if (!blob) {
    throw new Error('Could not generate the framed image.');
  }
  return blob;
}
