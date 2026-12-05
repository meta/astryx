// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SegmentedControl.tsx
 * @input Uses React, StyleX, SegmentedControlContext, useListFocus,
 *   useKeyboardHint, useTouchPresentation, useSegmentedSelectionMotion
 * @output Exports SegmentedControl component and SegmentedControlProps type
 * @position Container wrapper; provides context to SegmentedControlItem children
 *
 * SYNC: When modified, update:
 * - /packages/core/src/SegmentedControl/SegmentedControl.doc.mjs
 * - /packages/core/src/SegmentedControl/index.ts
 * - /packages/core/src/SegmentedControl/SegmentedControl.test.tsx
 * - /packages/core/src/SegmentedControl/useSegmentedSelectionMotion.ts
 * - /packages/cli/assets/templates/blocks/components/SegmentedControl/ (showcase blocks)
 */

import React, {
  useMemo,
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars, spacingVars, radiusVars} from '../theme/tokens.stylex';
import {SegmentedControlContext} from './SegmentedControlContext';
import {useInternalListFocus} from '../hooks/useListFocus';
import {isSegmentDisabledOnItsOwn} from '../privateAttributes/segmentDisabled.stylex';
import {useKeyboardHint} from '../hooks/useKeyboardHint';
import {useTooltip} from '../Tooltip';
import type {
  SegmentedControlSize,
  SegmentedControlLayout,
} from './SegmentedControlContext';
import {mergeProps} from '../utils';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import {withholdCallerHandlers} from '../utils/disabledInteraction';
import {joinAriaIDs} from '../utils/inputAria';
import {useSize} from '../SizeContext/SizeContext';
import type {BaseProps} from '../BaseProps';
import {themeProps} from '../utils/themeProps';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {useTouchPresentation} from '../utils/touchPresentation';
import {useSegmentedSelectionMotion} from './useSegmentedSelectionMotion';
import {observeResizeAfterLayout} from '../utils/sharedResizeObserver';
import {observeMutations} from '../utils/sharedMutationObserver';
import {revealInScroller} from '../hooks/useScrollOverflow';
import {subscribeInput} from '../utils/inputStream';
import {isPrimaryClick} from '../utils/primaryClick';
import {cancelRevealsFocus} from './useSegmentedTouchTracking';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';

export interface SegmentedControlProps extends Omit<
  BaseProps<HTMLDivElement>,
  'onChange'
> {
  ref?: React.Ref<HTMLDivElement>;
  /**
   * The currently selected value (controlled).
   */
  value: string;
  /**
   * Callback fired when a segment is selected.
   */
  onChange: (value: string) => void;
  /**
   * Accessible label for the radio group (used as aria-label, never rendered visually).
   */
  label: string;
  /**
   * Size variant for the control.
   * @default 'md'
   */
  size?: SegmentedControlSize;
  /**
   * Layout mode for segment sizing.
   * - `'hug'` (default): the control and each segment hug their content width,
   *   capped at the container (segment labels truncate when it is too narrow).
   * - `'fill'`: segments stretch equally to fill the container width.
   * @default 'hug'
   */
  layout?: SegmentedControlLayout;
  /**
   * Whether the entire control is disabled. The selected segment keeps the
   * control's Tab stop, announced as disabled (`aria-disabled`), and nothing
   * can be selected.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Explains why the control is disabled. Applies to the whole-group disabled
   * state (`isDisabled`), not individual segments. When set together with
   * `isDisabled`, the control shows a tooltip with this text on hover and
   * keyboard focus, and the reason describes each segment for assistive
   * technology. Selection stays blocked.
   *
   * Use this instead of wrapping a disabled control in `Tooltip`, so the
   * reason is attached to the control itself.
   */
  disabledMessage?: string;
  /**
   * SegmentedControlItem children.
   */
  children: ReactNode;
}

// =============================================================================
// Styles
// =============================================================================

