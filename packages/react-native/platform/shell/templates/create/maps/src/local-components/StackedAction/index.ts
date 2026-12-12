// Copyright (c) Meta Platforms, Inc. and affiliates.

// The folder's exports. StackedAction resolves package-first while the pinned release still carries it (internal/sdk-first.ts).
import {sdkFirst} from '../internal/sdk-first';
import {StackedAction as LocalStackedAction} from './StackedAction';

export * from './StackedAction.contract';
export * from './StackedAction';
export const StackedAction = sdkFirst('StackedAction', LocalStackedAction);
