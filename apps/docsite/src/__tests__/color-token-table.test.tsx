// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The color token table shows the token first, then a column for each
 * mode, named for where its values come from: the neutral theme, or Core's
 * defaults. Each mode cell is that mode's swatch and, on a wide screen, its
 * value with each hex color in capitals. The token column takes the width the
 * mode columns leave. The All Tokens page draws its Data Visualization Tokens
 * section with the same table and Core's defaults.
 *
 * Renders the way the static build does (server markup), inside the neutral
 * theme the token pages use. The values are the neutral theme's, written by
 * hand; the data tokens are the ones the CLI's token doc lists.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {Theme} from '@astryxdesign/core/theme';
import type {UseThemeReturn} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {ColorTokenTable} from '../components/tokens/ColorTokenTable';
import {ColorValueText} from '../components/tokens/ColorSwatch';
import {TokensDocView} from '../components/docs/TokensDocView';
import {docTopics} from '../generated/docsRegistry';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
  firstThatWorks: <T,>(...values: T[]) => values[0],
  defineMarker: () => ({}),
  defineConsts: <T,>(values: T) => values,
  defineVars: <T,>(values: T) => values,
  keyframes: () => 'keyframes',
  when: {ancestor: () => ':hover', descendant: () => ':hover'},
}));

// The viewport width the media queries see. A query matches when any of its
// comma-separated parts has every min-width and max-width it names.
const screen = vi.hoisted(() => ({
  width: 1280,
  matches(query: string): boolean {
    return query.split(',').some(part => {
      const limits = [...part.matchAll(/\((min|max)-width:\s*(\d+)px\)/g)];
      return (
        limits.length > 0 &&
        limits.every(([, kind, px]) =>
          kind === 'min' ? this.width >= Number(px) : this.width <= Number(px),
        )
      );
    });
  },
}));

vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useMediaQuery: (query: string) => screen.matches(query),
}));

const PHONE = 390;
const DESKTOP = 1280;

function renderTable(width: number): string {
  screen.width = width;
  return renderToStaticMarkup(
    <Theme theme={neutralTheme} mode="light">
      <ColorTokenTable theme={{tokens: {}} as unknown as UseThemeReturn} />
    </Theme>,
  );
}

/** The text a reader sees, without tags. */
function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

function headerCells(html: string): string[] {
  return [...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[0]);
}

/** The cells of the body row whose first cell names `token`. */
function rowCells(html: string, token: string): string[] {
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(
      m => m[1],
    );
    if (cells.length > 0 && visibleText(cells[0]) === token) {
      return cells;
    }
  }
  return [];
}

/** The color each swatch in a cell draws, in document order. */
function swatchColors(cell: string): string[] {
  return [
    ...cell.matchAll(
      /<span[^>]*><span[^>]*style="background-color:\s*([^;"]+)/g,
    ),
  ].map(m => m[1]);
}

/** The surface each swatch in a cell draws behind its color. */
function swatchSurfaces(cell: string): string[] {
  return [
    ...cell.matchAll(
      /<span[^>]*style="background-color:\s*([^;"]+);color-scheme:\s*(light|dark)/g,
    ),
  ].map(m => `${m[2]} ${m[1]}`);
}

/** A cell's inline `width`, not its `min-width`. */
function inlineWidth(cell: string): string | undefined {
  const style = /^<th\b[^>]*\bstyle="([^"]*)"/.exec(cell)?.[1] ?? '';
  return /(?:^|;)\s*width:\s*([^;]+)/.exec(style)?.[1]?.trim();
}

