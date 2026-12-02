// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sheetCloseWait.test.ts
 * @input Uses vitest, sheetCloseWait, the input hold and a recording animator
 * @output Unit tests for the wait at the peek: where it waits, how it moves
 *   there and back, the release it continues, how it follows the sheet, and
 *   how it holds the sheet's own input through the input hold's `'content'`
 *   scope
 * @position Testing; validates sheetCloseWait.ts and Layer/inputHoldContent.ts
 *   with jsdom
 *
 * SYNC: When sheetCloseWait.ts or Layer/inputHoldContent.ts changes, update
 * these tests to match.
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {holdInput, holdsTouch} from '../Layer/inputHold';
import type {animatorFor} from '../motion/animator';
import {sheet} from '../motion/uikit/sheet';
import {springs} from '../motion/uikit/springs';
import {parentAcrossShadow} from '../utils/flatTree';
import {subscribeInput} from '../utils/inputStream';
import {observeMutations} from '../utils/sharedMutationObserver';
import {observeResize} from '../utils/sharedResizeObserver';
import createSheetCloseWait, {
  refusalWaitOffset,
  type SheetCloseWait,
} from './sheetCloseWait';

describe('refusalWaitOffset', () => {
  // The grabber's band, `--spacing-6` in the default theme.
  const GRABBER_BAND = 24;

  it('waits at the height the caller gave a peek, however short', () => {
    expect(refusalWaitOffset(790, 800, GRABBER_BAND)).toBe(790);
  });

  it('does not move a sheet shorter than the grabber band', () => {
    expect(refusalWaitOffset(null, 20, GRABBER_BAND)).toBe(0);
  });

  it('does not move an unmeasured sheet', () => {
    expect(refusalWaitOffset(null, 0, GRABBER_BAND)).toBe(0);
  });
});

interface AnimatorCall {
  method: 'animate' | 'set';
  args: unknown[];
}

interface FakeDrag {
  pointerType: string;
  tracker: {velocity: (releaseTime?: number) => {y: number}};
}

