import type { CropMode, ImageCropState, NormalizedBox, PlatformId } from '../types';

export interface CropGeometry {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

function loadImageElement(imageSrc: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}

export async function getImageDimensions(
  imageSrc: string,
): Promise<{ width: number; height: number } | null> {
  const img = await loadImageElement(imageSrc);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  return { width: img.naturalWidth, height: img.naturalHeight };
}

export function getPlatformMediaRatio(
  platform: PlatformId,
  customAspect: '16 / 10' | '4 / 3' | '1 / 1' | '4 / 5' = '16 / 10',
): number {
  if (platform === 'instagram' || platform === 'threads') {
    return 4 / 3;
  }
  if (platform === 'custom') {
    switch (customAspect) {
      case '4 / 3':
        return 4 / 3;
      case '1 / 1':
        return 1;
      case '4 / 5':
        return 4 / 5;
      default:
        return 16 / 10;
    }
  }
  return 16 / 10;
}

/**
 * Analyzes an image on a downsampled offscreen canvas using luminance edge-energy
 * (Sobel gradient magnitude) + subtle upper-third bias to detect the natural visual
 * focal point for automated smart cropping across aspect ratios.
 */
export async function analyzeImageFocalPoint(
  imageSrc: string,
): Promise<{ x: number; y: number }> {
  const img = await loadImageElement(imageSrc);
  if (!img) return { x: 0.5, y: 0.45 };

  try {
    const sampleW = 72;
    const sampleH = Math.max(
      24,
      Math.min(96, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * sampleW)),
    );
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { x: 0.5, y: 0.45 };

    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

    const lum = new Float32Array(sampleW * sampleH);
    for (let i = 0; i < sampleW * sampleH; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }

    let weightedX = 0;
    let weightedY = 0;
    let totalWeight = 0;

    for (let y = 1; y < sampleH - 1; y++) {
      for (let x = 1; x < sampleW - 1; x++) {
        const idx = y * sampleW + x;
        const gx =
          -lum[idx - sampleW - 1] +
          lum[idx - sampleW + 1] -
          2 * lum[idx - 1] +
          2 * lum[idx + 1] -
          lum[idx + sampleW - 1] +
          lum[idx + sampleW + 1];
        const gy =
          -lum[idx - sampleW - 1] -
          2 * lum[idx - sampleW] -
          lum[idx - sampleW + 1] +
          lum[idx + sampleW - 1] +
          2 * lum[idx + sampleW] +
          lum[idx + sampleW + 1];

        const edgeMag = Math.hypot(gx, gy);
        const nx = x / sampleW;
        const ny = y / sampleH;
        const centerBias = 1 - 0.35 * Math.hypot(nx - 0.5, ny - 0.44);
        const weight = Math.pow(edgeMag, 1.35) * Math.max(0.25, centerBias);

        weightedX += nx * weight;
        weightedY += ny * weight;
        totalWeight += weight;
      }
    }

    if (totalWeight <= 0.001) return { x: 0.5, y: 0.45 };

    const fx = Math.max(0.15, Math.min(0.85, weightedX / totalWeight));
    const fy = Math.max(0.15, Math.min(0.85, weightedY / totalWeight));
    return {
      x: Math.round(fx * 100) / 100,
      y: Math.round(fy * 100) / 100,
    };
  } catch {
    return { x: 0.5, y: 0.45 };
  }
}

/**
 * Picks an aspect-ratio-safe crop state for an image inside a target slot.
 * If aggressive `cover` cropping would slice off > ~28% of the image (common for
 * wide screenshots, ultrawide charts, or tall mobile captures), automatically
 * selects `contain` (Fit) so no content or edges are broken.
 */
export async function chooseSmartCropForImage(
  imageSrc: string,
  targetRatio: number,
): Promise<ImageCropState & { didFit: boolean }> {
  const [dims, focal] = await Promise.all([
    getImageDimensions(imageSrc),
    analyzeImageFocalPoint(imageSrc),
  ]);

  if (dims && dims.width > 0 && dims.height > 0) {
    const imgRatio = dims.width / dims.height;
    const mismatch = Math.max(imgRatio / targetRatio, targetRatio / imgRatio);
    if (mismatch > 1.38) {
      return {
        mode: 'contain',
        focalX: 0.5,
        focalY: 0.5,
        zoom: 1,
        didFit: true,
      };
    }
  }

  return {
    mode: 'smart',
    focalX: focal.x,
    focalY: focal.y,
    zoom: 1,
    didFit: false,
  };
}

/**
 * Downscales large uploads into a crisp, payload-friendly image for server-side
 * Gemini Vision extraction while preserving sharp text for UI screenshots.
 */
