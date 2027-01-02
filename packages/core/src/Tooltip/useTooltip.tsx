// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTooltip.tsx
 * @input Uses useLayer, useTouchTriggerInternal, the hover recognizer, React
 *   hooks; the ids and the interaction the trigger part (tooltipTrigger)
 *   recorded
 * @output Exports the tooltip option and return types, and `TooltipLayerHost`,
 *   which mounts a tooltip's layer, its hover/focus/tap behavior, and
 *   imperative show() and hide() for an app-built toggle trigger
 * @position Layer module; builds on useLayer for tooltip behavior. It loads
 *   on demand: `tooltipTrigger`'s `useTooltip` imports it at the tooltip's
 *   first intent or open request
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Tooltip/index.ts
 * - /packages/core/src/Tooltip/tooltipTrigger.tsx
 */

import {
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefCallback,
  type RefObject,
} from 'react';
import {useCommittedRef, useCommittedRefInto} from '../hooks/useCommittedRef';
import {
  holdMouseMoves,
  isMouseMove,
  subscribeInput,
} from '../utils/inputStream';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {
  DESCRIPTION_SUFFIX,
  TooltipDescribesContext,
  TooltipDescriptionIdContext,
  TooltipPresentInterestContext,
  type TooltipPresentInterestState,
} from './tooltipPresentInterest';
import {TooltipDescription} from './tooltipDescription';
import {createTriggerFocusGate, isFocusOnTrigger} from '../utils/triggerFocus';
import {getInteractionModality} from '../utils/interactionModality';
import {NON_TEXT_INPUT_TYPES} from '../keyboard/keyboardHeight';
import * as stylex from '@stylexjs/stylex';
import type {SizeValue} from '../utils/types';
import {
  noInvoker,
  useLayerInternal,
  type ContextRenderProps,
  type LayerAlignment,
  type LayerPlacement,
} from '../Layer/useLayer';
import {
  useTouchTriggerInternal,
  type LayerTouchTrigger,
} from '../Layer/useTouchTrigger';
import {useAnnounceRenderedText} from '../hooks/useAnnounceRenderedText';
import {HoverGestureRecognizer, type HoverIntent} from './hoverIntent';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {dataAttr} from '../naming';
import {layerAnimations} from '../Layer/layerAnimations.stylex';
import {registerLayerSurface} from '../Layer/layerSurfacePress';
import {noteOutsideDismissal} from '../Layer/outsidePress';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {themeProps} from '../utils/themeProps';
import {
  colorVars,
  radiusVars,
  spacingVars,
  typographyVars,
  typeScaleVars,
} from '../theme/tokens.stylex';
import {mediaSurfaceMarker} from '../theme/mediaSurface.stylex';

/**
 * Whether `element` is a text field in any state: a text-like `<input>`, a
 * `<textarea>` or an editable element, also when it is read-only, disabled
 * or brings up no keyboard.
 */
function isTextField(element: HTMLElement): boolean {
  if (element.localName === 'input') {
    return !NON_TEXT_INPUT_TYPES.has(
      (element.getAttribute('type') ?? 'text').toLowerCase(),
    );
  }
  return element.matches(
    'textarea, [contenteditable]:not([contenteditable="false"])',
  );
}

/**
 * Grace period (ms) before hiding on pointer-leave when no explicit `hideDelay`
 * is set, so the pointer can travel across the small gap from the trigger onto
 * the tooltip surface without the tooltip disappearing (WCAG 1.4.13 hoverable).
 */
const HOVER_BRIDGE_DELAY = 100;

/** The hover timing of one tooltip; the tooltips in a document share a group. */
function tooltipHoverIntent(delay: number, hideDelay: number): HoverIntent {
  return {
    enterMs: delay,
    exitMs: hideDelay > 0 ? hideDelay : HOVER_BRIDGE_DELAY,
    group: 'tooltip',
  };
}

const dynamicStyles = stylex.create({
  contentMaxWidth: (maxWidth: string) => ({maxWidth}),
});

/** An unsigned number and letters, such as `24rem`: no sign, exponent or function. */
const PLAIN_LENGTH = /^(?:\d+\.?\d*|\.\d+)[a-z]+$/i;

/**
 * Resolves `maxWidth` to a CSS length, or `null` to keep the default cap.
 * Only a plain positive length is used. A browser drops a `max-width` it
 * rejects. A percentage, a keyword or a function can resolve to no cap. Then
 * the surface grows to the page width. Engines without
 * `CSS.supports`, such as jsdom, skip the unit check. The layer content never
 * renders on the server.
 */
function resolveMaxWidth(maxWidth: SizeValue | undefined): string | null {
  if (typeof maxWidth === 'number') {
    return Number.isFinite(maxWidth) && maxWidth > 0 ? `${maxWidth}px` : null;
  }
  if (maxWidth == null) {
    return null;
  }
  const value = maxWidth.trim();
  const leadingNumber = Number.parseFloat(value);
  if (
    !PLAIN_LENGTH.test(value) ||
    !(Number.isFinite(leadingNumber) && leadingNumber > 0)
  ) {
    return null;
  }
  const canParse =
    typeof CSS === 'undefined' ||
    typeof CSS.supports !== 'function' ||
    CSS.supports('max-width', value);
  return canParse ? value : null;
}

const styles = stylex.create({
  // The same inverted surface Toast paints, so the two match in every theme.
  container: {
    backgroundColor: colorVars['--color-background-inverted'],
    color: colorVars['--color-background-surface'],
    // Under a theme without side rules for the inverted fill, text and icons
    // take the tooltip's own text color.
    [colorVars['--color-text-primary']]: 'currentColor',
    [colorVars['--color-text-secondary']]: 'currentColor',
    [colorVars['--color-text-accent']]: 'currentColor',
    [colorVars['--color-icon-primary']]: 'currentColor',
    [colorVars['--color-icon-secondary']]: 'currentColor',
    [colorVars['--color-icon-accent']]: 'currentColor',
    borderRadius: radiusVars['--radius-container'],
    // Typography
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
  },
  // Position-based margin styles
  // Content wrapper for padding
  // One text color inside: the side's primary text.
  side: {
    display: 'contents',
    [colorVars['--color-text-secondary']]: colorVars['--color-text-primary'],
    [colorVars['--color-text-accent']]: colorVars['--color-text-primary'],
    [colorVars['--color-icon-primary']]: colorVars['--color-text-primary'],
    [colorVars['--color-icon-secondary']]: colorVars['--color-text-primary'],
    [colorVars['--color-icon-accent']]: colorVars['--color-text-primary'],
  },
  // The theme's rules for its inverted fill's side set the tokens inside.
  content: {
    color: colorVars['--color-text-primary'],
    paddingBlockStart: spacingVars['--spacing-1'],
    paddingBlockEnd: spacingVars['--spacing-1'],
    paddingInlineStart: spacingVars['--spacing-2'],
    paddingInlineEnd: spacingVars['--spacing-2'],
    maxWidth: 300,
    wordBreak: 'break-word',
  },
});

