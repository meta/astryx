// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AvatarGroupOverflow",
  displayName: "Avatar Group Overflow",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  usage: {
    description: "AvatarGroupOverflow appears at the end of an AvatarGroup to summarize people who are not shown individually. Use it when a group is sliced to a small number of visible avatars but the hidden count still matters.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Pass the real hidden count to `count` so the accessible label matches the visible indicator.",
      },
      {
        guidance: true,
        description: "Use short custom text such as `+12` or `99+`. The indicator is circular for short counts and grows into a pill for wider counts so the number always fits.",
      },
      {
        guidance: true,
        description: "Provide `onClick` when the overflow opens a member list, popover, or detail view.",
      },
      {
        guidance: false,
        description: "Do not pass custom text that disagrees with `count`; `count` continues to provide the accessible label.",
      },
      {
        guidance: false,
        description: "Do not use long labels inside the indicator; place longer participant details next to the group instead.",
      },
    ],
  },
  props: [
    {
      name: "count",
      type: "number",
      description: "The number of hidden avatars. Used for the default `+N` label and the accessible label.",
      required: true,
    },
    {
      name: "children",
      type: "string",
      description: "Optional custom count text rendered inside the indicator. Omit to use the default `+N` label.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback fired when the overflow indicator is pressed. When provided, the indicator renders as a focusable button.",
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
