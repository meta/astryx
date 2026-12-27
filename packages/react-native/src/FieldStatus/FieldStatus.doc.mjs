// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FieldStatus",
  displayName: "Field Status",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "Validation feedback under a field or a custom control.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- A standalone FieldStatus that mounts with its message is not announced (core announces through persistent live regions; useAnnounceOnChange never speaks at mount). Inside a library field the field announces, so conditional status there is read.",
    bestPractices: [],
  },
  props: [
    {
      name: "type",
      type: "'error' | 'warning' | 'success'",
      description: "type.",
      required: true,
    },
    {
      name: "message",
      type: "string",
      description: "message.",
      required: true,
    },
    {
      name: "variant",
      type: "'attached' | 'detached'",
      description: "variant.",
      default: "'attached'",
    },
  ],
  examples: [
    {
      label: "Validation message",
      code: `
import {FieldStatus, TextInput} from '@astryxdesign/react-native';

<>
  <TextInput
    label="Email"
    value="ada@example"
    onChange={handleChange}
  />
  <FieldStatus
    type="error"
    message="Enter a valid email address"
  />
</>
`,
    },
    {
      label: "Detached under a custom control",
      code: `
import {CheckboxInput, FieldStatus, Switch, VStack} from '@astryxdesign/react-native';

<VStack
  gap={4}
>
  <VStack gap={1}>
    <CheckboxInput
      label="Accept the terms"
      value={false}
      onChange={handleChange}
    />
    <FieldStatus
      variant="detached"
      type="error"
      message="Accept the terms to continue"
    />
  </VStack>
  <VStack gap={1}>
    <Switch
      label="Notifications"
      value={false}
      onChange={handleChange}
    />
    <FieldStatus
      variant="detached"
      type="warning"
      message="Muted on this device"
    />
  </VStack>
  <VStack gap={1}>
    <Switch label="Backups" value onChange={handleChange} />
    <FieldStatus
      variant="detached"
      type="success"
      message="Backups are on"
    />
  </VStack>
</VStack>
`,
    },
  ],
};
