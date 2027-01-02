// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  bar,
  useChartColors,
} from '@astryxdesign/charts';
import {Theme} from '@astryxdesign/core';
import {neutralPalettes, neutralTheme} from '@astryxdesign/theme-neutral';
import {VegaChart, type AnySpec} from '@astryxdesign/vega';
import {channels, simulate, type Vision} from './_colorVision';
import {CandlestickContrastPreview} from './_higherContrastCandlestick';

const stops = {
  current: [90, 75, 60, 45, 30],
  higherLight: [55, 50, 45, 35, 30],
  higherDark: [80, 75, 70, 65, 60],
} as const;

const contrastOptions = {
  light: [
    ['current', 'Standard · current Neutral'],
    ['higherLight', 'Higher contrast · light'],
  ],
  dark: [
    ['current', 'Standard · current Neutral'],
    ['higherDark', 'Higher contrast · dark'],
  ],
} as const;

const views = [
  ['original', 'Original vision'],
  ['protan', 'Protanopia'],
  ['deutan', 'Deuteranopia'],
  ['tritan', 'Tritanopia'],
] as const satisfies ReadonlyArray<readonly [Vision, string]>;

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const regions = [
  {name: 'North', values: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, -4]},
  {name: 'Central', values: [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 3, -2]},
  {name: 'South', values: [-3, -2, -1, 0, 1, 2, 3, 4, 5, 2, 1, -1]},
] as const;
const data = regions.flatMap(({name, values}) =>
  months.map((month, i) => ({month, region: name, change: values[i]})),
);
const north = data.filter(row => row.region === 'North');
const values = Array.from({length: 11}, (_, i) => i - 5);
const cards = {
  light: neutralPalettes.neutral.light[100],
  dark: neutralPalettes.neutral.dark[10],
};
type Mode = keyof typeof cards;
const formatChange = (value: number) =>
  `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value)}°`;

function ramp(choice: keyof typeof stops, mode: Mode) {
  const steps = stops[choice];
  const midpoint =
    choice === 'higherDark'
      ? 45
      : mode === 'light' && choice !== 'current'
        ? 60
        : 90;
  return [
    ...[...steps].reverse().map(step => neutralPalettes.blue[mode][step]),
    neutralPalettes.neutral[mode][midpoint],
    ...steps.map(step => neutralPalettes.red[mode][step]),
  ];
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex: string, card: string) {
  const a = luminance(hex);
  const b = luminance(card);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function contrastWithCard(hex: string, card: string) {
  const ratio = contrastRatio(hex, card);
  const rounded = `${ratio.toFixed(1)}:1`;
  return ratio < 3 && rounded === '3.0:1'
    ? `${rounded} rounded (${ratio.toFixed(3)}:1, below 3:1)`
    : rounded;
}

function temperatureHeatmap(colors: string[]): AnySpec {
  return divergingHeatmap({
    title: 'Temperature difference by region',
    rows: data,
    category: 'region',
    order: regions.map(({name}) => name),
    value: 'change',
    colors,
  });
}

function divergingHeatmap({
  title,
  rows,
  category,
  order,
  value,
  colors,
}: {
  title: string;
  rows: Record<string, unknown>[];
  category: string;
  order: string[];
  value: string;
  colors: string[];
}): AnySpec {
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    title: {text: title, anchor: 'start'},
    width: 'container',
    height: order.length * 24,
    background: 'transparent',
    data: {values: rows},
    mark: {type: 'rect', cornerRadius: 2},
    encoding: {
      x: {
        field: 'month',
        type: 'ordinal',
        sort: months,
        scale: {paddingInner: 0.08},
        axis: {
          title: null,
          labelAngle: 0,
          labelOverlap: 'greedy',
          ticks: false,
          domain: false,
        },
      },
      y: {
        field: category,
        type: 'ordinal',
        sort: order,
        scale: {paddingInner: 0.08},
        axis: {title: null, ticks: false, domain: false},
      },
      color: {
        field: value,
        type: 'ordinal',
        scale: {domain: values, range: colors},
        legend: null,
      },
    },
  };
}

