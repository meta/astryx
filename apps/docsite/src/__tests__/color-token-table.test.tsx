// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The color token table shows the token first, then a Light mode and a
 * Dark mode column. Each mode cell is that mode's swatch and, on a wide
 * screen, its value as the theme writes it. The token column takes the width
 * the mode columns leave.
 *
 * Renders the way the static build does (server markup), inside the neutral
 * theme the token pages use. The values are the neutral theme's, written by
 * hand.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {Theme} from '@astryxdesign/core/theme';
import type {UseThemeReturn} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {ColorTokenTable} from '../components/tokens/ColorTokenTable';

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

const screen = vi.hoisted(() => ({narrow: false}));

vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useMediaQuery: () => screen.narrow,
}));

function renderTable(narrow: boolean): string {
  screen.narrow = narrow;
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
  it('shows Token, then Light mode, then Dark mode', () => {
    const html = renderTable(false);
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Light mode',
      'Dark mode',
    ]);
  });

  it("shows each mode's swatch and value in that mode's column", () => {
    const html = renderTable(false);
    const [token, light, dark] = rowCells(html, '--color-text-primary');
    expect(visibleText(token ?? '')).toBe('--color-text-primary');
    expect(visibleText(light ?? '')).toBe('#000000');
    expect(swatchColors(light ?? '')).toEqual(['#000000']);
    expect(swatchSurfaces(light ?? '')).toEqual(['light #FFFFFF']);
    expect(visibleText(dark ?? '')).toBe('#ffffff');
    expect(swatchColors(dark ?? '')).toEqual(['#ffffff']);
    expect(swatchSurfaces(dark ?? '')).toEqual(['dark #1C1C1E']);
  });

  it('shows a translucent value as the theme writes it', () => {
    const html = renderTable(false);
    const [, light, dark] = rowCells(html, '--color-overlay');
    expect(visibleText(light ?? '')).toBe('#00000080');
    expect(visibleText(dark ?? '')).toBe('#000000CC');
  });

  it('gives the token column the width the mode columns leave', () => {
    const [token, light, dark] = headerCells(renderTable(false));
    expect(inlineWidth(token ?? '')).toBe('100%');
    expect(inlineWidth(light ?? '')).toMatch(/^\d+px$/);
    expect(inlineWidth(dark ?? '')).toBe(inlineWidth(light ?? ''));
  });

  it('shows only the swatches on a narrow screen', () => {
    const html = renderTable(true);
    expect(headerCells(html).map(visibleText)).toEqual([
      'Token',
      'Light mode',
      'Dark mode',
    ]);
    const [, light, dark] = rowCells(html, '--color-text-primary');
    expect(swatchColors(light ?? '')).toEqual(['#000000']);
    expect(swatchColors(dark ?? '')).toEqual(['#ffffff']);
    expect(visibleText(light ?? '')).toBe('');
    expect(visibleText(dark ?? '')).toBe('');
  });
});
