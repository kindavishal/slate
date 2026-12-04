import type { CropMode } from '../types';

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

/**
 * Analyzes an image on a downsampled offscreen canvas using luminance edge-energy
 * (Sobel gradient magnitude) + subtle upper-third bias to detect the natural visual
 * focal point for automated smart cropping across aspect ratios.
 */
export async function analyzeImageFocalPoint(
  imageSrc: string,
): Promise<{ x: number; y: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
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
        if (!ctx) {
          resolve({ x: 0.5, y: 0.45 });
          return;
        }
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
            // Gentle rule-of-thirds & center-upper preference so borders don't pull crop away
            const nx = x / sampleW;
            const ny = y / sampleH;
            const centerBias = 1 - 0.35 * Math.hypot(nx - 0.5, ny - 0.44);
            const weight = Math.pow(edgeMag, 1.35) * Math.max(0.25, centerBias);

            weightedX += nx * weight;
            weightedY += ny * weight;
            totalWeight += weight;
          }
        }

        if (totalWeight <= 0.001) {
          resolve({ x: 0.5, y: 0.45 });
          return;
        }

        const fx = Math.max(0.15, Math.min(0.85, weightedX / totalWeight));
        const fy = Math.max(0.15, Math.min(0.85, weightedY / totalWeight));
        resolve({
          x: Math.round(fx * 100) / 100,
          y: Math.round(fy * 100) / 100,
        });
      } catch {
        resolve({ x: 0.5, y: 0.45 });
      }
    };
    img.onerror = () => resolve({ x: 0.5, y: 0.45 });
    img.src = imageSrc;
  });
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
