// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test samples for VisuallyHidden. `GroupSample` is the X5 pattern later group components
 * (Breadcrumbs, Toolbar, RadioList) follow: an `accessible={false}` container with no label of its own, the
 * group name as a leading VisuallyHidden, then items that stay separate elements. Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {Text as AstryxText} from '../../Text/Text';
import {useVisuallyHiddenStyles} from '../VisuallyHidden.styles';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

export function GroupSample({
  name,
  items,
  testID,
}: {
  name: React.ReactNode;
  items: readonly string[];
  testID?: string;
}): React.JSX.Element {
  const styles = useVisuallyHiddenStyles();
  return (
    <View
      accessible={false}
      style={styles.sample.group}
      {...(testID !== undefined ? {testID} : null)}>
      {name}
      {items.map(item => (
        <View
          key={item}
          {...screenReaderElementProps()}
          style={styles.sample.item}
          testID={`group-item-${item}`}>
          <AstryxText type="label">{item}</AstryxText>
        </View>
      ))}
    </View>
  );
}

export function BesideTextSample({
  visible,
  hidden,
}: {
  visible: string;
  hidden: React.ReactNode;
}): React.JSX.Element {
  const styles = useVisuallyHiddenStyles();
  return (
    <View style={styles.sample.row} testID="beside-text">
      <AstryxText color="secondary">{visible}</AstryxText>
      {hidden}
    </View>
  );
}
