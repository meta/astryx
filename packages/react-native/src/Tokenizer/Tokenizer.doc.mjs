// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Tokenizer is a multi-select input that lets users search, select, and manage multiple items displayed as removable chips. Use it when users need to build a set of selections from a searchable data source, like adding team members, applying tags, or choosing filters.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are portable {id, label} records: core's generic item type T (and its auxiliaryData) is not offered; keep item details in the app, keyed by id (type override).\n- renderToken and renderItem are web-only (render functions): tokens are always Token and menu rows always Item, in the sheet field as in the inline field.\n- emptySearchText takes words only; a link or create row inside it stays on the web. In the sheet the words are the compact empty state’s title, as core.\n- No arrow-key navigation in the menu and no keyboard focus moving between tokens (handleRef focusFirstToken/focusLastToken/selectAll is web-only); Return picks the first row.\n- tokenOverflowBehavior (popover presentation): both 'unfocusedInline' and 'unfocusedLayer' keep the tokens on one line with a “+N more” count while the field is not focused and show them all in place when it is; core's floating layer of tokens is not drawn.\n- presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.\n- HIG R18 (Sheets: pair Done with Cancel in the top toolbar): the sheet keeps Cancel leading and Save trailing in its top toolbar; core has no Cancel and pins Save beside Clear all in its footer, so the pinned footer here holds Clear all alone.\n- HIG R21 and R45: the Clear all and discard confirmations are action sheets over the sheet whose reading order starts at their title; core’s dialog focuses the safe action first.\n- Long result lists render every row at once (maxMenuItems already caps them): core’s 50-row windows and its “n of total” list positions (React Native has no set size or position for a row) are not drawn.\n- onFocus/onBlur are web-only (DOM events); htmlName, handleRef and width are web-only.\n- disabledMessage shows on a long press of the field box and is the trigger’s or input’s accessibility hint; core shows it on hover and keyboard focus.",
    bestPractices: [
      {
        guidance: true,
        description: "Write a placeholder that tells users what they can search for, such as \"Search people...\" or \"Add tags...\", so the input is not a blank mystery.",
      },
      {
        guidance: true,
        description: "Set maxEntries when the number of selections should be bounded, like limiting a review to 5 approvers.",
      },
      {
        guidance: true,
        description: "Use hasCreate for free-form tagging where users need to enter values that do not exist in the search source.",
      },
      {
        guidance: true,
        description: "Show validation status with the status prop so users know immediately when a selection is missing or invalid.",
      },
      {
        guidance: true,
        description: "Use inside InputGroup only when the tokenizer needs a short prefix or suffix addon as part of one decorated input surface; the grouped row stays single-line, so keep selections few (maxEntries) or use tokenOverflowBehavior to summarize them.",
      },
      {
        guidance: false,
        description: "Don't use Tokenizer for single-item selection; use Typeahead instead. Tokenizer is for building sets of two or more items.",
      },
      {
        guidance: false,
        description: "Avoid applying custom colors to individual tokens inside a Tokenizer; use the default token style for visual consistency across the set.",
      },
      {
        guidance: false,
        description: "Don't hide the label; every Tokenizer needs a visible label so users understand what they are selecting. Use isLabelHidden only when surrounding context makes the purpose obvious.",
      },
      {
        guidance: false,
        description: "Wrap a disabled Tokenizer in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label for the input.",
      required: true,
    },
    {
      name: "searchSource",
      type: "TokenizerSearchSource",
      description: "Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<TokenizerItem>",
      description: "Array of currently selected items.",
      required: true,
    },
    {
      name: "onChange",
      type: "(items: ReadonlyArray<TokenizerItem>, change: TokenizerChange) => void",
      description: "Called when selection changes. The change argument includes the affected item and type ('add' | 'create' | 'remove' | 'reorder'). Additions and removals (including Backspace on an empty input) are announced to screen readers via a polite live region.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "Input placeholder text. Only shown when no tokens are selected.",
    },
    {
      name: "maxEntries",
      type: "number",
      description: "Maximum number of selections allowed. Input is hidden when the limit is reached.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Show a clear-all button for bulk removal of all tokens.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input and all token interactions. The input keeps its tab stop: it is announced as disabled, is read-only, and opens and picks nothing. With tokenOverflowBehavior=\"unfocusedLayer\" and no disabledMessage, the input is natively disabled and out of the tab order.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the tokenizer is disabled. With isDisabled, shows a tooltip and keeps the input focusable (input stays blocked). Use this instead of wrapping a disabled Tokenizer in Tooltip, so the reason is attached to the field itself.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Validation status object with type and message for error/warning/success states.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button.",
      default: "'attached'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text displayed below the label.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Marks the field as required.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Shows an optional indicator on the label.",
      default: "false",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text shown on the label.",
    },
    {
      name: "hasEntriesOnFocus",
      type: "boolean",
      description: "Show bootstrap results on focus before typing. After a pick from that list, the input keeps focus and the list stays open with the next choice active, while another choice remains.",
      default: "false",
    },
    {
      name: "maxMenuItems",
      type: "number",
      description: "Maximum number of search results to display. The hasCreate entry is offered on top of them, so a menu can show one more than this.",
      default: "10",
    },
    {
      name: "menuWidth",
      type: "number",
      description: "Fixed dropdown width in dp. The menu never shrinks below its anchor width.",
    },
    {
      name: "minQueryLength",
      type: "number",
      description: "Minimum query length before the search source is queried. Below it no search runs, and the menu stays closed — unless hasCreate is set, in which case the \"Create ...\" entry is still offered, being derived from the typed text rather than fetched for it.",
      default: "1",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced in a polite live region as the text it renders, read from the DOM; aria-hidden parts stay out of both, and content that renders no text announces nothing. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing.",
      default: "'No results found'",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Auto-focus the input on mount.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Input and token size. Inside an InputGroup the group's size applies instead.",
      default: "'md'",
    },
    {
      name: "debounceMs",
      type: "number",
      description: "Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request.",
      default: "150",
    },
    {
      name: "hasCreate",
      type: "boolean",
      description: "Allow users to create new tokens from free-text input. When true, a \"Create\" option appears in the dropdown for typed text that doesn't match existing results. The onChange change type is 'create' for these items.",
      default: "false",
    },
    {
      name: "onChangeQuery",
      type: "(query: string) => void",
      description: "Callback fired when the search query text changes.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon to display at the start of the input, before any tokens. Accepts a semantic icon name, an SVG icon component, or a ReactNode directly.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content to display at the end of the input row. Useful for buttons, result counts, or other controls.",
    },
    {
      name: "tokenOverflowBehavior",
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description: "Controls how tokens overflow when the container is too narrow.",
      default: "'none'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "How the field presents its choices. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the inline combobox with its anchored suggestion menu on every device. bottom-sheet replaces it on every device with a field showing the selected tokens, whose trigger opens one tall modal sheet: a search row on top, full-width checkbox rows that keep their place while the sheet is open, a Create row with hasCreate, and a footer pinned in every state with a confirmed Clear all and Save; the sheet edits a draft, so onChange fires once, when Save commits it, and a swipe, scrim or Escape close of a changed draft asks before discarding. In the sheet presentation the field box holds the trigger, the tokens and endContent, and keeps the box, theming target and focus ring of the inline field; the trigger is the control: ref, id, aria-* and data-* reach it, and ref receives the trigger button there, so type it Ref<HTMLInputElement | HTMLButtonElement>, which the component accepts (TokenizerProps keeps its released input ref type). endContent sits at the inline end of the field and renderToken renders its tokens, as in the inline field; their own controls act without opening the sheet. renderItem, hasClear (the sheet has its own Clear all), hasEntriesOnFocus, menuWidth, menu, onOpenChange, tokenOverflowBehavior (the field wraps its tokens) and hasAutoFocus have no surface in the sheet, and the field warns once in development when they are passed. Pass presentation=\"popover\" to keep the inline field and those props on every device.",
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
