// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTouchTrigger.ts
 * @input Touch trigger mode, layer open state, trigger ref, show/hide callbacks
 * @output Exports useTouchTrigger hook, isActionTrigger, LayerTouchTrigger type,
 *   tapLandsOnDisabledControl and useTapStop (internal:
 *   not re-exported from index). Also useTouchTriggerInternal, with the
 *   outside dismissal's arm for useTooltip's hold (Core-internal).
 * @position Layer hook; shared touch behavior for useTooltip and useHoverCard
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Layer/index.ts
 * - /packages/core/src/hooks/useClickableContainer.ts (innermostInteractive)
 *
 * Hover is the one trigger a touch screen cannot express. A tap synthesizes
 * `mouseenter`, so an untreated hover layer either opens on every tap and
 * lingers with nothing to close it, or swallows the tap the user aimed at the
 * control underneath.
 *
 * What the trigger DOES decides which of those the tap deserves. A trigger
 * that performs an action — a button, a link, a form control — keeps its tap:
 * the layer stays shut, because the tap already has somewhere to go and a hint
 * about a control the user just operated is noise. A trigger that performs no
 * action — an info icon, an abbreviation, a truncated label — has nothing to
 * lose, so the tap opens the layer and the next tap outside dismisses it. That
 * is `auto`; `tap` and `none` state the choice outright, which is what an
 * icon-button whose only job is to reveal the layer needs. An `aria-disabled`
 * control performs no action: a tap that lands in one, or on a label for a
 * disabled control, opens the layer, so its reason has a touch path. (A
 * natively `disabled` control receives no click at all.)
 *
 * A touch decides nothing until it is a tap. A finger landing on the trigger
 * may be starting a scroll, a pinch or a long press, and only the browser
 * knows which once the finger moves or lifts. Its `click` is that verdict (on
 * iOS it comes from UIKit's own tap recognizer), so the press only records
 * itself and the tap's `click` opens or closes the layer; a press the browser
 * takes for scrolling ends in `pointercancel` and never gets there. That is
 * how a UIKit tap behaves: it recognizes when the finger lifts and fails once
 * the scroll view claims the touch. The tap outside that closes a tap-opened
 * layer counts when the finger lifts too, or when a scroll takes the touch,
 * which is when UIKit dismisses a popover.
 */

import {
  useCallback,
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {
  TOUCH_POINTER_TYPES,
  afterGestureClick,
  afterNextBrowserClick,
  currentGesture,
  currentGestureHasClicked,
  listenForGestures,
  useTapRecognizer,
} from './gestureCounter';
import {noteOutsideDismissal} from './outsidePress';
import {
  innermostInteractive,
  matchesInteractiveSelectors,
} from '../hooks/useClickableContainer';
import {isDisabledControl} from '../utils/pressDisabled';
import {isElement, isHTMLElement} from '../utils/nodeType';
import {findTextEntryControl} from '../keyboard/keyboardHeight';
import {
  isTextEntrySincePointer,
  useInteractionModalityTrackingFor,
} from '../utils/interactionModality';
import {getLastPointerType, subscribeInput} from '../utils/inputStream';

/**
 * How a hover layer behaves on a touch pointer.
 *
 * - `auto`: tap-to-open, unless the trigger performs an action of its own
 * - `tap`: always tap-to-open, even on a trigger that performs an action
 * - `none`: never open on touch
 */
export type LayerTouchTrigger = 'auto' | 'tap' | 'none';

export function useTapStop(event: 'click'): {
  onPointerDown: (event: ReactPointerEvent<Element>) => void;
  onClick: (event: ReactMouseEvent<Element>) => void;
};
export function useTapStop(event: 'mousedown'): {
  onPointerDown: (event: ReactPointerEvent<Element>) => void;
  onMouseDown: (event: ReactMouseEvent<Element>) => void;
};
export function useTapStop(event: 'click' | 'mousedown') {
  const pressIsTapRef = useRef(false);
  const onPointerDown = (pointer: ReactPointerEvent<Element>) => {
    pressIsTapRef.current = TOUCH_POINTER_TYPES.has(pointer.pointerType);
  };
  const cancel = (mouse: ReactMouseEvent<Element>) => {
    if (pressIsTapRef.current) {
      mouse.preventDefault();
    }
    pressIsTapRef.current = false;
  };
  return event === 'click'
    ? {onPointerDown, onClick: cancel}
    : {onPointerDown, onMouseDown: cancel};
}

/**
 * ARIA roles that make an element do something when activated. An explicit
 * role wins over the tag: `<button role="presentation">` is scenery, and a
 * `<span role="button">` is a real control.
 */
const ACTION_ROLES = new Set([
  'button',
  'checkbox',
  'combobox',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'searchbox',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'textbox',
]);

/**
 * Whether activating this element does something other than reveal the layer.
 *
 * Deliberately narrower than "focusable": the wrapper a text-only Tooltip
 * renders carries `tabindex=0` so keyboard users can reach the hint, and it
 * still performs no action.
 *
 * True only decides that the layer stays shut — the tap itself is never
 * swallowed. Nothing here calls `preventDefault` or `stopPropagation`, so an
 * inert trigger that happens to carry its own `onClick` (a `<div onClick>`
 * with no role) gets both: the layer opens and the handler runs.
 */
export function isActionTrigger(element: HTMLElement): boolean {
  // A disabled control performs no action: its tap is free to open the layer
  // that explains why it is disabled.
  if (isDisabledControl(element)) {
    return false;
  }
  const role = element.getAttribute('role');
  if (role != null && role !== '') {
    return ACTION_ROLES.has(role);
  }

  switch (element.tagName) {
    case 'LABEL': {
      // A label acts by operating its control, so a label for a disabled one
      // performs none.
      const control = (element as HTMLLabelElement).control;
      return control == null || !isDisabledControl(control);
    }
    case 'BUTTON':
    case 'INPUT':
    case 'SELECT':
    case 'SUMMARY':
    case 'TEXTAREA':
      return true;
    case 'A':
    case 'AREA':
      return element.hasAttribute('href');
    default:
      return isEditable(element);
  }
}

/**
 * Whether this element takes a tap itself, as a disabled control does: an
 * `aria-disabled` (or `:disabled`) control, or a label for one.
 */
function isDisabledTarget(element: Element): boolean {
  if (isDisabledControl(element)) {
    return true;
  }
  if (element.tagName === 'LABEL') {
    const control = (element as HTMLLabelElement).control;
    return control != null && isDisabledControl(control);
  }
  return false;
}

/**
 * Whether a tap landed in a disabled control: walking out from the tapped
 * element on the clickable containers' own walk (`innermostInteractive`),
 * with labels counted, the innermost interactive element is an
 * `aria-disabled` control or a label for a disabled control. That element
 * takes the tap: the layer opens with its reason, and nothing activates.
 * Every other tap is left to the trigger (`isActionTrigger`).
 */
export function tapLandsOnDisabledControl(tapped: Element): boolean {
  const innermost = innermostInteractive(
    tapped,
    null,
    element =>
      matchesInteractiveSelectors(element) ||
      element.tagName === 'LABEL' ||
      isDisabledControl(element),
  );
  return innermost != null && isDisabledTarget(innermost);
}

/**
 * Whether typing into this element edits it. Reads the attribute as well as
 * the property: jsdom does not implement `isContentEditable`, and an editor
 * that is an action in the browser must not be inert under test.
 */
function isEditable(element: HTMLElement): boolean {
  if (element.isContentEditable === true) {
    return true;
  }
  const attribute = element.getAttribute('contenteditable');
  return attribute != null && attribute !== 'false';
}

export interface UseTouchTriggerOptions {
  /** How the layer should behave on a touch pointer. */
  touchTrigger: LayerTouchTrigger;

  /** Whether the layer's triggers are live at all. */
  isEnabled: boolean;

  /**
   * Whether the consumer controls visibility. A controlled layer is never
   * toggled by a tap — its visibility is the consumer's to own.
   */
  isControlled: boolean;

  /** Whether the layer is currently open. */
  isOpen: boolean;

  /** Element id of the layer surface, so taps inside it count as inside. */
  layerId: string;

  /** The trigger element the layer is anchored to. */
  triggerRef: RefObject<HTMLElement | null>;

  /** Open the layer immediately, with no hover delay. */
  show: () => void;

  /** Close the layer immediately. */
  hide: () => void;
}

export interface UseTouchTriggerReturn {
  /**
   * Whether the pointer in play on this trigger has no hover of its own: a
   * finger, or a pen that has landed. A hovering pen reads as false, because
   * it hovers.
   */
  isTouchPointerRef: RefObject<boolean>;

  /**
   * Whether the interaction in flight is a touch one. Unlike the raw ref this
   * goes false again as soon as the user navigates with the keyboard, so
   * focus-driven triggers stay available after a tap. Typing into a
   * text-entry field after the tap, as on an on-screen keyboard, keeps it
   * true.
   */
  isTouchInteraction: () => boolean;

  /**
   * Attach to the trigger: records pointer type ahead of synthesized hover.
   * Arrival alone only marks a finger — a pen hovers, so it is left to the
   * hover path until it presses.
   */
  handlePointerEnter: (event: PointerEvent) => void;

  /**
   * Attach to the trigger. Returns true when the press was a touch one and
   * this hook has dealt with it, meaning the caller's own pointer-down
   * behavior must not also run. A touch press opens or closes nothing by
   * itself: the hook waits for that press's tap (the `click` the browser
   * fires when the finger lifts without scrolling) on the same element.
   */
  handlePointerDown: (event: PointerEvent) => boolean;

  /** Forget a tap-open. Call from every other close path (Escape, controlled). */
  clearTapOpen: () => void;
}

/**
 * useTouchTrigger's return plus the outside dismissal's arm, for useTooltip's
 * hold behind show() and hide(). Not exported from the Layer entry point.
 *
 * @internal
 */
export interface UseTouchTriggerInternalReturn extends UseTouchTriggerReturn {
  /**
   * Arms the outside dismissal a tap-open gets: a press that lifts outside
   * the trigger and the layer, or a scroll that starts there, hides it. A
   * hold arms it too.
   */
  armOutsideDismiss: () => void;
  /**
   * Answers a tap the trigger completed before the layer mounted, by the same
   * rules as a tap it sees, and arms the outside dismissal when it opens.
   */
  answerTap: (tapEvent: Event | null) => void;
  /**
   * Whether a mouse arrival on the trigger comes from a finger. The
   * trigger's own finger counts, and so does a last document pointer that
   * was a finger. Until the stream hears a pointer after this trigger
   * attaches, a device with no pointer that can hover counts. Gate
   * hover-opening on it. A leave keeps
   * the trigger's own check, so a mouse-opened layer still closes.
   */
  isTouchHover: () => boolean;
  /**
   * Call on the trigger's mouse arrival; returns `isTouchHover()`. A finger's
   * arrival on a trigger with no pointer of its own makes the focus that tap
   * gives it touch in `isTouchInteraction()`.
   */
  handleMouseArrival: () => boolean;
  /** Call on the trigger's mouse departure: the tap that arrived has ended. */
  handleMouseDeparture: () => void;
  /**
   * Call on the trigger's `pointerenter`, after `handlePointerEnter`. Returns
   * true for a mouse or pen whose entry the gate took as a finger's: the
   * browser counts that pointer inside the trigger already, so no new
   * `mouseenter` comes, and the caller starts its hover path here.
   */
  takeAbsorbedEntry: (event: PointerEvent) => boolean;
  /**
   * Call from the trigger's ref callback each time it sets or clears the
   * trigger. It holds the input stream's pointer events for
   * `isTouchHover()` while a trigger is attached, and releases them when
   * none is.
   */
  syncPointerStream: () => void;
}

/**
 * Touch behavior shared by the hover layers.
 *
 * @example
 * ```
 * const touch = useTouchTrigger({
 *   touchTrigger,
 *   isEnabled,
 *   isControlled: isOpen !== undefined,
 *   isOpen: layer.isOpen,
 *   layerId: layer.id,
 *   triggerRef,
 *   show: showNow,
 *   hide: hideNow,
 * });
 * ```
 */
export function useTouchTrigger(
  options: UseTouchTriggerOptions,
): UseTouchTriggerReturn {
  const touch = useTouchTriggerInternal(options);
  return {
    isTouchPointerRef: touch.isTouchPointerRef,
    isTouchInteraction: touch.isTouchInteraction,
    handlePointerEnter: touch.handlePointerEnter,
    handlePointerDown: touch.handlePointerDown,
    clearTapOpen: touch.clearTapOpen,
  };
}

function windowOf(trigger: Element | null): Window | null {
  return (
    trigger?.ownerDocument.defaultView ??
    (typeof window === 'undefined' ? null : window)
  );
}

/**
 * The last pointer type the shared input stream heard in the trigger's
 * window. A mouse or pen sends `pointerover` before its `mouseover`. A tap's
 * compatibility mouse events have no pointer of their own.
 */
function lastPointerTypeAt(trigger: Element | null): string | null {
  const view = windowOf(trigger);
  return view == null ? null : getLastPointerType(view);
}

/**
 * How long a finger's arrival lasts when no click ends its tap. iOS WebKit
 * can wait for page changes after a tap's compatibility mouseover before it
 * sends the rest of the tap's mouse events.
 */
const FINGER_ARRIVAL_MS = 1000;

/**
 * Whether the trigger's device has no pointer that can hover, as on a phone:
 * every mouse event there is a tap's compatibility event.
 */
function hasNoHoverPointer(trigger: Element | null): boolean {
  const view = trigger?.ownerDocument.defaultView;
  return view?.matchMedia?.('(any-hover: none)').matches === true;
}

/**
 * useTouchTrigger, plus the outside dismissal's arm that useTooltip's hold
 * uses to close on a press or scroll outside.
 *
 * @internal
 */
export function useTouchTriggerInternal(
  options: UseTouchTriggerOptions,
  /**
   * Called when a press that the outside dismissal watches ends with its
   * pointer lifted inside the layer: the layer stays open, and useTooltip
   * ends a hold that the press started.
   */
  onReleaseInLayer?: () => void,
  /**
   * Whether a tap on a text-entry control inside the trigger only focuses
   * that control, so no tooltip covers text the person starts to type. Only
   * useTooltip passes it.
   */
  isTextEntryTapIgnored = false,
): UseTouchTriggerInternalReturn {
  const {
    touchTrigger,
    isEnabled,
    isControlled,
    isOpen,
    layerId,
    triggerRef,
    show,
    hide,
  } = options;

  const isTouchPointerRef = useRef(false);

  // The committed values for the document listener, which outlives the render
  // that armed it.
  const hideRef = useCommittedRef(hide);
  const layerIdRef = useCommittedRef(layerId);
  const onReleaseInLayerRef = useCommittedRef(onReleaseInLayer);

  // Whether a tap is what opened the layer. Only a tap-open owes the user an
  // outside-tap dismissal: a hover-opened layer already closes on
  // pointer-leave, and a controlled one is not ours to close.
  const isTapOpenRef = useRef(false);
  const outsideListenerRef = useRef<((event: PointerEvent) => void) | null>(
    null,
  );
  // The documents the outside dismissal listens on: the page's, and the
  // trigger's own when it renders in another document, such as an iframe.
  const outsideDocumentsRef = useRef<Document[]>([]);
  const tapRecognizer = useTapRecognizer();

  useInteractionModalityTrackingFor(triggerRef);

  const disarmOutsideDismiss = useCallback(() => {
    isTapOpenRef.current = false;
    const listener = outsideListenerRef.current;
    if (listener == null) {
      return;
    }
    outsideListenerRef.current = null;
    for (const doc of outsideDocumentsRef.current) {
      doc.removeEventListener('pointerup', listener, true);
      doc.removeEventListener('pointercancel', listener, true);
    }
    outsideDocumentsRef.current = [];
  }, []);

  // Capture phase, so a trigger that stops propagation cannot strand an open
  // layer. It is armed by the opening tap's `click`, after that tap's own
  // `pointerup`, so the listener never sees the tap that opened the layer.
  // A tap outside counts when it lifts (`pointerup`); a scroll or pinch that
  // starts outside counts as soon as the browser takes it (`pointercancel`).
  const armOutsideDismiss = useCallback(() => {
    isTapOpenRef.current = true;
    if (outsideListenerRef.current != null) {
      return;
    }

    const own = triggerRef.current?.ownerDocument ?? document;
    const docs = own === document ? [document] : [document, own];
    const handleOutsidePointerEnd = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target != null) {
        // A tap on the trigger is the trigger's to toggle. A scroll that
        // starts there is a scroll outside the layer, and it does close it.
        if (
          event.type === 'pointerup' &&
          triggerRef.current?.contains(target) === true
        ) {
          return;
        }
        // Hover card content is interactive; a tap inside it is not a dismiss.
        if (
          docs.some(
            doc =>
              doc.getElementById(layerIdRef.current)?.contains(target) === true,
          )
        ) {
          if (event.type === 'pointerup') {
            onReleaseInLayerRef.current?.();
          }
          return;
        }
      }
      disarmOutsideDismiss();
      if (target != null) {
        noteOutsideDismissal(target.ownerDocument ?? document);
      }
      hideRef.current();
    };

    outsideListenerRef.current = handleOutsidePointerEnd;
    outsideDocumentsRef.current = docs;
    for (const doc of docs) {
      doc.addEventListener('pointerup', handleOutsidePointerEnd, true);
      doc.addEventListener('pointercancel', handleOutsidePointerEnd, true);
    }
  }, [
    triggerRef,
    disarmOutsideDismiss,
    hideRef,
    layerIdRef,
    onReleaseInLayerRef,
  ]);

  // Releases the outside-dismiss listener on unmount.
  useEffect(() => disarmOutsideDismiss, [disarmOutsideDismiss]);

  // A finger's compatibility arrival on a trigger that saw no pointer of its
  // own: a tap moved the trigger under the finger. It lasts for that tap's
  // gesture: until one task after the tap's click, or FINGER_ARRIVAL_MS
  // without a click. A new gesture (a press or a key), the trigger's own
  // pointer and its mouse departure end it sooner.
  const fingerArrivalRef = useRef<{
    gesture: number;
    view: Window;
    timer: number;
    cancelClick: () => void;
  } | null>(null);
  const endFingerArrival = useCallback(() => {
    const arrival = fingerArrivalRef.current;
    fingerArrivalRef.current = null;
    if (arrival != null) {
      arrival.view.clearTimeout(arrival.timer);
      arrival.cancelClick();
    }
  }, []);

  // While a hover trigger is attached, the shared input stream hears
  // `pointerover` in the trigger's window, so it knows the last pointer's type.
  // The gesture counter also counts that window's presses and keys. A trigger
  // that moves to another window subscribes there.
  const pointerStreamRef = useRef<{
    view: Window;
    release: () => void;
  } | null>(null);
  // Whether the stream heard a pointer since this trigger subscribed. A type
  // heard before that can be stale: a stylus put down, or a mouse since
  // detached.
  const hasHeardPointerRef = useRef(false);
  const syncPointerStream = useCallback(() => {
    const trigger = triggerRef.current;
    const view = trigger == null ? null : windowOf(trigger);
    const held = pointerStreamRef.current;
    if (held?.view === view) {
      return;
    }
    held?.release();
    pointerStreamRef.current = null;
    hasHeardPointerRef.current = false;
    endFingerArrival();
    if (view == null) {
      return;
    }
    listenForGestures(trigger?.ownerDocument);
    pointerStreamRef.current = {
      view,
      release: subscribeInput(view, 'pointerover', () => {
        hasHeardPointerRef.current = true;
      }),
    };
  }, [triggerRef, endFingerArrival]);

  // Whether the trigger's focus comes from a finger. A finger's arrival
  // decides alone while it lasts, because the modality store can miss the
  // press of a tap that mounts the trigger. Otherwise the trigger's own last
  // pointer decides. A navigation key ends that until the next pointer press.
  const isTouchInteraction = useCallback(
    () =>
      fingerArrivalRef.current?.gesture === currentGesture() ||
      (isTouchPointerRef.current &&
        isTextEntrySincePointer(triggerRef.current)),
    [triggerRef],
  );

  const isTouchHover = useCallback(() => {
    if (isTouchPointerRef.current) {
      return true;
    }
    const trigger = triggerRef.current;
    // A pointer heard since this trigger subscribed decides. Until then, a
    // device with no pointer that can hover sends only a tap's compatibility
    // events, whatever type the page heard before.
    return (
      lastPointerTypeAt(trigger) === 'touch' ||
      (!hasHeardPointerRef.current && hasNoHoverPointer(trigger))
    );
  }, [triggerRef]);

  // Whether the gate took the trigger's mouse entry as a finger's, until its
  // mouse departure. A mouse that rests on the trigger after the tap sends no
  // new `mouseenter`.
  const isEntryAbsorbedRef = useRef(false);

  const handleMouseArrival = useCallback(() => {
    const isFinger = isTouchHover();
    isEntryAbsorbedRef.current = isFinger;
    const view = windowOf(triggerRef.current);
    endFingerArrival();
    if (isFinger && !isTouchPointerRef.current && view != null) {
      fingerArrivalRef.current = {
        gesture: currentGesture(),
        view,
        timer: view.setTimeout(endFingerArrival, FINGER_ARRIVAL_MS),
        cancelClick: currentGestureHasClicked()
          ? afterNextBrowserClick(view, endFingerArrival)
          : afterGestureClick(endFingerArrival),
      };
    }
    return isFinger;
  }, [isTouchHover, triggerRef, endFingerArrival]);

  const handleMouseDeparture = useCallback(() => {
    isEntryAbsorbedRef.current = false;
    endFingerArrival();
  }, [endFingerArrival]);

  const takeAbsorbedEntry = useCallback((event: PointerEvent) => {
    if (!isEntryAbsorbedRef.current || event.pointerType === 'touch') {
      return false;
    }
    isEntryAbsorbedRef.current = false;
    return true;
  }, []);

  const handlePointerEnter = useCallback(
    (event: PointerEvent) => {
      // Only a finger is hoverless on arrival. A pen in detection range hovers
      // like a mouse, and treating its arrival as touch would bail out of the
      // hover path and leave a stylus user with no tooltip at all. A pen that
      // presses is a tap, and `handlePointerDown` still reads it as one.
      isTouchPointerRef.current = event.pointerType === 'touch';
      endFingerArrival();
    },
    [endFingerArrival],
  );

  // A tap's `click` runs this after a commit. It reads that commit's props
  // through `answerTapRef`.
  const respondToTap = (tapEvent: Event | null) => {
    const trigger = triggerRef.current;
    const tapped = isElement(tapEvent?.target) ? tapEvent.target : null;
    // A disabled field keeps its reason's tap, and a trigger that is itself
    // a field keeps its own tap.
    if (isTextEntryTapIgnored && tapped != null && isHTMLElement(trigger)) {
      const field = findTextEntryControl(tapped, trigger);
      if (
        field != null &&
        field !== trigger &&
        !tapLandsOnDisabledControl(tapped)
      ) {
        return;
      }
    }
    // A tap that landed in a disabled control is that control's: its reason
    // opens. Every other tap is the trigger's to decide.
    const mode =
      touchTrigger === 'auto'
        ? tapped != null && tapLandsOnDisabledControl(tapped)
          ? 'tap'
          : trigger != null && isActionTrigger(trigger)
            ? 'none'
            : 'tap'
        : touchTrigger;

    if (mode === 'none' || !isEnabled) {
      // A layer left open by an earlier tap must not survive the next one.
      disarmOutsideDismiss();
      hide();
      return;
    }

    // A lazily mounted layer reports `isOpen` a tick after `show()`, so the
    // tap's own bookkeeping is what makes the second tap a close.
    if (isOpen || isTapOpenRef.current) {
      disarmOutsideDismiss();
      hide();
      return;
    }

    armOutsideDismiss();
    show();
  };
  const answerTapRef = useCommittedRef(respondToTap);

  const handlePointerDown = useCallback(
    (event: PointerEvent): boolean => {
      const isTouch = TOUCH_POINTER_TYPES.has(event.pointerType);
      isTouchPointerRef.current = isTouch;
      endFingerArrival();
      if (!isTouch || isControlled) {
        tapRecognizer.forget();
        return false;
      }
      const trigger =
        event.currentTarget instanceof Element
          ? event.currentTarget
          : triggerRef.current;
      tapRecognizer.press(event, trigger, tapEvent =>
        answerTapRef.current(tapEvent),
      );
      return true;
    },
    [isControlled, triggerRef, tapRecognizer, answerTapRef, endFingerArrival],
  );

  // A layer closed by any other path (Escape, a consumer, the browser) leaves
  // no tap-open to dismiss. Only a true open→closed transition counts: a
  // lazily mounted layer still reports `false` for a tick after the tap asked
  // it to open, and reading that as a close would disarm the dismissal the
  // tap-open just armed.
  const wasOpenRef = useRef(isOpen);
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      disarmOutsideDismiss();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, disarmOutsideDismiss]);

  const answerTap = useCallback(
    (tapEvent: Event | null) => answerTapRef.current(tapEvent),
    [answerTapRef],
  );

  return {
    isTouchPointerRef,
    isTouchInteraction,
    handlePointerEnter,
    handlePointerDown,
    clearTapOpen: disarmOutsideDismiss,
    armOutsideDismiss,
    answerTap,
    isTouchHover,
    handleMouseArrival,
    handleMouseDeparture,
    takeAbsorbedEntry,
    syncPointerStream,
  };
}
