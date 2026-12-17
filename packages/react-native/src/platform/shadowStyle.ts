// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Shadows (rn-library.md section 3.4; proposal B §5.2): React Native's CSS-compatible `boxShadow`
 * (multi-layer, `inset`, `spreadDistance`) on both platforms, so a theme's shadow token maps 1:1. Requires
 * the New Architecture; never `elevation` or `shadow*` props.
 */
import type {BoxShadowValue} from 'react-native';

export function shadowStyle(layers: readonly BoxShadowValue[]): {
  boxShadow: readonly BoxShadowValue[];
} {
  return {boxShadow: layers};
}
