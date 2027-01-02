// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useClickableContainer.ts
 * @input Container ref, interactive element ref, click/href handlers
 * @output onClick, onMouseUp and onPointerDown handlers for the container
 *   (and, from the internal proxy, onPointerDownCapture);
 *   INTERACTIVE_SELECTORS list; hasInteractiveAncestor, pressBelongsToControl
 *   and the shared innermostInteractive walk; the internal useClickableContainerProxy, the
 *   handlers without the marker, and delegatePressToRow, which gives a press
 *   on a delegated control to its row
 * @position Core hook for clickable containers with nested interactive
 *   elements. A click on a nested button or link does not run the card's
 *   action. A mouse or pen press there shows no press on the card, and so
 *   does a finger where the primary pointer is coarse.
 *   Each navigation passes the rule in utils/safeUrl.ts first.
 *
 * SYNC: Each style that paints a container's `:active` press reads
 *   `--_nested-press-paint` there, resets it on its own element, and declares
 *   `--_nested-press-rest`:
 * - /packages/core/src/utils/interactionOverlay.stylex.ts
 * - /packages/core/src/privateAttributes/press.stylex.ts
 * - /packages/core/src/ClickableCard/ClickableCard.tsx
 * - /packages/core/src/SelectableCard/SelectableCard.tsx
 * - /packages/core/src/Thumbnail/Thumbnail.tsx
 *
 * SYNC: When modified, update:
 * - /packages/core/src/hooks/index.ts (export)
 */

