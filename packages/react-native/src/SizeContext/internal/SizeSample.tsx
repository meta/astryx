// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test sample for SizeProvider: a part that reads the slot size the way an Icon in a slot will
 * (`useSlotSize(explicit, 'md')`) and draws a swatch at that size with the size's name beside it. Not exported.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {useSlotSize, type SlotSize} from '../../internal/size';
import {textRamp, textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useSizeProviderStyles} from '../SizeProvider.styles';

export function SizeSample({
  size,
  label,
}: {
  size?: SlotSize;
  label: string;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useSizeProviderStyles();
  const resolved = useSlotSize(size, 'md');
  return (
    <View style={styles.sample.row} testID={`size-sample-${label}`}>
      <View
        style={styles.swatch[resolved]}
        testID={`size-sample-${label}-swatch`}
      />
      <Text
        style={[textStyle(a, 'supporting'), styles.label.text]}
        {...textRamp('supporting')}>{`${label}: ${resolved}`}</Text>
    </View>
  );
}
