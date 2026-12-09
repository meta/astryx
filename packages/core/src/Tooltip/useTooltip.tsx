// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTooltip.tsx
 * @input Tooltip options, the trigger elements, and the tooltip content
 * @output Exports useTooltip hook with stable trigger refs for hover/focus/tap tooltips
 *   and imperative show() and hide() for an app-built toggle trigger
 * @position Loads with its trigger. It holds the trigger's ids and hidden
 *   description and records the first hover, focus, tap or open request. That
 *   request loads the layer code (`tooltipSurface`), which then answers it.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Tooltip/index.ts
 */

import {
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefCallback,
} from 'react';
import type {
  ContextRenderProps,
  LayerAlignment,
  LayerPlacement,
} from '../Layer/useLayer';
import type {LayerTouchTrigger} from '../Layer/useTouchTrigger';
import {useTapRecognizer} from '../Layer/gestureCounter';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {holdMouseMoves, isMouseMove} from '../utils/inputStream';
import {createModuleLoader} from '../utils/moduleLoader';
import {
  DESCRIPTION_SUFFIX,
  TooltipDescribesContext,
  TooltipDescriptionIdContext,
  TooltipPresentInterestContext,
  type TooltipPresentInterestState,
} from './tooltipPresentInterest';
import {TooltipDescription} from './tooltipDescription';
import type * as TooltipSurfaceModule from './tooltipSurface';
import type {TooltipLayerReturn} from './tooltipSurface';

/**
 * Focus trigger behavior for tooltips
 */
export type TooltipFocusTrigger = 'auto' | 'always' | 'never';

/**
 * Touch trigger behavior for tooltips
 */
export type TooltipTouchTrigger = LayerTouchTrigger;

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
   * Delay before showing on hover (ms)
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
}

// The layer code. The first tooltip a page wants loads it; every later
// tooltip renders from it at once.
const tooltipSurface = createModuleLoader<typeof TooltipSurfaceModule>(
  async () => import('./tooltipSurface'),
);
const readNoSurface = (): typeof TooltipSurfaceModule | null => null;

/**
 * Loads the tooltip layer code now and resolves whether it loaded.
 * @internal For test setup that runs tooltips without the first load.
 */
export async function loadTooltipLayer(): Promise<boolean> {
  return tooltipSurface.tryLoad();
}

/**
 * Whether the tooltip layer code has loaded.
 * @internal For tests of the first load.
 */
