// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file reorderShared.test.tsx
 * @input The parts of a List's reorder that Core's internal reorder entry
 *   shares with a collection that runs its own reorder mode
 * @output Proof that the mode hint offers the moves of either axis and Done,
 *   that the strings read as a List's, that the edge autoscroll runs on a
 *   step and stops, that the scroll watch folds a scroll the drag did not
 *   cause, that a mouse drags from a handle past the slop, that a preview
 *   copy falls back to its bare box as a List row's does, and that the
 *   object's `start(key)` reaches a collection mounted with
 *   `mountReorderStarter`
 * @position Testing for internal/reorder-mode.ts and internal/reorder.ts
 */

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createReorderable} from '../reorderable/createReorderable';
import {useTranslator} from '../i18n/useTranslator';
import {mountReorderStarter} from './reorder';
import {
  attachReorderMouse,
  bareCopyOf,
  getNodeText,
  previewCopyOf,
  ReorderModeHint,
  reorderAutoscroll,
  reorderMessagesFrom,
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
    target.remove();
  });

  it("announces with a List's strings, and names items by their text", () => {
    const {result} = renderHook(() => reorderMessagesFrom(useTranslator()));
    expect(result.current.place('Owner', 3, 5, 'Status', 'Due')).toBe(
      'Owner, position 3 of 5, after Status, before Due',
    );
    expect(result.current.refused('Task')).toBe("Can't move past Task");
    expect(result.current.dropped(4, 5)).toBe('Dropped, position 4 of 5');
    // A handle's name reads a header's text as it renders.
    expect(
      getNodeText(
        <span>
          Due<div>date</div>
        </span>,
      ),
    ).toBe('Due date');
  });

  it('scrolls one step a tick while the step is not 0, and stops', () => {
    vi.useFakeTimers({toFake: ['setInterval', 'clearInterval', 'performance']});
    try {
      let step = 12;
      const apply = vi.fn((delta: number) => delta);
      const autoscroll = reorderAutoscroll({step: () => step, apply});
      autoscroll.update();
      expect(autoscroll.isRunning).toBe(true);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(apply).toHaveBeenCalledWith(12);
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
});
