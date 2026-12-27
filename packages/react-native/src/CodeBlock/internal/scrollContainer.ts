// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/scrollContainer.ts
 * @input None (types)
 * @output `CodeBlockScrollProps`: the scroll-view props a screen gives a CodeBlock that is its vertical scroller
 *   (`scrollable`, library addition)
 * @position Imported by the CodeBlock contract (`typeImports`): React Native's ScrollView props are not a portable
 *   record. The same subset a screen hands its own scroll view (the router's `useScreenScrollProps` result fits), plus
 *   the scroll events and the ref. CodeBlock adds its own scroll handling beside them (the line window): a caller's
 *   `onScroll`, `onLayout`, `onContentSizeChange` and `ref` still run, and its `scrollEventThrottle` is kept.
 */
import type * as React from 'react';
import type {
  ScrollView,
  ScrollViewProps,
  StyleProp,
  ViewStyle,
} from 'react-native';

export type CodeBlockScrollProps = Pick<
  ScrollViewProps,
  | 'contentInset'
  | 'scrollIndicatorInsets'
  | 'contentInsetAdjustmentBehavior'
  | 'automaticallyAdjustsScrollIndicatorInsets'
  | 'automaticallyAdjustKeyboardInsets'
  | 'scrollToOverflowEnabled'
  | 'contentOffset'
  | 'alwaysBounceVertical'
  | 'bounces'
  | 'showsVerticalScrollIndicator'
  | 'keyboardDismissMode'
  | 'keyboardShouldPersistTaps'
  | 'refreshControl'
  | 'scrollEventThrottle'
  | 'onScroll'
  | 'onScrollBeginDrag'
  | 'onScrollEndDrag'
  | 'onMomentumScrollEnd'
  | 'onContentSizeChange'
  | 'onLayout'
  | 'nativeID'
> & {
  /** The scroll view's own style (a screen's side insets). */
  style?: StyleProp<ViewStyle>;
  /** Padding around the block's header and lines, inside the scroll content. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** The scroll view (scroll to top, a chrome scroll source's `scrollViewRef`). */
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
};
