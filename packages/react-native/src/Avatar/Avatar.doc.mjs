// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Avatar",
  displayName: "Avatar",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  keywords: [
    "avatar",
    "profile",
    "user",
    "photo",
    "thumbnail",
    "initials",
    "gravatar",
    "pfp",
    "userpic",
  ],
  usage: {
    description: "A person or team as a photo, initials or a default silhouette.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "src",
      type: "string",
      description: "src.",
    },
    {
      name: "fallbackSrc",
      type: "string",
      description: "fallbackSrc.",
    },
    {
      name: "name",
      type: "string",
      description: "name.",
    },
    {
      name: "alt",
      type: "string",
      description: "alt.",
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
    {
      name: "status",
      type: "React.ReactNode",
      description: "Corner content for status indicators. AvatarStatusDot reports its `label` to the avatar, which composes it into the accessible name (e.g. \"Jane Doe, Online\") so screen readers announce the status. Reporting goes through context, so it still works when the dot sits inside a wrapper component of your own.",
    },
    {
      name: "tooltip",
      type: "string | boolean",
      description: "tooltip.",
      default: "true",
    },
    {
      name: "href",
      type: "string",
      description: "When set, the avatar renders as an interactive link pointing here.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. When set without `href`, the avatar is a pressable button.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "initials",
      type: "string",
      description: "The initials drawn when there is no photo, as given (one to three letters), instead of the ones derived from `name`. `name` (or `alt`) still names the avatar for screen readers.",
    },
    {
      name: "color",
      type: "'gray' | 'blue' | 'cyan' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      description: "The fallback's palette pairing (the theme's background<Color> fill and text<Color> initials and silhouette) when there is no photo. Default 'gray'. A hue from data maps to the nearest with avatarColorForHue(hue).",
    },
  ],
  examples: [
    {
      label: "Avatar",
      code: `
import {Avatar} from '@astryxdesign/react-native';

<Avatar name="Jane Doe" />
`,
    },
    {
      label: "Named sizes",
      code: `
import {Avatar, HStack, Text, VStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="end"
>
  <VStack gap={1} hAlign="center">
    <Avatar name="Jane Doe" size="xsm" />
    <Text type="supporting" color="secondary">xsm</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar name="Jane Doe" size="sm" />
    <Text type="supporting" color="secondary">sm</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar name="Jane Doe" size="md" />
    <Text type="supporting" color="secondary">md</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar name="Jane Doe" size="lg" />
    <Text type="supporting" color="secondary">lg</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar name="Jane Doe" size="xl" />
    <Text type="supporting" color="secondary">xl</Text>
  </VStack>
</HStack>
`,
    },
    {
      label: "Numeric sizes",
      code: `
import {Avatar, AvatarStatusDot, HStack, Text, VStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="end"
>
  <VStack gap={1} hAlign="center">
    <Avatar
      name="Jane Doe"
      status={<AvatarStatusDot variant="success" label="Online" />}
      size={40}
    />
    <Text type="supporting" color="secondary">40</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar
      name="Jane Doe"
      status={<AvatarStatusDot variant="success" label="Online" />}
      size={64}
    />
    <Text type="supporting" color="secondary">64</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Avatar
      name="Jane Doe"
      status={<AvatarStatusDot variant="success" label="Online" />}
      size={96}
    />
    <Text type="supporting" color="secondary">96</Text>
  </VStack>
</HStack>
`,
    },
    {
      label: "Shapes",
      code: `
import {Avatar, AvatarStatusDot, HStack} from '@astryxdesign/react-native';

<HStack
  gap={4}
  vAlign="center"
>
  <Avatar
    name="Design Systems"
    size="lg"
    status={<AvatarStatusDot variant="neutral" label="Away" />}
    shape="circle"
  />
  <Avatar
    name="Design Systems"
    size="lg"
    status={<AvatarStatusDot variant="neutral" label="Away" />}
    shape="rounded"
  />
  <Avatar
    name="Design Systems"
    size="lg"
    status={<AvatarStatusDot variant="neutral" label="Away" />}
    shape="square"
  />
</HStack>
`,
    },
    {
      label: "Photo → initials → silhouette",
      code: `
import {Avatar, HStack} from '@astryxdesign/react-native';

<HStack
  gap={4}
  vAlign="center"
>
  <Avatar size="lg" src={SAMPLE_DUSK} name="Ada Lovelace" />
  <Avatar
    size="lg"
    src="https://avatar.example.invalid/photo.png"
    name="Grace Hopper"
  />
  <Avatar size="lg" name="李 小龍" />
  <Avatar size="lg" />
</HStack>
`,
    },
    {
      label: "Pressable avatar",
      code: `
import {Avatar, AvatarStatusDot, HStack} from '@astryxdesign/react-native';

<HStack
  gap={4}
  vAlign="center"
>
  <Avatar name="Jane Doe" size="lg" onClick={handleClick} />
  <Avatar
    name="Grace Hopper"
    size="lg"
    tooltip="Grace Hopper · Compilers"
    href="https://example.com/people/grace"
    status={<AvatarStatusDot label="Online" />}
  />
</HStack>
`,
    },
  ],
};
