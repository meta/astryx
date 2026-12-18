// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file PowerSearchToken.tsx
 * @input PowerSearchTokenProps
 * @output The exported filter token pill for a components.Token override
 * @position Public component for consumer composition; PowerSearch renders its own token
 */

import React, {useMemo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Token} from '../Token';
import {TokenNamingContext} from '../Token/TokenNamingContext';
import {useLocale} from '../i18n/useLocale';
import {useCalendarSystem} from '../i18n/useCalendarSystem';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {fontWeightVars} from '../theme/tokens.stylex';
import {formatFilterValueForRender} from './formatFilterValue';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import {useInternalConfig} from './useInternalConfig';
import type {PowerSearchTokenProps} from './types';
import {useComponentTranslator} from '../i18n/useComponentTranslator';
import {
  formatNumberAsToken,
  formatTokenLabel,
  formatTokenText,
  tokenTextKeepsParts,
} from './formatTokenValue';
import {pickDataAttributes} from '../utils/themeProps';
import {devPropError} from '../utils/devWarning';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

const tokenValueStyles = stylex.create({
  value: {
    fontWeight: fontWeightVars['--font-weight-bold'],
  },
});

/**
 * The exported filter token, for a custom `components.Token` override.
 *
 * It renders a Token whose label is the filter's field and operator, followed
 * by the formatted value in bold. In a locale whose token message is not the
 * label, a space, then the value (it reorders the parts or adds text around
 * them), the pill is the full text as one label. Its action and
 * remove buttons are named by all the text it shows. PowerSearch's own token, which it renders for a
 * filter type with no override, is a separate implementation.
 *
 * @example
 * ```
 * const components = {enum: {Token: PowerSearchToken}};
 *
 * <PowerSearch
 *   config={config}
 *   filters={filters}
 *   onChange={setFilters}
 *   components={components}
 * />
 * ```
 */
export function PowerSearchToken({
  config: configProp,
  filter,
  field,
  operator,
  maxLength,
  onClick,
  onRemove,
  isDisabled,
  timezoneID,
  ...rest
}: PowerSearchTokenProps) {
  if (process.env.NODE_ENV !== 'production' && configProp == null) {
    throw devPropError(
      'PowerSearchToken',
      'config',
      'is required: the same config as the PowerSearch it belongs to.',
    );
  }
  const config = useInternalConfig(configProp);
  const t = useComponentTranslator();
  const locale = useLocale();
  const calendar = useCalendarSystem(undefined, 'PowerSearchToken');
  // The server and the hydrating render write a range's days only when no
  // clock reading is needed.
  const isHydrating = useIsHydrating();

  const fieldLabel = field.label;
  const resolvedOperatorLabel = resolveOperatorLabel(operator, t);
  const tokenLabel = formatTokenLabel(t, fieldLabel, resolvedOperatorLabel);

  const adjustedMaxLength = Math.max(
    maxLength - fieldLabel.length - resolvedOperatorLabel.length,
    10,
  );

  const valueStr =
    filter.value.type === 'integer' || filter.value.type === 'float'
      ? formatNumberAsToken(filter.value.value, locale)
      : formatFilterValueForRender(
          config,
          operator.value,
          filter.value,
          adjustedMaxLength,
          t,
          locale,
          timezoneID,
          calendar,
          !isHydrating,
        );

  // The token's action and remove buttons are named by all its visible text.
  // A locale that writes that text in another shape than "label value" gets
  // it as one label, so the pill shows the text that names it.
  const fullText = valueStr
    ? formatTokenText(t, tokenLabel, valueStr)
    : tokenLabel;
  const showsParts = !valueStr || tokenTextKeepsParts(t);
  const naming = useMemo(
    () => ({actionName: fullText, removeName: fullText}),
    [fullText],
  );
  const valueContent =
    showsParts && valueStr ? (
      <span {...stylex.props(tokenValueStyles.value)}>{valueStr}</span>
    ) : undefined;

  return (
    <TokenNamingContext value={naming}>
      <Token
        {...pickDataAttributes(rest)}
        label={showsParts ? tokenLabel : fullText}
        endContent={valueContent}
        onClick={
          onClick
            ? (e: React.MouseEvent) => {
                e.stopPropagation();
                onClick();
              }
            : undefined
        }
        onRemove={onRemove}
        isDisabled={isDisabled}
      />
    </TokenNamingContext>
  );
}

PowerSearchToken.displayName = 'PowerSearchToken';
