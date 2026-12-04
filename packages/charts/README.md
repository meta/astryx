# @astryxdesign/charts

Astryx charts — a config-model data visualization library built on d3.

```tsx
import {Chart, bar, line} from '@astryxdesign/charts';

<Chart data={data} xKey="month" series={[bar('revenue'), line('trend')]} />;
```

Marks are factory functions (`bar`, `line`, `area`, `dot`, `band`, `candlestick`,
`errorBar`, `referenceLine`, and WebGL variants) that return config objects passed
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

> Canary builds follow `main`'s tip, published at most once an hour and on demand (`0.x.y-canary.<sha>`). They can break between any two versions — pin an exact version if you need stability.

## Canary changes that need code changes

### `dotGLInteractive` takes no `renderTooltip`

`dotGLInteractive` no longer draws a hover card of its own. Without
`tooltip` on `Chart` or a `ChartTooltip` composed inside it, a scatter shows
no card. With either, on a chart drawn only with dot marks (`dot`, `dotGL`,
`dotGLInteractive`), a mouse or a hovering pen shows the eligible dot nearest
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
