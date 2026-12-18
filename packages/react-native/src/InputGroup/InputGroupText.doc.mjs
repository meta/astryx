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
    description: "Use InputGroupText inside InputGroup for a short fixed prefix or suffix, such as a currency symbol, a protocol, or a unit, or for a decorative icon. It is plain text, not a control, and it is not part of the input's accessible name.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep the text short, such as $, https://, or kg. It stays on one line and does not shrink.",
      },
      {
        guidance: true,
        description: "Plain text keeps its character order under right-to-left, so https:// and .com read as written. When rich content mixes directions, mark the direction on your own content, for example with `dir` or `<bdi>`.",
      },
      {
        guidance: true,
        description: "Put what a screen reader user needs in the input's own label, such as \"Amount in USD\" beside a $ prefix. The addon is read as plain text in reading order.",
      },
      {
        guidance: false,
        description: "Put buttons, links, or other controls inside InputGroupText. Use a Button addon for an action.",
      },
      {
        guidance: false,
        description: "Use InputGroupText outside InputGroup. Its borders and corners join an InputGroup row.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Text or icon content.",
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
