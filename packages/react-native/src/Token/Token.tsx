// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token — a small inline item for a tag, category or selection, optionally removable (core Token).
 * @input label, size, color, icon, isDisabled, onRemove, onClick, href, description, endContent, isLabelHidden;
 *   id/isHidden
 * @output a one-line pill: leading icon, label (cut with an ellipsis), endContent, and a remove button with onRemove;
 *   a button (onClick) or link (href) when interactive
 * @position filter rows, recipient fields, tag lists; never a primary action
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no chip; a View, with `Pressable` for the press surface and the
 *   remove button.
 * Composition: a row (not an element) holds the content element and the remove button as siblings, so a screen
 *   reader reaches both. The icon and endContent get the word colour through SurroundingText and the `sm` slot size.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {AstryxSharedBaseProps, RNBaseProps} from '../contract/base';
import type {IconName} from '../icons/registry';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useExpandedAccessibility} from '../internal/expandedTrigger';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {cornerRadiiOf} from '../platform/useRowPressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {TokenCoreProps} from './Token.contract';
import {useTokenStyles} from './Token.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {ChipView} from './internal/chip';
import {useChipGroup} from './internal/chipContext';

/**
 * Token's selectable variants (the chips of a filter row, a suggestion or an action): set `variant`, `isSelected`,
 * `onSelectedChange` or `value`, or place the token in a TokenGroup.
 */
export interface TokenChipCoreProps extends AstryxSharedBaseProps {
  /** Text label displayed inside the chip. */
  label: string;
  /** filter: selects (a check when on); assist: an action with a leading icon; suggestion: a reply or prompt to insert; input: a removable entry (Token's look). Default: filter inside a selecting TokenGroup, else assist. */
  variant?: 'filter' | 'assist' | 'suggestion' | 'input';
  /** The size of the chip. */
  size?: 'sm' | 'md' | 'lg';
  /** Optional icon rendered before the label; a selected filter chip shows a check instead. */
  icon?: IconName;
  /** Whether a filter chip is on (standalone; inside a TokenGroup the group's value decides). */
  isSelected?: boolean;
  /** Called with the new state when a standalone filter chip is pressed. */
  onSelectedChange?: (isSelected: boolean) => void;
  /** The member's id inside a TokenGroup (the group's value lists the selected ones). */
  value?: string;
  /** Whether the chip is disabled; blocks interactions. */
  isDisabled?: boolean;
  /** Called on a press. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Called by the chip's remove button, which shows when set. */
  onRemove?: () => void;
  /** Link URL: the chip opens it on a press, after onClick. */
  href?: string;
  /** Accessible description (read as the hint). */
  description?: string;
  /** Content after the label and before the remove button. */
  endContent?: React.ReactNode;
}

/** A plain token (core Token): a tag with an optional remove button. */
export type TokenPlainProps = TokenCoreProps &
  RNBaseProps & {
    variant?: undefined;
    isSelected?: undefined;
    onSelectedChange?: undefined;
    value?: undefined;
  };
/** A selectable token: a filter (a check when on), an assist or suggestion action, or an input entry. */
export type TokenChipProps = TokenChipCoreProps &
  RNBaseProps & {
    [K in Exclude<keyof TokenCoreProps, keyof TokenChipCoreProps>]?: undefined;
  };
export type TokenProps = TokenPlainProps | TokenChipProps;

export function Token(props: TokenProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('Token', base, base.variant, base.size);
  // Inside a TokenGroup, or with a variant or selection, the token is selectable (the chip look); else core Token.
  const group = useChipGroup();
  if (
    group !== null ||
    base.variant !== undefined ||
    base.isSelected !== undefined ||
    base.onSelectedChange !== undefined ||
    base.value !== undefined
  ) {
    return <ChipView inspectName="Token" {...(base as TokenChipProps)} />;
  }
  return <PlainToken {...(base as TokenPlainProps)} />;
}

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

