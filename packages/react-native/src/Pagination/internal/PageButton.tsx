// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Pagination/internal/PageButton.tsx
 * @input One Pagination control: its spoken name, its content (page number words or a glyph), current/disabled state
 * @output A Pressable button (current page: `selected`), padded to the hit floor, audited, platform press feedback;
 *   `dot` draws the small page dot inside the padded target
 * @position Private to Pagination (B11). Library Button cannot carry a spoken name that differs from its words
 *   ("Page 3, current page" for "3"), so the controls are drawn here.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {usePaginationStyles, type PaginationSize} from '../Pagination.styles';

export interface PageButtonProps {
  readonly name: string;
  readonly part: string;
  readonly size: PaginationSize;
  readonly isCurrent?: boolean;
  readonly isDisabled: boolean;
  readonly onActivate: () => void;
  readonly words?: string;
  readonly icon?: IconName;
  readonly isDot?: boolean;
}

export function PageButton({
  name,
  part,
  size,
  isCurrent = false,
  isDisabled,
  onActivate,
  words,
  icon,
  isDot = false,
}: PageButtonProps): React.JSX.Element {
  const s = usePaginationStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'Pagination',
    part,
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(
    isDot
      ? ((size === 'sm'
          ? s.dotSize.sm.borderRadius
          : s.dot.borderRadius) as number)
      : a.tokens.radius.element,
  );
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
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
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{selected: isCurrent, disabled: isDisabled}}
      style={[
        isDot
          ? s.dotTarget
          : [
              s.button,
              s.buttonSize[size],
              icon !== undefined && words === undefined && s.glyphButton,
            ],
        !isDot && isCurrent && s.current,
        !isDot && feedback.clip,
        isFocused && s.focusRing,
      ]}>
      {state => (
        <>
          {isDot ? (
            <View
              style={[
                s.dot,
                s.dotSize[size],
                isCurrent && s.dotCurrent,
                isDisabled && s.dotDisabled,
              ]}
            />
          ) : null}
          {words !== undefined ? (
            <RNText
              style={[
                s.pageWords,
                isCurrent && s.currentWords,
                isDisabled && s.disabledWords,
              ]}
              {...textRamp('label')}>
              {words}
            </RNText>
          ) : null}
          {icon !== undefined ? (
            <Icon
              icon={icon}
              size="sm"
              color={isDisabled ? 'disabled' : 'primary'}
            />
          ) : null}
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
