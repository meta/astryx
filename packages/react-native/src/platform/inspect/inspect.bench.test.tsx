// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The component inspector's cost (docs/showcase/inspector.md § Cost): 500 Items mounted and re-rendered with no
 * provider (off), an idle provider and an active one, medians over repeated runs. Off by default (timing in a shared
 * test run is noise); `npm run bench:inspect` sets INSPECT_BENCH=1 and prints the table. Test-renderer numbers on the
 * Node host, not device numbers: they compare the three modes, nothing more.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {Item} from '../../Item/Item';
import {themedElement} from '../../../test/render';
import {InspectProvider} from './InspectProvider';
import {createInspectRegistry} from './registry';

const COUNT = 500;
const RUNS = Number(process.env.INSPECT_BENCH_RUNS ?? 15);
const enabled = process.env.INSPECT_BENCH === '1';

type Mode = 'off' | 'idle' | 'active';

function List({tick}: {tick: number}): React.JSX.Element {
  return (
    <>
      {Array.from({length: COUNT}, (_, index) => (
        <Item
          key={index}
          label={`Row ${index} ${tick}`}
          description="Description"
        />
      ))}
    </>
  );
}

function tree(
  mode: Mode,
  tick: number,
  registry: ReturnType<typeof createInspectRegistry>,
): React.ReactElement {
  const list = <List tick={tick} />;
  return themedElement(
    mode === 'off' ? (
      list
    ) : (
      <InspectProvider registry={registry} isActive={mode === 'active'}>
        {list}
      </InspectProvider>
    ),
  );
}

/** Milliseconds from Node's monotonic clock (the test project's fake timers own `performance` and `Date`). */
const now = () => Number(process.hrtime.bigint()) / 1e6;

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

function measure(mode: Mode): {
  mount: number;
  update: number;
  registered: number;
} {
  const mounts: number[] = [];
  const updates: number[] = [];
  let registered = 0;
  for (let run = 0; run < RUNS; run += 1) {
    const registry = createInspectRegistry();
    let root: ReactTestRenderer | undefined;
    let start = now();
    act(() => {
      root = renderer.create(tree(mode, 0, registry));
    });
    mounts.push(now() - start);
    start = now();
    act(() => root!.update(tree(mode, 1, registry)));
    updates.push(now() - start);
    registered = registry.list().length;
    act(() => root!.unmount());
  }
  return {mount: median(mounts), update: median(updates), registered};
}

(enabled ? describe : describe.skip)('inspector cost: 500 Items', () => {
  beforeAll(() => {
    jest.useRealTimers();
  });
  it('off, idle and active', () => {
    // Warm the JIT and module caches once per mode before measuring.
    for (const mode of ['off', 'idle', 'active'] as const) {
      measure(mode);
    }
    const rows = (['off', 'idle', 'active'] as const).map(mode => ({
      mode,
      ...measure(mode),
    }));
    const base = rows[0]!;
    const table = rows
      .map(
        row =>
          `${row.mode.padEnd(6)} mount ${row.mount.toFixed(1)} ms (${((row.mount / base.mount - 1) * 100).toFixed(1)}%)  re-render ${row.update.toFixed(1)} ms (${((row.update / base.update - 1) * 100).toFixed(1)}%)  registered ${row.registered}`,
      )
      .join('\n');
    process.stdout.write(
      `\ninspector cost, ${COUNT} Items, median of ${RUNS} runs\n${table}\n`,
    );
    expect(rows[2]!.registered).toBeGreaterThanOrEqual(COUNT);
    expect(rows[1]!.registered).toBe(0);
  });
});
