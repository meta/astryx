// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/NavItemFrame.tsx
 * @input The item's words, icon, selected/disabled/expanded state, role, chevron, press handler, base props and ref
 * @output One bar item press target: a Pressable read as one element (role link or button, named by the label, with
 *   selected / disabled / expanded state), padded to the hit floor, audited, with the platform press feedback and a
 *   focus ring; icon-only items show no words
 * @position Drawn by TopNavItem and by the TopNavMenu / TopNavMegaMenu triggers (one look for every bar item). Not exported.
 * RN/system control: React Native `Pressable`. No system navigation-bar item fits: UINavigationBar / Android's top app
 *   bar belong to the app's navigator and cannot hold library content. B06 Link was considered: it draws accent words,
 *   not a bar item with a selected fill, and carries no selected or expanded state.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {composeLabel, useTargetAudit} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {NAV_ITEM_ICON_SLOT, useTopNavItemStyles} from '../TopNavItem.styles';
import {
  overrideTargetOf,
  useComponentOverrideResolver,
} from '../../theme/componentOverrides';
import {withInspectRef} from '../../platform/inspect/registry';

export interface NavItemFrameProps {
  component: string;
  part?: string;
  label: string;
  icon?: IconName | undefined;
  isIconOnly: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  role: 'link' | 'button' | 'text';
  /** A menu trigger: whether its menu is shown (draws a chevron). */
  isExpanded?: boolean | undefined;
  /** Fills the row (an item inside MobileNav's drawer). */
  isStretched?: boolean;
  onActivate: () => void;
  base: RNBaseProps;
  pressRef?: React.RefObject<HostInstance | null>;
  /** Custom content drawn instead of the words (core TopNavItem `children`). */
  children?: React.ReactNode;
}

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function NavItemFrame({
  component,
  part,
  label,
  icon,
  isIconOnly,
  isSelected,
  isDisabled,
  role,
  isExpanded,
  isStretched = false,
  onActivate,
  base,
  pressRef,
  children,
}: NavItemFrameProps): React.JSX.Element {
  const s = useTopNavItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ownRef = React.useRef<HostInstance>(null);
  const ref = pressRef ?? ownRef;
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component,
    ...(part !== undefined ? {part} : null),
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  // Theme component overrides (DECISIONS I13) for the item this frame draws; `:active` rules apply while pressed.
  const resolveThemed = useComponentOverrideResolver(
    overrideTargetOf(component),
  );
  const themedAt = (pressed: boolean) =>
    resolveThemed({selected: isSelected, disabled: isDisabled, pressed});
  const ownInk = isSelected
    ? s.wordsSelected.color
    : isExpanded === true
      ? s.wordsExpanded.color
      : s.words.color;
  const state: {disabled: boolean; selected: boolean; expanded?: boolean} = {
    disabled: isDisabled,
    selected: isSelected,
  };
  if (isExpanded !== undefined) {
    state.expanded = isExpanded;
  }
  const baseProps = baseTargetProps(base);
  const hasCustom = isPresent(children);

  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isDisabled) {
          onActivate();
        }
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole={role}
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={state}
      style={({pressed}) => [
        s.root,
        isIconOnly && s.iconOnly,
        isStretched && s.drawer,
        isExpanded === true && s.expanded,
        isSelected && s.selected,
        themedAt(pressed).root,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {pressState => {
        const {text} = themedAt(pressState.pressed);
        return (
          <SlotSizeContext.Provider value={NAV_ITEM_ICON_SLOT}>
            <SurroundingText
              color={
                (isDisabled
                  ? s.wordsDisabled.color
                  : (text?.color ?? ownInk)) ?? a.tokens.color.textSecondary
              }
              textStyle={s.words}>
              {icon !== undefined ? (
                <View style={s.slot}>
                  <Icon icon={icon} color="inherit" />
                </View>
              ) : null}
              {isIconOnly ? null : hasCustom ? (
                children
              ) : (
                <RNText
                  style={[
                    s.words,
                    isExpanded === true && s.wordsExpanded,
                    isSelected && s.wordsSelected,
                    text,
                    isDisabled && s.wordsDisabled,
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  {...textRamp('label')}>
                  {label}
                </RNText>
              )}
              {isExpanded !== undefined ? (
                <View style={s.slot}>
                  <Icon icon="chevronDown" color="inherit" />
                </View>
              ) : null}
              {isDisabled ? null : feedback.overlay(pressState)}
            </SurroundingText>
          </SlotSizeContext.Provider>
        );
      }}
    </Pressable>
  );
}
