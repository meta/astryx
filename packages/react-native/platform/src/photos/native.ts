// Copyright (c) Meta Platforms, Inc. and affiliates.

// The photos package's native handles everywhere without them (web, Jest without a binary): none. The iOS and Android
// files pick the codegen spec.
import type {PhotosHandles} from './handles';

export const native: PhotosHandles = {photoLibrary: null};
