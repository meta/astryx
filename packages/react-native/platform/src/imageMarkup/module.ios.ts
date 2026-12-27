// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the image markup TurboModule (ios/imageMarkup/AstryxImageMarkup.mm), or null where it is not linked (a binary
// built before it). The one place its handle is read (spec rule R6).
import imageMarkup from '../specs/NativeAstryxImageMarkup';
import type {Spec as ImageMarkupSpec} from '../specs/NativeAstryxImageMarkup';

export const imageMarkupModule: ImageMarkupSpec | null = imageMarkup ?? null;
