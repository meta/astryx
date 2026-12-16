// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A library ScrollView that, while horizontal, is a gesture owner (platform/gestureOwner `useScrollGestureOwner`): a
 * navigator above it defers a horizontal drag in a direction it can still scroll, and it defers to an owner inside it
 * (a swipe row) for a touch that starts there (its scroll view is off for that touch). Its own onScroll, onLayout,
 * onContentSizeChange and touch handlers still run; the ref reaches the ScrollView. Vertical: a plain ScrollView.
 * Not exported. Responder-model facts only (no device evidence).
 */
import React from 'react';
import {ScrollView} from 'react-native';
import type {ScrollViewProps} from 'react-native';
import {useScrollGestureOwner} from '../platform/dragOwner';
import {useAstryx} from '../theme/useAstryx';
import {KEYBOARD_PERSIST_TAPS} from './scroll/keyboardTaps';

export function OwnedScrollView({
  ref,
  ...props
}: ScrollViewProps & {
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}): React.JSX.Element {
  const a = useAstryx();
  const horizontal = props.horizontal === true;
  const owner = useScrollGestureOwner({
    isRTL: a.isRTL,
    enabled: horizontal && props.scrollEnabled !== false,
    scrollEnabled: props.scrollEnabled !== false,
    disableScrollViewPanResponder: props.disableScrollViewPanResponder === true,
    own: {
      ...(props.onTouchStart ? {onTouchStart: props.onTouchStart} : null),
      ...(props.onTouchEnd ? {onTouchEnd: props.onTouchEnd} : null),
      ...(props.onTouchCancel ? {onTouchCancel: props.onTouchCancel} : null),
      ...(props.onScroll
        ? {onScroll: props.onScroll as (event: never) => void}
        : null),
      ...(props.onLayout
        ? {onLayout: props.onLayout as (event: never) => void}
        : null),
      ...(props.onContentSizeChange
        ? {onContentSizeChange: props.onContentSizeChange}
        : null),
    },
  });
  if (!horizontal) {
    return <ScrollView ref={ref} {...KEYBOARD_PERSIST_TAPS} {...props} />;
  }
  // The owner needs the offset: a scroll event at least every frame (a caller's throttle, if any, is kept).
  return (
    <ScrollView
      ref={ref}
      scrollEventThrottle={16}
      {...KEYBOARD_PERSIST_TAPS}
      {...props}
      {...(owner.scrollProps as Partial<ScrollViewProps>)}
    />
  );
}
