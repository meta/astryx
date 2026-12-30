// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheetSwitcher.test.tsx
 * @input Uses vitest, Testing Library, BottomSheet, BottomSheetSwitcher
 * @output Tests mutually exclusive sheet selection, dismissal, and focus handoff
 * @position Core tests for BottomSheetSwitcher
 *
 * SYNC: When BottomSheetSwitcher.tsx or its BottomSheet integration changes,
 * update these tests to match the public behavior.
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {
  StrictMode,
  createRef,
  useEffect,
  useLayoutEffect,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {hasActiveFocusTrapEscape, useFocusTrap} from '../hooks';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {Dialog} from '../Dialog';
import {createPortal} from 'react-dom';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {BottomSheet} from './BottomSheet';
import {BottomSheetSwitcher} from './BottomSheetSwitcher';
import {
  isScrollLockActive,
  subscribeScrollLock,
} from '../hooks/rootScrollStyles';

// A press that starts and ends on the scrim: the browser targets the dialog
// element with the pointer events and with the click.
function pressScrim(dialog: HTMLElement) {
  fireEvent.pointerDown(dialog);
  fireEvent.pointerUp(dialog);
  fireEvent.click(dialog);
}

// jsdom implements no <dialog> presentation. The stubs record which open
// dialogs are modal, standing in for the `:modal` pseudo-class jsdom cannot
// match.
const modalDialogs = new WeakSet<HTMLDialogElement>();
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
    modalDialogs.add(this);
  });
  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    modalDialogs.delete(this);
  });
  window.scrollTo = vi.fn();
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Flow() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('details')}>
        Start flow
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}>
        <BottomSheet
          sheetId="details"
          label="Details"
          data-testid="details-sheet">
          <button type="button" onClick={() => setActiveSheet('confirm')}>
            Continue
          </button>
        </BottomSheet>
        <BottomSheet
          sheetId="confirm"
          label="Confirm"
          data-testid="confirm-sheet">
          <button type="button" onClick={() => setActiveSheet('details')}>
            Back
          </button>
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

function AutoFocusStepFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('search')}>
        Start search
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}>
        <BottomSheet sheetId="search" label="Search" data-testid="search-sheet">
          {activeSheet === 'search' && <input aria-label="Query" autoFocus />}
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

/** A page control that opens a flow portaled into `doc`, a frame's document. */
function PageOpensFrameFlow({doc}: {doc: Document}) {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('search')}>
        Start search
      </button>
      {createPortal(
        <BottomSheetSwitcher
          activeSheet={activeSheet}
          onActiveSheetChange={setActiveSheet}>
          <BottomSheet
            sheetId="search"
            label="Search"
            data-testid="search-sheet">
            {activeSheet === 'search' && <input aria-label="Query" autoFocus />}
          </BottomSheet>
        </BottomSheetSwitcher>,
        doc.body,
      )}
    </>
  );
}

function ConditionalFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('details')}>
        Start conditional flow
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}>
        {activeSheet != null && (
          <BottomSheet sheetId={activeSheet} label="Conditional details">
            Content
          </BottomSheet>
        )}
      </BottomSheetSwitcher>
    </>
  );
}

function NestedStandaloneSheetFlow() {
  const [isNestedOpen, setIsNestedOpen] = useState(false);
  return (
    <BottomSheetSwitcher activeSheet="details" onActiveSheetChange={() => {}}>
      <BottomSheet sheetId="details" label="Details">
        <button type="button" onClick={() => setIsNestedOpen(true)}>
          Open nested sheet
        </button>
        <BottomSheet
          isOpen={isNestedOpen}
          onOpenChange={setIsNestedOpen}
          label="Nested standalone sheet">
          Nested content
        </BottomSheet>
      </BottomSheet>
    </BottomSheetSwitcher>
  );
}

function NestedEscapeTrap({onEscape}: {onEscape: () => void}) {
  const {containerRef} = useFocusTrap<HTMLDivElement>({
    isActive: true,
    onEscape,
  });
  return (
    <div ref={containerRef} data-testid="nested-escape-trap">
      Nested layer
    </div>
  );
}

function NestedDismissibleLayer({onDismiss}: {onDismiss: () => void}) {
  const [isOpen, setIsOpen] = useState(true);
  useLayerDismissal({
    isActive: isOpen,
    onDismiss: () => {
      setIsOpen(false);
      onDismiss();
    },
  });
  return (
    <button type="button">
      {isOpen ? 'Nested layer open' : 'Nested layer closed'}
    </button>
  );
}

const panelRefA = (_element: HTMLDivElement | null) => {};
const panelRefB = (_element: HTMLDivElement | null) => {};

function CallbackRefFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>('details');
  const [useAlternateRef, setUseAlternateRef] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setUseAlternateRef(current => !current)}>
        Rerender parent
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}>
        <BottomSheet
          ref={useAlternateRef ? panelRefB : panelRefA}
          sheetId="details"
          label="Details"
          data-testid="callback-details-sheet">
          <button type="button" onClick={() => setActiveSheet('confirm')}>
            Continue with callback ref
          </button>
        </BottomSheet>
        <BottomSheet
          sheetId="confirm"
          label="Confirm"
          data-testid="callback-confirm-sheet">
          Confirmation
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

function ModeSwitchFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  const [hasScrim, setHasScrim] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('details')}>
        Open first modal
      </button>
      <button
        type="button"
        onClick={() => {
          setHasScrim(true);
          setActiveSheet('details');
        }}>
        Open second modal
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}
        hasScrim={hasScrim}>
        <BottomSheet
          sheetId="details"
          label="Details"
          data-testid="mode-details-sheet">
          <button type="button" onClick={() => setHasScrim(false)}>
            Make non-modal
          </button>
          <button type="button" onClick={() => setActiveSheet(null)}>
            Close flow
          </button>
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

function RequiredConfirmFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>('details');
  return (
    <BottomSheetSwitcher
      activeSheet={activeSheet}
      onActiveSheetChange={setActiveSheet}>
      <BottomSheet
        sheetId="details"
        label="Details"
        data-testid="details-sheet">
        <button type="button" onClick={() => setActiveSheet('confirm')}>
          Continue
        </button>
      </BottomSheet>
      <BottomSheet
        sheetId="confirm"
        label="Confirm"
        purpose="required"
        data-testid="confirm-sheet">
        <button type="button" onClick={() => setActiveSheet(null)}>
          Done
        </button>
      </BottomSheet>
    </BottomSheetSwitcher>
  );
}

/**
 * A three-step flow that mounts closed, for the host-dialog contract: the
 * switcher's ref, `id`, and `data-testid`. `onMountLayout` and
 * `onMountPassive` run in the consumer's own mount effects, where a parent
 * would first read the ref.
 */
function HostFlow({
  dialogRef,
  dialogProps,
  hasScrim = true,
  initialSheet = null,
  onMountLayout,
  onMountPassive,
}: {
  dialogRef?: React.Ref<HTMLDialogElement>;
  dialogProps?: Record<string, string>;
  hasScrim?: boolean;
  initialSheet?: string | null;
  onMountLayout?: () => void;
  onMountPassive?: () => void;
}) {
  const [activeSheet, setActiveSheet] = useState<string | null>(initialSheet);
  useLayoutEffect(() => onMountLayout?.(), [onMountLayout]);
  useEffect(() => onMountPassive?.(), [onMountPassive]);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('details')}>
        Start flow
      </button>
      <BottomSheetSwitcher
        ref={dialogRef}
        {...dialogProps}
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}
        hasScrim={hasScrim}>
        <BottomSheet
          sheetId="details"
          label="Details"
          data-testid="details-sheet">
          <button type="button" onClick={() => setActiveSheet('confirm')}>
            Continue
          </button>
        </BottomSheet>
        <BottomSheet
          sheetId="confirm"
          label="Confirm"
          data-testid="confirm-sheet">
          <button type="button" onClick={() => setActiveSheet(null)}>
            Done
          </button>
        </BottomSheet>
        <BottomSheet sheetId="extra" label="Extra">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

/**
 * The dialog hosting the active sheet. A retained sheet's dialog is inert and
 * `aria-hidden`, so only the active sheet's dialog is exposed by role.
 */
function getActiveDialog(): HTMLDialogElement {
  return screen.getByRole<HTMLDialogElement>('dialog');
}

function getSheetDialog(testId: string): HTMLDialogElement {
  const dialog = screen.getByTestId(testId).closest('dialog');
  if (dialog == null) {
    throw new Error('sheet dialog not found');
  }
  return dialog;
}

function openDialogs(): HTMLDialogElement[] {
  return Array.from(
    document.querySelectorAll<HTMLDialogElement>('dialog[open]'),
  );
}

/**
 * Whether the shared page-scroll lock (useScrollLock, as Dialog uses) is
 * engaged. The browser spec measures the lock's effect on scrolling; this
 * reads its state.
 */
function isScrollLockEngaged(): boolean {
  return isScrollLockActive();
}

/** Records every change of the shared lock's state until `stop` runs. */
function recordScrollLock(): {changes: boolean[]; stop: () => void} {
  const changes: boolean[] = [];
  const stop = subscribeScrollLock(() => changes.push(isScrollLockActive()));
  return {changes, stop};
}

