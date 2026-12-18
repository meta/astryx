// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useMemo, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Button, Selector, Slider, Theme} from '@astryxdesign/core';
import {
  generateTonalPalette,
  type TonalPaletteAnchor,
} from '@astryxdesign/core/palette';
import {neutralPalettes, neutralTheme} from '@astryxdesign/theme-neutral';
import {VegaChart, type AnySpec} from '@astryxdesign/vega';

const modes = ['light', 'dark'] as const;
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hours = [
  '8 AM',
  '9 AM',
  '10 AM',
  '11 AM',
  'Noon',
  '1 PM',
  '2 PM',
  '3 PM',
  '4 PM',
  '5 PM',
  '6 PM',
  '7 PM',
];
const orderCounts = [
  [6, 11, 24, 35, 62, 54, 40, 29, 34, 54, 70, 48],
  [10, 18, 29, 42, 67, 59, 43, 37, 39, 61, 77, 55],
  [13, 17, 33, 46, 71, 65, 47, 40, 45, 62, 82, 64],
  [15, 21, 29, 43, 74, 69, 53, 44, 50, 73, 87, 70],
  [16, 23, 37, 53, 84, 75, 61, 56, 63, 86, 98, 81],
  [20, 31, 52, 66, 96, 89, 72, 65, 77, 92, 100, 86],
  [0, 24, 43, 55, 88, 78, 70, 50, 58, 76, 91, 68],
];

const recipe = 'astryx-oklch-v2';
const maxStops = 100;
const anchorOptions = Object.entries(neutralPalettes).flatMap(
  ([family, palette]) => {
    if (typeof palette === 'string') {
      return [];
    }
    const light: Readonly<Record<number, string>> = palette.light;
    const dark: Readonly<Record<number, string>> = palette.dark;
    return Object.keys(light).flatMap(tone => {
      const stop = Number(tone);
      if (!dark[stop]) {
        return [];
      }
      const name =
        family === 'neutral'
          ? 'Gray'
          : family[0].toUpperCase() + family.slice(1);
      return [
        {
          label: `${name} ${stop}`,
          family,
          stop,
          light: light[stop],
          dark: dark[stop],
        },
      ];
    });
  },
);
const compareLabels = new Intl.Collator('en', {numeric: true}).compare;
const anchorsByLabel = new Map(
  anchorOptions
    .sort((a, b) => compareLabels(a.label, b.label))
    .map(anchor => [anchor.label, anchor]),
);
const anchorLabels = [...anchorsByLabel.keys()];
const optionalAnchorLabels = ['None', ...anchorLabels];
type Anchor = (typeof anchorOptions)[number];

function renderAnchorOption({value}: {value: string}) {
  const anchor = anchorsByLabel.get(value);
  return (
    <span style={{display: 'inline-flex', gap: 8, alignItems: 'center'}}>
      {anchor && (
        <span
          aria-hidden="true"
          style={{
            width: 24,
            height: 14,
            flexShrink: 0,
            borderRadius: 4,
            border: '1px solid rgba(0, 0, 0, 0.24)',
            background: `linear-gradient(90deg, ${anchor.light} 50%, ${anchor.dark} 50%)`,
          }}
        />
      )}
      <span>{value}</span>
    </span>
  );
}

function findAnchor(label: string) {
  const anchor = anchorsByLabel.get(label);
  if (!anchor) {
    throw new Error(`Unknown Neutral palette color: ${label}`);
  }
  return anchor;
}

function generateRamp(
  count: number,
  low: Anchor,
  high: Anchor,
  middle?: Anchor,
) {
  const stops = Array.from(
    {length: count},
    (_, index) => 35 + (index * 50) / (count - 1),
  );
  const middleIndex = Math.floor(count / 2);
  const positions = middle ? [0, middleIndex, count - 1] : [0, count - 1];
  const selected = middle ? [low, middle, high] : [low, high];
  const anchors: TonalPaletteAnchor[] = modes.flatMap(mode =>
    selected.map((anchor, index) => ({
      mode,
      stop: stops[count - 1 - positions[index]],
      color: anchor[mode],
      policy: 'exact',
    })),
  );
  const result = generateTonalPalette({
    recipe,
    families: [{id: 'orders', seed: high.light, anchors}],
    stops,
  });
  const {light, dark} = result.palette.orders;
  if (!light || !dark) {
    throw new Error('The heatmap generator must return both color modes.');
  }
  const displayStops = [...result.stops].reverse();
  return {
    light: displayStops.map(stop => light[stop]),
    dark: displayStops.map(stop => dark[stop]),
    anchorIndices: positions,
  };
}

function tryRamp(count: number, low: Anchor, high: Anchor, middle?: Anchor) {
  try {
    return {ramp: generateRamp(count, low, high, middle), error: null};
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const mode = modes.find(mode =>
      message.includes(`${mode} ramp is not luminance-monotonic`),
    );
    return {
      ramp: null,
      error: mode
        ? `This ramp reverses lightness in ${mode} mode. Try a darker high color, a different middle color, or fewer stops.`
        : 'This ramp couldn’t be generated. Try different colors or fewer stops.',
    };
  }
}