/**
 * Focus trigger behavior for tooltips
 */
export type TooltipFocusTrigger = 'auto' | 'always' | 'never';

/**
 * Touch trigger behavior for tooltips
 */
export type TooltipTouchTrigger = LayerTouchTrigger;

/**
 * Whether a click on the trigger toggles the tooltip
 */
export type TooltipClickTrigger = 'none' | 'toggle';

/**
 * Props to spread on the trigger element. With `clickTrigger: 'toggle'` they
 * also carry `aria-expanded` and the click that toggles the tooltip, and on
 * an element that is not a native button, the button role, one Tab stop, and
 * Enter and Space as a click.
 */
// A returned prop bag to spread on the caller's trigger, not a component's props.
// eslint-disable-next-line @astryx/require-base-props
export interface TooltipTriggerProps {
  ref: RefCallback<HTMLElement>;
  'aria-describedby': string | undefined;
  'aria-expanded'?: boolean;
  onClick?: (event: ReactMouseEvent<HTMLElement>) => void;
  role?: 'button';
  tabIndex?: number;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onKeyUp?: (event: ReactKeyboardEvent<HTMLElement>) => void;
}

export interface TooltipOptions {
  /**
   * Position placement relative to anchor
   * @default 'above'
   */
  placement?: LayerPlacement;

  /**
   * Alignment along the placement axis
   * @default 'center'
   */
  alignment?: LayerAlignment;

  /**
   * Delay before showing on hover (ms). While a tooltip that a hover opened is
   * still open, and keyboard focus has not reached its trigger since, moving
   * the pointer to this trigger in the same document shows at once.
   * @default 200
   */
  delay?: number;

  /**
   * Delay before hiding after mouse/focus leave (ms)
   * @default 0
   */
  hideDelay?: number;

  /**
   * When to trigger on focus:
   * - `auto`: focus on the trigger itself, or within a trigger that is
   *   focusable when focus arrives
   * - `always`: focus on the trigger or anything inside it
   * - `never`: never on focus (for composite widgets)
   *
   * @default 'auto'
   */
  focusTrigger?: TooltipFocusTrigger;

  /**
   * What a tap does on a touch pointer, where there is no hover:
   * - `auto`: tap opens the tooltip, unless the trigger performs an action of
   *   its own (a button, a link, a form control) — that tap belongs to the
   *   control, and a hint about a control the user just operated is noise
   * - `tap`: tap always opens the tooltip, even on a trigger that acts
   * - `none`: touch never opens the tooltip
   *
   * @default 'auto'
   */
  touchTrigger?: TooltipTouchTrigger;

  /**
   * What a click on the trigger does:
   * - `none`: a press on the trigger closes a showing preview, and nothing
   *   pins it; hover and focus show the tooltip
   * - `toggle`: the trigger is your own button, and a click pins the tooltip
   *   open or closes it. Spread `triggerProps` on that button, which keeps its
   *   own accessible name. Hover and focus previews keep their behavior.
   *
   * @default 'none'
   */
  clickTrigger?: TooltipClickTrigger;

  /**
   * Whether the tooltip is enabled.
   * When false, hover/focus triggers are disabled.
   *
   * @default true
   */
  isEnabled?: boolean;

  /**
   * Controlled open state. When provided, overrides hover/focus triggers:
   * - `true`: force-show the tooltip (hover/focus hide is suppressed)
   * - `false`: force-hide the tooltip. Focus that would show it calls
   *   `onShow` and shows nothing.
   * - `undefined`: uncontrolled — hover/focus triggers manage visibility
   *
   * A controlled tooltip still takes Escape when it is the top-most layer, and
   * answers by calling `onHide` without hiding itself — closing is your
   * update's decision, exactly as for a controlled Dialog. Ignore the call and
   * the tip stays, and so does the press: nothing underneath dismisses.
   */
  isOpen?: boolean;

  /**
   * Whether the tooltip should be shown on mount.
   * The tooltip is still dismissible — this just opens it initially.
   */
  isDefaultOpen?: boolean;

  /**
   * Maximum width of the tooltip, padding included, before its content wraps.
   * A number is pixels. A string is a plain positive length: an unsigned
   * number with no exponent, then a unit, such as `'24rem'` or `'50vw'`. Any other value keeps the default
   * cap: a number that is not positive and finite, or a string such as a
   * percentage, a keyword, a function (`calc()`, `var()`), a zero or negative
   * length, a number without a unit, or a unit the browser rejects.
   * @default 300
   */
  maxWidth?: SizeValue;

  /**
   * Callback fired when tooltip is shown. Under `isOpen={false}`, it reports
   * focus that would show the tooltip.
   * Wrap in useCallback for stable identity.
   */
  onShow?: () => void;

  /**
   * Callback fired when tooltip is hidden.
   * Wrap in useCallback for stable identity.
   */
  onHide?: () => void;
}

export interface TooltipReturn {
  /**
   * Combined ref that sets both position and interaction on the same element.
   * Shorthand for calling both positionRef and interactionRef.
   */
  ref: RefCallback<HTMLElement>;

  /**
   * Ref for the positioning anchor element.
   * While the layer is shown, and until its exit animation ends, the trigger
   * carries the layer's CSS anchor name.
   */
  positionRef: RefCallback<HTMLElement>;

  /**
   * Ref for the interaction element.
   * Attaches hover/focus event listeners via addEventListener.
   * Can be the same element as positionRef or different.
   */
  interactionRef: RefCallback<HTMLElement>;

  /**
   * The CSS anchor name to use for positioning.
   * Use this when you need to set anchorName manually (e.g., display:contents wrapper).
   * Set it only while the layer is shown or its exit animation runs.
   */
  anchorId: string;

  /**
   * ID for aria-describedby on the trigger element.
   * Caller should compose with other IDs using mergeIds utility. It names the
   * tooltip's text description: until the tooltip first shows, a hidden copy
   * of the tooltip text that `renderTooltip` renders after the trigger, in
   * server and client markup alike; after that, the tooltip's content. It is
   * not the tooltip element's id.
   */
  describedBy: string;

  /**
   * Render function for tooltip content.
   * Returns anchor-positioned popover element.
   *
   * Until the tooltip first shows, the content also renders as the trigger's
   * hidden description, so a component inside it runs its effects before
   * then. The tooltip renders it again inside the layer when it first shows.
   *
   * `positioning` is excluded: the tooltip always derives its position from
   * placement/alignment, so accepting the custom opt-out here would be a
   * silent no-op.
   */
  renderTooltip: (
    children: ReactNode,
    props?: Omit<ContextRenderProps, 'positioning'>,
  ) => ReactNode;

