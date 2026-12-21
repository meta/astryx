// Copyright (c) Meta Platforms, Inc. and affiliates.

// The frame recorder's TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts`, as
// native.ts explains). Everywhere but iOS there is none: `recordFrames` fails as unsupported.
import type {Spec} from '../specs/NativeAstryxFrameRecorder';

export const frameRecorderModule: Spec | null = null;
