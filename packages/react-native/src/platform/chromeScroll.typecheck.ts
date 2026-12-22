// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level checks (compiled by the library's typecheck, never run): a chrome scroll source's touch, drag and
// momentum handlers take React Native's event, as ScrollView's own do, so an app composes them with its own handlers.
import type {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewProps,
} from 'react-native';
import type {ScreenScrollProps} from '../navigation/chrome/screen';
import type {ChromeScrollBoundsProps} from './chromeScroll';

declare const scroll: ScreenScrollProps;
declare const bounds: ChromeScrollBoundsProps;
declare const event: NativeSyntheticEvent<NativeScrollEvent>;

// A scroll view's own handler calls the source's with its event.
export const composed: ScrollViewProps = {
  ...scroll,
  onScrollEndDrag: e => {
    scroll.onScrollEndDrag?.(e);
  },
  onTouchStart: e => bounds.onTouchStart?.(e),
};
// The screen's props with handlers of the app's own that take the event.
export const screenOwn: ScreenScrollProps = {
  ...scroll,
  onMomentumScrollEnd: e => e.nativeEvent,
  onTouchCancel: e => e.nativeEvent.touches.length,
};
scroll.onScrollEndDrag?.(event);
bounds.onMomentumScrollBegin?.(event);

// An event-taking handler fits the source's shape.
export const assigned: Pick<
  ChromeScrollBoundsProps,
  'onScrollBeginDrag' | 'onTouchEnd'
> = {
  onScrollBeginDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    e.nativeEvent.contentOffset.y,
  onTouchEnd: e => e.nativeEvent.touches.length,
};
