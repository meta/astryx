// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. RichText resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {RichText as LocalRichText} from './RichText';

export * from './RichText.contract';
export * from './RichText';
export const RichText = sdkFirst('RichText', LocalRichText);