export async function resizeImageForAnalysis(
  dataUrl: string,
  maxDim = 1600,
): Promise<{ imageBase64: string; mimeType: string }> {
  const img = await loadImageElement(dataUrl);
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    const mimeMatch = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    return {
      mimeType: mimeMatch?.[1] || 'image/png',
      imageBase64: mimeMatch?.[2] || dataUrl,
    };
  }

  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const mimeMatch = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    return {
      mimeType: mimeMatch?.[1] || 'image/png',
      imageBase64: mimeMatch?.[2] || dataUrl,
    };
  }

  ctx.drawImage(img, 0, 0, outW, outH);

  // Keep crisp PNG for smaller screenshots/captures so tiny text and badge colors stay sharp
  if (outW * outH <= 1_400_000) {
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= 2_800_000) {
      return {
        mimeType: 'image/png',
        imageBase64: pngUrl.replace(/^data:image\/png;base64,/, ''),
      };
    }
  }

  const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
  return {
    mimeType: 'image/jpeg',
    imageBase64: jpegUrl.replace(/^data:image\/jpeg;base64,/, ''),
  };
}

/**
 * Crops a normalized [ymin, xmin, ymax, xmax] (0..1000) region out of a full-res
 * data URL on an offscreen canvas (used to extract real avatars and embedded post photos).
 */
export async function cropNormalizedBox(
  dataUrl: string,
  box: NormalizedBox | null | undefined,
  options?: { square?: boolean },
): Promise<string> {
  if (!box || box.length !== 4) return '';
  const img = await loadImageElement(dataUrl);
  if (!img || !img.naturalWidth || !img.naturalHeight) return '';

  const [ymin, xmin, ymax, xmax] = box;
  let sx = Math.round((xmin / 1000) * img.naturalWidth);
  let sy = Math.round((ymin / 1000) * img.naturalHeight);
  let sw = Math.round(((xmax - xmin) / 1000) * img.naturalWidth);
  let sh = Math.round(((ymax - ymin) / 1000) * img.naturalHeight);

  if (options?.square && sw > 0 && sh > 0) {
    const side = Math.min(Math.max(sw, sh), Math.min(img.naturalWidth, img.naturalHeight));
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    sx = Math.max(0, Math.min(img.naturalWidth - side, Math.round(cx - side / 2)));
    sy = Math.max(0, Math.min(img.naturalHeight - side, Math.round(cy - side / 2)));
    sw = side;
    sh = side;
  }

  sx = Math.max(0, Math.min(img.naturalWidth - 1, sx));
  sy = Math.max(0, Math.min(img.naturalHeight - 1, sy));
  sw = Math.max(1, Math.min(img.naturalWidth - sx, sw));
  sh = Math.max(1, Math.min(img.naturalHeight - sy, sh));

  if (sw < 16 || sh < 16) return '';

  try {
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Computes exact source/destination rectangles for canvas rendering so preview and
 * full-resolution export stay 100% faithful across all crop modes and zoom levels.
 */
export function computeCropRect(
  imgW: number,
  imgH: number,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number,
  cropMode: CropMode,
  focalX: number,
  focalY: number,
  zoom: number,
): CropGeometry {
  if (cropMode === 'contain') {
    const scale = Math.min(targetW / imgW, targetH / imgH);
    const dw = imgW * scale;
    const dh = imgH * scale;
    return {
      sx: 0,
      sy: 0,
      sw: imgW,
      sh: imgH,
      dx: targetX + (targetW - dw) / 2,
      dy: targetY + (targetH - dh) / 2,
      dw,
      dh,
    };
  }

  const effectiveZoom = Math.max(1, Math.min(2.4, zoom));
  const fx = cropMode === 'center' ? 0.5 : cropMode === 'top' ? 0.5 : focalX;
  const fy = cropMode === 'center' ? 0.5 : cropMode === 'top' ? 0.22 : focalY;

  const targetRatio = targetW / targetH;
  const imgRatio = imgW / imgH;

  let baseSw: number;
  let baseSh: number;
  if (imgRatio > targetRatio) {
    baseSh = imgH;
    baseSw = imgH * targetRatio;
  } else {
    baseSw = imgW;
    baseSh = imgW / targetRatio;
  }

  const sw = baseSw / effectiveZoom;
  const sh = baseSh / effectiveZoom;

  const idealSx = imgW * fx - sw / 2;
  const idealSy = imgH * fy - sh / 2;

  const sx = Math.max(0, Math.min(imgW - sw, idealSx));
  const sy = Math.max(0, Math.min(imgH - sh, idealSy));

  return {
    sx,
    sy,
    sw,
    sh,
    dx: targetX,
    dy: targetY,
    dw: targetW,
    dh: targetH,
  };
}
