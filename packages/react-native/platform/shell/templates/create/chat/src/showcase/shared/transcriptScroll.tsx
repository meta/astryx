// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The chat transcript's scroll view under the Astryx router (iOS): the ChatMessageList's `renderScrollComponent`, which
 * makes the list the screen's content scroll view — the native stack's soft edge follows its top, UIKit's automatic
 * adjustment puts the safe area and the system bar into its adjusted content inset, and drawn chrome becomes content
 * padding (`useScreenScrollProps` + `useScreenContentStyle`, as any screen list) — except the screen's `contentInset` and
 * `scrollIndicatorInsets`, which the platform's keyboard dock owns on this list (it writes them natively, frame by frame
 * with the keyboard; a prop would write over them). The list is not inverted, so
 * nothing here flips, pads the top for the bar or hides a scroll-edge effect; the list's own props (its content
 * style, `keyboardDismissMode`, its scroll handlers and size reports) win over the screen's, and the keyboard stays the
 * layout's business (ChatLayout docks the composer and the list follows its frame), so UIKit's keyboard inset
 * adjustment is off here. The list clones the returned element with its own ref, so a component (not a bare ScrollView)
 * receives it and hands the scroll view to both the list and the screen's scroll target.
 * `transcriptScroll.android.ts` keeps the legacy entry's component (the toolbar is outside the screen there).
 */
import React, {useCallback} from 'react';
import {ScrollView} from 'react-native';
import type {LayoutChangeEvent, ScrollViewProps} from 'react-native';
import {useScreenContentStyle, useScreenScrollProps} from '../../nav';

type ScrollViewRef = React.ComponentRef<typeof ScrollView>;

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') {
    ref(value);
  } else if (ref) {
    (ref as React.RefObject<T | null>).current = value;
  }
}

function TranscriptScrollView({
  ref,
  onLayout,
  onContentSizeChange,
  contentContainerStyle,
  ...props
}: ScrollViewProps & {ref?: React.Ref<ScrollViewRef>}): React.JSX.Element {
  // The screen's scroll props leave out bottom chrome that rides the keyboard (ChatLayout's in-flow composer dock is
  // reported with `ridesKeyboard`), so the dock this scroll view already ends above is never counted again here.
  // Nor the screen's `contentInset` / `scrollIndicatorInsets` (floating bottom chrome): under ChatLayout the platform's
  // keyboard dock writes the transcript's bottom insets natively, frame by frame with the keyboard, and a prop React
  // Native re-applies would write over it; the dock's inset already covers the composer, what it rests on and the keyboard.
  const {
    ref: targetRef,
    onLayout: onTargetLayout,
    onContentSizeChange: onTargetContentSize,
    contentContainerStyle: screenContentStyle,
    automaticallyAdjustKeyboardInsets,
    keyboardDismissMode,
    contentInset,
    scrollIndicatorInsets,
    ...screen
  } = useScreenScrollProps();
  void screenContentStyle;
  void automaticallyAdjustKeyboardInsets;
  void keyboardDismissMode;
  void contentInset;
  void scrollIndicatorInsets;
  // No `fill: 'visible'` here: the ChatMessageList sizes a short thread's container to the visible height itself, from
  // UIKit's own rest offset (a presented route reports no bar to the router, so the router's fill would size it to the
  // whole frame there); two owners would take the larger, wrong number.
  const contentStyle = useScreenContentStyle(contentContainerStyle);
  const joined = useCallback(
    (node: ScrollViewRef | null) => {
      assignRef(ref, node);
      assignRef(targetRef as React.Ref<ScrollViewRef> | undefined, node);
    },
    [ref, targetRef],
  );
  // The list's props come after the screen's, so the list's own scroll settings win. The list never sets `nativeID` or
  // `contentInsetAdjustmentBehavior` (the test pins it), so the screen's scroll-target identity and UIKit's automatic
  // adjustment always stand.
  return (
    <ScrollView
      {...screen}
      {...props}
      ref={joined}
      contentContainerStyle={contentStyle}
      automaticallyAdjustKeyboardInsets={false}
      onLayout={(event: LayoutChangeEvent) => {
        onLayout?.(event);
        onTargetLayout?.(event);
      }}
      onContentSizeChange={(width: number, height: number) => {
        onContentSizeChange?.(width, height);
        onTargetContentSize?.(width, height);
      }}
    />
  );
}

/** The transcript list's `renderScrollComponent`: its ScrollView as the screen's scroll target, with the screen's content padding added to the list's. */
export function transcriptScrollComponent(
  props: ScrollViewProps,
): React.ReactElement {
  return <TranscriptScrollView {...props} />;
}
