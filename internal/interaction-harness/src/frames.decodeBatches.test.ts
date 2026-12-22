// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file frames.decodeBatches.test.ts
 * @input A fake page whose scratch page answers each decode batch (no browser)
 * @output `trackMarkers` decodes every batch of a long cast in order, and
 *   starts no batch after one fails: it throws that batch's error and closes
 *   its scratch page.
 * @position Unit test of ./frames' decode pool; the browser self-test of
 *   trackMarkers is frames.trackMarkers.interaction.browser.spec.ts.
 */

import type {Page} from '@playwright/test';
import {describe, expect, it} from 'vitest';
import {type CastFrame, trackMarkers} from './frames';

/**
 * A page whose scratch page answers each decode batch after `answerMs`, with
 * one box per frame at x = the frame's time. With `failFirst`, the first
 * batch fails at once. It counts the batches it was asked to decode.
 */
function fakePage({
  answerMs,
  failFirst = false,
}: {
  answerMs: number;
  failFirst?: boolean;
}): {
  readonly page: Page;
  readonly started: () => number;
  readonly closed: () => boolean;
} {
  let started = 0;
  let closed = false;
  const scratch = {
    evaluate: (
      _decode: unknown,
      {batch}: {batch: readonly {data: string}[]},
    ) => {
      started += 1;
      if (failFirst && started === 1) {
        return Promise.reject(new Error('the first batch did not decode'));
      }
      return new Promise(resolve => {
        setTimeout(() => {
          resolve(
            batch.map(item => ({
              boxes: [{x: Number(item.data), y: 0, width: 1, height: 1}],
              pixels: [1],
              scale: 1,
            })),
          );
        }, answerMs);
      });
    },
    close: async () => {
      closed = true;
    },
  };
  const page = {
    context: () => ({newPage: async () => scratch}),
  } as unknown as Page;
  return {page, started: () => started, closed: () => closed};
}

/** `count` frames: 12 make one decode batch. */
function castOf(count: number): CastFrame[] {
  return Array.from({length: count}, (_, t) => ({
    t,
    data: String(t),
    format: 'png',
    viewportWidth: 402,
    viewportHeight: 714,
  }));
}

const CONTROL: readonly [number, number, number] = [0, 255, 255];

describe('trackMarkers decode batches', () => {
  it('decodes every batch of a long cast, in frame order', async () => {
    const {page, started, closed} = fakePage({answerMs: 5});
    const [track] = await trackMarkers(page, castOf(120), {colors: [CONTROL]});
    expect(started()).toBe(10);
    expect(track.map(frame => frame.box?.x)).toEqual(
      castOf(120).map(frame => frame.t),
    );
    expect(closed()).toBe(true);
  });

  it('starts no batch after one fails, and throws its error', async () => {
    const {page, started, closed} = fakePage({answerMs: 20, failFirst: true});
    // Ten batches. Four start at once, and the first fails before any other
    // ends, so the other six never start.
    await expect(
      trackMarkers(page, castOf(120), {colors: [CONTROL]}),
    ).rejects.toThrow('the first batch did not decode');
    expect(started()).toBe(4);
    expect(closed()).toBe(true);
  });
});
