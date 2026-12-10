// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ThreadConnector — the avatar column of a thread row: a line from the row above, the avatar, a line to the row below.
 * @input children (the avatar), above, below, insetTop, insetBottom (core space steps), footer; id/isHidden
 * @output a column that stretches to the row's height: the top inset (the `above` line fills it), the child, the
 *   `below` line growing to the bottom edge, then the footer; line pieces get `<id>-above` / `<id>-below`
 * @position the leading column of a post row, a reply list, a compose sheet's drafts
 * RN/system control: none (no system thread line); `View`s. Each row draws its own pieces, so the line stays
 *   continuous across rows of any height: one row's `below` meets the next row's `above` at the shared edge.
 * Accessibility: the line is decoration, hidden from screen readers (the thread's order is the reading order); the
 *   child and footer keep their own elements.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {spaceValue} from '../internal/copies';
import {useAstryx} from '@astryxdesign/react-native';
import type {ThreadConnectorCoreProps} from './ThreadConnector.contract';
import {useThreadConnectorStyles} from './ThreadConnector.styles';

export type ThreadConnectorProps = ThreadConnectorCoreProps & RNBaseProps;

const DECORATIVE = {
  pointerEvents: 'none',
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function ThreadConnector({
  children,
  above = false,
  below = false,
  insetTop = 0,
  insetBottom = 0,
  footer,
  ...base
}: ThreadConnectorProps): React.JSX.Element {
  const s = useThreadConnectorStyles();
  const a = useAstryx();
  const baseProps = baseTargetProps(base);
  const top = spaceValue(a, insetTop);
  const pieceID = (part: string) =>
    base.id !== undefined ? {testID: `${base.id}-${part}`} : null;
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  return (
    <View
      {...baseProps}
      style={[
        s.column,
        {paddingBottom: spaceValue(a, insetBottom)},
        baseProps.style,
      ]}>
      {above ? (
        <View
          {...DECORATIVE}
          {...pieceID('above')}
          style={[s.line, {height: top}]}
        />
      ) : top > 0 ? (
        <View style={{height: top}} />
      ) : null}
      {children}
      {below ? (
        <View {...DECORATIVE} {...pieceID('below')} style={[s.line, s.below]} />
      ) : null}
      {hasFooter ? <View style={s.footer}>{footer}</View> : null}
    </View>
  );
}

ThreadConnector.astryxPart = 'ThreadConnector';