describe('the color token table', () => {
  it("shows Token, then the neutral theme's light and dark values", () => {
    const html = renderTable(DESKTOP);
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Neutral theme (light)',
      'Neutral theme (dark)',
    ]);
  });

  it("shows Core's defaults under Core default headers", () => {
    screen.width = DESKTOP;
    const html = renderToStaticMarkup(
      <Theme theme={neutralTheme} mode="light">
        <ColorTokenTable
          theme={{tokens: {}} as unknown as UseThemeReturn}
          prefix="--color-accent"
          source="core"
        />
      </Theme>,
    );
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Core default (light)',
      'Core default (dark)',
    ]);
    const [, light, dark] = rowCells(html, '--color-accent');
    expect(visibleText(light ?? '')).toBe('#0064E0');
    expect(visibleText(dark ?? '')).toBe('#0171E3');
  });

  it("shows each mode's swatch and value in that mode's column", () => {
    const html = renderTable(DESKTOP);
    const [token, light, dark] = rowCells(html, '--color-text-primary');
    expect(visibleText(token ?? '')).toBe('--color-text-primary');
    expect(visibleText(light ?? '')).toBe('#000000');
    expect(swatchColors(light ?? '')).toEqual(['#000000']);
    expect(swatchSurfaces(light ?? '')).toEqual(['light #FFFFFF']);
    expect(visibleText(dark ?? '')).toBe('#FFFFFF');
    expect(swatchColors(dark ?? '')).toEqual(['#ffffff']);
    expect(swatchSurfaces(dark ?? '')).toEqual(['dark #1C1C1E']);
  });

  it('writes each hex value in capitals', () => {
    const html = renderTable(DESKTOP);
    const [, light, dark] = rowCells(html, '--color-accent');
    expect(visibleText(light ?? '')).toBe('#1B1B1B');
    expect(visibleText(dark ?? '')).toBe('#F1F1F1');
    const [, overlayLight, overlayDark] = rowCells(html, '--color-overlay');
    expect(visibleText(overlayLight ?? '')).toBe('#00000080');
    expect(visibleText(overlayDark ?? '')).toBe('#000000CC');
  });

  it('keeps function and token names as they are', () => {
    const text = (value: string) =>
      visibleText(
        renderToStaticMarkup(<ColorValueText>{value}</ColorValueText>),
      );
    expect(text('color-mix(in srgb, #abcdef 25%, var(--color-accent))')).toBe(
      'color-mix(in srgb, #ABCDEF 25%, var(--color-accent))',
    );
    expect(text('var(--color-data-categorical-blue)')).toBe(
      'var(--color-data-categorical-blue)',
    );
    expect(text('transparent')).toBe('transparent');
  });

  it('gives the token column the width the mode columns leave', () => {
    const [token, light, dark] = headerCells(renderTable(DESKTOP));
    expect(inlineWidth(token ?? '')).toBe('100%');
    expect(inlineWidth(light ?? '')).toMatch(/^\d+px$/);
    expect(inlineWidth(dark ?? '')).toBe(inlineWidth(light ?? ''));
    const [, narrowLight] = headerCells(renderTable(PHONE));
    expect(parseInt(inlineWidth(narrowLight ?? '') ?? '', 10)).toBeLessThan(
      parseInt(inlineWidth(light ?? '') ?? '', 10),
    );
  });

  it('fits the table without sideways scroll above the phone layout', () => {
    // The width the table gets on the docs pages at each viewport width,
    // measured in Chromium: the page outline takes room above 1024px, and
    // the content stops growing at 752px.
    const tableRoom = (viewport: number) =>
      viewport <= 1024 ? viewport - 308 : Math.min(viewport - 572, 752);
    for (const viewport of [
      769, 770, 859, 860, 880, 899, 900, 1024, 1025, 1124, 1125, 1140, 1164,
      1165, 1280, 1440,
    ]) {
      const html = renderTable(viewport);
      const minWidth = /<table\b[^>]*style="[^"]*min-width:\s*(\d+)px/.exec(
        html,
      )?.[1];
      expect(Number(minWidth), `${viewport}px`).toBeGreaterThan(0);
      expect(Number(minWidth), `${viewport}px`).toBeLessThanOrEqual(
        tableRoom(viewport),
      );
    }
  });

  it('shows only the swatches on a narrow screen', () => {
    const html = renderTable(PHONE);
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Neutral theme (light)',
      'Neutral theme (dark)',
    ]);
    const [, light, dark] = rowCells(html, '--color-text-primary');
    expect(swatchColors(light ?? '')).toEqual(['#000000']);
    expect(swatchColors(dark ?? '')).toEqual(['#ffffff']);
    expect(visibleText(light ?? '')).toBe('');
    expect(visibleText(dark ?? '')).toBe('');
  });
});

describe('the All Tokens page', () => {
  const tokensTopic = docTopics.find(topic => topic.topic === 'tokens');
  const dataSection = tokensTopic?.sections.find(
    section => section.title === 'Data Visualization Tokens',
  );
  // The rows the CLI's token doc lists for the section: each token and its
  // Core default in light and in dark mode.
  const dataRows = (dataSection?.content ?? []).flatMap(block =>
    block.type === 'table' ? (block.rows ?? []) : [],
  );
  const dataTokens = dataRows.map(row => row[0]);

  function renderDataSection(): string {
    screen.width = DESKTOP;
    return renderToStaticMarkup(
      <TokensDocView
        title="All Tokens"
        description=""
        sections={dataSection ? [dataSection] : []}
        topic="tokens"
      />,
    );
  }

  it("draws the data visualization tokens with swatches and Core's defaults", () => {
    const html = renderDataSection();
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Core default (light)',
      'Core default (dark)',
    ]);
    expect(dataRows).toHaveLength(56);
    for (const [token, coreLight, coreDark] of dataRows) {
      const [, light, dark] = rowCells(html, token);
      expect(swatchColors(light ?? ''), token).toHaveLength(1);
      expect(swatchColors(dark ?? ''), token).toHaveLength(1);
      expect(visibleText(light ?? ''), token).toBe(coreLight);
      expect(visibleText(dark ?? ''), token).toBe(coreDark);
    }
    const [, light, dark] = rowCells(html, '--color-data-categorical-blue');
    expect(visibleText(light ?? '')).toBe('#0171E3');
    expect(visibleText(dark ?? '')).toBe('#0171E3');
  });

  it('keeps the section heading at the level it had as a plain section', () => {
    const html = renderDataSection();
    const heading =
      /<(h[1-6])\b[^>]*>(?:(?!<\/h[1-6]>)[\s\S])*Data Visualization Tokens/.exec(
        html,
      );
    expect(heading?.[1]).toBe('h2');
  });

  it('lists only the data visualization tokens in that section', () => {
    const html = renderDataSection();
    const tokens = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)]
      .map(row => /<td\b[^>]*>([\s\S]*?)<\/td>/.exec(row[1])?.[1])
      .filter((cell): cell is string => cell != null)
      .map(visibleText);
    expect(tokens.sort()).toEqual([...dataTokens].sort());
  });
});
