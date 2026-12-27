// Copyright (c) Meta Platforms, Inc. and affiliates.

// The camera package's module handles on Android: the image code decoder.
import barcode from '../specs/camera/NativeAstryxBarcode';
import type {CameraHandles} from './handles';

export const native: CameraHandles = {barcode: barcode ?? null};
