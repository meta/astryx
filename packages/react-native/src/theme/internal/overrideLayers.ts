// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ThemeComponentOverrides} from '../componentOverrideTypes';
import type {AstryxContextValue} from './state';

export function layersOf(
  value: AstryxContextValue,
): readonly (ThemeComponentOverrides | undefined)[] {
  return [
    value.inputs.theme.components,
    value.inputs.nativeTheme?.components,
    value.inputs.components,
  ];
}
