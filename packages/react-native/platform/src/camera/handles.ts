// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The camera package's native module handles (the image code decoder): registered with core's handle registry under
 * `camera` (so core's `/testing` `setNativeForTesting` / `mockPlatform` reach them) and read back with any testing
 * override laid over them. The camera view reads its own Fabric spec directly.
 */
import {capabilityHandles, registerCapabilityHandles} from '../host';
import {native} from './native';
import type {Spec as BarcodeSpec} from '../specs/camera/NativeAstryxBarcode';

export interface CameraHandles {
  /** The image code decoder TurboModule (iOS Vision, Android ZXing). */
  readonly barcode?: BarcodeSpec | null;
}

registerCapabilityHandles(
  'camera',
  native as Readonly<Record<string, unknown>>,
);

/** This package's handles, with core's testing override laid over them. */
export function cameraHandles(): CameraHandles {
  return capabilityHandles<CameraHandles>('camera');
}
