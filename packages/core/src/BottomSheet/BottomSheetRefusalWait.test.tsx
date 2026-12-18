// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetRefusalWait.test.tsx
 * @input Uses vitest, @testing-library/react and BottomSheet
 * @output Unit tests for `renderConfirmation`: the closes a sheet asks
 *   before, the confirmation layer it shows, its wait at the peek, and how
 *   the asking ends
 * @position Core testing; validates the standalone host in BottomSheet.tsx,
 *   the asking (useSheetConfirmation.tsx) and the wait (sheetCloseWait.ts)
 *
 * SYNC: When `renderConfirmation` in BottomSheet.tsx changes, update these
 * tests to match.
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, screen, fireEvent} from '@testing-library/react';
import {StrictMode, useRef, useState} from 'react';
import {BottomSheet} from './BottomSheet';
import {resetBottomSheetStackForTests} from './bottomSheetStack';
import type {DialogPurpose} from '../Dialog';

// jsdom has no layout. The sheet lays out 784 px tall with the 48 px reserve
// below the screen, so 736 px of it are visible when fully open.
const SHEET_HEIGHT = 784;
const VISIBLE_HEIGHT = 736;
// Without a peek detent the wait keeps a quarter of the visible sheet in
// view: 184 px, so the sheet waits 552 px below fully open.
const QUARTER_WAIT = VISIBLE_HEIGHT - VISIBLE_HEIGHT / 4;

interface ResizeObserverRecord {
  callback: ResizeObserverCallback;
  observed: Set<Element>;
}

let observers: ResizeObserverRecord[] = [];

class ResizeObserverMock {
  callback: ResizeObserverCallback;
  observed = new Set<Element>();

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }

  observe(target: Element) {
    this.observed.add(target);
  }

  unobserve(target: Element) {
    this.observed.delete(target);
  }

  disconnect() {
    this.observed.clear();
  }
}

beforeEach(() => {
  observers = [];
  resetBottomSheetStackForTests();
  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  vi.stubGlobal('innerHeight', 800);
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  );
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    }),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  window.scrollTo = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface DraftSheetProps {
  /**
   * What `renderConfirmation` returns while the draft is changed: the
   * question, a placeholder an owner shows while it checks first, or nothing.
   * `absent` gives the sheet no `renderConfirmation`.
   */
  answer?: 'ask' | 'checking' | 'absent';
  /** Whether the owner keeps the sheet open when the confirmation confirms. */
  isKeptOpen?: boolean;
  hasScrim?: boolean;
  /** Whether the Help sheet returns focus into the asking sheet's panel. */
  isHelpReturnInPanel?: boolean;
  snapPoints?: ReadonlyArray<number | string>;
  purpose?: DialogPurpose;
  onOpenChange?: (isOpen: boolean) => void;
}

/** A sheet that edits a draft and asks before a dismissal discards it. */
function DraftSheet({
  answer = 'ask',
  isKeptOpen = false,
  hasScrim,
  isHelpReturnInPanel = false,
  snapPoints,
  purpose,
  onOpenChange,
}: DraftSheetProps) {
  const sheetActionRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [isDirty, setIsDirty] = useState(true);
  const [isChecking, setIsChecking] = useState(answer === 'checking');
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(false)}>
        Close from code
      </button>
      <button type="button" onClick={() => setIsOpen(true)}>
        Reopen
      </button>
      <button type="button" onClick={() => setIsDirty(false)}>
        Save draft
      </button>
      <BottomSheet
        label="Draft"
        isOpen={isOpen}
        onOpenChange={next => {
          onOpenChange?.(next);
          if (next || !isKeptOpen) {
            setIsOpen(next);
          }
        }}
        renderConfirmation={
          answer === 'absent'
            ? undefined
            : ({onConfirm, onDismiss}) =>
                !isDirty ? null : isChecking ? (
                  <>
                    <p>Checking for changes</p>
                    <button type="button" onClick={() => setIsChecking(false)}>
                      Finish check
                    </button>
                  </>
                ) : (
                  <>
                    <h2>Discard changes?</h2>
                    <p>Your draft has not been saved.</p>
                    <button type="button" onClick={onConfirm}>
                      Discard changes
                    </button>
                    <button type="button" onClick={onDismiss} data-autofocus>
                      Keep editing
                    </button>
                    <button type="button" onClick={() => setIsHelpOpen(true)}>
                      Learn more
                    </button>
                    <BottomSheet
                      label="Help"
                      isOpen={isHelpOpen}
                      onOpenChange={setIsHelpOpen}
                      finalFocusRef={
                        isHelpReturnInPanel ? sheetActionRef : undefined
                      }>
                      <button
                        type="button"
                        onClick={() => setIsHelpOpen(false)}>
                        Close help
                      </button>
                    </BottomSheet>
                  </>
                )
        }
        hasScrim={hasScrim}
        snapPoints={snapPoints}
        purpose={purpose}>
        <p>Draft text</p>
        <button type="button" ref={sheetActionRef}>
          Sheet action
        </button>
      </BottomSheet>
    </>
  );
}

