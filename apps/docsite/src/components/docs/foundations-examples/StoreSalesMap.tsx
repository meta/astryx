// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {useCallback, useState} from 'react';
import {Layer, Surface} from 'recharts';
import {ChartLegend} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars, focusVars} from '@astryxdesign/core/theme/tokens.stylex';

// Serve the companion U.S. Atlas geometry at this URL in your app.
// The Styling guide links to the exact JSON file with its attribution.
const boundaryPath = '/images/styling-us-states.json';
type StateBoundary = {id: string; name: string; d: string};

// Illustrative average weekly sales per store, keyed by state FIPS code.
const weeklySales = {
  '01': 12_500,
  '02': 12_000,
  '04': 20_000,
  '05': 11_500,
  '06': 28_400,
  '08': 22_500,
  '09': 21_100,
  '10': 15_500,
  '12': 23_100,
  '13': 20_400,
  '15': 17_300,
  '16': 8_400,
  '17': 19_900,
  '18': 14_400,
  '19': 9_800,
  '20': 13_800,
  '21': 12_400,
  '22': 13_000,
  '24': 18_600,
  '25': 26_100,
  '26': 21_000,
  '27': 17_800,
  '28': 8_900,
  '29': 15_800,
  '30': 8_500,
  '31': 10_200,
  '32': 24_600,
  '33': 12_700,
  '34': 26_400,
  '35': 9_600,
  '36': 27_600,
  '37': 22_200,
  '39': 18_700,
  '40': 14_400,
  '41': 18_800,
  '42': 21_800,
  '44': 16_700,
  '45': 16_700,
  '47': 19_000,
  '48': 27_200,
  '49': 16_000,
  '51': 24_700,
  '53': 26_000,
  '54': 9_400,
  '55': 18_100,
};

const ranges = [
  {upper: 10000, label: 'Under $10k', color: dataVars['--color-data-yellow-1']},
  {
    upper: 12500,
    label: '$10k to <$12.5k',
    color: dataVars['--color-data-yellow-2'],
  },
  {
    upper: 15000,
    label: '$12.5k to <$15k',
    color: dataVars['--color-data-orange-2'],
  },
  {
    upper: 17500,
    label: '$15k to <$17.5k',
    color: dataVars['--color-data-orange-3'],
  },
  {
    upper: 20000,
    label: '$17.5k to <$20k',
    color: dataVars['--color-data-categorical-orange'],
  },
  {
    upper: 22500,
    label: '$20k to <$22.5k',
    color: dataVars['--color-data-orange-4'],
  },
  {
    upper: 25000,
    label: '$22.5k to <$25k',
    color: dataVars['--color-data-red-4'],
  },
  {
    upper: Infinity,
    label: '$25k or more',
    color: dataVars['--color-data-red-5'],
  },
] as const;
const noData = {label: 'No data', color: dataVars['--color-data-neutral']};
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const styles = stylex.create({
  map: {display: 'block', maxWidth: '100%', height: 'auto'},
  state: {
    cursor: 'pointer',
    outlineStyle: 'none',
    strokeWidth: {default: 0.75, ':focus-visible': 2, ':hover': 2},
    stroke: {
      default: colorVars['--color-text-secondary'],
      ':focus-visible': focusVars['--focus-outline-color'],
    },
  },
});

export default function StoreSalesMap() {
  const [states, setStates] = useState<StateBoundary[]>([]);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  // Load the public geometry when this map mounts, including in Playground.
  const loadBoundaries = useCallback((element: HTMLDivElement | null) => {
    if (element === null) {
      return;
    }
    const abort = new AbortController();
    void fetch(boundaryPath, {signal: abort.signal, credentials: 'omit'})
      .then(response => {
        if (!response.ok) {
          throw new Error('State boundaries unavailable');
        }
        return response.json() as Promise<{states: StateBoundary[]}>;
      })
      .then(({states: boundaries}) => {
        if (!abort.signal.aborted) {
          setStates(boundaries);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setFailed(true);
        }
      });
    return () => abort.abort();
  }, []);

  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Heading level={3}>Average weekly sales per store by state</Heading>
      <div ref={loadBoundaries}>
        {failed ? (
          <Text color="secondary">
            The map could not load its state boundaries.
          </Text>
        ) : states.length === 0 ? (
          <Text color="secondary">Loading state boundaries…</Text>
        ) : (
          <Surface
            width="100%"
            height={320}
            viewBox={{x: 0, y: 0, width: 640, height: 320}}
            role="group"
            aria-label="Average weekly sales per store by state"
            {...stylex.props(styles.map)}>
            <Layer>
              {states.map(({id, name, d}) => {
                const amount: number | undefined =
                  weeklySales[id as keyof typeof weeklySales];
                const range =
                  amount === undefined
                    ? noData
                    : (ranges.find(({upper}) => amount < upper) ?? noData);
                const label = `${name}: ${amount === undefined ? 'No data' : dollars.format(amount)}`;
                return (
                  <path
                    key={id}
                    d={d}
                    fill={range.color}
                    aria-label={label}
                    role="button"
                    tabIndex={0}
                    onPointerEnter={() => setActive(label)}
                    onFocus={() => setActive(label)}
                    onClick={() => setActive(label)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setActive(label);
                      }
                    }}
                    {...stylex.props(styles.state)}>
                    <title>{label}</title>
                  </path>
                );
              })}
            </Layer>
          </Surface>
        )}
      </div>
      <ChartLegend
        items={[...ranges, noData].map(({label, color}) => ({
          label,
          color,
          type: 'bar',
        }))}
      />
      <Text type="supporting" color="secondary">
        {active ?? 'Choose a state to see its average weekly sales.'}
      </Text>
    </VStack>
  );
}
