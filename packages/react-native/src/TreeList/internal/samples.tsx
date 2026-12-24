// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TreeList/internal/samples.tsx
 * @input A tree list
 * @output A frame as wide as the room it is offered (the Layout family's width floor), so the rows run from the
 *   leading edge like a sidebar's instead of a content-width block centred in the stage
 * @position TreeList examples only; not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {useFullWidth} from '../../Layout/internal/fullWidth';

export function TreeFrame({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <View style={useFullWidth()}>{children}</View>;
}
