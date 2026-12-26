// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file touchHitArea.ts
 * @input Whether an element takes taps, the window's input stream and the
 *   geometry of utils/hitArea.ts
 * @output `useTouchHitArea`: at a tap's click, it gives a tap on the band to
 *   a target whose box is under or nearer the finger; `targetUnderFinger`,
 *   that choice, for a group that takes its members' presses
 * @position Core-internal hook for the coarse-only 44 px target, whose band
 *   is CSS (internal/touchHitArea.stylex.ts). It reads layout only at a click
 *   and keeps no module state, so copies of Core share nothing here.
 *   SYNC: internal/touchHitArea.stylex.ts and touchHitArea.test.tsx.
 */

import {useCallback, type RefCallback} from 'react';
import {DISABLED_SELECTOR, distanceTo, INTERACTIVE_SELECTOR} from './hitArea';
import {subscribeInput} from './inputStream';
import {isElement} from './nodeType';
import {containsAlongFlatTree} from './flatTree';
import {isCoarsePointer} from './coarsePointer';
import {isGrownHitInput} from '../privateAttributes/grownHitInput.stylex';
import {closestFieldFrame} from '../privateAttributes/fieldFrame.stylex';

/** How a host's band relates to its content. */
export interface TouchHitAreaOptions {
  /**
   * Whether a press that lands on a descendant is the element's, whatever lies
   * under the finger: on for a host that draws the band on itself, such as a
   * list row with a swipe panel; off for a host whose band is on a descendant,
   * such as Button's content wrapper or Switch's grown input.
   * @default true
   */
  readonly ownsDescendantTouches?: boolean;
}

const NO_OPTIONS: TouchHitAreaOptions = {};

/** For a host whose band is on a descendant. */
export const BAND_ON_DESCENDANT: TouchHitAreaOptions = {
  ownsDescendantTouches: false,
};

/** Whether `candidate` is the host, part of it, or its own label. */
function isOwn(host: Element, candidate: Element): boolean {
  if (
    containsAlongFlatTree(candidate, host) ||
    containsAlongFlatTree(host, candidate)
  ) {
    return true;
  }
  const control = (candidate as HTMLLabelElement).control;
  return control != null && containsAlongFlatTree(host, control);
}

/**
 * The element whose box a target shows. A marked grown hit input, such as
 * Switch's, paints nothing and covers its parent: the person sees the parent.
 */
function shownBy(target: Element): Element {
  return (isGrownHitInput(target) ? target.parentElement : null) ?? target;
}

// An entry that renders as a field. A checkbox, radio, file or submit input
// is not one.
const ENTRY = `:is(textarea, select, [contenteditable="true"], input:not([type]), ${'text search email url tel password number date time datetime-local month week color'
  .split(' ')
  .map(type => `input[type="${type}"]`)
  .join()})`;

/**
 * The element that takes a tap on a marked field box: its entry nearest the
 * finger. A box with no entry, such as a description or a drop zone, takes
 * the tap itself, and its own click forwards it.
 */
function entryOf(frame: Element, x: number, y: number): Element {
  let entry = frame;
  let nearest = Infinity;
  for (const candidate of frame.querySelectorAll(ENTRY)) {
    const distance = distanceTo(candidate.getBoundingClientRect(), x, y);
    if (distance < nearest) {
      entry = candidate;
      nearest = distance;
    }
  }
  return entry;
}

/**
 * Whether a tap can reach `element`. A target that no tap reaches, such as a
 * disabled or inert neighbour, never takes the band's tap, so the band does
 * not swallow a tap in empty space beside it. Opacity does not count: a
 * control drawn at opacity 0, such as a native input over its own drawn box,
 * takes the tap.
 */
function takesTaps(element: Element): boolean {
  if (element.matches(':disabled') || element.closest('[inert]') != null) {
    return false;
  }
  const view = element.ownerDocument.defaultView;
  if (view == null) {
    return true;
  }
  const style = view.getComputedStyle(element);
  if (style.pointerEvents === 'none') {
    return false;
  }
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({checkVisibilityCSS: true});
  }
  // Without `checkVisibility`, its two checks are read from the styles.
  if (style.visibility === 'hidden' || style.visibility === 'collapse') {
    return false;
  }
  for (
    let node = element.parentElement;
    node != null;
    node = node.parentElement
  ) {
    if (
      view.getComputedStyle(node).getPropertyValue('content-visibility') ===
      'hidden'
    ) {
      return false;
    }
  }
  return true;
}

// A disabled control: a disabled group or fieldset is not one.
const DISABLED_CONTROL = `:is(${INTERACTIVE_SELECTOR}):is(${DISABLED_SELECTOR})`;

/**
 * Whether `element` is rendered and shown, read from styles before any box,
 * so a box in skipped content is never read.
 */
