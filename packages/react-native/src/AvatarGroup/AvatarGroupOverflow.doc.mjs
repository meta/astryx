// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AvatarGroupOverflow",
  displayName: "Avatar Group Overflow",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  usage: {
    description: "The \"+N\" chip that ends an AvatarGroup.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "count",
      type: "number",
      description: "count.",
      required: true,
    },
    {
      name: "children",
      type: "string",
      description: "children.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback fired when the overflow indicator is pressed.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [
    {
      label: "Overflow chip",
      code: `
import {Avatar, AvatarGroup, AvatarGroupOverflow} from '@astryxdesign/react-native';

<AvatarGroup>
  <Avatar name="Ada Lovelace" />
  <Avatar name="Grace Hopper" />
  <Avatar name="Alan Turing" />
  <AvatarGroupOverflow count={2}>+2</AvatarGroupOverflow>
</AvatarGroup>
`,
    },
    {
      label: "Default overflow count",
      code: `
import {Avatar, AvatarGroup, AvatarGroupOverflow} from '@astryxdesign/react-native';

<AvatarGroup
  size="lg"
>
  <Avatar name="Ada Lovelace" />
  <Avatar name="Grace Hopper" />
  <Avatar name="Alan Turing" />
  <AvatarGroupOverflow count={3} />
</AvatarGroup>
`,
    },
    {
      label: "Custom count text",
      code: `
import {Avatar, AvatarGroup, AvatarGroupOverflow} from '@astryxdesign/react-native';

<AvatarGroup
  size="lg"
>
  <Avatar name="Ada Lovelace" />
  <Avatar name="Grace Hopper" />
  <Avatar name="Alan Turing" />
  <AvatarGroupOverflow count={12}>12+</AvatarGroupOverflow>
</AvatarGroup>
`,
    },
  ],
};
