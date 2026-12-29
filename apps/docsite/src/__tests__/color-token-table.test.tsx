// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The color token tables keep the facts their specs name: a mode cell's
 * swatch sits on that mode's fixed backdrop (spec:AST-046 FR17), and the All
 * Tokens page's Data Visualization Tokens section shows the token names from
 * the CLI's token catalog (spec:AST-033 FR2) with Neutral's light and dark
 * values, matching the page's other color table.
 *
 * Renders the way the static build does (server markup), inside the neutral
 * theme the token pages use.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {resolveThemeTokens, Theme} from '@astryxdesign/core/theme';
import type {UseThemeReturn} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {ColorTokenTable} from '../components/tokens/ColorTokenTable';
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

function renderTable(): string {
  return renderToStaticMarkup(
    <Theme theme={neutralTheme} mode="light">
      <ColorTokenTable
        theme={
          {
            tokens: {'--color-brand': '#227DFF'},
          } as unknown as UseThemeReturn
        }
      />
    </Theme>,
  );
}

/** The text a reader sees, without tags. */
function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

/** The text assistive technology reads: without what is aria-hidden. */
function accessibleText(html: string): string {
  return visibleText(
    html.replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*<\/span>/g, ''),
  );
}

/** The short header a phone shows in a header cell. */
function phoneHeader(html: string): string | undefined {
  return /<span[^>]*aria-hidden="true"[^>]*>([^<]*)<\/span>/.exec(html)?.[1];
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

describe('the color token table', () => {
  it("shows Core's defaults under Core default headers", () => {
    const html = renderToStaticMarkup(
      <Theme theme={neutralTheme} mode="light">
        <ColorTokenTable
          theme={{tokens: {}} as unknown as UseThemeReturn}
          prefix="--color-accent"
          source="core"
        />
      </Theme>,
    );
    expect(headerCells(html).map(accessibleText)).toEqual([
      'Token',
      'Core default (light)',
      'Core default (dark)',
    ]);
    expect(headerCells(html).map(phoneHeader)).toEqual([
      undefined,
      'Light',
      'Dark',
    ]);
    const [, light, dark] = rowCells(html, '--color-accent');
    expect(visibleText(light ?? '')).toBe('#0064E0');
    expect(visibleText(dark ?? '')).toBe('#0171E3');
  });

  it('omits a site-skin color that the reference theme does not define', () => {
    const html = renderTable();
    expect(rowCells(html, '--color-brand')).toEqual([]);
  });

  it("shows each mode's swatch and value in that mode's column", () => {
    const html = renderTable();
    const [token, light, dark] = rowCells(html, '--color-text-primary');
    expect(visibleText(token ?? '')).toBe('--color-text-primary');
    expect(visibleText(light ?? '')).toBe('#000000');
    expect(swatchColors(light ?? '')).toEqual(['#000000']);
    expect(swatchSurfaces(light ?? '')).toEqual(['light #FFFFFF']);
    expect(visibleText(dark ?? '')).toBe('#FFFFFF');
    expect(swatchColors(dark ?? '')).toEqual(['#ffffff']);
    expect(swatchSurfaces(dark ?? '')).toEqual(['dark #1C1C1E']);
  });
});

describe('the All Tokens page', () => {
  const tokensTopic = docTopics.find(topic => topic.topic === 'tokens');
  const dataSection = tokensTopic?.sections.find(
    section => section.title === 'Data Visualization Tokens',
  );
  // The color rows the CLI's token doc lists for the section: each token and
  // its Core default in light and in dark mode. The section also lists the
  // data group's emphasis opacity, which the color table does not draw.
  const dataRows = (dataSection?.content ?? [])
    .flatMap(block => (block.type === 'table' ? (block.rows ?? []) : []))
    .filter(row => String(row[0]).startsWith('--color-data-'));
  const dataTokens = dataRows.map(row => row[0]);

  function renderDataSection(): string {
    return renderToStaticMarkup(
      <TokensDocView
        title="All Tokens"
        description=""
        sections={dataSection ? [dataSection] : []}
        topic="tokens"
      />,
    );
  }

  it('draws the chart token swatches and values from Neutral in both modes', () => {
    const html = renderDataSection();
    expect(headerCells(html).map(accessibleText)).toEqual([
      'Token',
      'Light',
      'Dark',
    ]);
    expect(dataRows).toHaveLength(56);
    const neutralLight = resolveThemeTokens(neutralTheme, {mode: 'light'});
    const neutralDark = resolveThemeTokens(neutralTheme, {mode: 'dark'});
    for (const token of dataTokens) {
      const [, light, dark] = rowCells(html, token);
      const expectedLight = neutralLight[token].toUpperCase();
      const expectedDark = neutralDark[token].toUpperCase();
      expect(visibleText(light ?? ''), token).toBe(expectedLight);
      expect(visibleText(dark ?? ''), token).toBe(expectedDark);
      expect(
        swatchColors(light ?? '').map(color => color.toUpperCase()),
        token,
      ).toEqual([expectedLight]);
      expect(
        swatchColors(dark ?? '').map(color => color.toUpperCase()),
        token,
      ).toEqual([expectedDark]);
    }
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
