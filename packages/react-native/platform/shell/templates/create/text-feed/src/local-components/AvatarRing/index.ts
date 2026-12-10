// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. AvatarRing resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {AvatarRing as LocalAvatarRing} from './AvatarRing';

export * from './AvatarRing.contract';
export * from './AvatarRing';
export const AvatarRing = sdkFirst('AvatarRing', LocalAvatarRing);
