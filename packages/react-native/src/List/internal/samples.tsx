// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/samples.tsx
 * @input A padding step and content
 * @output ContainerSample: a painted, padded surface that publishes its padding through ContainerInsetContext
 * @position Examples only. List's `outset`/`bleed` examples need a container that shares its padding (core: a Card,
 *   Section, Dialog or BottomSheet). Those belong to other batches, so this stand-in does what they do for a List.
 */
import React from 'react';
import {View} from 'react-native';
import {
  ContainerInsetContext,
  type ContainerInsetStep,
} from '../../internal/containerInset';
import {spaceValue} from '../../Stack/Stack.styles';
import {useAstryx} from '../../theme/useAstryx';
import {useListSampleStyles} from '../List.styles';

export function ContainerSample({
  step = 4,
  children,
}: {
  step?: ContainerInsetStep;
  children: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useListSampleStyles();
  return (
    <ContainerInsetContext.Provider value={step}>
      <View style={[s.container, {padding: spaceValue(a, step)}]}>
        {children}
      </View>
    </ContainerInsetContext.Provider>
  );
}
