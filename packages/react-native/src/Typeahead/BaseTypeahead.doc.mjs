// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "BaseTypeahead",
  displayName: "Base Typeahead",
  import: "@astryxdesign/react-native",
  group: "Typeahead",
  category: "Form Controls",
  usage: {
    description: "Composable combobox engine providing a bare input, search, and a styled result dropdown.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- renderItem is web-only (a render function returning web UI): rows show the item label and auxiliaryData.description.\n- anchorRef is web-only: the panel always anchors to the input.\n- No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model).\n- The input’s name comes only from ariaLabelledBy, which React Native applies on Android; iOS reads the placeholder.\n- Without a LayerProvider the panel is drawn in place under the input and closes only on a pick or Android back.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide your own visible label or the accessibility label and custom input wrapper so the bare combobox has an accessible name, focus treatment, border, and layout.",
      },
      {
        guidance: true,
        description: "The dropdown positions against the input itself: core’s anchorRef, which points it at a custom wrapper, is not offered here.",
      },
      {
        guidance: false,
        description: "Treat a dismissal (Android back and the VoiceOver escape gesture) as cancellation of pending source work.",
      },
    ],
  },
  props: [
    {
      name: "searchSource",
      type: "SearchSource",
      description: "searchSource.",
      required: true,
    },
    {
      name: "value",
      type: "TypeaheadValue",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(item: TypeaheadValue) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Search…'",
    },
    {
      name: "hasEntriesOnFocus",
      type: "boolean",
      description: "hasEntriesOnFocus.",
      default: "false",
    },
    {
      name: "maxMenuItems",
      type: "number",
      description: "maxMenuItems.",
      default: "10",
    },
    {
      name: "menuWidth",
      type: "number",
      description: "Requested dropdown width in dp before viewport clamping.",
    },
    {
      name: "minQueryLength",
      type: "number",
      description: "minQueryLength.",
      default: "1",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Words shown, and announced, when the query matches nothing; an empty string shows nothing.",
      default: "'No results found'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isFocusableDisabled",
      type: "boolean",
      description: "Keep a disabled input focusable and read-only so a caller-owned disabled reason remains discoverable.",
      default: "false",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
      default: "false",
    },
    {
      name: "debounceMs",
      type: "number",
      description: "debounceMs.",
      default: "150",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "onChangeQuery",
      type: "(query: string) => void",
      description: "onChangeQuery.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "ariaLabelledBy",
      type: "string",
      description: "Legacy alias that names the input for screen readers.",
    },
  ],
  examples: [
    {
      label: "Bare search input",
      code: `
import {BaseTypeahead, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <BaseTypeahead
    searchSource={{search, bootstrap}}
    value={null}
    placeholder="Search people…"
    debounceMs={0}
    onChange={setValue}
  />
  <Text type="supporting" color="secondary">
    Nothing picked
  </Text>
</VStack>
`,
    },
  ],
};
