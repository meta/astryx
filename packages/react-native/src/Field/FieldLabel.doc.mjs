// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FieldLabel",
  displayName: "Field Label",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "A standalone label group for one control or a caller-labelled group.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID`/`isGroupLabel` are web-only); a control names the label with accessibilityLabelledBy={labelID}.",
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
      description: "labelID.",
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
      description: "Icon name drawn before the label text.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Hover and keyboard focus preview it; a tap, press, Enter, or Space opens it and never focuses or toggles the control.",
    },
    {
      name: "description",
      type: "string",
      description: "Supporting text displayed below the label and kept separate from the control's accessible name.",
    },
    {
      name: "descriptionID",
      type: "string",
      description: "descriptionID.",
    },
  ],
  examples: [
    {
      label: "Label with supporting text",
      code: `
import {FieldLabel} from '@astryxdesign/react-native';

<FieldLabel
  label="Notifications"
  description="Pick what reaches your phone."
  labelID="notifications-label"
/>
`,
    },
    {
      label: "Naming a group of controls",
      code: `
import {Button, FieldLabel, HStack, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <FieldLabel label="Notify me about" isOptional />
  <HStack gap={2} wrap="wrap">
    <Button
      label="All"
      size="sm"
      variant="secondary"
      isDisabled={false}
      onClick={handleClick}
    />
    <Button
      label="Mentions"
      size="sm"
      variant="primary"
      isDisabled={false}
      onClick={handleClick}
    />
    <Button
      label="None"
      size="sm"
      variant="secondary"
      isDisabled={false}
      onClick={handleClick}
    />
  </HStack>
</VStack>
`,
    },
  ],
};