/** A two-step flow whose second step opens a Core Dialog above itself. */
function DialogInStepFlow() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setActiveSheet('details')}>
        Start flow
      </button>
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}>
        <BottomSheet
          sheetId="details"
          label="Details"
          data-testid="details-sheet">
          <button type="button" onClick={() => setActiveSheet('confirm')}>
            Continue
          </button>
        </BottomSheet>
        <BottomSheet
          sheetId="confirm"
          label="Confirm"
          data-testid="confirm-sheet">
          <button type="button" onClick={() => setIsDialogOpen(true)}>
            Open dialog
          </button>
          <Dialog
            isOpen={isDialogOpen}
            onOpenChange={setIsDialogOpen}
            aria-label="Are you sure">
            <button type="button" onClick={() => setIsDialogOpen(false)}>
              Close dialog
            </button>
          </Dialog>
          <button type="button" onClick={() => setActiveSheet(null)}>
            Done
          </button>
        </BottomSheet>
      </BottomSheetSwitcher>
    </>
  );
}

/**
 * Records every native dialog call with the dialog's accessible label, and
 * returns focus the way Chromium and WebKit do: close() on a dialog presented
 * with showModal() focuses the element that was focused when it was
 * presented, wherever focus is by then (measured: both engines return it
 * even when focus sits in another open dialog).
 */
function recordDialogCalls(): string[] {
  const log: string[] = [];
  const focusedAtPresent = new WeakMap<HTMLDialogElement, Element | null>();
  const record = (name: string) =>
    vi.fn(function (this: HTMLDialogElement) {
      log.push(`${name}:${this.getAttribute('aria-label') ?? '?'}`);
      if (name === 'close') {
        this.removeAttribute('open');
        const wasModal = modalDialogs.delete(this);
        const previouslyFocused = focusedAtPresent.get(this);
        focusedAtPresent.delete(this);
        if (
          wasModal &&
          previouslyFocused instanceof HTMLElement &&
          previouslyFocused.isConnected
        ) {
          previouslyFocused.focus();
        }
      } else {
        if (name === 'showModal') {
          focusedAtPresent.set(this, document.activeElement);
          modalDialogs.add(this);
        }
        this.setAttribute('open', '');
      }
    });
  HTMLDialogElement.prototype.showModal = record('showModal');
  HTMLDialogElement.prototype.show = record('show');
  HTMLDialogElement.prototype.close = record('close');
  return log;
}

function finishSheetTransition(
  element: HTMLElement,
  propertyName: 'transform' | 'opacity',
) {
  const sheet = getSheetPanel(element);
  fireEvent.transitionEnd(sheet, {propertyName});
}

function getSheetPanel(element: HTMLElement): HTMLElement {
  if (element.classList.contains('astryx-bottom-sheet')) {
    return element;
  }
  const sheet = element.querySelector<HTMLElement>('.astryx-bottom-sheet');
  if (!sheet) {
    throw new Error('sheet panel not found');
  }
  return sheet;
}

function getSheetLayer(testId: string): HTMLElement {
  const panel = screen.getByTestId(testId);
  const layer = panel.parentElement;
  if (layer == null) {
    throw new Error('sheet layer not found');
  }
  return layer;
}

function mockSheetTop(sheet: HTMLElement, top: number) {
  const rect = {
    x: 0,
    y: top,
    top,
    right: 640,
    bottom: 800,
    left: 0,
    width: 640,
    height: 800 - top,
    toJSON: () => {},
  };
  vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue(rect);
  if (sheet.parentElement) {
    vi.spyOn(sheet.parentElement, 'getBoundingClientRect').mockReturnValue(
      rect,
    );
  }
}

// A fast downward drag on a handle: two moves, 16 ms apart on the events'
// own timestamps, so it releases at 3,750 px/s.
let flickTime = 0;

function flick(handle: HTMLElement) {
  for (const [type, y] of [
    ['pointerdown', 0],
    ['pointermove', 60],
    ['pointermove', 120],
    ['pointerup', 120],
  ] as const) {
    flickTime += 16;
    const event = new Event(type, {bubbles: true, cancelable: true});
    Object.defineProperties(event, {
      button: {value: 0},
      clientY: {value: y},
      isPrimary: {value: true},
      pointerId: {value: 1},
      timeStamp: {value: flickTime},
    });
    fireEvent(handle, event);
  }
}

