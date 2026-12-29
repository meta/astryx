// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useSelectorPresentation.ts
 * @input Uses the shared adaptive presentation policy and usePopoverInternal
 * @output Coordinates popover and bottom-sheet disclosure state
 * @position Internal presentation controller shared by Selector and MultiSelector
 */

import {
  useCallback,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import {useCommittedRef, useCommittedRefInto} from '../hooks/useCommittedRef';
import {
  usePopoverInternal,
  type InternalPopoverOptions,
  type UsePopoverReturn,
} from '../Popover/usePopover';
import {
  useAdaptivePresentation,
  type AdaptivePresentation,
  type ResolvedAdaptivePresentation,
} from '../hooks/useAdaptivePresentation';
import type {InteractionModalityTracking} from '../utils/interactionModality';
import {useFocusReturnVisibility} from '../hooks/useFocusReturnVisibility';
import {useOutsidePress} from '../Layer/outsidePress';
import {
  afterGestureClick,
  currentGesture,
  currentGestureHasClicked,
} from '../Layer/gestureCounter';
import {
  containsAlongFlatTree,
  deepActiveElement,
  shadowRootsOutward,
} from '../utils/flatTree';
import {hideRingBeforeInput} from '../utils/focusReturn';
import {isShadowRoot} from '../utils/nodeType';
import {
  createPresentationHold,
  usePresentationHold,
} from '../Layer/presentationHold';
import {loadSelectorBottomSheet} from './SelectorBottomSheet';

interface UseSelectorPresentationOptions {
  presentation: AdaptivePresentation;
  onHide: () => void;
  onShow: (presentation: ResolvedAdaptivePresentation) => void;
  popoverOptions: Omit<InternalPopoverOptions, 'onHide' | 'onShow'>;
  triggerRef: RefObject<HTMLElement | null>;
  /** The listbox element, which the returned `attachListbox` keeps. */
  listboxRef: RefObject<HTMLDivElement | null>;
  /**
   * The component's one modality tracking, its `ref` attached to the trigger,
   * so the returned trigger's ring follows the trigger's own document.
   */
  triggerModality: Pick<InteractionModalityTracking, 'readModality'>;
  /**
   * Return focus to the trigger on every close, even when a press already
   * moved focus to another element. A caller-rendered trigger needs this
   * (spec:AST-055 AR3); the built-in trigger leaves focus where the press put
   * it (spec:Popover AR4).
   */
  isFocusReturnAlways?: boolean;
}

interface SelectorPresentationController {
  activePresentation: ResolvedAdaptivePresentation;
  /** The listbox's `ref`: keeps `listboxRef` and `isListboxMounted`. */
  attachListbox: (node: HTMLDivElement | null) => void;
  hide: () => void;
  /** Whether the listbox is in the document. */
  isListboxMounted: boolean;
  /**
   * Whether the trigger names the listbox (`aria-controls`). A closed sheet
   * trigger names none, so its ARIA is the same before and after the frame
   * loads. An open one names the listbox once the frame renders it.
   */
  isListboxNamed: boolean;
  /**
   * Whether the list is open and in the document (`aria-expanded`). An open
   * the sheet's frame has not rendered yet is a held intent, not an open list.
   */
  isListShown: boolean;
  isOpen: boolean;
  isSheetOpen: boolean;
  isSheetPresented: boolean;
  isTriggerFocusRingSuppressed: boolean;
  onSheetOpenChange: (isOpen: boolean) => void;
  onTriggerFocus: (event: FocusEvent<HTMLElement>) => void;
  popover: UsePopoverReturn;
  /** Starts loading the bottom sheet when the sheet presents the list. */
  preloadSheet: () => void;
  /** The same, for a mouse or pen entering the trigger. */
  preloadSheetOnPointerEnter: (event: {readonly pointerType: string}) => void;
  show: () => boolean;
}

/** The browser light-dismisses the list; the press watch only reports. */
function closesNothing(): void {}

export function useSelectorPresentation({
  presentation,
  onHide,
  onShow,
  popoverOptions,
  triggerRef,
  listboxRef,
  triggerModality,
  isFocusReturnAlways = false,
}: UseSelectorPresentationOptions): SelectorPresentationController {
  const resolvedPresentation = useAdaptivePresentation(presentation);
  // The layer runtime's presentation holds (Layer/presentationHold): the
  // presentation an opening chose, taken as it shows; and the sheet, held from
  // the render that opens it until its close settles. BottomSheet owns its
  // exit animation and final-focus handoff, so the sheet stays mounted after
  // the controlled open state turns false until that handoff reaches the
  // trigger; then consumers may remove the hidden surface tree.
  const [activePresentationHold] = useState(() =>
    createPresentationHold<ResolvedAdaptivePresentation>(),
  );
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isSheetOpenRef = useRef(false);
  const {isHeld: isSheetPresented, release: releaseSheet} = usePresentationHold(
    {isOpen: isSheetOpen, presentation: true},
  );
  // The layer's popover ref callback can show the popover in the same commit.
  const onHideRef = useCommittedRef(onHide);
  const onShowRef = useCommittedRef(onShow);
  const didShowPopoverRef = useRef(false);
  // The popover's own ref to the open list's container. The hide reads it to
  // tell focus that is still inside the list from focus that moved elsewhere.
  // The hook writes it below, once the popover exists.
  const popoverContentRef = useRef<RefObject<HTMLDivElement | null> | null>(
    null,
  );
  const {
    isFocusRingSuppressed,
    onFocusReturnTargetFocus,
    prepareFocusReturn,
    resetFocusReturn,
  } = useFocusReturnVisibility(triggerModality);
  // A press inside the list, such as a pick, can focus a container around it,
  // such as a dialog's content box. The person did not choose that focus.
  const isLastPressInListRef = useRef(false);
  // The gesture of the last press while the list was open.
  const lastPressGestureRef = useRef<number | null>(null);
  const pressWatch = useOutsidePress();
  // Cancels the focus check that waits for the closing press's click.
  const cancelClickFocusCheckRef = useRef<() => void>(() => {});

  const returnFocusUnlessElsewhere = useCallback(
    (isPressInList: boolean, list: HTMLElement | null) => {
      const trigger = triggerRef.current;
      // A light dismiss by a press on another control has already moved focus
      // there. Taking it back would send the next key to this closed Selector.
      // Escape, a press inside the list, or a press on nothing focusable returns
      // focus to the trigger. So does a press on a container around the list
      // that is no Tab stop, such as one with `tabIndex={-1}`.
      // Read through open shadow roots: the document reports a root's host.
      const active = deepActiveElement(document);
      // The press inside the list explains focus only while that focus still
      // holds the list. A later key can move focus to another field.
      const isFocusFromPressInList =
        isPressInList &&
        active != null &&
        list != null &&
        containsAlongFlatTree(active, list);
      // A closed shadow root hides which element inside it holds focus, so its
      // host is not a container around the list: focus may be on another field.
      const isClosedRootHost =
        active != null &&
        active.shadowRoot == null &&
        list != null &&
        shadowRootsOutward(list.getRootNode()).some(
          ({host}) => host === active,
        );
      const focusLandedElsewhere =
        !isFocusReturnAlways &&
        !isFocusFromPressInList &&
        active instanceof HTMLElement &&
        active !== document.body &&
        active !== trigger &&
        list?.contains(active) !== true &&
        (active.tabIndex >= 0 ||
          isClosedRootHost ||
          list == null ||
          !containsAlongFlatTree(active, list));
      if (focusLandedElsewhere) {
        return;
      }
      prepareFocusReturn();
      if (trigger != null) {
        trigger.focus();
        hideRingBeforeInput(trigger);
      }
    },
    [isFocusReturnAlways, prepareFocusReturn, triggerRef],
  );

  const handlePopoverHide = useCallback(() => {
    onHideRef.current();
    const isPressInList = isLastPressInListRef.current;
    pressWatch.stop();
    const list = popoverContentRef.current?.current ?? null;
    returnFocusUnlessElsewhere(isPressInList, list);
    // A tap closes the list at its lift. Its compatibility mousedown can move
    // focus after this check. So the same check runs again after the tap's
    // click.
    if (
      !isPressInList &&
      lastPressGestureRef.current === currentGesture() &&
      !currentGestureHasClicked()
    ) {
      cancelClickFocusCheckRef.current = afterGestureClick(() => {
        returnFocusUnlessElsewhere(false, list);
      });
    }
  }, [onHideRef, pressWatch, returnFocusUnlessElsewhere]);
  const handlePopoverShow = useCallback(() => {
    didShowPopoverRef.current = true;
    resetFocusReturn();
    isLastPressInListRef.current = false;
    lastPressGestureRef.current = null;
    cancelClickFocusCheckRef.current();
    const trigger = triggerRef.current;
    if (trigger != null) {
      const root = trigger.getRootNode();
      pressWatch.start(
        trigger,
        path => {
          const list = popoverContentRef.current?.current;
          return list != null && path.includes(list);
        },
        closesNothing,
        {
          root: isShadowRoot(root) ? root : null,
          onPress: isInside => {
            isLastPressInListRef.current = isInside;
            lastPressGestureRef.current = currentGesture();
          },
        },
      );
    }
    onShowRef.current('popover');
  }, [onShowRef, pressWatch, resetFocusReturn, triggerRef]);
  const popover = usePopoverInternal({
    ...popoverOptions,
    onHide: handlePopoverHide,
    onShow: handlePopoverShow,
  });
  useCommittedRefInto(popoverContentRef, popover.contentRef);
  const {hide: hidePopover, show: showPopover} = popover;

  // The open's failed sheet load closes the open through the latest hide.
  const hideRef = useRef<() => void>(() => {});
  // Stops the listeners that end a held sheet open: an open made before the
  // sheet's frame has rendered its list.
  const heldPressWatch = useOutsidePress();
  const stopHeldFocusWatchRef = useRef<(() => void) | null>(null);
  const stopHeldOpen = useCallback(() => {
    heldPressWatch.stop();
    stopHeldFocusWatchRef.current?.();
    stopHeldFocusWatchRef.current = null;
  }, [heldPressWatch]);
  // A held open ends when the person moves on: a press outside the trigger,
  // or focus moving to another element. No sheet then appears later, over
  // what they turned to. Focus stays where they put it.
  const holdOpenUntilShown = useCallback(() => {
    stopHeldOpen();
    const trigger = triggerRef.current;
    if (trigger == null) {
      return;
    }
    const drop = () => {
      stopHeldOpen();
      if (!isSheetOpenRef.current) {
        return;
      }
      isSheetOpenRef.current = false;
      setIsSheetOpen(false);
      onHideRef.current();
    };
    const root = trigger.getRootNode();
    heldPressWatch.start(trigger, path => path.includes(trigger), drop, {
      root: isShadowRoot(root) ? root : null,
      // The drop closes no layer, so a backdrop press still closes its host.
      isDismissal: false,
    });
    const handleFocusOut = (event: {
      readonly relatedTarget: EventTarget | null;
    }) => {
      const next = event.relatedTarget;
      if (next instanceof Node && !trigger.contains(next)) {
        drop();
      }
    };
    trigger.addEventListener('focusout', handleFocusOut);
    stopHeldFocusWatchRef.current = () => {
      trigger.removeEventListener('focusout', handleFocusOut);
    };
  }, [heldPressWatch, onHideRef, stopHeldOpen, triggerRef]);
  const show = useCallback((): boolean => {
    activePresentationHold.take(resolvedPresentation);
    if (resolvedPresentation === 'bottom-sheet') {
      resetFocusReturn();
      onShowRef.current('bottom-sheet');
      isSheetOpenRef.current = true;
      setIsSheetOpen(true);
      if (listboxRef.current == null) {
        holdOpenUntilShown();
      }
      // A sheet that cannot load drops the open, so the trigger does not
      // report a list that never shows.
      void loadSelectorBottomSheet().then(isLoaded => {
        if (!isLoaded && isSheetOpenRef.current) {
          hideRef.current();
        }
      });
      return true;
    }
    releaseSheet();
    didShowPopoverRef.current = false;
    showPopover();
    return didShowPopoverRef.current;
  }, [
    activePresentationHold,
    holdOpenUntilShown,
    listboxRef,
    onShowRef,
    releaseSheet,
    resetFocusReturn,
    resolvedPresentation,
    showPopover,
  ]);

  const hide = useCallback(() => {
    stopHeldOpen();
    if (isSheetOpenRef.current) {
      prepareFocusReturn();
      isSheetOpenRef.current = false;
      setIsSheetOpen(false);
      onHideRef.current();
    } else {
      hidePopover();
    }
  }, [hidePopover, onHideRef, prepareFocusReturn, stopHeldOpen]);
  useCommittedRefInto(hideRef, hide);

  const handleTriggerFocus = useCallback(
    (_event: FocusEvent<HTMLElement>) => {
      onFocusReturnTargetFocus();
      if (
        !isSheetOpenRef.current &&
        activePresentationHold.current() === 'bottom-sheet'
      ) {
        // BottomSheet focuses finalFocusRef only after its exit completes. That
        // focus event is the lifecycle signal that the retained sheet can now
        // leave the tree without dropping focus to the document body: its
        // close has settled.
        activePresentationHold.release();
        releaseSheet();
      }
    },
    [activePresentationHold, onFocusReturnTargetFocus, releaseSheet],
  );

  const handleSheetOpenChange = useCallback(
    (nextIsOpen: boolean) => {
      if (nextIsOpen) {
        show();
      } else {
        hide();
      }
    },
    [hide, show],
  );

  // The trigger's intent (a pointer down or focus) starts loading the sheet,
  // so an open that follows finds it loaded.
  const preloadSheet = useCallback(() => {
    if (resolvedPresentation === 'bottom-sheet') {
      void loadSelectorBottomSheet();
    }
  }, [resolvedPresentation]);
  // A touch reports its own pointer down, which starts the load.
  const preloadSheetOnPointerEnter = useCallback(
    (event: {readonly pointerType: string}) => {
      if (event.pointerType !== 'touch') {
        preloadSheet();
      }
    },
    [preloadSheet],
  );

  const [isListboxMounted, setIsListboxMounted] = useState(false);
  const attachListbox = useCallback(
    (node: HTMLDivElement | null) => {
      // eslint-disable-next-line react-compiler/react-compiler -- the caller hands over its own ref so that this callback writes it
      listboxRef.current = node;
      setIsListboxMounted(node != null);
      // The list is shown: the open is no longer held.
      if (node != null) {
        stopHeldOpen();
      }
    },
    [listboxRef, stopHeldOpen],
  );

  const isOpen = popover.isOpen || isSheetOpen;
  const activePresentation =
    isOpen || isSheetPresented
      ? (activePresentationHold.current() ?? resolvedPresentation)
      : resolvedPresentation;
  const isSheet = activePresentation === 'bottom-sheet';

  return {
    activePresentation,
    attachListbox,
    hide,
    isListboxMounted,
    isListboxNamed: !isSheet || (isOpen && isListboxMounted),
    isListShown: isOpen && (!isSheet || isListboxMounted),
    isOpen,
    isSheetOpen,
    isSheetPresented,
    isTriggerFocusRingSuppressed: isFocusRingSuppressed,
    onSheetOpenChange: handleSheetOpenChange,
    onTriggerFocus: handleTriggerFocus,
    popover,
    preloadSheet,
    preloadSheetOnPointerEnter,
    show,
  };
}
