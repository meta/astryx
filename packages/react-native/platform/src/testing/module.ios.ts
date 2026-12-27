// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the frame recorder TurboModule (ios/testing/AstryxFrameRecorder.mm), or null where it is not linked. The one
// place its handle is read (spec rule R6). Test-only: nothing outside `testing/` imports it (the release graph check).
import module from '../specs/NativeAstryxFrameRecorder';
import type {Spec} from '../specs/NativeAstryxFrameRecorder';

export const frameRecorderModule: Spec | null = module ?? null;
