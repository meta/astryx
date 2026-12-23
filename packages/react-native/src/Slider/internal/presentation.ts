// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The presentation a composite asks of its Slider (internal; Slider has no `presentation` prop). MediaScrubber provides
 * `adaptive-native`: the platform slider wherever its view exists, with no opt-in (foundation decision D, the motion
 * rule: a playback position's thumb is the platform's, not a per-move JavaScript render). Undefined: the theme's and the
 * provider's choice, as for every control.
 */
import React from 'react';
import type {SeamPresentation} from '../../platform/presentation/controls';

export const SliderPresentationContext = React.createContext<
  SeamPresentation | undefined
>(undefined);
