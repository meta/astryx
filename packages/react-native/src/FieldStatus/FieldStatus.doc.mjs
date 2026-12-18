// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FieldStatus",
  displayName: "Field Status",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "FieldStatus renders validation feedback for fields and field-like controls. Use it directly for custom controls that need the same error, warning, or success presentation as Field.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- A standalone FieldStatus that mounts with its message is not announced (core announces through persistent live regions; useAnnounceOnChange never speaks at mount). Inside a library field the field announces, so conditional status there is read.",
    bestPractices: [
      {
        guidance: true,
        description: "Use attached status below bordered inputs when the message belongs to that input.",
      },
      {
        guidance: true,
        description: "Use detached status for controls like checkboxes, switches, and custom controls where overlap would be visually awkward.",
      },
      {
        guidance: false,
        description: "Use FieldStatus for general alerts or page-level notices; use Banner or Toast instead.",
      },
      {
        guidance: true,
        description: "A field's status is announced when it first appears and when its message or type changes, not again when a repeated submit fails with the same errors. On such a repeated submit, with the errors unchanged, announce it once from the form with useAnnounce, for example announce(`${errors.length} errors. ${errors[0]}`, 'assertive'), and move focus to the first invalid field. On a first failed submit the fields announce their own errors, so the form adds no announcement.",
      },
    ],
  },
  props: [
    {
      name: "type",
      type: "'error' | 'warning' | 'success'",
      description: "Status type.",
      required: true,
    },
    {
      name: "message",
      type: "string",
      description: "Status message text.",
      required: true,
    },
    {
      name: "variant",
      type: "'attached' | 'detached'",
      description: "Visual variant: attached overlaps the input, detached floats below.",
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