const styles = stylex.create({
  // While the segments at their minimum are wider than the control's box, the
  // track scrolls them inside its own box.
  scrolling: {
    overflowX: 'auto',
    // `overflow-x: auto` makes the block axis scroll too; a vertical swipe
    // must scroll the page, not the segments.
    overflowY: 'hidden',
    overscrollBehaviorX: 'contain',
    scrollbarWidth: 'thin',
    scrollPaddingInline: 'var(--_segmented-control-padding)',
  },
  container: {
    // The lens's containing block and stacking context. The lens sits at
    // z-index -1 inside it: above the track's own background, below every
    // segment.
    position: 'relative',
    isolation: 'isolate',
    display: 'inline-flex',
    alignItems: 'center',
    width: 'fit-content',
    // Hug sizes to its segments but never past its container: in a narrow
    // card or a phone row labelled segments shrink and their labels truncate,
    // and segments that still do not fit scroll inside the track instead of
    // running off the edge. Icon-only segments keep their size and scroll.
    maxWidth: '100%',
    minWidth: 0,
    gap: spacingVars['--spacing-0-5'],
    '--_segmented-control-padding': spacingVars['--spacing-0-5'],
    padding: 'var(--_segmented-control-padding)',
    backgroundColor: colorVars['--color-neutral'],
  },
  fill: {
    display: 'flex',
    width: '100%',
  },
  // Disabled: dimmed, with pointer events left on so a press can focus the
  // segment that holds the Tab stop and a reason tooltip can open on hover.
  // Selection is blocked by the isDisabled guards (spec:AST-085 FR1, FR2).
  disabled: {
    opacity: 0.5,
  },
  // The lens uses the radiogroup's own pseudo-elements, so it adds no
  // element. ::before carries the selected surface. Under Reduced Motion,
  // ::after is the old surface that fades out in place. Both are hidden at
  // rest. A negative z-index keeps them under every segment's content, inside
  // the stacking context the container's isolation makes. Above the segments,
  // a moving lens could paint over their titles. WebKit's overlap test can
  // miss what a moving layer covers.
  lens: {
    '::before': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: laid out on a segment's box measured from client rects (useSegmentedSelectionMotion), in both directions.
      left: 'var(--_segmented-lens-left, 0px)',
      top: 'var(--_segmented-lens-top, 0px)',
      width: 'var(--_segmented-lens-width, 0px)',
      height: 'var(--_segmented-lens-height, 0px)',
      boxSizing: 'border-box',
      // Scales around its center: the lens's position and size are separate.
      transformOrigin: '50% 50%',
      pointerEvents: 'none',
      visibility: 'var(--_segmented-lens-visibility, hidden)',
      willChange: 'var(--astryx-motion-will-change-before, auto)',
      // It carries a copy of an already resolved surface, forced colors
      // included (Highlight), so the UA must not remap it again.
      forcedColorAdjust: 'none',
      backgroundColor: 'var(--_segmented-lens-background-color, transparent)',
      backgroundImage: 'var(--_segmented-lens-background-image, none)',
      backgroundPosition: 'var(--_segmented-lens-background-position, 0% 0%)',
      backgroundSize: 'var(--_segmented-lens-background-size, auto)',
      backgroundRepeat: 'var(--_segmented-lens-background-repeat, repeat)',
      backgroundOrigin: 'var(--_segmented-lens-background-origin, padding-box)',
      backgroundClip: 'var(--_segmented-lens-background-clip, border-box)',
      boxShadow: 'var(--_segmented-lens-box-shadow, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderTopLeftRadius: 'var(--_segmented-lens-border-top-left-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderTopRightRadius:
        'var(--_segmented-lens-border-top-right-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderBottomRightRadius:
        'var(--_segmented-lens-border-bottom-right-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderBottomLeftRadius:
        'var(--_segmented-lens-border-bottom-left-radius, 0px)',
      borderTopWidth: 'var(--_segmented-lens-border-top-width, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightWidth: 'var(--_segmented-lens-border-right-width, 0px)',
      borderBottomWidth: 'var(--_segmented-lens-border-bottom-width, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftWidth: 'var(--_segmented-lens-border-left-width, 0px)',
      borderTopStyle: 'var(--_segmented-lens-border-top-style, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightStyle: 'var(--_segmented-lens-border-right-style, none)',
      borderBottomStyle: 'var(--_segmented-lens-border-bottom-style, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftStyle: 'var(--_segmented-lens-border-left-style, none)',
      borderTopColor: 'var(--_segmented-lens-border-top-color, currentcolor)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightColor:
        'var(--_segmented-lens-border-right-color, currentcolor)',
      borderBottomColor:
        'var(--_segmented-lens-border-bottom-color, currentcolor)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftColor: 'var(--_segmented-lens-border-left-color, currentcolor)',
      backdropFilter: 'var(--_segmented-lens-backdrop-filter, none)',
      WebkitBackdropFilter:
        'var(--_segmented-lens-webkit-backdrop-filter, none)',
    },
    '::after': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: laid out on a segment's box measured from client rects (useSegmentedSelectionMotion), in both directions.
      left: 'var(--_segmented-after-left, 0px)',
      top: 'var(--_segmented-after-top, 0px)',
      width: 'var(--_segmented-after-width, 0px)',
      height: 'var(--_segmented-after-height, 0px)',
      boxSizing: 'border-box',
      // Scales around its center: the lens's position and size are separate.
      transformOrigin: '50% 50%',
      pointerEvents: 'none',
      visibility: 'var(--_segmented-after-visibility, hidden)',
      willChange: 'var(--astryx-motion-will-change-after, auto)',
      // It carries a copy of an already resolved surface, forced colors
      // included (Highlight), so the UA must not remap it again.
      forcedColorAdjust: 'none',
      backgroundColor: 'var(--_segmented-after-background-color, transparent)',
      backgroundImage: 'var(--_segmented-after-background-image, none)',
      backgroundPosition: 'var(--_segmented-after-background-position, 0% 0%)',
      backgroundSize: 'var(--_segmented-after-background-size, auto)',
      backgroundRepeat: 'var(--_segmented-after-background-repeat, repeat)',
      backgroundOrigin:
        'var(--_segmented-after-background-origin, padding-box)',
      backgroundClip: 'var(--_segmented-after-background-clip, border-box)',
      boxShadow: 'var(--_segmented-after-box-shadow, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderTopLeftRadius:
        'var(--_segmented-after-border-top-left-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderTopRightRadius:
        'var(--_segmented-after-border-top-right-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderBottomRightRadius:
        'var(--_segmented-after-border-bottom-right-radius, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderBottomLeftRadius:
        'var(--_segmented-after-border-bottom-left-radius, 0px)',
      borderTopWidth: 'var(--_segmented-after-border-top-width, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightWidth: 'var(--_segmented-after-border-right-width, 0px)',
      borderBottomWidth: 'var(--_segmented-after-border-bottom-width, 0px)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftWidth: 'var(--_segmented-after-border-left-width, 0px)',
      borderTopStyle: 'var(--_segmented-after-border-top-style, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightStyle: 'var(--_segmented-after-border-right-style, none)',
      borderBottomStyle: 'var(--_segmented-after-border-bottom-style, none)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftStyle: 'var(--_segmented-after-border-left-style, none)',
      borderTopColor: 'var(--_segmented-after-border-top-color, currentcolor)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderRightColor:
        'var(--_segmented-after-border-right-color, currentcolor)',
      borderBottomColor:
        'var(--_segmented-after-border-bottom-color, currentcolor)',
      // eslint-disable-next-line @astryx/no-physical-properties -- intentional: a copy of the segment's computed (physical) surface.
      borderLeftColor:
        'var(--_segmented-after-border-left-color, currentcolor)',
      backdropFilter: 'var(--_segmented-after-backdrop-filter, none)',
      WebkitBackdropFilter:
        'var(--_segmented-after-webkit-backdrop-filter, none)',
    },
  },
});

