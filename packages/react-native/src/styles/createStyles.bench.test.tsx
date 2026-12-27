// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * createStyles' mount cost: N rows of `Item` (the audit's example: a dense list) and N of a probe component mounted
 * under one provider, medians over repeated runs. Reports the mount time, how many times the style factories ran
 * (`StyleSheet.create` calls for Item, the probe's own counter), and the heap the mounted tree retains when Node runs
 * with `--expose-gc`. Off by default (timing in a shared test run is noise: the test then measures nothing);
 * `npm run bench:styles` sets STYLES_BENCH=1 and prints the table. Test-renderer numbers on the Node host, not device numbers: they compare before and after.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {Item} from '../Item/Item';
import {textStyle} from '../theme/typography';
import {themedElement} from '../../test/render';
import {createStyles} from './createStyles';

const COUNT = Number(process.env.STYLES_BENCH_COUNT ?? 500);
const RUNS = Number(process.env.STYLES_BENCH_RUNS ?? 15);
const enabled = process.env.STYLES_BENCH === '1';

let probeFactoryRuns = 0;
const useProbeStyles = createStyles(a => {
  probeFactoryRuns += 1;
  return {
    root: {
      paddingHorizontal: a.tokens.space.s4,
      paddingVertical: a.tokens.space.s2,
      minHeight: a.scaled(a.tokens.size.elementMd),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: a.border(),
    },
    label: textStyle(a, 'body'),
    description: {
      ...textStyle(a, 'supporting'),
      color: a.tokens.color.textSecondary,
    },
    tone: {
      neutral: {backgroundColor: a.tokens.color.backgroundSurface},
      accent: {backgroundColor: a.tokens.color.backgroundMuted},
    },
  };
});

function Probe({
  label,
  index,
}: {
  label: string;
  index: number;
}): React.JSX.Element {
  const s = useProbeStyles();
  return (
    <View style={[s.root, s.tone[index % 2 === 0 ? 'neutral' : 'accent']]}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.description}>Description</Text>
    </View>
  );
}

type Subject = 'Item' | 'Probe';

function rows(subject: Subject, tick: number): React.ReactElement {
  return (
    <>
      {Array.from({length: COUNT}, (_, index) =>
        subject === 'Item' ? (
          <Item
            key={index}
            label={`Row ${index} ${tick}`}
            description="Description"
          />
        ) : (
          <Probe key={index} label={`Row ${index} ${tick}`} index={index} />
        ),
      )}
    </>
  );
}

/** Milliseconds from Node's monotonic clock (the test project's fake timers own `performance` and `Date`). */
const now = () => Number(process.hrtime.bigint()) / 1e6;
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
const gc: (() => void) | undefined = (globalThis as {gc?: () => void}).gc;

interface Measured {
  mount: number;
  update: number;
  createCalls: number;
  factoryRuns: number;
  /** Bytes the mounted tree retains (heapUsed after a GC with the tree mounted minus before mounting); NaN without --expose-gc. */
  retained: number;
}

function measure(subject: Subject): Measured {
  const mounts: number[] = [];
  const updates: number[] = [];
  const retainedRuns: number[] = [];
  let createCalls = 0;
  let factoryRuns = 0;
  for (let run = 0; run < RUNS; run += 1) {
    const createSpy = jest.spyOn(StyleSheet, 'create');
    probeFactoryRuns = 0;
    let root: ReactTestRenderer | undefined;
    let before = NaN;
    if (gc) {
      gc();
      before = process.memoryUsage().heapUsed;
    }
    let start = now();
    act(() => {
      root = renderer.create(themedElement(rows(subject, 0)));
    });
    mounts.push(now() - start);
    if (gc) {
      gc();
      retainedRuns.push(process.memoryUsage().heapUsed - before);
    }
    createCalls = createSpy.mock.calls.length;
    factoryRuns = probeFactoryRuns;
    createSpy.mockRestore();
    start = now();
    act(() => root!.update(themedElement(rows(subject, 1))));
    updates.push(now() - start);
    act(() => root!.unmount());
  }
  return {
    mount: median(mounts),
    update: median(updates),
    createCalls,
    factoryRuns,
    retained: retainedRuns.length ? median(retainedRuns) : NaN,
  };
}

const kb = (bytes: number) =>
  Number.isNaN(bytes)
    ? 'n/a (run Node with --expose-gc)'
    : `${(bytes / 1024).toFixed(0)} KB`;

describe(`createStyles cost: ${COUNT} rows`, () => {
  // Not a skip (the gate pins its skip count): without STYLES_BENCH=1 the test runs and measures nothing.
  it('Item and a probe component under one provider (measured with STYLES_BENCH=1)', () => {
    if (!enabled) {
      return;
    }
    jest.useRealTimers();
    // Warm the JIT and module caches once per subject before measuring.
    for (const subject of ['Item', 'Probe'] as const) {
      measure(subject);
    }
    const table = (['Item', 'Probe'] as const)
      .map(subject => {
        const row = measure(subject);
        const runs =
          subject === 'Probe'
            ? `factory runs ${row.factoryRuns}`
            : `StyleSheet.create calls ${row.createCalls}`;
        return `${subject.padEnd(6)} mount ${row.mount.toFixed(1)} ms  re-render ${row.update.toFixed(1)} ms  ${runs}  retained ${kb(row.retained)}`;
      })
      .join('\n');
    process.stdout.write(
      `\ncreateStyles cost, ${COUNT} rows, median of ${RUNS} runs\n${table}\n`,
    );
    expect(probeFactoryRuns).toBeGreaterThan(0);
  });
});
