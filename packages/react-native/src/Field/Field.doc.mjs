// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Field",
  displayName: "Field",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  keywords: [
    "field",
    "formfield",
    "formgroup",
    "formcontrol",
    "label",
    "input",
    "required",
    "optional",
    "helpertext",
    "hint",
  ],
  usage: {
    description: "The label, description and status shell around a control that has none of its own.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID` is web-only); the caller wires accessibilityLabelledBy={labelID} on its own control.\n- An attached status sits directly under the control instead of sliding behind its lower half: the control is the caller's, so Field cannot tell whether it is opaque, bordered and fixed-height (the library inputs do slide it under).",
    bestPractices: [
      {
        guidance: true,
        description: "Connect the label to your own control with accessibilityLabelledBy={labelID}: core’s inputID label-for link is web-only.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "labelID",
      type: "string",
      description: "ID applied to the label itself for group accessibility.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "descriptionID",
      type: "string",
      description: "ID of the description element, for your own control’s accessibility wiring.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "labelIcon.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "A tap on the icon opens it and never focuses or toggles the control.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string; messageID?: string}",
      description: "messageID identifies the message for your own control’s accessibility wiring.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
      default: "'attached'",
    },
  ],
  examples: [
    {
      label: "Field around a custom control",
      code: `
import {Button, Field, HStack} from '@astryxdesign/react-native';

<Field
  label="Review strictness"
  description="Applies to new pull requests"
  descriptionID="strictness-help"
>
  <HStack gap={2} wrap="wrap">
    <Button
      label="Lenient"
      size="sm"
      variant="secondary"
      isDisabled={false}
      onClick={handleClick}
    />
    <Button
      label="Balanced"
      size="sm"
      variant="primary"
      isDisabled={false}
      onClick={handleClick}
    />
    <Button
      label="Strict"
      size="sm"
      variant="secondary"
      isDisabled={false}
      onClick={handleClick}
    />
  </HStack>
</Field>
`,
    },
    {
      label: "Filter bar",
      code: `
import {Button, HStack, StackItem, TextInput} from '@astryxdesign/react-native';

<HStack
  gap={2}
  wrap="wrap"
  vAlign="center"
>
  <StackItem size="fill">
    <TextInput
      label="Search orders"
      isLabelHidden
      placeholder="Search by order or customer"
      startIcon="search"
      value=""
      onChange={setValue}
    />
  </StackItem>
  <HStack gap={2} wrap="wrap">
    <Button
      label="Awaiting fulfillment"
      size="sm"
      variant="primary"
      isDisabled={false}
      onClick={handleClick}
    />
    <Button
      label="Shipped"
      size="sm"
      variant="secondary"
      isDisabled={false}
      onClick={handleClick}
    />
  </HStack>
</HStack>
`,
    },
  ],
};
