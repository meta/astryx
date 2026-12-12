// Copyright (c) Meta Platforms, Inc. and affiliates.

// The template's own icon masks.
// The Social feed app's own icon masks: Lucide glyphs from lucide-react 1.68.0 (ISC; notice in ./LICENSE.lucide-react),
// rasterized at 24/48/72 px as alpha masks tinted at runtime. A hand-built stand-in for icons the library lacks.
import type {ImageSourcePropType} from 'react-native';

export const SOCIAL_ICON_MASKS = {
  'social:addFriend': require('./addFriend.png') as ImageSourcePropType,
  'social:angry': require('./angry.png') as ImageSourcePropType,
  'social:gif': require('./gif.png') as ImageSourcePropType,
  'social:globe': require('./globe.png') as ImageSourcePropType,
  'social:groups': require('./groups.png') as ImageSourcePropType,
  'social:help': require('./help.png') as ImageSourcePropType,
  'social:laugh': require('./laugh.png') as ImageSourcePropType,
  'social:lock': require('./lock.png') as ImageSourcePropType,
  'social:memories': require('./memories.png') as ImageSourcePropType,
  'social:sad': require('./sad.png') as ImageSourcePropType,
  'social:settings': require('./settings.png') as ImageSourcePropType,
  'social:smile': require('./smile.png') as ImageSourcePropType,
  'social:store': require('./store.png') as ImageSourcePropType,
  'social:thumbsUp': require('./thumbsUp.png') as ImageSourcePropType,
  'social:thumbsUpFill': require('./thumbsUpFill.png') as ImageSourcePropType,
  'social:wow': require('./wow.png') as ImageSourcePropType,
} as const;