  /**
   * Opens the tooltip now and keeps it open until `hide()`, Escape, a press
   * outside, or focus leaving its trigger. If a press on the trigger is down
   * when you call it, and the press ends off the trigger with no click, the
   * hold ends. The hover rules then decide.
   * Its text is announced once. Reports through `onShow`. Under a controlled `isOpen`,
   * it calls `onShow` and does not change `isOpen`. Does nothing while
   * `isEnabled` is false.
   *
   * Use `show()` and `hide()` to build a toggle-style trigger: your own button
   * calls them, sets `aria-describedby` to `describedBy` and `aria-expanded`
   * (true while shown), and keeps its own accessible name.
   */
  show: () => void;

  /**
   * Closes the tooltip now. Reports through `onHide`. Under a controlled
   * `isOpen`, it calls `onHide` and does not change `isOpen`.
   */
  hide: () => void;

  /**
   * Props to spread on the trigger: `ref` and `aria-describedby`. With
   * `clickTrigger: 'toggle'` while the tooltip is enabled, also
   * `aria-expanded` (true while the tooltip is pinned open) and an `onClick`
   * that pins the tooltip or closes it; on an element that is not a native
   * button, also `role="button"`, `tabIndex` 0, and `onKeyDown` and `onKeyUp`
   * that make Enter and Space a click. Compose a caller `onClick`,
   * `onKeyDown` or `aria-describedby` yourself.
   */
  triggerProps: TooltipTriggerProps;
}

/**
 * Reads the interaction that wanted a tooltip before its layer mounted, once:
 * a second read finds no interaction.
 */
function takePresentInterest(
  state: TooltipPresentInterestState | null | undefined,
): {
  interest: TooltipPresentInterestState['interest'];
  tapEvent: Event | null;
  isArrivalUnmoved: boolean;
  hoverStartedAt: number | null;
  isTouchPointer: boolean | null;
} {
  if (state == null) {
    return {
      interest: null,
      tapEvent: null,
      isArrivalUnmoved: false,
      hoverStartedAt: null,
      isTouchPointer: null,
    };
  }
  const taken = {
    interest: state.isRead ? null : state.interest,
    tapEvent: state.tapEvent,
    isArrivalUnmoved: state.isArrivalUnmoved === true,
    hoverStartedAt: state.hoverStartedAt ?? null,
    isTouchPointer: state.isTouchPointer ?? null,
  };
  state.isRead = true;
  state.isArrivalUnmoved = false;
  return taken;
}

/**
 * What the trigger part (`tooltipTrigger`) decided before this module loaded. Each value replaces
 * the context value the layer would read, so the layer keeps the trigger's
 * ids and answers the interaction that loaded it.
 */
export interface TooltipLayerInternals {
  /** The layer id `useTooltip` derived the trigger's ids from. */
  id?: string;
  /** Whether the tooltip describes its trigger, read where `useTooltip` runs. */
  describes?: boolean;
  /** The description id the trigger already names. */
  descriptionId?: string;
  /** The interaction that loaded the layer, until the layer reads it. */
  presentInterest?: RefObject<TooltipPresentInterestState> | null;
  /**
   * Where the layer writes its trigger API for the trigger part, which
   * attaches the trigger elements through it.
   */
  layerRef?: RefObject<TooltipLayerReturn | null>;
  /** Reports whether a click or `show()` has pinned the tooltip open. */
  onPinChange?: (isPinned: boolean) => void;
}

/**
 * Hook for tooltip behavior with hover/focus triggers.
 *
 * Builds on useLayer to add:
 * - Hover triggers with configurable delay
 * - Focus triggers with auto-detection for focusable elements
 * - Tap triggers on touch, where there is no hover (see useTouchTrigger)
 * - Inverted color palette for high contrast
 *
 * Unlike HoverCard, tooltips:
 * - Don't stay open when hovering the tooltip content
 * - Have shorter delays
 * - Use inverted colors (dark background, light text)
 * - Are typically used for short, non-interactive text
 *
 * @example
 * ```
 * const tooltip = useTooltip({ placement: 'above' });
 * <Button ref={tooltip.ref} aria-describedby={tooltip.describedBy || undefined}>
 *   Hover me
 * </Button>
 * {tooltip.renderTooltip('Helpful tooltip text')}
 * ```
 */
