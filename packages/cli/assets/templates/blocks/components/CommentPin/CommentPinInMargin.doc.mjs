// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Host-owned placement',
  displayName: 'Comment pin in a document margin',
  description:
    'A margin comment marker beside a document passage: a reader opens the discussion from a compact avatar button in the trailing margin. The host lays out the margin and keeps the pin level with the passage it annotates, and the pin keeps its own selection when the host does not control it. Also called a side comment, margin note, or annotation anchor.',
  exampleFor: 'CommentPin',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: [
    'Card',
    'CommentPin',
    'HStack',
    'StackItem',
    'Text',
    'VStack',
  ],
};
