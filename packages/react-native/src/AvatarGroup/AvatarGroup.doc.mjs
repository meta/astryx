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
    description: "AvatarGroup displays multiple avatars in an overlapping row with an optional overflow indicator. Uses a compositional API: pass Avatar children directly so each avatar can carry its own props (status dots, press handlers, etc.).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Interactive avatars in a group are separate focus stops: the web's single Tab stop with arrow keys (roving tabindex) and its keyboard hint have no React Native counterpart here.",
    bestPractices: [
      {
        guidance: true,
        description: "Slice the list yourself and pass only the avatars you want visible; 3-5 is typical. The group renders exactly the children it is given and never slices for you.",
      },
      {
        guidance: true,
        description: "Use AvatarGroupOverflow for custom overflow content like a popover trigger or \"add member\" button.",
      },
      {
        guidance: true,
        description: "Pass status dots, press handlers, or tooltips directly on each Avatar child.",
      },
      {
        guidance: true,
        description: "Wrap an Avatar child in HoverCard or Tooltip to show more about it; the avatars still overlap. Set tooltip={false} on the wrapped Avatar so its built-in name tooltip does not compete.",
      },
      {
        guidance: true,
        description: "Make avatars interactive with href or onClick to link to profiles.",
      },
      {
        guidance: false,
        description: "Don't nest AvatarGroups; use a single group with all avatars.",
      },
      {
        guidance: false,
        description: "Don't set size on the child avatars. The group's size wins over each child's own size prop, including when the group leaves size at its default, so a child's size is silently ignored inside a group.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Avatar children, optionally followed by one AvatarGroupOverflow. Consumers handle slicing to the desired visible count.",
      required: true,
    },
    {
      name: "size",
      type: "'xsm' | 'sm' | 'md' | 'lg' | 'xl' | 16 | 20 | 24 | 32 | 36 | 40 | 48 | 60 | 64 | 72 | 96 | 128 | 144 | 180",
      description: "Size applied to all avatars: named sizes are 'xsm' (20 dp), 'sm' (24 dp), 'md' (36 dp), 'lg' (48 dp), and 'xl' (128 dp). The group's size always overrides each child Avatar's size, including when the group uses its default size. Native values: `xsm` is the web's `\"xsm\"`, `sm` is the web's `\"sm\"`, `md` is the web's `\"md\"`, `lg` is the web's `\"lg\"`, `xl` is the web's `\"xl\"`.",
      default: "'md'",
    },
    {
      name: "shape",
      type: "'circle' | 'rounded' | 'square'",
      description: "Shape applied to all avatars via context, overriding each avatar's own shape prop. Also applied to AvatarGroupOverflow's \"+N\" indicator.",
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
