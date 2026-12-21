// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Page dots — the page indicator Carousel draws with hasPageDots: a row of dots with the current one drawn long, or a "2 / 5" readout (ported from core
 * Pagination's dots variant; the indicator without its previous/next buttons).
 * @input page, totalPages, onChange, size, isDisabled, label, variant; id/isHidden
 * @output dots (or the numeric pill); with onChange one adjustable element ("Page 2 of 5") whose increment/decrement
 *   and a tap on the trailing or leading half move one page; without it a read-only text element
 * @position under a Pager or Carousel, over media in a story or onboarding flow
 * RN/system control: none fits — UIPageControl is not exposed by React Native and Android has no page control; Views,
 *   with a `Pressable` row as the press surface when it takes input.
 * Composition: the row is the one element; dots are drawn and hidden. The long dot grows over the theme's fast
 *   duration on the JS driver (width cannot use the native driver); under Reduce Motion it changes at once.
 */
import React from 'react';
import {Animated, StyleSheet, Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {useTargetAudit} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {NativeCapsule} from '../../internal/nativeCapsule';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';
import {formatMessage, useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {useHitSlop} from '../../platform/hitTarget';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {tapStep} from './tapStep';
import type {PageDotsCoreProps} from './pageDotsProps';
import {dotGrowDuration, dotWidths, usePageDotsStyles} from './pageDots.styles';
import {withInspectRef} from '../../platform/inspect/registry';
import {useInspectable} from '../../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

/** The indicator's props, plus the component name its press-target audit uses (PageDots). */
export type PageDotsViewProps = PageDotsCoreProps &
  RNBaseProps & {inspectName: 'PageDots'};

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

/**
 * The dots: one native capsule per page, each placed after the ones before it (its offset the sum of their widths and
 * gaps), so a change of page grows one dot and shrinks the other while the dots between slide, all on the native driver
 * (transforms only) — the look of a row of dots whose widths animate, without JavaScript per frame.
 */
function Dots({
  count,
  current,
  size,
  isDisabled,
}: {
  count: number;
  current: number;
  size: 'sm' | 'md';
  isDisabled: boolean;
}): React.JSX.Element {
  const s = usePageDotsStyles();
  const a = useAstryx();
  const {rest: restWidth, current: currentWidth} = dotWidths(a, size);
  const gap = s.row[size].gap as number;
  const thickness = s.dot[size].height as number;
  const duration = dotGrowDuration(a);
  const targetOf = React.useCallback(
    (index: number) => (index + 1 === current ? currentWidth : restWidth),
    [current, currentWidth, restWidth],
  );
  // One width per dot, made once per page count (at its target: nothing animates at mount).
  const values = React.useMemo(
    () =>
      Array.from(
        {length: count},
        (_, index) => new Animated.Value(targetOf(index)),
      ), // eslint-disable-next-line react-hooks/exhaustive-deps
    [count],
  );
  const shown = React.useRef<number[]>([]);
  if (shown.current.length !== count) {
    shown.current = values.map((_, index) => targetOf(index));
  }
  React.useEffect(() => {
    // Animate only a change of page (nothing at mount or for an unchanged width).
    const changes = values
      .map((value, index) => ({value, index, target: targetOf(index)}))
      .filter(({index, target}) => shown.current[index] !== target);
    if (changes.length === 0) {
      return undefined;
    }
    for (const {index, target} of changes) {
      shown.current[index] = target;
    }
    if (duration === 0) {
      for (const {value, target} of changes) {
        value.setValue(target);
      }
      return undefined;
    }
    const animation = Animated.parallel(
      changes.map(({value, target}) =>
        Animated.timing(value, {
          toValue: target,
          duration,
          useNativeDriver: USE_NATIVE_DRIVER,
          isInteraction: false,
        }),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [values, targetOf, duration]);
  // Each dot's offset: the widths and gaps of the dots before it (Animated sums: the native driver adds them).
  const offsets = React.useMemo(() => {
    const out: Array<Animated.Value | Animated.AnimatedAddition> = [
      new Animated.Value(0),
    ];
    for (let index = 1; index < values.length; index += 1) {
      out.push(
        Animated.add(out[index - 1]!, Animated.add(values[index - 1]!, gap)),
      );
    }
    return out;
  }, [values, gap]);
  // The row's width is the same at every moment (one long dot), so it is laid out once.
  const rowWidth =
    count > 0 ? currentWidth + (count - 1) * (restWidth + gap) : 0;
  return (
    <View style={{width: rowWidth, height: thickness}}>
      {values.map((value, index) => (
        <NativeCapsule
          key={index}
          axis="x"
          offset={offsets[index]!}
          length={value}
          thickness={thickness}
          color={
            (isDisabled
              ? s.disabled
              : index + 1 === current
                ? s.current
                : s.rest
            ).backgroundColor as string
          }
          isRTL={a.isRTL}
          style={styles.dot}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({dot: {top: 0}});

export function PageDotsView({
  inspectName,
  page,
  totalPages,
  onChange,
  size = 'md',
  isDisabled = false,
  label,
  variant = 'dots',
  ...base
}: PageDotsViewProps): React.JSX.Element {
  const s = usePageDotsStyles();
  const a = useAstryx();
  const strings = useStrings();
  const count = Math.max(1, Math.round(totalPages));
  const current = Math.min(Math.max(1, Math.round(page)), count);
  const n = (value: number) => formatNumber(strings, value);
  const valueText = formatMessage(strings.pageOf, {
    page: n(current),
    count: n(count),
  });
  const isInteractive = onChange !== undefined;
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(isInteractive ? ref : NO_TARGET, {
    component: inspectName,
    hitSlop,
  });
  const [rowWidth, setRowWidth] = React.useState(0);
  const [isFocused, setFocused] = React.useState(false);

  const go = (next: number) => {
    if (isDisabled || !onChange) {
      return;
    }
    const target = Math.min(Math.max(1, next), count);
    if (target !== current) {
      onChange(target);
    }
  };

  const content =
    variant === 'numeric' ? (
      <View style={s.readout}>
        <RNText
          style={[s.readoutWords[size], isDisabled && s.readoutDisabled]}
          {...textRamp(size === 'sm' ? 'supporting' : 'label')}>
          {formatMessage(strings.pageFraction, {
            page: n(current),
            count: n(count),
          })}
        </RNText>
      </View>
    ) : (
      <Dots
        count={count}
        current={current}
        size={size}
        isDisabled={isDisabled}
      />
    );

  const baseProps = baseTargetProps(base);
  if (!isInteractive) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={label ?? strings.pager}
        accessibilityValue={{text: valueText}}
        {...baseProps}
        style={[s.root, baseProps.style]}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      hitSlop={hitSlop}
      onLayout={(event: LayoutChangeEvent) =>
        setRowWidth(event.nativeEvent.layout.width)
      }
      onPress={(event: GestureResponderEvent) => {
        go(current + tapStep(event.nativeEvent.locationX, rowWidth, a.isRTL));
      }}
      // An assistive activation has no touch position to pick a side from. It steps forward, as the increment action
      // does.
      {...(isDisabled ? null : {onAccessibilityTap: () => go(current + 1)})}
      {...(isDisabled ? {disabled: true} : null)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="adjustable"
      accessibilityLabel={label ?? strings.pager}
      accessibilityValue={{min: 1, max: count, now: current, text: valueText}}
      accessibilityState={{disabled: isDisabled}}
      accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        if (event.nativeEvent.actionName === 'increment') {
          go(current + 1);
        }
        if (event.nativeEvent.actionName === 'decrement') {
          go(current - 1);
        }
      }}
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      style={[
        s.root,
        s.interactive,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {content}
    </Pressable>
  );
}

/**
 * Carousel's page dots part: the indicator with the inspector's PageDots entry.
 */
export function PageDotsPart(
  props: PageDotsCoreProps & RNBaseProps,
): React.JSX.Element {
  const {...base} = props;
  useInspectable('PageDots', base, base.variant, base.size);
  return <PageDotsView inspectName="PageDots" {...base} />;
}
