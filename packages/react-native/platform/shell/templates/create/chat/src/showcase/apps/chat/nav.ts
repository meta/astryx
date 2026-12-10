// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {StackScreenProps} from '../../../nav';
// The Chat app's own native stack: its routes and params (nested inside the Showcase's full-screen route).

export type ChatParams = {
  Conversations: undefined;
  Thread: {id: string};
  Details: {id: string};
  NewMessage: undefined;
};

export type ChatScreenProps<Name extends keyof ChatParams> = StackScreenProps<
  ChatParams,
  Name
>;
