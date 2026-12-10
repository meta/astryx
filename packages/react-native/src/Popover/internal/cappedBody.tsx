// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A floating surface's body when the surface is capped (FloatingSurface `capsContent` and `useFloatingMaxHeight`): it
 * scrolls inside the cap instead of overflowing it, flashes its scroll indicator once the overflow is known, and while
 * content remains below the fold its bottom edge fades into the surface fill until it is scrolled to the end. The scroll
 * view is always there (uncapped: no height limit, scrolling off), so a cap that appears or lifts while the surface is
 * open (rotation, a text-size change, content growing past the room) never remounts the body: focus and the state of a
 * field inside are kept. Used by the drawn Popover; the drawn menus have their own rows' scroll view.
 */
import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {translucentFill} from '../../platform/capabilities/MaterialSurface.styles';
import {useFloatingMaxHeight} from './anchored';

/** The fade's bands over the bottom of the body (alpha of the surface fill, top to bottom) and each band's height. */
const FADE_BANDS = [0.2, 0.45, 0.7, 0.9] as const;
const FADE_BAND_HEIGHT = 6;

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
  const [atEnd, setAtEnd] = React.useState(false);
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const overflows =
    cap !== undefined && contentHeight !== null && contentHeight > cap;
  React.useEffect(() => {
    if (!overflows) return undefined;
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
  return (
    <View>
      <ScrollView
        ref={scroll}
        {...(testID !== undefined ? {testID: `${testID}-scroll`} : null)}
        style={
          cap !== undefined ? {maxHeight: cap, flexGrow: 0} : styles.uncapped
        }
        scrollEnabled={overflows}
        // A tap on a control inside (Save, a second field) with the keyboard up acts at once, as before the scroll view
        // wrapped every popover's body (the default would spend that tap dismissing the keyboard).
        keyboardShouldPersistTaps="handled"
        bounces={false}
        showsVerticalScrollIndicator={overflows}
        persistentScrollbar={overflows}
        scrollEventThrottle={32}
        onScroll={event => {
          const {contentOffset, layoutMeasurement, contentSize} =
            event.nativeEvent;
          const end =
            contentOffset.y + layoutMeasurement.height >=
            contentSize.height - 1;
          setAtEnd(previous => (previous === end ? previous : end));
        }}
        onContentSizeChange={(_width, next) =>
          setContentHeight(previous => (previous === next ? previous : next))
        }>
        {children}
      </ScrollView>
      {overflows && !atEnd && canFade ? (
        <View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={styles.fade}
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
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: {position: 'absolute', left: 0, right: 0, bottom: 0},
  uncapped: {flexGrow: 0},
});
