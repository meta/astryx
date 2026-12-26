// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableHeatmapColumns.tsx
 * @input Table data and the heatmap columns, by column key
 * @output A Table plugin that fills each heat cell with a data-ramp band
 * @position Lab Table plugin on the public plugin protocol; stable Table stays unchanged
 */
import {useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {TablePlugin} from '@astryxdesign/core/Table';
import {
  dataVars,
  type DataTokenName,
} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {useDevWarning} from '@astryxdesign/core/hooks';

/** The sequential data ramps a heat column can use. */
export const TABLE_HEATMAP_RAMPS = [
  'blue',
  'gray',
  'orange',
  'pink',
  'purple',
  'red',
  'shamrock',
  'teal',
  'yellow',
] as const;

export type TableHeatmapRamp = (typeof TABLE_HEATMAP_RAMPS)[number];

/** One band of a ramp: 1 is the lightest, 5 the darkest. */
export type TableHeatmapBand = 1 | 2 | 3 | 4 | 5;

/** How one column turns its values into heat. */
export interface TableHeatmapColumn<T> {
  /** The data ramp the column paints with. @default 'blue' */
  ramp?: TableHeatmapRamp;
  /**
   * The value range the ramp spans, low first. Values outside it take the
   * nearest end band. @default the smallest and largest value in `data`
   */
  domain?: readonly [low: number, high: number];
  /** Reads a row's value. @default the row's value at the column key */
  getValue?: (row: T) => unknown;
}

/** Options for {@link useTableHeatmapColumns}. */
export interface UseTableHeatmapColumnsOptions<T> {
  /** Every row of the table: pass the same array as Table's `data`. */
  data: ReadonlyArray<T>;
  /**
   * The heat columns, by column key. Keep the object stable between renders,
   * so the scales and the plugin keep their identity.
   */
  columns: Readonly<Record<string, TableHeatmapColumn<T>>>;
}

/**
 * Fallback for browsers without contrast-color(). With Core's default
 * data ramps, `--color-on-light` and `--color-on-dark`, every band reaches
 * 4.5:1 with the text it takes, in both modes. Only the gray ramp changes in
 * dark mode, and its bands keep the same text. A theme with its own ramp
 * colors can need the other text on a band.
 */
const FIRST_DARK_BAND: Record<TableHeatmapRamp, TableHeatmapBand> = {
  blue: 4,
  gray: 4,
  orange: 5,
  pink: 4,
  purple: 4,
  red: 4,
  shamrock: 4,
  teal: 5,
  yellow: 5,
};

const BAND_COUNT = 5;

/** The token names that paint one band. */
export function heatmapBandPaint(
  ramp: TableHeatmapRamp,
  band: TableHeatmapBand,
): {
  backgroundToken: DataTokenName;
  textToken: '--color-on-light' | '--color-on-dark';
} {
  return {
    backgroundToken: `--color-data-${ramp}-${band}` as DataTokenName,
    textToken:
      band >= FIRST_DARK_BAND[ramp] ? '--color-on-dark' : '--color-on-light',
  };
}

const styles = stylex.create({
  // A heat cell keeps its band colour in every row state, so its text keeps
  // its contrast. A pinned column paints `--table-sticky-background` as its
  // opaque base and replays the row's `--table-row-overlay` over it; a heat
  // cell sets the base to its band and clears the overlay. A truncating cell
  // wraps its value in Text, which reads `--color-text-primary`, so the cell
  // sets that token to its text colour too.
  fill: (background: string, text: string) => ({
    backgroundColor: background,
    color: {
      default: text,
      '@supports (color: contrast-color(currentColor))': `contrast-color(${background})`,
    },
    '--color-text-primary': {
      default: text,
      '@supports (color: contrast-color(currentColor))': `contrast-color(${background})`,
    },
    '--table-sticky-background': background,
    '--table-row-overlay': 'transparent',
  }),
});

interface ColumnScale<T> {
  readonly read: (row: T) => unknown;
  readonly low: number;
  readonly high: number;
  readonly span: number;
  readonly fills: ReadonlyArray<stylex.StyleXStyles>;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isIncreasingPair(
  domain: readonly [number, number] | undefined,
): domain is readonly [number, number] {
  return (
    domain != null &&
    isFiniteNumber(domain[0]) &&
    isFiniteNumber(domain[1]) &&
    domain[0] < domain[1]
  );
}

function bandOf<T>(scale: ColumnScale<T>, value: number): TableHeatmapBand {
  const {low, high, span} = scale;
  if (span <= 0 || value <= low) {
    return 1;
  }
  if (value >= high) {
    return BAND_COUNT;
  }
  // Halve before subtracting only when the finite endpoints overflow the span.
  const place = Number.isFinite(span)
    ? (value - low) / span
    : (value / 2 - low / 2) / (high / 2 - low / 2);
  return Math.min(
    BAND_COUNT,
    Math.floor(place * BAND_COUNT) + 1,
  ) as TableHeatmapBand;
}

function buildScale<T>(
  key: string,
  column: TableHeatmapColumn<T>,
  data: ReadonlyArray<T>,
): ColumnScale<T> {
  const read =
    column.getValue ?? ((row: T) => (row as Record<string, unknown>)[key]);
  const ramp = column.ramp ?? 'blue';
  let low = Infinity;
  let high = -Infinity;
  if (isIncreasingPair(column.domain)) {
    [low, high] = column.domain;
  } else {
    for (const row of data) {
      const value = read(row);
      if (isFiniteNumber(value)) {
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
    }
  }
  const fills = ([1, 2, 3, 4, 5] as const).map(band => {
    const paint = heatmapBandPaint(ramp, band);
    return styles.fill(
      dataVars[paint.backgroundToken],
      colorVars[paint.textToken],
    );
  });
  return {
    read,
    low,
    high,
    span: high > low ? high - low : 0,
    fills,
  };
}

/**
 * Returns a Table plugin that fills each cell of the named columns with a
 * band of a data ramp, from the cell value's place in the column's range.
 *
 * The cell keeps its value as text, so the colour is never the only cue.
 * CSS contrast-color() chooses text against the resolved band. Older browsers
 * use the fallback text tokens paired with Core's default bands. The range
 * comes from every row in `data`, so a windowed table scales over all its
 * rows, not only the mounted ones. A missing or non-numeric value leaves its
 * cell unpainted.
 *
 * @example
 * ```
 * const heatmap = useTableHeatmapColumns({
 *   data: rows,
 *   columns: HEAT_COLUMNS, // {sales: {ramp: 'blue'}}, defined once
 * });
 * <Table data={rows} columns={columns} plugins={{heatmap}} />
 * ```
 */
export function useTableHeatmapColumns<T extends Record<string, unknown>>({
  data,
  columns,
}: UseTableHeatmapColumnsOptions<T>): TablePlugin<T> {
  const invalidDomains = useMemo(
    () =>
      Object.keys(columns).filter(key => {
        const domain = columns[key]?.domain;
        return domain != null && !isIncreasingPair(domain);
      }),
    [columns],
  );
  useDevWarning(
    'useTableHeatmapColumns',
    `the domain of column ${invalidDomains.map(key => `"${key}"`).join(', ')} is not two finite numbers, low then high. Such a column scales over its data instead.`,
    invalidDomains.length > 0,
  );
  const scales = useMemo(
    () =>
      new Map(
        Object.entries(columns).map(([key, column]) => [
          key,
          buildScale(key, column, data),
        ]),
      ),
    [columns, data],
  );
  return useMemo<TablePlugin<T>>(
    () => ({
      // Without a declared row model, a body-cell transform makes the row
      // model custom, and Table turns row windowing off.
      rowModel: 'flat',
      transformBodyCell(props, column, item) {
        const scale = scales.get(column.key);
        if (scale == null) {
          return props;
        }
        const value = scale.read(item);
        if (!isFiniteNumber(value)) {
          return props;
        }
        return {
          ...props,
          xstyle: [...props.xstyle, scale.fills[bandOf(scale, value) - 1]],
        };
      },
    }),
    [scales],
  );
}
