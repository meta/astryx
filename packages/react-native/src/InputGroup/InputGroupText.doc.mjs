// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InputGroupText",
  displayName: "Input Group Text",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "Input Group Text.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Plain text keeps its character order under right-to-left, so “https://” and “.com” read as written.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Suffix inside a group",
      code: `
import {InputGroup, InputGroupText, TextInput} from '@astryxdesign/react-native';

<InputGroup
  label="Weight"
>
  <TextInput
    label="Weight"
    value="12"
    onChange={setValue}
  />
  <InputGroupText>kg</InputGroupText>
</InputGroup>
`,
    },
    {
      label: "Icon addon and a standalone box",
      code: `
import {HStack, Icon, InputGroupText} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <InputGroupText>
    <Icon icon="search" size="sm" color="inherit" />
  </InputGroupText>
  <InputGroupText>@</InputGroupText>
</HStack>
`,
    },
  ],
};
