// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Spinner/internal/ExampleBackdrop.tsx
 * @input Children to show on a dark surface
 * @output A surface dark in both modes (the on-light ink), so the onMedia shade is visible (examples only; not exported)
 */
import React from 'react';
import {View} from 'react-native';
import {useSpinnerStyles} from '../Spinner.styles';

export function ExampleBackdrop({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <View style={useSpinnerStyles().exampleBackdrop}>{children}</View>;
}
