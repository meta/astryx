// Copyright (c) Meta Platforms, Inc. and affiliates.

// The root back gate's module handle, resolved per platform by file suffix (spec imports live only in `.android.ts`, as
// src/native.ts explains). Everywhere else (iOS, web, Jest) there is none.
import type {Spec as BackSpec} from '../specs/NativeAstryxBack';

export const backModule: BackSpec | null = null;
