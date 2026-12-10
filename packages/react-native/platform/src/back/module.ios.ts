// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: no root back gate (back, the back swipe and the VoiceOver escape are native). The module exists on Android only.
import type {Spec as BackSpec} from '../specs/NativeAstryxBack';

export const backModule: BackSpec | null = null;
