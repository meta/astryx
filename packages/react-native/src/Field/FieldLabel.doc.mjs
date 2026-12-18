// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FieldLabel",
  displayName: "Field Label",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  usage: {
    description: "Standalone label group for one control or a caller-labelled group, with optional supporting text, optionality indicators, icon, and tooltip.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Tapping the label does not focus or activate the control: React Native has no label-for relation (`inputID`/`isGroupLabel` are web-only); a control names the label with accessibilityLabelledBy={labelID}.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text, always rendered for accessibility.",
      required: true,
    },
    {
      name: "labelID",
      type: "string",
      description: "ID applied to the label element itself. Use it with `aria-labelledby` when `isGroupLabel` is true.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label and description while keeping both available to assistive technology.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Use disabled label presentation for the associated control.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Show the localized optional indicator unless it matches FormLayout's default optionality.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Show the localized required indicator unless it matches FormLayout's default optionality.",
      default: "false",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Icon or rendered icon content before the label text. See `astryx docs icons` for semantic names.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Help text for an info button after the label, named \"About {label}\". Hover and keyboard focus preview it; a tap, press, Enter, or Space opens it and never focuses or toggles the control.",
    },
    {
      name: "description",
      type: "string",
      description: "Supporting content displayed below the label and kept separate from the control's accessible name.",
    },
    {
      name: "descriptionID",
      type: "string",
      description: "ID applied to the supporting description for caller-owned `aria-describedby` wiring.",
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