function bandFor(count: number, stops: number) {
  return Math.min(stops - 1, Math.floor((count * stops) / 100));
}

function heatmap(colors: string[]): AnySpec {
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    description:
      'Online orders by day and hour. The color scale below runs from fewer to more orders. Exact values are in the table below the comparisons.',
    width: 'container',
    height: 168,
    background: 'transparent',
    data: {
      values: days.flatMap((day, row) =>
        hours.map((hour, column) => {
          const count = orderCounts[row][column];
          return {day, hour, count, band: bandFor(count, colors.length)};
        }),
      ),
    },
    mark: {type: 'rect', cornerRadius: 2},
    encoding: {
      x: {
        field: 'hour',
        type: 'ordinal',
        sort: hours,
        axis: {
          title: null,
          labelAngle: 0,
          values: ['8 AM', '10 AM', 'Noon', '2 PM', '4 PM', '6 PM'],
          ticks: false,
          domain: false,
        },
      },
      y: {
        field: 'day',
        type: 'ordinal',
        sort: days,
        axis: {title: null, ticks: false, domain: false},
      },
      color: {
        field: 'band',
        type: 'ordinal',
        scale: {domain: colors.map((_, index) => index), range: colors},
        legend: null,
      },
    },
  };
}

function luminance(hex: string) {
  const rgb = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [16, 8, 0].map(shift => {
    const channel = ((rgb >> shift) & 255) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function PaletteCard({
  title,
  colors,
  anchorIndices,
}: {
  title: string;
  colors: string[];
  anchorIndices: number[];
}) {
  const tones = colors.map(luminance);
  const distinct = new Set(colors).size;
  const darkens = tones.every(
    (tone, index) => index === 0 || tone < tones[index - 1],
  );
  return (
    <article
      aria-label={title}
      style={{
        background: 'var(--color-background-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 12,
        padding: 16,
        minWidth: 0,
      }}>
      <h3 style={{margin: 0, fontSize: 18}}>{title}</h3>
      <p style={{margin: '4px 0 12px', color: 'var(--color-text-secondary)'}}>
        {distinct === colors.length
          ? `${distinct} distinct colors`
          : `${colors.length - distinct} repeated ${colors.length - distinct === 1 ? 'color' : 'colors'}`}{' '}
        ·{' '}
        {darkens
          ? 'Darkens at every step'
          : 'Warning: does not darken at every step'}
      </p>
      <div style={{overflowX: 'auto'}}>
        <VegaChart
          style={{minWidth: 280}}
          viewOptions={{renderer: 'svg'}}
          spec={heatmap(colors)}
        />
      </div>
      <div
        aria-hidden="true"
        style={{
          display: 'flex',
          gap: colors.length > 16 ? 1 : 3,
          marginTop: 12,
        }}>
        {colors.map((color, index) => (
          <span
            key={index}
            style={{background: color, height: 20, flex: 1, borderRadius: 2}}
          />
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 4,
          fontSize: 12,
        }}>
        <span>0 orders</span>
        <span>100 orders</span>
      </div>
      <p style={{margin: '10px 0 0', fontSize: 12}}>
        Pinned stops:{' '}
        {anchorIndices
          .map(index => `${index + 1} (${colors[index].toUpperCase()})`)
          .join(' · ')}
      </p>
      <details style={{marginTop: 8}}>
        <summary>View all color stops</summary>
        <ol style={{marginBottom: 0}}>
          {colors.map((color, index) => (
            <li key={index}>
              <code>{color.toUpperCase()}</code>
              {anchorIndices.includes(index)
                ? ' · Neutral anchor'
                : ' · Generated'}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

function Preview() {
  const [count, setCount] = useState(8);
  const [lowLabel, setLow] = useState('Yellow 85');
  const [highLabel, setHigh] = useState('Red 35');
  const [middleLabel, setMiddle] = useState('Orange 60');
  const low = findAnchor(lowLabel);
  const high = findAnchor(highLabel);
  const middle = middleLabel === 'None' ? undefined : findAnchor(middleLabel);
  const two = useMemo(() => tryRamp(count, low, high), [count, low, high]);
  const three = useMemo(
    () => (count >= 3 && middle ? tryRamp(count, low, high, middle) : null),
    [count, low, high, middle],
  );
  const [copyFeedback, setCopyFeedback] = useState('');
  const selected = middle ? three?.ramp : two.ramp;
  const exportText = selected
    ? JSON.stringify(
        {
          recipe,
          count,
          anchors: (middle ? [low, middle, high] : [low, high]).map(
            ({family, stop, light, dark}) => ({family, stop, light, dark}),
          ),
          light: selected.light,
          dark: selected.dark,
        },
        null,
        2,
      )
    : '';
  const copySetup = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopyFeedback('Copied the setup and both color arrays.');
    } catch {
      setCopyFeedback(
        'Couldn’t copy automatically. Open Palette setup and copy it from there.',
      );
    }
  };
  return (
    <Theme theme={neutralTheme} mode="light">
      <main
        style={{
          maxWidth: 1540,
          margin: '16px auto',
          padding: 20,
          background: 'var(--color-background-body)',
          color: 'var(--color-text-primary)',
        }}>
        <header>
          <h1 style={{margin: 0, fontSize: 24}}>Generate a heatmap palette</h1>
          <p style={{margin: '6px 0 12px'}}>
            This preview uses Astryx’s <code>generateTonalPalette()</code> from{' '}
            <code>@astryxdesign/core/palette</code>. Only the selected anchors
            are exact colors from the Neutral palette. The generator creates the
            shades between them separately for light and dark mode. Those shades
            can change when you change the number of stops; they are not picked
            from a fixed set of Neutral colors or added as tokens.
          </p>
          <div
            style={{
              display: 'grid',
              gap: 12,
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
            }}>
            <Selector
              label="Low color"
              value={lowLabel}
              options={anchorLabels}
              hasSearch
              renderOption={renderAnchorOption}
              renderValue={renderAnchorOption}
              onChange={value => {
                if (value) {
                  setLow(value);
                  setCopyFeedback('');
                }
              }}
            />
            <Selector
              label="Middle color (optional)"
              value={middleLabel}
              options={optionalAnchorLabels}
              hasSearch
              renderOption={renderAnchorOption}
              renderValue={renderAnchorOption}
              onChange={value => {
                if (value) {
                  setMiddle(value);
                  setCopyFeedback('');
                }
              }}
            />
            <Selector
              label="High color"
              value={highLabel}
              options={anchorLabels}
              hasSearch
              renderOption={renderAnchorOption}
              renderValue={renderAnchorOption}
              onChange={value => {
                if (value) {
                  setHigh(value);
                  setCopyFeedback('');
                }
              }}
            />
            <Slider
              label="Color stops"
              value={count}
              valueDisplay="text"
              onChange={(value: number) => {
                setCount(value);
                setCopyFeedback('');
              }}
              min={2}
              max={maxStops}
              step={1}
            />
          </div>
          <p style={{margin: '8px 0 0', fontSize: 13}}>
            Swatches show light mode on the left and dark mode on the right.
            Drag the slider or use the arrow keys to choose 2–{maxStops} stops.
            Each stop is one band on the same 0–100 order scale. More stops give
            finer bands, not necessarily shades you can tell apart at a glance.
          </p>
          <div
            style={{
              display: 'flex',
              gap: 12,
              alignItems: 'center',
              marginTop: 12,
            }}>
            <Button
              label="Copy palette setup"
              variant="secondary"
              isDisabled={!selected}
              onClick={copySetup}
            />
            <span role="status">{copyFeedback}</span>
          </div>
          {selected && (
            <details style={{marginTop: 8}}>
              <summary>Palette setup and color arrays</summary>
              <pre style={{overflowX: 'auto', maxHeight: 240}}>
                {exportText}
              </pre>
            </details>
          )}
        </header>
        {modes.map(mode => (
          <Theme key={mode} theme={neutralTheme} mode={mode}>
            <section
              aria-label={`${mode} mode`}
              style={{
                marginTop: 20,
                padding: 16,
                borderRadius: 12,
                background: 'var(--color-background-body)',
                color: 'var(--color-text-primary)',
                colorScheme: mode,
              }}>
              <h2 style={{margin: '0 0 8px', fontSize: 18}}>
                {mode === 'light' ? 'Light mode' : 'Dark mode'}
              </h2>
              <div
                style={{
                  display: 'grid',
                  gap: 12,
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                }}>
                {two.ramp ? (
                  <PaletteCard
                    title={`Two anchors · ${low.label} → ${high.label}`}
                    colors={two.ramp[mode]}
                    anchorIndices={two.ramp.anchorIndices}
                  />
                ) : (
                  <p>Two anchors: {two.error}</p>
                )}
                {middle &&
                  (three?.ramp ? (
                    <PaletteCard
                      title={`Three anchors · ${low.label} → ${middle.label} → ${high.label}`}
                      colors={three.ramp[mode]}
                      anchorIndices={three.ramp.anchorIndices}
                    />
                  ) : (
                    <p>
                      Three anchors:{' '}
                      {three?.error ??
                        'Choose at least three stops to include a middle color.'}
                    </p>
                  ))}
              </div>
            </section>
          </Theme>
        ))}
        <details style={{marginTop: 16}}>
          <summary>View exact order counts</summary>
          <div style={{overflowX: 'auto'}}>
            <table style={{width: '100%', textAlign: 'center'}}>
              <caption>Illustrative online orders by day and hour</caption>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {hours.map(hour => (
                    <th key={hour} scope="col">
                      {hour}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day, index) => (
                  <tr key={day}>
                    <th scope="row">{day}</th>
                    {orderCounts[index].map((count, column) => (
                      <td key={hours[column]}>{count}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </main>
    </Theme>
  );
}

const meta: Meta = {
  title: 'Charts/Colors/Heatmap palette generator',
  parameters: {controls: {disable: true}, layout: 'fullscreen'},
};
export default meta;
export const Exploration: StoryObj = {render: () => <Preview />};
