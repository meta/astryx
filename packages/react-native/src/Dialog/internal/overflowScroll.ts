// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Dialog/internal/overflowScroll.ts
 * @input Whether the surface is drawn inline (in a page) rather than in its own Modal window
 * @output ScrollView props: scrolling and the vertical bounce only while the content is taller than the scroll area
 * @position Round-2 library fix (doc-site review, reported by the app fixer). An inline Dialog or AlertDialog sits in a
 *   scrolling page; a body ScrollView that can always scroll (and bounces) takes a vertical swipe that starts on it, so
 *   the page stalls. Inline bodies therefore scroll only once measured content overflows the measured area; until
 *   both sizes are known nothing is captured. Modal surfaces keep the plain ScrollView (they own their window).
 */
import React from 'react';
import type {LayoutChangeEvent, ScrollViewProps} from 'react-native';

type OverflowScrollProps = Pick<
  ScrollViewProps,
  'scrollEnabled' | 'alwaysBounceVertical' | 'onLayout' | 'onContentSizeChange'
>;

/** True when `content` is taller than `area` by more than half a point; false while either is unknown. */
export function overflows(
  area: number | null,
  content: number | null,
): boolean {
  return area !== null && content !== null && content > area + 0.5;
}

export function useOverflowScroll(isInline: boolean): OverflowScrollProps {
  const [area, setArea] = React.useState<number | null>(null);
  const [content, setContent] = React.useState<number | null>(null);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => setArea(event.nativeEvent.layout.height),
    [],
  );
  const onContentSizeChange = React.useCallback(
    (_width: number, height: number) => setContent(height),
    [],
  );
  if (!isInline) {
    return {};
  }
  return {
    scrollEnabled: overflows(area, content),
    alwaysBounceVertical: false,
    onLayout,
    onContentSizeChange,
  };
}