function RampComparison({
  choice,
  title,
  vision,
  mode,
}: {
  choice: keyof typeof stops;
  title: string;
  vision: Vision;
  mode: Mode;
}) {
  const original = ramp(choice, mode);
  const colors = original.map(hex => simulate(hex, vision));
  return (
    <article
      aria-label={title}
      style={{
        minWidth: 0,
        padding: 16,
        background: 'var(--color-background-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 12,
      }}>
      <h3 style={{margin: '0 0 4px', fontSize: 17}}>{title}</h3>
      <p
        style={{
          margin: '0 0 12px',
          fontSize: 13,
          color: 'var(--color-text-secondary)',
        }}>
        Lowest color contrast against the card:{' '}
        <strong>
          {Math.min(
            ...colors.map(color => contrastRatio(color, cards[mode])),
          ).toFixed(3)}
          :1
        </strong>
        . Zero: <strong>{contrastWithCard(colors[5], cards[mode])}</strong>.
      </p>
      <Chart
        title="North · monthly temperature difference"
        data={north}
        xKey="month"
        yDomain={[-5, 5]}
        series={[
          bar('change', {
            color: row => colors[Number(row.change) + 5],
            label: 'From normal',
          }),
        ]}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={number =>
                typeof number === 'number' ? formatChange(number) : null
              }
            />
            <ChartAxis position="bottom" />
          </>
        }
        grid={<ChartGrid />}
        tooltip
        height={200}
      />
      <div style={{marginTop: 12, overflowX: 'auto'}}>
        <VegaChart
          style={{minWidth: 300}}
          viewOptions={{renderer: 'svg'}}
          spec={temperatureHeatmap(colors)}
        />
      </div>
      <ul
        aria-label="Color key: degrees from normal"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
          gap: 2,
          padding: 0,
          margin: '12px 0 0',
          listStyle: 'none',
        }}>
        {values.map((value, index) => (
          <li key={value} style={{textAlign: 'center', fontSize: 11}}>
            <span
              aria-hidden="true"
              style={{
                display: 'block',
                height: 24,
                borderRadius: 3,
                background: colors[index],
                marginBottom: 4,
              }}
            />
            {formatChange(value)}
          </li>
        ))}
      </ul>
    </article>
  );
}

