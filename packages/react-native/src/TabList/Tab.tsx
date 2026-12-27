// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tab — one destination in a TabList (core Tab).
 * @input value, label, isLabelHidden, href, icon, selectedIcon, endContent; id/isHidden
 * @output A Pressable exposed as a tab with the selected state (role `tab` on Android, the button trait on iOS, where
 *   React Native 0.88 gives `tab` no trait; every tab the same, only `selected` differs; its place "2 of 3" in the
 *   value on both): icon (selectedIcon while selected) · label · end content;
 *   in a `fill` strip a tab with an icon is a tab-bar tab: icon above label (or the icon alone when isLabelHidden),
 *   the selected one tinted with the accent and no strip underline (the phone tab-bar arrangement); its icon sits in a
 *   fixed frame (core Icon `lg`, following a quarter of the text-size growth, at most `size.elementMd`) so a large
 *   text size grows the label, never the glyph into the bar (round-2 review)
 * @position Inside TabList, beside other Tabs and a TabMenu
 * RN/system control: React Native `Pressable` with the platform's press feedback (Android ripple, iOS highlight).
 *   UITabBar / Material NavigationBar are not bridged by RN core and cannot hold a TabMenu or theme tokens.
 * Behaviour: a press reports `value` to TabList onChange (every press, as core's click does, so an app can pop to a
 *   tab's root on a repeat press), then opens an accepted `href` through LinkProvider. An icon-only tab
 *   (isLabelHidden) is named by `label`, which is its accessibility hint too (no long-press tooltip: a hold on a tab
 *   fires on release like any tab). Outside a TabList it draws unselected.
 * Composition: reads TabListContext; reports its layout so the strip's indicator follows the selected tab.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {isAcceptedHref} from '../internal/href';
import {IconFrameContext} from '../internal/iconFrame';
import {useOpenURL} from '../internal/link';
import {tabPositionValue, tabRole} from '../internal/platformRoles';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {useTabListContext} from './internal/context';
import type {TabCoreProps} from './Tab.contract';
import {TAB_ICON_SLOT, TAB_STACKED_ICON_SLOT, useTabStyles} from './Tab.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type TabProps = TabCoreProps & RNBaseProps;

const isPresent = (node: React.ReactNode) =>
  node !== undefined && node !== null && node !== false;

export function Tab({
  value,
  label,
  isLabelHidden = false,
  href,
  icon,
  selectedIcon,
  endContent,
  ...base
}: TabProps): React.JSX.Element {
  useInspectable('Tab', base);
  const s = useTabStyles();
  const a = useAstryx();
  const strings = useStrings();
  const list = useTabListContext();
  const openURL = useOpenURL();
  const position = usePosition();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: 'Tab', ...(hitSlop ? {hitSlop} : null)});
  const tooltip = useTooltipTrigger(isLabelHidden ? label : undefined, ref, {
    hasAction: true,
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);

  const size = list?.size ?? 'md';
  const isSelected = list !== null && list.value === value;
  const shownIcon = isSelected && isPresent(selectedIcon) ? selectedIcon : icon;
  // A fill-strip tab with an icon is a tab-bar tab, labelled or icon-only: stacked arrangement, accent selection,
  // and the strip draws no underline for it (it reports isStacked).
  const isStacked = list?.layout === 'fill' && isPresent(shownIcon);
  const ink = (
    isSelected
      ? isStacked
        ? s.ink.stackedSelected
        : s.ink.selected
      : s.ink.rest
  ).color;
  const labelStyle = isStacked ? s.label.stacked : s.label[size];
  const accepted = href !== undefined && isAcceptedHref(href);

  const report = list?.reportLayout;
  const lastLayout = React.useRef<{x: number; width: number} | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const {x, width} = event.nativeEvent.layout;
    lastLayout.current = {x, width};
    report?.(value, {x, width, isStacked});
  };
  // A change of arrangement (or value) re-reports the last known box; unmounting removes it.
  React.useEffect(() => {
    if (lastLayout.current !== null) {
      report?.(value, {...lastLayout.current, isStacked});
    }
    return () => report?.(value, null);
  }, [report, value, isStacked]);

  const baseProps = baseTargetProps(base);
  // overflow 'menu': a tab in the More menu stays mounted to keep its measured width, out of the row and unseen.
  const isCollapsed = list?.collapsed?.has(value) === true;
  const collapsed = isCollapsed
    ? {
        pointerEvents: 'none' as const,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
        focusable: false,
      }
    : null;
  return (
    <Pressable
      {...baseProps}
      {...collapsed}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onLayout={onLayout}
      onPress={() => {
        list?.select(value);
        if (accepted) {
          openURL(href);
        }
      }}
      onLongPress={tooltip.onLongPress}
      onPressOut={tooltip.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole={tabRole()}
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={{selected: isSelected}}
      accessibilityValue={tabPositionValue(
        strings,
        list === null ? null : (list.shownPositions?.get(value) ?? position),
      )}
      style={[
        s.root,
        s.height[size],
        list?.layout === 'fill' && s.fill,
        isStacked && s.stacked,
        feedback.clip,
        isFocused && s.focusRing,
        baseProps.style,
        isCollapsed && s.collapsed,
      ]}>
      {state => (
        <SurroundingText color={ink} textStyle={labelStyle}>
          {isPresent(shownIcon) ? (
            <SlotSizeContext.Provider
              value={isStacked ? TAB_STACKED_ICON_SLOT : TAB_ICON_SLOT[size]}>
              {isStacked ? (
                <IconFrameContext.Provider value={s.stackedIcon.width}>
                  <View style={s.stackedIcon}>{shownIcon}</View>
                </IconFrameContext.Provider>
              ) : (
                <View style={s.slot}>{shownIcon}</View>
              )}
            </SlotSizeContext.Provider>
          ) : null}
          {isLabelHidden ? null : (
            <RNText
              style={[
                labelStyle,
                !isStacked && isSelected && s.labelSelected,
                {color: ink},
                s.labelShrink,
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
              {...textRamp(isStacked ? 'supporting' : 'label')}>
              {label}
            </RNText>
          )}
          {isPresent(endContent) ? (
            <SlotSizeContext.Provider value={TAB_ICON_SLOT[size]}>
              <View style={s.slot}>{endContent}</View>
            </SlotSizeContext.Provider>
          ) : null}
          {feedback.overlay(state)}
        </SurroundingText>
      )}
    </Pressable>
  );
}
Tab.astryxPart = 'Tab';
