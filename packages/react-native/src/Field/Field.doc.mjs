// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Field is a low-level wrapper for custom, native, or third-party controls that do not already provide field label, description, and status UI. Use it when you need the Field shell around a control you own; use styled Astryx inputs like TextInput, Typeahead, and Select directly when they already expose label, description, and validation props.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID` is web-only); the caller wires accessibilityLabelledBy={labelID} on its own control.\n- An attached status sits directly under the control instead of sliding behind its lower half: the control is the caller's, so Field cannot tell whether it is opaque, bordered and fixed-height (the library inputs do slide it under).",
    bestPractices: [
      {
        guidance: true,
        description: "Wrap custom controls, native inputs, or third-party widgets that need labeling, helper text, optional/required indicators, or validation status.",
      },
      {
        guidance: true,
        description: "Always provide a label for accessibility, even if visually hidden with isLabelHidden.",
      },
      {
        guidance: true,
        description: "Connect the label to your own control with accessibilityLabelledBy={labelID}: core’s inputID label-for link is web-only.",
      },
      {
        guidance: false,
        description: "Nest Field around styled inputs such as TextInput, Typeahead, Select, DateInput, or TextArea; those components already render their own Field shell.",
      },
      {
        guidance: true,
        description: "Use attached status only when the wrapped control is opaque, bordered, and fixed-height; use detached for custom, tall, translucent, or non-bordered controls.",
      },
      {
        guidance: false,
        description: "Set both isOptional and isRequired on the same field.",
      },
      {
        guidance: false,
        description: "Hide the label without providing an alternative way for the user to understand the field purpose.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the field (always rendered for accessibility).",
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
      description: "The input or control to render.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label (still accessible to screen readers).",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the associated input is disabled. Propagates disabled styling to the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed between the label and input.",
    },
    {
      name: "descriptionID",
      type: "string",
      description: "ID of the description element, for your own control’s accessibility wiring.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Whether the field is optional (mutually exclusive with isRequired).",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Whether the field is required (mutually exclusive with isOptional).",
      default: "false",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Icon to display before the label text. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Help text for an info button after the label, named \"About {label}\". A tap on the icon opens it and never focuses or toggles the control.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string; messageID?: string}",
      description: "Status indicator with type and optional message. When message is set, displays a colored status box. messageID identifies the message for your own control’s accessibility wiring.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How status feedback is placed. Attached overlaps an eligible opaque, bordered, fixed-height control; detached renders a message below custom or non-bordered controls; tooltip leaves the visible affordance to the wrapped input and announces its message without a FieldStatus box.",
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