function ContrastPreview() {
  return (
    <section
      id="temperature"
      aria-label="Temperature contrast comparison"
      style={{marginTop: 24}}>
      <h2 style={{fontSize: 20, margin: 0}}>Standard vs. Higher contrast</h2>
      <p style={{margin: '6px 0 12px'}}>
        Blue means below normal, gray means normal, and red means above normal.
        Both charts use the same data and scale. In light mode, check whether
        −1° and +1° are easier to tell apart from gray. In dark mode, check
        whether zero is still easy to find without competing with the extremes.
        Standard uses the current Neutral palette; Higher contrast is a preview
        only.
      </p>
      {(['light', 'dark'] as const).map(mode => (
        <Theme key={mode} theme={neutralTheme} mode={mode}>
          <section
            aria-label={`${mode === 'light' ? 'Light' : 'Dark'} contrast comparison`}
            style={{
              marginTop: 12,
              padding: 16,
              borderRadius: 12,
              colorScheme: mode,
              background: 'var(--color-background-body)',
              color: 'var(--color-text-primary)',
            }}>
            <h3 style={{fontSize: 18, margin: 0}}>
              {mode === 'light' ? 'Light mode' : 'Dark mode'}
            </h3>
            {views.map(([vision, label]) => (
              <section key={vision} aria-label={label} style={{marginTop: 12}}>
                <h4 style={{fontSize: 14, margin: '0 0 8px'}}>{label}</h4>
                <div
                  style={{
                    display: 'grid',
                    gap: 12,
                    gridTemplateColumns:
                      'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                  }}>
                  {contrastOptions[mode].map(([choice, title]) => (
                    <RampComparison
                      key={choice}
                      choice={choice}
                      title={title}
                      mode={mode}
                      vision={vision}
                    />
                  ))}
                </div>
              </section>
            ))}
          </section>
        </Theme>
      ))}
    </section>
  );
}

// Illustrative seasonal ice cream shops; each pair is earned and spent ($k).
const shopLocations = [
  {
    name: 'Waterfront',
    amounts: [
      [14, 25],
      [17, 24],
      [23, 28],
      [29, 31],
      [33, 32],
      [41, 37],
      [44, 34],
      [42, 34],
      [34, 31],
      [17, 18],
      [21, 25],
      [18, 24],
    ],
  },
  {
    name: 'Downtown',
    amounts: [
      [22, 24],
      [21, 23],
      [24, 20],
      [27, 25],
      [30, 28],
      [34, 30],
      [38, 35],
      [39, 32],
      [32, 28],
      [29, 29],
      [25, 27],
      [24, 26],
    ],
  },
  {
    name: 'City Park',
    amounts: [
      [9, 17],
      [12, 18],
      [17, 20],
      [22, 23],
      [26, 24],
      [32, 26],
      [39, 29],
      [37, 28],
      [27, 25],
      [22, 21],
      [16, 22],
      [12, 24],
    ],
  },
];
const earningsData = shopLocations.flatMap(({name, amounts}) =>
  months.map((month, index) => {
    const [earned, spent] = amounts[index];
    return {month, location: name, earned, spent, net: earned - spent};
  }),
);
const netThresholds = [2, 4, 6, 10];
const netLabels = [
  '−$10k or more',
  '−$6–9k',
  '−$4–5k',
  '−$2–3k',
  '−$1k',
  '$0',
  '+$1k',
  '+$2–3k',
  '+$4–5k',
  '+$6–9k',
  '+$10k or more',
];
const earningsHeatmapData = earningsData.map(row => ({
  ...row,
  band:
    Math.sign(row.net) *
    (1 +
      netThresholds.filter(threshold => Math.abs(row.net) >= threshold).length),
}));

const waterfrontData = earningsHeatmapData.filter(
  row => row.location === shopLocations[0].name,
);

function formatThousands(value: number) {
  return `${value < 0 ? '−' : value > 0 ? '+' : ''}$${Math.abs(value)}${value === 0 ? '' : 'k'}`;
}

function earningsHigherContrast(mode: Mode) {
  const shades =
    mode === 'light' ? ([55, 45, 35, 25, 15] as const) : stops.higherDark;
  return [
    ...[...shades].reverse().map(step => neutralPalettes.red[mode][step]),
    neutralPalettes.neutral[mode][mode === 'light' ? 60 : 45],
    ...shades.map(step => neutralPalettes.green[mode][step]),
  ];
}

function EarningsContrastChart({
  mode,
  vision,
  higher,
}: {
  mode: Mode;
  vision: Vision;
  higher: boolean;
}) {
  const chartColors = useChartColors();
  // The built-in returns green first; this numeric legend runs negative to positive.
  const palette = higher
    ? earningsHigherContrast(mode)
    : chartColors.diverging.positiveNegative(values.length).reverse();
  const colors = palette.map(color => simulate(color, vision));
  const min = Math.min(
    ...colors.map(color => contrastRatio(color, cards[mode])),
  );
  const title = higher ? 'Higher contrast' : 'Standard · current Neutral';
  return (
    <article
      aria-label={title}
      style={{
        minWidth: 0,
        padding: 16,
        background: 'var(--color-background-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 12,
      }}>
      <h4 style={{margin: '0 0 4px', fontSize: 17}}>{title}</h4>
      <p
        style={{
          margin: '0 0 12px',
          fontSize: 13,
          color: 'var(--color-text-secondary)',
        }}>
        Lowest palette contrast against the card:{' '}
        <strong>{min.toFixed(3)}:1</strong>.
      </p>
      <Chart
        title="Waterfront shop · monthly profit or loss"
        data={waterfrontData}
        xKey="month"
        yDomain={[-12, 12]}
        margin={{left: 60}}
        series={[
          bar('net', {
            color: row => colors[Number(row.band) + 5],
            label: 'Profit or loss',
            formatValue: value =>
              typeof value === 'number' ? formatThousands(value) : null,
          }),
        ]}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={value =>
                typeof value === 'number' ? formatThousands(value) : null
              }
            />
            <ChartAxis position="bottom" />
          </>
        }
        grid={<ChartGrid />}
        tooltip
        height={220}
      />
      <div style={{marginTop: 16, overflowX: 'auto'}}>
        <VegaChart
          style={{minWidth: 300}}
          viewOptions={{renderer: 'svg'}}
          spec={divergingHeatmap({
            title: 'Monthly profit or loss by shop',
            rows: earningsHeatmapData,
            category: 'location',
            order: shopLocations.map(({name}) => name),
            value: 'band',
            colors,
          })}
        />
      </div>
      <ul
        aria-label="Color key for profit or loss"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
          gap: 3,
          listStyle: 'none',
          padding: 0,
          margin: '8px 0 0',
        }}>
        {netLabels.map((label, index) => (
          <li key={label} style={{textAlign: 'center', fontSize: 11}}>
            <span
              aria-hidden="true"
              style={{
                display: 'block',
                height: 24,
                borderRadius: 3,
                background: colors[index],
                marginBottom: 4,
              }}
            />
            {label}
          </li>
        ))}
      </ul>
    </article>
  );
}

