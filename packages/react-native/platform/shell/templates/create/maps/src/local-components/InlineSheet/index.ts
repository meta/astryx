// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. InlineSheet resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {InlineSheet as LocalInlineSheet} from './InlineSheet';

export * from './InlineSheet.contract';
export * from './InlineSheet';
export const InlineSheet = sdkFirst('InlineSheet', LocalInlineSheet);
