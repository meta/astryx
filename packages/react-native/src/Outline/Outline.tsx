// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Outline — a table of contents for one long page: heading entries beside a track with a sliding active indicator
 * (core Outline).
 * @input items, activeId, onActiveIdChange, label, density, onNavigateStart, onNavigateEnd, offset, hasScrollOnClick;
 *   id/isHidden
 * @output a column of entries indented by heading level, each a link named by its words (the active one `selected`
 *   and named as the current section); the indicator slides to the active entry with useMotion()
 * @position beside documentation, help and long settings pages
 * RN/system control: React Native `Pressable` entries and an `Animated.View` indicator; no system outline view is in
 *   React Native core. React Native has no document headings to observe, so there is no built-in scroll-spy and the
 *   Outline does not scroll the content: a press makes the entry active and reports start then end of navigation at
 *   once, and the app scrolls (controlled `activeId` follows its own scroll position).
 * Composition: entries come from `items` data; the region name is a leading VisuallyHidden word (B05 RegionName).
 */
import React from 'react';
import {Animated, Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {RegionName} from '../Layout/internal/content';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {useMotion} from '../platform/useMotion';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {OutlineCoreProps, OutlineItem} from './Outline.contract';
import {
  OUTLINE_RULE_WIDTH,
  useOutlineStyles,
  type OutlineDensity,
} from './Outline.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {NativeCapsule} from '../internal/nativeCapsule';
import {USE_NATIVE_DRIVER} from '../internal/nativeDriver';

export type OutlineProps = OutlineCoreProps & RNBaseProps;

export function Outline({
  items,
  activeId,
  onActiveIdChange,
  label: labelProp,
  density = 'default',
  onNavigateStart,
  onNavigateEnd,
  offset = 0,
  hasScrollOnClick = true,
  ...base
}: OutlineProps): React.JSX.Element {
  useInspectable('Outline', base);
  const s = useOutlineStyles();
  const strings = useStrings();
  const label = labelProp ?? strings.tableOfContents;
  const motion = useMotion();
  useControlledWarning('Outline', {
    value: activeId,
    onChange: onActiveIdChange,
    valueName: 'activeId',
    onChangeName: 'onActiveIdChange',
  });
  const [ownActive, setOwnActive] = React.useState<string | undefined>(
    items[0]?.id,
  );
  const active = activeId ?? ownActive;
  // offset and hasScrollOnClick describe the scroll the Outline performs on the web; it performs none here (gaps).
  // eslint-disable-next-line no-void -- read on purpose (see above)
  void offset;
  // eslint-disable-next-line no-void -- read on purpose (see above)
  void hasScrollOnClick;

  const shallowest = items.reduce((min, item) => Math.min(min, item.level), 6);
  const [boxes, setBoxes] = React.useState<
    Readonly<Record<string, {y: number; height: number}>>
  >({});
  const box = active !== undefined ? boxes[active] : undefined;
  const top = React.useRef(new Animated.Value(0)).current;
  const height = React.useRef(new Animated.Value(0)).current;
  const placed = React.useRef(false);
  React.useEffect(() => {
    if (!box) {
      return undefined;
    }
    if (motion.reduced || !placed.current) {
      top.setValue(box.y);
      height.setValue(box.height);
      placed.current = true;
      return undefined;
    }
    const animation = Animated.parallel([
      // On the native driver (NativeCapsule moves and scales by transforms).
      Animated.timing(top, {
        toValue: box.y,
        duration: motion.duration,
        easing: motion.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(height, {
        toValue: box.height,
        duration: motion.duration,
        easing: motion.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [box, motion, top, height]);

  const navigate = (item: OutlineItem) => {
    onNavigateStart?.(item.id);
    if (activeId === undefined) {
      setOwnActive(item.id);
    }
    if (item.id !== active) {
      onActiveIdChange?.(item.id);
    }
    onNavigateEnd?.(item.id);
  };

  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <RegionName label={label} />
      <View style={s.list}>
        <View style={s.track} />
        {box ? (
          <NativeCapsule
            axis="y"
            offset={top}
            length={height}
            thickness={OUTLINE_RULE_WIDTH}
            color={s.indicator.backgroundColor}
            style={s.indicator}
            {...(base.id !== undefined
              ? {testID: `${base.id}-indicator`}
              : null)}
          />
        ) : null}
        {items.map(item => (
          <Entry
            key={item.id}
            item={item}
            depth={Math.max(0, item.level - shallowest)}
            density={density}
            isActive={item.id === active}
            onActivate={() => navigate(item)}
            onLayout={(event: LayoutChangeEvent) => {
              const {y, height: h} = event.nativeEvent.layout;
              setBoxes(current =>
                current[item.id]?.y === y && current[item.id]?.height === h
                  ? current
                  : {...current, [item.id]: {y, height: h}},
              );
            }}
          />
        ))}
      </View>
    </View>
  );
}

interface EntryProps {
  item: OutlineItem;
  depth: number;
  density: OutlineDensity;
  isActive: boolean;
  onActivate: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
}

/** One heading entry: a link, padded to the hit floor and audited, indented by depth. */
function Entry({
  item,
  depth,
  density,
  isActive,
  onActivate,
  onLayout,
}: EntryProps): React.JSX.Element {
  const s = useOutlineStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'Outline',
    part: 'item',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onLayout={onLayout}
      onPress={onActivate}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessible
      accessibilityRole="link"
      accessibilityLabel={composeLabel(strings, [
        item.label,
        isActive && strings.currentSection,
      ])}
      accessibilityState={{selected: isActive}}
      style={[
        s.item,
        s.density[density],
        s.depth[String(Math.min(depth, 5))],
        isFocused && s.focusRing,
      ]}>
      {state => (
        <>
          <RNText
            style={[s.words, isActive && s.activeWords]}
            {...textRamp('body')}>
            {item.label}
          </RNText>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
