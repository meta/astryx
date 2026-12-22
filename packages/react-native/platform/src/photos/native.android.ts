// Copyright (c) Meta Platforms, Inc. and affiliates.

// The photos package's native handles on Android: the photo library module.
import photoLibrary from '../specs/photos/NativeAstryxPhotoLibrary';
import type {PhotosHandles} from './handles';

export const native: PhotosHandles = {photoLibrary: photoLibrary ?? null};
