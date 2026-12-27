// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Link — words that navigate (core Link).
 * @input children (the words), href, onClick, label, isExternalLink, newTabLabel, hasUnderline, isDisabled, tooltip,
 *   isStandalone, size, weight, color, display, maxLines; id/isHidden
 * @output a Pressable with role link: accent words (underlined while pressed, or always), a trailing external icon
 * @position beside text, in a row, a card footer or a list; `display="block"` takes the line
 * RN/system control: React Native `Pressable` around RN `Text`. A pressable nested Text (RN's inline link) was
 *   considered: library Text takes words only, so a Link cannot sit inside a paragraph either way; a Pressable gives
 *   the hit floor (useHitSlop), the audit and the tooltip anchor. The href opens through LinkProvider (default
 *   `Linking`), after onClick; rejected destinations (javascript:, vbscript:, data:text/html) are inert.
 * Composition: words styled from Text's tables; not standalone, they take the owner's text style (SurroundingText).
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, TextStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useOpenURL} from '../internal/link';
import {SurroundingText, useSurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useTextStyles} from '../Text/Text.styles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {isAcceptedHref} from '../internal/href';
import type {LinkCoreProps} from './Link.contract';
import {LINK_CONTRACT} from './Link.contract';
import {useLinkStyles} from './Link.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';

export type LinkProps = LinkCoreProps & RNBaseProps;

const DEFAULT_NEW_TAB_LABEL = String(
  LINK_CONTRACT.core.newTabLabel?.default ?? '',
);

export function Link({
  children,
  href,
  onClick: onClickProp,
  onPress: onPressProp,
  label,
  isExternalLink = false,
  newTabLabel = DEFAULT_NEW_TAB_LABEL,
  hasUnderline = false,
  isDisabled = false,
  tooltip,
  isStandalone = false,
  size,
  weight,
  color = 'accent',
  display = 'inline',
  maxLines = 0,
  icon,
  ...base
}: LinkProps): React.JSX.Element {
  useInspectable('Link', base, undefined, size);
  const onClick = pressHandler(onPressProp, onClickProp);
  const s = useLinkStyles();
  const t = useTextStyles();
  const a = useAstryx();
  const strings = useStrings();
  const surrounding = useSurroundingText();
  const openURL = useOpenURL();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: 'Link', ...(hitSlop ? {hitSlop} : null)});
  const trigger = useTooltipTrigger(tooltip, ref, {hasAction: !isDisabled});
  const feedback = usePressFeedback(a.tokens.radius.inner);
  const [isFocused, setFocused] = React.useState(false);

  const accepted = href !== undefined && isAcceptedHref(href);
  const isActionable = accepted || onClick !== undefined;
  const onPress = () => {
    if (isDisabled) {
      return;
    }
    onClick?.();
    if (accepted) {
      openURL(href);
    }
  };

  // Standalone links read the body scale (core isStandalone); others take the owner's text style, else body.
  const inherited = !isStandalone && surrounding.textStyle !== undefined;
  const typeStyle: TextStyle | undefined = inherited
    ? surrounding.textStyle
    : t.type.body;
  const sizeStyle =
    size === undefined
      ? undefined
      : inherited
        ? t.inheritedSize[size]
        : t.size.body[size];
  const weightStyle = weight === undefined ? undefined : t.weight.body[weight];
  const colorStyle: TextStyle = isDisabled
    ? s.disabled
    : color === 'inherit'
      ? surrounding.color !== undefined
        ? {color: surrounding.color}
        : t.color.primary
      : t.color[color];
  const name = label ?? children;
  const baseProps = baseTargetProps(base);

  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={onPress}
      onLongPress={trigger.onLongPress}
      onPressOut={trigger.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled && tooltip === undefined ? {disabled: true} : null)}
      {...(isDisabled || !isActionable
        ? null
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole={isActionable ? 'link' : 'text'}
      accessibilityLabel={composeLabel(strings, [
        name,
        isExternalLink && newTabLabel,
      ])}
      {...(tooltip !== undefined && tooltip !== name
        ? {accessibilityHint: trigger.accessibilityHint}
        : null)}
      accessibilityState={{disabled: isDisabled}}
      style={[
        s.root,
        s.display[display],
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => {
        const pressedOrHovered =
          state.pressed ||
          (state as typeof state & {hovered?: boolean}).hovered === true;
        return (
          <>
            {icon !== undefined ? (
              <SurroundingText
                color={
                  (colorStyle.color as ColorValue | undefined) ??
                  a.tokens.color.textAccent
                }>
                <Icon icon={icon} size="sm" />
              </SurroundingText>
            ) : null}
            <RNText
              style={[
                typeStyle,
                sizeStyle,
                weightStyle,
                colorStyle,
                s.words,
                (hasUnderline || (pressedOrHovered && !isDisabled)) &&
                  s.underline,
              ]}
              {...(inherited ? null : textRamp('body'))}
              {...(maxLines > 0
                ? {numberOfLines: maxLines, ellipsizeMode: 'tail' as const}
                : null)}>
              {children}
            </RNText>
            {isExternalLink ? (
              <SurroundingText
                color={
                  (colorStyle.color as ColorValue | undefined) ??
                  a.tokens.color.textAccent
                }>
                <Icon icon="externalLink" size="xsm" />
              </SurroundingText>
            ) : null}
            {isDisabled || !isActionable ? null : feedback.overlay(state)}
          </>
        );
      }}
    </Pressable>
  );
}
