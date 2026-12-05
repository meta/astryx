// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file useMonthYearToggle.ts
 * @input Whether the sheet is open and the month/year wheels show, whether a
 *   finger drives the sheet, the two panels the toggle cross-fades, the
 *   element that holds them, and the actions that leave with each
 * @output Exports `useMonthYearToggle`: which panel is `inert`, whether the
 *   cross-fade runs, whether the hidden wheels are warm, and the title's ref.
 *   It also returns `toggle`, which the title and Done call. The fade's
 *   shield is the layer runtime's input hold, and the focus hand-off is
 *   focusReturn's
 * @position Internal hook of TouchDateField.tsx and TouchDateTimeField.tsx
 *
 * SYNC: When modified, update useMonthYearToggle.test.tsx and
 * MonthYearToggle.interaction.browser.spec.ts.
 */

import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import {FOCUSABLE_SELECTOR} from '../hooks/focusableSelector';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {holdInput} from '../Layer/inputHold';
import {
  isFocusLost,
  moveFocusLeftBehind,
  noteFocusWithin,
  type FocusWithin,
} from '../utils/focusReturn';
import {
  playReducedMotionDip,
  reducedMotionFade,
  type ReducedMotionDip,
} from '../motion/reducedMotion';

/** A month grid's tab stop: one day in each pane that has one. */
const TAB_STOP = '[tabindex="0"]';

/**
 * Frames the hand-off tries for before it gives up: about half a second,
 * longer than the toggle's fade.
 */
const FOCUS_FRAMES = 30;

/**
 * The properties that carry a panel's exit. The layer on top fades its
 * `opacity`. The layer beneath holds `visibility` as long, then takes `hidden`.
 */
const EXIT_PROPERTIES = new Set(['opacity', 'visibility']);

/**
 * The tab stop of the month in view. The mouse calendar gives every mounted
 * month a tab stop, and the months beside the shown one sit outside the
 * panel's box.
 */
function shownTabStop(panel: HTMLElement): HTMLElement | null {
  const box = panel.getBoundingClientRect();
  const stops = panel.querySelectorAll<HTMLElement>(TAB_STOP);
  for (const stop of stops) {
    const rect = stop.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
      return stop;
    }
  }
  return stops[0] ?? null;
}

/** Whether a transition of `property` runs on the element itself. */
function isRunning(element: Element, property: string): boolean {
  if (typeof element.getAnimations !== 'function') {
    return false;
  }
  return element
    .getAnimations()
    .some(
      animation =>
        animation.playState === 'running' &&
        (animation as {transitionProperty?: string}).transitionProperty ===
          property,
    );
}

/** Whether the panel's own exit transition is running. */
function isExiting(element: Element): boolean {
  if (typeof element.getAnimations !== 'function') {
    return false;
  }
  return element
    .getAnimations()
    .some(animation =>
      EXIT_PROPERTIES.has(
        (animation as {transitionProperty?: string}).transitionProperty ?? '',
      ),
    );
}

/**
 * How long the sheet's present motion (`springs.sheetPresent`) takes to
 * settle, in milliseconds. A constant, not a table read, so the pickers ship
 * none of the springs table's other rows. A test holds it to the spring.
 */
const SHEET_SETTLE_MS = 506;

/** The longest an idle callback may wait before the wheels warm anyway. */
const IDLE_TIMEOUT_MS = 300;

/**
 * True once the open sheet has settled and the main thread has gone idle;
 * false while it is closed. The caller then shows the hidden wheels at
 * opacity 0, still inert, so the toggle's commit does not flip their
 * `visibility`.
 *
 * `visibility` is inherited, so showing the wheels restyles every row, and
 * WebKit builds a layer for each. Done in the toggle's commit, that work
 * delays the fade's first frames.
 */
function useWheelsWarmUp(isSheetOpen: boolean): boolean {
  const [isWarm, setIsWarm] = useState(false);
  // A closed sheet cools the wheels during render, so the next opening waits
  // for its own settle.
  if (!isSheetOpen && isWarm) {
    setIsWarm(false);
  }
  // Synchronizes with the browser's clock and idle time. The wheels warm after
  // the sheet's present motion settles and the main thread goes idle. Closing
  // the sheet cancels both.
  useEffect(() => {
    if (!isSheetOpen) {
      return undefined;
    }
    let idle: number | null = null;
    const warm = () => {
      setIsWarm(true);
    };
    const timer = window.setTimeout(() => {
      idle =
        typeof window.requestIdleCallback === 'function'
          ? window.requestIdleCallback(warm, {timeout: IDLE_TIMEOUT_MS})
          : window.setTimeout(warm, 0);
    }, SHEET_SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
      if (idle != null) {
        if (typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idle);
        } else {
          window.clearTimeout(idle);
        }
      }
    };
  }, [isSheetOpen]);
  return isSheetOpen && isWarm;
}

