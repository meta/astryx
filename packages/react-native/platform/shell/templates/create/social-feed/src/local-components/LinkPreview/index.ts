// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. LinkPreview resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {LinkPreview as LocalLinkPreview} from './LinkPreview';

export * from './LinkPreview.contract';
export * from './LinkPreview';
export const LinkPreview = sdkFirst('LinkPreview', LocalLinkPreview);
