// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ResizeHandle — the separator between two panes that resizes one of them (core ResizeHandle).
 * @input direction, isReversed, isDisabled, hasDivider, isAlwaysVisible, pillPlacement, label, resizable, children;
 *   id/isHidden
 * @output a thin View (the divider, optional) with a grip pill, padded to the touch floor; one adjustable element
 *   named by `label` whose value is the region size in dp, with increment/decrement and (collapsible) activate actions
 * @position between resizable panes (LayoutPanel, split views); `useResizable` holds the size
 * RN/system control: React Native's gesture responder on a `View` (no PanResponder state machine needed); no system
 *   split-view divider is in React Native core. On touch, resizing means pressing the divider and dragging along its
 *   axis: there is no hover, so a pill hidden at rest (isAlwaysVisible=false) shows while pressed, focused or while a
 *   screen reader runs; the hint says what the gesture does.
 * Composition: `children` replace the pill and divider; the handle stays the gesture target.
 * Drag ownership: the handle is a touch frame owning both directions of its axis, at the screen
 *   edge too (`ownsEdge`): iOS's back swipes (the content-wide one on iOS 26+ and the screen-edge one) and Android's back
 *   gesture leave a drag on it alone, as do enclosing scroll views and JavaScript navigators. `isBackSwipeAllowed` gives
 *   a horizontal handle's drags back to the back gestures.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  HostInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {
  composeLabel,
  useTargetAudit,
  setAccessibilityFocus,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import {resolveBackGesture, useDragOwner} from '../platform/dragOwner';
import {useHitSlop} from '../platform/hitTarget';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {useAstryx} from '../theme/useAstryx';
import type {ResizeHandleCoreProps} from './ResizeHandle.contract';
import {RESIZE_ADJUST_STEP, useResizeHandleStyles} from './ResizeHandle.styles';
import {pillSide} from './internal/pill';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {activateTapProps} from '../internal/accessibility/activateTap';
import {reportUnsupportedNames} from '../../platform/src/unsupportedNames';

export type ResizeHandleProps = ResizeHandleCoreProps & RNBaseProps;

const HORIZONTAL_OWNS = Object.freeze({left: true, right: true});
const VERTICAL_OWNS = Object.freeze({up: true, down: true});

