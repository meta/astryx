// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'HoverCard',
  doc: {file: 'HoverCard/HoverCard', component: 'HoverCard'},
  baseTarget: 'trigger',
  slots: {children: 'content', content: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
};
