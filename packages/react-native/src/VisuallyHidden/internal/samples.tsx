// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test samples for VisuallyHidden. `GroupSample` is the X5 pattern later group components
 * (Breadcrumbs, Toolbar, RadioList) follow: an `accessible={false}` container with no label of its own, the
 * group name as a leading VisuallyHidden, then items that stay separate elements. Not exported.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {textRamp, textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useVisuallyHiddenStyles} from '../VisuallyHidden.styles';

export function GroupSample({
  name,
  items,
  testID,
}: {
  name: React.ReactNode;
  items: readonly string[];
  testID?: string;
}): React.JSX.Element {
  const a = useAstryx();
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
          style={styles.sample.item}
          testID={`group-item-${item}`}>
          <Text
            accessible
            style={[textStyle(a, 'label'), styles.sample.itemText]}
            {...textRamp('label')}>
            {item}
          </Text>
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
  const a = useAstryx();
  const styles = useVisuallyHiddenStyles();
  return (
    <View style={styles.sample.row} testID="beside-text">
      <Text
        style={[textStyle(a, 'body'), styles.sample.supporting]}
        {...textRamp('body')}>
        {visible}
      </Text>
      {hidden}
    </View>
  );
}
