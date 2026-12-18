// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Tokenizer",
  displayName: "Tokenizer",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "tokenizer",
    "multiselect",
    "multi-select",
    "chips",
    "tags",
    "combobox",
    "autocomplete",
    "taginput",
    "chipinput",
  ],
  usage: {
    description: "A field that builds a set of items from a searchable source, each shown as a removable token.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are portable {id, label} records: core's generic item type T (and its auxiliaryData) is not offered; keep item details in the app, keyed by id (type override).\n- renderToken and renderItem are web-only (render functions): tokens are always Token and menu rows always Item, in the sheet field as in the inline field.\n- emptySearchText takes words only; a link or create row inside it stays on the web. In the sheet the words are the compact empty state’s title, as core.\n- No arrow-key navigation in the menu and no keyboard focus moving between tokens (handleRef focusFirstToken/focusLastToken/selectAll is web-only); Return picks the first row.\n- tokenOverflowBehavior (popover presentation): both 'unfocusedInline' and 'unfocusedLayer' keep the tokens on one line with a “+N more” count while the field is not focused and show them all in place when it is; core's floating layer of tokens is not drawn.\n- presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.\n- HIG R18 (Sheets: pair Done with Cancel in the top toolbar): the sheet keeps Cancel leading and Save trailing in its top toolbar; core has no Cancel and pins Save beside Clear all in its footer, so the pinned footer here holds Clear all alone.\n- HIG R21 and R45: the Clear all and discard confirmations are action sheets over the sheet whose reading order starts at their title; core’s dialog focuses the safe action first.\n- Long result lists render every row at once (maxMenuItems already caps them): core’s 50-row windows and its “n of total” list positions (React Native has no set size or position for a row) are not drawn.\n- onFocus/onBlur are web-only (DOM events); htmlName, handleRef and width are web-only.\n- disabledMessage shows on a long press of the field box and is the trigger’s or input’s accessibility hint; core shows it on hover and keyboard focus.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "searchSource",
      type: "TokenizerSearchSource",
      description: "searchSource.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<TokenizerItem>",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(items: ReadonlyArray<TokenizerItem>, change: TokenizerChange) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
    },
    {
      name: "maxEntries",
      type: "number",
      description: "maxEntries.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "The input keeps its tab stop: it is announced as disabled, is read-only, and opens and picks nothing.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the input focusable (input stays blocked).",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
      default: "'attached'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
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
      description: "Fixed dropdown width in dp.",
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
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "debounceMs",
      type: "number",
      description: "debounceMs.",
      default: "150",
    },
    {
      name: "hasCreate",
      type: "boolean",
      description: "hasCreate.",
      default: "false",
    },
    {
      name: "onChangeQuery",
      type: "(query: string) => void",
      description: "onChangeQuery.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Takes a semantic icon name.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "tokenOverflowBehavior",
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description: "tokenOverflowBehavior.",
      default: "'none'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "endContent sits at the inline end of the field, as in the inline field; their own controls act without opening the sheet.",
      default: "'adaptive'",
    },
  ],
  examples: [
    {
      label: "The anchored menu, open",
      code: `
import {Tokenizer, VStack} from '@astryxdesign/react-native';

// TokenizerMenuPreview is the doc site’s drawing of the open menu; in an app it floats under the field while it is open.
<VStack>
  <Tokenizer
    label="Teams"
    placeholder="Add a team"
    hasEntriesOnFocus
    debounceMs={0}
    searchSource={{search, bootstrap}}
    value={[
      {id: "1", label: "Design"},
      {id: "2", label: "Engineering"},
    ]}
    presentation="popover"
    onChange={handleChange}
  />
  <TokenizerMenuPreview
    label="Teams"
    rows={[
      {id: "3", label: "Marketing"},
      {id: "4", label: "Research"},
      {id: "5", label: "Sales"},
      {id: "6", label: "Support"},
    ]}
    onPick={handlePick}
  />
</VStack>
`,
    },
  ],
};
