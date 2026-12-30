// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file chartEnglish.test.tsx
 * @input Chart with its legend, rendered with Core's whole-catalog
 *   registration stubbed out; the authored English and German catalogs
 * @output Proves a chart shows its English, its translations, and the English
 *   fallback for a missing translation from the English its own modules
 *   register, not from the whole catalog that the public useTranslator loads
 * @position In tests the Core barrel loads every Core module, the public
 *   useTranslator included, so without the stub the whole catalog would
 *   hide a Charts module that does not register its English.
 */

import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, render, screen, within} from '@testing-library/react';
import {InternationalizationProvider} from '@astryxdesign/core';
import {Chart} from '../Chart';
import {bar} from '../marks';
import {
  CHARTS_ENGLISH_FALLBACK_DIR,
  ENGLISH_FALLBACK_DIR,
} from '../../../../scripts/i18n-english-fallback.mjs';

vi.mock('../../../core/src/i18n/fullEnglishFallback', () => ({
  registerFullEnglishFallback: () => {},
}));

type Authored = Record<string, {defaultMessage: string}>;

const LOCALES_DIR = path.join(__dirname, '../../../core/locales');
const readAuthored = (file: string) =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8')) as Authored;
const en = readAuthored('en.json');
const de = readAuthored('de-DE.json');

/** The message with each `{name}` argument replaced. Chart messages use no other ICU syntax. */
function fill(message: string, values: Record<string, string> = {}): string {
  expect(message).not.toMatch(/[{][^}]*,/);
  return message.replace(/\{(\w+)\}/g, (_, name: string) => values[name]);
}

// The English every loaded module registered, in the realm-wide map that
// Core's resolver reads.
const registered = (
  globalThis as unknown as Record<symbol, Record<string, string> | undefined>
)[Symbol.for('@astryxdesign/core/i18n/english-fallback/v1')];

async function keysOfGenerated(dir: string): Promise<Set<string>> {
  const keys = new Set<string>();
  const files = fs
    .readdirSync(dir, {recursive: true, encoding: 'utf8'})
    .filter(file => file.endsWith('.generated.ts'));
  for (const file of files) {
    const module = (await import(
      /* @vite-ignore */ pathToFileURL(path.join(dir, file)).href
    )) as {default: Record<string, string>};
    for (const key of Object.keys(module.default)) {
      keys.add(key);
    }
  }
  return keys;
}

// Keys no Core or Charts module names: only the whole catalog supplies them.
const named = new Set([
  ...(await keysOfGenerated(ENGLISH_FALLBACK_DIR)),
  ...(await keysOfGenerated(CHARTS_ENGLISH_FALLBACK_DIR)),
]);
const wholeCatalogOnly = Object.keys(en).filter(key => !named.has(key));

let observers: {callback: ResizeObserverCallback; elements: Element[]}[] = [];
beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly record: (typeof observers)[number];
      constructor(callback: ResizeObserverCallback) {
        this.record = {callback, elements: []};
        observers.push(this.record);
      }
      observe(element: Element) {
        this.record.elements.push(element);
      }
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Report a width for the chart's root, which gates its first draw. */
function reportWidth(width: number) {
  const observer = observers
    .filter(o => o.elements.some(element => element.localName === 'div'))
    .at(-1);
  const root = observer?.elements
    .filter(element => element.localName === 'div')
    .at(-1);
  if (observer === undefined || root === undefined) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  act(() => {
    observer.callback(
      [{target: root, contentRect: {width}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
}

function renderChart(wrap: (chart: React.ReactElement) => React.ReactElement) {
  render(
    wrap(
      <Chart
        data={[
          {month: 'Jan', revenue: 100},
          {month: 'Feb', revenue: null},
        ]}
        xKey="month"
        series={[bar('revenue')]}
        bottomAxisTitle="Month"
        leftAxisTitle="Revenue"
        legend
      />,
    ),
  );
  reportWidth(600);
}

/** Every chart string the catalog supplies, as the chart shows or names it. */
function chartStrings() {
  const image = screen.getByRole('img');
  const table = screen.getByRole('table');
  return {
    name: image.getAttribute('aria-label'),
    description: (image.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent),
    caption: table.querySelector('caption')?.textContent,
    emptyCell: within(table).getAllByRole('row').at(-1)?.lastChild?.textContent,
    legend: screen.getByRole('list').getAttribute('aria-label'),
  };
}

const series = {series: 'revenue', xKey: 'month'};

describe('chart English without the whole catalog', () => {
  it('loads no whole catalog in this file', () => {
    expect(wholeCatalogOnly.length).toBeGreaterThan(0);
    expect(registered).toBeDefined();
    expect(wholeCatalogOnly.filter(key => key in registered!)).toEqual([]);
  });

  it('shows English outside a provider', () => {
    renderChart(chart => chart);
    const name = fill(
      en['@astryx.chart.labelWithSeries'].defaultMessage,
      series,
    );
    expect(chartStrings()).toEqual({
      name,
      description: [
        fill(en['@astryx.chart.bottomAxisTitle'].defaultMessage, {
          title: 'Month',
        }),
        fill(en['@astryx.chart.leftAxisTitle'].defaultMessage, {
          title: 'Revenue',
        }),
      ],
      caption: fill(en['@astryx.chart.dataTableCaption'].defaultMessage, {
        label: name,
      }),
      emptyCell: en['@astryx.chart.noData'].defaultMessage,
      legend: en['@astryx.chartLegend.label'].defaultMessage,
    });
  });

  it('shows the shipped translations, and English for the keys a locale has not translated', () => {
    // The German catalog has no axis-title entries: they fall back to English.
    expect(de['@astryx.chart.bottomAxisTitle']).toBeUndefined();
    expect(de['@astryx.chart.leftAxisTitle']).toBeUndefined();
    renderChart(chart => (
      <InternationalizationProvider locale="de-DE" messages={{'de-DE': de}}>
        {chart}
      </InternationalizationProvider>
    ));
    const name = fill(
      de['@astryx.chart.labelWithSeries'].defaultMessage,
      series,
    );
    expect(chartStrings()).toEqual({
      name,
      description: [
        fill(en['@astryx.chart.bottomAxisTitle'].defaultMessage, {
          title: 'Month',
        }),
        fill(en['@astryx.chart.leftAxisTitle'].defaultMessage, {
          title: 'Revenue',
        }),
      ],
      caption: fill(de['@astryx.chart.dataTableCaption'].defaultMessage, {
        label: name,
      }),
      emptyCell: de['@astryx.chart.noData'].defaultMessage,
      legend: de['@astryx.chartLegend.label'].defaultMessage,
    });
  });
});
