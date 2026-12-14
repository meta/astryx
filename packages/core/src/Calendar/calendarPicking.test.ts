// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file calendarPicking.test.ts
 * @input vitest, the shared Escape rule
 * @output Tests that the shared Escape rule leaves Escape alone with no
 *   marked start, and every other key always. Calendar's and the sheet's
 *   tests prove the other shared rules through each surface
 * @position Testing for calendarPicking.ts
 */

import {describe, expect, it, vi} from 'vitest';
import {cancelsRangeStart} from './calendarPicking';

describe('cancelsRangeStart', () => {
  const press = (key: string) => {
    const event = {
      key,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    };
    return event;
  };

  it('leaves Escape alone with no start, and other keys always', () => {
    for (const [key, start] of [
      ['Escape', null],
      ['Enter', '2026-07-12'],
    ] as const) {
      const event = press(key);
      expect(
        cancelsRangeStart(
          event as unknown as Parameters<typeof cancelsRangeStart>[0],
          start,
        ),
      ).toBe(false);
      expect(event.stopPropagation).not.toHaveBeenCalled();
    }
  });
});