export function isTooltipLayerLoaded(): boolean {
  return tooltipSurface.loaded() != null;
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
 * The trigger's ids and hidden description render with the trigger. The
 * layer code loads at the first hover, focus or tap, at `show()`, or at
 * `isOpen` or `isDefaultOpen`, and then answers that interaction.
 *
 * @example
 * ```
 * const tooltip = useTooltip({ placement: 'above' });
 * <Button ref={tooltip.ref} aria-describedby={tooltip.describedBy || undefined}>
 *   Hover me
 * </Button>
 * {tooltip.renderTooltip('Tooltip content')}
 * ```
 */
export function useTooltip(options: TooltipOptions = {}): TooltipReturn {
  const {
    focusTrigger = 'auto',
    isEnabled = true,
    isOpen,
    isDefaultOpen = false,
  } = options;
  // The layer's id. The layer, once loaded, takes it, so the ids below stay.
  const layerId = useId();
  const describes = use(TooltipDescribesContext);
  const givenDescriptionId = use(TooltipDescriptionIdContext);
  const descriptionId = givenDescriptionId ?? `${layerId}${DESCRIPTION_SUFFIX}`;
  const anchorId = `--astryx-layer-${layerId.replace(/:/g, '')}`;
  // A Core component that mounts this tooltip on an interaction passes it.
  const givenInterest = use(TooltipPresentInterestContext);

  const surface = useSyncExternalStore(
    tooltipSurface.subscribe,
    tooltipSurface.loaded,
    readNoSurface,
  );
  // Set once the tooltip is first wanted: it loads the layer code. Once the
  // code has loaded, by this tooltip or another, every tooltip mounts its
  // layer host, whose own listeners then decide each interaction.
  const [isWanted, setIsWanted] = useState(false);
  // A Core component passes an interaction only to a tooltip it mounts for
  // that interaction.
  const isOpenRequested =
    isOpen === true || isDefaultOpen || givenInterest != null;
  if (isOpenRequested && !isWanted) {
    setIsWanted(true);
  }
  const hostsLayer = surface != null;

  // The interaction that wanted the tooltip, until the layer reads it.
  const interestRef = useRef<TooltipPresentInterestState>({
    interest: null,
    tapEvent: null,
    isRead: false,
  });
  // A show() before the layer loaded, run once the layer mounts.
  const isShowPendingRef = useRef(false);
  // The layer's trigger API once it has mounted.
  const layerRef = useRef<TooltipLayerReturn | null>(null);
  // The trigger elements, for the layer to attach once it mounts.
  const interactionElementRef = useRef<HTMLElement | null>(null);
  const positionElementRef = useRef<HTMLElement | null>(null);
  // The detach of each element's attachment on the layer.
  const layerDetachRef = useRef<{
    interaction: (() => void) | null;
    position: (() => void) | null;
  }>({interaction: null, position: null});

  // Effect: syncs with the module loader. An open request (`isOpen`,
  // `isDefaultOpen`, or an interaction a Core component passes) loads the
  // layer code as the tooltip renders; an interaction on the trigger loads
  // it from its listener.
  useEffect(() => {
    if (isWanted && surface == null) {
      void tooltipSurface.tryLoad();
    }
  }, [isWanted, surface]);

  const latestRef = useCommittedRef({isEnabled, isOpen, focusTrigger});
  const tapRecognizer = useTapRecognizer();

  // isMouseMove tells a still mouse's repeated move from a real move only
  // while the window holds its mouse moves. The recorder holds them while a
  // hover can want the tooltip: a trigger is attached, the tooltip is
  // enabled, and `isOpen` does not control it. The layer holds them itself
  // once it mounts.
  const recorderElementRef = useRef<HTMLElement | null>(null);
  const mouseMoveHoldRef = useRef<{view: Window; release: () => void} | null>(
    null,
  );
  const syncMouseMoveHold = useCallback(() => {
    const latest = latestRef.current;
    const view =
      latest.isEnabled && latest.isOpen === undefined
        ? (recorderElementRef.current?.ownerDocument.defaultView ?? null)
        : null;
    const held = mouseMoveHoldRef.current;
    if ((held?.view ?? null) === view) {
      return;
    }
    held?.release();
    mouseMoveHoldRef.current =
      view == null ? null : {view, release: holdMouseMoves(view)};
  }, [latestRef]);
  const opensOnHover = isEnabled && isOpen === undefined;
  // Effect: follows a change to `isEnabled` or `isOpen` after the trigger
  // attached (the window's input stream).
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

  const want = useCallback(
    (interest: 'hover' | 'tap' | 'focus' | null, tapEvent: Event | null) => {
      if (!latestRef.current.isEnabled) {
        return;
      }
      const state = interestRef.current;
      if (interest != null) {
        state.interest = interest;
        state.tapEvent = tapEvent;
      }
      const layer = layerRef.current;
      if (layer != null) {
        // The layer mounted while this interaction was in progress, so its
        // own listeners missed its start: a tap whose press came first.
        if (interest === 'tap') {
          state.isRead = false;
          layer.answerPresentInterest();
        }
        return;
      }
      setIsWanted(true);
      void tooltipSurface.tryLoad();
    },
    [latestRef],
  );
  // Starts the layer code's load at the first intent: a mouse or pen's
  // arrival, a press from any pointer, or focus.
  const startLoad = useCallback(() => {
    if (latestRef.current.isEnabled && layerRef.current == null) {
      void tooltipSurface.tryLoad();
    }
  }, [latestRef]);
  const forget = useCallback((interest: 'hover' | 'focus') => {
    const state = interestRef.current;
    if (!state.isRead && state.interest === interest) {
      state.interest = null;
    }
  }, []);

  const interactionRef = useCallback(
    (el: HTMLElement | null) => {
      if (el == null) {
        layerDetachRef.current.interaction?.();
        layerDetachRef.current.interaction = null;
        interactionElementRef.current = null;
        return;
      }
      interactionElementRef.current = el;
      const layer = layerRef.current;
      if (layer != null) {
        const detach = layer.interactionRef(el) ?? null;
        layerDetachRef.current.interaction = detach;
        return () => {
          detach?.();
          if (interactionElementRef.current === el) {
            interactionElementRef.current = null;
          }
        };
      }
      // Until the layer mounts, these listeners record the interaction that
      // wants the tooltip, by the rules the layer's own listeners use: a
      // hover starts at the first move after the pointer arrives, a tap at
      // its click, and focus at its arrival on the trigger.
      let isArrivalUnmoved = false;
      const onMouseEnter = (event: MouseEvent) => {
        isArrivalUnmoved =
          (event as Partial<PointerEvent>).pointerType !== 'touch';
        interestRef.current.isArrivalUnmoved = isArrivalUnmoved;
        if (isArrivalUnmoved) {
          startLoad();
        }
      };
      const onPointerMove = (event: MouseEvent) => {
        if (
          !isArrivalUnmoved ||
          (event as Partial<PointerEvent>).pointerType === 'touch' ||
          !isMouseMove(event)
        ) {
          return;
        }
        isArrivalUnmoved = false;
        interestRef.current.isArrivalUnmoved = false;
        if (latestRef.current.isOpen === undefined) {
          want('hover', null);
        }
      };
      const onMouseLeave = () => {
        isArrivalUnmoved = false;
        interestRef.current.isArrivalUnmoved = false;
        forget('hover');
      };
      const onPointerDown = (event: PointerEvent) => {
        startLoad();
        if (latestRef.current.isOpen !== undefined) {
          tapRecognizer.forget();
          return;
        }
        const isTouch = tapRecognizer.press(event, el, tapEvent =>
          want('tap', tapEvent),
        );
        // A mouse press ends a hover, as it does once the layer mounts.
        if (!isTouch) {
          isArrivalUnmoved = false;
          interestRef.current.isArrivalUnmoved = false;
          forget('hover');
        }
      };
      const onFocusIn = () => {
        // A tapped trigger's focus belongs to the tap.
        if (
          latestRef.current.focusTrigger !== 'never' &&
          latestRef.current.isOpen !== true &&
          !tapRecognizer.isTouchPressCurrent()
        ) {
          want('focus', null);
        }
      };
      const onFocusOut = () => forget('focus');
      el.addEventListener('mouseenter', onMouseEnter);
      el.addEventListener('pointermove', onPointerMove);
      el.addEventListener('mousemove', onPointerMove);
      el.addEventListener('mouseleave', onMouseLeave);
      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('focusin', onFocusIn);
      el.addEventListener('focusout', onFocusOut);
      recorderElementRef.current = el;
      syncMouseMoveHold();
      const detachRecorder = () => {
        el.removeEventListener('mouseenter', onMouseEnter);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('mousemove', onPointerMove);
        el.removeEventListener('mouseleave', onMouseLeave);
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('focusin', onFocusIn);
        el.removeEventListener('focusout', onFocusOut);
        if (recorderElementRef.current === el) {
          recorderElementRef.current = null;
          syncMouseMoveHold();
        }
      };
      // The layer takes over from the recorder when it mounts.
      layerDetachRef.current.interaction = detachRecorder;
      return () => {
        layerDetachRef.current.interaction?.();
        layerDetachRef.current.interaction = null;
        if (interactionElementRef.current === el) {
          interactionElementRef.current = null;
        }
      };
    },
    [latestRef, want, forget, startLoad, tapRecognizer, syncMouseMoveHold],
  );

  const positionRef = useCallback((el: HTMLElement | null) => {
    if (el == null) {
      layerDetachRef.current.position?.();
      layerDetachRef.current.position = null;
      positionElementRef.current = null;
      return;
    }
    positionElementRef.current = el;
    const detach = layerRef.current?.positionRef(el) ?? null;
    layerDetachRef.current.position = detach;
    return () => {
      layerDetachRef.current.position?.();
      layerDetachRef.current.position = null;
      if (positionElementRef.current === el) {
        positionElementRef.current = null;
      }
    };
  }, []);

  const ref = useCallback(
    (el: HTMLElement | null) => {
      const detachPosition = positionRef(el);
      const detachInteraction = interactionRef(el);
      if (el == null) {
        return;
      }
      return () => {
        detachInteraction?.();
        detachPosition?.();
      };
    },
    [positionRef, interactionRef],
  );

  // The layer attaches the trigger elements this hook holds, and answers a
  // pending show().
  const [connection] = useState(() => ({
    connect(layer: TooltipLayerReturn | null) {
      const previous = layerRef.current;
      if (layer === previous) {
        return;
      }
      layerRef.current = layer;
      const detach = layerDetachRef.current;
      if (layer == null) {
        detach.interaction?.();
        detach.position?.();
        detach.interaction = null;
        detach.position = null;
        return;
      }
      if (
        previous != null &&
        previous.interactionRef === layer.interactionRef &&
        previous.positionRef === layer.positionRef
      ) {
        return;
      }
      // The layer attaches before the recorder detaches, so the window's
      // mouse-move hold never lapses between them.
      const position = positionElementRef.current;
      const interaction = interactionElementRef.current;
      const previousDetach = {...detach};
      detach.position =
        position == null ? null : (layer.positionRef(position) ?? null);
      detach.interaction =
        interaction == null
          ? null
          : (layer.interactionRef(interaction) ?? null);
      previousDetach.interaction?.();
      previousDetach.position?.();
      if (isShowPendingRef.current) {
        isShowPendingRef.current = false;
        layer.show();
      }
    },
  }));

  const show = useCallback(() => {
    const layer = layerRef.current;
    if (layer != null) {
      layer.show();
      return;
    }
    if (!latestRef.current.isEnabled) {
      return;
    }
    isShowPendingRef.current = true;
    want(null, null);
  }, [latestRef, want]);

  const hide = useCallback(() => {
    isShowPendingRef.current = false;
    layerRef.current?.hide();
  }, []);

  const renderTooltip = (
    children: ReactNode,
    props?: Omit<ContextRenderProps, 'positioning'>,
  ): ReactNode => {
    if (hostsLayer) {
      const Host = surface.TooltipLayerHost;
      return (
        <Host
          options={options}
          internals={{
            id: layerId,
            describes,
            descriptionId,
            presentInterest: givenInterest ?? interestRef,
          }}
          connection={connection}
          renderProps={props}>
          {children}
        </Host>
      );
    }
    // Before the layer code loads, a hidden copy of the text describes the
    // trigger, as it does until the layer first mounts.
    return describes ? (
      <TooltipDescription id={descriptionId}>{children}</TooltipDescription>
    ) : null;
  };

  return {
    ref,
    positionRef,
    interactionRef,
    anchorId,
    describedBy: describes ? descriptionId : '',
    renderTooltip,
    show,
    hide,
  };
}