const sizeStyles = stylex.create({
  sm: {
    '--_segmented-control-radius': radiusVars['--radius-element'],
    borderRadius: 'var(--_segmented-control-radius)',
  },
  md: {
    '--_segmented-control-radius': radiusVars['--radius-element'],
    borderRadius: 'var(--_segmented-control-radius)',
  },
  lg: {
    '--_segmented-control-radius': radiusVars['--radius-element'],
    borderRadius: 'var(--_segmented-control-radius)',
  },
});

/**
 * Segmented button group for single selection (radio group semantics).
 * Visually resembles a tab bar but controls a value, not a view.
 *
 * @example
 * ```
 * <SegmentedControl value={view} onChange={setView} label="View mode">
 *   <SegmentedControlItem value="grid" label="Grid" />
 *   <SegmentedControlItem value="list" label="List" />
 *   <SegmentedControlItem value="table" label="Table" />
 * </SegmentedControl>
 * ```
 */
export function SegmentedControl({
  ref,
  value,
  onChange,
  label,
  size: sizeProp,
  layout = 'hug',
  isDisabled = false,
  disabledMessage,
  children,
  xstyle,
  className,
  style,
  onKeyDown: onKeyDownProp,
  onFocus: onFocusProp,
  onBlur: onBlurProp,
  'aria-describedby': ariaDescribedByProp,
  ...rest
}: SegmentedControlProps) {
  const size = useSize(sizeProp, 'md');
  // A touch device (a coarse primary pointer) gets UIKit's motion: the
  // selection slides on a spring. Under a mouse it slides on the theme's
  // duration and easing.
  const isTouchPresentation = useTouchPresentation().isTouch;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const isScrollingRef = useRef(false);
  // The track scrolls while its segments, each at its minimum target, are
  // wider than the control's box. The track is capped at its
  // container, so its own width is the room it has.
  const measureScrolling = useCallback(() => {
    const track = trackRef.current;
    if (track == null) {
      return;
    }
    const next = minimumTrackWidth(track) > track.offsetWidth + 0.5;
    if (next !== isScrollingRef.current) {
      isScrollingRef.current = next;
      setIsScrolling(next);
    }
  }, []);
  // Selection changes segment widths (the selected label is bolder), so a
  // segment that focus selects comes into view again once the new value
  // has laid out.
  const revealAfterSelectRef = useRef<{
    segment: HTMLElement;
    value: string;
  } | null>(null);
  useIsomorphicLayoutEffect(() => {
    const pending = revealAfterSelectRef.current;
    revealAfterSelectRef.current = null;
    const track = trackRef.current;
    if (!isScrollingRef.current || track == null) {
      return;
    }
    // A parent that kept its value leaves nothing to reveal.
    if (pending != null && pending.value === value) {
      revealInScroller(track, pending.segment);
      return;
    }
    // A press or click selected the focused segment: its new width can push
    // its edge out of view again.
    const focused = track.ownerDocument.activeElement;
    if (
      focused instanceof HTMLElement &&
      track.contains(focused) &&
      focused.dataset.value === value
    ) {
      revealInScroller(track, focused);
    }
  }, [value]);
  const observeTrack = useCallback(
    (track: HTMLDivElement | null) => {
      if (track == null) {
        return undefined;
      }
      const stop = observeResizeAfterLayout(track, measureScrolling);
      // Segments added or removed change the room they need, though the
      // track may keep its size.
      const stopMutations = observeMutations(
        track,
        {childList: true},
        measureScrolling,
      );
      return () => {
        stop?.();
        stopMutations();
      };
    },
    [measureScrolling],
  );
  // Every pointer's press is tracked. A drag from the selected segment
  // carries the lens, and the lift commits the segment nearest the pointer.
  // While the track scrolls, a swipe scrolls it, nothing drags, and a lift
  // counts only on the track's visible part.
  const {selection, attachTrack} = useSegmentedSelectionMotion(
    trackRef,
    value,
    isTouchPresentation,
    !isDisabled,
    !isScrolling,
  );

  // Disabled-reason tooltip. Applies to the whole-group disabled state. The
  // tooltip listeners attach to the radiogroup container, which keeps pointer
  // events while disabled; the radios stay perceivable via aria-disabled.
  // Selection is blocked by the isDisabled guards in the click/focus handlers.
  const showsDisabledMessage = isDisabled && !!disabledMessage;
  const disabledMessageTooltip = useTooltip({
    placement: 'above',
    // The radiogroup container is not naturally focusable; focusin bubbles up
    // from the radios, so always attach focus listeners.
    focusTrigger: 'always',
    isEnabled: showsDisabledMessage,
  });

  // Roving tabindex + arrow/Home/End navigation is owned by the shared
  // useListFocus primitive: it stamps a single tab stop (tabIndex 0/-1) across
  // the radios, skips disabled ones, wraps at the ends, handles Home/End, and
  // repairs the tab stop on mount and whenever items mount/disable — replacing
  // the component's former inline keyboard handler and tab-stop repair effect.
  const {listRef, handleKeyDown, handleFocus} =
    useInternalListFocus<HTMLDivElement>({
      itemSelector: '[role="radio"]:not([aria-disabled="true"])',
      hasRovingTabIndex: true,
      // One Tab stop, placed by the control (FR2, FR7): the selected segment,
      // enabled or not and in a disabled control too, else the first segment
      // not disabled by its own isDisabled, else the first.
      tabStopOrder: orderTabStop,
      wrap: true,
      orientation: 'horizontal',
    });

  const hint = useKeyboardHint({
    orientation: 'horizontal',
    isEnabled: !isDisabled,
  });

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      selection.keyPressed();
      if (!isDisabled) {
        onKeyDownProp?.(e);
      }
      if (e.defaultPrevented) {
        return;
      }
      hint.onKeyDown(e);
      handleKeyDown(e);
    },
    [selection, isDisabled, onKeyDownProp, hint, handleKeyDown],
  );

  // A pointer held on a scrolling track keeps the content under it. The
  // press tracker reveals at a primary press's lift in an enabled control.
  // Any other press (a disabled control, a context click) reveals the
  // focused segment at its release here. A cancel that is a scroll reveals
  // nothing.
  const isPointerHeldRef = useRef(false);
  const handleContainerPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const view = e.currentTarget.ownerDocument.defaultView;
      if (!isScrollingRef.current || isPointerHeldRef.current || view == null) {
        return;
      }
      isPointerHeldRef.current = true;
      const track = e.currentTarget;
      const {pointerType} = e;
      const isTrackedPress =
        !isDisabled && (e.pointerType === 'touch' || isPrimaryClick(e));
      const finish = (event: PointerEvent) => {
        stopUp();
        stopCancel();
        isPointerHeldRef.current = false;
        if (isTrackedPress || !isScrollingRef.current) {
          return;
        }
        if (
          event.type === 'pointercancel' &&
          !cancelRevealsFocus(pointerType, track.ownerDocument)
        ) {
          return;
        }
        const focused = track.ownerDocument.activeElement;
        if (focused instanceof HTMLElement && track.contains(focused)) {
          revealInScroller(
            track,
            focused.closest<HTMLElement>('[role="radio"]'),
          );
        }
      };
      const stopUp = subscribeInput(view, 'pointerup', finish);
      const stopCancel = subscribeInput(view, 'pointercancel', finish);
    },
    [isDisabled],
  );

  // Selection-follows-focus (APG radiogroup): useListFocus only *moves* focus,
  // so whenever it lands focus on a new radio (arrow/Home/End, or a click) we
  // select that radio's value. Reading the focused element's data-value here
  // keeps selection in lockstep with focus without duplicating the navigation
  // logic. Disabled radios are ignored (they should never become the value),
  // and the already-selected value is skipped so an initial Tab-in (or a click
  // on the current segment) is a no-op, matching click behavior.
  const handleContainerFocus = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      hint.onFocus(e);
      handleFocus(e);
      // A focused segment in a scrolling track comes into view. A press's
      // focus moves nothing: the content must stay under the pointer, and
      // the lift reveals the segment it selects.
      if (
        isScrollingRef.current &&
        !selection.isPressing() &&
        !isPointerHeldRef.current
      ) {
        revealInScroller(
          e.currentTarget,
          (e.target as HTMLElement | null)?.closest<HTMLElement>(
            '[role="radio"]',
          ) ?? null,
        );
      }
      if (isDisabled) {
        return;
      }
      // Only select when focus moved WITHIN the group (arrow/Home/End — APG
      // selection-follows-focus). When focus is entering from outside, Tab
      // must stay a pure focus move: with an unmatched or disabled-selected
      // value the roving tab stop falls back to the first enabled radio, and
      // selecting it here would rewrite the form value on mere traversal.
      // Clicks are unaffected: the item's own handleClick selects.
      if (!e.currentTarget.contains(e.relatedTarget)) {
        return;
      }
      // A mouse or pen press moves focus at pointerdown. A finger moves it
      // after the lift, before the tap's click. The press commits through
      // that click, so this focus move selects nothing.
      if (selection.isPressing()) {
        return;
      }
      const focused = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        '[role="radio"][data-value]',
      );
      if (!focused || focused.getAttribute('aria-disabled') === 'true') {
        return;
      }
      const nextValue = focused.dataset.value;
      if (nextValue != null && nextValue !== value) {
        revealAfterSelectRef.current = {segment: focused, value: nextValue};
        onChange(nextValue);
      }
    },
    [hint, handleFocus, isDisabled, onChange, selection, value],
  );

  const contextValue = useMemo(
    () => ({
      value,
      onChange,
      size,
      layout,
      isDisabled,
      disabledReasonID: showsDisabledMessage
        ? disabledMessageTooltip.describedBy
        : undefined,
      isTouchPresentation,
      isScrolling,
    }),
    [
      value,
      onChange,
      size,
      layout,
      isDisabled,
      showsDisabledMessage,
      disabledMessageTooltip.describedBy,
      isTouchPresentation,
      isScrolling,
    ],
  );

  const callerProps = withholdCallerHandlers(rest, isDisabled);

  return (
    <SegmentedControlContext value={contextValue}>
      <div
        ref={useMergedRefs(
          ref,
          listRef,
          trackRef,
          observeTrack,
          attachTrack,
          disabledMessageTooltip.ref,
        )}
        {...callerProps}
        role="radiogroup"
        aria-label={label}
        aria-disabled={isDisabled || undefined}
        // A caller aria-describedby comes before the disabled reason.
        aria-describedby={joinAriaIDs(
          ariaDescribedByProp,
          showsDisabledMessage ? disabledMessageTooltip.describedBy : undefined,
        )}
        onKeyDown={handleContainerKeyDown}
        onPointerDown={chainEventHandlers(
          callerProps.onPointerDown,
          handleContainerPointerDown,
        )}
        // The public API promises no cancellation of focus behavior, so a
        // caller's preventDefault() does not stop the hint, the Tab-stop
        // sync, or selection-follows-focus.
        onFocus={chainEventHandlers(onFocusProp, handleContainerFocus)}
        onBlur={chainEventHandlers(onBlurProp, hint.onBlur)}
        {...mergeProps(
          themeProps('segmented-control', {size}),
          stylex.props(
            styles.container,
            sizeStyles[size],
            layout === 'fill' && styles.fill,
            (isTouchPresentation || !isDisabled) && styles.lens,
            isDisabled && styles.disabled,
            isScrolling && styles.scrolling,
            xstyle,
          ),
          className,
          style,
        )}>
        {children}
        {hint.hintElement}
      </div>
      {showsDisabledMessage &&
        disabledMessageTooltip.renderTooltip(disabledMessage)}
    </SegmentedControlContext>
  );
}

