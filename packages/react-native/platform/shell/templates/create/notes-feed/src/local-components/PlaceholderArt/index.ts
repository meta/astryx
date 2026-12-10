// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. PlaceholderArt resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {PlaceholderArt as LocalPlaceholderArt} from './PlaceholderArt';

export * from './PlaceholderArt.contract';
export * from './PlaceholderArt';
export const PlaceholderArt = sdkFirst('PlaceholderArt', LocalPlaceholderArt);
