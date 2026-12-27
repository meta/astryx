// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test sample trigger for Tooltip: a compact press target standing in for Button (another
 * batch). Not exported.
 */
import React from 'react';
import {Text} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {useTargetAudit} from '../../internal/a11y';
import {pressHint, useWrappedTooltipHint} from '../../internal/tooltip';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp, textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useTooltipStyles} from '../Tooltip.styles';

export function SampleTrigger({
  label,
  onClick,
  testID = 'tooltip-sample-trigger',
}: {
  label: string;
  onClick?: () => void;
  testID?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useTooltipStyles();
  const ref = React.useRef<HostInstance>(null);
  const feedback = usePressFeedback(a.tokens.radius.element);
  // Like Button: the words of the Tooltip around it are its hint.
  const hint = pressHint(undefined, useWrappedTooltipHint(), label);
  useTargetAudit(ref, {component: 'Tooltip', part: 'sample-trigger'});
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      onPress={onClick ?? (() => undefined)}
      {...(feedback.androidRipple
        ? {android_ripple: feedback.androidRipple}
        : null)}
      style={styles.sample.trigger}>
      {state => (
        <>
          <Text
            style={[textStyle(a, 'label'), styles.sample.label]}
            {...textRamp('label')}>
            {label}
          </Text>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
