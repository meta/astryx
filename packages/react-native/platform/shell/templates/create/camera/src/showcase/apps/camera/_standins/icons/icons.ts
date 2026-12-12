// Copyright (c) Meta Platforms, Inc. and affiliates.

// The template's own icon masks.
// The Camera app's own icon masks: Lucide glyphs from lucide-react 1.68.0 (ISC; notice in ./LICENSE.lucide-react),
// rasterized at 24/48/72 px as alpha masks tinted at runtime. A hand-built stand-in for icons the library lacks.
import type {ImageSourcePropType} from 'react-native';

export const CAMERA_ICON_MASKS = {
  'camera:flash': require('./flash.png') as ImageSourcePropType,
  'camera:flashOff': require('./flashOff.png') as ImageSourcePropType,
  'camera:flip': require('./flip.png') as ImageSourcePropType,
  'camera:info': require('./info.png') as ImageSourcePropType,
  'camera:live': require('./live.png') as ImageSourcePropType,
  'camera:timer': require('./timer.png') as ImageSourcePropType,
  'camera:timerOff': require('./timerOff.png') as ImageSourcePropType,
} as const;