function getSheetDialog(): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>(
    'dialog[aria-label="Draft"]',
  );
  if (dialog == null) {
    throw new Error('sheet dialog not found');
  }
  return dialog;
}

function getPanel(): HTMLElement {
  const panel = getSheetDialog().querySelector<HTMLElement>(
    '.astryx-bottom-sheet',
  );
  if (panel == null) {
    throw new Error('sheet panel not found');
  }
  return panel;
}

/** How far below its resting detent the sheet waits, px; 0 at rest. */
function waitOffset(): number {
  const match = /^-?[\d.]+px (-?[\d.]+)px$/.exec(getPanel().style.translate);
  return match == null ? 0 : Number(match[1]);
}

function scrimOpacity(): string {
  return getSheetDialog().style.getPropertyValue('--_sheet-scrim-opacity');
}

/** Lays the sheet out as the browser's resize observer would. */
function layOutSheet() {
  const panel = getPanel();
  const observer = observers.find(instance => instance.observed.has(panel));
  const entry: Partial<ResizeObserverEntry> = {
    borderBoxSize: [{blockSize: SHEET_HEIGHT, inlineSize: 400}],
  };
  act(() => {
    observer?.callback(
      [entry as ResizeObserverEntry],
      observer as unknown as ResizeObserver,
    );
  });
}

/** Renders the draft sheet and lays it out. */
function renderDraftSheet(props: DraftSheetProps = {}) {
  const result = render(<DraftSheet {...props} />);
  layOutSheet();
  return result;
}

/** Runs the microtasks a commit leaves. */
async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
  });
}

function pressEscape() {
  fireEvent.keyDown(getSheetDialog(), {key: 'Escape'});
}

function pressScrim() {
  const dialog = getSheetDialog();
  fireEvent.pointerDown(dialog);
  fireEvent.pointerUp(dialog);
  fireEvent.click(dialog);
}

function fireTimedPointer(
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  {time, y}: {time: number; y: number},
) {
  const event = new Event(type, {bubbles: true, cancelable: true});
  Object.defineProperties(event, {
    button: {value: 0},
    clientY: {value: y},
    isPrimary: {value: true},
    pointerId: {value: 1},
    timeStamp: {value: time},
    pointerType: {value: 'mouse'},
  });
  fireEvent(target, event);
}

/** A quick mouse swipe on the grabber, down past the dismiss line. */
function swipeDown() {
  const handle = getPanel().querySelector<HTMLElement>('[aria-hidden="true"]');
  if (handle == null) {
    throw new Error('grab handle not found');
  }
  fireTimedPointer(handle, 'pointerdown', {time: 0, y: 0});
  fireTimedPointer(handle, 'pointermove', {time: 16, y: 200});
  fireTimedPointer(handle, 'pointermove', {time: 32, y: 500});
  fireTimedPointer(handle, 'pointerup', {time: 48, y: 500});
}

/** The confirmation layer, inside the sheet's own dialog. */
function layer(): HTMLDialogElement | null {
  return getSheetDialog().querySelector<HTMLDialogElement>(
    'dialog[role="alertdialog"]',
  );
}

const confirmation = () =>
  screen.queryByRole('alertdialog', {name: 'Discard changes?'});

/** A press that starts and ends on the confirmation layer's backdrop. */
function pressLayerBackdrop() {
  const element = layer();
  if (element == null) {
    throw new Error('confirmation layer not found');
  }
  fireEvent.pointerDown(element);
  fireEvent.pointerUp(element);
  fireEvent.click(element);
}

function finishExit() {
  fireEvent.transitionEnd(getPanel(), {propertyName: 'transform'});
}

