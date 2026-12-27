// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavItem — one destination in a SideNav, optionally holding nested items (core SideNavItem).
 * @input label, icon, selectedIcon, isSelected, isDisabled, href, onClick, endContent, actions, children, collapsible,
 *   size; id/isHidden
 * @output A row Pressable (role link with href, button with onClick or as a group toggle) with the selected state:
 *   icon · label · end content · expand toggle · actions, then its nested items indented one step; in a collapsed
 *   rail only the icon, named by the label (no long-press tooltip on an item that acts), and nested items open in a flyout
 * @position In SideNav or a SideNavSection
 * RN/system control: React Native `Pressable` (platform press feedback). No system side-bar row exists in RN core.
 *   The collapsed rail's flyout is B09 Popover (anchored at the row's end, a bottom sheet on a compact screen).
 * Groups (collapsible): the row toggles when it leads nowhere, else a separate chevron button does; both carry the
 *   expanded state (core: the disclosure pattern); collapsed nested items stay mounted, hidden and out of the
 *   accessibility tree. Selected: the selected state (React Native has no aria-current).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {Popover} from '../Popover/Popover';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {
  FlyoutContext,
  isPresent,
  NestingContext,
  useCollapseState,
  useSideNavContext,
} from './internal/context';
import {useNavRenderMode} from '../TopNav/internal/context';
import type {SideNavItemCoreProps} from './SideNavItem.contract';
import {
  SIDE_NAV_ITEM_CONTROL_SLOT,
  SIDE_NAV_ITEM_ICON_SLOT,
  useSideNavItemStyles,
} from './SideNavItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';

export type SideNavItemProps = SideNavItemCoreProps & RNBaseProps;

