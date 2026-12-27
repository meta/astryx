// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. ThreadConnector resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {ThreadConnector as LocalThreadConnector} from './ThreadConnector';

export * from './ThreadConnector.contract';
export * from './ThreadConnector';
export const ThreadConnector = sdkFirst(
  'ThreadConnector',
  LocalThreadConnector,
);