SegmentedControl.displayName = 'SegmentedControl';

/**
 * The narrowest the track lays out: each segment at its minimum width (an
 * icon-only segment at its own width), with the track's gaps and padding.
 */
function minimumTrackWidth(track: HTMLElement): number {
  const style = getComputedStyle(track);
  const segments = Array.from(
    track.querySelectorAll<HTMLElement>('[role="radio"]'),
  );
  const gap = parseFloat(style.columnGap) || 0;
  let width =
    (parseFloat(style.paddingLeft) || 0) +
    (parseFloat(style.paddingRight) || 0) +
    gap * Math.max(segments.length - 1, 0);
  for (const segment of segments) {
    const isIconOnly = segment.hasAttribute('aria-label');
    width += isIconOnly
      ? segment.offsetWidth
      : parseFloat(getComputedStyle(segment).minWidth) || 0;
  }
  return width;
}

/**
 * The control's segments, its Tab stop first: the selected segment, enabled
 * or not, else the first segment not disabled by its own isDisabled, else the
 * first (FR2, FR7).
 */
function orderTabStop(list: HTMLElement): ReadonlyArray<HTMLElement> {
  const segments = Array.from(
    list.querySelectorAll<HTMLElement>('[role="radio"]'),
  );
  const stop =
    segments.find(segment => segment.getAttribute('aria-checked') === 'true') ??
    segments.find(segment => !isSegmentDisabledOnItsOwn(segment)) ??
    segments[0];
  return stop == null
    ? []
    : [stop, ...segments.filter(segment => segment !== stop)];
}
