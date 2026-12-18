// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "PowerSearchToken",
  displayName: "Power Search Token",
  import: "@astryxdesign/react-native",
  group: "PowerSearch",
  usage: {
    description: "The pill for one PowerSearch filter: field, operator, bold value (core PowerSearchToken).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Values format only the portable types (a string as typed, an enum value by its label); core’s number, date, entity and list formatting is not offered.\n- The token is named by all its words joined with the list separator (\"Status: is, Open\"); core reads the drawn text.\n- At the largest text sizes the words wrap onto more lines and the pill grows; core keeps one line with an ellipsis.",
  },
  props: [
    {
      name: "config",
      type: "PowerSearchConfig",
      description: "The PowerSearch configuration (resolves enum value labels).",
      required: true,
    },
    {
      name: "filter",
      type: "PowerSearchFilter",
      description: "The filter this token shows.",
      required: true,
    },
    {
      name: "field",
      type: "PowerSearchField",
      description: "The filter's field (its label starts the token).",
      required: true,
    },
    {
      name: "operator",
      type: "PowerSearchOperator",
      description: "The filter's operator (its label follows the field's).",
      required: true,
    },
    {
      name: "maxLength",
      type: "number",
      description: "Max character length for the whole token text; the value is cut to fit, never below 10 characters.",
      required: true,
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Called on a press of the token (PowerSearch opens the filter editor).",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "onRemove",
      type: "() => void",
      description: "Called on a press of the remove button; without it no remove button is drawn.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the token and its remove button.",
    },
    {
      name: "timezoneID",
      type: "string",
      description: "The zone a date value reads in (core); the portable value types carry no date, so it changes nothing here.",
    },
  ],
  examples: [
    {
      label: "Filter token",
      code: `
import {PowerSearchToken} from '@astryxdesign/react-native';

<PowerSearchToken
  config={ISSUE_CONFIG}
  filter={{
    field: "status",
    operator: "is",
    value: {type: "enum", value: "open"},
  }}
  field={{
    key: "status",
    label: "Status",
    defaultOperator: "is",
    operators: [
      {
        key: "is",
        label: "is",
        value: {
          type: "enum",
          values: [
            {value: "open", label: "Open"},
            {value: "closed", label: "Closed"},
          ],
        },
      },
    ],
  }}
  operator={{
    key: "is",
    label: "is",
    value: {
      type: "enum",
      values: [
        {value: "open", label: "Open"},
        {value: "closed", label: "Closed"},
      ],
    },
  }}
  maxLength={40}
  onClick={handleClick}
  onRemove={handleRemove}
/>
`,
    },
    {
      label: "Read-only tokens",
      code: `
import {HStack, PowerSearchToken} from '@astryxdesign/react-native';

<HStack
  gap={1}
  wrap="wrap"
>
  <PowerSearchToken
    config={ISSUE_CONFIG}
    filter={{
      field: "status",
      operator: "is",
      value: {type: "enum", value: "open"},
    }}
    field={{
      key: "status",
      label: "Status",
      defaultOperator: "is",
      operators: [
        {
          key: "is",
          label: "is",
          value: {
            type: "enum",
            values: [
              {value: "open", label: "Open"},
              {value: "closed", label: "Closed"},
            ],
          },
        },
      ],
    }}
    operator={{
      key: "is",
      label: "is",
      value: {
        type: "enum",
        values: [
          {value: "open", label: "Open"},
          {value: "closed", label: "Closed"},
        ],
      },
    }}
    maxLength={40}
  />
  <PowerSearchToken
    config={ISSUE_CONFIG}
    filter={{
      field: "priority",
      operator: "is_not",
      value: {type: "enum", value: "low"},
    }}
    field={status}
    operator={{
      key: "is_not",
      label: "is not",
      value: {
        type: "enum",
        values: [
          {value: "high", label: "High"},
          {value: "medium", label: "Medium"},
          {value: "low", label: "Low"},
        ],
      },
    }}
    maxLength={40}
  />
</HStack>
`,
    },
  ],
};
