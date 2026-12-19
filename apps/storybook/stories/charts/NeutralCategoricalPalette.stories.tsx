// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input Neutral’s shipped categorical palette and illustrative equal-value data.
 * @output Reproducible stacked-bar views and checks for both surfaces and three color-vision simulations.
 * @position Browser coverage for the default chart palette and Neutral theme mappings.
 */
import {bar, Chart, ChartAxis, useChartColors} from '@astryxdesign/charts';
import {useTheme} from '@astryxdesign/core/theme';
import type {Meta, StoryObj} from '@storybook/react';
import {expect, waitFor} from 'storybook/test';

const palette = [
  ['Blue', '#348FFD', '#3E84DC'],
  ['Pink', '#E25796', '#C85688'],
  ['Brown', '#B18C00', '#CBA73D'],
  ['Indigo', '#7B80FA', '#7B80FA'],
  ['Orange', '#D97000', '#C2691B'],
  ['Cyan', '#00A2BE', '#49ADC4'],
  ['Red', '#ED5753', '#D15752'],
  ['Teal', '#008B7A', '#299786'],
  ['Purple', '#CA72DE', '#AA63BA'],
  ['Green', '#59A55B', '#59945A'],
] as const;

type RGB = readonly [number, number, number];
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

type Vision = 'original' | keyof typeof matrices;
type Args = {mode: 'light' | 'dark'; vision: Vision};

const surfaces = {light: '#FFFFFF', dark: '#262626'};
const captions: Record<Vision, string> = {
  original: 'Original colors',
  protan: 'Protanopia simulation',
  deutan: 'Deuteranopia simulation',
  tritan: 'Tritanopia simulation',
};
const data = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map(month => ({
  month,
  ...Object.fromEntries(palette.map(([label]) => [label, 40])),
}));

function linear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function channels(hex: string): RGB {
  const number = Number.parseInt(hex.slice(1), 16);
  return [
    linear((number >> 16) / 255),
    linear(((number >> 8) & 255) / 255),
    linear((number & 255) / 255),
  ];
}

function dotProduct([r, g, b]: RGB, [x, y, z]: RGB): number {
  return r * x + g * y + b * z;
}

function simulate(hex: string, vision: Vision): string {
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

function ratio(a: string, b: string): number {
  const weights: RGB = [0.2126, 0.7152, 0.0722];
  const x = dotProduct(channels(a), weights);
  const y = dotProduct(channels(b), weights);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function expectedPalette({mode, vision}: Args) {
  return palette.map(([label, light, dark]) => {
    const source = mode === 'dark' ? dark : light;
    return {label, source, fill: simulate(source, vision)};
  });
}

function PaletteVisual(args: Args) {
  const {mode, vision} = args;
  const {tokens} = useTheme();
  const surface = simulate(tokens['--color-background-surface'], vision);
  const colors = useChartColors().categorical(palette.length);
  return (
    <section
      data-palette-surface
      style={{
        backgroundColor: surface,
        colorScheme: mode,
        color: mode === 'dark' ? '#FFFFFF' : '#000000',
        padding: 24,
      }}>
      <h2>
        {captions[vision]} · {mode === 'dark' ? 'Dark' : 'Light'}
      </h2>
      <p>Equal-height segments make it easier to compare neighboring colors.</p>
      <Chart
        aria-label={`${captions[vision]}: equal-height categorical stacks`}
        data={data}
        xKey="month"
        height={320}
        yDomain={[0, 400]}
        axes={<ChartAxis position="bottom" animated={false} />}
        legend={{position: 'bottom', alignment: 'start'}}
        series={palette.map(([label], index) =>
          bar(label, {
            label,
            ...(vision === 'original'
              ? {}
              : {color: simulate(colors[index], vision)}),
            stack: 'palette',
            radius: 0,
          }),
        )}
      />
    </section>
  );
}

const meta = {
  title: 'Charts/Neutral categorical palette',
  globals: {astryxTheme: 'neutral', colorMode: 'light'},
  component: PaletteVisual,
  args: {mode: 'light', vision: 'original'},
  argTypes: {
    mode: {control: false},
    vision: {control: 'select', options: Object.keys(captions)},
  },
  play: async ({args, canvasElement}) => {
    const expected = expectedPalette(args);
    const surface = canvasElement.querySelector<HTMLElement>(
      '[data-palette-surface]',
    );
    await expect(surface).not.toBeNull();
    await expect(surface).toHaveStyle({
      backgroundColor: simulate(surfaces[args.mode], args.vision),
    });
    await waitFor(async () => {
      const marks = Array.from(
        canvasElement.querySelectorAll<SVGPathElement>('svg path[fill^="#"]'),
      );
      await expect(marks).toHaveLength(palette.length * data.length);
      await expect(
        marks.map(mark => mark.getAttribute('fill')?.toUpperCase()),
      ).toEqual(expected.flatMap(({fill}) => data.map(() => fill)));
      const heights = marks.map(mark => mark.getBBox().height);
      await expect(Math.min(...heights)).toBeGreaterThan(0);
      await expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(
        0.01,
      );
    });
    if (args.vision === 'original') {
      for (const {source} of expected) {
        await expect(ratio(source, surfaces[args.mode])).toBeGreaterThanOrEqual(
          3,
        );
      }
    }
  },
} satisfies Meta<Args>;
export default meta;

type Story = StoryObj<Args>;
export const Light: Story = {};
export const Dark: Story = {globals: {colorMode: 'dark'}, args: {mode: 'dark'}};
export const LightProtanopia: Story = {args: {vision: 'protan'}};
export const DarkProtanopia: Story = {
  globals: {colorMode: 'dark'},
  args: {mode: 'dark', vision: 'protan'},
};
export const LightDeuteranopia: Story = {args: {vision: 'deutan'}};
export const DarkDeuteranopia: Story = {
  globals: {colorMode: 'dark'},
  args: {mode: 'dark', vision: 'deutan'},
};
export const LightTritanopia: Story = {args: {vision: 'tritan'}};
export const DarkTritanopia: Story = {
  globals: {colorMode: 'dark'},
  args: {mode: 'dark', vision: 'tritan'},
};