import {
  useCallback,
  useEffect,
  useRef,
  type RefObject,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import {computeTargetAndRel} from '../Link/computeTargetAndRel';
import {isLayerSurface} from '../Layer/layerSurfacePress';
import {isSafeUrl} from '../utils/safeUrl';
import {cancelPress} from '../utils/pressFeedback';
import {subscribeInput} from '../utils/inputStream';
import {
  pressDelegateRow,
  setPressDelegate,
} from '../privateAttributes/pressDelegate.stylex';
import {isElement, isHTMLElement} from '../utils/nodeType';

/**
 * The attribute this hook sets on the container it makes clickable. A click
 * inside a nested marked container belongs to that container (see
 * INTERACTIVE_SELECTORS).
 */
export const PRESSABLE_CONTAINER_ATTRIBUTE = 'data-pressable-container';

/**
 * ARIA roles that make an element a control. INTERACTIVE_SELECTORS matches
 * them in the DOM; a component that knows its own role, such as an Item row,
 * reads the list directly.
 */
export const INTERACTIVE_ROLES: ReadonlyArray<string> = [
  'button',
  'link',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'combobox',
  'listbox',
  'slider',
  'spinbutton',
];

/**
 * Canonical list of interactive element selectors — native controls plus
 * role-based interactive elements. Clicks on these (or their descendants)
 * should NOT bubble to a clickable container's click handler.
 *
 * Exported so other focus/interaction utilities can share one comprehensive
 * definition of "interactive target" rather than hand-rolling divergent lists.
 * Note: this list is about "don't bubble clicks", not focus-eligibility —
 * consumers that need focusable elements must additionally exclude
 * unfocusable/disabled targets (e.g. `[tabindex="-1"]`, `:disabled`).
 */
export const INTERACTIVE_SELECTORS = [
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  ...INTERACTIVE_ROLES.map(role => `[role="${role}"]`),
  `[${PRESSABLE_CONTAINER_ATTRIBUTE}]`,
].join(',');

const NON_INTERACTIVE_SELECTORS = '[aria-readonly="true"]';

/**
 * Whether this element is interactive by INTERACTIVE_SELECTORS: a control,
 * link, editor, or nested clickable container, and not marked read-only.
 */
export function matchesInteractiveSelectors(element: Element): boolean {
  return (
    element.matches(INTERACTIVE_SELECTORS) &&
    !element.matches(NON_INTERACTIVE_SELECTORS)
  );
}

/**
 * The innermost element, from `el` up to (not including) `rootEl` or the
 * document body, that `isInteractive` accepts: by default the
 * INTERACTIVE_SELECTORS match. The one walk every "does this event belong
 * to a control" check shares; a hover layer's tap passes its own test
 * (useTouchTrigger's `tapLandsOnDisabledControl`).
 */
export function innermostInteractive(
  el: Element,
  rootEl: Element | null,
  isInteractive: (element: Element) => boolean = matchesInteractiveSelectors,
): Element | null {
  let current: Element | null = el;
  while (current != null && current !== rootEl && current !== document.body) {
    if (isInteractive(current)) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

/**
 * Check whether an element has an interactive ancestor between it and the
 * root (the element itself included). If the click target is inside a nested
 * button/link/etc., we should NOT handle it at the container level.
 *
 * Exported for containers that cannot use the hook itself — a `<tr>` whose
 * props are assembled inside a Table plugin's `transformBodyRow`, for
 * instance, has no ref to hand the hook but needs the identical rule. Sharing
 * the walk keeps one definition of "this click belongs to something else"
 * instead of a short hand-rolled selector list per caller.
 *
 * A press inside an open Tooltip or HoverCard surface also answers true: it
 * belongs to that surface, not the container around its trigger. So does a
 * press on the label of a form control: the browser sends the label's click
 * to that control.
 */
export function hasInteractiveAncestor(el: Element, rootEl: Element): boolean {
  return innermostInteractive(el, rootEl, belongsToSomethingElse) != null;
}

/**
 * Whether a press on `target` belongs to a control, not to the row around it.
 * Internal: Item's row click and the menu sheet's row release share it.
 * The form-control check also looks above the row. It keeps a row inside a
 * link or button inert, and it keeps a read-only input, which the shared walk
 * skips.
 */
export function pressBelongsToControl(target: Element, row: Element): boolean {
  return (
    target.closest('button, a, input, select, textarea') != null ||
    hasInteractiveAncestor(target, row)
  );
}

// hasInteractiveAncestor documents this answer until the next minor.
// A layer root stops such a press before any bubble-phase React handler.
// A native listener or a capture-phase handler still sees it.
// The browser sends a click on a form control's label to that control, so
// the press belongs to the control too.
function belongsToSomethingElse(element: Element): boolean {
  return (
    matchesInteractiveSelectors(element) ||
    isLayerSurface(element) ||
    isControlLabel(element)
  );
}

// The label's own window can differ (a same-origin iframe, a Picture-in-Picture
// window), so the check reads the node, not this window's HTMLLabelElement.
function labelledControl(element: Element): HTMLElement | null {
  return element.localName === 'label'
    ? ((element as HTMLLabelElement).control ?? null)
    : null;
}

function isControlLabel(element: Element): boolean {
  return labelledControl(element) != null;
}

/**
 * The custom property that turns off a container's `:active` press paint. The
 * styles in this file's SYNC list paint the pressed overlay as
 * `var(--_nested-press-paint, <pressed overlay>)`. Each resets it to `initial`
 * on its own element, so a nested control keeps its own press. Each also
 * declares `--_nested-press-rest`, what it paints at rest under the pointer
 * (its hover overlay, or none). A marked container paints that instead of
 * its press, so it keeps its hover.
 */
const NESTED_PRESS_PAINT = '--_nested-press-paint';

/** Gives `container` its `:active` press paint back. */
function clearNestedPress(container: HTMLElement): void {
  container.style.removeProperty(NESTED_PRESS_PAINT);
}

/**
 * Turns off `container`'s `:active` press paint until the press ends. A
 * browser applies `:active` to every ancestor of the pressed element, so a
 * mouse's or a pen's press on a nested control would paint the container too.
 */
function markNestedPress(container: HTMLElement): void {
  const view = container.ownerDocument.defaultView;
  if (view == null) {
    return;
  }
  container.style.setProperty(NESTED_PRESS_PAINT, 'var(--_nested-press-rest)');
  const stops = [
    subscribeInput(view, 'pointerup', end),
    subscribeInput(view, 'pointercancel', end),
  ];
  function end() {
    clearNestedPress(container);
    for (const stop of stops) {
      stop();
    }
  }
}

/**
 * Makes a press on `control`, the control a row delegates to, the row's
 * press: it activates the row, so the row paints it and the control does not.
 * The press controller paints the row for a finger. For any pointer,
 * {@link cancelNestedPress} turns off the control's `:active` paint for that
 * press only, so a key press on the control keeps its own paint. Returns the
 * cleanup. Not part of the package's public API.
 */
export function delegatePressToRow(control: HTMLElement): () => void {
  setPressDelegate(control, true);
  return () => {
    setPressDelegate(control, false);
  };
}

/**
 * The press half of a container's press rule. A press that starts on a nested
 * interactive element, other than the container's own action, does not
 * activate the container. So the container shows no press for it: a mouse or a
 * pen with any button, or a finger where the primary pointer is coarse. The press
 * controller's paint on `container` ends. For a mouse or a pen, the
 * container's `:active` paint also stays off until the press ends. A press on
 * the container's surface or on `ownAction` is left alone. `belongsToControl`
 * is the container's own test for a press that is not its own, so the press
 * decides as the click does. Not part of the package's public API.
 */
export function cancelNestedPress(
  event: PointerEvent<HTMLElement>,
  container: HTMLElement | null,
  ownAction: Element | null,
  belongsToControl: (
    target: Element,
    container: Element,
  ) => boolean = hasInteractiveAncestor,
): void {
  const target = event.target;
  // A mark that outlived its press, such as one whose release the page never
  // saw, does not hold back this press.
  if (container != null) {
    clearNestedPress(container);
  }
  if (
    container == null ||
    !isElement(target) ||
    target === event.currentTarget ||
    !belongsToControl(target, container)
  ) {
    return;
  }
  // The container's own action, such as the control it delegates to: a press
  // on it, or on a label that names it, activates the container.
  if (ownAction?.contains(target) === true) {
    // A pointer's press on a delegated control is the row's press, so the
    // control's own `:active` paint gives way to its rest paint. This covers a
    // finger where the primary pointer is fine, which matches `:active`.
    if (isHTMLElement(ownAction) && pressDelegateRow(ownAction) != null) {
      markNestedPress(ownAction);
    }
    return;
  }
  if (isLabelOfOwnAction(target, container, ownAction)) {
    return;
  }
  if (event.pointerType !== 'touch') {
    markNestedPress(container);
  }
  cancelPress(container);
}

function isLabelOfOwnAction(
  target: Element,
  container: Element,
  ownAction: Element | null,
): boolean {
  if (ownAction == null) {
    return false;
  }
  // Only when the press's innermost owner is that label: a link or button
  // inside the label owns its own press.
  const owner = innermostInteractive(target, container, belongsToSomethingElse);
  const control = owner == null ? null : labelledControl(owner);
  return control != null && ownAction.contains(control);
}

/**
 * Check if there's a text selection inside the node (don't navigate on text select)
 *
 * Exported alongside {@link hasInteractiveAncestor} for the same reason: a
 * click that ends a text drag is not a click on the container, and every
 * clickable surface needs that rule, hook or no hook. Scoped to the node, so a
 * selection somewhere else on the page does not make the surface inert.
 */
export function hasTextSelection(node: Element): boolean {
  if (typeof document === 'undefined' || !('getSelection' in document)) {
    return false;
  }
  const selection = document.getSelection();
  if (selection == null || selection.isCollapsed) {
    return false;
  }
  return node.contains(selection.anchorNode);
}

export interface UseClickableContainerOptions {
  /** Ref to the outer container element */
  containerRef: RefObject<HTMLElement | null>;
  /** Ref to the primary interactive element inside (link, button) */
  interactiveRef?: RefObject<HTMLElement | null>;
  /** Click handler */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /**
   * Navigation URL — when provided, clicking the container navigates. Checked
   * with the shared navigation rule (utils/safeUrl.ts) before any activation
   * method (plain, new-tab, Cmd/Ctrl-click, middle-click, delegated click).
   */
  href?: string;
  /** Link target */
  target?: string;
  /** Whether the container is disabled */
  disabled?: boolean;
}

export interface ClickableContainerResult {
  onClick: (event: MouseEvent<HTMLElement>) => void;
  onMouseUp: (event: MouseEvent<HTMLElement>) => void;
  /**
   * Spread on the container with `onClick`. A press that starts on a nested
   * interactive element does not activate the container, so the container
   * shows no press for it: this drops the press controller's paint and, for
   * a mouse or a pen press with any button, the `:active` paint of the shared
   * press styles.
   */
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
}

function getWindowOpenFeatures(
  target: string | undefined,
  interactiveRef: RefObject<HTMLElement | null> | undefined,
): string {
  if (target !== '_blank') {
    const {rel} = computeTargetAndRel(target, undefined);
    return rel?.split(/\s+/).join(',') ?? 'noopener';
  }

  if (interactiveRef?.current == null) {
    // Keep the imperative path on the same target/rel contract as Link.
    const {rel} = computeTargetAndRel(target, undefined);
    return rel?.split(/\s+/).join(',') ?? 'noopener';
  }

  // A delegated link is the source of truth for referrer policy. This keeps
  // the hook's synthetic middle-click path aligned with the anchor's normal
  // activation, including links whose rel is supplied by a router component.
  const interactive = interactiveRef.current;
  if (
    typeof HTMLAnchorElement !== 'undefined' &&
    interactive instanceof HTMLAnchorElement &&
    interactive.relList.contains('noreferrer')
  ) {
    return 'noopener,noreferrer';
  }

  return 'noopener';
}

/**
 * Hook that makes a container element clickable while preserving
 * nested interactive element behavior.
 *
 * When the user clicks the container surface (not on a nested button/link),
 * the hook fires the onClick handler or navigates to href.
 * When the user clicks a nested interactive element, it does nothing —
 * the nested element handles its own event.
 *
 * @compositionHint Use inside ClickableCard or SelectableCard.
 * For custom interactive containers, pair with a ref to the outer div.
 *
 * @example
 * ```
 * const containerRef = useRef<HTMLDivElement>(null);
 * const { onClick, onMouseUp, onPointerDown } = useClickableContainer({
 *   containerRef,
 *   onClick: () => console.log('card clicked'),
 * });
 * return (
 *   <div
 *     ref={containerRef}
 *     onClick={onClick}
 *     onMouseUp={onMouseUp}
 *     onPointerDown={onPointerDown}>
 *     <p>Click anywhere on this card</p>
 *     <button onClick={() => alert('button')}>Nested button</button>
 *   </div>
 * );
 * ```
 */
export function useClickableContainer(
  options: UseClickableContainerOptions,
): ClickableContainerResult {
  const {containerRef} = options;
  // Mark container as pressable for the interactive selector check
  useEffect(() => {
    const el = containerRef.current;
    if (el) {
      el.setAttribute(PRESSABLE_CONTAINER_ATTRIBUTE, 'true');
    }
  }, [containerRef]);
  const {onClick, onMouseUp, onPointerDown} =
    useClickableContainerProxy(options);
  return {onClick, onMouseUp, onPointerDown};
}

interface ClickableContainerProxyOptions extends UseClickableContainerOptions {
  /**
   * A click in the container's padding, on the container itself, activates
   * it only when the press was a touch. The padding grows a finger's target
   * and not a mouse's or a pen's.
   */
  isPaddingTouchOnly?: boolean;
  /**
   * A press that starts inside an element that matches this selector is not
   * the container's press, so the click that ends it does not activate the
   * container. Such an element can stop its press from bubbling, so the
   * container hears the press in the capture phase.
   */
  ignoresPressFrom?: string;
  /**
   * Whether a press on `target` belongs to a control inside `container`, so
   * it does not activate or paint the container. Defaults to
   * `hasInteractiveAncestor`; a container whose record counts more elements
   * as nested controls passes a wider test.
   */
  belongsToControl?: (target: Element, container: Element) => boolean;
}

interface ClickableContainerProxyResult extends ClickableContainerResult {
  /** Spread on the container with `onClick`; it reads where a press starts. */
  onPointerDownCapture: (event: PointerEvent<HTMLElement>) => void;
}

/** Whether a point in `element` lies in its padding, outside its content box. */
function inPadding(element: HTMLElement, x: number, y: number): boolean {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const edge = (side: 'Top' | 'Right' | 'Bottom' | 'Left') =>
    (parseFloat(style[`padding${side}`]) || 0) +
    (parseFloat(style[`border${side}Width`]) || 0);
  return (
    x < box.left + edge('Left') ||
    x > box.right - edge('Right') ||
    y < box.top + edge('Top') ||
    y > box.bottom - edge('Bottom')
  );
}

/**
 * `useClickableContainer`'s click handlers, without its marker. Internal: Item
 * serves its delegate and List link rows from one call, and renders the marker
 * on a delegate row itself.
 */
export function useClickableContainerProxy({
  containerRef,
  interactiveRef,
  onClick: onClickProp,
  href,
  target,
  disabled = false,
  isPaddingTouchOnly = false,
  ignoresPressFrom,
  belongsToControl = hasInteractiveAncestor,
}: ClickableContainerProxyOptions): ClickableContainerProxyResult {
  // Where the press that ends in the next click started, and with which
  // pointer.
  const pressRef = useRef({pointerType: '', isIgnored: false});
  const onPointerDownCapture = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const pressTarget = event.target;
      pressRef.current = {
        pointerType: event.pointerType,
        isIgnored:
          ignoresPressFrom != null &&
          isElement(pressTarget) &&
          pressTarget.closest(ignoresPressFrom) != null,
      };
    },
    [ignoresPressFrom],
  );

  const onClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const press = pressRef.current;
      pressRef.current = {pointerType: '', isIgnored: false};
      if (disabled) {
        return;
      }

      const containerEl = containerRef.current;
      if (!containerEl) {
        return;
      }

      if (press.isIgnored) {
        return;
      }

      if (
        isPaddingTouchOnly &&
        press.pointerType !== 'touch' &&
        event.target === containerEl &&
        inPadding(containerEl, event.clientX, event.clientY)
      ) {
        return;
      }

      if (hasTextSelection(containerEl)) {
        return;
      }

      const eventTarget = event.target;
      if (!(eventTarget instanceof Element)) {
        return;
      }

      if (
        eventTarget !== event.currentTarget &&
        belongsToControl(eventTarget, containerEl)
      ) {
        return;
      }

      onClickProp?.(event);
      if (event.defaultPrevented) {
        return;
      }

      // React DOM checks the hrefs that it writes, but nothing below passes
      // through React. So the shared navigation rule decides once, before the
      // target, a modifier key, or the delegated anchor picks a sink. A
      // blocked href does not navigate, but the click handler above still ran.
      if (href != null && isSafeUrl(href)) {
        const shouldOpenNewTab =
          target === '_blank' || event.ctrlKey || event.metaKey;
        if (shouldOpenNewTab) {
          window.open(
            href,
            '_blank',
            getWindowOpenFeatures(target, interactiveRef),
          );
        } else if (interactiveRef?.current) {
          // Proxy click to the sr-only link so the framework link component
          // handles navigation (client-side transitions in Next.js, etc.).
          interactiveRef.current.click();
        } else {
          // eslint-disable-next-line react-compiler/react-compiler -- browser navigation API
          window.location.href = href;
        }
      }

      if (href == null && onClickProp == null && interactiveRef?.current) {
        const clickEvent = new MouseEvent('click', {
          bubbles: event.bubbles,
          cancelable: event.cancelable,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          button: event.button,
        });
        interactiveRef.current.dispatchEvent(clickEvent);
        event.stopPropagation();
      }
    },
    [
      containerRef,
      interactiveRef,
      onClickProp,
      href,
      target,
      disabled,
      isPaddingTouchOnly,
      belongsToControl,
    ],
  );

  const onMouseUp = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (disabled) {
        return;
      }

      const containerEl = containerRef.current;
      if (!containerEl) {
        return;
      }

      const eventTarget = event.target;
      if (!(eventTarget instanceof Element)) {
        return;
      }

      // Middle-click on href opens in new tab (same scheme rule as onClick —
      // this navigation never passes through React either).
      const isMiddleClick = event.button === 1;
      if (
        isMiddleClick &&
        href != null &&
        isSafeUrl(href) &&
        (eventTarget === event.currentTarget ||
          !belongsToControl(eventTarget, containerEl))
      ) {
        window.open(
          href,
          '_blank',
          getWindowOpenFeatures(target, interactiveRef),
        );
      }
    },
    [containerRef, interactiveRef, href, target, disabled, belongsToControl],
  );

  // The press-state counterpart of onClick's rule: a press that would not
  // activate the container shows no press on it.
  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (disabled) {
        return;
      }
      cancelNestedPress(
        event,
        containerRef.current,
        interactiveRef?.current ?? null,
        belongsToControl,
      );
    },
    [containerRef, interactiveRef, disabled, belongsToControl],
  );

  return {onClick, onMouseUp, onPointerDown, onPointerDownCapture};
}
