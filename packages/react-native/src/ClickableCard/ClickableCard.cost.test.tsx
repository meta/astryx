// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ClickableCard's per-card cost, measured (for dense card grids): JS time to mount
 * and to re-render a screen of cards, the host views each card draws, how often a re-render flattens a style or asks
 * the native side for a measure. The counts are exact and checked; the times are this machine's Jest run, for comparison
 * only (ASTRYX_COST_REPORT=1 prints them).
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {ClickableCard} from './ClickableCard';

const CARDS = 120;
const RUNS = 7;

function Grid({tick}: {tick: number}) {
  return (
    <>
      {Array.from({length: CARDS}, (_, i) => (
        <ClickableCard key={i} label={`Card ${i}`} onClick={() => undefined}>
          <Text>{`Item ${i} · ${tick}`}</Text>
        </ClickableCard>
      ))}
    </>
  );
}

const now = () => Number(process.hrtime.bigint()) / 1e6;
const median = (values: number[]) =>
  [...values].sort((x, y) => x - y)[Math.floor(values.length / 2)]!;

describe('ClickableCard per-card cost', () => {
  it('reports mount and re-render cost per card', () => {
    jest.useRealTimers();
    const mountMs: number[] = [];
    const rerenderMs: number[] = [];
    let hostsPerCard = 0;
    let flattenPerRerender = 0;
    let measurePerRerender = 0;
    for (let run = 0; run < RUNS; run += 1) {
      let tree!: renderer.ReactTestRenderer;
      const t0 = now();
      act(() => {
        tree = renderer.create(themedElement(<Grid tick={0} />));
      });
      mountMs.push((now() - t0) / CARDS);
      hostsPerCard =
        tree.root.findAll(node => typeof node.type === 'string').length / CARDS;
      const flatten = jest.spyOn(StyleSheet, 'flatten');
      // React Native's Jest host mocks give each view a jest.fn measure: count the calls a re-render makes.
      const measureCalls = () => {
        const fns = new Set<jest.Mock>();
        for (const node of tree.root.findAll(
          n =>
            (n.instance as {measure?: {mock?: unknown}} | null)?.measure
              ?.mock !== undefined,
        )) {
          fns.add((node.instance as {measure: jest.Mock}).measure);
        }
        return [...fns].reduce((sum, fn) => sum + fn.mock.calls.length, 0);
      };
      const measuresBefore = measureCalls();
      const t1 = now();
      act(() => tree.update(themedElement(<Grid tick={1} />)));
      rerenderMs.push((now() - t1) / CARDS);
      flattenPerRerender = flatten.mock.calls.length / CARDS;
      measurePerRerender = (measureCalls() - measuresBefore) / CARDS;
      flatten.mockRestore();
      act(() => tree.unmount());
    }
    const report = {
      cards: CARDS,
      mountMsPerCard: +median(mountMs).toFixed(3),
      rerenderMsPerCard: +median(rerenderMs).toFixed(3),
      hostViewsPerCard: hostsPerCard,
      styleFlattensPerCardRerender: flattenPerRerender,
      measuresPerCardRerender: measurePerRerender,
    };
    // ASTRYX_COST_REPORT=1 prints the numbers (the times are for comparing two builds on one machine, not a budget).
    if (process.env.ASTRYX_COST_REPORT) {
      console.log(`CLICKABLE_CARD_COST ${JSON.stringify(report)}`);
    }
    // The card draws its frame and its content; the iOS press fill mounts at the first press (useRowPressFeedback).
    expect(report.hostViewsPerCard).toBe(2);
    // A re-render neither flattens the frame again (useCornerRadii) nor measures (the hit floor follows onLayout).
    expect(report.styleFlattensPerCardRerender).toBe(0);
    expect(report.measuresPerCardRerender).toBe(0);
  });
});
