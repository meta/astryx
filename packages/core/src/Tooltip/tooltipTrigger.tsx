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
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type {ContextRenderProps} from '../Layer/useLayer';
import {LayerPositionMarker} from '../Layer/layerPositionMarker';
import {useTapRecognizer, TOUCH_POINTER_TYPES} from '../Layer/gestureCounter';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {holdMouseMoves, subscribeInput} from '../utils/inputStream';
import {createModuleLoader} from '../utils/moduleLoader';
import {warnOnce} from '../utils/devWarning';
import {resolveFocusTrigger} from '../utils/triggerFocus';
import {
  DESCRIPTION_SUFFIX,
  TooltipDescribesContext,
  TooltipDescriptionIdContext,
  TooltipPresentInterestContext,
  type TooltipPresentInterestState,
  registerTooltipTrigger,
} from './tooltipPresentInterest';
import {TooltipDescription} from './tooltipDescription';
import {
  createTooltipIntentRecorder,
  type TooltipIntent,
} from './tooltipIntentRecorder';
import type * as TooltipLayerModule from './useTooltip';
import type {
  TooltipLayerReturn,
  TooltipOptions,
  TooltipReturn,
  TooltipTriggerProps,
} from './useTooltip';

// The layer module. The first tooltip a page wants loads it; every tooltip
// on the page then mounts its layer from it. A failed load opens no tooltip,
// drops the held interaction and keeps the hidden description on the trigger.
// The loader keeps no failure, so the trigger's next intent loads the module
// again.
const tooltipLayer = createModuleLoader<typeof TooltipLayerModule>(
  async () => import('./useTooltip'),
  {
    onLoadFailure: () =>
      warnOnce(
        'tooltip-layer-load',
        'Tooltip',
        'The tooltip layer did not load, so no tooltip opened. The trigger ' +
          'keeps its description, and its next hover, focus or tap loads the ' +
          'layer again.',
      ),
  },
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
 * The WAI-ARIA button pattern's keys on an element that is not a button:
 * Enter clicks on its press, and Space on its release. Neither scrolls the
 * page.
 */
function handleButtonKey(event: KeyboardEvent<HTMLElement>): void {
  const {key} = event;
  if (key === ' ' || key === 'Enter') {
    event.preventDefault();
    if (event.type === (key === ' ' ? 'keyup' : 'keydown') && !event.repeat) {
      event.currentTarget.click();
    }
  }
}

/** An attached trigger element and how to release it. */
interface TriggerAttachment {
  el: HTMLElement;
  /** What the element is attached to: the layer, or the pre-load recorder. */
  key: unknown;
  release: (() => void) | null;
}

/**
 * Attaches `el` through `attach`, after it releases the element the slot
 * held. `null` only releases. The same element with the same `key` stays
 * attached. Returns the cleanup a ref callback hands to React.
 */
function attachTrigger(
  slot: {current: TriggerAttachment | null},
  el: HTMLElement | null,
  key: unknown,
  attach: () => (() => void) | null,
): (() => void) | undefined {
  const current = slot.current;
  if (el == null) {
    current?.release?.();
    slot.current = null;
    return undefined;
  }
  let attachment = current;
  if (attachment == null || attachment.el !== el || attachment.key !== key) {
    current?.release?.();
    slot.current = null;
    attachment = {el, key, release: attach()};
    slot.current = attachment;
  }
  const attached = attachment;
  return () => {
    if (slot.current === attached) {
      attached.release?.();
      slot.current = null;
    }
  };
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
    clickTrigger,
    isEnabled = true,
    isOpen,
    isDefaultOpen = false,
  } = options;
  const isToggle = clickTrigger === 'toggle' && isEnabled;
  // Under 'toggle': whether a click or show() pinned the tooltip, as the
  // layer reports it, and whether the trigger needs the button role and keys.
  const [isPinned, setIsPinned] = useState(false);
  const [isNotButton, setIsNotButton] = useState(false);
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
  const isLayerLoaded = layerModule != null;
  // Counts the renders in which the tooltip turns enabled. A caller can
  // render the layer only while the tooltip is enabled, so a new count gives
  // the trigger to the layer that mounts with it. A disabled tooltip keeps
  // its trigger where it is, as before it was disabled.
  const [enabling, setEnabling] = useState({isEnabled, count: 0});
  let enabledCount = enabling.count;
  if (enabling.isEnabled !== isEnabled) {
    enabledCount = isEnabled ? enabling.count + 1 : enabling.count;
    setEnabling({isEnabled, count: enabledCount});
  }
  // Until the layer has the trigger, the trigger refs change when these
  // change, so the ref callback that attaches the trigger applies them. When
  // the layer module has loaded, the refs change once more and hand the
  // trigger to the layer once it mounts. A trigger whose layer has not
  // mounted keeps the recorder, which needs the window's mouse moves held.
  const recorderHoldsMouseMoves = isEnabled && isOpen === undefined;
  // A Core component passes an interaction only to a tooltip it mounts for
  // that interaction.
  const recorderStartsLoad =
    !isLayerLoaded &&
    (isOpen === true || isDefaultOpen || givenInterest != null);

  // The interaction that wanted the tooltip, until the layer reads it.
  const interestRef = useRef<TooltipPresentInterestState>({
    interest: null,
    tapEvent: null,
    isRead: false,
  });
  // A show() before the layer loaded, run once the layer has the trigger.
  const isShowPendingRef = useRef(false);
  // The layer's trigger API. The layer writes it in the commit that mounts it,
  // before the ref callbacks of that commit run.
  const layerRef = useRef<TooltipLayerReturn | null>(null);
  // Set when a caller removes the trigger's wiring as it disables the
  // tooltip (DropdownMenu's Button while its menu is open). The caller can
  // also unmount the layer then, and a new layer does not know that the
  // trigger missed the focus that arrived meanwhile.
  const wasSuppressedRef = useRef(false);
  const latestRef = useCommittedRef({
    isEnabled,
    isOpen,
    focusTrigger,
    onShow: options.onShow,
  });
  const tapRecognizer = useTapRecognizer();

  // Starts the layer module's load at the first intent: a mouse or pen's
  // arrival, a press from any pointer, focus, or an open request.
  // A failed load drops the held interaction, so a later load does not
  // answer it.
  const loadLayer = useCallback(() => {
    void tooltipLayer.tryLoad().then(isLoaded => {
      if (!isLoaded) {
        const state = interestRef.current;
        state.interest = null;
        state.tapEvent = null;
        state.isArrivalUnmoved = false;
        isShowPendingRef.current = false;
      }
    });
  }, []);
  const startLoad = useCallback(() => {
    if (latestRef.current.isEnabled && layerRef.current == null) {
      loadLayer();
    }
  }, [latestRef, loadLayer]);
  const forget = useCallback((interest: 'hover' | 'focus') => {
    const state = interestRef.current;
    if (!state.isRead && state.interest === interest) {
      state.interest = null;
    }
  }, []);
  const want = useCallback(
    (interest: TooltipIntent | null, tapEvent: Event | null) => {
      if (!latestRef.current.isEnabled) {
        return;
      }
      const state = interestRef.current;
      if (interest != null) {
        state.interest = interest;
        state.tapEvent = tapEvent;
        state.isArrivalUnmoved = false;
        if (interest === 'hover') {
          state.hoverStartedAt = performance.now();
        }
      }
      const layer = layerRef.current;
      if (layer != null) {
        // The layer took the trigger while this interaction was in progress,
        // so its own listeners missed its start: a tap whose press came
        // first.
        if (interest === 'tap') {
          state.isRead = false;
          layer.answerPresentInterest();
        }
        return;
      }
      loadLayer();
    },
    [latestRef, loadLayer],
  );

  // The element each trigger ref holds and how to release it. A caller can
  // attach a trigger as a ref callback (React calls the returned cleanup) or
  // by hand (the caller passes null to detach), so both paths release here.
  // Attaching the same element again in the same state does nothing.
  const interactionAttachmentRef = useRef<TriggerAttachment | null>(null);
  const positionAttachmentRef = useRef<TriggerAttachment | null>(null);
  // The trigger's record for the cut-label check. It holds from the first
  // render, before the layer loads, so the first tooltip on a page counts.
  const triggerRecordRef = useRef<TriggerAttachment | null>(null);

  const attachRecorder = useCallback(
    (el: HTMLElement): (() => void) => {
      if (recorderStartsLoad) {
        startLoad();
      }
      const view = el.ownerDocument.defaultView;
      // A scroll before the load drops a held hover or focus.
      // A browser sends a scroll event in the frame after its scroll, before
      // that frame's animation frame callbacks. So until the first animation
      // frame of an intent, a scroll event can also report a scroll from
      // before the intent. Such an event drops the intent only when the
      // trigger has moved since the intent. An intent on a trigger out of view
      // skips these early events, because a focus scrolls its trigger into
      // view.
      let stopScrollWatch: (() => void) | null = null;
      let isScrollWatchArmed = false;
      let armFrame: number | null = null;
      let placeAtIntent: string | null = null;
      // Where the trigger is on the page, or null when it is not in view.
      const placeOf = () => {
        const rect = el.getBoundingClientRect();
        return view != null &&
          rect.top >= 0 &&
          rect.left >= 0 &&
          rect.bottom <= view.innerHeight &&
          rect.right <= view.innerWidth &&
          // A DOM without layout, such as jsdom, has no elementFromPoint.
          el.contains(
            el.ownerDocument.elementFromPoint?.(
              rect.left + rect.width / 2,
              rect.top + rect.height / 2,
            ) ?? null,
          )
          ? `${rect.x} ${rect.y} ${view.scrollX} ${view.scrollY}`
          : null;
      };
      const onScroll = () => {
        if (
          !isScrollWatchArmed &&
          (placeAtIntent == null || placeAtIntent === placeOf())
        ) {
          return;
        }
        forget('hover');
        forget('focus');
      };
      const watchScroll = (scrollView: Window) => {
        isScrollWatchArmed = false;
        placeAtIntent = placeOf();
        if (armFrame != null) {
          scrollView.cancelAnimationFrame?.(armFrame);
        }
        // A window with no animation frames, such as a plain jsdom one, has
        // no frame to wait for, so the watch arms at once.
        armFrame =
          scrollView.requestAnimationFrame?.(() => {
            armFrame = null;
            isScrollWatchArmed = true;
          }) ?? null;
        isScrollWatchArmed = armFrame == null;
        stopScrollWatch ??= subscribeInput(scrollView, 'scroll', onScroll);
      };
      // Until the layer has the trigger, these listeners record the
      // interaction that wants the tooltip (tooltipIntentRecorder).
      const recorder = createTooltipIntentRecorder({
        canPress: () =>
          latestRef.current.isEnabled && latestRef.current.isOpen === undefined,
        isFocusIntent: () =>
          resolveFocusTrigger(latestRef.current.focusTrigger) !== 'none' &&
          latestRef.current.isOpen !== true,
        want: (interest, tapEvent) => {
          want(interest, tapEvent);
          if (
            interest !== 'tap' &&
            view != null &&
            latestRef.current.isEnabled
          ) {
            watchScroll(view);
          }
        },
        forget,
        tapRecognizer,
        hover: interestRef.current,
      });
      // The layer starts a hover only at a move after the pointer's arrival.
      // An arrival the layer did not see is handed to it with the interaction.
      // A tap also sends `mouseenter`, after its pointer events, so the
      // pointer kind comes from the pointer events, as the layer reads it.
      const onPointerEnter = (event: PointerEvent) => {
        interestRef.current.isTouchPointer = event.pointerType === 'touch';
      };
      const onMouseEnter = () => {
        const isArrival = interestRef.current.isTouchPointer !== true;
        interestRef.current.isArrivalUnmoved = isArrival;
        if (isArrival) {
          startLoad();
        }
      };
      const onPointerMove = (event: MouseEvent) => recorder.move(event);
      const onMouseLeave = () => {
        interestRef.current.isArrivalUnmoved = false;
        recorder.leave();
      };
      const onPointerDown = (event: PointerEvent) => {
        startLoad();
        interestRef.current.isArrivalUnmoved = false;
        interestRef.current.isTouchPointer = TOUCH_POINTER_TYPES.has(
          event.pointerType,
        );
        recorder.press(event, el);
      };
      const onFocusIn = (event: FocusEvent) => recorder.focus(event.target);
      const onFocusOut = () => recorder.blur();
      el.addEventListener('pointerenter', onPointerEnter);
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
        ? holdMouseMoves(view)
        : null;
      return () => {
        el.removeEventListener('pointerenter', onPointerEnter);
        el.removeEventListener('mouseenter', onMouseEnter);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('mousemove', onPointerMove);
        el.removeEventListener('mouseleave', onMouseLeave);
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('focusin', onFocusIn);
        el.removeEventListener('focusout', onFocusOut);
        stopScrollWatch?.();
        if (armFrame != null) {
          view?.cancelAnimationFrame?.(armFrame);
        }
        releaseMouseMoves?.();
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

  const noteSuppressedDetach = useCallback(() => {
    const latest = latestRef.current;
    if (!latest.isEnabled && latest.isOpen === undefined) {
      wasSuppressedRef.current = true;
    }
  }, [latestRef]);

  const interactionRef = useCallback(
    (el: HTMLElement | null) => {
      const layer = isLayerLoaded ? layerRef.current : null;
      // The layer's trigger API is a new object each render, but its ref
      // callbacks are stable, so they say whether the attachment changed.
      const key = layer?.interactionRef ?? attachRecorder;
      // A describing tooltip records its trigger. The cut-label check reads
      // that record, because a tooltip that repeats the name sets no
      // aria-describedby. It counts only while it can open on keyboard focus:
      // not turned off, not `focusTrigger="none"`, and not held closed. A
      // controlled tooltip that can ask to open (`onShow`) still counts.
      const releaseRecord = attachTrigger(
        triggerRecordRef,
        describes ? el : null,
        descriptionId,
        () =>
          registerTooltipTrigger(
            el as HTMLElement,
            () =>
              latestRef.current.isEnabled &&
              resolveFocusTrigger(latestRef.current.focusTrigger) !== 'none' &&
              !(
                latestRef.current.isOpen === false &&
                latestRef.current.onShow == null
              ),
            descriptionId,
          ),
      );
      const releaseTrigger = attachTrigger(
        interactionAttachmentRef,
        el,
        key,
        () => {
          if (layer == null) {
            return attachRecorder(el as HTMLElement);
          }
          if (wasSuppressedRef.current && latestRef.current.isEnabled) {
            wasSuppressedRef.current = false;
            // The layer answers the focus that the trigger missed as a focus
            // before the layer had the trigger: only keyboard focus still on
            // the trigger shows the tooltip.
            if (givenInterest == null) {
              const state = interestRef.current;
              state.interest = 'focus';
              state.tapEvent = null;
              state.isRead = false;
            }
          }
          const detach = layer.interactionRef(el);
          if (isShowPendingRef.current) {
            isShowPendingRef.current = false;
            layer.show();
          }
          const release =
            typeof detach === 'function'
              ? detach
              : () => layer.interactionRef(null);
          return () => {
            release();
            // The release runs before this commit writes the flags.
            queueMicrotask(noteSuppressedDetach);
          };
        },
      );
      return releaseTrigger == null
        ? undefined
        : () => {
            releaseRecord?.();
            releaseTrigger();
          };
    },
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- enabledCount only makes the trigger attach again
    [
      isLayerLoaded,
      enabledCount,
      attachRecorder,
      noteSuppressedDetach,
      latestRef,
      givenInterest,
      describes,
      descriptionId,
    ],
  );

  const positionRef = useCallback(
    (el: HTMLElement | null) => {
      const layer = isLayerLoaded ? layerRef.current : null;
      return attachTrigger(
        positionAttachmentRef,
        el,
        layer?.positionRef,
        () => {
          if (layer == null) {
            return null;
          }
          const detach = layer.positionRef(el);
          return typeof detach === 'function'
            ? detach
            : () => layer.positionRef(null);
        },
      );
    },
    // eslint-disable-next-line @eslint-react/exhaustive-deps -- enabledCount only makes the trigger attach again
    [isLayerLoaded, enabledCount],
  );

  const ref = useCallback(
    (el: HTMLElement | null) => {
      const detachPosition = positionRef(el);
      const detachInteraction = interactionRef(el);
      if (el == null) {
        return;
      }
      if (clickTrigger === 'toggle') {
        setIsNotButton(
          !el.matches(
            'button,input:is([type=button],[type=submit],[type=reset],[type=image])',
          ),
        );
      }
      return () => {
        detachInteraction?.();
        detachPosition?.();
      };
    },
    [positionRef, interactionRef, clickTrigger],
  );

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
            layerRef,
            onPinChange: setIsPinned,
          }}
          renderProps={props}>
          {children}
        </TooltipLayerHost>
      );
    }
    // Before the layer module loads, a hidden copy of the text describes the
    // trigger, as it does until the layer first mounts. The layer's position
    // marker follows it, as it does once the layer renders, so styles that
    // read sibling order, such as `:last-child`, match the same.
    return (
      <>
        {describes ? (
          <TooltipDescription id={descriptionId}>{children}</TooltipDescription>
        ) : null}
        <LayerPositionMarker />
      </>
    );
  };

  const describedBy = describes ? descriptionId : '';
  const triggerProps: TooltipTriggerProps = {
    ref,
    'aria-describedby': describedBy || undefined,
  };
  if (isToggle) {
    triggerProps['aria-expanded'] = isPinned && isOpen !== false;
    // Before the layer loads, a click shows the tooltip once it has.
    triggerProps.onClick = event =>
      layerRef.current ? layerRef.current.toggleClick(event) : show();
    if (isNotButton) {
      triggerProps.role = 'button';
      triggerProps.tabIndex = 0;
      triggerProps.onKeyDown = triggerProps.onKeyUp = handleButtonKey;
    }
  }

  return {
    ref,
    positionRef,
    interactionRef,
    anchorId,
    describedBy,
    renderTooltip,
    show,
    hide,
    triggerProps,
  };
}
