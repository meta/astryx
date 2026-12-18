// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AvatarStatusDot",
  displayName: "Avatar Status Dot",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  usage: {
    description: "Size-aware status indicator dot that reads avatar size from context and scales proportionally. Each variant pairs a colour with a distinct built-in shape (filled, ring, minus) so status is never conveyed by colour alone (WCAG 1.4.1).\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "variant",
      type: "'success' | 'neutral' | 'error'",
      description: "Semantic variant pairing colour with a distinct shape: success = filled green dot, neutral = grey ring, error = red dot with a minus bar.",
      default: "'success'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label describing the status. Inside an Avatar it is composed into the avatar's accessible name (e.g. \"Jane Doe, Online\"); the Avatar root is role=\"img\", which prunes child semantics, so the composed name is how the status reaches assistive tech. Standalone dots expose role=\"img\" with this label directly.",
    },
  ],
  examples: [
    {
      label: "Status dot in an avatar",
      code: `
import {Avatar, AvatarStatusDot} from '@astryxdesign/react-native';

<Avatar
  name="Jane Doe"
  size="lg"
  status={<AvatarStatusDot label="Online" />}
/>
`,
    },
    {
      label: "Colour and shape together",
      code: `
import {Avatar, AvatarStatusDot, HStack} from '@astryxdesign/react-native';

<HStack
  gap={4}
  vAlign="center"
>
  <Avatar
    name="Ada Lovelace"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
  <Avatar
    name="Grace Hopper"
    status={<AvatarStatusDot variant="neutral" label="Away" />}
  />
  <Avatar
    name="Alan Turing"
    status={<AvatarStatusDot variant="error" label="Do not disturb" />}
  />
</HStack>
`,
    },
    {
      label: "Scales with the avatar",
      code: `
import {Avatar, AvatarStatusDot, HStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="center"
  wrap="wrap"
>
  <Avatar
    name="Jane Doe"
    size="xsm"
    shape="circle"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
  <Avatar
    name="Jane Doe"
    size="sm"
    shape="circle"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
  <Avatar
    name="Jane Doe"
    size="md"
    shape="circle"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
  <Avatar
    name="Jane Doe"
    size="lg"
    shape="circle"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
  <Avatar
    name="Jane Doe"
    size="xl"
    shape="rounded"
    status={<AvatarStatusDot variant="success" label="Online" />}
  />
</HStack>
`,
    },
    {
      label: "Standalone dot",
      code: `
import {AvatarStatusDot} from '@astryxdesign/react-native';

<AvatarStatusDot variant="success" label="Online" />
`,
    },
  ],
};
