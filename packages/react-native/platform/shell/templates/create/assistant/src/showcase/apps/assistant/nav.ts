// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {StackScreenProps} from '../../../nav';
// The AI assistant app's own native stack: its routes and params (nested inside the Showcase's full-screen route).

export type AssistantParams = {
  Chat: undefined;
  Voice: undefined;
  Settings: undefined;
};

export type AssistantScreenProps<Name extends keyof AssistantParams> =
  StackScreenProps<AssistantParams, Name>;
