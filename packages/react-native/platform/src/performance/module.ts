// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch module's handle (AstryxLaunch: the Android launch hold and the synchronous launch URL), resolved per platform
// by file suffix (spec imports live only in `.android.ts`, as src/native.ts explains). Everywhere else (iOS, web, Jest)
// there is none.
import type {Spec as LaunchSpec} from '../specs/NativeAstryxLaunch';

export const launchModule: LaunchSpec | null = null;
