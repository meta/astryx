// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Avatar represents a person or team with a profile photo, initials, or a default icon. Use it in comment headers, contact lists, chat messages, user cards, and anywhere you need to identify someone visually.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Always pass a name so the avatar can show initials if the photo fails to load, and so screen readers can announce who it represents.",
      },
      {
        guidance: true,
        description: "Pick a size that matches the context: xsm or sm for inline mentions, md or lg for lists and cards, xl for profile headers.",
      },
      {
        guidance: true,
        description: "Add a status dot when knowing someone's availability matters, like in chat or team views.",
      },
      {
        guidance: true,
        description: "When wrapping an Avatar in your own Tooltip or HoverCard, set tooltip={false} so the built-in name tooltip does not overlap yours.",
      },
      {
        guidance: true,
        description: "Give every interactive avatar (href or onClick) a name or alt. It is the control's accessible name, and it warns in development when it is missing.",
      },
      {
        guidance: false,
        description: "Rely on a status label to name an interactive avatar. \"Online\" says nothing about where the link goes.",
      },
      {
        guidance: false,
        description: "Use Avatar for logos, product images, or anything that isn't a person or team. Use an image or icon instead.",
      },
      {
        guidance: false,
        description: "Override the shape with your own styles. Use the shape prop instead so themes can control it globally.",
      },
    ],
  },
  props: [
    {
      name: "src",
      type: "string",
      description: "Primary image source URL.",
    },
    {
      name: "fallbackSrc",
      type: "string",
      description: "Fallback image when primary fails.",
    },
    {
      name: "name",
      type: "string",
      description: "User name for initials and alt text.",
    },
    {
      name: "alt",
      type: "string",
      description: "Alt text (falls back to name).",
    },
    {
      name: "size",
      type: "'xsm' | 'sm' | 'md' | 'lg' | 'xl' | 16 | 20 | 24 | 32 | 36 | 40 | 48 | 60 | 64 | 72 | 96 | 128 | 144 | 180",
      description: "Avatar size: named sizes are 'xsm' (20 dp), 'sm' (24 dp), 'md' (36 dp), 'lg' (48 dp), and 'xl' (128 dp); numeric sizes must be one of the pixel values listed in the type. Inside an AvatarGroup, the group's size always overrides this prop, including when the group uses its default size. Native values: `xsm` is the web's `\"xsm\"`, `sm` is the web's `\"sm\"`, `md` is the web's `\"md\"`, `lg` is the web's `\"lg\"`, `xl` is the web's `\"xl\"`.",
      default: "'md'",
    },
    {
      name: "shape",
      type: "'circle' | 'rounded' | 'square'",
      description: "Shape variant of the avatar. 'circle' (default) stays fully round. 'rounded' uses the element radius token so it matches UI corner rounding and can be set globally via theme. 'square' has no radius. Status dot positioning adapts automatically: 4-o'clock on circle, bottom-right corner on rounded/square.",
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
      description: "Tooltip. Omitted or true shows the avatar's name; a string shows that text instead; false shows no tooltip. Not auto-disabled when wrapped in your own Tooltip/HoverCard. Set tooltip={false} if you supply your own overlay. No tooltip is shown when tooltip is true/omitted and there is no name.",
      default: "true",
    },
    {
      name: "href",
      type: "string",
      description: "When set, the avatar renders as an interactive link (`<a>` or a custom link component) pointing here. This follows the same element-swap rule as Button. Requires a meaningful accessible name via `alt` or `name`: an interactive avatar without one warns in development. Inside an AvatarGroup, interactive avatars share a single Tab stop and are reached with arrow keys.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. When set without `href`, the avatar renders as a focusable `<button type=\"button\">`. Requires a meaningful accessible name via `alt` or `name`: an interactive avatar without one warns in development.",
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
