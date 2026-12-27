// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AvatarStatusDot",
  displayName: "Avatar Status Dot",
  import: "@astryxdesign/react-native",
  group: "Avatar",
  category: "Content",
  usage: {
    description: "An availability dot for an Avatar's corner.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "variant",
      type: "'success' | 'neutral' | 'error'",
      description: "variant.",
      default: "'success'",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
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