interface MonthYearToggleOptions {
  /** Whether the month/year wheels show. */
  isWheelOpen: boolean;
  /** Sets it. `toggle` calls it after the focus hand-off and the dip. */
  setIsWheelOpen: (isOpen: boolean) => void;
  /**
   * Whether a finger drives the sheet. Under a finger the panels swap `inert`
   * when the fade ends. With a mouse they swap it with the toggle, so a click
   * right after it lands.
   */
  isTouch: boolean;
  /**
   * Whether the sheet is open. Under a finger the hidden wheels warm up once
   * it has settled.
   */
  isSheetOpen: boolean;
  calendarRef: RefObject<HTMLElement | null>;
  wheelsRef: RefObject<HTMLElement | null>;
  /** The element that holds both panels: the fade's shield covers it. */
  stackRef: RefObject<HTMLElement | null>;
  /**
   * The actions outside the panels that leave with the calendar or with the
   * wheels, such as Done. Focus on one moves into the incoming panel, as
   * focus inside the outgoing panel does.
   */
  calendarActionsRef?: RefObject<HTMLElement | null>;
  wheelsActionsRef?: RefObject<HTMLElement | null>;
}

/**
 * The month/year toggle of the touch date fields' calendar sheet.
 *
 * `inert` is inherited, so flipping it restyles a panel's whole subtree.
 * Under a finger both flips wait for the cross-fade to end, when nothing on
 * screen moves. Meanwhile the caller's `aria-hidden` keeps assistive
 * technology out of the outgoing panel. An input hold on the panels' stack
 * (`holdInput`, `'surface'`) keeps touches off both, as a UIKit view
 * animation does. A second toggle mid-fade turns the fade around, and the
 * hold stays until it ends. `toggle` moves focus inside the outgoing panel,
 * or on an action that leaves with it, into the incoming one in the toggle's
 * commit.
 *
 * Under Reduced Motion on a touch screen the title's chevron does not turn.
 * It dips instead (playReducedMotionDip), and the turn lands at the dip's
 * middle.
 *
 * Under a finger the hidden wheels warm up once the open sheet settles. The
 * caller then shows them at opacity 0 (`isWheelsWarm`).
 *
 * @example
 * ```
 * const {isCalendarInert, isWheelsInert, isFading, isWheelsWarm, titleRef, toggle} =
 *   useMonthYearToggle({isWheelOpen, setIsWheelOpen, isTouch, isSheetOpen, calendarRef, wheelsRef, stackRef});
 * <button ref={titleRef} onClick={() => toggle(!isWheelOpen)} />
 * ```
 */
