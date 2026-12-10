// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * EmptyState — a placeholder for a content area with no data (core EmptyState).
 * @input title, description, icon, actions, headingLevel, isCompact; id/isHidden
 * @output a centred column: decorative icon, the title (a header element), the description, then the actions in a
 *   row (stacked when compact, or at the largest text sizes)
 * @position empty lists, zero search results, first-run screens, cleared inboxes (Banner for errors)
 * RN/system control: none fits — no platform empty-state view (iOS ContentUnavailableView is not exposed to React
 *   Native); Views and RN `Text`.
 * Composition: the icon is the library's Icon (decorative, secondary colour through SurroundingText); actions are
 *   placed as given in a wrapping row and read in order after the words.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {
  StackContext,
  type StackContextValue,
} from '../Stack/internal/StackFrame';
import {textRamp} from '../theme/typography';
import type {EmptyStateCoreProps} from './EmptyState.contract';
import {useEmptyStateStyles} from './EmptyState.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type EmptyStateProps = EmptyStateCoreProps & RNBaseProps;

const CENTRED_COLUMN: StackContextValue = {
  flow: 'column',
  alignItems: 'center',
  padding: {start: 0, end: 0, top: 0, bottom: 0},
};

export function EmptyState({
  title,
  description,
  icon,
  actions,
  headingLevel = 3,
  isCompact = false,
  ...base
}: EmptyStateProps): React.JSX.Element {
  useInspectable('EmptyState', base);
  const s = useEmptyStateStyles();
  const stackAtLargeText = useStackAtLargeText();
  // React Native 0.88 has no heading-level property: the title is a header element and `headingLevel` reaches no
  // platform API (listed in the examples' gaps). The visual size never follows it (core).
  // eslint-disable-next-line no-void -- read on purpose: the prop is accepted, and its omission is listed, not hidden
  void headingLevel;
  const baseProps = baseTargetProps(base);
  const hasActions =
    actions !== undefined && actions !== null && actions !== false;
  return (
    <View
      {...baseProps}
      style={[s.root, isCompact && s.compact, baseProps.style]}>
      {icon !== undefined ? (
        <SurroundingText color={s.iconColor.color}>
          <Icon icon={icon} size={isCompact ? 'md' : 'lg'} />
        </SurroundingText>
      ) : null}
      <View style={s.text}>
        <RNText
          accessibilityRole="header"
          style={isCompact ? s.titleCompact : s.title}
          {...textRamp(isCompact ? 'label' : 'large')}>
          {title}
        </RNText>
        {description ? (
          <RNText
            style={isCompact ? s.descriptionCompact : s.description}
            {...textRamp(isCompact ? 'supporting' : 'body')}>
            {description}
          </RNText>
        ) : null}
      </View>
      {hasActions ? (
        isCompact || stackAtLargeText ? (
          // A centred column the actions read as their stack, so a Button keeps its own width and centres (it starts at
          // the leading edge in a plain column: example audit A2 #17, #18).
          <StackContext.Provider value={CENTRED_COLUMN}>
            <View style={[s.actions, s.actionsStacked]}>{actions}</View>
          </StackContext.Provider>
        ) : (
          <View style={s.actions}>{actions}</View>
        )
      ) : null}
    </View>
  );
}
