import type { Palette } from '../types';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Extracts a 5-stop luminance-ordered palette [background, shadow, mid, accent, glow]
 * from any loaded image using lightweight k-means clustering over downsampled pixels.
 */
export function extractPaletteFromImage(img: HTMLImageElement, label = 'Image Palette'): Palette {
  const canvas = document.createElement('canvas');
  const size = 64;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      id: 'custom-image',
      name: label,
      group: 'custom',
      colors: ['#07090e', '#1a2436', '#4a6b8a', '#9bc5e8', '#eef6ff'],
    };
  }

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const pixels: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 40) continue; // ignore transparent background of logos
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }

  if (pixels.length < 5) {
    return {
      id: 'custom-image',
      name: label,
      group: 'custom',
      colors: ['#07090e', '#1a2436', '#4a6b8a', '#9bc5e8', '#eef6ff'],
    };
  }

  // Deterministic initial centroids across luminance quantiles
  const sortedByLum = [...pixels].sort(
    (a, b) => a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114 - (b[0] * 0.299 + b[1] * 0.587 + b[2] * 0.114),
  );
  const k = 5;
  const centroids: [number, number, number][] = Array.from({ length: k }, (_, i) => {
    const idx = Math.min(sortedByLum.length - 1, Math.floor(((i + 0.5) / k) * sortedByLum.length));
    return [...sortedByLum[idx]] as [number, number, number];
  });

  // 8 k-means iterations
  for (let iter = 0; iter < 8; iter++) {
    const sums: [number, number, number, number][] = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (const p of pixels) {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const dr = p[0] - centroids[c][0];
        const dg = p[1] - centroids[c][1];
        const db = p[2] - centroids[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      sums[best][0] += p[0];
      sums[best][1] += p[1];
      sums[best][2] += p[2];
      sums[best][3] += 1;
    }
    for (let c = 0; c < k; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          sums[c][0] / sums[c][3],
          sums[c][1] / sums[c][3],
          sums[c][2] / sums[c][3],
        ];
      }
    }
  }

  // Sort dark -> bright and deepen slot 0 slightly so procedural scenes keep rich contrast
  centroids.sort(
    (a, b) => a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114 - (b[0] * 0.299 + b[1] * 0.587 + b[2] * 0.114),
  );
  centroids[0] = [centroids[0][0] * 0.35, centroids[0][1] * 0.35, centroids[0][2] * 0.35];

  const hexes = centroids.map(([r, g, b]) => rgbToHex(r, g, b)) as [
    string,
    string,
    string,
    string,
    string,
  ];

  return {
    id: 'custom-image',
    name: label,
    group: 'custom',
    colors: hexes,
  };
}