function EarningsContrastPreview() {
  return (
    <section
      id="earned-spent"
      aria-labelledby="earned-spent-title"
      style={{marginTop: 32}}>
      <h2 id="earned-spent-title" style={{fontSize: 20, margin: 0}}>
        Profit / Loss · Seasonal ice cream shops
      </h2>
      <p style={{margin: '6px 0 12px'}}>
        Three fictional ice cream shops earn more in summer but still have costs
        in quieter months. Both charts show earned minus spent. Red means a
        loss, gray means break-even, and green means a profit. The data table
        shows what each shop earned and spent in the same month.
      </p>
      {(['light', 'dark'] as const).map(mode => (
        <Theme key={mode} theme={neutralTheme} mode={mode}>
          <section
            aria-label={`${mode} earned and spent comparison`}
            style={{
              marginTop: 12,
              padding: 16,
              borderRadius: 12,
              colorScheme: mode,
              background: 'var(--color-background-body)',
              color: 'var(--color-text-primary)',
            }}>
            <h3 style={{fontSize: 18, margin: 0}}>
              {mode === 'light' ? 'Light mode' : 'Dark mode'}
            </h3>
            {views.map(([vision, label]) => (
              <section key={vision} aria-label={label} style={{marginTop: 12}}>
                <h4 style={{fontSize: 14, margin: '0 0 8px'}}>{label}</h4>
                <div
                  style={{
                    display: 'grid',
                    gap: 12,
                    gridTemplateColumns:
                      'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                  }}>
                  <EarningsContrastChart
                    mode={mode}
                    vision={vision}
                    higher={false}
                  />
                  <EarningsContrastChart mode={mode} vision={vision} higher />
                </div>
              </section>
            ))}
          </section>
        </Theme>
      ))}
      <details style={{marginTop: 16}}>
        <summary>View earnings and spending data</summary>
        <table style={{textAlign: 'start', marginTop: 8}}>
          <caption>Monthly earnings and spending by ice cream shop</caption>
          <thead>
            <tr>
              <th scope="col">Shop and month</th>
              <th scope="col">Earned</th>
              <th scope="col">Spent</th>
              <th scope="col">Earned minus spent</th>
              <th scope="col">Direction</th>
            </tr>
          </thead>
          <tbody>
            {earningsData.map(({month, location, earned, spent, net}) => (
              <tr key={`${location}-${month}`}>
                <th scope="row">
                  {location} · {month}
                </th>
                <td>${earned}k</td>
                <td>${spent}k</td>
                <td>{formatThousands(net)}</td>
                <td>
                  {net < 0
                    ? 'Spent more'
                    : net > 0
                      ? 'Earned more'
                      : 'Break-even'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function Preview() {
  return (
    <Theme theme={neutralTheme} mode="dark">
      <main
        style={{
          maxWidth: 1800,
          margin: '16px auto',
          padding: 20,
          background: 'var(--color-background-body)',
          color: 'var(--color-text-primary)',
          colorScheme: 'dark',
        }}>
        <header>
          <h1 style={{fontSize: 24, margin: 0}}>Higher contrast charts</h1>
          <p style={{margin: '6px 0 0'}}>
            Compare Standard and Higher contrast in light and dark mode for
            temperature differences, profit or loss, and candlesticks.
          </p>
          <nav
            aria-label="Chart examples"
            style={{display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8}}>
            <a href="#temperature" style={{color: 'inherit'}}>
              Temperature vs. normal
            </a>
            <a href="#earned-spent" style={{color: 'inherit'}}>
              Profit / Loss
            </a>
            <a href="#candlesticks" style={{color: 'inherit'}}>
              Candlesticks
            </a>
          </nav>
        </header>
        <ContrastPreview />
        <details style={{marginTop: 24}}>
          <summary>View chart data</summary>
          <div style={{overflowX: 'auto'}}>
            <table style={{width: '100%', textAlign: 'center'}}>
              <caption>Degrees from normal by region and month</caption>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  {months.map(month => (
                    <th scope="col" key={month}>
                      {month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {regions.map(({name, values: row}) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {row.map((value, i) => (
                      <td key={months[i]}>{formatChange(value)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <EarningsContrastPreview />
        <CandlestickContrastPreview />
      </main>
    </Theme>
  );
}

const meta: Meta = {
  title: 'Charts/Colors/Higher contrast',
  parameters: {controls: {disable: true}},
};
export default meta;

export const Comparison: StoryObj = {render: () => <Preview />};
