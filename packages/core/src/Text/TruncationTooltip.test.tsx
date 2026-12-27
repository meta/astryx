// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TruncationTooltip.test.tsx
 * @input useTruncationTooltipInterest with a measure, and mouse moves
 * @output Proof that a hover measures the text once, on its first move, and
 *   again only after the pointer leaves and a new hover starts; that a mouse
 *   press ends the hover across a re-render; and that the
 *   Tooltip module loads on the first hover over cut text, not at mount
 * @position Unit tests for Text/TruncationTooltip.tsx.
 */

import type {PointerEvent} from 'react';
import {act, renderHook, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {useTruncationTooltipInterest} from './TruncationTooltip';

const imports = vi.hoisted(() => ({count: 0}));

vi.mock('../Tooltip/Tooltip', async importOriginal => {
  imports.count += 1;
  return importOriginal();
});

function mouseMove(): PointerEvent<HTMLElement> {
  return {
    pointerType: 'mouse',
    nativeEvent: new MouseEvent('pointermove'),
  } as unknown as PointerEvent<HTMLElement>;
}

describe('useTruncationTooltipInterest: hover', () => {
  it('measures once per hover, not on every move', () => {
    // Text that fits: the measure says it is not truncated, so no hover
    // ever becomes the interest.
    const measure = vi.fn(() => false);
    const {result} = renderHook(() =>
      useTruncationTooltipInterest(false, measure),
    );
    act(() => {
      for (let i = 0; i < 20; i++) {
        result.current.onPointerMove(mouseMove());
      }
    });
    expect(measure).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.onPointerLeave({} as unknown as PointerEvent<HTMLElement>);
      result.current.onPointerMove(mouseMove());
      result.current.onPointerMove(mouseMove());
    });
    expect(measure).toHaveBeenCalledTimes(2);
  });
});

describe('useTruncationTooltipInterest: a press ends the hover', () => {
  it("keeps a mouse press's end of the hover when the tooltip turns on", () => {
    // The press's own measurement turns the tooltip on, which renders the
    // hook again; a later move over the text still records no hover.
    const measure = vi.fn(() => true);
    const {result, rerender} = renderHook(
      ({isEnabled}) => useTruncationTooltipInterest(isEnabled, measure),
      {initialProps: {isEnabled: false}},
    );
    act(() => {
      result.current.onPointerDown({
        pointerType: 'mouse',
        nativeEvent: new PointerEvent('pointerdown', {pointerType: 'mouse'}),
        currentTarget: document.body,
      } as unknown as PointerEvent<HTMLElement>);
    });
    rerender({isEnabled: true});
    measure.mockClear();
    act(() => {
      result.current.onPointerMove(mouseMove());
    });
    expect(measure).not.toHaveBeenCalled();
    expect(result.current.isWanted).toBe(false);
  });
});

describe('useTruncationTooltipInterest: load', () => {
  it('loads the Tooltip module on the first hover over cut text, not at mount', async () => {
    const measure = vi.fn(() => true);
    const {result} = renderHook(() =>
      useTruncationTooltipInterest(false, measure),
    );
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(imports.count).toBe(0);
    expect(result.current.tooltip).toBeNull();
    act(() => {
      result.current.onPointerMove(mouseMove());
    });
    // The real Tooltip module loads here; under load that takes a while.
    await waitFor(() => expect(result.current.tooltip).not.toBeNull(), {
      timeout: 15000,
    });
    expect(imports.count).toBe(1);
    expect(result.current.isWanted).toBe(true);
  });
});
