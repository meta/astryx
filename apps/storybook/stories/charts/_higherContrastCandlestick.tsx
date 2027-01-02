// Copyright (c) Meta Platforms, Inc. and affiliates.

import {Chart, ChartAxis, ChartGrid, candlestick} from '@astryxdesign/charts';
import {Theme} from '@astryxdesign/core';
import {neutralPalettes, neutralTheme} from '@astryxdesign/theme-neutral';
import {channels, simulate, type Vision} from './_colorVision';
import {dailySharePriceData} from './_data';

const modes = ['light', 'dark'] as const;
const higherContrastColors = {
  light: [neutralPalettes.green.light[55], neutralPalettes.red.light[20]],
  dark: [neutralPalettes.green.dark[45], neutralPalettes.red.dark[85]],
} as const;

const views = [
  ['original', 'Original vision'],
  ['protan', 'Protanopia'],
  ['deutan', 'Deuteranopia'],
  ['tritan', 'Tritanopia'],
  ['gray', 'Grayscale'],
] as const satisfies ReadonlyArray<readonly [Vision | 'gray', string]>;
type PreviewVision = (typeof views)[number][0];

const standardColors = {
  light: ['#198100', '#C9303A'],
  dark: ['#64AF4C', '#FF705D'],
} as const;

function relativeLuminance(hex: string) {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function fillContrast(up: string, down: string) {
  const a = relativeLuminance(up);
  const b = relativeLuminance(down);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function displayColor(hex: string, vision: PreviewVision) {
  if (vision !== 'gray') {
    return simulate(hex, vision);
  }
  const y = relativeLuminance(hex);
  const srgb = y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055;
  const channel = Math.round(srgb * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${channel.repeat(3)}`;
}

function closeDirection(open: number, close: number) {
  if (close > open) {
    return {symbol: '+', label: 'Closed higher'};
  }
  if (close < open) {
    return {symbol: '−', label: 'Closed lower'};
  }
  return {symbol: '=', label: 'Unchanged'};
}

function CandleData() {
  return (
    <details style={{marginTop: 12}}>
      <summary>View chart data</summary>
      <div style={{overflowX: 'auto', marginTop: 8}}>
        <table
          style={{width: '100%', textAlign: 'start', whiteSpace: 'nowrap'}}>
          <caption>Daily open and close prices in US dollars</caption>
          <thead>
            <tr>
              {['Date', 'Open', 'Close', 'Change', 'Direction'].map(label => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dailySharePriceData.map(({day, open, close}) => {
              const {symbol, label} = closeDirection(open, close);
              const change = Math.abs(close - open).toFixed(2);
              return (
                <tr key={day}>
                  <th scope="row" style={{textAlign: 'start'}}>
                    {day}
                  </th>
                  <td>${open.toFixed(2)}</td>
                  <td>${close.toFixed(2)}</td>
                  <td>
                    {close !== open && symbol}${change}
                  </td>
                  <td>{label}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function CandlestickChart({
  title,
  pair,
  vision,
}: {
  title: string;
  pair: readonly [string, string];
  vision: PreviewVision;
}) {
  const [up, down] = pair.map(hex => displayColor(hex, vision));
  const chartTitle = `${title} · ${fillContrast(up, down).toFixed(2)}:1`;
  return (
    <article
      aria-label={chartTitle}
      style={{
        minWidth: 0,
        padding: 12,
        background: 'var(--color-background-card)',
        border: '1px solid var(--color-border)',
        borderRadius: 12,
      }}>
      <Chart
        data={dailySharePriceData}
        xKey="day"
        title={chartTitle}
        series={[
          candlestick({
            open: 'open',
            high: 'high',
            low: 'low',
            close: 'close',
            upColor: up,
            downColor: down,
          }),
        ]}
        grid={<ChartGrid />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        height={220}
      />
      <ul
        aria-label="Candle directions"
        style={{
          listStyle: 'none',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px 16px',
          margin: '6px 0 0',
          padding: 0,
        }}>
        {[
          [up, 'Closed higher'],
          [down, 'Closed lower'],
        ].map(([color, label]) => (
          <li
            key={label}
            style={{display: 'inline-flex', alignItems: 'center', gap: 6}}>
            <span
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: color,
              }}
            />
            {label}
          </li>
        ))}
      </ul>
      <CandleData />
    </article>
  );
}

export function CandlestickContrastPreview() {
  return (
    <section
      id="candlesticks"
      aria-labelledby="candlestick-contrast-title"
      style={{marginTop: 32}}>
      <header style={{marginBottom: 16}}>
        <h2 id="candlestick-contrast-title" style={{fontSize: 20, margin: 0}}>
          Candlesticks: Standard vs. Higher contrast
        </h2>
        <p style={{margin: '6px 0 0'}}>
          Standard keeps the original semantic red and green. Higher contrast
          uses lighter and darker fills to distinguish higher and lower closes
          without adding symbols to the candles. Each title compares the two
          fills shown, not their contrast against the card. Both versions offer
          exact values and direction in View chart data.
        </p>
      </header>
      <div style={{display: 'grid', gap: 24}}>
        {modes.map(mode => (
          <Theme key={mode} theme={neutralTheme} mode={mode}>
            <section
              aria-label={`${mode} mode`}
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'var(--color-background-body)',
                color: 'var(--color-text-primary)',
                colorScheme: mode,
              }}>
              <h3 style={{fontSize: 20, margin: 0}}>
                {mode === 'light' ? 'Light mode' : 'Dark mode'}
              </h3>
              {views.map(([vision, label]) => (
                <section
                  key={vision}
                  aria-label={label}
                  style={{marginTop: 18}}>
                  <h4 style={{fontSize: 15, margin: '0 0 8px'}}>{label}</h4>
                  <div
                    style={{
                      display: 'grid',
                      gap: 12,
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(min(100%, 470px), 1fr))',
                    }}>
                    <CandlestickChart
                      title="Standard"
                      pair={standardColors[mode]}
                      vision={vision}
                    />
                    <CandlestickChart
                      title="Higher contrast"
                      pair={higherContrastColors[mode]}
                      vision={vision}
                    />
                  </div>
                </section>
              ))}
            </section>
          </Theme>
        ))}
      </div>
    </section>
  );
}