describe('BottomSheet renderConfirmation: the closes it asks before', () => {
  it('asks on Escape: the sheet waits at its peek under a modal confirmation', async () => {
    renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    const dialog = confirmation();
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(
      'Your draft has not been saved.',
    );
    expect(dialog).toHaveAttribute('open');
    // The safe action takes focus, never the destructive one.
    expect(screen.getByRole('button', {name: 'Keep editing'})).toHaveFocus();
    // A quarter of the fully open sheet stays in view, grabber and all.
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // The page stays dimmed as it was at the detent the sheet left.
    expect(scrimOpacity()).toBe('1');
    expect(getSheetDialog()).toHaveAttribute('open');
  });

  it('asks on a scrim tap, a platform close request and a swipe', async () => {
    for (const askToClose of [
      pressScrim,
      () =>
        fireEvent(getSheetDialog(), new Event('cancel', {cancelable: true})),
      swipeDown,
    ]) {
      const onOpenChange = vi.fn();
      const {unmount} = renderDraftSheet({onOpenChange});
      askToClose();
      await flushMicrotasks();
      expect(confirmation()).toBeInTheDocument();
      expect(waitOffset()).toBe(QUARTER_WAIT);
      expect(scrimOpacity()).toBe('1');
      expect(onOpenChange).not.toHaveBeenCalled();
      unmount();
      resetBottomSheetStackForTests();
    }
  });

  it('closes at once when renderConfirmation returns null', async () => {
    const onOpenChange = vi.fn();
    renderDraftSheet({onOpenChange});
    fireEvent.click(screen.getByRole('button', {name: 'Save draft'}));
    pressEscape();
    await flushMicrotasks();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(layer()).toBeNull();
    finishExit();
    expect(getSheetDialog()).not.toHaveAttribute('open');
  });

  it('closes at once without renderConfirmation', async () => {
    renderDraftSheet({answer: 'absent'});
    pressEscape();
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(waitOffset()).toBe(0);
    finishExit();
    expect(getSheetDialog()).not.toHaveAttribute('open');
  });

  it('never asks on a non-modal sheet', async () => {
    const onOpenChange = vi.fn();
    renderDraftSheet({hasScrim: false, onOpenChange});
    swipeDown();
    await flushMicrotasks();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(layer()).toBeNull();
  });

  it('asks nothing where purpose allows no close', async () => {
    renderDraftSheet({purpose: 'required'});
    pressEscape();
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(getSheetDialog()).toHaveAttribute('open');
  });

  it('asks nothing on a close from code', async () => {
    renderDraftSheet();
    fireEvent.click(screen.getByRole('button', {name: 'Close from code'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    finishExit();
    expect(getSheetDialog()).not.toHaveAttribute('open');
  });

  it('waits at its own peek detent when it has one', async () => {
    // A 96 px stop is a peek of the 736 px sheet: it waits 640 px down.
    renderDraftSheet({snapPoints: ['96px', '50%']});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(VISIBLE_HEIGHT - 96);
  });
});

describe('BottomSheet renderConfirmation: how the asking ends', () => {
  it('returns to its detent with focus where it was on onDismiss', async () => {
    renderDraftSheet();
    const sheetAction = screen.getByRole('button', {name: 'Sheet action'});
    sheetAction.focus();
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
    expect(scrimOpacity()).toBe('1');
    expect(sheetAction).toHaveFocus();
  });

  it('takes Escape, a platform close request and a backdrop press as onDismiss', async () => {
    for (const dismiss of [
      pressEscape,
      () => fireEvent(layer()!, new Event('cancel', {cancelable: true})),
      pressLayerBackdrop,
    ]) {
      const onOpenChange = vi.fn();
      const {unmount} = renderDraftSheet({onOpenChange});
      pressEscape();
      await flushMicrotasks();
      expect(confirmation()).toBeInTheDocument();
      dismiss();
      await flushMicrotasks();
      // The sheet never asks twice: the press ends the asking.
      expect(layer()).toBeNull();
      expect(waitOffset()).toBe(0);
      expect(onOpenChange).not.toHaveBeenCalled();
      unmount();
      resetBottomSheetStackForTests();
    }
  });

  it('dismisses nothing for a press that ends inside the confirmation or lands on its surface', async () => {
    renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    const element = layer()!;
    fireEvent.pointerDown(element);
    fireEvent.pointerUp(screen.getByRole('button', {name: 'Keep editing'}));
    fireEvent.click(element);
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    // A press on the confirmation's own surface, around its content, is not
    // a press on the backdrop.
    const surface = element.firstElementChild!;
    fireEvent.pointerDown(surface);
    fireEvent.pointerUp(surface);
    fireEvent.click(surface);
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
  });

  it('leaves from the peek when onConfirm closes the sheet', async () => {
    const onOpenChange = vi.fn();
    renderDraftSheet({onOpenChange});
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
    await flushMicrotasks();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(layer()).toBeNull();
    // The exit starts where the sheet waits.
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(QUARTER_WAIT);
    finishExit();
    expect(getSheetDialog()).not.toHaveAttribute('open');
    // A hidden sheet keeps no wait, so it opens again at rest.
    expect(waitOffset()).toBe(0);
  });

  it('returns to its detent when its owner keeps it open after onConfirm', async () => {
    renderDraftSheet({isKeptOpen: true});
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
  });

  it('ends the asking as onDismiss does when the result turns null', async () => {
    renderDraftSheet();
    const sheetAction = screen.getByRole('button', {name: 'Sheet action'});
    sheetAction.focus();
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Save draft'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(waitOffset()).toBe(0);
    expect(sheetAction).toHaveFocus();
  });

  it('leaves from the peek on a close from code while it asks', async () => {
    renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Close from code'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    finishExit();
    expect(getSheetDialog()).not.toHaveAttribute('open');
  });

  it('returns to its detent when it opens again on its way out from the peek', async () => {
    renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Reopen'}));
    await flushMicrotasks();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
  });
});

describe('BottomSheet renderConfirmation: the confirmation layer', () => {
  it("shows the function's latest result and names it from its content", async () => {
    renderDraftSheet({answer: 'checking'});
    pressEscape();
    await flushMicrotasks();
    // A placeholder with no heading takes the sheet's name.
    const element = layer()!;
    expect(element).toHaveAccessibleName('Draft');
    expect(element).toHaveAccessibleDescription('Checking for changes');
    expect(element).toHaveFocus();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Finish check'}));
    await flushMicrotasks();
    // The same layer now asks the question, named by its heading.
    expect(confirmation()).toBe(element);
    expect(element).toHaveAccessibleDescription(
      'Your draft has not been saved.',
    );
  });

  it('stays receded while a sheet covers it, and waits again with focus inside on reveal', async () => {
    renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    const learnMore = screen.getByRole('button', {name: 'Learn more'});
    fireEvent.click(learnMore);
    await flushMicrotasks();
    // Covered: the sheet recedes, and Escape is the top sheet's.
    expect(waitOffset()).toBe(0);
    pressEscape();
    await flushMicrotasks();
    const help = document.querySelector<HTMLElement>(
      'dialog[aria-label="Help"] .astryx-bottom-sheet',
    );
    if (help != null) {
      fireEvent.transitionEnd(help, {propertyName: 'transform'});
    }
    await flushMicrotasks();
    // Revealed while it still asks: it waits again, focus in its confirmation.
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    expect(confirmation()?.contains(document.activeElement)).toBe(true);
  });
});

describe('BottomSheet renderConfirmation: reveal', () => {
  it("keeps focus in the confirmation when the covering sheet's return target is in the panel", async () => {
    renderDraftSheet({isHelpReturnInPanel: true});
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Learn more'}));
    await flushMicrotasks();
    pressEscape();
    await flushMicrotasks();
    const help = document.querySelector<HTMLElement>(
      'dialog[aria-label="Help"] .astryx-bottom-sheet',
    );
    if (help != null) {
      fireEvent.transitionEnd(help, {propertyName: 'transform'});
    }
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(confirmation()?.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole('button', {name: 'Keep editing'})).toHaveFocus();
  });
});

describe('BottomSheet renderConfirmation: StrictMode', () => {
  it('asks, and ends the asking, when StrictMode mounts the layer twice', async () => {
    render(
      <StrictMode>
        <DraftSheet />
      </StrictMode>,
    );
    layOutSheet();
    pressEscape();
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Keep editing'})).toHaveFocus();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(layer()).toBeNull();
    expect(waitOffset()).toBe(0);
  });
});

describe('BottomSheet renderConfirmation: types', () => {
  it('is for a standalone sheet; a switcher step rejects it', () => {
    const standalone = (
      <BottomSheet
        label="Draft"
        isOpen
        onOpenChange={() => {}}
        renderConfirmation={() => null}>
        Draft
      </BottomSheet>
    );
    const step = (
      // @ts-expect-error A BottomSheetSwitcher step takes no renderConfirmation.
      <BottomSheet
        label="Step"
        sheetId="step"
        renderConfirmation={() => null}
      />
    );
    const dropped = (
      // @ts-expect-error isClosePending is gone.
      <BottomSheet label="Draft" isOpen onOpenChange={() => {}} isClosePending>
        Draft
      </BottomSheet>
    );
    expect([standalone, step, dropped]).toHaveLength(3);
  });
});
