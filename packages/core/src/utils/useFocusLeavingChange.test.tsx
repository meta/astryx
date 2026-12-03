// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useFocusLeavingChange.test.tsx
 * @input useFocusLeavingChange, rendered in a small harness
 * @output Tests that the default path moves on the next value change, and
 *   that the settle option drops a refused note or waits for a busy owner
 * @position Unit tests for the internal hook in utils/
 */

import {act, render} from '@testing-library/react';
import {useState} from 'react';
import {describe, expect, it, vi} from 'vitest';

import {
  useFocusLeavingChange,
  type FocusLeavingChangeSettle,
} from './useFocusLeavingChange';

interface Harness {
  request: () => void;
  setValue: (value: number) => void;
  rerender: () => void;
  setWaiting: (isWaiting: boolean) => void;
}

function renderHarness(
  settle: boolean,
  move: (noted: string, value: number) => void,
) {
  const harness = {} as Harness;
  function Probe() {
    const [value, setValue] = useState(0);
    const [, setTick] = useState(0);
    const [isWaiting, setWaiting] = useState(false);
    const options: FocusLeavingChangeSettle | undefined = settle
      ? {isWaiting}
      : undefined;
    const noteChange = useFocusLeavingChange(
      value,
      previous => `from ${previous}`,
      move,
      options,
    );
    harness.request = () => noteChange(value);
    harness.setValue = setValue;
    harness.rerender = () => setTick(tick => tick + 1);
    harness.setWaiting = setWaiting;
    return null;
  }
  render(<Probe />);
  return harness;
}

describe('useFocusLeavingChange', () => {
  it('without settle, keeps a note through renders and moves on the next value change, as its existing callers expect', () => {
    const move = vi.fn();
    const harness = renderHarness(false, move);
    act(() => harness.request());
    act(() => harness.rerender());
    expect(move).not.toHaveBeenCalled();
    act(() => harness.setValue(1));
    expect(move).toHaveBeenCalledExactlyOnceWith('from 0', 1);
  });

  it('with settle, moves when the change commits with the request', () => {
    const move = vi.fn();
    const harness = renderHarness(true, move);
    act(() => {
      harness.request();
      harness.setValue(1);
    });
    expect(move).toHaveBeenCalledExactlyOnceWith('from 0', 1);
  });

  it('with settle, drops a note the owner refuses, so a later change does not move', () => {
    const move = vi.fn();
    const harness = renderHarness(true, move);
    act(() => harness.request());
    act(() => harness.setValue(1));
    expect(move).not.toHaveBeenCalled();
  });

  it('with settle, keeps the note while the owner is waiting, and drops it when the wait ends without a change', () => {
    const move = vi.fn();
    const harness = renderHarness(true, move);
    act(() => {
      harness.setWaiting(true);
      harness.request();
    });
    act(() => harness.setValue(1));
    expect(move).toHaveBeenCalledExactlyOnceWith('from 0', 1);

    move.mockClear();
    act(() => {
      harness.setWaiting(true);
      harness.request();
    });
    act(() => harness.setWaiting(false));
    act(() => harness.setValue(2));
    expect(move).not.toHaveBeenCalled();
  });
});
