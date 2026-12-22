// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InputGroupText",
  displayName: "Input Group Text",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "A static prefix or suffix inside an InputGroup (\"$\", \"kg\", \"https://\").\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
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
