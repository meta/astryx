// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The header row DialogHeader and DrawerHeader share (core: "Same API as DialogHeader"). Not exported.
 * Row: [startContent] [title block: title, subtitle] [end slot: endContent, close IconButton]. A string title is a
 * Heading (visual level 4, `accessibilityLevel` 2: core renders an h2); a string subtitle is supporting Text in
 * `textSecondary`; element titles and subtitles read the same styles through SurroundingText. The close button is
 * B03's IconButton (`close` icon, ghost, small) named by the localized `close` word, shown only with onOpenChange.
 * End-slot compensation pulls the end slot toward the edges by the close button's padding: automatic when a close
 * button is shown (both axes), or on the axes `endContentEdgeCompensation` names.
 */
import React from 'react';
import {View} from 'react-native';
import {Heading} from '../../Heading/Heading';
import {IconButton} from '../../IconButton/IconButton';
import {useStrings} from '../../i18n/strings';
import {baseTargetProps} from '../../internal/base';
import {SurroundingText} from '../../internal/surroundingText';
import {Text} from '../../Text/Text';
import {textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import type {DialogHeaderCoreProps} from '../DialogHeader.contract';
import {useDialogHeaderStyles} from '../DialogHeader.styles';
import {carryInspect} from '../../platform/inspect/registry';

export interface HeaderFrameProps extends Omit<
  DialogHeaderCoreProps,
  'hasDivider'
> {
  hasDivider: boolean;
}

export function HeaderFrame({
  title,
  subtitle,
  onOpenChange,
  startContent,
  endContent,
  endContentEdgeCompensation,
  hasDivider,
  id,
  isHidden,
  ...rest
}: HeaderFrameProps): React.JSX.Element {
  const styles = useDialogHeaderStyles();
  const a = useAstryx();
  const strings = useStrings();
  const base = baseTargetProps(
    carryInspect(rest, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  const hasClose = onOpenChange !== undefined;
  const compensation =
    endContentEdgeCompensation ?? (hasClose ? 'all' : undefined);
  const hasEnd =
    hasClose ||
    (endContent !== undefined && endContent !== null && endContent !== false);
  const titleStyle = React.useMemo(
    () => ({...textStyle(a, {heading: 4}), color: a.tokens.color.textPrimary}),
    [a],
  );
  const subtitleStyle = React.useMemo(
    () => ({
      ...textStyle(a, 'supporting'),
      color: a.tokens.color.textSecondary,
    }),
    [a],
  );

  return (
    <View
      {...base}
      style={[
        styles.row.base,
        hasDivider ? styles.row.divider : null,
        base.style,
      ]}>
      {startContent !== undefined && startContent !== null ? (
        <View style={styles.slot.start}>{startContent}</View>
      ) : null}
      <View style={styles.slot.title}>
        {typeof title === 'string' ? (
          <Heading level={4} accessibilityLevel={2}>
            {title}
          </Heading>
        ) : title !== undefined && title !== null ? (
          <SurroundingText color={titleStyle.color} textStyle={titleStyle}>
            {title}
          </SurroundingText>
        ) : null}
        {typeof subtitle === 'string' ? (
          <Text type="supporting" color="secondary">
            {subtitle}
          </Text>
        ) : subtitle !== undefined && subtitle !== null ? (
          <SurroundingText
            color={subtitleStyle.color}
            textStyle={subtitleStyle}>
            {subtitle}
          </SurroundingText>
        ) : null}
      </View>
      {hasEnd ? (
        <View
          {...(id !== undefined ? {testID: `${id}-end`} : null)}
          style={[
            styles.slot.end,
            compensation ? styles.compensation[compensation] : null,
          ]}>
          {endContent}
          {hasClose ? (
            <IconButton
              label={strings.close}
              icon="close"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              {...(id !== undefined ? {id: `${id}-close`} : null)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
