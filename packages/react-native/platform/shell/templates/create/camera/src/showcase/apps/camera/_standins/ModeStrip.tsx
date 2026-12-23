// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for the camera mode strip (gap: no snapping, centred option strip / wheel picker in Astryx);
 * not an Astryx component.
 *
 * A horizontal scroller of mode words with the selected word centred under the viewfinder and drawn in the camera's
 * highlight (`iconYellow`, the system Camera's yellow, from the theme). It snaps to each word: a fling or drag settles
 * on the nearest one and selects it; a tap on a word selects it; a change made elsewhere (a swipe across the
 * viewfinder) scrolls it to centre (a jump under Reduce Motion). Each word is a library Pressable (the shared press
 * controller: a drag never fires a tap; the theme's pressed overlay or ripple as press state) with the tab role and `selected` (R46), inside a tab list named "Camera mode".
 * While disabled the other words take `textDisabled` (R42). The app plays the `select` haptic and announces the mode
 * on every change; this strip only reports it.
 */
import React from 'react';
import {ScrollView, StyleSheet, Text as RNText, View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import {textStyle, useAstryx} from '@astryxdesign/react-native';
import {
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

export interface ModeStripOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface ModeStripProps<T extends string> {
  label: string;
  options: readonly ModeStripOption<T>[];
  value: T;
  onChange: (value: T) => void;
  isDisabled?: boolean;
  testID?: string;
}

/** The option whose centre is nearest the strip's centre at a scroll offset (exported for tests). */
export function nearestOption(
  centres: readonly number[],
  offset: number,
): number {
  let best = 0;
  let distance = Number.POSITIVE_INFINITY;
  centres.forEach((centre, index) => {
    const d = Math.abs(centre - offset);
    if (d < distance) {
      distance = d;
      best = index;
    }
  });
  return best;
}

const useStripStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {alignSelf: 'stretch'},
    content: {alignItems: 'center'},
    item: {
      paddingHorizontal: space.s3,
      paddingVertical: space.s2,
      minHeight: space.s11,
      justifyContent: 'center',
      borderRadius: a.tokens.radius.element,
      overflow: 'hidden',
    },
  };
});

export function ModeStrip<T extends string>({
  label,
  options,
  value,
  onChange,
  isDisabled = false,
  testID,
}: ModeStripProps<T>): React.JSX.Element {
  const a = useAstryx();
  const s = useStripStyles();
  const motion = useMotion();
  const feedback = usePressFeedback(a.tokens.radius.element);
  const scroller = React.useRef<ScrollViewInstance>(null);
  const [width, setWidth] = React.useState(0);
  const [frames, setFrames] = React.useState<
    Record<string, {x: number; width: number}>
  >({});
  const selectedIndex = Math.max(
    0,
    options.findIndex(option => option.value === value),
  );

  // Offsets that put each word's centre at the strip's centre (the content is padded by half the strip each side).
  const centres = React.useMemo(
    () =>
      options.map(option => {
        const frame = frames[option.value];
        return frame ? frame.x + frame.width / 2 - width / 2 : 0;
      }),
    [options, frames, width],
  );
  const isMeasured =
    width > 0 && options.every(option => frames[option.value] !== undefined);

  React.useEffect(() => {
    if (!isMeasured) {
      return;
    }
    scroller.current?.scrollTo({
      x: centres[selectedIndex] ?? 0,
      animated: !motion.reduced,
    });
  }, [isMeasured, centres, selectedIndex, motion.reduced]);

  // Only a person's drag or fling selects: the strip's own scrollTo (centring after a change made elsewhere, or the
  // first layout) can end in the same scroll events and must never pick a mode.
  const isUserScroll = React.useRef(false);
  const settle = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!isMeasured || !isUserScroll.current) {
        return;
      }
      isUserScroll.current = false;
      const index = nearestOption(centres, event.nativeEvent.contentOffset.x);
      const next = options[index];
      if (next && next.value !== value && !isDisabled) {
        onChange(next.value);
      } else {
        scroller.current?.scrollTo({
          x: centres[selectedIndex] ?? 0,
          animated: !motion.reduced,
        });
      }
    },
    [
      isMeasured,
      centres,
      options,
      value,
      isDisabled,
      onChange,
      selectedIndex,
      motion.reduced,
    ],
  );

  const onItemLayout = (key: T) => (event: LayoutChangeEvent) => {
    const {x, width: w} = event.nativeEvent.layout;
    setFrames(current =>
      current[key]?.x === x && current[key]?.width === w
        ? current
        : {...current, [key]: {x, width: w}},
    );
  };

  const word = textStyle(a, 'label');
  return (
    <View
      style={s.root}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      testID={testID}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!isDisabled}
        decelerationRate="fast"
        snapToOffsets={isMeasured ? centres : undefined}
        contentContainerStyle={[s.content, {paddingHorizontal: width / 2}]}
        onScrollBeginDrag={() => {
          isUserScroll.current = true;
        }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={event => {
          // A drag released without momentum settles here (a fling ends in onMomentumScrollEnd).
          const velocity = event.nativeEvent.velocity?.x ?? 0;
          if (Math.abs(velocity) < 0.05) {
            settle(event);
          }
        }}>
        {options.map(option => {
          const isSelected = option.value === value;
          // Unavailable (recording, counting down, no permission): the other words dim so the strip shows it cannot
          // change (R42); the current mode keeps its highlight.
          const wordColor = isSelected
            ? a.tokens.color.iconYellow
            : isDisabled
              ? a.tokens.color.textDisabled
              : a.tokens.color.onDark;
          return (
            <Pressable
              key={option.value}
              onLayout={onItemLayout(option.value)}
              accessibilityRole="tab"
              accessibilityLabel={option.label}
              accessibilityState={{selected: isSelected, disabled: isDisabled}}
              disabled={isDisabled}
              onPress={() => {
                if (!isSelected) {
                  onChange(option.value);
                }
              }}
              {...(feedback.androidRipple
                ? {android_ripple: feedback.androidRipple}
                : null)}
              style={s.item}
              testID={testID ? `${testID}-${option.value}` : undefined}>
              {state => (
                <>
                  {feedback.overlay(state)}
                  <RNText
                    style={[word, styles.word, {color: wordColor}]}
                    allowFontScaling>
                    {option.label.toUpperCase()}
                  </RNText>
                </>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({word: {textAlign: 'center'}});