function isRendered(element: Element): boolean {
  return (
    element.checkVisibility?.({
      checkVisibilityCSS: true,
      contentVisibilityAuto: true,
    }) ?? true
  );
}

/**
 * Whether the finger is on the visible box of a disabled control in `scope`,
 * the topmost box the browser lists under the finger, that the browser does
 * not hit-test, such as a disabled Link, Item row or Token
 * (`pointer-events: none`). A tap there does nothing without the band, so the
 * band does not take it. Only boxes inside `scope` count, so a covered or
 * clipped control does not. It follows the host's branch down, and it skips
 * each other branch that holds no disabled control or whose box is away from
 * the finger, so a long list away from the finger costs one read; a control
 * whose box lies outside its parent's box is not seen. A branch with no box
 * of its own, such as a `display: contents` wrapper, is read through.
 */
function isOnUnseenDisabledBox(
  scope: Element,
  host: Element,
  x: number,
  y: number,
): boolean {
  const view = scope.ownerDocument.defaultView;
  // The children of a box that skips its contents are not rendered.
  if (view?.getComputedStyle(scope).contentVisibility === 'hidden') {
    return false;
  }
  for (const child of scope.children) {
    if (containsAlongFlatTree(child, host)) {
      if (child !== host && isOnUnseenDisabledBox(child, host, x, y)) {
        return true;
      }
      continue;
    }
    // A disabled row in a long list is read once: its box, before any style.
    const isDisabled = child.matches(DISABLED_SELECTOR);
    if (
      isDisabled
        ? false
        : child.querySelector(DISABLED_SELECTOR) == null ||
          // A wrapper with no box of its own is not rendered itself, but its
          // children are.
          (!isRendered(child) &&
            view?.getComputedStyle(child).display !== 'contents')
    ) {
      continue;
    }
    const box = child.getBoundingClientRect();
    const distance = distanceTo(box, x, y);
    if (box.width > 0 && box.height > 0 && distance > 0) {
      continue;
    }
    if (isDisabled && child.matches(DISABLED_CONTROL)) {
      if (distance === 0 && isRendered(child)) {
        return true;
      }
      continue;
    }
    for (const element of child.querySelectorAll(DISABLED_CONTROL)) {
      if (
        isRendered(element) &&
        distanceTo(element.getBoundingClientRect(), x, y) === 0
      ) {
        return true;
      }
    }
  }
  return false;
}

/** The node an event started on, inside any shadow root it left. */
function originOf(event: Event): EventTarget | null {
  return event.composedPath?.()[0] ?? event.target;
}

/**
 * Where a tap on `host`'s band at (x, y) goes, or null for the host: a visible
 * box under the finger, else the nearest box in empty space, of a target that
 * takes taps. False when the finger is on the visible box of a disabled
 * control: that tap does nothing, as it does without the band. Besides what
 * the browser hit-tests, it reads the disabled controls inside the topmost
 * box under the finger, which a disabled Link, Item row or Token hides from
 * hit-testing with `pointer-events: none`. It reads boxes only when the finger
 * is outside the host's box. It stops at the host's container: what paints
 * below it, such as the page under a layer, is not beside it. All its reads
 * share one layout flush. Inside a shadow root it reads that root's own list.
 * A group that takes its members' presses asks it first.
 */
export function targetUnderFinger(
  host: Element,
  x: number,
  y: number,
): HTMLElement | SVGElement | false | null {
  let nearestDistance = distanceTo(host.getBoundingClientRect(), x, y);
  if (nearestDistance === 0) {
    return null;
  }
  let nearest: HTMLElement | SVGElement | null = null;
  let topmost: Element | null = null;
  // Inside a shadow root, its own list holds the shadow tree's elements.
  const root = host.getRootNode();
  const tree = root instanceof ShadowRoot ? root : host.ownerDocument;
  for (const element of tree.elementsFromPoint?.(x, y) ?? []) {
    if (containsAlongFlatTree(host, element)) {
      continue;
    }
    topmost ??= element;
    if (containsAlongFlatTree(element, host)) {
      break;
    }
    // The browser also lists an element whose band, not its box, is under
    // the finger. A field's marked frame is its entry's visible box. Of a
    // frame and a matched control, the inner one wins, so a frame inside a
    // focusable region or a composite widget stays the field's.
    const nearestControl = element.closest(INTERACTIVE_SELECTOR);
    const nearestFrame = closestFieldFrame(element);
    const frame =
      nearestFrame != null &&
      (nearestControl == null ||
        containsAlongFlatTree(nearestControl, nearestFrame))
        ? nearestFrame
        : null;
    const control = frame == null ? nearestControl : null;
    const target = control ?? (frame && entryOf(frame, x, y));
    if (
      target == null ||
      isOwn(host, target) ||
      (frame != null && containsAlongFlatTree(frame, host))
    ) {
      continue;
    }
    const shown = frame ?? shownBy(target);
    if (!takesTaps(target)) {
      // The browser hit-tests a disabled form control, so it is listed; a tap
      // on its box does nothing without the band.
      if (
        target.matches(':disabled') &&
        distanceTo(shown.getBoundingClientRect(), x, y) === 0
      ) {
        return false;
      }
      continue;
    }
    const distance = distanceTo(shown.getBoundingClientRect(), x, y);
    if (distance === 0) {
      return target as HTMLElement | SVGElement;
    }
    if (distance < nearestDistance) {
      nearest = target as HTMLElement | SVGElement;
      nearestDistance = distance;
    }
  }
  if (topmost != null && isOnUnseenDisabledBox(topmost, host, x, y)) {
    return false;
  }
  return nearest;
}

