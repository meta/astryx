// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A floating surface's body when the surface is capped (FloatingSurface `capsContent` and `useFloatingMaxHeight`): it
 * scrolls inside the cap instead of overflowing it, flashes its scroll indicator once the overflow is known, and while
 * content remains below the fold its bottom edge fades into the surface fill, thinning natively over the fade's own
 * height as it reaches the end (internal/scroll/scrollEndFade: no JavaScript or render while scrolling). The scroll
 * view is always there (uncapped: no height limit, scrolling off), so a cap that appears or lifts while the surface is
 * open (rotation, a text-size change, content growing past the room) never remounts the body: focus and the state of a
 * field inside are kept. Used by the drawn Popover; the drawn menus have their own rows' scroll view.
 */
import React from 'react';
import {Animated, ScrollView, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {useScrollEndFade} from '../../internal/scroll/scrollEndFade';
import {translucentFill} from '../../platform/capabilities/MaterialSurface.styles';
import {useFloatingMaxHeight} from './anchored';

/** The fade's bands over the bottom of the body (alpha of the surface fill, top to bottom) and each band's height. */
const FADE_BANDS = [0.2, 0.45, 0.7, 0.9] as const;
const FADE_BAND_HEIGHT = 6;
const FADE_HEIGHT = FADE_BANDS.length * FADE_BAND_HEIGHT;

export function CappedBody({
  fadeColor,
  testID,
  children,
}: {
  fadeColor: ColorValue | undefined;
  testID?: string | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const cap = useFloatingMaxHeight();
  const [contentHeight, setContentHeight] = React.useState<number | null>(null);
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const overflows =
    cap !== undefined && contentHeight !== null && contentHeight > cap;
  React.useEffect(() => {
    if (!overflows) {
      return undefined;
    }
    const timer = setTimeout(
      () =>
        (
          scroll.current as unknown as {
            flashScrollIndicators?: () => void;
          } | null
        )?.flashScrollIndicators?.(),
      250,
    );
    return () => clearTimeout(timer);
  }, [overflows]);
  const canFade =
    typeof fadeColor === 'string' &&
    translucentFill(fadeColor, 0.5) !== fadeColor;
  // Capped and overflowing, the scroll view is the cap's height: its end offset is the content past the cap.
  const endFade = useScrollEndFade(
    overflows ? contentHeight - cap : 0,
    FADE_HEIGHT,
    scroll,
  );
  const fadeStyle = React.useMemo(
    () => [styles.fade, endFade.style],
    [endFade.style],
  );
  return (
    <View>
      <ScrollView
        ref={endFade.ref}
        {...(testID !== undefined ? {testID: `${testID}-scroll`} : null)}
        style={
          cap !== undefined ? {maxHeight: cap, flexGrow: 0} : styles.uncapped
        }
        scrollEnabled={overflows}
        // A tap on a control inside (Save, a second field) with the keyboard up acts at once, as in a body without a scroll view
        // (the default would spend that tap dismissing the keyboard).
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={overflows}
        persistentScrollbar={overflows}
        scrollEventThrottle={endFade.scrollEventThrottle}
        onContentSizeChange={(_width, next) =>
          setContentHeight(previous => (previous === next ? previous : next))
        }>
        {children}
      </ScrollView>
      {overflows && canFade ? (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={fadeStyle}
          {...(testID !== undefined ? {testID: `${testID}-fade`} : null)}>
          {FADE_BANDS.map(alpha => (
            <View
              key={alpha}
              style={{
                height: FADE_BAND_HEIGHT,
                backgroundColor: translucentFill(fadeColor as string, alpha),
              }}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: {position: 'absolute', left: 0, right: 0, bottom: 0},
  uncapped: {flexGrow: 0},
});
