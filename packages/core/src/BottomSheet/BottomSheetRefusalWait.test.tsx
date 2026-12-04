// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetRefusalWait.test.tsx
 * @input Uses vitest, @testing-library/react, BottomSheet, Dialog
 * @output Unit tests for the wait at the peek: a close the sheet's owner
 *   refuses and keeps pending (`isClosePending`) rests at the peek, holding
 *   the sheet's own input, until the flag turns false
 * @position Core testing; validates the standalone host in BottomSheet.tsx,
 *   the wait it loads (sheetCloseWait.ts) and the input hold's `'content'`
 *   scope (Layer/inputHoldContent.ts)
 *
 * SYNC: When the `isClosePending` wait in BottomSheet.tsx changes, update
 * these tests to match.
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, screen, fireEvent} from '@testing-library/react';
import {useRef, useState, type ReactNode} from 'react';
import {BottomSheet} from './BottomSheet';
import {resetBottomSheetStackForTests} from './bottomSheetStack';
import {Dialog} from '../Dialog/Dialog';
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

/** How the owner answers the sheet's close request. */
type Answer =
  /** Refuses it, opens a Dialog and keeps the close pending, in one update. */
  | 'dialog'
  /** Refuses it and opens a Dialog, but leaves `isClosePending` unset. */
  | 'dialog-unflagged'
  /** Refuses it and asks after an `await`, flag and Dialog together. */
  | 'async'
  /** Refuses it and shows a native modal dialog, with the flag. */
  | 'native'
  /** Refuses it and opens a non-modal confirmation in the sheet, with the flag. */
  | 'non-modal'
  /** Refuses it and asks in another sheet over it, with the flag. */
  | 'sheet'
  /** Refuses it and opens nothing. */
  | 'nothing'
  /** Takes it: the sheet closes. */
  | 'take';

interface DraftSheetProps {
  answer?: Answer;
  /** Where the owner renders its Dialog: in the sheet's content, or beside it. */
  dialogPlacement?: 'inside' | 'outside';
  snapPoints?: ReadonlyArray<number | string>;
  purpose?: DialogPurpose;
  onSheetPress?: () => void;
}

