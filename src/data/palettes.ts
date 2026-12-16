import type { Palette } from '../types';

export const PALETTES: Palette[] = [
  // Classic
  {
    id: 'nocturne',
    name: 'Nocturne',
    group: 'classic',
    colors: ['#04070d', '#0c1f3a', '#1d5b8c', '#5bc5f2', '#d8f6ff'],
  },
  {
    id: 'ember',
    name: 'Ember',
    group: 'classic',
    colors: ['#0a0404', '#380d0b', '#a82914', '#f26b21', '#ffe3a8'],
  },
  {
    id: 'glacial',
    name: 'Glacial',
    group: 'classic',
    colors: ['#050b10', '#122c3c', '#2d6e85', '#7fd4e6', '#eefcff'],
  },
  {
    id: 'orchid',
    name: 'Orchid',
    group: 'classic',
    colors: ['#09040e', '#2d0f3f', '#78248a', '#d85bc7', '#ffd6f8'],
  },
  {
    id: 'moss',
    name: 'Moss',
    group: 'classic',
    colors: ['#050a07', '#132a1d', '#296342', '#64b876', '#d8f7d0'],
  },
  {
    id: 'sodium',
    name: 'Sodium',
    group: 'classic',
    colors: ['#0a0703', '#362109', '#995c12', '#f0a726', '#fff0b8'],
  },
  {
    id: 'pearl',
    name: 'Pearl',
    group: 'classic',
    colors: ['#0a0b0f', '#252a36', '#5c667a', '#b6c2d6', '#f7f9fc'],
  },
  // Bold
  {
    id: 'cobalt',
    name: 'Cobalt',
    group: 'bold',
    colors: ['#030612', '#0d1d66', '#214de0', '#38a6ff', '#d4f3ff'],
  },
  {
    id: 'neon',
    name: 'Neon',
    group: 'bold',
    colors: ['#06030d', '#2b0b54', '#c71d8a', '#2ef2d4', '#f5fffe'],
  },
  {
    id: 'vapor',
    name: 'Vapor',
    group: 'bold',
    colors: ['#0a0514', '#2d145c', '#9430b5', '#ff6eb4', '#7df9ff'],
  },
  {
    id: 'aurora',
    name: 'Aurora',
    group: 'bold',
    colors: ['#030a0c', '#0b2d36', '#14826f', '#42f59b', '#c4ffea'],
  },
  {
    id: 'acid',
    name: 'Acid',
    group: 'bold',
    colors: ['#060a03', '#1c3309', '#5e9e14', '#c9ff24', '#f5ffc4'],
  },
  {
    id: 'reef',
    name: 'Reef',
    group: 'bold',
    colors: ['#040c10', '#0b3847', '#17878f', '#ff6e54', '#ffe0b5'],
  },
  {
    id: 'velvet',
    name: 'Velvet',
    group: 'bold',
    colors: ['#0c0308', '#3d0823', '#961547', '#f04a6c', '#ffd1dc'],
  },
  // Earth
  {
    id: 'sage',
    name: 'Sage',
    group: 'earth',
    colors: ['#080b09', '#1e2c24', '#4d6b58', '#96b89e', '#e5f0e6'],
  },
  {
    id: 'canyon',
    name: 'Canyon',
    group: 'earth',
    colors: ['#0d0605', '#3d1911', '#993e22', '#e07b42', '#fae0b8'],
  },
  {
    id: 'umber',
    name: 'Umber',
    group: 'earth',
    colors: ['#0a0806', '#2c2017', '#6b4d35', '#c29263', '#f5e4cc'],
  },
  // Rainbow
  {
    id: 'prism',
    name: 'Prism',
    group: 'rainbow',
    colors: ['#06050c', '#29156e', '#e02f6f', '#ffba33', '#66f7e8'],
  },
  {
    id: 'tropic',
    name: 'Tropic',
    group: 'rainbow',
    colors: ['#040a0e', '#0c3b52', '#17b597', '#ffd13b', '#ff6b8b'],
  },
  {
    id: 'candy',
    name: 'Candy',
    group: 'rainbow',
    colors: ['#0b0612', '#3d1a5e', '#d94fa0', '#70d6ff', '#fff0a8'],
  },
];

export function hexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}
