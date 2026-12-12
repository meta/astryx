// Copyright (c) Meta Platforms, Inc. and affiliates.

/** gap gap-art-sheet-then-picker: presentations asked for while a sheet is leaving wait for it; a lost end is capped. */
import {
  beginDismissal,
  DISMISS_CAP_MS,
  isDismissing,
  markSheetOpen,
  presentationMayWait,
  whenPresentationsSettle,
} from './presentationSettle';

describe('presentationSettle', () => {
  // The library project runs on fake timers (jest.config.cjs).
  it('resolves at once (after one task) with nothing leaving; waits for every dismissal to end', async () => {
    const free = jest.fn();
    whenPresentationsSettle().then(free, free);
    await jest.advanceTimersByTimeAsync(0);
    expect(free).toHaveBeenCalled();

    const endA = beginDismissal();
    const endB = beginDismissal();
    const waited = jest.fn();
    whenPresentationsSettle().then(waited, waited);
    await jest.advanceTimersByTimeAsync(0);
    endA();
    await Promise.resolve();
    expect(waited).not.toHaveBeenCalled();
    endB();
    endB(); // idempotent
    await jest.advanceTimersByTimeAsync(0);
    expect(waited).toHaveBeenCalled();
    expect(isDismissing()).toBe(false);
  });

  it('only an open or leaving sheet makes a presentation check (nothing open: the picker opens in the same task)', () => {
    expect(presentationMayWait()).toBe(false);
    const release = markSheetOpen();
    expect(presentationMayWait()).toBe(true);
    release();
    release();
    expect(presentationMayWait()).toBe(false);
  });

  it('a dismissal whose end is lost holds presentations back no longer than the cap', async () => {
    beginDismissal();
    const waited = jest.fn();
    whenPresentationsSettle().then(waited, waited);
    await jest.advanceTimersByTimeAsync(DISMISS_CAP_MS - 1);
    expect(waited).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(waited).toHaveBeenCalled();
  });
});
