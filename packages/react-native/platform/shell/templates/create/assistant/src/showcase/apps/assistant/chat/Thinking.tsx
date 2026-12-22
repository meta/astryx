// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The reply while the model is thinking (before the first token): the library Spinner with "Thinking…" as its visible
 * label and three library Skeleton lines in the shape of the answer to come (decorative; the spinner's label says it
 * is loading). Static under Reduce Motion (the library's own rule for both).
 */
import React from 'react';
import {View} from 'react-native';
import {Skeleton, Spinner, Text, useAstryx} from '@astryxdesign/react-native';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

export function Thinking({id}: {id: string}): React.JSX.Element {
  const s = useAssistantStyles();
  const {space, size} = useAstryx().tokens;
  // A line of the answer is the supporting text's height; the last line is shorter, as a paragraph's end.
  const line = space.s3;
  return (
    <View style={s.thinking} testID={id}>
      <View style={s.thinkingRow}>
        <Spinner size="sm" shade="subtle" />
        <Text type="supporting" color="secondary">
          {STRINGS.thinking}
        </Text>
      </View>
      <Skeleton height={line} radius="2" index={0} />
      <Skeleton height={line} radius="2" index={1} />
      <Skeleton height={line} width={size.elementLg * 4} radius="2" index={2} />
    </View>
  );
}