describe('createSheetCloseWait', () => {
  let calls: AnimatorCall[];
  let crossFades: boolean;
  let y: number;
  let dialog: HTMLDialogElement;
  let panel: HTMLElement;
  let grabber: HTMLElement;
  let action: HTMLButtonElement;
  let nextAction: HTMLButtonElement;
  // The sheet as useSheetGestures reads it: 400 px tall with no surface
  // below the screen, resting fully open.
  let height: number;
  let peekOffset: number | null;
  const inset = {current: 0};
  const active = {current: 0};
  const drag: {current: FakeDrag | null} = {current: null};
  const waits: SheetCloseWait[] = [];

  const recordingAnimator = (() => ({
    set: ({y: next}: {y: number}) => {
      calls.push({method: 'set', args: [{y: next}]});
      y = next;
    },
    animate: (...args: unknown[]) => {
      calls.push({method: 'animate', args});
      y = (args[0] as {y: number}).y;
      return {finished: Promise.resolve(true)};
    },
    reducedMotion: () => (crossFades ? 'crossfade' : 'none'),
  })) as unknown as typeof animatorFor;

  function makeWait() {
    const wait = createSheetCloseWait([
      {current: panel},
      () => height,
      () => ({peekOffset}),
      inset,
      active,
      drag,
      recordingAnimator,
      holdInput,
      springs,
      sheet,
      subscribeInput,
      observeResize,
      parentAcrossShadow,
      observeMutations,
    ]);
    waits.push(wait);
    return wait;
  }

  /** A drag on the sheet that lets go `offset` px down at `velocity` px/s. */
  function letGo(offset: number, velocity: number, pointerType = 'mouse') {
    drag.current = {pointerType, tracker: {velocity: () => ({y: velocity})}};
    active.current = offset;
    window.dispatchEvent(
      new Event(pointerType === 'touch' ? 'touchend' : 'pointerup'),
    );
    // The sheet's own handler ends the drag; the refusal returns the sheet
    // to its detent.
    drag.current = null;
    active.current = 0;
  }

  beforeEach(() => {
    calls = [];
    crossFades = false;
    y = 0;
    height = 400;
    peekOffset = null;
    inset.current = 0;
    active.current = 0;
    drag.current = null;
    dialog = document.createElement('dialog');
    panel = document.createElement('div');
    grabber = document.createElement('div');
    action = document.createElement('button');
    nextAction = document.createElement('button');
    grabber.getBoundingClientRect = vi.fn(() => ({height: 24}) as DOMRect);
    panel.append(grabber, action, nextAction);
    dialog.append(panel);
    document.body.append(dialog);
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        callback(0);
        return 1;
      }),
    );
  });

  afterEach(() => {
    for (const wait of waits.splice(0)) {
      wait.clear();
    }
    dialog.remove();
    vi.unstubAllGlobals();
  });

  it('waits at the peek detent, continuing a refused swipe from where it let go', () => {
    // Stops at 300 and a 60px sliver of a 400px sheet: the sliver's offset,
    // 340, is the peek. The finger let go 390 px down and still.
    peekOffset = 340;
    const wait = makeWait();
    wait.sync(true, false);
    letGo(390, 0);
    wait.sync(true, true);
    expect(calls).toEqual([
      // From where the finger let go...
      {method: 'set', args: [{y: 390}]},
      // ...back up to the peek, at the release's velocity: under the
      // fast-release speed the settle is critically damped.
      {
        method: 'animate',
        args: [
          {y: 340},
          {spring: springs.sheetDetent, velocity: {y: 0}},
          {touchRelease: false},
        ],
      },
    ]);
  });

  it("takes UIKit's fast settle and the touch release after a finger's flick", () => {
    const wait = makeWait();
    wait.sync(true, false);
    letGo(120, 1400, 'touch');
    wait.sync(true, true);
    expect(calls.at(-1)).toEqual({
      method: 'animate',
      args: [
        {y: 300},
        {spring: springs.sheetReleaseFast, velocity: {y: 1400}},
        {touchRelease: true},
      ],
    });
  });

  it('spends the release in the commit that refuses it, and not past it', async () => {
    const wait = makeWait();
    wait.sync(true, false);
    letGo(200, 600);
    // A commit React flushes in a microtask still reads the release.
    await Promise.resolve();
    wait.sync(true, true);
    expect(calls[0]).toEqual({method: 'set', args: [{y: 200}]});
    // The refusing commit leaves the flag unset; the owner asks after an
    // await: that commit moves from rest.
    const later = makeWait();
    later.sync(true, false);
    letGo(200, 600);
    later.sync(true, false);
    await Promise.resolve();
    calls = [];
    later.sync(true, true);
    expect(calls).toEqual([
      {method: 'animate', args: [{y: 300}, {spring: springs.sheetDetent}]},
    ]);
  });

  it('drops a release that no commit spends after its task', async () => {
    const wait = makeWait();
    wait.sync(true, false);
    // A drag that settles on a detent asks nothing; Escape comes later.
    letGo(200, 600);
    await new Promise(resolve => setTimeout(resolve, 0));
    calls = [];
    wait.sync(true, true);
    expect(calls).toEqual([
      {method: 'animate', args: [{y: 300}, {spring: springs.sheetDetent}]},
    ]);
  });

  it('waits once a drag that runs when the flag turns true ends', () => {
    const onAction = vi.fn();
    action.addEventListener('click', onAction);
    const wait = makeWait();
    wait.sync(true, false);
    // A finger still drags the sheet when the owner sets the flag.
    drag.current = {pointerType: 'touch', tracker: {velocity: () => ({y: 0})}};
    wait.sync(true, true);
    expect(calls).toEqual([]);
    expect(holdsTouch(action)).toBe(false);
    // The drag ends on its detent; the sheet syncs again and waits.
    drag.current = null;
    wait.sync(true, true);
    expect(y).toBe(300);
    action.click();
    expect(onAction).not.toHaveBeenCalled();
    expect(holdsTouch(action)).toBe(true);
  });

  it("settles each hold's end when the wait ends, so nothing keeps the panel", async () => {
    const ends: Promise<unknown>[] = [];
    const recordingHold = ((layer, options) => {
      if ('until' in options) {
        ends.push(Promise.resolve(options.until as Promise<unknown>));
      }
      return holdInput(layer, options);
    }) as typeof holdInput;
    const wait = createSheetCloseWait([
      {current: panel},
      () => height,
      () => ({peekOffset}),
      inset,
      active,
      drag,
      recordingAnimator,
      recordingHold,
      springs,
      sheet,
      subscribeInput,
      observeResize,
      parentAcrossShadow,
      observeMutations,
    ]);
    waits.push(wait);
    wait.sync(true, true);
    wait.sync(true, false);
    wait.sync(true, true);
    wait.clear();
    expect(ends).toHaveLength(2);
    await expect(Promise.all(ends)).resolves.toBeDefined();
  });

  it('keeps a quarter of the sheet in view with no peek detent, moving from rest', () => {
    const wait = makeWait();
    wait.sync(true, true);
    expect(calls).toEqual([
      {method: 'animate', args: [{y: 300}, {spring: springs.sheetDetent}]},
    ]);
  });

  it('waits below the detent it rests at, the surface below the screen left out', () => {
    // A half detent, 200 px down, of a sheet that keeps 40 px below the
    // screen: a quarter of 360 px stays in view, 270 px below full.
    active.current = 200;
    inset.current = 40;
    const wait = makeWait();
    wait.sync(true, true);
    expect(y).toBe(70);
  });

  it('never keeps less than the grab handle in view', () => {
    // A 64px sheet: a quarter is 16 px, under the 24px handle.
    height = 64;
    const wait = makeWait();
    wait.sync(true, true);
    expect(y).toBe(40);
  });

  it('returns to the detent it left, from rest, when the flag clears', () => {
    const wait = makeWait();
    wait.sync(true, true);
    wait.sync(true, false);
    expect(calls.at(-1)).toEqual({
      method: 'animate',
      args: [{y: 0}, {spring: springs.sheetDetent}],
    });
    // Nothing more to return from.
    calls = [];
    wait.sync(true, false);
    expect(calls).toEqual([]);
  });

  it('follows a resize and a rotation, reading the grab handle once', () => {
    // A caller-sized sheet whose stop is a share of the viewport: a resize
    // moves its peek while its height and detent stay put.
    peekOffset = 320;
    const wait = makeWait();
    wait.sync(true, true);
    expect(y).toBe(320);
    peekOffset = 340;
    window.dispatchEvent(new Event('resize'));
    expect(calls.at(-1)).toEqual({method: 'set', args: [{y: 340}]});
    peekOffset = 310;
    window.dispatchEvent(new Event('orientationchange'));
    expect(y).toBe(310);
    // New snap points reach it through the host's next sync.
    peekOffset = 300;
    wait.sync(true, true);
    expect(y).toBe(300);
    expect(grabber.getBoundingClientRect).toHaveBeenCalledTimes(1);
    // A sheet that no longer waits follows nothing.
    wait.sync(true, false);
    calls = [];
    window.dispatchEvent(new Event('resize'));
    expect(calls).toEqual([]);
  });

  it("keeps the panel's opacity transition off while Reduce Motion cross-fades a move", async () => {
    crossFades = true;
    panel.style.transitionProperty = 'transform, opacity';
    const wait = makeWait();
    wait.sync(true, true);
    expect(panel.style.transitionProperty).toBe('transform');
    // The fade has ended and its opacity is cleared: the transition is back.
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.style.transitionProperty).toBe('transform, opacity');
  });

  it('does not wait while a drag runs or before the sheet is measured', () => {
    height = 0;
    const wait = makeWait();
    wait.sync(true, true);
    expect(calls).toEqual([]);
  });

  describe("the hold of the sheet's own input", () => {
    it('takes no press on its own content, and a layer in the top layer inside it keeps its own', () => {
      const confirmation = document.createElement('dialog');
      const keep = document.createElement('button');
      confirmation.append(keep);
      panel.append(confirmation);
      const onAction = vi.fn();
      const onKeep = vi.fn();
      action.addEventListener('click', onAction);
      keep.addEventListener('click', onKeep);
      const wait = makeWait();
      wait.sync(true, true);
      action.click();
      keep.click();
      expect(onAction).not.toHaveBeenCalled();
      expect(onKeep).toHaveBeenCalledTimes(1);
      // The gesture host holds a touch on the sheet, not on the confirmation.
      expect(holdsTouch(action)).toBe(true);
      expect(holdsTouch(keep)).toBe(false);
      // Nothing turns inert or hidden.
      expect(dialog).not.toHaveAttribute('inert');
      expect(panel).not.toHaveAttribute('aria-hidden');
      wait.sync(true, false);
      action.click();
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(holdsTouch(action)).toBe(false);
    });

    it('takes no press inside a shadow root of the sheet, and a dialog there keeps its own', () => {
      const host = document.createElement('div');
      panel.append(host);
      const root = host.attachShadow({mode: 'open'});
      const inner = document.createElement('button');
      const innerDialog = document.createElement('dialog');
      const keep = document.createElement('button');
      innerDialog.append(keep);
      root.append(inner, innerDialog);
      const onInner = vi.fn();
      const onKeep = vi.fn();
      inner.addEventListener('click', onInner);
      keep.addEventListener('click', onKeep);
      const wait = makeWait();
      wait.sync(true, true);
      inner.click();
      keep.click();
      expect(onInner).not.toHaveBeenCalled();
      expect(onKeep).toHaveBeenCalledTimes(1);
    });

    it('keeps focus where it was when it moves inside a shadow root of the sheet', () => {
      const host = document.createElement('div');
      panel.append(host);
      const root = host.attachShadow({mode: 'open'});
      const first = document.createElement('button');
      const second = document.createElement('button');
      root.append(first, second);
      first.focus();
      const wait = makeWait();
      wait.sync(true, true);
      // Tab to the next control of the same shadow root keeps it on the first.
      second.focus();
      expect(root.activeElement).toBe(first);
      wait.sync(true, false);
      second.focus();
      expect(root.activeElement).toBe(second);
    });

    it('turns focus back to a control in a shadow root outside, not its host', () => {
      const outsideHost = document.createElement('div');
      document.body.append(outsideHost);
      const root = outsideHost.attachShadow({mode: 'open'});
      const outside = document.createElement('button');
      root.append(outside);
      outside.focus();
      const wait = makeWait();
      wait.sync(true, true);
      action.focus();
      expect(document.activeElement).toBe(outsideHost);
      expect(root.activeElement).toBe(outside);
      outsideHost.remove();
    });

    it('turns focus that comes with no element back to the element that had it', () => {
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      const wait = makeWait();
      wait.sync(true, true);
      // Focus from another document, such as a frame, names no element it
      // came from.
      outside.blur();
      action.dispatchEvent(
        new FocusEvent('focusin', {bubbles: true, composed: true}),
      );
      expect(outside).toHaveFocus();
      outside.remove();
    });

    it('lets no pointer into a frame of the sheet while it waits', () => {
      const frame = document.createElement('iframe');
      const confirmation = document.createElement('dialog');
      const confirmationFrame = document.createElement('iframe');
      confirmation.append(confirmationFrame);
      panel.append(frame, confirmation);
      const wait = makeWait();
      wait.sync(true, true);
      expect(frame.style.pointerEvents).toBe('none');
      expect(confirmationFrame.style.pointerEvents).toBe('');
      wait.sync(true, false);
      expect(frame.style.pointerEvents).toBe('');
    });

    it('lets no pointer into a frame inside a shadow root, nor into an object or an embed', () => {
      const host = document.createElement('div');
      panel.append(host);
      const root = host.attachShadow({mode: 'open'});
      const shadowFrame = document.createElement('iframe');
      root.append(shadowFrame);
      const object = document.createElement('object');
      const embed = document.createElement('embed');
      panel.append(object, embed);
      const wait = makeWait();
      wait.sync(true, true);
      expect(shadowFrame.style.pointerEvents).toBe('none');
      expect(object.style.pointerEvents).toBe('none');
      expect(embed.style.pointerEvents).toBe('none');
      wait.sync(true, false);
      expect(shadowFrame.style.pointerEvents).toBe('');
      expect(object.style.pointerEvents).toBe('');
    });

    it('lets no pointer into a frame that mounts while it waits', async () => {
      const wait = makeWait();
      wait.sync(true, true);
      const frame = document.createElement('iframe');
      panel.append(frame);
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(frame.style.pointerEvents).toBe('none');
      wait.sync(true, false);
      expect(frame.style.pointerEvents).toBe('');
    });

    it('takes no press or focus in the document of a frame it may read, and the hold ends there too', () => {
      const frame = document.createElement('iframe');
      panel.append(frame);
      const frameDoc = frame.contentDocument;
      if (frameDoc == null) {
        throw new Error('the frame has no document');
      }
      const first = frameDoc.createElement('button');
      const second = frameDoc.createElement('button');
      frameDoc.body.append(first, second);
      const onPress = vi.fn();
      first.addEventListener('click', onPress);
      first.focus();
      const wait = makeWait();
      wait.sync(true, true);
      // Enter or Space on the focused control is a click in its own document.
      first.click();
      expect(onPress).not.toHaveBeenCalled();
      // Tab to the next control of the frame keeps focus on the first.
      second.focus();
      expect(frameDoc.activeElement).toBe(first);
      wait.sync(true, false);
      first.click();
      expect(onPress).toHaveBeenCalledTimes(1);
      second.focus();
      expect(frameDoc.activeElement).toBe(second);
    });

    it('takes no middle-button click on its own content, a link included', () => {
      const link = document.createElement('a');
      link.href = '#note';
      panel.append(link);
      const onAux = vi.fn();
      link.addEventListener('auxclick', onAux);
      const wait = makeWait();
      wait.sync(true, true);
      const blocked = !link.dispatchEvent(
        new MouseEvent('auxclick', {
          bubbles: true,
          cancelable: true,
          button: 1,
        }),
      );
      expect(onAux).not.toHaveBeenCalled();
      expect(blocked).toBe(true);
      wait.sync(true, false);
      link.dispatchEvent(
        new MouseEvent('auxclick', {
          bubbles: true,
          cancelable: true,
          button: 1,
        }),
      );
      expect(onAux).toHaveBeenCalledTimes(1);
    });

    it('lets no pointer into a fenced frame of the sheet', () => {
      const fenced = document.createElement('fencedframe');
      panel.append(fenced);
      const wait = makeWait();
      wait.sync(true, true);
      expect(fenced.style.pointerEvents).toBe('none');
      wait.sync(true, false);
      expect(fenced.style.pointerEvents).toBe('');
    });

    it('keeps focus where it was when it moves between the sheet controls', () => {
      action.focus();
      const wait = makeWait();
      wait.sync(true, true);
      // Focus already in the sheet stays; Tab to the next control keeps it.
      expect(action).toHaveFocus();
      nextAction.focus();
      expect(action).toHaveFocus();
      wait.sync(true, false);
      nextAction.focus();
      expect(nextAction).toHaveFocus();
    });

    it('turns focus from outside back where it was', () => {
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      const wait = makeWait();
      wait.sync(true, true);
      action.focus();
      expect(outside).toHaveFocus();
      outside.remove();
    });

    it('ends with the sheet that is hidden or unmounts while it waits', () => {
      const wait = makeWait();
      wait.sync(true, true);
      wait.clear();
      expect(holdsTouch(action)).toBe(false);
      expect(calls.at(-1)).toEqual({method: 'set', args: [{y: 0}]});
    });
  });
});