/** A sheet that edits a draft and asks before a dismissal discards it. */
function DraftSheet({
  answer = 'dialog',
  dialogPlacement = 'inside',
  snapPoints,
  purpose,
  onSheetPress,
}: DraftSheetProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isAsking, setIsAsking] = useState(false);
  const [isClosePending, setIsClosePending] = useState(false);
  const [isConfirmSheetOpen, setIsConfirmSheetOpen] = useState(false);
  const nativeRef = useRef<HTMLDialogElement>(null);
  const ask = () => {
    setIsAsking(true);
    setIsClosePending(true);
  };
  const keepEditing = () => {
    setIsAsking(false);
    setIsClosePending(false);
    nativeRef.current?.close();
  };
  const discard = () => {
    keepEditing();
    setIsOpen(false);
  };
  const handleOpenChange = (next: boolean) => {
    if (next) {
      setIsOpen(true);
      return;
    }
    switch (answer) {
      case 'dialog':
      case 'non-modal':
        ask();
        break;
      case 'dialog-unflagged':
        setIsAsking(true);
        break;
      case 'async':
        void Promise.resolve().then(ask);
        break;
      case 'native':
        nativeRef.current?.showModal();
        setIsClosePending(true);
        break;
      case 'sheet':
        setIsConfirmSheetOpen(true);
        setIsClosePending(true);
        break;
      case 'take':
        setIsOpen(false);
        break;
      case 'nothing':
        break;
    }
  };
  const confirmation: ReactNode =
    answer === 'non-modal' ? (
      isAsking && (
        <div popover="manual" aria-label="Discard changes?">
          <button type="button" onClick={keepEditing}>
            Keep editing
          </button>
          <button type="button" onClick={discard}>
            Discard changes
          </button>
        </div>
      )
    ) : (
      <Dialog
        isOpen={isAsking}
        onOpenChange={next => {
          if (!next) {
            keepEditing();
          }
        }}
        aria-label="Discard changes?">
        <button type="button" onClick={keepEditing}>
          Keep editing
        </button>
        <button type="button" onClick={discard}>
          Discard changes
        </button>
      </Dialog>
    );
  return (
    <>
      <button type="button" onClick={() => setIsOpen(false)}>
        Close from code
      </button>
      <button type="button" onClick={() => setIsOpen(true)}>
        Reopen
      </button>
      <button type="button" onClick={ask}>
        Ask now
      </button>
      <BottomSheet
        label="Draft"
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isClosePending={isClosePending}
        snapPoints={snapPoints}
        purpose={purpose}>
        <p>Draft text</p>
        <button type="button" onClick={onSheetPress}>
          Sheet action
        </button>
        <button type="button">Second action</button>
        {dialogPlacement === 'inside' && confirmation}
      </BottomSheet>
      {dialogPlacement === 'outside' && confirmation}
      <BottomSheet
        label="Confirm sheet"
        isOpen={isConfirmSheetOpen}
        onOpenChange={setIsConfirmSheetOpen}>
        <button type="button" onClick={() => setIsConfirmSheetOpen(false)}>
          Close confirmation sheet
        </button>
        <button
          type="button"
          onClick={() => {
            setIsConfirmSheetOpen(false);
            setIsClosePending(false);
            setIsOpen(false);
          }}>
          Discard in the confirmation sheet
        </button>
      </BottomSheet>
      <dialog ref={nativeRef} aria-label="App dialog">
        <button type="button" onClick={keepEditing}>
          Keep editing
        </button>
      </dialog>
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

/**
 * Renders the draft sheet and lets the wait module load, as it does once a
 * sheet that takes `isClosePending` opens.
 */
async function renderDraftSheet(props: DraftSheetProps = {}) {
  const result = render(<DraftSheet {...props} />);
  layOutSheet();
  await act(async () => {
    await import('./sheetCloseWait');
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  return result;
}

/** Runs the microtasks a commit leaves, such as an owner's `await`. */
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

const confirmation = () =>
  screen.queryByRole('dialog', {name: 'Discard changes?'});

describe('BottomSheet: a close the owner keeps pending', () => {
  it('waits at the peek while the dialog that answers Escape asks', async () => {
    await renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    // A quarter of the fully open sheet stays in view, grabber and all.
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // The page stays dimmed as it was at the detent the sheet left.
    expect(scrimOpacity()).toBe('1');
    // The dialog is the only exposed dialog: the sheet hides nothing itself.
    expect(getSheetDialog()).not.toHaveAttribute('inert');
    expect(getSheetDialog()).not.toHaveAttribute('aria-hidden');
  });

  it('waits at the peek for a scrim tap, a platform close request and a swipe', async () => {
    for (const askToClose of [
      pressScrim,
      () =>
        fireEvent(getSheetDialog(), new Event('cancel', {cancelable: true})),
      swipeDown,
    ]) {
      const {unmount} = await renderDraftSheet();
      askToClose();
      await flushMicrotasks();
      expect(confirmation()).toBeInTheDocument();
      expect(waitOffset()).toBe(QUARTER_WAIT);
      expect(scrimOpacity()).toBe('1');
      unmount();
      resetBottomSheetStackForTests();
    }
  });

  it('waits when the owner asks after an await, in a later update', async () => {
    await renderDraftSheet({answer: 'async'});
    pressEscape();
    expect(waitOffset()).toBe(0);
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(QUARTER_WAIT);
  });

  it('waits under a modal outside Core when the owner keeps the close pending', async () => {
    await renderDraftSheet({answer: 'native'});
    pressEscape();
    await flushMicrotasks();
    expect(
      document.querySelector('dialog[aria-label="App dialog"]'),
    ).toHaveAttribute('open');
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
  });

  it('waits the same when the owner renders the dialog beside the sheet', async () => {
    await renderDraftSheet({dialogPlacement: 'outside'});
    pressEscape();
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(QUARTER_WAIT);
  });

  it('waits at its own peek detent when it has one', async () => {
    // A 96 px stop is a peek of the 736 px sheet: it waits 640 px down.
    await renderDraftSheet({snapPoints: ['96px', '50%']});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(VISIBLE_HEIGHT - 96);
  });

  it('returns to the detent it left after Keep editing', async () => {
    await renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(confirmation()).not.toBeInTheDocument();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
    expect(scrimOpacity()).toBe('1');
  });

  it('leaves from the peek on Discard', async () => {
    await renderDraftSheet();
    pressEscape();
    await flushMicrotasks();
    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
    await flushMicrotasks();
    expect(confirmation()).not.toBeInTheDocument();
    // The exit starts where the sheet waits.
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.transitionEnd(getPanel(), {propertyName: 'transform'});
    expect(getSheetDialog()).not.toHaveAttribute('open');
    // A hidden sheet keeps no wait, so it opens again at rest.
    expect(waitOffset()).toBe(0);
  });

  it('leaves from the peek on a close from code while it waits', async () => {
    await renderDraftSheet({dialogPlacement: 'outside'});
    pressEscape();
    await flushMicrotasks();
    // The owner closes the sheet; its dialog stays open for now.
    fireEvent.click(screen.getByRole('button', {name: 'Close from code'}));
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // The flag turning false on the closing sheet does not bring it back up.
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
  });

  it('returns to its detent when it opens again on its way out from the peek', async () => {
    await renderDraftSheet({dialogPlacement: 'outside'});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // Discard closes the sheet; before its exit ends, the owner reopens it.
    fireEvent.click(screen.getByRole('button', {name: 'Discard changes'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Reopen'}));
    await flushMicrotasks();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
  });

  it('waits from rest when the owner sets the flag with no close request', async () => {
    await renderDraftSheet();
    // The owner asks on its own, with no dismissal the sheet requested.
    fireEvent.click(screen.getByRole('button', {name: 'Ask now'}));
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
  });

  it('takes no pull while it waits under a non-modal confirmation', async () => {
    await renderDraftSheet({answer: 'non-modal'});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    const transform = getPanel().style.transform;
    // A pull on the grab handle and a finger on the body reach nothing.
    swipeDown();
    const body = getPanel().querySelector<HTMLElement>('p');
    if (body == null) {
      throw new Error('sheet body not found');
    }
    expect(
      fireEvent.touchStart(body, {touches: [{clientX: 0, clientY: 0}]}),
    ).toBe(false);
    await flushMicrotasks();
    expect(getPanel().style.transform).toBe(transform);
    expect(waitOffset()).toBe(QUARTER_WAIT);
    expect(screen.getByRole('dialog', {name: 'Draft', hidden: true})).toBe(
      getSheetDialog(),
    );
  });

  it("keeps focus where it was when Tab moves between the waiting sheet's controls", async () => {
    await renderDraftSheet({answer: 'non-modal'});
    const sheetAction = screen.getByRole('button', {name: 'Sheet action'});
    const secondAction = screen.getByRole('button', {name: 'Second action'});
    sheetAction.focus();
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // A non-modal confirmation that takes no focus leaves it in the sheet;
    // Tab to the next control there keeps it on the first.
    expect(sheetAction).toHaveFocus();
    secondAction.focus();
    expect(secondAction).not.toHaveFocus();
    expect(sheetAction).toHaveFocus();
  });

  it('stays covered under a confirmation sheet, and waits once that sheet closes', async () => {
    await renderDraftSheet({answer: 'sheet'});
    pressEscape();
    await flushMicrotasks();
    // The confirmation is itself a sheet, so the draft sheet is a covered
    // sheet: receded and blocked, and not at its peek.
    expect(
      document.querySelector('dialog[aria-label="Confirm sheet"]'),
    ).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
    // That sheet closes with the flag still set: the draft sheet waits.
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Close confirmation sheet',
        hidden: true,
      }),
    );
    await flushMicrotasks();
    const confirmSheet = document.querySelector<HTMLElement>(
      'dialog[aria-label="Confirm sheet"] [tabindex="-1"]',
    );
    if (confirmSheet != null) {
      fireEvent.transitionEnd(confirmSheet, {propertyName: 'transform'});
    }
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
  });

  it('leaves from its receded place when a Discard closes it with its cover', async () => {
    await renderDraftSheet({answer: 'sheet'});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
    // The confirmation sheet's Discard closes both sheets in one update: the
    // covered sheet leaves from where it rests, not from its peek.
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Discard in the confirmation sheet',
        hidden: true,
      }),
    );
    await flushMicrotasks();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
    fireEvent.transitionEnd(getPanel(), {propertyName: 'transform'});
    expect(getSheetDialog()).not.toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
  });

  it('waits once a drag that runs when the owner sets the flag ends', async () => {
    await renderDraftSheet();
    const handle = getPanel().querySelector<HTMLElement>(
      '[aria-hidden="true"]',
    );
    if (handle == null) {
      throw new Error('grab handle not found');
    }
    // A slow pull of 40 px, still under way when the owner asks.
    fireTimedPointer(handle, 'pointerdown', {time: 0, y: 0});
    fireTimedPointer(handle, 'pointermove', {time: 200, y: 20});
    fireTimedPointer(handle, 'pointermove', {time: 400, y: 40});
    fireEvent.click(screen.getByRole('button', {name: 'Ask now'}));
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
    // The finger lets go short of the dismiss line: the sheet waits.
    fireTimedPointer(handle, 'pointerup', {time: 900, y: 40});
    await flushMicrotasks();
    expect(waitOffset()).toBeGreaterThan(0);
    expect(confirmation()).toBeInTheDocument();
  });

  it('takes no press or focus while it waits, and its confirmation does', async () => {
    const onSheetPress = vi.fn();
    await renderDraftSheet({answer: 'non-modal', onSheetPress});
    const sheetAction = screen.getByRole('button', {name: 'Sheet action'});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(QUARTER_WAIT);
    // A non-modal confirmation leaves the sheet reachable; the wait does not.
    fireEvent.pointerDown(sheetAction);
    fireEvent.click(sheetAction);
    expect(onSheetPress).not.toHaveBeenCalled();
    // jsdom shows no popover, so the query reaches into the hidden one.
    const keepEditing = screen.getAllByRole('button', {
      name: 'Keep editing',
      hidden: true,
    })[0];
    keepEditing.focus();
    sheetAction.focus();
    expect(sheetAction).not.toHaveFocus();
    expect(keepEditing).toHaveFocus();
    expect(getSheetDialog()).not.toHaveAttribute('inert');
    // The confirmation keeps its input.
    fireEvent.click(keepEditing);
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
    fireEvent.click(sheetAction);
    expect(onSheetPress).toHaveBeenCalledTimes(1);
  });
});