export function useMonthYearToggle({
  isWheelOpen,
  setIsWheelOpen,
  isTouch,
  isSheetOpen,
  calendarRef,
  wheelsRef,
  stackRef,
  calendarActionsRef,
  wheelsActionsRef,
}: MonthYearToggleOptions): {
  isCalendarInert: boolean;
  isWheelsInert: boolean;
  /**
   * True while the cross-fade runs under a finger. The input hold covers the
   * panels' stack, and the caller keeps its actions inert.
   */
  isFading: boolean;
  /**
   * True once the open sheet has settled under a finger. The caller shows the
   * hidden wheels at opacity 0, still inert.
   */
  isWheelsWarm: boolean;
  /** A callback ref for the title button: the chevron's dip finds its icon. */
  titleRef: (element: Element | null) => void;
  /** Opens (`true`) or closes the wheels. The title and Done call it. */
  toggle: (next: boolean) => void;
} {
  const isWheelsWarm = useWheelsWarmUp(isSheetOpen && isTouch);
  // `settled`: the toggle state whose exit has ended. `focusedFor`: the
  // toggle state whose incoming panel took focus, and so is live early.
  // `shown`: the toggle state of the last render. `isTurning`: a toggle back
  // to `settled` turned a running fade around, and that fade still runs.
  const [fade, setFade] = useState<{
    settled: boolean;
    focusedFor: boolean | null;
    shown: boolean;
    isTurning: boolean;
  }>({
    settled: isWheelOpen,
    focusedFor: null,
    shown: isWheelOpen,
    isTurning: false,
  });
  const {settled, focusedFor, isTurning} = fade;
  // Both follow `isWheelOpen` during render, React's pattern for state that
  // tracks a prop. With a mouse the panels swap `inert` with the toggle, so
  // the toggle costs one commit. Under a finger, a toggle back to `settled`
  // turns a running fade around. The shield then stays until the reversed
  // fade ends, and neither panel's `inert` changes.
  if (
    !isTouch &&
    (settled !== isWheelOpen || fade.shown !== isWheelOpen || isTurning)
  ) {
    setFade({
      settled: isWheelOpen,
      focusedFor: null,
      shown: isWheelOpen,
      isTurning: false,
    });
  } else if (isTouch && fade.shown !== isWheelOpen) {
    setFade({
      ...fade,
      shown: isWheelOpen,
      isTurning:
        isTurning || (fade.shown !== settled && isWheelOpen === settled),
    });
  }
  const isFading = settled !== isWheelOpen || isTurning;

  // Synchronizes with the outgoing panel's exit: the swap of `inert` and the
  // input hold's end land on its end. Nothing here reads style in the toggle's
  // commit, which would resolve the fade's start there. The exit's own events
  // end it. Two frames later, a panel with no exit running settles at once.
  useIsomorphicLayoutEffect(() => {
    if (!isFading) {
      return;
    }
    // The fade has ended: the panels swap `inert`, and the shield goes.
    const landed = (current: typeof fade) => ({
      ...current,
      settled: isWheelOpen,
      focusedFor: null,
      isTurning: false,
    });
    const outgoing = (isWheelOpen ? calendarRef : wheelsRef).current;
    if (outgoing == null || typeof outgoing.getAnimations !== 'function') {
      // With no outgoing panel, or no Web Animations, no exit can run.
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- whether an exit can run is known only from the committed panel (its Web Animations support), which render cannot read
      setFade(landed);
      return;
    }
    const incoming = (isWheelOpen ? wheelsRef : calendarRef).current;
    const panels = [outgoing, incoming].filter(
      (panel): panel is HTMLElement => panel != null,
    );
    const stack = stackRef.current;
    const releaseHold =
      stack == null
        ? null
        : holdInput(stack, {until: new Promise(() => {}), scope: 'surface'});
    let frame = 0;
    // One frame after the cross-fade's end, so the restyle lands after its
    // last frame is on screen rather than holding that frame back.
    const settle = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setFade(landed));
    };
    // The cross-fade ends when either panel's own transition ends. The layer
    // beneath may have none: it stays visible, covered. Only a transition
    // that runs after the toggle counts. One already running ends on its own
    // clock.
    const started = new Set<string>();
    const keyOf = (event: Event) => {
      const index = panels.indexOf(event.target as HTMLElement);
      const property = (event as TransitionEvent).propertyName;
      return index >= 0 && EXIT_PROPERTIES.has(property)
        ? `${index}:${property}`
        : null;
    };
    const onRun = (event: Event) => {
      const key = keyOf(event);
      if (key != null) {
        started.add(key);
      }
    };
    // A cancel while an exit transition still runs on the panel is not an
    // end. The property may run again at once, as a replacement. Or the
    // warm-up shows the wheels mid-fade, which cancels only their
    // `visibility`. The transition that still runs ends the fade.
    const isStillExiting = (event: Event) =>
      event.type === 'transitioncancel' &&
      [...EXIT_PROPERTIES].some(property =>
        isRunning(event.target as Element, property),
      );
    const onEnd = (event: Event) => {
      const key = keyOf(event);
      if (key != null && started.has(key) && !isStillExiting(event)) {
        settle();
      }
    };
    for (const panel of panels) {
      panel.addEventListener('transitionrun', onRun);
      panel.addEventListener('transitionend', onEnd);
      panel.addEventListener('transitioncancel', onEnd);
    }
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!panels.some(isExiting)) {
          // No transition runs on either panel (one is not rendered, say).
          setFade(landed);
        }
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      releaseHold?.();
      for (const panel of panels) {
        panel.removeEventListener('transitionrun', onRun);
        panel.removeEventListener('transitionend', onEnd);
        panel.removeEventListener('transitioncancel', onEnd);
      }
    };
  }, [isFading, isWheelOpen, calendarRef, wheelsRef, stackRef]);

  // The incoming panel, and where focus was at the hand-off.
  const pendingFocusRef = useRef<{
    incoming: HTMLElement;
    note: FocusWithin;
  } | null>(null);
  // Focus inside the outgoing panel, or on an action that leaves with it,
  // moves to the incoming panel in the toggle's commit. It never stays in a
  // fading panel or on an action that goes inert.
  const followFocus = useCallback(
    (next: boolean) => {
      const incoming = (next ? wheelsRef : calendarRef).current;
      const note =
        noteFocusWithin((next ? calendarRef : wheelsRef).current) ??
        noteFocusWithin(
          (next ? calendarActionsRef : wheelsActionsRef)?.current,
        );
      if (incoming == null || note == null) {
        return;
      }
      pendingFocusRef.current = {incoming, note};
      // The incoming panel goes live with the toggle: focus cannot land in an
      // inert one.
      setFade(fade => ({...fade, focusedFor: next}));
    },
    [calendarRef, wheelsRef, calendarActionsRef, wheelsActionsRef],
  );
  const focusFrameRef = useRef(0);
  // Synchronizes with the document's focus: the incoming panel takes it once
  // it is live and can take focus. A panel that a `visibility` transition
  // shows takes focus only once that transition starts, so it retries.
  useIsomorphicLayoutEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending == null || pending.incoming.inert) {
      return;
    }
    pendingFocusRef.current = null;
    const {incoming, note} = pending;
    const target =
      shownTabStop(incoming) ??
      incoming.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
      incoming;
    cancelAnimationFrame(focusFrameRef.current);
    let frames = 0;
    const tryFocus = () => {
      frames += 1;
      const hasMoved = moveFocusLeftBehind(note, target, note.container, {
        preventScroll: true,
      });
      // It retries only while focus is still where the hand-off found it, or
      // has fallen to the page. A tap or Tab elsewhere ends the hand-off.
      if (
        !hasMoved &&
        isFocusLost(note.container) &&
        target.isConnected &&
        frames < FOCUS_FRAMES
      ) {
        focusFrameRef.current = requestAnimationFrame(tryFocus);
      }
    };
    tryFocus();
  });
  // Synchronizes with the frame clock: a pending retry ends with the hook.
  useEffect(() => () => cancelAnimationFrame(focusFrameRef.current), []);

  const titleElementRef = useRef<Element | null>(null);
  const dipRef = useRef<ReducedMotionDip | null>(null);
  const dipChevron = useCallback(() => {
    const icon =
      titleElementRef.current?.querySelector<HTMLElement>('.astryx-icon') ??
      null;
    if (icon == null || typeof icon.animate !== 'function') {
      return;
    }
    const fade = reducedMotionFade(icon);
    if (fade == null || fade.duration === 0) {
      return;
    }
    const style = getComputedStyle(icon);
    // A second change within a dip restarts it from the glyph's presented
    // opacity.
    const from = dipRef.current == null ? 1 : Number(style.opacity);
    // The chevron keeps the turn it shows until the dip's middle: an inline
    // transform holds it over the styles of the new state.
    const shown = style.transform;
    dipRef.current?.cancel();
    icon.style.transform = shown;
    dipRef.current = playReducedMotionDip(
      icon,
      fade,
      () => {
        icon.style.transform = '';
      },
      from,
    );
  }, []);
  // Synchronizes with the dip's animation: it does not outlive the title.
  useEffect(() => () => dipRef.current?.cancel(), []);
  // The ref sits on the title button because a registry Icon does not forward
  // one, and the dip finds the icon inside it.
  const titleRef = useCallback((element: Element | null) => {
    titleElementRef.current = element;
  }, []);

  const toggle = useCallback(
    (next: boolean) => {
      followFocus(next);
      dipChevron();
      setIsWheelOpen(next);
    },
    [followFocus, dipChevron, setIsWheelOpen],
  );

  if (!isTouch) {
    return {
      isCalendarInert: isWheelOpen,
      isWheelsInert: !isWheelOpen,
      isFading: false,
      isWheelsWarm,
      titleRef,
      toggle,
    };
  }
  const isIncomingLive = isFading && focusedFor === isWheelOpen;
  return {
    isCalendarInert: isFading
      ? settled && !(isIncomingLive && !isWheelOpen)
      : isWheelOpen,
    isWheelsInert: isFading
      ? !settled && !(isIncomingLive && isWheelOpen)
      : !isWheelOpen,
    isFading,
    isWheelsWarm,
    titleRef,
    toggle,
  };
}
