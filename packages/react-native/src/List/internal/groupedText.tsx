// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * insetGrouped's header and footer views (internal): the drawing ListGroupedHeader / ListGroupedFooter and List
 * insetGrouped share. The public parts register with the component inspector under their own names; List draws these
 * directly, so a List registers as List alone (its header and footer are part of it, not catalog components).
 * @input children (a string or number is drawn as secondary words; anything else as given), metrics (the page metrics
 *   for the rows' density, from useGroupedListMetrics), target (base target props, optional)
 */
import React from 'react';
import {View} from 'react-native';
import type {BaseTargetProps} from '../../internal/base';
import {isIOS} from '../../platform/constants';
import {Text} from '../../Text/Text';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

interface GroupedMetricsLike {
  textInset: number;
  headerGap: number;
  footerGap: number;
}

interface GroupedTextViewProps {
  children: React.ReactNode;
  metrics: GroupedMetricsLike;
  target?: BaseTargetProps;
}

const isWords = (node: React.ReactNode): node is string | number =>
  typeof node === 'string' || typeof node === 'number';

/** The header: string/number words are one heading element (iOS body size, elsewhere supporting); other children as given. */
export function GroupedHeaderView({
  children,
  metrics,
  target = {},
}: GroupedTextViewProps): React.JSX.Element {
  const words = isWords(children);
  return (
    <View
      {...target}
      {...(words ? screenReaderElementProps() : null)}
      accessibilityRole={words ? 'header' : undefined}
      style={[
        {paddingHorizontal: metrics.textInset, marginBottom: metrics.headerGap},
        target.style,
      ]}>
      {words ? (
        <Text type={isIOS() ? 'body' : 'supporting'} color="secondary">
          {String(children)}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** The footer: supporting secondary words under the card. */
export function GroupedFooterView({
  children,
  metrics,
  target = {},
}: GroupedTextViewProps): React.JSX.Element {
  return (
    <View
      {...target}
      style={[
        {paddingHorizontal: metrics.textInset, marginTop: metrics.footerGap},
        target.style,
      ]}>
      {isWords(children) ? (
        <Text type="supporting" color="secondary">
          {String(children)}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