export function SideNavItem({
  label,
  icon,
  selectedIcon,
  isSelected = false,
  isDisabled = false,
  href,
  onClick: onClickProp,
  onPress: onPressProp,
  endContent,
  actions,
  children,
  collapsible,
  size = 'md',
  ...base
}: SideNavItemProps): React.JSX.Element {
  useInspectable('SideNavItem', base, undefined, size);
  const onClick = pressHandler(onPressProp, onClickProp);
  const s = useSideNavItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const nav = useSideNavContext();
  const level = React.useContext(NestingContext);
  const flyout = React.useContext(FlyoutContext);
  const openURL = useOpenURL();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'SideNavItem',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  const renderMode = useNavRenderMode();
  const group = useCollapseState(collapsible);
  const [isFlyoutOpen, setFlyoutOpen] = React.useState(false);

  const isRail = nav?.isCollapsed === true && level === 0 && flyout === null;
  const tooltip = useTooltipTrigger(isRail ? label : undefined, ref, {
    hasAction: !isDisabled,
  });
  const hasChildren = isPresent(children);
  const isGroup = hasChildren && collapsible !== undefined;
  const isGroupCollapsed = isGroup && group.isCollapsed;
  const accepted = href !== undefined && isAcceptedHref(href);
  const isActionable = accepted || onClick !== undefined;
  const rowToggles = isGroup && !isActionable && !isRail;
  const opensFlyout = isRail && hasChildren;
  const ink = isDisabled
    ? s.ink.disabled
    : isSelected
      ? s.ink.selected
      : s.ink.rest;
  const shownIcon =
    isSelected && selectedIcon !== undefined ? selectedIcon : icon;

  const onPress = () => {
    if (isDisabled || opensFlyout) {
      return;
    }
    if (rowToggles) {
      group.setCollapsed(!group.isCollapsed);
      return;
    }
    onClick?.();
    if (accepted) {
      openURL(href);
    }
    if (isActionable) {
      flyout?.close();
      // A destination chosen inside a mobile drawer (AppShell's or a MobileNav) closes it, as on the web: controlled,
      // through the shell's onOpenChange(false).
      renderMode.closeNav?.();
    }
  };
  const role =
    isActionable && !opensFlyout
      ? accepted
        ? 'link'
        : 'button'
      : rowToggles || opensFlyout
        ? 'button'
        : 'text';
  const baseProps = baseTargetProps(base);

  const row = (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={onPress}
      onLongPress={tooltip.onLongPress}
      onPressOut={tooltip.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole={role}
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={{
        selected: isSelected,
        disabled: isDisabled,
        ...(rowToggles
          ? {expanded: !group.isCollapsed}
          : opensFlyout
            ? {expanded: isFlyoutOpen}
            : null),
      }}
      style={[
        s.row,
        s.height[size],
        level > 0 && !isRail && {paddingStart: s.indent.paddingStart * level},
        isRail && s.rail,
        isSelected && s.selected,
        feedback.clip,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <SurroundingText color={ink.color} textStyle={s.label[size]}>
          {shownIcon !== undefined ? (
            <SlotSizeContext.Provider value={SIDE_NAV_ITEM_ICON_SLOT[size]}>
              <Icon icon={shownIcon} />
            </SlotSizeContext.Provider>
          ) : isRail ? (
            <RNText
              style={[s.label[size], ink]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              {...textRamp('label')}>
              {Array.from(label)[0] ?? ''}
            </RNText>
          ) : null}
          {isRail ? null : (
            <View style={s.labelBox}>
              <RNText
                style={[s.label[size], ink]}
                numberOfLines={1}
                ellipsizeMode="tail"
                {...textRamp('label')}>
                {label}
              </RNText>
            </View>
          )}
          {!isRail && isPresent(endContent) ? (
            <SlotSizeContext.Provider value={SIDE_NAV_ITEM_ICON_SLOT[size]}>
              <View style={s.slot}>{endContent}</View>
            </SlotSizeContext.Provider>
          ) : null}
          {rowToggles ? (
            <SlotSizeContext.Provider value={SIDE_NAV_ITEM_ICON_SLOT[size]}>
              <Icon icon={group.isCollapsed ? 'chevronRight' : 'chevronDown'} />
            </SlotSizeContext.Provider>
          ) : null}
          {isDisabled ? null : feedback.overlay(state)}
        </SurroundingText>
      )}
    </Pressable>
  );

  const line = (
    <View style={s.line}>
      {opensFlyout ? (
        <Popover
          content={
            <FlyoutContext.Provider value={{close: () => setFlyoutOpen(false)}}>
              <NestingContext.Provider value={0}>
                <View style={s.flyout}>{children}</View>
              </NestingContext.Provider>
            </FlyoutContext.Provider>
          }
          isOpen={isFlyoutOpen}
          onOpenChange={next => setFlyoutOpen(next && !isDisabled)}
          label={label}
          placement="end"
          alignment="start"
          presentation="adaptive"
          {...(base.id !== undefined ? {id: `${base.id}-flyout`} : null)}>
          {row}
        </Popover>
      ) : (
        row
      )}
      {isGroup && isActionable && !isRail ? (
        <GroupToggle
          label={label}
          isCollapsed={group.isCollapsed}
          isDisabled={isDisabled}
          size={size}
          onPress={() => group.setCollapsed(!group.isCollapsed)}
          testID={base.id !== undefined ? `${base.id}-toggle` : undefined}
        />
      ) : null}
      {!isRail && isPresent(actions) ? (
        <SlotSizeContext.Provider value={SIDE_NAV_ITEM_CONTROL_SLOT[size]}>
          <View style={s.slot}>{actions}</View>
        </SlotSizeContext.Provider>
      ) : null}
    </View>
  );

  return (
    <View style={s.container}>
      {line}
      {hasChildren && !isRail ? (
        <NestingContext.Provider value={level + 1}>
          <View
            style={isGroupCollapsed ? s.hidden : null}
            {...(isGroupCollapsed
              ? {
                  accessibilityElementsHidden: true,
                  importantForAccessibility: 'no-hide-descendants' as const,
                }
              : null)}
            {...(base.id !== undefined
              ? {testID: `${base.id}-children`}
              : null)}>
            {children}
          </View>
        </NestingContext.Provider>
      ) : null}
    </View>
  );
}
SideNavItem.astryxPart = 'SideNavItem';

/** The separate expand/collapse button of a group whose row itself navigates. */
function GroupToggle({
  label,
  isCollapsed,
  isDisabled,
  size,
  onPress,
  testID,
}: {
  label: string;
  isCollapsed: boolean;
  isDisabled: boolean;
  size: 'sm' | 'md' | 'lg';
  onPress: () => void;
  testID: string | undefined;
}): React.JSX.Element {
  const s = useSideNavItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'SideNavItem',
    part: 'toggle',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const ink = isDisabled ? s.ink.disabled : s.ink.rest;
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isDisabled) {
          onPress();
        }
      }}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole="button"
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={{expanded: !isCollapsed, disabled: isDisabled}}
      style={[s.toggle, s.height[size]]}
      {...(testID !== undefined ? {testID} : null)}>
      {state => (
        <SurroundingText color={ink.color}>
          <SlotSizeContext.Provider value={SIDE_NAV_ITEM_ICON_SLOT[size]}>
            <Icon icon={isCollapsed ? 'chevronRight' : 'chevronDown'} />
          </SlotSizeContext.Provider>
          {isDisabled ? null : feedback.overlay(state)}
        </SurroundingText>
      )}
    </Pressable>
  );
}
