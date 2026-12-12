// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The photos package's native handles: registered with core's handle registry under `photos` (so core's `/testing`
 * `mockPlatform` reaches them) and read back with any testing override laid over them. The thumbnail view reads its
 * codegen component directly (PhotoThumbnail.tsx); the module goes through here.
 */
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {Spec as PhotoLibrarySpec} from '../specs/photos/NativeAstryxPhotoLibrary';

export interface PhotosHandles {
  /** The photo library module (iOS PhotoKit, Android MediaStore): `AstryxPhotoLibrary`. */
  readonly photoLibrary?: PhotoLibrarySpec | null;
}

registerCapabilityHandles(
  'photos',
  native as Readonly<Record<string, unknown>>,
);

/** This package's handles, with core's testing override laid over them. */
export function photosHandles(): PhotosHandles {
  return capabilityHandles<PhotosHandles>('photos');
}