export function ResizeHandle({
  direction = 'horizontal',
  isReversed = false,
  isDisabled = false,
  hasDivider = false,
  isAlwaysVisible = true,
  pillPlacement = 'auto',
  backGesture,
  label: labelProp,
  resizable,
  children,
  ...base
}: ResizeHandleProps): React.JSX.Element {
  useInspectable('ResizeHandle', base);
  reportUnsupportedNames('ResizeHandleCoreProps', base);
  const s = useResizeHandleStyles();
  const a = useAstryx();
  const strings = useStrings();
  const label = labelProp ?? strings.resizeHandle;
  const isScreenReader = useScreenReaderEnabled();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'ResizeHandle',
    ...(hitSlop ? {hitSlop} : null),
  });
  const [isDragging, setDragging] = React.useState(false);
  const [isFocused, setFocused] = React.useState(false);
  const origin = React.useRef<number | null>(null);
  const region = React.useRef(resizable);
  region.current = resizable;
  const isHorizontal = direction === 'horizontal';
  const isCollapsed = resizable._isCollapsed ?? false;
  // core: "focus inside the panel moves to its ResizeHandle as it collapses" (the panel turns inert): on the change to
  // collapsed, screen-reader focus goes to this handle (never at mount).
  const wasCollapsed = React.useRef(isCollapsed);
  React.useEffect(() => {
    if (isCollapsed && !wasCollapsed.current) {
      setAccessibilityFocus(ref.current);
    }
    wasCollapsed.current = isCollapsed;
  }, [isCollapsed]);
  const drag = useDragOwner({
    owns: isHorizontal ? HORIZONTAL_OWNS : VERTICAL_OWNS,
    enabled: !isDisabled,
    ownsEdge: true,
    backGesture: resolveBackGesture('ResizeHandle', backGesture),
    isRTL: a.isRTL,
  });
  const Frame = drag.Frame;

  const regionDirection = resizable._direction;
  React.useEffect(() => {
    if (
      __DEV__ &&
      regionDirection !== undefined &&
      regionDirection !== direction
    ) {
      console.warn(
        `ResizeHandle: direction="${direction}" but its useResizable region is "${regionDirection}". They must match: the region measures one axis and the handle drags the other.`,
      );
    }
  }, [direction, regionDirection]);

  // A drag along the axis; under RTL a horizontal start-side panel grows toward the left. isReversed flips it.
  const sign = (isHorizontal && a.isRTL ? -1 : 1) * (isReversed ? -1 : 1);
  const coordinate = (event: GestureResponderEvent) =>
    isHorizontal ? event.nativeEvent.pageX : event.nativeEvent.pageY;
  const endDrag = (cancelled: boolean) => {
    if (origin.current === null) {
      return;
    }
    origin.current = null;
    setDragging(false);
    if (cancelled && region.current._onResizeCancel) {
      region.current._onResizeCancel();
    } else {
      region.current._onResizeEnd();
    }
  };
  const responder = isDisabled
    ? {}
    : {
        onStartShouldSetResponder: () => true,
        onMoveShouldSetResponder: () => true,
        onResponderTerminationRequest: () => false,
        onResponderGrant: (event: GestureResponderEvent) => {
          origin.current = coordinate(event);
          setDragging(true);
          region.current._onResizeStart();
        },
        onResponderMove: (event: GestureResponderEvent) => {
          if (origin.current === null) {
            return;
          }
          region.current._onResizeMove(
            sign * (coordinate(event) - origin.current),
          );
        },
        onResponderRelease: () => endDrag(false),
        onResponderTerminate: () => endDrag(true),
      };

  // Screen-reader adjustment: one step per increment/decrement; activate collapses or restores a collapsible region.
  const adjust = (delta: number) => {
    region.current._onResizeStart();
    region.current._onResizeMove(delta);
    region.current._onResizeEnd();
  };
  const canCollapse =
    resizable._collapsible === true &&
    (isCollapsed ? resizable._onExpand : resizable._onCollapse) !== undefined;
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (isDisabled) {
      return;
    }
    const name = event.nativeEvent.actionName;
    if (name === 'increment') {
      adjust(RESIZE_ADJUST_STEP);
    } else if (name === 'decrement') {
      adjust(-RESIZE_ADJUST_STEP);
    } else if (name === 'activate' && canCollapse) {
      (isCollapsed ? resizable._onExpand : resizable._onCollapse)?.();
    }
  };
  const finiteMax = Number.isFinite(resizable._maxSizePx)
    ? resizable._maxSizePx
    : undefined;
  const now = isCollapsed
    ? Math.max(resizable._size, resizable._minSizePx)
    : resizable._size;

  const side = pillSide(pillPlacement, isReversed, isCollapsed);
  const showPill = isAlwaysVisible || isDragging || isFocused || isScreenReader;
  const baseProps = baseTargetProps(base);
  return (
    <Frame
      {...baseProps}
      {...drag.frameProps}
      ref={withInspectRef(baseProps, ref)}
      {...responder}
      {...drag.touchProps}
      hitSlop={hitSlop}
      focusable={!isDisabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityHint={strings.resizeHint}
      accessibilityState={{disabled: isDisabled}}
      accessibilityValue={{
        min: resizable._minSizePx,
        ...(finiteMax !== undefined ? {max: finiteMax} : null),
        now,
        ...(isCollapsed ? {text: strings.resizeCollapsed} : null),
      }}
      accessibilityActions={[
        {name: 'increment'},
        {name: 'decrement'},
        ...(canCollapse ? [{name: 'activate' as const}] : []),
      ]}
      onAccessibilityAction={onAccessibilityAction}
      {...activateTapProps(
        canCollapse && !isDisabled
          ? () =>
              (isCollapsed ? resizable._onExpand : resizable._onCollapse)?.()
          : undefined,
      )}
      style={[
        s.root,
        isHorizontal ? s.horizontal : s.vertical,
        hasDivider &&
          children === undefined &&
          (isDragging ? s.dividerActive : s.divider),
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {children !== undefined ? (
        children
      ) : (
        <View
          pointerEvents="none"
          style={[
            s.pill,
            isHorizontal ? s.pillHorizontal : s.pillVertical,
            s.pillSide[direction][side],
            isDragging && s.pillActive,
            !showPill && s.pillHidden,
          ]}
        />
      )}
    </Frame>
  );
}
