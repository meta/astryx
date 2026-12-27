// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearchToken — the pill for one PowerSearch filter: field, operator, bold value (core PowerSearchToken).
 * @input config, filter, field, operator, maxLength, onClick, onRemove, isDisabled; id/isHidden on the pill
 * @output a B08 Token whose words are "<field>: <operator>" and the value in bold, cut to fit maxLength (one line with an
 *   ellipsis; at large text sizes the words wrap and the pill grows instead); a press target
 *   with onClick, a remove button with onRemove
 * @position inside PowerSearch's field (one per filter); usable alone for a read-out of a filter
 * RN/system control: none fits (no system chip); B08 Token (RN Pressable surface and remove button as siblings).
 * Accessibility: one element named by all its words ("Status: is, Open"; Token's hidden label carries them, so the
 *   value is not lost to the drawn part), a button with onClick; the remove button is "Remove, <words>".
 * Composition: a part (`astryxPart`); the token size follows PowerSearch's `size`.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {useSurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {Token} from '../Token/Token';
import {PowerSearchSizeContext} from './internal/context';
import {cut, valueLength, valueWords} from './internal/filters';
import type {PowerSearchTokenCoreProps} from './PowerSearchToken.contract';
import {usePowerSearchTokenStyles} from './PowerSearchToken.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';

export type PowerSearchTokenProps = PowerSearchTokenCoreProps & RNBaseProps;

/**
 * The drawn words inside the Token, in its text style and colour: one line cut with an ellipsis, or at large text sizes
 * wrapped onto more lines at word breaks, the pill growing with them (a library divergence, listed in the upstream gaps).
 */
function TokenWords({
  lead,
  value,
}: {
  lead: string;
  value: string;
}): React.JSX.Element {
  const styles = usePowerSearchTokenStyles();
  const surrounding = useSurroundingText();
  const wraps = useStackAtLargeText();
  const style = [
    surrounding.textStyle,
    surrounding.color !== undefined ? {color: surrounding.color} : null,
  ];
  return (
    <View
      style={styles.words}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text
        style={style}
        {...(wraps
          ? null
          : {numberOfLines: 1, ellipsizeMode: 'tail' as const})}>
        {lead}
        {value !== '' ? ' ' : ''}
        {value !== '' ? <Text style={styles.value}>{value}</Text> : null}
      </Text>
    </View>
  );
}

export function PowerSearchToken({
  config,
  filter,
  field,
  operator,
  maxLength,
  onClick: onClickProp,
  onPress,
  onRemove,
  isDisabled = false,
  id,
  isHidden,
}: PowerSearchTokenProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('PowerSearchToken', inspectBase);
  const onClick = pressHandler(onPress, onClickProp);
  const strings = useStrings();
  const size = React.useContext(PowerSearchSizeContext) ?? 'md';
  // `config` resolves enum labels in core's formatFilterValue; the operator passed in already carries its values.
  const operatorRecord =
    config.fields
      .find(candidate => candidate.key === field.key)
      ?.operators.find(candidate => candidate.key === operator.key) ?? operator;
  const lead = operator.label
    ? `${field.label}: ${operator.label}`
    : field.label;
  const value = cut(
    valueWords(operatorRecord, filter.value),
    valueLength(maxLength, field, operator.label),
  );
  return (
    <Token
      label={composeLabel(strings, [lead, value])}
      isLabelHidden
      endContent={<TokenWords lead={lead} value={value} />}
      size={size}
      isDisabled={isDisabled}
      {...(onClick !== undefined ? {onClick} : null)}
      {...(onRemove !== undefined ? {onRemove} : null)}
      {...inspectBase}
    />
  );
}

PowerSearchToken.astryxPart = 'PowerSearchToken';
