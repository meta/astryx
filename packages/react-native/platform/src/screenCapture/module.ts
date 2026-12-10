// Copyright (c) Meta Platforms, Inc. and affiliates.

// The screen-capture module handle, resolved per platform by file suffix (spec imports live only in `.android.ts`, as
// src/native.ts explains). Everywhere else (iOS, web, Jest) there is none: iOS has no module (the API is a no-op there).
import type {Spec as ScreenCaptureSpec} from '../specs/NativeAstryxScreenCapture';

export const screenCaptureModule: ScreenCaptureSpec | null = null;