describe('BottomSheetSwitcher', () => {
  it('opens only the sheet selected by activeSheet', () => {
    render(<Flow />);

    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));

    expect(getSheetLayer('details-sheet')).not.toHaveAttribute('hidden');
    expect(getSheetLayer('confirm-sheet')).toHaveAttribute('hidden');
    expect(getSheetLayer('confirm-sheet')).toHaveStyle({display: 'none'});
    expect(document.querySelectorAll('dialog[open]')).toHaveLength(1);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(HTMLDialogElement.prototype.show).not.toHaveBeenCalled();
    expect(getActiveDialog()).toHaveAttribute('aria-modal', 'true');
    expect(getActiveDialog()).toHaveAccessibleName('Details');
  });

  it('forwards sheet DOM props and refs to its panel in its dialog', () => {
    const panelRef = createRef<HTMLDivElement>();

    render(
      <BottomSheetSwitcher activeSheet="details" onActiveSheetChange={() => {}}>
        <BottomSheet
          ref={panelRef}
          sheetId="details"
          label="Details"
          data-testid="details-layer"
          data-sheet-owner="settings">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const panel = screen.getByTestId('details-layer');
    expect(panelRef.current).toBe(panel);
    expect(panel).toHaveClass('astryx-bottom-sheet');
    expect(panel).toHaveAttribute('data-sheet-owner', 'settings');
    expect(getActiveDialog()).toContainElement(panel);
  });

  it("forwards switcher DOM props, events, styles, and refs to the active sheet's dialog", () => {
    const dialogRef = createRef<HTMLDialogElement>();
    const onClick = vi.fn();
    const onActiveSheetChange = vi.fn();

    render(
      <BottomSheetSwitcher
        ref={dialogRef}
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}
        aria-label="Notification setup"
        data-flow-owner="settings"
        className="consumer-switcher"
        style={{insetInlineStart: 12}}
        onClick={onClick}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const dialog = getActiveDialog();
    expect(dialogRef.current).toBe(dialog);
    expect(dialog).toHaveAccessibleName('Notification setup');
    expect(dialog).toHaveAttribute('data-flow-owner', 'settings');
    expect(dialog).toHaveClass('consumer-switcher');
    expect(dialog).toHaveStyle({insetInlineStart: '12px'});

    fireEvent.pointerDown(dialog);
    fireEvent.pointerUp(dialog);
    fireEvent.click(dialog);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).toHaveBeenCalledWith(null);
  });

  it('resets switcher context for a sheet nested inside item content', () => {
    render(<NestedStandaloneSheetFlow />);
    const opener = screen.getByRole('button', {name: 'Open nested sheet'});
    opener.focus();
    fireEvent.click(opener);

    const nestedDialog = screen.getByRole('dialog', {
      name: 'Nested standalone sheet',
    });
    expect(nestedDialog).toHaveAttribute('open');
    expect(getSheetPanel(nestedDialog)).toHaveFocus();
    expect(document.querySelectorAll('dialog[open]')).toHaveLength(2);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(nestedDialog, {key: 'Escape'});
    finishSheetTransition(nestedDialog, 'transform');

    expect(nestedDialog).not.toHaveAttribute('open');
    expect(getActiveDialog()).toHaveAttribute('open');
    expect(opener).toHaveFocus();
  });

  it('keeps the previous sheet stationary until the new entrance finishes, then fades it', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const detailsDialog = getSheetDialog('details-sheet');
    const confirmDialog = getSheetDialog('confirm-sheet');
    expect(getActiveDialog()).toBe(detailsDialog);
    const detailsSheet = getSheetLayer('details-sheet');
    const confirmSheet = getSheetLayer('confirm-sheet');

    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsSheet).toHaveAttribute('inert');
    expect(detailsSheet).toHaveAttribute('aria-hidden', 'true');
    expect(confirmSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).not.toHaveAttribute('inert');
    // Both dialogs stay open through the handoff; the retained one is inert.
    expect(openDialogs()).toEqual([detailsDialog, confirmDialog]);
    expect(detailsDialog).toHaveAttribute('inert');
    expect(getActiveDialog()).toBe(confirmDialog);
    expect(confirmDialog).toHaveAccessibleName('Confirm');

    // The previous sheet is covered, not exiting: neither transform nor
    // opacity completion may release it before the new entrance completes.
    finishSheetTransition(detailsSheet, 'transform');
    finishSheetTransition(detailsSheet, 'opacity');
    expect(detailsSheet).not.toHaveAttribute('hidden');

    finishSheetTransition(confirmSheet, 'transform');
    expect(detailsSheet).not.toHaveAttribute('hidden');

    finishSheetTransition(detailsSheet, 'opacity');

    expect(detailsSheet).toHaveAttribute('hidden');
    expect(confirmSheet).not.toHaveAttribute('hidden');
    expect(openDialogs()).toEqual([confirmDialog]);
    expect(getActiveDialog()).toBe(confirmDialog);

    fireEvent.click(screen.getByRole('button', {name: 'Back'}));

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).toHaveAttribute('inert');
    finishSheetTransition(detailsSheet, 'transform');
    expect(confirmSheet).not.toHaveAttribute('hidden');
    finishSheetTransition(confirmSheet, 'opacity');

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).toHaveAttribute('hidden');
    expect(openDialogs()).toEqual([detailsDialog]);
    expect(getActiveDialog()).toBe(detailsDialog);
  });

  it('moves a taller previous sheet down while the shorter new sheet enters, then waits for both', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const detailsSheet = getSheetLayer('details-sheet');
    const confirmSheet = getSheetLayer('confirm-sheet');
    const detailsPanel = getSheetPanel(detailsSheet);
    const confirmPanel = getSheetPanel(confirmSheet);
    mockSheetTop(detailsPanel, 100);
    mockSheetTop(confirmPanel, 300);

    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsPanel).toHaveStyle({transform: 'translateY(200px)'});

    // The incoming entrance may finish first, but opacity cannot hide the
    // retained sheet until its concurrent alignment also completes.
    finishSheetTransition(confirmSheet, 'transform');
    finishSheetTransition(detailsSheet, 'opacity');
    expect(detailsSheet).not.toHaveAttribute('hidden');
    finishSheetTransition(detailsSheet, 'transform');
    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsPanel).toHaveStyle({transform: 'translateY(200px)'});
    finishSheetTransition(detailsSheet, 'opacity');

    expect(detailsSheet).toHaveAttribute('hidden');
    expect(confirmSheet).not.toHaveAttribute('hidden');
  });

  it('waits for the incoming entrance when top-edge alignment finishes first', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const detailsSheet = getSheetLayer('details-sheet');
    const confirmSheet = getSheetLayer('confirm-sheet');
    const detailsPanel = getSheetPanel(detailsSheet);
    mockSheetTop(detailsPanel, 100);
    mockSheetTop(getSheetPanel(confirmSheet), 300);

    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
    expect(detailsPanel).toHaveStyle({transform: 'translateY(200px)'});

    finishSheetTransition(detailsSheet, 'transform');
    finishSheetTransition(detailsSheet, 'opacity');
    expect(detailsSheet).not.toHaveAttribute('hidden');
    finishSheetTransition(confirmSheet, 'transform');
    finishSheetTransition(detailsSheet, 'opacity');

    expect(detailsSheet).toHaveAttribute('hidden');
    expect(confirmSheet).not.toHaveAttribute('hidden');
  });

  it('replaces an unfinished outgoing sheet during rapid navigation', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const detailsSheet = getSheetLayer('details-sheet');
    const confirmSheet = getSheetLayer('confirm-sheet');

    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
    fireEvent.click(screen.getByRole('button', {name: 'Back'}));

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsSheet).not.toHaveAttribute('inert');
    expect(confirmSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).toHaveAttribute('inert');
    // The returning sheet re-presents above the one it replaces: a modal
    // dialog beneath another modal dialog is inert in the top layer.
    expect(openDialogs()).toHaveLength(2);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(3);
    expect(getActiveDialog()).toBe(getSheetDialog('details-sheet'));

    finishSheetTransition(confirmSheet, 'opacity');
    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(confirmSheet).toHaveAttribute('hidden');
    expect(openDialogs()).toEqual([getSheetDialog('details-sheet')]);
  });

  it('re-presents a returning sheet with its backdrop cleared instantly, so the handed-over scrim is never doubled', () => {
    // Going back while the previous sheet is still fading re-presents its
    // dialog beneath the new scrim owner. That dialog closed with its
    // backdrop at 1; the clear must apply with the scrim transition pinned
    // to 0s across showModal(), or the backdrop eases 1 -> 0 on top of the
    // other dialog's and the page is dimmed twice for a dozen frames.
    const atPresent: {label: string; duration: string; opacity: string}[] = [];
    HTMLDialogElement.prototype.showModal = vi.fn(function (
      this: HTMLDialogElement,
    ) {
      this.setAttribute('open', '');
      modalDialogs.add(this);
      atPresent.push({
        label: this.getAttribute('aria-label') ?? '?',
        duration: this.style.getPropertyValue('--_sheet-scrim-duration'),
        opacity: this.style.getPropertyValue('--_sheet-scrim-opacity'),
      });
    });
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
    const detailsDialog = getSheetDialog('details-sheet');
    const confirmDialog = getSheetDialog('confirm-sheet');
    // Mid-handoff: Details retains the scrim, Confirm entered clear.
    expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
    expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});

    fireEvent.click(screen.getByRole('button', {name: 'Back'}));

    // Confirm, now retained, took the scrim over; Details re-presented clear
    // with the transition pinned for the present, and the pin lifted after.
    expect(atPresent.at(-1)).toEqual({
      label: 'Details',
      duration: '0s',
      opacity: '0',
    });
    expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});
    expect(
      detailsDialog.style.getPropertyValue('--_sheet-scrim-duration'),
    ).toBe('');
    expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
    expect(
      confirmDialog.style.getPropertyValue('--_sheet-scrim-duration'),
    ).toBe('');
    // Exactly one dialog carries the scrim.
    expect(
      openDialogs().filter(
        dialog =>
          dialog.style.getPropertyValue('--_sheet-scrim-opacity') === '1',
      ),
    ).toEqual([confirmDialog]);
  });

  it('ignores late scrim updates from an outgoing sheet gesture', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));

    const detailsPanel = getSheetPanel(getSheetLayer('details-sheet'));
    mockSheetTop(detailsPanel, 100);
    const handle = detailsPanel.firstElementChild;
    if (!(handle instanceof HTMLElement)) {
      throw new Error('sheet handle not found');
    }

    fireEvent.pointerDown(handle, {
      pointerId: 1,
      clientY: 100,
      timeStamp: 0,
      button: 0,
      isPrimary: true,
    });
    fireEvent.pointerMove(handle, {
      pointerId: 1,
      clientY: 600,
      timeStamp: 16,
    });
    const detailsDialog = getSheetDialog('details-sheet');
    expect(
      detailsDialog.style.getPropertyValue('--_sheet-scrim-opacity'),
    ).not.toBe('1');

    // The retained dialog owns the flow's scrim through the handoff; the
    // entering dialog's backdrop stays clear above it.
    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
    expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
    expect(getActiveDialog()).toHaveStyle({'--_sheet-scrim-opacity': '0'});

    fireEvent.pointerMove(handle, {
      pointerId: 1,
      clientY: 680,
      timeStamp: 32,
    });
    expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
    expect(getActiveDialog()).toHaveStyle({'--_sheet-scrim-opacity': '0'});
  });

  it('keeps an active handoff when a consumer callback ref changes', () => {
    render(<CallbackRefFlow />);
    const detailsSheet = getSheetLayer('callback-details-sheet');
    const confirmSheet = getSheetLayer('callback-confirm-sheet');

    fireEvent.click(
      screen.getByRole('button', {name: 'Continue with callback ref'}),
    );
    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsSheet).toHaveAttribute('inert');
    expect(confirmSheet).not.toHaveAttribute('hidden');

    fireEvent.click(screen.getByRole('button', {name: 'Rerender parent'}));

    expect(detailsSheet).not.toHaveAttribute('hidden');
    expect(detailsSheet).toHaveAttribute('inert');
    expect(confirmSheet).not.toHaveAttribute('hidden');
  });

  it("dismisses the flow from the active sheet's scrim", () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const activeDialog = getActiveDialog();

    fireEvent.pointerDown(activeDialog);
    fireEvent.pointerUp(activeDialog);
    fireEvent.click(activeDialog);

    const outgoingSheet = getSheetLayer('details-sheet');
    expect(outgoingSheet).not.toHaveAttribute('hidden');
    expect(outgoingSheet).toHaveAttribute('inert');
    expect(activeDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});
    // Scroll stays locked through the exit.
    expect(isScrollLockEngaged()).toBe(true);

    finishSheetTransition(outgoingSheet, 'transform');

    expect(activeDialog).not.toHaveAttribute('open');
    expect(isScrollLockEngaged()).toBe(false);
  });

  it("stays open on a press that starts inside and ends on the active sheet's scrim (family:overlay-dismissal FR10)", () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const activeDialog = getActiveDialog();
    const panel = getSheetPanel(activeDialog);

    fireEvent.pointerDown(panel);
    fireEvent.pointerUp(activeDialog);
    fireEvent.click(activeDialog);

    const sheet = getSheetLayer('details-sheet');
    expect(sheet).not.toHaveAttribute('hidden');
    expect(sheet).not.toHaveAttribute('inert');
    expect(activeDialog).toHaveAttribute('open');
  });

  it('stays open on a press that starts on the scrim and ends inside the sheet (family:overlay-dismissal FR10)', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    const activeDialog = getActiveDialog();
    const panel = getSheetPanel(activeDialog);

    fireEvent.pointerDown(activeDialog);
    fireEvent.pointerUp(panel);
    fireEvent.click(activeDialog);

    const sheet = getSheetLayer('details-sheet');
    expect(sheet).not.toHaveAttribute('hidden');
    expect(sheet).not.toHaveAttribute('inert');
    expect(activeDialog).toHaveAttribute('open');
  });

  it('releases the modal layer when the closing sheet unmounts immediately', () => {
    render(<ConditionalFlow />);
    fireEvent.click(
      screen.getByRole('button', {name: 'Start conditional flow'}),
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Conditional details',
    });

    fireEvent.keyDown(dialog, {key: 'Escape'});

    expect(dialog).not.toHaveAttribute('open');
    expect(isScrollLockEngaged()).toBe(false);
  });

  it('keeps a sheet dialog inline and opens it modally', () => {
    render(
      <div
        data-testid="clipping-ancestor"
        style={{overflow: 'hidden', transform: 'translateY(100px)'}}>
        <BottomSheetSwitcher
          activeSheet="details"
          onActiveSheetChange={() => {}}>
          <BottomSheet sheetId="details" label="Inline modal details">
            Content
          </BottomSheet>
        </BottomSheetSwitcher>
      </div>,
    );

    const clippingAncestor = screen.getByTestId('clipping-ancestor');
    const dialog = screen.getByRole('dialog', {name: 'Inline modal details'});
    expect(clippingAncestor).toContainElement(dialog);
    expect(dialog).toHaveAttribute('open');
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
  });

  it('focuses the panel of a modal sheet with no tabbable controls and leaves Tab to the native modal dialog', () => {
    render(
      <>
        <button type="button">Background action</button>
        <BottomSheetSwitcher
          activeSheet="details"
          onActiveSheetChange={() => {}}>
          <BottomSheet sheetId="details" label="Read-only details">
            Read-only content
          </BottomSheet>
        </BottomSheetSwitcher>
      </>,
    );

    const dialog = screen.getByRole<HTMLDialogElement>('dialog', {
      name: 'Read-only details',
    });
    const panel = getSheetPanel(dialog);
    expect(panel).toHaveFocus();
    // Containment is the browser's: the dialog was presented with showModal(),
    // which makes everything outside it inert, so no script intercepts Tab.
    // BottomSheetNativeModal.a11y.browser.spec.ts proves the key in engines.
    expect(modalDialogs.has(dialog)).toBe(true);
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(fireEvent.keyDown(panel, {key: 'Tab'})).toBe(true);
    expect(panel).toHaveFocus();
  });

  it('can coordinate a non-modal flow without rendering a scrim', () => {
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={() => {}}
        hasScrim={false}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const dialog = getActiveDialog();
    expect(dialog).not.toHaveAttribute('aria-modal');
    expect(dialog).toHaveAttribute('open');
    expect(HTMLDialogElement.prototype.show).toHaveBeenCalledTimes(1);
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
    expect(isScrollLockEngaged()).toBe(false);
  });

  it('requests activeSheet=null when the active sheet dismisses', () => {
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
        <BottomSheet sheetId="confirm" label="Confirm">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    fireEvent.keyDown(screen.getByRole('dialog', {name: 'Details'}), {
      key: 'Escape',
    });

    expect(onActiveSheetChange).toHaveBeenCalledWith(null);
  });

  it('honors purpose=form for a switcher-managed sheet', () => {
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="details" label="Edit details" purpose="form">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );
    const dialog = getActiveDialog();
    const panel = getSheetPanel(dialog);
    const handle = panel.firstElementChild;
    if (!(handle instanceof HTMLElement)) {
      throw new Error('sheet handle not found');
    }

    fireEvent.pointerDown(dialog);
    fireEvent.pointerUp(dialog);
    fireEvent.click(dialog);
    flick(handle);

    expect(onActiveSheetChange).not.toHaveBeenCalled();
    expect(dialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});

    fireEvent.keyDown(dialog, {key: 'Escape'});
    fireEvent(dialog, new Event('cancel', {cancelable: true}));

    expect(onActiveSheetChange).toHaveBeenCalledTimes(2);
    expect(onActiveSheetChange).toHaveBeenNthCalledWith(1, null);
    expect(onActiveSheetChange).toHaveBeenNthCalledWith(2, null);
  });

  it('keeps the flow open when a file picker inside a step is dismissed, and still closes on its own close request', () => {
    // A file input fires a bubbling `cancel` at itself when its picker is
    // dismissed. It bubbles to the step's own dialog, which leaves it alone.
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="upload"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="upload" label="Upload" purpose="form">
          <input type="file" aria-label="Picture" />
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const fromPicker = new Event('cancel', {bubbles: true, cancelable: true});
    fireEvent(screen.getByLabelText('Picture'), fromPicker);

    expect(onActiveSheetChange).not.toHaveBeenCalled();
    expect(fromPicker.defaultPrevented).toBe(false);

    fireEvent(getActiveDialog(), new Event('cancel', {cancelable: true}));

    expect(onActiveSheetChange).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).toHaveBeenCalledWith(null);
  });

  it('honors purpose=required for a switcher-managed sheet', () => {
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet
          sheetId="details"
          label="Required details"
          purpose="required">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );
    const dialog = screen.getByRole('alertdialog');
    const panel = getSheetPanel(dialog);
    const handle = panel.firstElementChild;
    if (!(handle instanceof HTMLElement)) {
      throw new Error('sheet handle not found');
    }

    fireEvent.pointerDown(dialog);
    fireEvent.pointerUp(dialog);
    fireEvent.click(dialog);
    fireEvent.keyDown(dialog, {key: 'Escape'});
    fireEvent(dialog, new Event('cancel', {cancelable: true}));
    flick(handle);

    expect(onActiveSheetChange).not.toHaveBeenCalled();
    expect(dialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
  });

  it('restores the active sheet when a context menu interrupts its drag', () => {
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );
    const dialog = getActiveDialog();
    const panel = getSheetPanel(dialog);
    const handle = panel.firstElementChild;
    if (!(handle instanceof HTMLElement)) {
      throw new Error('sheet handle not found');
    }

    fireEvent.pointerDown(handle, {
      pointerId: 1,
      clientY: 0,
      button: 0,
      isPrimary: true,
    });
    fireEvent.pointerMove(handle, {pointerId: 1, clientY: 300});
    expect(panel.style.transform).toBe('translateY(300px)');

    expect(fireEvent.contextMenu(handle)).toBe(false);

    expect(panel.style.transform).toBe('');
    expect(dialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
    expect(onActiveSheetChange).not.toHaveBeenCalled();
  });

  it('ignores Escape while an IME composition is active', () => {
    const onActiveSheetChange = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const dialog = screen.getByRole('dialog', {name: 'Details'});
    fireEvent.keyDown(dialog, {key: 'Escape', isComposing: true});
    fireEvent.keyDown(dialog, {key: 'Escape', keyCode: 229});

    expect(onActiveSheetChange).not.toHaveBeenCalled();
  });

  it('lets a nested focus trap handle Escape before the switcher', () => {
    const onActiveSheetChange = vi.fn();
    const onNestedEscape = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}>
        <BottomSheet sheetId="details" label="Details">
          <NestedEscapeTrap onEscape={onNestedEscape} />
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    fireEvent.keyDown(screen.getByTestId('nested-escape-trap'), {
      key: 'Escape',
    });

    expect(onNestedEscape).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).not.toHaveBeenCalled();
  });

  it('preserves the exported focus-trap Escape signal for a modal switcher', () => {
    expect(hasActiveFocusTrapEscape()).toBe(false);

    const {unmount} = render(
      <BottomSheetSwitcher activeSheet="details" onActiveSheetChange={() => {}}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    expect(hasActiveFocusTrapEscape()).toBe(true);
    unmount();
    expect(hasActiveFocusTrapEscape()).toBe(false);
  });

  it('dismisses a non-modal flow when a consumer stops Escape propagation', () => {
    const onActiveSheetChange = vi.fn();
    const onKeyDown = vi.fn((event: ReactKeyboardEvent) => {
      event.stopPropagation();
    });
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}
        hasScrim={false}
        onKeyDown={onKeyDown}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    fireEvent.keyDown(getActiveDialog(), {key: 'Escape'});

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).toHaveBeenCalledWith(null);
  });

  it('honors a consumer that prevents the default Escape dismissal', () => {
    const onActiveSheetChange = vi.fn();
    const onKeyDown = vi.fn((event: ReactKeyboardEvent) => {
      event.preventDefault();
    });
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}
        hasScrim={false}
        onKeyDown={onKeyDown}>
        <BottomSheet sheetId="details" label="Details">
          Content
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    fireEvent.keyDown(getActiveDialog(), {key: 'Escape'});

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).not.toHaveBeenCalled();
  });

  it('lets a nested registered layer handle Escape before a non-modal switcher', () => {
    const onActiveSheetChange = vi.fn();
    const onNestedDismiss = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}
        hasScrim={false}>
        <BottomSheet sheetId="details" label="Details">
          <NestedDismissibleLayer onDismiss={onNestedDismiss} />
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const trigger = screen.getByRole('button', {name: 'Nested layer open'});
    trigger.focus();
    fireEvent.keyDown(trigger, {key: 'Escape'});

    expect(onNestedDismiss).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).not.toHaveBeenCalled();

    fireEvent.keyDown(document, {key: 'Escape'});

    expect(onNestedDismiss).toHaveBeenCalledTimes(1);
    expect(onActiveSheetChange).toHaveBeenCalledWith(null);
  });

  it('keeps a non-modal switcher open when a platform close targets it under a nested layer', () => {
    const onActiveSheetChange = vi.fn();
    const onNestedDismiss = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="details"
        onActiveSheetChange={onActiveSheetChange}
        hasScrim={false}>
        <BottomSheet sheetId="details" label="Details">
          <NestedDismissibleLayer onDismiss={onNestedDismiss} />
        </BottomSheet>
      </BottomSheetSwitcher>,
    );

    const event = new Event('cancel', {cancelable: true});
    getActiveDialog().dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(onNestedDismiss).not.toHaveBeenCalled();
    expect(onActiveSheetChange).not.toHaveBeenCalled();
  });

  it('returns focus to the original opener after a multi-sheet flow ends', () => {
    render(<Flow />);
    const opener = screen.getByRole('button', {name: 'Start flow'});
    opener.focus();
    fireEvent.click(opener);
    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

    fireEvent.keyDown(screen.getByRole('dialog', {name: 'Confirm'}), {
      key: 'Escape',
    });
    expect(document.activeElement).not.toBe(opener);
    finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');

    expect(document.activeElement).toBe(opener);
  });

  it('returns focus to the opener when a step mounts an autoFocus field as the flow opens', () => {
    render(<AutoFocusStepFlow />);
    const opener = screen.getByRole('button', {name: 'Start search'});
    opener.focus();
    fireEvent.click(opener);

    fireEvent.keyDown(getActiveDialog(), {key: 'Escape'});
    finishSheetTransition(getSheetLayer('search-sheet'), 'transform');

    expect(document.activeElement).toBe(opener);
  });

  it('returns focus to the control in the page that opened a flow in a frame whose step mounts an autoFocus field', () => {
    // While focus is inside the frame, the page reports only the frame.
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const second = frame.contentDocument!;
    const view = second.defaultView!;
    const {prototype: dialogPrototype} = view.HTMLDialogElement;
    dialogPrototype.showModal = HTMLDialogElement.prototype.showModal;
    dialogPrototype.show = HTMLDialogElement.prototype.show;
    dialogPrototype.close = HTMLDialogElement.prototype.close;
    view.matchMedia = window.matchMedia;
    view.scrollTo = vi.fn();
    try {
      const {unmount} = render(<PageOpensFrameFlow doc={second} />);
      const opener = screen.getByRole('button', {name: 'Start search'});
      act(() => opener.focus());
      fireEvent.click(opener);
      expect(second.activeElement).toBe(second.querySelector('input'));

      const dialog = second.querySelector<HTMLDialogElement>('dialog[open]');
      fireEvent.keyDown(dialog!, {key: 'Escape'});
      const layer = second.querySelector<HTMLElement>(
        '[data-testid="search-sheet"]',
      )?.parentElement;
      finishSheetTransition(layer!, 'transform');

      expect(opener).toHaveFocus();
      unmount();
    } finally {
      frame.remove();
    }
  });

  it("forwards a consumer's onFocusCapture to the step dialog", () => {
    const onFocusCapture = vi.fn();
    render(
      <BottomSheetSwitcher
        activeSheet="search"
        onActiveSheetChange={() => {}}
        onFocusCapture={onFocusCapture}>
        <BottomSheet sheetId="search" label="Search" data-testid="search-sheet">
          <button type="button">Inside</button>
        </BottomSheet>
      </BottomSheetSwitcher>,
    );
    act(() => screen.getByRole('button', {name: 'Inside'}).focus());

    expect(onFocusCapture).toHaveBeenCalled();
  });

  it('captures a new focus trigger after switching through non-modal mode', () => {
    render(<ModeSwitchFlow />);
    const firstOpener = screen.getByRole('button', {name: 'Open first modal'});
    const secondOpener = screen.getByRole('button', {
      name: 'Open second modal',
    });

    firstOpener.focus();
    fireEvent.click(firstOpener);
    fireEvent.click(screen.getByRole('button', {name: 'Make non-modal'}));
    fireEvent.click(screen.getByRole('button', {name: 'Close flow'}));
    finishSheetTransition(getSheetLayer('mode-details-sheet'), 'transform');

    secondOpener.focus();
    fireEvent.click(secondOpener);
    fireEvent.click(screen.getByRole('button', {name: 'Close flow'}));
    finishSheetTransition(getSheetLayer('mode-details-sheet'), 'transform');

    expect(document.activeElement).toBe(secondOpener);
  });

  it('does not refocus the panel when an incoming transition completes', () => {
    render(<Flow />);
    fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
    fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

    const confirmSheet = getSheetLayer('confirm-sheet');
    const backButton = screen.getByRole('button', {name: 'Back'});
    backButton.focus();
    finishSheetTransition(confirmSheet, 'transform');

    expect(backButton).toHaveFocus();
  });

  describe('one native dialog per sheet', () => {
    it('renders a closed dialog for every sheet and presents only the selected one', () => {
      render(<Flow />);
      const detailsDialog = getSheetDialog('details-sheet');
      const confirmDialog = getSheetDialog('confirm-sheet');
      expect(detailsDialog).not.toBe(confirmDialog);
      expect(openDialogs()).toEqual([]);

      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));

      expect(openDialogs()).toEqual([detailsDialog]);
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
      expect(confirmDialog).not.toHaveAttribute('open');
      expect(confirmDialog).not.toHaveAttribute('aria-modal');
      expect(detailsDialog).toHaveAttribute('aria-modal', 'true');
      expect(detailsDialog).toContainElement(
        screen.getByTestId('details-sheet'),
      );
      expect(confirmDialog).toContainElement(
        screen.getByTestId('confirm-sheet'),
      );
    });

    it('presents the entering dialog once and closes the retained dialog only after it fades', () => {
      const log = recordDialogCalls();
      render(<Flow />);
      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      expect(log).toEqual(['showModal:Details']);

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      expect(log).toEqual(['showModal:Details', 'showModal:Confirm']);

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(log).toEqual(['showModal:Details', 'showModal:Confirm']);
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      expect(log).toEqual([
        'showModal:Details',
        'showModal:Confirm',
        'close:Details',
      ]);

      fireEvent.keyDown(getActiveDialog(), {key: 'Escape'});
      expect(log).toHaveLength(3);
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(log.at(-1)).toBe('close:Confirm');
      expect(openDialogs()).toEqual([]);
    });

    it('holds one page scroll lock for the whole flow: engaged continuously through a handoff, released once after the exit', () => {
      // Every change of the shared lock is recorded: a flow that released and
      // re-acquired between steps would add a pair of changes mid-handoff.
      const lock = recordScrollLock();
      render(<Flow />);
      expect(isScrollLockEngaged()).toBe(false);

      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      expect(isScrollLockEngaged()).toBe(true);
      expect(lock.changes).toEqual([true]);

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      // Two modal sheet dialogs are open: still the one lock.
      expect(openDialogs()).toHaveLength(2);
      expect(isScrollLockEngaged()).toBe(true);
      expect(window.scrollTo).not.toHaveBeenCalled();

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      expect(openDialogs()).toHaveLength(1);
      expect(isScrollLockEngaged()).toBe(true);
      expect(window.scrollTo).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', {name: 'Back'}));
      finishSheetTransition(getSheetLayer('details-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'opacity');
      expect(isScrollLockEngaged()).toBe(true);
      expect(window.scrollTo).not.toHaveBeenCalled();

      fireEvent.keyDown(getActiveDialog(), {key: 'Escape'});
      // Still held through the exit motion.
      expect(isScrollLockEngaged()).toBe(true);
      expect(window.scrollTo).not.toHaveBeenCalled();
      finishSheetTransition(getSheetLayer('details-sheet'), 'transform');
      expect(isScrollLockEngaged()).toBe(false);
      expect(lock.changes).toEqual([true, false]);
      // The lock never moves the page.
      expect(window.scrollTo).not.toHaveBeenCalled();
      lock.stop();
    });

    it('keeps the lock through a StrictMode replay of a flow mounted open, and releases it when the flow unmounts while presented', () => {
      const lock = recordScrollLock();
      const mounted = render(
        <StrictMode>
          <HostFlow initialSheet="details" />
        </StrictMode>,
      );
      // StrictMode runs the lock's effect, its cleanup, and the effect again
      // in one commit: the lock must stand afterwards.
      expect(isScrollLockEngaged()).toBe(true);
      expect(lock.changes).toEqual([true, false, true]);

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      expect(openDialogs()).toHaveLength(2);
      expect(isScrollLockEngaged()).toBe(true);
      expect(lock.changes).toEqual([true, false, true]);

      // Unmounted while presented, two dialogs open: one release.
      mounted.unmount();
      expect(isScrollLockEngaged()).toBe(false);
      expect(lock.changes).toEqual([true, false, true, false]);
      expect(window.scrollTo).not.toHaveBeenCalled();
      lock.stop();
    });

    it('keeps the lock engaged under a Core Dialog opened from a step, and the Dialog paints above the step', () => {
      const lock = recordScrollLock();
      render(<DialogInStepFlow />);
      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      const confirmDialog = getSheetDialog('confirm-sheet');

      fireEvent.click(screen.getByRole('button', {name: 'Open dialog'}));
      const dialog = screen.getByRole('dialog', {name: 'Are you sure'});
      expect(dialog).toHaveAttribute('open');
      // The Dialog was presented after the step's dialog, so the top layer
      // paints it above; the Dialog and the flow share the lock's counter,
      // so the step beneath keeps the pin when the Dialog gives its hold back.
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenLastCalledWith();
      expect(
        vi.mocked(HTMLDialogElement.prototype.showModal).mock.contexts.at(-1),
      ).toBe(dialog);
      expect(confirmDialog).toHaveAttribute('open');
      expect(isScrollLockEngaged()).toBe(true);

      expect(window.scrollTo).not.toHaveBeenCalled();

      // Escape reaches the Dialog first, not the step beneath it.
      fireEvent.keyDown(dialog, {key: 'Escape'});
      expect(dialog).not.toHaveAttribute('open');
      expect(confirmDialog).toHaveAttribute('open');
      expect(isScrollLockEngaged()).toBe(true);
      expect(window.scrollTo).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(isScrollLockEngaged()).toBe(false);
      // One engagement for the whole flow, Dialog included.
      expect(lock.changes).toEqual([true, false]);
      lock.stop();
    });

    it("resolves the switcher ref to the host sheet's dialog and never to null while a sheet is mounted, from the first commit on", () => {
      const dialogRef = createRef<HTMLDialogElement>();
      const seenAtMount: {layout?: Element | null; passive?: Element | null} =
        {};
      const {unmount} = render(
        <HostFlow
          dialogRef={dialogRef}
          onMountLayout={() => {
            seenAtMount.layout = dialogRef.current;
          }}
          onMountPassive={() => {
            seenAtMount.passive = dialogRef.current;
          }}
        />,
      );
      // Closed, never opened: the first sheet's closed dialog, as the shared
      // dialog once was a closed element rather than null -- already in the
      // consumer's own mount effects, layout and passive alike.
      const detailsDialog = getSheetDialog('details-sheet');
      expect(seenAtMount.layout).toBe(detailsDialog);
      expect(seenAtMount.passive).toBe(detailsDialog);
      expect(dialogRef.current).toBe(detailsDialog);
      expect(dialogRef.current).not.toHaveAttribute('open');

      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      expect(dialogRef.current).toBe(detailsDialog);
      expect(dialogRef.current).toHaveAttribute('open');

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      expect(dialogRef.current).toBe(getSheetDialog('confirm-sheet'));

      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      // The exiting sheet's dialog hosts the flow through its exit motion and
      // stays the host once the flow is closed.
      expect(dialogRef.current).toBe(getSheetDialog('confirm-sheet'));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(dialogRef.current).toBe(getSheetDialog('confirm-sheet'));
      expect(dialogRef.current).not.toHaveAttribute('open');

      unmount();
      expect(dialogRef.current).toBeNull();
    });

    it('runs a callback ref cleanup exactly once per detach and never passes it null', () => {
      const received: (HTMLDialogElement | null)[] = [];
      const cleanups: HTMLDialogElement[] = [];
      const callbackRef = (dialog: HTMLDialogElement | null) => {
        received.push(dialog);
        return () => {
          if (dialog != null) {
            cleanups.push(dialog);
          }
        };
      };
      const {unmount} = render(<HostFlow dialogRef={callbackRef} />);
      const detailsDialog = getSheetDialog('details-sheet');
      const confirmDialog = getSheetDialog('confirm-sheet');
      expect(received).toEqual([detailsDialog]);
      expect(cleanups).toEqual([]);

      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      // Same host: the ref is not detached and re-attached.
      expect(received).toEqual([detailsDialog]);

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      // Host moved: the Details attachment is cleaned up once, then Confirm
      // is attached; no `null` call stands in for the cleanup.
      expect(cleanups).toEqual([detailsDialog]);
      expect(received).toEqual([detailsDialog, confirmDialog]);

      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(cleanups).toEqual([detailsDialog]);
      expect(received).toEqual([detailsDialog, confirmDialog]);

      unmount();
      expect(cleanups).toEqual([detailsDialog, confirmDialog]);
      expect(received).toEqual([detailsDialog, confirmDialog]);
      expect(received).not.toContain(null);
    });

    it('renders the switcher id and test id once, on the host dialog, and moves them with it', () => {
      render(
        <HostFlow
          dialogProps={{
            id: 'checkout',
            'data-testid': 'checkout-flow',
            'data-flow-owner': 'settings',
          }}
        />,
      );
      const dialogs = Array.from(document.querySelectorAll('dialog'));
      expect(dialogs).toHaveLength(3);
      const withId = () =>
        Array.from(document.querySelectorAll('[id="checkout"]'));
      // Closed: exactly one element carries the id, the first sheet's dialog.
      expect(withId()).toEqual([dialogs[0]]);
      expect(screen.getByTestId('checkout-flow')).toBe(dialogs[0]);
      // The remaining dialog props still reach every sheet dialog.
      for (const dialog of dialogs) {
        expect(dialog).toHaveAttribute('data-flow-owner', 'settings');
      }

      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      expect(withId()).toEqual([dialogs[0]]);
      expect(document.getElementById('checkout')).toHaveAttribute('open');

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      // Mid-handoff two dialogs are open; the id names the active one only.
      expect(openDialogs()).toHaveLength(2);
      expect(withId()).toEqual([dialogs[1]]);
      expect(screen.getByTestId('checkout-flow')).toBe(dialogs[1]);
      expect(document.getElementById('checkout')).toHaveAccessibleName(
        'Confirm',
      );

      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(withId()).toEqual([dialogs[1]]);
    });

    it('renders a flow that mounts open closed in server markup, then opens its active sheet, with the switcher id once, after hydration (component:BottomSheet FR17)', () => {
      // Nothing can enter a native host before hydration, so a flow with an
      // active sheet renders as a closed one on the server: no dialog open,
      // none claiming aria-modal, the id on no element.
      const flow = (
        <BottomSheetSwitcher
          id="checkout"
          data-testid="checkout-flow"
          activeSheet="confirm"
          onActiveSheetChange={() => {}}>
          <BottomSheet sheetId="details" label="Details">
            Content
          </BottomSheet>
          <BottomSheet sheetId="confirm" label="Confirm">
            Content
          </BottomSheet>
        </BottomSheetSwitcher>
      );
      const markup = renderToString(flow);
      const dialogs = markup.match(/<dialog\b[^>]*>/g) ?? [];
      expect(dialogs).toHaveLength(2);
      expect(markup).not.toMatch(/<dialog[^>]*\sopen/);
      expect(markup).not.toContain('aria-modal');
      expect(markup.match(/id="checkout"/g) ?? []).toHaveLength(0);

      // Hydrating opens the active sheet in the render after it, with the
      // id and data-testid on its dialog, once.
      const container = document.createElement('div');
      container.innerHTML = markup;
      document.body.appendChild(container);
      let root!: ReturnType<typeof hydrateRoot>;
      act(() => {
        root = hydrateRoot(container, flow);
      });
      const withId = container.querySelectorAll('[id="checkout"]');
      expect(withId).toHaveLength(1);
      expect(withId[0]).toHaveAttribute('aria-label', 'Confirm');
      expect(withId[0]).toHaveAttribute('data-testid', 'checkout-flow');
      expect(withId[0]).toHaveAttribute('aria-modal', 'true');
      // Present on page load, the active sheet opens where it rests
      // (spec:AST-013 FR13).
      expect(
        getComputedStyle(
          withId[0].querySelector('.astryx-bottom-sheet') as HTMLElement,
        ).transitionDuration,
      ).toBe('.01s');
      // The open flow holds the sheet stack and the page's scroll lock; leave
      // nothing behind for the next test.
      act(() => root.unmount());
      container.remove();
    });

    it('renders every sheet dialog closed in server markup, with the switcher id on no element until the first commit', () => {
      // Which sheet mounts first is known once its dialog registers during
      // the first commit; server rendering has no commit, so the id waits for
      // the client. What server markup must still get right: one closed
      // dialog per sheet, none `open`, and the id never duplicated.
      const markup = renderToString(
        <BottomSheetSwitcher
          id="checkout"
          data-testid="checkout-flow"
          activeSheet={null}
          onActiveSheetChange={() => {}}>
          <BottomSheet sheetId="details" label="Details">
            Content
          </BottomSheet>
          <BottomSheet sheetId="confirm" label="Confirm">
            Content
          </BottomSheet>
        </BottomSheetSwitcher>,
      );
      expect(markup.match(/<dialog\b/g)).toHaveLength(2);
      expect(markup).not.toMatch(/<dialog[^>]*\sopen/);
      expect(markup.match(/id="checkout"/g) ?? []).toHaveLength(0);

      // Hydrating the same tree on the client: the first commit's synchronous
      // re-render puts the id on the first sheet's dialog, exactly once.
      const container = document.createElement('div');
      container.innerHTML = markup;
      document.body.appendChild(container);
      act(() => {
        hydrateRoot(
          container,
          <BottomSheetSwitcher
            id="checkout"
            data-testid="checkout-flow"
            activeSheet={null}
            onActiveSheetChange={() => {}}>
            <BottomSheet sheetId="details" label="Details">
              Content
            </BottomSheet>
            <BottomSheet sheetId="confirm" label="Confirm">
              Content
            </BottomSheet>
          </BottomSheetSwitcher>,
        );
      });
      const withId = container.querySelectorAll('[id="checkout"]');
      expect(withId).toHaveLength(1);
      expect(withId[0]).toBe(container.querySelector('dialog'));
      expect(withId[0]).toHaveAttribute('data-testid', 'checkout-flow');
      expect(withId[0]).toHaveAttribute('aria-label', 'Details');
      container.remove();
    });

    it('orders a non-modal handoff inside the switcher-owned isolation surface, with no page-wide z-index on a sheet dialog', () => {
      render(<HostFlow hasScrim={false} initialSheet="details" />);
      const detailsDialog = getSheetDialog('details-sheet');
      const confirmDialog = getSheetDialog('confirm-sheet');
      const flow = detailsDialog.parentElement;
      if (flow == null) {
        throw new Error('flow wrapper not found');
      }
      expect(flow).toBe(confirmDialog.parentElement);
      // The wrapper is the isolated surface for the flow (`spec:AST-027`
      // FR2) and carries the one overlay value the shared shell carried.
      expect(getComputedStyle(flow).isolation).toBe('isolate');
      expect(getComputedStyle(flow).zIndex).toBe('1000');

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      expect(openDialogs()).toEqual([detailsDialog, confirmDialog]);
      // Inside it the dialogs use local values only: the interactive sheet
      // on top at 1, the retained sheet at auto. Neither is in a page band.
      expect(getComputedStyle(confirmDialog).zIndex).toBe('1');
      // jsdom reports an unset z-index as '' where a browser says 'auto'.
      expect(['', 'auto']).toContain(getComputedStyle(detailsDialog).zIndex);
      for (const dialog of [detailsDialog, confirmDialog]) {
        expect(Number(getComputedStyle(dialog).zIndex) >= 1000).toBe(false);
      }
    });

    it('applies the switcher dialog props to each sheet dialog, with a consumer role kept unless a required step forces alertdialog', () => {
      const onToggle = vi.fn();
      render(
        <BottomSheetSwitcher
          activeSheet="details"
          onActiveSheetChange={() => {}}
          className="consumer-switcher"
          style={{insetInlineStart: 12}}
          role="alertdialog"
          aria-describedby="flow-help"
          data-flow-owner="settings"
          onToggle={onToggle}>
          <BottomSheet sheetId="details" label="Details" data-testid="a">
            Content
          </BottomSheet>
          <BottomSheet sheetId="confirm" label="Confirm" data-testid="b">
            Content
          </BottomSheet>
          <BottomSheet
            sheetId="danger"
            label="Danger"
            purpose="required"
            data-testid="c">
            Content
          </BottomSheet>
        </BottomSheetSwitcher>,
      );
      // Every switcher prop the shared dialog honoured reaches every sheet
      // dialog, explicit attributes included: a consumer `role` is kept
      // (the shared dialog let it through) and a `required` step still
      // forces `alertdialog`.
      for (const testId of ['a', 'b', 'c']) {
        const dialog = getSheetDialog(testId);
        expect(dialog).toHaveClass('consumer-switcher');
        expect(dialog).toHaveStyle({insetInlineStart: '12px'});
        expect(dialog).toHaveAttribute('data-flow-owner', 'settings');
        expect(dialog).toHaveAttribute('aria-describedby', 'flow-help');
        expect(dialog).toHaveAttribute('role', 'alertdialog');
        fireEvent(dialog, new Event('toggle'));
      }
      expect(onToggle).toHaveBeenCalledTimes(3);
      expect(getSheetDialog('a')).toHaveAttribute('aria-label', 'Details');
      expect(getSheetDialog('b')).toHaveAttribute('aria-label', 'Confirm');
    });

    it('forces alertdialog on a required step and leaves the other sheet dialogs with no role when the switcher sets none', () => {
      render(
        <BottomSheetSwitcher
          activeSheet="details"
          onActiveSheetChange={() => {}}>
          <BottomSheet sheetId="details" label="Details" data-testid="a">
            Content
          </BottomSheet>
          <BottomSheet
            sheetId="danger"
            label="Danger"
            purpose="required"
            data-testid="c">
            Content
          </BottomSheet>
        </BottomSheetSwitcher>,
      );
      expect(getSheetDialog('a')).not.toHaveAttribute('role');
      expect(getSheetDialog('c')).toHaveAttribute('role', 'alertdialog');
    });

    it('keeps the scrim takeover pin under prefers-reduced-motion: the reduced duration reads the pinned variable', () => {
      render(<HostFlow initialSheet="details" />);
      // jsdom evaluates neither @media nor ::backdrop; read the compiled
      // rules the dialog's scrim class produced. The reduced-motion rule for
      // the backdrop's transition-duration must defer to the takeover pin
      // (`--_sheet-scrim-duration: 0s` for one style flush); a literal 0.01s
      // there would win the cascade and paint a frame with no scrim.
      const rules: string[] = [];
      for (const sheet of Array.from(document.styleSheets)) {
        for (const rule of Array.from(sheet.cssRules)) {
          rules.push(rule.cssText);
        }
      }
      const reducedBackdropDurations = rules.filter(
        text =>
          text.includes('prefers-reduced-motion: reduce') &&
          text.includes('::backdrop') &&
          text.includes('transition-duration'),
      );
      expect(reducedBackdropDurations.length).toBeGreaterThan(0);
      for (const text of reducedBackdropDurations) {
        expect(text).toMatch(
          /transition-duration:\s*var\(--_sheet-scrim-duration,\s*0?\.01s\)/,
        );
        expect(text).not.toMatch(/transition-duration:\s*0?\.01s/);
      }
    });

    it('paints one scrim through a handoff and hands it over without a fade', () => {
      render(<Flow />);
      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      const detailsDialog = getSheetDialog('details-sheet');
      const confirmDialog = getSheetDialog('confirm-sheet');
      expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      // The retained dialog's backdrop is the scrim; the entering dialog's
      // backdrop, painted above the retained panel, stays clear.
      expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
      expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(detailsDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
      expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});

      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      expect(detailsDialog).not.toHaveAttribute('open');
      expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '1'});
      // The swap pins the backdrop transition for one style flush only.
      expect(
        confirmDialog.style.getPropertyValue('--_sheet-scrim-duration'),
      ).toBe('');

      fireEvent.keyDown(confirmDialog, {key: 'Escape'});
      expect(confirmDialog).toHaveStyle({'--_sheet-scrim-opacity': '0'});
    });

    it('moves focus into the entering sheet while the retained dialog is inert', () => {
      render(<Flow />);
      const opener = screen.getByRole('button', {name: 'Start flow'});
      opener.focus();
      fireEvent.click(opener);
      expect(getSheetPanel(getSheetDialog('details-sheet'))).toHaveFocus();

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

      expect(getSheetPanel(getSheetDialog('confirm-sheet'))).toHaveFocus();
      expect(getSheetDialog('details-sheet')).toHaveAttribute('inert');
      expect(getSheetDialog('details-sheet')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(getSheetDialog('confirm-sheet')).not.toHaveAttribute('inert');

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      fireEvent.keyDown(getSheetDialog('confirm-sheet'), {key: 'Escape'});
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');

      expect(opener).toHaveFocus();
    });

    it('moves focus only when a step is entered or the flow ends: a retained dialog closing after its fade fires no focus event', () => {
      // close() on a modal dialog returns focus to the element focused when
      // it was presented -- the Continue or Back that advanced the flow, or
      // the opener -- and the retained dialog closes a fade after the user
      // is in the next step. Each step presents with nothing recorded, so
      // the close moves nothing: no focus/blur/focusin/focusout anywhere
      // while a retained dialog closes, after Continue, after Back, and
      // after a reversal mid-handoff.
      recordDialogCalls();
      render(<Flow />);
      const events: string[] = [];
      const record = (event: Event) => {
        const target = event.target as HTMLElement;
        events.push(
          `${event.type}:${target.getAttribute('aria-label') ?? target.textContent?.trim() ?? target.tagName}`,
        );
      };
      for (const type of ['focus', 'blur', 'focusin', 'focusout']) {
        document.addEventListener(type, record, true);
      }
      const take = () => events.splice(0, events.length);

      const opener = screen.getByRole('button', {name: 'Start flow'});
      opener.focus();
      fireEvent.click(opener);
      const detailsPanel = getSheetPanel(getSheetDialog('details-sheet'));
      const confirmPanel = getSheetPanel(getSheetDialog('confirm-sheet'));
      expect(detailsPanel).toHaveFocus();
      take();

      // Continue: focus moves once, from the control into the entering step.
      const continueButton = screen.getByRole('button', {name: 'Continue'});
      continueButton.focus();
      fireEvent.click(continueButton);
      expect(confirmPanel).toHaveFocus();
      take();
      // The retained Details dialog closes after its fade: nothing moves.
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      expect(getSheetDialog('details-sheet')).not.toHaveAttribute('open');
      expect(take()).toEqual([]);
      expect(confirmPanel).toHaveFocus();

      // Back: the same, with the retained Confirm dialog closing.
      const backButton = screen.getByRole('button', {name: 'Back'});
      backButton.focus();
      fireEvent.click(backButton);
      expect(detailsPanel).toHaveFocus();
      take();
      finishSheetTransition(getSheetLayer('details-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'opacity');
      expect(getSheetDialog('confirm-sheet')).not.toHaveAttribute('open');
      expect(take()).toEqual([]);
      expect(detailsPanel).toHaveFocus();

      // Reversal mid-handoff: Continue, then Back before Confirm settles.
      continueButton.focus();
      fireEvent.click(continueButton);
      expect(confirmPanel).toHaveFocus();
      backButton.focus();
      fireEvent.click(backButton);
      expect(detailsPanel).toHaveFocus();
      take();
      finishSheetTransition(getSheetLayer('details-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'opacity');
      expect(getSheetDialog('confirm-sheet')).not.toHaveAttribute('open');
      expect(take()).toEqual([]);
      expect(detailsPanel).toHaveFocus();

      // Ending the flow: the switcher returns focus to the opener itself.
      fireEvent.keyDown(getSheetDialog('details-sheet'), {key: 'Escape'});
      finishSheetTransition(getSheetLayer('details-sheet'), 'transform');
      expect(opener).toHaveFocus();
      for (const type of ['focus', 'blur', 'focusin', 'focusout']) {
        document.removeEventListener(type, record, true);
      }
    });

    it("answers a native cancel by the active sheet's purpose after a handoff", () => {
      const log = recordDialogCalls();
      render(<RequiredConfirmFlow />);
      expect(screen.queryByRole('alertdialog')).toBeNull();

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');

      const confirmDialog = getSheetDialog('confirm-sheet');
      expect(confirmDialog).toHaveAttribute('role', 'alertdialog');
      expect(getSheetDialog('details-sheet')).not.toHaveAttribute('role');

      fireEvent.keyDown(confirmDialog, {key: 'Escape'});
      const cancel = new Event('cancel', {cancelable: true});
      confirmDialog.dispatchEvent(cancel);
      pressScrim(confirmDialog);

      // Always prevented: the browser never closes a controlled dialog.
      expect(cancel.defaultPrevented).toBe(true);
      expect(confirmDialog).toHaveAttribute('open');
      expect(log.filter(entry => entry.startsWith('close:'))).toEqual([
        'close:Details',
      ]);

      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      expect(openDialogs()).toEqual([]);
    });

    it("dismisses an info flow from a cancel on any sheet dialog, and from a backdrop click on the active sheet's dialog only", () => {
      const onActiveSheetChange = vi.fn();
      render(
        <BottomSheetSwitcher
          activeSheet="confirm"
          onActiveSheetChange={onActiveSheetChange}>
          <BottomSheet sheetId="details" label="Details" data-testid="a">
            Content
          </BottomSheet>
          <BottomSheet sheetId="confirm" label="Confirm" data-testid="b">
            <button type="button">Inside</button>
          </BottomSheet>
        </BottomSheetSwitcher>,
      );
      const activeDialog = getSheetDialog('b');

      const cancel = new Event('cancel', {cancelable: true});
      activeDialog.dispatchEvent(cancel);
      expect(cancel.defaultPrevented).toBe(true);
      expect(onActiveSheetChange).toHaveBeenNthCalledWith(1, null);

      // A `::backdrop` click targets the dialog element itself.
      fireEvent.pointerDown(activeDialog);
      fireEvent.pointerUp(activeDialog);
      fireEvent.click(activeDialog);
      expect(onActiveSheetChange).toHaveBeenNthCalledWith(2, null);

      // A click that is not on a backdrop, or on a dialog other than the
      // host's, dismisses nothing.
      fireEvent.click(screen.getByRole('button', {name: 'Inside'}));
      pressScrim(getSheetDialog('a'));
      expect(onActiveSheetChange).toHaveBeenCalledTimes(2);

      // The composed cancel handler is on every sheet dialog, not the host
      // only: the browser raises `cancel` on the dialog it presents, so in
      // engines this is the active sheet's, but the switcher does not guard
      // it by host.
      const cancelElsewhere = new Event('cancel', {cancelable: true});
      getSheetDialog('a').dispatchEvent(cancelElsewhere);
      expect(cancelElsewhere.defaultPrevented).toBe(true);
      expect(onActiveSheetChange).toHaveBeenNthCalledWith(3, null);
    });

    it('presents a non-modal flow with show() on each sheet dialog', () => {
      const log = recordDialogCalls();
      render(<HostFlow hasScrim={false} initialSheet="details" />);
      expect(log).toEqual(['show:Details']);

      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));

      expect(log).toEqual(['show:Details', 'show:Confirm']);
      expect(openDialogs()).toHaveLength(2);
      expect(getSheetDialog('confirm-sheet')).not.toHaveAttribute('aria-modal');
      expect(isScrollLockEngaged()).toBe(false);

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'transform');
      finishSheetTransition(getSheetLayer('details-sheet'), 'opacity');
      expect(log).toEqual(['show:Details', 'show:Confirm', 'close:Details']);
    });

    it('re-presents a sheet that is still fading when the flow returns to it', () => {
      const log = recordDialogCalls();
      render(<Flow />);
      fireEvent.click(screen.getByRole('button', {name: 'Start flow'}));
      fireEvent.click(screen.getByRole('button', {name: 'Continue'}));
      fireEvent.click(screen.getByRole('button', {name: 'Back'}));

      // Details was still open beneath Confirm in the top layer; it closes and
      // presents again so the interactive sheet is the topmost modal layer.
      expect(log).toEqual([
        'showModal:Details',
        'showModal:Confirm',
        'close:Details',
        'showModal:Details',
      ]);
      expect(getActiveDialog()).toBe(getSheetDialog('details-sheet'));
      expect(getSheetDialog('confirm-sheet')).toHaveAttribute('inert');

      finishSheetTransition(getSheetLayer('confirm-sheet'), 'opacity');
      expect(log.at(-1)).toBe('close:Confirm');
      expect(openDialogs()).toEqual([getSheetDialog('details-sheet')]);
    });
  });
});

