// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tooltipTrigger.tsx
 * @input Tooltip options, the trigger elements, and the tooltip content
 * @output Exports useTooltip hook with stable trigger refs for hover/focus/tap tooltips
 *   and imperative show() and hide() for an app-built toggle trigger
 * @position Loads with its trigger. It holds the trigger's ids and hidden
 *   description and records the first hover, focus, tap or open request. That
 *   request loads the layer module (`useTooltip`), which then answers it.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Tooltip/index.ts
 * - /packages/core/src/Tooltip/useTooltip.tsx
 */

import {
  use,
  useCallback,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type {ContextRenderProps} from '../Layer/useLayer';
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
import type * as TooltipLayerModule from './useTooltip';
import type {
  TooltipLayerConnection,
  TooltipLayerReturn,
  TooltipOptions,
  TooltipReturn,
} from './useTooltip';

// The layer module. The first tooltip a page wants loads it; every tooltip
// on the page then mounts its layer from it.
const tooltipLayer = createModuleLoader<typeof TooltipLayerModule>(
  async () => import('./useTooltip'),
);
const readNoLayer = (): typeof TooltipLayerModule | null => null;

/**
 * Loads the tooltip layer module now and resolves whether it loaded.
 * @internal For test setup that runs tooltips without the first load.
 */
export async function loadTooltipLayer(): Promise<boolean> {
  return tooltipLayer.tryLoad();
}

/**
 * Whether the tooltip layer module has loaded.
 * @internal For tests of the first load.
 */
export function isTooltipLayerLoaded(): boolean {
  return tooltipLayer.loaded() != null;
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
 * layer module loads at the trigger's first hover, focus or press, at
 * `show()`, or at `isOpen` or `isDefaultOpen`, and then answers that
 * interaction.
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

  const layerModule = useSyncExternalStore(
    tooltipLayer.subscribe,
    tooltipLayer.loaded,
    readNoLayer,
  );
  // Until the layer module loads, the trigger refs change when these change,
  // so the ref callback that attaches the trigger applies them. Once it has
  // loaded, the layer applies them and the refs stay stable.
  const recorderHoldsMouseMoves =
    layerModule == null && isEnabled && isOpen === undefined;
  // A Core component passes an interaction only to a tooltip it mounts for
  // that interaction.
  const recorderStartsLoad =
    layerModule == null &&
    (isOpen === true || isDefaultOpen || givenInterest != null);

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
  // The detach of each element's attachment: the recorder's, then the layer's.
  const layerDetachRef = useRef<{
    interaction: (() => void) | null;
    position: (() => void) | null;
  }>({interaction: null, position: null});

  const latestRef = useCommittedRef({isEnabled, isOpen, focusTrigger});
  const tapRecognizer = useTapRecognizer();

  // Starts the layer module's load at the first intent: a mouse or pen's
  // arrival, a press from any pointer, focus, or an open request.
  const startLoad = useCallback(() => {
    if (latestRef.current.isEnabled && layerRef.current == null) {
      void tooltipLayer.tryLoad();
    }
  }, [latestRef]);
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
      void tooltipLayer.tryLoad();
    },
    [latestRef],
  );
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
      if (recorderStartsLoad) {
        startLoad();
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
      // isMouseMove tells a still mouse's repeated move from a real move only
      // while the window holds its mouse moves.
      const releaseMouseMoves = recorderHoldsMouseMoves
        ? holdMouseMoves(el.ownerDocument.defaultView)
        : null;
      const detachRecorder = () => {
        el.removeEventListener('mouseenter', onMouseEnter);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('mousemove', onPointerMove);
        el.removeEventListener('mouseleave', onMouseLeave);
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('focusin', onFocusIn);
        el.removeEventListener('focusout', onFocusOut);
        releaseMouseMoves?.();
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
    [
      latestRef,
      want,
      forget,
      startLoad,
      tapRecognizer,
      recorderHoldsMouseMoves,
      recorderStartsLoad,
    ],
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
  const [connection] = useState<TooltipLayerConnection>(() => ({
    connect(layer) {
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
    if (layerModule != null) {
      const {TooltipLayerHost} = layerModule;
      return (
        <TooltipLayerHost
          options={options}
          internals={{
            id: layerId,
            describes,
            descriptionId,
            presentInterest: givenInterest ?? interestRef,
            connection,
          }}
          renderProps={props}>
          {children}
        </TooltipLayerHost>
      );
    }
    // Before the layer module loads, a hidden copy of the text describes the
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
