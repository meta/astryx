// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxIndicator",
  displayName: "Checkbox Indicator",
  import: "@astryxdesign/react-native",
  group: "Indicator",
  category: "Form Controls",
  usage: {
    description: "The checkbox visual: a square box with a checkmark or an indeterminate bar. Decorative; the owning control keeps the input, role, accessible name, focus, and keyboard behavior.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Replacement by name (core defineTheme({indicators: {checkbox: …}})) is not available: the library's ThemeDefinition has no indicators entry, so owners always draw this default.\n- Theme component overrides for the 'checkbox-indicator' targets are not applied; the look follows theme tokens only.",
  },
  props: [
    {
      name: "state",
      type: "'unchecked' | 'checked' | 'indeterminate'",
      description: "Which state to draw. An indicator draws in EVERY state: the unchecked box is an empty box, not nothing.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Control size: 20 dp or 24 dp.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the owning control is disabled. Purely visual; the owner keeps the real disabled semantics.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Rendered inside the chrome INSTEAD of the state mark when the shallow `isRenderable(children)` check accepts the value. The helper excludes `null`, `undefined`, booleans, and the empty string; React elements and containers take the replacement path even when their descendants render nothing. CheckboxInput passes its loading Spinner through as `children={isBusy && <Spinner/>}`, so replacements should use the same helper rather than a nullish check.",
    },
  ],
  examples: [
    {
      label: "Checkbox indicator",
      code: `
import {CheckboxIndicator} from '@astryxdesign/react-native';

<CheckboxIndicator state="checked" />
`,
    },
    {
      label: "Restyle an indicator",
      code: `
import {CheckboxIndicator, HStack, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={3} vAlign="center">
    <CheckboxIndicator size="md" state="unchecked" />
    <CheckboxIndicator size="md" state="checked" />
    <CheckboxIndicator size="md" state="indeterminate" />
    <CheckboxIndicator
      size="md"
      state="unchecked"
      isDisabled
    />
    <CheckboxIndicator size="md" state="checked" isDisabled />
    <CheckboxIndicator
      size="md"
      state="indeterminate"
      isDisabled
    />
  </HStack>
  <HStack gap={3} vAlign="center">
    <CheckboxIndicator size="sm" state="unchecked" />
    <CheckboxIndicator size="sm" state="checked" />
    <CheckboxIndicator size="sm" state="indeterminate" />
    <CheckboxIndicator
      size="sm"
      state="unchecked"
      isDisabled
    />
    <CheckboxIndicator size="sm" state="checked" isDisabled />
    <CheckboxIndicator
      size="sm"
      state="indeterminate"
      isDisabled
    />
  </HStack>
</VStack>
`,
    },
    {
      label: "Replace the mark",
      code: `
import {CheckboxIndicator, HStack, Spinner, Text} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <CheckboxIndicator state="checked">
    <Spinner size="sm" shade="inherit" />
  </CheckboxIndicator>
  <Text type="supporting">Saving…</Text>
</HStack>
`,
    },
  ],
};
