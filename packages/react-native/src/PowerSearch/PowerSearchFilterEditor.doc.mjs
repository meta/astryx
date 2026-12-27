// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "PowerSearchFilterEditor",
  displayName: "Power Search Filter Editor",
  import: "@astryxdesign/react-native",
  group: "PowerSearch",
  usage: {
    description: "The editor for one PowerSearch filter: operator, value, save and cancel (core PowerSearchFilterEditor).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Value editors exist for the portable value types only: free text (string) and a single choice (enum); core’s number, date, entity and list editors are not offered.\n- Operators and enum values are rows drawn in place, not core’s nested selectors.",
  },
  props: [
    {
      name: "config",
      type: "PowerSearchConfig",
      description: "The PowerSearch configuration: the filter's field, its operators and their value types.",
      required: true,
    },
    {
      name: "filter",
      type: "PowerSearchFilter",
      description: "The filter being edited (in `add` mode, a draft for the chosen field).",
      required: true,
    },
    {
      name: "mode",
      type: "'add' | 'edit'",
      description: "Whether the editor adds a new filter or edits an existing one.",
      required: true,
    },
    {
      name: "onSave",
      type: "(filter: PowerSearchFilter) => void",
      description: "Called with the edited filter when the save button is pressed.",
      required: true,
    },
    {
      name: "onCancel",
      type: "() => void",
      description: "Called when editing is cancelled.",
      required: true,
    },
    {
      name: "saveButtonLabel",
      type: "string",
      description: "Label for the save button.",
      default: "'Apply'",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Shows the filter without editing: no save button.",
      default: "false",
    },
    {
      name: "timezoneID",
      type: "string",
      description: "The zone a date value is read and written in (core); the portable value types carry no date, so it changes nothing here.",
    },
  ],
  examples: [
    {
      label: "Edit a filter",
      code: `
import {PowerSearchFilterEditor, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <PowerSearchFilterEditor
    config={ISSUE_CONFIG}
    filter={{
      field: "status",
      operator: "is",
      value: {type: "enum", value: "open"},
    }}
    mode="edit"
    onSave={handleSave}
    onCancel={handleCancel}
  />
  <Text type="supporting" color="secondary">
    Nothing saved yet
  </Text>
</VStack>
`,
    },
  ],
};
