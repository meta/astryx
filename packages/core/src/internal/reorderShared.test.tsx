// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorderShared.test.tsx
 * @input The parts of a List's reorder that Core's internal reorder entry
 *   shares with a collection that runs its own reorder mode
 * @output Proof that the mode hint offers either axis's moves and Done, in
 *   physical order on the inline axis. The autoscroll keeps the reorder
 *   tick. The scroll watch folds a foreign scroll, a mouse drags past the
 *   slop, and a preview copy falls back to its bare box. The object's
 *   `start(key)` reaches a collection mounted with `mountReorderStarter`
 * @position Testing for internal/reorder-mode.ts and internal/reorder.ts
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createReorderable} from '../reorderable/createReorderable';
import {mountReorderStarter} from './reorder';
import {
  attachReorderMouse,
  bareCopyOf,
  previewCopyOf,
  ReorderModeHint,
  reorderAutoscroll,
  watchReorderScroll,
} from './reorder-mode';

describe("Core's internal reorder entry, for a collection's own reorder mode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hints the inline moves and Done, which do what their keys do, and disables a move past an end', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    const onDone = vi.fn();
    const target = document.createElement('button');
    document.body.append(target);
    const {rerender} = render(
      <ReorderModeHint
        target={target}
        axis="inline"
        onMove={onMove}
        onDone={onDone}
      />,
    );
    // jsdom never opens a popover, so the hint stays hidden there.
    await user.click(
      screen.getByRole('button', {name: 'Move left', hidden: true}),
    );
    await user.click(
      screen.getByRole('button', {name: 'Move right', hidden: true}),
    );
    await user.click(screen.getByRole('button', {name: 'Done', hidden: true}));
    expect(onMove.mock.calls).toEqual([['left'], ['right']]);
    expect(onDone).toHaveBeenCalledTimes(1);
    rerender(
      <ReorderModeHint
        target={target}
        axis="block"
        onMove={onMove}
        onDone={onDone}
      />,
    );
    await user.click(
      screen.getByRole('button', {name: 'Move down', hidden: true}),
    );
    expect(onMove).toHaveBeenLastCalledWith('down');
    rerender(
      <ReorderModeHint
        target={null}
        axis="block"
        onMove={onMove}
        onDone={onDone}
      />,
    );
    expect(
      screen.queryByRole('button', {name: 'Done', hidden: true}),
    ).not.toBeInTheDocument();
    // A move past the collection's end is disabled and does nothing; the
    // other move still works.
    onMove.mockClear();
    rerender(
      <ReorderModeHint
        target={target}
        axis="inline"
        disabledMoves={['left']}
        onMove={onMove}
        onDone={onDone}
      />,
    );
    const left = screen.getByRole('button', {name: 'Move left', hidden: true});
    expect(left).toHaveAttribute('aria-disabled', 'true');
    await user.click(left);
    expect(onMove).not.toHaveBeenCalled();
    const right = screen.getByRole('button', {
      name: 'Move right',
      hidden: true,
    });
    expect(right).not.toHaveAttribute('aria-disabled');
    await user.click(right);
    expect(onMove.mock.calls).toEqual([['right']]);
    // The two inline moves keep their physical order in right-to-left: they
    // sit in a left-to-right group, and Done follows in the page's direction.
    expect(left.parentElement).toBe(right.parentElement);
    expect(left.parentElement).toHaveAttribute('dir', 'ltr');
    expect(left.compareDocumentPosition(right)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      screen.getByRole('button', {name: 'Done', hidden: true}).parentElement,
    ).not.toBe(left.parentElement);
    target.remove();
  });

  it("scrolls on UIKit's 20 ms reorder tick, catches up one late tick, and skips a longer stall", () => {
    vi.useFakeTimers({toFake: ['setInterval', 'clearInterval']});
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    try {
      let step = 12;
      const apply = vi.fn((delta: number) => delta);
      const autoscroll = reorderAutoscroll({step: () => step, apply});
      autoscroll.update();
      clock = 20;
      act(() => {
        vi.advanceTimersByTime(20);
      });
      expect(apply.mock.calls).toEqual([[12]]);
      // A fire 20 ms late scrolls two steps, as a run loop's late timer does.
      clock = 60;
      act(() => {
        vi.advanceTimersByTime(20);
      });
      expect(apply).toHaveBeenLastCalledWith(24);
      // A longer stall still scrolls two steps, not one for each lost tick.
      clock = 400;
      act(() => {
        vi.advanceTimersByTime(20);
      });
      expect(apply).toHaveBeenLastCalledWith(24);
      step = 0;
      autoscroll.update();
      expect(autoscroll.isRunning).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drags from a handle with a mouse once it moves past the slop, and reports each place', () => {
    const container = document.createElement('div');
    const handle = document.createElement('button');
    const label = document.createElement('span');
    handle.append(label);
    container.append(handle);
    document.body.append(container);
    const onGesture = vi.fn();
    let isCoarse = false;
    const mouse = attachReorderMouse(container, () => isCoarse, {
      handleOf: target =>
        target instanceof Node && handle.contains(target) ? handle : null,
      onGesture,
    });
    const press = {pointerType: 'mouse', pointerId: 1, button: 0};
    fireEvent.pointerDown(label, {...press, clientX: 10, clientY: 20});
    fireEvent.pointerMove(container, {...press, clientX: 12, clientY: 20});
    expect(onGesture).not.toHaveBeenCalled();
    fireEvent.pointerMove(container, {...press, clientX: 40, clientY: 20});
    fireEvent.pointerUp(container, {...press, clientX: 40, clientY: 20});
    expect(
      onGesture.mock.calls.map(([, event]) => [event.state, event.x]),
    ).toEqual([
      ['began', 10],
      ['changed', 40],
      ['ended', 40],
    ]);
    expect(onGesture.mock.calls[0][0]).toBe(handle);
    // A finger keeps the hold, so it does not drag at once.
    fireEvent.pointerDown(label, {...press, pointerType: 'touch'});
    fireEvent.pointerMove(container, {
      ...press,
      pointerType: 'touch',
      clientX: 90,
    });
    expect(onGesture).toHaveBeenCalledTimes(3);
    // So does a pen where the primary pointer is coarse.
    isCoarse = true;
    fireEvent.pointerDown(label, {...press, pointerId: 2, pointerType: 'pen'});
    fireEvent.pointerMove(container, {
      ...press,
      pointerId: 2,
      pointerType: 'pen',
      clientX: 90,
    });
    expect(onGesture).toHaveBeenCalledTimes(3);
    mouse.detach();
    container.remove();
  });

  it('folds a scroll the drag did not cause into it in a later frame, and skips its own', async () => {
    const scroller = document.createElement('div');
    document.body.append(scroller);
    const fold = vi.fn();
    const watch = watchReorderScroll(scroller, fold);
    const nextFrames = async () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
      );
    // The drag's own scroll: its event is skipped.
    watch.noteOwnScroll();
    fireEvent.scroll(scroller);
    await act(nextFrames);
    expect(fold).not.toHaveBeenCalled();
    expect(watch.takeStale()).toBe(false);
    // Another scroll, such as a wheel's, folds in a later frame.
    fireEvent.scroll(scroller);
    await act(nextFrames);
    expect(fold).toHaveBeenCalledTimes(1);
    expect(watch.takeStale()).toBe(true);
    expect(watch.takeStale()).toBe(false);
    watch.stop();
    fireEvent.scroll(scroller);
    await act(nextFrames);
    expect(fold).toHaveBeenCalledTimes(1);
    scroller.remove();
  });

  it("copies a preview as a List row's, and gives content whose canvas cannot be read its bare box", () => {
    const cell = document.createElement('td');
    cell.id = 'notes';
    cell.className = 'cell';
    cell.innerHTML = '<span>Notes</span><canvas></canvas>';
    // Readable pixels: the content is copied, without its id.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: () => {},
      getImageData: () => ({data: new Uint8ClampedArray([0, 0, 0, 255])}),
    } as unknown as CanvasRenderingContext2D);
    const copy = previewCopyOf(cell);
    expect(copy.textContent).toBe('Notes');
    expect(copy.id).toBe('');
    expect(copy.getAttribute('aria-hidden')).toBe('true');
    // A tainted canvas reads back nothing: the bare box, classes kept.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: () => {
        throw new Error('The canvas is tainted.');
      },
    } as unknown as CanvasRenderingContext2D);
    const box = previewCopyOf(cell);
    expect(box.childNodes).toHaveLength(0);
    expect(box.className).toBe('cell');
    expect(box.id).toBe('');
    const shell = bareCopyOf(cell);
    expect(shell.childNodes).toHaveLength(0);
    expect(shell.id).toBe('');
  });

  it("lets the object's start reach a collection mounted with it, until it leaves", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const reorderable = createReorderable({onReorder: () => {}});
    const startByKey = vi.fn(() => true);
    const unmount = mountReorderStarter(reorderable, {startByKey});
    reorderable.start('owner');
    expect(startByKey).toHaveBeenCalledWith('owner');
    expect(warn).not.toHaveBeenCalled();
    unmount();
    reorderable.start('owner');
    expect(startByKey).toHaveBeenCalledTimes(1);
  });

  it('passes over a collection that left the document without unmounting', () => {
    const reorderable = createReorderable({onReorder: () => {}});
    const kept = vi.fn(() => true);
    const removed = vi.fn(() => true);
    const unmountKept = mountReorderStarter(reorderable, {startByKey: kept});
    const unmountRemoved = mountReorderStarter(reorderable, {
      startByKey: removed,
      isConnected: false,
    });
    reorderable.start('owner');
    expect(removed).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledWith('owner');
    unmountRemoved();
    unmountKept();
  });
});
