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
    description: "Composable combobox engine providing a bare input, search, and a styled result dropdown. It renders no input wrapper, border, or selected-value token. Typeahead and Tokenizer compose it for standard fields.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- renderItem is web-only (a render function returning web UI): rows show the item label and auxiliaryData.description.\n- anchorRef is web-only: the panel always anchors to the input.\n- No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model).\n- The input’s name comes only from ariaLabelledBy, which React Native applies on Android; iOS reads the placeholder.\n- Without a LayerProvider the panel is drawn in place under the input and closes only on a pick or Android back.",
    bestPractices: [
      {
        guidance: true,
        description: "Use Typeahead or Tokenizer for standard fields; they wrap BaseTypeahead with input chrome and selected-value rendering it intentionally omits.",
      },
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
        description: "Expect input chrome or selected-value rendering. BaseTypeahead is an engine; the caller owns those visible parts.",
      },
      {
        guidance: false,
        description: "Use BaseTypeahead when Typeahead or Tokenizer would suffice; the extra wrapper and styling work is only justified for truly custom compositions.",
      },
      {
        guidance: false,
        description: "Treat a dismissal (Android back and the VoiceOver escape gesture) as cancellation of pending source work. It hides the current popup, but a late response can reopen it.",
      },
    ],
  },
  props: [
    {
      name: "searchSource",
      type: "SearchSource",
      description: "Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them.",
      required: true,
    },
    {
      name: "value",
      type: "TypeaheadValue",
      description: "Currently selected item.",
      required: true,
    },
    {
      name: "onChange",
      type: "(item: TypeaheadValue) => void",
      description: "Called when the selection changes.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "Input placeholder text.",
      default: "'Search…'",
    },
    {
      name: "hasEntriesOnFocus",
      type: "boolean",
      description: "Show bootstrap results on focus before typing.",
      default: "false",
    },
    {
      name: "maxMenuItems",
      type: "number",
      description: "Maximum dropdown items to display.",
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
      description: "Minimum query length before the search source is queried. Below it no search runs and the menu stays closed.",
      default: "1",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing.",
      default: "'No results found'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the input is disabled.",
      default: "false",
    },
    {
      name: "isFocusableDisabled",
      type: "boolean",
      description: "Keep a disabled input focusable with aria-disabled and readOnly so a caller-owned disabled reason remains discoverable. It blocks text entry, opening the results and picking a result, also from results that were open before it applied; Escape or Tab still closes them.",
      default: "false",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Auto-focus the input on mount.",
      default: "false",
    },
    {
      name: "debounceMs",
      type: "number",
      description: "Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request.",
      default: "150",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size used to scale dropdown option padding.",
      default: "'md'",
    },
    {
      name: "onChangeQuery",
      type: "(query: string) => void",
      description: "Callback fired when the search query text changes.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback when the dropdown opens or closes.",
    },
    {
      name: "ariaLabelledBy",
      type: "string",
      description: "Legacy input-specific alias for native aria-labelledby. When provided, it takes precedence; otherwise the native attribute is preserved.",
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