function PlainToken({
  label,
  size = 'md',
  color = 'default',
  icon,
  isDisabled = false,
  onRemove,
  onClick: onClickProp,
  onPress,
  href,
  description,
  endContent,
  isLabelHidden = false,
  removeLabel,
  ...base
}: TokenPlainProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const onClick = pressHandler(onPress, onClickProp);
  const s = useTokenStyles();
  const strings = useStrings();
  const openURL = useOpenURL();
  // A destination the navigation rule rejects is inert (src/internal/href.ts): no link role, nothing opens.
  const link = href !== undefined && isAcceptedHref(href) ? href : undefined;
  const isInteractive = onClick !== undefined || link !== undefined;
  const surfaceRef = React.useRef<HostInstance>(null);
  const removeRef = React.useRef<HostInstance>(null);
  const surfaceHitSlop = useHitSlop(surfaceRef);
  const removeHitSlop = useHitSlop(removeRef);
  useTargetAudit(isInteractive ? surfaceRef : NO_TARGET, {
    component: 'Token',
    hitSlop: surfaceHitSlop,
  });
  useTargetAudit(onRemove !== undefined ? removeRef : NO_TARGET, {
    component: 'Token',
    part: 'remove',
    hitSlop: removeHitSlop,
  });
  const feedback = usePressFeedback(useAstryx().tokens.radius.inner);
  const [isFocused, setFocused] = React.useState(false);

  const words = isDisabled ? s.disabledWords : s.words[color];
  const name = composeLabel(strings, [label]);
  const contentChildren = (
    <SlotSizeContext.Provider value="sm">
      <SurroundingText color={words.color} textStyle={s.label[size]}>
        {icon !== undefined ? <Icon icon={icon} size="xsm" /> : null}
        {isLabelHidden ? null : (
          <RNText
            style={[s.label[size], words, s.labelBox]}
            numberOfLines={1}
            ellipsizeMode="tail"
            {...textRamp('supporting')}>
            {label}
          </RNText>
        )}
        {endContent}
      </SurroundingText>
    </SlotSizeContext.Provider>
  );
  // As a DropdownMenu's custom trigger it says the menu's open state and, with no description, the menu word.
  const expanded = useExpandedAccessibility(undefined, strings);
  const hint = description
    ? description
    : isInteractive
      ? expanded.hint
      : undefined;
  const a11y = {
    accessibilityLabel: name,
    ...(hint ? {accessibilityHint: hint} : null),
  };

  const content = isInteractive ? (
    <Pressable
      ref={surfaceRef}
      hitSlop={surfaceHitSlop}
      onPress={() => {
        if (isDisabled) {
          return;
        }
        onClick?.();
        if (link !== undefined) {
          openURL(link);
        }
      }}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole={link !== undefined && !isDisabled ? 'link' : 'button'}
      {...a11y}
      accessibilityState={{
        disabled: isDisabled,
        ...expanded.accessibilityState,
      }}
      {...(expanded.accessibilityValue !== undefined
        ? {accessibilityValue: expanded.accessibilityValue}
        : null)}
      style={[
        s.content,
        s.pressTarget,
        onRemove !== undefined && s.pressTargetRemovable,
        feedback.clip,
        isFocused && s.focusRing,
      ]}>
      {state => (
        <>
          {expanded.hide(contentChildren)}
          {isDisabled
            ? null
            : feedback.overlay(
                state,
                onRemove !== undefined
                  ? cornerRadiiOf(s.pressTargetRemovable)
                  : null,
              )}
        </>
      )}
    </Pressable>
  ) : (
    <View
      accessible
      accessibilityRole="text"
      {...a11y}
      {...(isDisabled ? {accessibilityState: {disabled: true}} : null)}
      style={s.content}>
      {contentChildren}
    </View>
  );

  const baseProps = baseTargetProps(base);
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[
        s.root,
        selfAlign,
        s.size[size],
        isInteractive &&
          (onRemove !== undefined ? s.rootPressableRemovable : s.rootPressable),
        isDisabled ? s.disabledFill : s.fill[color],
        baseProps.style,
      ]}>
      {content}
      {onRemove !== undefined ? (
        <Pressable
          ref={removeRef}
          hitSlop={removeHitSlop}
          onPress={() => (isDisabled ? undefined : onRemove())}
          {...(isDisabled ? {disabled: true} : null)}
          accessibilityRole="button"
          accessibilityLabel={
            removeLabel !== undefined && removeLabel !== ''
              ? removeLabel
              : composeLabel(strings, [strings.remove, label])
          }
          accessibilityState={{disabled: isDisabled}}
          style={s.remove}>
          <SurroundingText color={words.color}>
            <Icon icon="close" size="xsm" />
          </SurroundingText>
        </Pressable>
      ) : null}
    </View>
  );
}