describe('focus return when a flow closes without its scrim or unmounts', () => {
  function NonModalFlow() {
    const [step, setStep] = useState<string | null>(null);
    return (
      <>
        <button type="button" onClick={() => setStep('filters')}>
          Filters
        </button>
        <BottomSheetSwitcher
          activeSheet={step}
          onActiveSheetChange={setStep}
          hasScrim={false}>
          <BottomSheet
            sheetId="filters"
            label="Filters"
            data-testid="filters-sheet">
            <button type="button" onClick={() => setStep(null)}>
              Done
            </button>
          </BottomSheet>
        </BottomSheetSwitcher>
      </>
    );
  }

  it('returns focus to the opener when a flow without the scrim closes with focus inside', () => {
    render(<NonModalFlow />);
    const opener = screen.getByRole('button', {name: 'Filters'});
    act(() => opener.focus());
    fireEvent.click(opener);
    const done = screen.getByRole('button', {name: 'Done'});
    act(() => done.focus());
    fireEvent.click(done);
    finishSheetTransition(getSheetLayer('filters-sheet'), 'transform');
    expect(opener).toHaveFocus();
  });

  it('leaves focus where it is when a flow without the scrim closes with focus outside', () => {
    render(
      <>
        <NonModalFlow />
        <button type="button">Elsewhere</button>
      </>,
    );
    const opener = screen.getByRole('button', {name: 'Filters'});
    act(() => opener.focus());
    fireEvent.click(opener);
    const elsewhere = screen.getByRole('button', {name: 'Elsewhere'});
    act(() => elsewhere.focus());
    fireEvent.click(screen.getByRole('button', {name: 'Done', hidden: true}));
    finishSheetTransition(getSheetLayer('filters-sheet'), 'transform');
    expect(elsewhere).toHaveFocus();
  });

  function MountedFlow({hasScrim}: {hasScrim: boolean}) {
    const [step, setStep] = useState<string | null>(null);
    return (
      <>
        <button type="button" onClick={() => setStep('filters')}>
          Filters
        </button>
        <button type="button" onClick={() => setStep(null)}>
          Close filters
        </button>
        {step !== null && (
          <BottomSheetSwitcher
            activeSheet={step}
            onActiveSheetChange={setStep}
            hasScrim={hasScrim}>
            <BottomSheet sheetId="filters" label="Filters">
              <button type="button">Inside</button>
            </BottomSheet>
          </BottomSheetSwitcher>
        )}
      </>
    );
  }

  it.each([
    ['with the scrim', true],
    ['without the scrim', false],
  ])(
    'returns focus to the opener when the switcher unmounts while a sheet is open, %s',
    async (_name, hasScrim) => {
      render(<MountedFlow hasScrim={hasScrim} />);
      const opener = screen.getByRole('button', {name: 'Filters'});
      act(() => opener.focus());
      fireEvent.click(opener);
      act(() =>
        screen.getByRole('button', {name: 'Inside', hidden: true}).focus(),
      );
      // The page behind a modal sheet is inert, so the close comes from code.
      act(() => {
        screen
          .getByRole('button', {name: 'Close filters', hidden: true})
          .click();
      });
      // The repair runs once the commit has finished.
      await act(async () => {});
      expect(opener).toHaveFocus();
    },
  );
});
