// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'TextInput',
  registry: {aliases: ['field/description']},
  name: 'TextInput — Description',
  displayName: 'TextInput — Description',
  description:
    'Fields with helper text below the label. Use descriptions to explain format requirements, constraints, or what happens with the data, like "At least 8 characters" or "We will send a confirmation link".',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['TextInput', 'Layout', 'Text'],
};