describe('BottomSheet: a refused close the owner does not keep pending', () => {
  it('springs back to its detent when the owner refuses and opens nothing', async () => {
    await renderDraftSheet({answer: 'nothing'});
    pressEscape();
    await flushMicrotasks();
    expect(getSheetDialog()).toHaveAttribute('open');
    expect(waitOffset()).toBe(0);
  });

  it('stays at its detent under a dialog the owner opens without the flag', async () => {
    await renderDraftSheet({answer: 'dialog-unflagged'});
    pressEscape();
    await flushMicrotasks();
    expect(confirmation()).toBeInTheDocument();
    expect(waitOffset()).toBe(0);
  });

  it('closes as before when the owner takes the dismissal', async () => {
    await renderDraftSheet({answer: 'take'});
    pressEscape();
    await flushMicrotasks();
    expect(waitOffset()).toBe(0);
    fireEvent.transitionEnd(getPanel(), {propertyName: 'transform'});
    expect(getSheetDialog()).not.toHaveAttribute('open');
  });
});

describe('BottomSheet: isClosePending types', () => {
  it('is for a standalone sheet; a switcher step rejects it', () => {
    const standalone = (
      <BottomSheet label="Draft" isOpen onOpenChange={() => {}} isClosePending>
        Draft
      </BottomSheet>
    );
    // @ts-expect-error A BottomSheetSwitcher step takes no isClosePending.
    const step = <BottomSheet label="Step" sheetId="step" isClosePending />;
    expect([standalone, step]).toHaveLength(2);
  });
});
