// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavCollapseButton — the toggle that collapses a SideNav to an icon rail and back (core SideNavCollapseButton).
 * @input collapsible, label, size, children; id/isHidden
 * @output An icon-only ghost IconButton (B03) named "Collapse navigation" / "Expand navigation" (or the SideNav's
 *   buttonLabel); with `label`, a ghost Button with the chevron and the words; with `children`, a Pressable around them
 * @position In SideNav's footer icon row (built in), or anywhere with the same controlled config as its SideNav
 * RN/system control: B03 IconButton / Button (React Native `Pressable`); no system control collapses a side bar.
 *   Their contracts carry no expanded state, so the name says which way it goes; the custom form says it in its state.
 * State: the `collapsible` prop when given (outside a SideNav), else the SideNav's context; neither: inert.
 * Size: explicit `size`, else its container's slot size (`sm` in the SideNav footer), else `md`.
 */
import React from 'react';
import {View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {IconButton} from '../IconButton/IconButton';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useSlotSize} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAstryx} from '../theme/useAstryx';
import {useSideNavContext} from './internal/context';
import type {SideNavCollapseButtonCoreProps} from './SideNavCollapseButton.contract';
import {
  COLLAPSE_ICON,
  useSideNavCollapseButtonStyles,
} from './SideNavCollapseButton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type SideNavCollapseButtonProps = SideNavCollapseButtonCoreProps &
  RNBaseProps;

export function SideNavCollapseButton({
  collapsible,
  label,
  size,
  children,
  ...base
}: SideNavCollapseButtonProps): React.JSX.Element {
  useInspectable('SideNavCollapseButton', base, undefined, size);
  const strings = useStrings();
  const nav = useSideNavContext();
  const resolved = useSlotSize(size, 'md');
  const isCollapsed = collapsible?.isCollapsed ?? nav?.isCollapsed ?? false;
  const toggle = () => {
    if (collapsible !== undefined) {
      collapsible.onCollapsedChange(!isCollapsed);
    } else {
      nav?.setCollapsed(!isCollapsed);
    }
  };
  const icon = COLLAPSE_ICON[isCollapsed ? 'collapsed' : 'expanded'];
  const name =
    label ??
    nav?.buttonLabel ??
    (isCollapsed ? strings.expandNavigation : strings.collapseNavigation);
  if (children !== undefined && children !== null) {
    return (
      <CustomCollapseButton
        name={name}
        isCollapsed={isCollapsed}
        size={resolved}
        onPress={toggle}
        base={base}>
        {children}
      </CustomCollapseButton>
    );
  }
  const shared = {
    variant: 'ghost' as const,
    size: resolved,
    onClick: toggle,
    ...base,
  };
  return label !== undefined ? (
    <Button label={label} icon={icon} {...shared} />
  ) : (
    <IconButton label={name} icon={icon} tooltip={name} {...shared} />
  );
}
SideNavCollapseButton.astryxPart = 'SideNavCollapseButton';

/** The custom-content form: a Pressable around the caller's content, with the expanded state. */
function CustomCollapseButton({
  name,
  isCollapsed,
  size,
  onPress,
  base,
  children,
}: {
  name: string;
  isCollapsed: boolean;
  size: 'sm' | 'md' | 'lg';
  onPress: () => void;
  base: RNBaseProps;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useSideNavCollapseButtonStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'SideNavCollapseButton',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  const baseProps = baseTargetProps(base);
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole="button"
      accessibilityLabel={composeLabel(strings, [name])}
      accessibilityState={{expanded: !isCollapsed}}
      style={[
        s.custom,
        s.height[size],
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <SurroundingText color={s.ink.color}>
          <View style={s.custom}>{children}</View>
          {feedback.overlay(state)}
        </SurroundingText>
      )}
    </Pressable>
  );
}