// A select and the inputs whose native tap opens a picker.
const PICKER =
  /^(select-one|select-multiple|date|datetime-local|month|week|time|color)$/;

/**
 * Gives a tap to `target` as a native tap does, inside the same click, so the
 * user gesture holds. `click()` runs a button's, link's, label's, checkbox's
 * or submit's activation. An SVG element has no `click()`, so it gets a click
 * event, which runs an SVG link's activation. A focusable target also takes
 * the focus, so a text field raises the keyboard and the band's control keeps
 * none, and a picker opens.
 */
function activate(target: HTMLElement | SVGElement): void {
  if (
    target.tabIndex >= 0 ||
    target.hasAttribute('tabindex') ||
    (target as HTMLElement).isContentEditable
  ) {
    target.focus({preventScroll: true});
  }
  if (typeof (target as HTMLElement).click === 'function') {
    (target as HTMLElement).click();
  } else {
    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
  }
  if (PICKER.test((target as HTMLInputElement).type ?? '')) {
    try {
      (target as HTMLInputElement).showPicker();
    } catch {
      // The browser refuses the picker; the focus has already moved.
    }
  }
}

/**
 * Checks each tap on `host` until the returned function runs: a finger's, a
 * pen's or a mouse's, while the band exists. The press reads nothing, so a
 * scroll it starts never waits. At the click,
 * `targetUnderFinger` may send the tap on; a keyboard or assistive-technology
 * click (detail 0) goes through.
 */
function checkTaps(host: Element, ownsDescendantTouches: boolean): () => void {
  const view = host.ownerDocument.defaultView;
  if (view == null) {
    return () => {};
  }
  let endPress: (() => void) | null = null;
  const stopPresses = subscribeInput(view, 'pointerdown', press => {
    const {clientX, clientY} = press;
    const target = originOf(press);
    // The band, and so the check, exists while the primary pointer is coarse,
    // for a finger, a pen and a mouse alike.
    if (
      !isElement(target) ||
      !containsAlongFlatTree(host, target) ||
      (ownsDescendantTouches && target !== host) ||
      !isCoarsePointer(view)
    ) {
      return;
    }
    const onClick = (click: MouseEvent): void => {
      end();
      const clicked = originOf(click);
      if (
        click.detail === 0 ||
        !isElement(clicked) ||
        !containsAlongFlatTree(host, clicked)
      ) {
        return;
      }
      const target = targetUnderFinger(host, clientX, clientY);
      if (target != null) {
        click.preventDefault();
        click.stopPropagation();
        if (target !== false) {
          activate(target);
        }
      }
    };
    const stopClick = subscribeInput(view, 'click', onClick, {cancels: true});
    // Any later press ends this one. This press has already reached the
    // window's listeners, so only a later press does.
    const stopNextPress = subscribeInput(view, 'pointerdown', () => end());
    const end = (): void => {
      stopClick();
      stopNextPress();
      if (endPress === end) {
        endPress = null;
      }
    };
    endPress = end;
  });
  return () => {
    stopPresses();
    endPress?.();
  };
}

/**
 * A callback ref for an element that takes taps (`enabled`) and draws a touch
 * band (`touchHitAreaStyles.layer`, or `band` on a descendant with
 * `BAND_ON_DESCENDANT`), whose taps the press check routes. Keep `options`
 * stable, as a module constant.
 *
 * @example
 * ```
 * const hitAreaRef = useTouchHitArea(isInteractive && !isDisabled);
 * <li ref={hitAreaRef} {...stylex.props(isInteractive && touchHitAreaStyles.layer)} />
 * ```
 */
export function useTouchHitArea(
  enabled: boolean,
  options: TouchHitAreaOptions = NO_OPTIONS,
): RefCallback<HTMLElement> {
  // Syncs with an external system: the window's input stream, which hears a
  // press on the element. The ref's cleanup stops listening.
  return useCallback(
    (element: HTMLElement | null) => {
      if (!enabled || element == null) {
        return undefined;
      }
      return checkTaps(element, options.ownsDescendantTouches ?? true);
    },
    [enabled, options],
  );
}
