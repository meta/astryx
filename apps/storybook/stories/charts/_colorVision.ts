// Copyright (c) Meta Platforms, Inc. and affiliates.

export type RGB = readonly [number, number, number];
// Machado et al. (2009), supplementary Table 1, severity 1.0. The matrices
// operate on linear sRGB, not display-encoded sRGB.
// https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
const matrices = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
} satisfies Record<string, readonly [RGB, RGB, RGB]>;

export type Vision = 'original' | keyof typeof matrices;
function linear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

export function channels(hex: string): RGB {
  const number = Number.parseInt(hex.slice(1), 16);
  return [
    linear((number >> 16) / 255),
    linear(((number >> 8) & 255) / 255),
    linear((number & 255) / 255),
  ];
}

export function dotProduct([r, g, b]: RGB, [x, y, z]: RGB): number {
  return r * x + g * y + b * z;
}

export function simulate(hex: string, vision: Vision): string {
  if (vision === 'original') {
    return hex;
  }
  const rgb = channels(hex);
  return `#${matrices[vision]
    .map(row => {
      const value = Math.max(0, Math.min(1, dotProduct(rgb, row)));
      const sRGB =
        value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
      return Math.round(255 * sRGB)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')
    .toUpperCase()}`;
}
