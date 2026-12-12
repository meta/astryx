// Copyright (c) Meta Platforms, Inc. and affiliates.

// The media package's native handles everywhere without them (web, Jest without a binary): none. The iOS and Android
// files pick the codegen specs (condition 2 of the native-platform research: spec imports only in platform files).
import type {MediaHandles} from './handles';

export const native: MediaHandles = {
  audio: null,
  VideoView: null,
  VideoViewCommands: null,
};