function useTooltip(
  options: TooltipOptions = {},
  internals: TooltipLayerInternals = {},
): TooltipLayerReturn {
  const {
    placement = 'above',
    alignment = 'center',
    delay = 200,
    hideDelay = 0,
    focusTrigger = 'auto',
    touchTrigger = 'auto',
    clickTrigger = 'none',
    isEnabled = true,
    isOpen,
    isDefaultOpen = false,
    maxWidth,
    onShow,
    onHide,
  } = options;
  const maxWidthValue = resolveMaxWidth(maxWidth);

  // A tooltip stays open while its trigger is hovered, so it must never settle
  // over the trigger. Content taller than the room above and below opens beside
  // the trigger, or on the roomier side sized to that room. What does not fit
  // scrolls inside the surface, which stays hoverable. The layer mounts at its
  // first show and then stays. A page of closed tooltips mounts no layers.
  const layer = useLayerInternal({
    mode: 'context',
    onShow,
    onHide,
    keepsAnchorClear: true,
    lazyMount: true,
    keepsMountAfterShow: true,
    getInvoker: noInvoker,
    id: internals.id,
  });
  const {
    ref: layerRef,
    anchorId: layerAnchorId,
    show: showLayer,
    hide: hideLayer,
    isOpen: isLayerOpen,
    id: layerId,
    render: renderLayer,
  } = layer;
  // The trigger's description is a hidden copy of the tooltip text until the
  // layer first mounts: it is in server and client markup before the first
  // show. Once the layer is mounted, its content is the description, and the
  // copy is gone.
  const contextDescribes = use(TooltipDescribesContext);
  const describes = internals.describes ?? contextDescribes;
  const contextDescriptionId = use(TooltipDescriptionIdContext);
  const givenDescriptionId = internals.descriptionId ?? contextDescriptionId;
  const descriptionId = givenDescriptionId ?? `${layerId}${DESCRIPTION_SUFFIX}`;

  const popoverXstyle = styles.container;

  // Times the hover show and hide, and hands off between open tooltips.
  const [hover] = useState(() => new HoverGestureRecognizer());
  const triggerRef = useRef<HTMLElement | null>(null);
  // Set only by a Core component that mounts the tooltip on interaction.
  const contextPresentInterest = use(TooltipPresentInterestContext);
  const presentInterest = internals.presentInterest ?? contextPresentInterest;
  // Counts the renders in which the tooltip is disabled. A pending show
  // records it, so a show scheduled before a disable is dropped even when
  // the tooltip is enabled again before the timer fires.
  const disabledRendersRef = useRef(0);
  if (!isEnabled) {
    disabledRendersRef.current += 1;
  }

  // Clear all timeouts
  // Also leaves the tooltip group: a show or hide outside the hover timers,
  // such as keyboard focus, a press or Escape, ends this tooltip's hover turn.
  const clearTimeouts = useCallback(() => {
    hover.cancel();
    hover.closed();
  }, [hover]);

  // Touch resolves immediately: the hover delays exist to filter out a pointer
  // passing across the trigger, and a tap is never that.
  const showNow = useCallback(() => {
    clearTimeouts();
    showLayer();
  }, [clearTimeouts, showLayer]);

  const hideNow = useCallback(() => {
    clearTimeouts();
    hideLayer();
  }, [clearTimeouts, hideLayer]);

  const latestRef = useCommittedRef({isOpen, isLayerOpen, onShow, onHide});

  // The app's show() holds the tooltip open until hide(), Escape, a press or
  // scroll outside, or focus leaving the trigger and the tooltip.
  const isHeldRef = useRef(false);
  const [isHeldState, setIsHeldState] = useState(false);
  // Under `clickTrigger: 'toggle'`, a mouse or pen press holds a showing
  // preview until its click pins it. The trigger reports the pin only.
  const isPressHoldingRef = useRef(false);
  const onPinChangeRef = useCommittedRef(internals.onPinChange);
  const reportPin = useCallback(() => {
    onPinChangeRef.current?.(isHeldRef.current && !isPressHoldingRef.current);
  }, [onPinChangeRef]);
  const setHeld = useCallback(
    (next: boolean) => {
      isHeldRef.current = next;
      if (!next) {
        isPressHoldingRef.current = false;
      }
      setIsHeldState(next);
      reportPin();
    },
    [reportPin],
  );

  // Whether the current hold began during a press on the trigger. Such a
  // hold ends with the press when the press ends off the trigger, as no click
  // pins it. The hover rules then decide. isHoldInThisTaskRef covers a show()
  // that runs before the hook's own pointerdown listener.
  const isHoldFromPressRef = useRef(false);
  const isHoldInThisTaskRef = useRef(false);
  const handleReleaseInLayer = useCallback(() => {
    if (isHoldFromPressRef.current && isHeldRef.current) {
      isHoldFromPressRef.current = false;
      setHeld(false);
    }
  }, [setHeld]);

  // The touch trigger's outside dismissal (a press or scroll outside) ends a
  // hold with the tooltip.
  const hideFromTouch = useCallback(() => {
    if (isHeldRef.current) {
      setHeld(false);
      const latest = latestRef.current;
      if (latest.isOpen !== undefined) {
        latest.onHide?.();
        return;
      }
    }
    hideNow();
  }, [setHeld, hideNow, latestRef]);

  const {
    isTouchPointerRef,
    isTouchInteraction,
    handlePointerEnter,
    handlePointerDown: handleTouchPointerDown,
    clearTapOpen,
    armOutsideDismiss,
    answerTap,
    notePointerKind,
  } = useTouchTriggerInternal(
    {
      touchTrigger,
      isEnabled,
      isControlled: isOpen !== undefined,
      isOpen: isLayerOpen,
      layerId,
      triggerRef,
      show: showNow,
      hide: hideFromTouch,
    },
    handleReleaseInLayer,
    true,
  );

  const isHeldOpen = useCallback(() => {
    const latest = latestRef.current;
    return isHeldRef.current && latest.isLayerOpen && latest.isOpen !== false;
  }, [latestRef]);

  const releaseHold = useCallback(() => {
    clearTapOpen();
    setHeld(false);
    const latest = latestRef.current;
    if (latest.isOpen !== undefined) {
      latest.onHide?.();
      return;
    }
    hideNow();
  }, [clearTapOpen, setHeld, hideNow, latestRef]);

  const dropHold = useCallback(() => {
    if (isHeldRef.current) {
      setHeld(false);
    }
  }, [setHeld]);

  // Focus leaving the trigger and the tooltip ends a hold, whatever
  // `focusTrigger` is. Focus that leaves for no element is a press's to
  // decide. The trigger can sit in another document, so the check uses its
  // own window.
  const handleHeldFocusOut = useCallback(
    (event: FocusEvent) => {
      if (!isHeldOpen()) {
        return;
      }
      const next = event.relatedTarget;
      const trigger = triggerRef.current;
      const view = trigger?.ownerDocument.defaultView;
      if (view == null || !(next instanceof view.Node)) {
        return;
      }
      const surface = trigger?.ownerDocument.getElementById(layerId) ?? null;
      if (
        trigger?.contains(next) === true ||
        surface?.contains(next) === true
      ) {
        return;
      }
      noteOutsideDismissal(view.document);
      releaseHold();
    },
    [isHeldOpen, layerId, releaseHold],
  );

  const isHoldShown = isHeldState && isLayerOpen && isOpen !== false;

  // Only a hold announces the text: a preview is already the trigger's
  // description.
  const contentRef = useRef<HTMLDivElement | null>(null);
  useAnnounceRenderedText(contentRef, isHoldShown, 'pinned');
  const contentRefs = useMergedRefs<HTMLDivElement>(
    contentRef,
    registerLayerSurface,
  );

  // Schedule show with delay (suppressed when isOpen is false)
  // `elapsedMs` is how long the hover has already lasted: a hover the
  // trigger part recorded before this layer loaded counts its delay from the
  // pointer's first move, not from the replay.
  const scheduleShow = useCallback(
    (elapsedMs = 0) => {
      if (!isEnabled || isOpen === false) {
        return;
      }
      const disabledRenders = disabledRendersRef.current;
      // An uncontrolled tooltip that the app's show() does not hold joins the
      // document's tooltip group: while another member is open, it opens at once.
      const joinsGroup = () =>
        latestRef.current.isOpen === undefined && !isHeldRef.current;
      hover.enter(
        triggerRef.current?.ownerDocument ?? document,
        tooltipHoverIntent(Math.max(0, delay - elapsedMs), hideDelay),
        {
          // A show runs only if the tooltip stayed enabled since it was
          // scheduled: nothing would close a tooltip that opens after a disable.
          canShow: () => disabledRendersRef.current === disabledRenders,
          joinsGroup,
          isOpen: () => latestRef.current.isLayerOpen,
          show: showLayer,
          hide: () => {
            if (joinsGroup()) {
              hideLayer();
            }
          },
        },
      );
    },
    [
      isEnabled,
      isOpen,
      hover,
      latestRef,
      showLayer,
      hideLayer,
      delay,
      hideDelay,
    ],
  );

  // Schedule hide with delay (suppressed when isOpen is true).
  // A small hover bridge (when hideDelay is 0) lets the pointer travel from the
  // trigger onto the tooltip surface without the tooltip vanishing — required
  // for WCAG 1.4.13 (Content on Hover or Focus: hoverable).
  const scheduleHide = useCallback(() => {
    if (isOpen === true || isHeldOpen()) {
      return;
    }
    hover.leave(tooltipHoverIntent(delay, hideDelay), hideLayer);
  }, [isOpen, isHeldOpen, hover, hideLayer, delay, hideDelay]);

  // Cancel a pending hide (e.g. the pointer entered the tooltip surface).
  const cancelHide = useCallback(() => {
    hover.cancelExit();
  }, [hover]);

  // Event handlers
  const handleHover = useCallback(
    (elapsedMs = 0) => {
      // A tap synthesizes mouseenter. On touch the tap path owns the decision,
      // so hover must not also fire — including the tap that just opened the
      // tooltip, which would otherwise be double-handled.
      if (isTouchPointerRef.current) {
        return;
      }
      scheduleShow(elapsedMs);
    },
    [isTouchPointerRef, scheduleShow],
  );

  // Set from a mouse or pen's arrival on the trigger until it first moves
  // there. A browser also sends the arrival when the trigger appears or
  // moves under a still pointer, after a layout change or a scroll. The user
  // did not point at the trigger then, so only a move over it opens the
  // tooltip. A pointer that moves onto the trigger also moves over it in the
  // same frame, so a real hover opens after `delay`. Firefox sends that
  // `pointermove` before the `mouseenter`, so the `mousemove` that follows it
  // counts too. After a scroll WebKit also sends a move at the point where
  // the mouse already was; that is not a move (isMouseMove).
  const isArrivalUnmovedRef = useRef(false);
  const handleMouseEnter = useCallback(() => {
    isArrivalUnmovedRef.current = !isTouchPointerRef.current;
  }, [isTouchPointerRef]);
  const handlePointerMove = useCallback(
    (event: MouseEvent) => {
      if (
        !isArrivalUnmovedRef.current ||
        (event as Partial<PointerEvent>).pointerType === 'touch' ||
        !isMouseMove(event)
      ) {
        return;
      }
      isArrivalUnmovedRef.current = false;
      handleHover();
    },
    [handleHover],
  );

  const handleMouseLeave = useCallback(
    (event: Event) => {
      isArrivalUnmovedRef.current = false;
      // On touch the synthesized mouseleave arrives with the next tap elsewhere,
      // which the outside-tap dismissal already handles — and handling it here
      // too would close the tooltip behind the tap-open bookkeeping's back.
      if (isTouchPointerRef.current) {
        return;
      }
      // Leaving straight onto the tooltip: the surface's onMouseEnter already
      // ran, because React dispatches it from the mouseout that precedes this
      // mouseleave, so a hide scheduled now would never be cancelled. The
      // surface's own mouse leave schedules the hide instead.
      const next = (event as MouseEvent).relatedTarget as Node | null;
      const surface =
        next == null ? null : next.ownerDocument?.getElementById(layerId);
      if (surface != null && surface.contains(next)) {
        return;
      }
      scheduleHide();
    },
    [isTouchPointerRef, layerId, scheduleHide],
  );

  // Under `auto`, whether focus counts is decided when it arrives, and a
  // focus that counted still hides on blur (utils/triggerFocus.ts).
  const [focusGate] = useState(createTriggerFocusGate);

  // Whether focus on `target` opens the tooltip. With a `trigger`, its
  // `focusTrigger` rule applies too. Only `:focus-visible` focus opens it, and
  // a tap never does: a tapped `<input>` also matches `:focus-visible`.
  const opensOnFocus = useCallback(
    (target: HTMLElement, trigger: HTMLElement | null): boolean => {
      if (trigger != null && !isFocusOnTrigger(target, trigger, focusTrigger)) {
        return false;
      }
      // Browsers mark a pointer's focus on a text field focus-visible, so
      // after a pointer press only a text field opens the tooltip. Before any
      // input, a trigger that opens on `always` does too.
      const modality = getInteractionModality(target);
      if (
        !isTextField(target) &&
        (modality === 'pointer' ||
          (modality === 'none' && focusTrigger !== 'always'))
      ) {
        return false;
      }
      return !isTouchInteraction() && target.matches(':focus-visible');
    },
    [focusTrigger, isTouchInteraction],
  );

  const handleFocusIn = useCallback(
    (e: Event) => {
      if (!focusGate.focusIn(e, focusTrigger) || !isEnabled) {
        return;
      }
      if (!opensOnFocus(e.target as HTMLElement, null)) {
        return;
      }
      clearTimeouts();
      // Held closed, the focus reports through onShow and shows nothing. The
      // caller decides.
      const latest = latestRef.current;
      if (latest.isOpen === false) {
        latest.onShow?.();
        return;
      }
      showLayer();
    },
    [
      focusGate,
      focusTrigger,
      isEnabled,
      opensOnFocus,
      clearTimeouts,
      showLayer,
      latestRef,
    ],
  );

  // A held tooltip's focus-leave close is the hold's own: it listens on the
  // trigger whatever `focusTrigger` is. This schedules the unheld hide, which
  // a held tooltip skips.
  const handleFocusOut = useCallback(
    (e: Event) => {
      if (!focusGate.focusOut(e, focusTrigger)) {
        return;
      }
      scheduleHide();
    },
    [focusGate, focusTrigger, scheduleHide],
  );

  // Pressing the trigger hides its own tooltip: once the control is activated
  // the hint has served its purpose, and a tooltip lingering over a
  // just-pressed control reads as stale. Fires on pointerdown so it feels
  // immediate. Uncontrolled tooltips only — a controlled tooltip's visibility
  // is owned by the consumer. `hideLayer()` self-guards when already closed.
  // A touch press is a different gesture (it may be the only way to open the
  // tooltip at all), so the touch path answers it first.
  // Whether a press on the trigger is down, from the hook's pointerdown to
  // the press's end.
  const isTriggerPressedRef = useRef(false);
  const stopPressTrackingRef = useRef<(() => void) | null>(null);
  const trackTriggerPress = useCallback(() => {
    stopPressTrackingRef.current?.();
    const view = triggerRef.current?.ownerDocument.defaultView;
    if (view == null) {
      return;
    }
    isTriggerPressedRef.current = true;
    const trigger = triggerRef.current;
    const stop = (event?: Event) => {
      // A press that ends on the trigger keeps its hold, as a click does.
      if (
        event?.type === 'pointerup' &&
        event.target instanceof view.Node &&
        trigger?.contains(event.target) === true
      ) {
        isHoldFromPressRef.current = false;
      }
      stopRelease();
      stopCancel();
      isTriggerPressedRef.current = false;
      stopPressTrackingRef.current = null;
    };
    const stopRelease = subscribeInput(view, 'pointerup', stop);
    const stopCancel = subscribeInput(view, 'pointercancel', stop);
    stopPressTrackingRef.current = stop;
  }, []);

  const show = useCallback(() => {
    // A pin keeps a hover-opened tooltip in its group: the hand-off then
    // opens the next tooltip at once and leaves the pinned one open.
    hover.cancel();
    if (!isEnabled) {
      return;
    }
    setHeld(true);
    armOutsideDismiss();
    isHoldFromPressRef.current = isTriggerPressedRef.current;
    isHoldInThisTaskRef.current = true;
    triggerRef.current?.ownerDocument.defaultView?.setTimeout(() => {
      isHoldInThisTaskRef.current = false;
    }, 0);
    const latest = latestRef.current;
    if (latest.isOpen !== undefined) {
      latest.onShow?.();
      return;
    }
    showLayer();
  }, [hover, isEnabled, setHeld, armOutsideDismiss, showLayer, latestRef]);

  // Under `clickTrigger: 'toggle'`, whether the tooltip was pinned when the
  // press on the trigger began. The press's click reads it, because a mouse
  // or pen press pins a showing preview at once.
  const pressHeldRef = useRef<boolean | null>(null);

  const handlePointerDown = useCallback(
    (event: PointerEvent) => {
      // A press before the first move ends that arrival too, so a later move
      // over the pressed trigger opens nothing until the pointer leaves.
      isArrivalUnmovedRef.current = false;
      trackTriggerPress();
      if (clickTrigger === 'toggle') {
        const wasHeld = isHeldOpen();
        pressHeldRef.current = wasHeld;
        // A mouse or pen press holds the preview, so the click pins it with
        // no flicker. A press that ends off the trigger with no click lets
        // it go (the show() hold rule). Only a showing preview of an
        // uncontrolled tooltip is held.
        if (
          !wasHeld &&
          isOpen === undefined &&
          latestRef.current.isLayerOpen &&
          event.pointerType !== 'touch' &&
          event.button === 0
        ) {
          isPressHoldingRef.current = true;
          show();
          return;
        }
      }
      // The app's hide() closes a held tooltip. A press neither hides it here
      // nor waits for a tap verdict. A show() in a capture handler of this
      // press runs before this listener. Tie that hold to the press.
      if (isHeldRef.current) {
        if (isHoldInThisTaskRef.current) {
          isHoldFromPressRef.current = true;
        }
        return;
      }
      if (handleTouchPointerDown(event)) {
        // A pen in range starts the hover show before it lands. Left pending,
        // that show opens the layer during the press. The tap then closes it.
        hover.cancelEnter();
        return;
      }
      if (isOpen !== undefined) {
        return;
      }
      clearTimeouts();
      hideLayer();
    },
    [
      handleTouchPointerDown,
      trackTriggerPress,
      clickTrigger,
      isHeldOpen,
      show,
      isOpen,
      latestRef,
      hover,
      clearTimeouts,
      hideLayer,
    ],
  );

  // The trigger's listeners call the committed handlers through this ref, so
  // the trigger ref callback keeps one identity.
  const handlersRef = useCommittedRef({
    handleHover,
    handleMouseEnter,
    handlePointerMove,
    handleMouseLeave,
    handleFocusIn,
    handleFocusOut,
    handleHeldFocusOut,
    handlePointerEnter,
    handlePointerDown,
    focusTrigger,
    isEnabled,
    isOpen,
    dropHold,
    hideNow,
    showNow,
    opensOnFocus,
    presentInterest,
    answerTap,
  });

  // Removes the attached trigger's listeners (the trigger ref callback's
  // cleanup).
  const detachTriggerRef = useRef<(() => void) | null>(null);
  // Set when the trigger detached while the tooltip was disabled: the
  // caller removed the wiring (DropdownMenu's Button while its menu is
  // open), so the next enabled attach reads the focus that arrived meanwhile.
  const wasSuppressedRef = useRef(false);
  // Set by a detach until it settles on the committed flags.
  const isDetachPendingRef = useRef(false);
  // A caller removes the wiring as it disables the tooltip. Close an
  // uncontrolled tooltip then, or the next attach shows a stale tooltip. A
  // detach while enabled, such as a merged ref that changes identity on a
  // re-render, keeps a hovered or held tooltip open.
  const settleDetach = useCallback(() => {
    if (!isDetachPendingRef.current) {
      return;
    }
    isDetachPendingRef.current = false;
    const latest = handlersRef.current;
    if (!latest.isEnabled && latest.isOpen === undefined) {
      wasSuppressedRef.current = true;
      latest.dropHold();
      latest.hideNow();
    }
  }, [handlersRef]);
  // Synchronizes the tooltip's popover with a trigger that detached in this
  // commit. It runs after the insertion Effects write the flags. A detach in a
  // commit that does not render this hook settles in its microtask.
  useIsomorphicLayoutEffect(() => {
    settleDetach();
  });

  // Keeps the input stream of the trigger's window hearing mouse moves
  // (isMouseMove) while a hover can open this tooltip. A hover can open it
  // when a trigger is attached, the tooltip is enabled, and `isOpen` does not
  // control it.
  const mouseMoveHoldRef = useRef<{
    view: Window;
    release: () => void;
  } | null>(null);
  const syncMouseMoveHold = useCallback(() => {
    const latest = handlersRef.current;
    const view =
      latest.isEnabled && latest.isOpen === undefined
        ? (triggerRef.current?.ownerDocument.defaultView ?? null)
        : null;
    const held = mouseMoveHoldRef.current;
    if ((held?.view ?? null) === view) {
      return;
    }
    held?.release();
    mouseMoveHoldRef.current =
      view == null ? null : {view, release: holdMouseMoves(view)};
  }, [handlersRef]);
  const opensOnHover = isEnabled && isOpen === undefined;
  // Effect: follows a change to `isEnabled` or `isOpen` after the trigger
  // attached.
  useEffect(() => {
    syncMouseMoveHold();
  }, [opensOnHover, syncMouseMoveHold]);
  // Effect: releases the hold when the hook unmounts.
  useEffect(
    () => () => {
      mouseMoveHoldRef.current?.release();
      mouseMoveHoldRef.current = null;
    },
    [],
  );

  // Answers, once, the interaction that wanted this tooltip before its layer
  // mounted (the present interest), by the rules its listeners use. It runs
  // when the trigger attaches, and again when that interaction completes
  // after the trigger attached: a tap whose press came first.
  const answerPresentInterest = useCallback(
    (el: HTMLElement) => {
      const focused = el.ownerDocument.activeElement;
      const latest = handlersRef.current;
      const {
        interest,
        tapEvent,
        isArrivalUnmoved,
        hoverStartedAt,
        isTouchPointer,
      } = takePresentInterest(latest.presentInterest?.current);
      if (isTouchPointer != null) {
        // The trigger part saw the last pointer before this tooltip mounted.
        notePointerKind(isTouchPointer);
      }
      if (isArrivalUnmoved && interest == null) {
        // The pointer arrived before this tooltip mounted and has not moved
        // over the trigger since: its next move starts the hover.
        isArrivalUnmovedRef.current = true;
      }
      if (
        latest.isEnabled &&
        latest.isOpen === false &&
        interest === 'focus' &&
        latest.focusTrigger !== 'never' &&
        focused instanceof HTMLElement &&
        el.contains(focused) &&
        latest.opensOnFocus(focused, el)
      ) {
        // Held closed, the focus reports through onShow, as the trigger's
        // focus listener does.
        latestRef.current.onShow?.();
      }
      if (latest.isEnabled && latest.isOpen === undefined) {
        if (interest === 'hover') {
          // The anchor saw the hover before this tooltip mounted.
          latest.handleHover(
            hoverStartedAt == null ? 0 : performance.now() - hoverStartedAt,
          );
        } else if (interest === 'tap') {
          latest.answerTap(tapEvent);
        } else if (
          interest === 'focus' &&
          latest.focusTrigger !== 'never' &&
          focused instanceof HTMLElement &&
          el.contains(focused) &&
          latest.opensOnFocus(focused, el)
        ) {
          latest.showNow();
        }
      }
    },
    [handlersRef, latestRef, notePointerKind],
  );

  // The trigger's ref callback owns every trigger listener, and reads the
  // trigger's state when it attaches and detaches.
  const interactionRef = useCallback(
    (el: HTMLElement | null) => {
      // A caller that reports `null` by hand detaches the trigger, as the
      // returned cleanup does.
      if (el == null) {
        detachTriggerRef.current?.();
        return;
      }
      if (el === triggerRef.current) {
        return;
      }
      detachTriggerRef.current?.();
      const latest = () => handlersRef.current;
      // `pointerenter` runs before the synthesized `mouseenter` a tap produces,
      // which is what lets the hover path know it is looking at a finger.
      const onPointerEnter = (e: PointerEvent) =>
        latest().handlePointerEnter(e);
      const onMouseEnter = () => latest().handleMouseEnter();
      const onPointerMove = (e: MouseEvent) => latest().handlePointerMove(e);
      const onMouseLeave = (e: Event) => latest().handleMouseLeave(e);
      // Press-to-dismiss on a mouse; tap-to-open on a touch pointer.
      const onPointerDown = (e: PointerEvent) => latest().handlePointerDown(e);
      // Focus counts unless focus never opens the tooltip; `auto` decides per
      // event (isFocusForTrigger).
      const onFocusIn = (e: Event) => {
        if (latest().focusTrigger !== 'never') {
          latest().handleFocusIn(e);
        }
      };
      const onFocusOut = (e: Event) => {
        if (latest().focusTrigger !== 'never') {
          latest().handleFocusOut(e);
        }
      };
      // A held tooltip's own focus-leave close, whatever `focusTrigger` is.
      const onHeldFocusOut = (e: FocusEvent) => latest().handleHeldFocusOut(e);
      el.addEventListener('pointerenter', onPointerEnter);
      el.addEventListener('mouseenter', onMouseEnter);
      el.addEventListener('pointermove', onPointerMove);
      el.addEventListener('mousemove', onPointerMove);
      el.addEventListener('mouseleave', onMouseLeave);
      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('focusin', onFocusIn);
      el.addEventListener('focusout', onFocusOut);
      el.addEventListener('focusout', onHeldFocusOut);
      triggerRef.current = el;
      syncMouseMoveHold();

      // A trigger that attaches again after its wiring was removed
      // (DropdownMenu's Button as its menu closes) missed the focus that
      // arrived meanwhile. Show for it only if it would open the tooltip.
      // Returned keyboard focus does; focus returned after a pointer pick does
      // not. Any other attach leaves the tooltip as it is, so a tooltip
      // dismissed with Escape stays closed.
      const focused = el.ownerDocument.activeElement;
      const wasSuppressed = wasSuppressedRef.current;
      if (latest().isEnabled) {
        wasSuppressedRef.current = false;
      }
      if (
        wasSuppressed &&
        latest().isEnabled &&
        latest().isOpen === undefined &&
        latest().focusTrigger !== 'never' &&
        focused instanceof HTMLElement &&
        el.contains(focused) &&
        latest().opensOnFocus(focused, el)
      ) {
        latest().showNow();
      }

      answerPresentInterest(el);

      const detach = () => {
        if (detachTriggerRef.current === detach) {
          detachTriggerRef.current = null;
        }
        el.removeEventListener('pointerenter', onPointerEnter);
        el.removeEventListener('mouseenter', onMouseEnter);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('mousemove', onPointerMove);
        el.removeEventListener('mouseleave', onMouseLeave);
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('focusin', onFocusIn);
        el.removeEventListener('focusout', onFocusOut);
        el.removeEventListener('focusout', onHeldFocusOut);
        stopPressTrackingRef.current?.();
        if (triggerRef.current === el) {
          triggerRef.current = null;
          // React re-attaches a trigger whose ref changes identity in the
          // same commit. The release waits for that, so the window keeps the
          // mouse's last point.
          queueMicrotask(syncMouseMoveHold);
        }
        // This cleanup runs before the commit's insertion Effects write the
        // flags, so the detach settles once they are written.
        isDetachPendingRef.current = true;
        queueMicrotask(settleDetach);
      };
      detachTriggerRef.current = detach;
      return detach;
    },
    [handlersRef, settleDetach, syncMouseMoveHold, answerPresentInterest],
  );

  // Combined ref - shorthand for calling both positionRef and interactionRef
  const ref = useCallback(
    (el: HTMLElement | null) => {
      layerRef(el);
      const detachInteraction = interactionRef(el);
      if (el == null) {
        return;
      }
      return () => {
        detachInteraction?.();
        layerRef(null);
      };
    },
    [layerRef, interactionRef],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimeouts();
    };
  }, [clearTimeouts]);

  // Show on mount when isDefaultOpen is true
  useEffect(() => {
    if (isDefaultOpen) {
      showLayer();
    }
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- mount-only: isDefaultOpen is not reactive
  }, []);

  // Controlled open state — overrides hover/focus triggers
  useEffect(() => {
    if (isOpen === undefined) {
      return;
    }
    if (isOpen) {
      clearTimeouts();
      showLayer();
    } else {
      clearTimeouts();
      // A hold ends when the consumer closes the tooltip.
      dropHold();
      hideLayer();
    }
  }, [isOpen, clearTimeouts, showLayer, hideLayer, dropHold]);

  // Dismiss on Escape (WCAG 1.4.13 — dismissible) through the shared layer
  // stack. A visible tip is the top-most layer, so it takes the press and
  // consumes it: Escape hides the tip and leaves the dialog underneath open.
  // The user presses Escape again to close that. Consuming (rather than also
  // dismissing what is beneath) keeps one rule with no per-component
  // exceptions, and the failure mode is one extra keystroke instead of a
  // dialog closing under someone who only wanted the tip gone.
  //
  // A controlled tooltip stays on the stack and takes the press like any other
  // layer, but answers it by reporting instead of hiding: `isOpen` is the
  // consumer's value, so only their update may change it. Same contract as a
  // controlled Dialog.
  useLayerDismissal({
    // Registered for the hook's lifetime rather than gated on `isLayerOpen`:
    // that state can lag a frame behind the DOM, so a press arriving right after
    // the layer appears would find nothing registered. Because this layer
    // CONSUMES the press, a stale registration would be worse than a missed one
    // — it would silently eat Escapes meant for the dialog underneath — so
    // presence is answered from the DOM at press time instead of from state.
    isActive: true,
    isPresent: () => {
      const el =
        typeof document === 'undefined'
          ? null
          : document.getElementById(layerId);
      if (el == null) {
        return false;
      }
      try {
        return el.matches(':popover-open');
      } catch {
        // Browsers without the Popover API (and some test environments) cannot
        // answer the selector; fall back to the hook's own state.
        return isLayerOpen;
      }
    },
    onDismiss: () => {
      clearTimeouts();
      clearTapOpen();
      dropHold();
      if (isOpen !== undefined) {
        onHide?.();
        return;
      }
      hideLayer();
    },
  });

  // Render function that wraps layer.render with tooltip styling
  const renderTooltip = useCallback(
    (
      children: ReactNode,
      props?: Omit<ContextRenderProps, 'positioning'>,
    ): ReactNode => {
      const renderPlacement = props?.placement ?? placement;
      const renderProps = {
        placement: renderPlacement,
        alignment: props?.alignment ?? alignment,
        offset: spacingVars['--spacing-1'],
        role: 'tooltip',
        xstyle: [popoverXstyle, layerAnimations[renderPlacement]],
        className: themeProps('tooltip').className,
        // Keep the tooltip open while the pointer is over the surface itself
        // (WCAG 1.4.13 hoverable). These sit on the layer container — the
        // element the user actually hovers — not the inner content div, since
        // mouseenter/leave do not bubble.
        onMouseEnter: cancelHide,
        onMouseLeave: scheduleHide,
      };

      return (
        <>
          {renderLayer(
            // React bubbles a press on the surface to the trigger's
            // ancestors, portaled or not. A registered surface counts as
            // something else in the shared interactive-ancestor walk, so a
            // clickable container around the trigger leaves the press alone
            // while document listeners still see it.
            // The hold's announcement reads this element's text.
            <div
              ref={contentRefs}
              // Once the layer is mounted, its content is the trigger's
              // description, so the text renders once.
              id={describes ? descriptionId : undefined}
              // Without a description, the trigger already reads this text
              // (its own label, or a reason it names). A pinned tooltip stays
              // readable: its text is announced and the pinning button
              // controls it.
              aria-hidden={describes || isHoldShown ? undefined : true}
              {...{[dataAttr('media')]: 'inverted'}}
              {...stylex.props(
                // Inline code inside reads it, as in a MediaTheme surface.
                mediaSurfaceMarker,
                styles.content,
                maxWidthValue != null &&
                  dynamicStyles.contentMaxWidth(maxWidthValue),
              )}>
              <div {...stylex.props(styles.side)}>{children}</div>
            </div>,
            {
              ...renderProps,
              // Before the layer first mounts, a hidden copy of the text
              // describes the trigger. The commit that mounts the layer
              // removes it.
              whileUnmounted: describes ? (
                <TooltipDescription id={descriptionId}>
                  {children}
                </TooltipDescription>
              ) : null,
            },
          )}
        </>
      );
    },
    [
      describes,
      descriptionId,
      isHoldShown,
      renderLayer,
      placement,
      alignment,
      maxWidthValue,
      popoverXstyle,
      cancelHide,
      scheduleHide,
      contentRefs,
    ],
  );

  const hide = useCallback(() => {
    clearTimeouts();
    releaseHold();
  }, [clearTimeouts, releaseHold]);

  // A pointer's click has a detail of 1 or more and follows its press. A
  // keyboard or assistive-technology click has none and reads the hold now.
  const toggleClick = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      const pressHeld = pressHeldRef.current;
      pressHeldRef.current = null;
      isPressHoldingRef.current = false;
      const wasHeld =
        event.detail > 0 && pressHeld !== null ? pressHeld : isHeldOpen();
      if (wasHeld) {
        hide();
      } else {
        show();
      }
    },
    [isHeldOpen, hide, show],
  );

  const answerTriggerInterest = useCallback(() => {
    const el = triggerRef.current;
    if (el != null) {
      answerPresentInterest(el);
    }
  }, [answerPresentInterest]);

  const api: TooltipLayerReturn = {
    ref,
    positionRef: layerRef,
    interactionRef,
    anchorId: layerAnchorId,
    describedBy: describes ? descriptionId : '',
    renderTooltip,
    show,
    hide,
    answerPresentInterest: answerTriggerInterest,
    toggleClick,
  };
  // The trigger part reads the committed layer when it attaches its trigger
  // elements. This write runs before any ref callback in the same commit.
  const fallbackLayerRef = useRef<TooltipLayerReturn | null>(null);
  useCommittedRefInto(internals.layerRef ?? fallbackLayerRef, api);

  return api;
}

/** The layer's trigger API, with the call the trigger part makes on it. */
export interface TooltipLayerReturn extends Omit<
  TooltipReturn,
  'triggerProps'
> {
  /** A click on a `clickTrigger: 'toggle'` trigger: pins or closes. */
  toggleClick: (event: ReactMouseEvent<HTMLElement>) => void;
  /**
   * Answers an interaction the trigger part recorded after the trigger attached
   * (a tap whose press came before the layer mounted).
   */
  answerPresentInterest: () => void;
}

/**
 * Mounts a tooltip's layer for the trigger part (`tooltipTrigger`) once the
 * layer module has loaded, and renders the layer in place of the hidden
 * description. The layer writes its trigger API to `internals.layerRef`.
 */
export function TooltipLayerHost({
  options,
  internals,
  renderProps,
  children,
}: {
  options: TooltipOptions;
  internals: TooltipLayerInternals;
  renderProps?: Omit<ContextRenderProps, 'positioning'>;
  children: ReactNode;
}): ReactNode {
  return useTooltip(options, internals).renderTooltip(children, renderProps);
}
