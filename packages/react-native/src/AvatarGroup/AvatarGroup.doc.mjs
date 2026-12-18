// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AvatarGroup",
  displayName: "Avatar Group",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  keywords: [
    "avatar",
    "group",
    "facepile",
    "stack",
    "overlap",
    "participants",
    "assignees",
    "members",
    "team",
  ],
  usage: {
    description: "Uses a compositional API: pass Avatar children directly so each avatar can carry its own props (status dots, press handlers, etc.).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Interactive avatars in a group are separate focus stops: the web's single Tab stop with arrow keys (roving tabindex) and its keyboard hint have no React Native counterpart here.",
    bestPractices: [
      {
        guidance: true,
        description: "Pass status dots, press handlers, or tooltips directly on each Avatar child.",
      },
      {
        guidance: true,
        description: "Wrap an Avatar child in HoverCard or Tooltip to show more about it; the avatars still overlap.",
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
    {
      name: "size",
      type: "'xsm' | 'sm' | 'md' | 'lg' | 'xl' | 16 | 20 | 24 | 32 | 36 | 40 | 48 | 60 | 64 | 72 | 96 | 128 | 144 | 180",
      description: "Native values: `xsm` is the web's `\"xsm\"`, `sm` is the web's `\"sm\"`, `md` is the web's `\"md\"`, `lg` is the web's `\"lg\"`, `xl` is the web's `\"xl\"`.",
      default: "'md'",
    },
    {
      name: "shape",
      type: "'circle' | 'rounded' | 'square'",
      description: "shape.",
      default: "'circle'",
    },
  ],
  examples: [
    {
      label: "Avatar group",
      code: `
import {Avatar, AvatarGroup} from '@astryxdesign/react-native';

<AvatarGroup>
  <Avatar name="Ada Lovelace" />
  <Avatar name="Grace Hopper" />
  <Avatar name="Alan Turing" />
  <Avatar name="Katherine Johnson" />
</AvatarGroup>
`,
    },
    {
      label: "The group's size wins",
      code: `
import {Avatar, AvatarGroup, HStack, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <HStack gap={3} vAlign="center">
    <Text type="supporting" color="secondary">xsm</Text>
    <AvatarGroup size="xsm">
      <Avatar name="Ada Lovelace" size="xl" />
      <Avatar name="Grace Hopper" size="xl" />
      <Avatar name="Alan Turing" size="xl" />
    </AvatarGroup>
  </HStack>
  <HStack gap={3} vAlign="center">
    <Text type="supporting" color="secondary">sm</Text>
    <AvatarGroup size="sm">
      <Avatar name="Ada Lovelace" size="xl" />
      <Avatar name="Grace Hopper" size="xl" />
      <Avatar name="Alan Turing" size="xl" />
    </AvatarGroup>
  </HStack>
  <HStack gap={3} vAlign="center">
    <Text type="supporting" color="secondary">md</Text>
    <AvatarGroup size="md">
      <Avatar name="Ada Lovelace" size="xl" />
      <Avatar name="Grace Hopper" size="xl" />
      <Avatar name="Alan Turing" size="xl" />
    </AvatarGroup>
  </HStack>
  <HStack gap={3} vAlign="center">
    <Text type="supporting" color="secondary">lg</Text>
    <AvatarGroup size="lg">
      <Avatar name="Ada Lovelace" size="xl" />
      <Avatar name="Grace Hopper" size="xl" />
      <Avatar name="Alan Turing" size="xl" />
    </AvatarGroup>
  </HStack>
</VStack>
`,
    },
    {
      label: "Each avatar keeps its own props",
      code: `
import {Avatar, AvatarGroup, AvatarStatusDot} from '@astryxdesign/react-native';

<AvatarGroup
  size="lg"
>
  <Avatar name="Ada Lovelace" onClick={handleClick} />
  <Avatar name="Grace Hopper" onClick={handleClick} />
  <Avatar
    name="Alan Turing"
    status={<AvatarStatusDot variant="error" label="Busy" />}
    onClick={handleClick}
  />
</AvatarGroup>
`,
    },
  ],
};
