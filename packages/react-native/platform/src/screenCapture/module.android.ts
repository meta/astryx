// Copyright (c) Meta Platforms, Inc. and affiliates.

import screenCapture from '../specs/NativeAstryxScreenCapture';
import type {Spec as ScreenCaptureSpec} from '../specs/NativeAstryxScreenCapture';

export const screenCaptureModule: ScreenCaptureSpec | null =
  screenCapture ?? null;
