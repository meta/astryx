# @astryxdesign/charts

Astryx charts — a config-model data visualization library built on d3.

```tsx
import {Chart, bar, line} from '@astryxdesign/charts';

<Chart data={data} xKey="month" series={[bar('revenue'), line('trend')]} />;
```

Marks are factory functions (`bar`, `line`, `area`, `dot`, `band`, `candlestick`,
`errorBar`, `referenceLine`, `trendLine`, and WebGL variants) that return config objects passed
via the `series` prop. The chart root owns **one** x/y scale that every mark, axis,
and grid line reads, so they can never disagree. It consumes `@astryxdesign/core`
theme tokens directly (StyleX build mirrors `@astryxdesign/lab`).

It ships to npm **only under the `@canary` dist-tag** — there is never a stable
(`latest`) release yet.

> Note: this package is the successor to the experimental `Chart` (formerly
> `ChartV2`) that used to live in `@astryxdesign/lab`; that code has moved here and
> d3 is a direct dependency. (Supersedes the original "thin wrappers over a peer
> engine" framing of the bootstrap scaffold.)

## Status

Under active development. The config-model chart and its marks/chrome are in place;
API and visuals are still being refined. See [`docs/`](https://github.com/meta/astryx/tree/main/packages/charts/docs) for the plan, design research, readiness audit, and
verification checklist.

## Usage

Inside the monorepo (storybook/sandbox), imports resolve via pnpm workspaces:

```tsx
import {Chart, bar, line, ChartGrid, ChartAxis} from '@astryxdesign/charts';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/charts/charts.css';
```

### Trying charts in your own project (canary)

`@astryxdesign/charts` is published **only** under the `@canary` dist-tag, so you must request that tag explicitly. There is no `latest` version to install.

```bash
npm install @astryxdesign/charts@canary @astryxdesign/core@canary
```

> Canary builds follow `main`'s tip, published at most once an hour and on demand (`<core version>-canary.g<short-sha>`, such as `0.7.22-canary.gabc1234`). They can break between any two versions — pin an exact version if you need stability.

## Marks, hooks and helpers

Each mark factory has its own reference, with its options and defaults:
`astryx component bar` (or `line`, `dot`, `area`, `band`, `candlestick`,
`errorBar`, `referenceLine`, `trendLine`, `dotGL`, `dotGLInteractive`,
`heatmapGL`, `streamGL`). Each returns a `SeriesDef` for one chart's `series`.
`follow(series)` makes the handle that the `series` option of `band()` and
`errorBar()` takes, so the band takes the line's color and each whisker sits on
its bar.

The package also exports these helpers:

| Export                       | Signature                                                                                                                                                     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useChart`                   | `useChart(): ChartContext`                                                                                                                                    | Inside `Chart`, returns the chart's size, margin, data, `xKey`, scales, resolved points, `onPointer` subscription and SVG ref, for custom marks and interaction layers. Throws outside a `Chart`.                                                                                                                                                                                                                                          |
| `useChartColors`             | `useChartColors(): ChartColorsAPI`                                                                                                                            | Returns the data-visualization colors of the current theme and color mode. The result stays the same object until the theme or mode changes.                                                                                                                                                                                                                                                                                               |
| `getChartColors`             | `getChartColors(theme: DefinedTheme, mode?: 'light' \| 'dark'): ChartColorsAPI`                                                                               | The same colors for a given theme and mode, outside React. `mode` defaults to `'light'`.                                                                                                                                                                                                                                                                                                                                                   |
| `getChartColorsFromResolver` | `getChartColorsFromResolver(resolve: (name: string) => string): ChartColorsAPI`                                                                               | The same colors from your own function that maps a token name to its value.                                                                                                                                                                                                                                                                                                                                                                |
| `compactNumber`              | `compactNumber(value, locale)`                                                                                                                                | Compact number, such as `1.2K` or `1.5M`.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `fullNumber`                 | `fullNumber(options?: {minimumFractionDigits?: number; maximumFractionDigits?: number})`                                                                      | Returns a format that writes the number without compact notation, with the locale's digit grouping, such as `1,234,567` or `1,234.5`. The fraction is rounded to at most three digits unless the options say otherwise.                                                                                                                                                                                                                    |
| `currency`                   | `currency(symbol?: string, localeOrOptions?: Locale \| {compact?: true} \| {compact: false; minimumFractionDigits?: number; maximumFractionDigits?: number})` | Returns a format that writes the amount after the symbol, in compact form when the amount's absolute value is at least 1,000 before rounding, such as `$1.5K` or `-$1.5K`. With `{compact: false}` it writes every amount in full, such as `$1,234,567`; only then does it take the fraction-digit options, which round it as they round `fullNumber`. `symbol` defaults to `'$'`. A locale given here wins over the one the chart passes. |
| `percent`                    | `percent(value, locale)`                                                                                                                                      | Percent, where `0.25` reads `25%`.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `shortDate`                  | `shortDate(value, locale, calendar?)`                                                                                                                         | Short date, such as `Jan 5`. `calendar` defaults to Gregorian.                                                                                                                                                                                                                                                                                                                                                                             |
| `monthYear`                  | `monthYear(value, locale, calendar?)`                                                                                                                         | Month and year, such as `Jan 2024`. `calendar` defaults to Gregorian.                                                                                                                                                                                                                                                                                                                                                                      |
| `isBandScale`                | `isBandScale(scale: ChartScale): scale is ScaleBand<string>`                                                                                                  | Whether a chart scale is categorical.                                                                                                                                                                                                                                                                                                                                                                                                      |
| `xPixel`                     | `xPixel(datum, xKey, xScale): number`                                                                                                                         | The x pixel of a data row: the band center on a categorical scale, and `NaN` when the value has no position.                                                                                                                                                                                                                                                                                                                               |

The formatters are `ChartValueFormat` functions, so you can pass them to a
series `formatValue`, `Chart`'s `formatXValue` or `ChartAxis`'s `formatTick`.
Each returns `undefined` for a `null` or `undefined` value, which reads "No
data", and returns any other value it cannot format as text unchanged. The
number formatters also return `undefined` for a boolean or a blank string, so
an empty cell reads "No data", not `0`. They write a negative value that
rounds to zero without a minus sign, so `-0.0004` reads `0`, not `-0`.

`ChartColorsAPI` has `categorical(n)`; `sequential[hue](n)` for `blue`,
`shamrock`, `orange`, `pink`, `purple`, `red`, `teal`, `yellow` and `gray`;
`diverging.positiveNegative(n)`, `diverging.coldHot(n)` and
`diverging.custom(negativeHue, positiveHue, n, midpoint?)`; the `semantic`
colors `positive`, `negative`, `warning` and `neutral`; the `structural` colors
`axis`, `grid`, `tick` and `label`; and `alpha(hex, opacity)`.

## Canary changes that need code changes

### `dotGLInteractive` takes no `renderTooltip`

`dotGLInteractive` no longer draws a hover card of its own. Without
`tooltip` on `Chart` or a `ChartTooltip` composed inside it, a scatter shows
no card. With either, on a chart whose primary series are all dot marks
(`dot`, `dotGL`, `dotGLInteractive`; utility marks such as `referenceLine` do
not count), a mouse or a hovering pen shows the eligible dot nearest
the pointer, within its radius plus 8 px; a dot drawn for a missing value is
never picked, and a composed `ChartTooltip` must include the series. Touch and
a pen in contact keep the grouped card when the existing input path delivers a
move.

Before:

```tsx
<Chart
  data={data}
  xKey="x"
  series={[
    dotGLInteractive('y', {
      color,
      renderTooltip: datum => <Card y={datum.y} />,
    }),
  ]}
/>
```

After:

```tsx
<Chart
  data={data}
  xKey="x"
  series={[dotGLInteractive('y', {color})]}
  tooltip={{render: (x, rows) => <Card x={x} y={rows[0].value} />}}
/>
```

`dotGLInteractive` still needs its options object with a concrete `color`.
In point mode, `tooltip.render(x, rows)` receives the picked dot's raw x
value and one row: the series `key`, `label`, `color`, the raw `value` and
its `formattedValue`. It does not receive the whole datum or the datum's
index, so content that read other fields of the datum cannot move to the
tooltip unchanged.

## Why no stable release?

`package.json` keeps `"private": true` plus an `"astryx": { "canaryOnly": true }` marker. The release workflow's stable (`latest`) job skips both private and `canaryOnly` packages, while the canary job strips `private` in its ephemeral CI checkout only (never in git) to publish the `@canary` tag. The committed `private: true` is npm's hard guarantee that no stable publish can ever happen — **do not remove it.**
