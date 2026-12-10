// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image markup module handle, resolved per platform by file suffix (spec imports live only in `.ios.ts`, as
// src/native.ts explains). Everywhere else (Android, web, Jest) there is none: `supports('markup')` is false there.
import type {Spec as ImageMarkupSpec} from '../specs/NativeAstryxImageMarkup';

export const imageMarkupModule: ImageMarkupSpec | null = null;
