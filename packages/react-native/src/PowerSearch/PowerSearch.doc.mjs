// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "PowerSearch",
  displayName: "Power Search",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "powersearch",
    "search",
    "searchbar",
    "filter",
    "filterbar",
    "faceted",
    "querybuilder",
    "structured",
    "omnibar",
  ],
  usage: {
    description: "PowerSearch is a structured filter bar where each token represents a field, operator, and value. Use it for complex multi-dimensional filtering when users need to combine multiple search criteria. For simple single-field search, use a text input instead. The `components.Token` and `components.Editor` defaults, `PowerSearchToken` and `PowerSearchFilterEditor`, pass them to the token and the editor root.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Value types are the portable ones only: free text (string) and a single choice (enum); core’s number, date, entity, list and nested values, aliases and inline content search are not offered, so maxOperatorMenuItems (value typeahead suggestions) and timezoneID (date formatting) have nothing to act on.\n- resultCount takes words (its string arm); core’s number arm (formatted as \"N results\") has no portable union.\n- handleRef, onFocus and onBlur are web-only (an element reference and DOM events).\n- presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.\n- HIG R15 (Sheets: one sheet at a time): the touch flow’s steps — Filters, Add filter, the value step — are pages pushed inside one sheet with Back, instead of core’s sheets stacked above one another; Back, Android back, the VoiceOver escape and a swipe on a later step step back, as a dismissal in core reveals the sheet beneath.\n- HIG R18 (Sheets: pair Done with Cancel or Back in the top toolbar): Cancel/Back lead and Done, Add filter or Apply trail the top toolbar; core puts Done beside Clear all in the Filters footer and Cancel beside the confirm action in the value step’s footer, so here the Filters footer holds Clear all alone, the value step has no footer, and Add filter is a trailing (+) under the toolbar.\n- HIG R21 and R45: the Clear all and discard confirmations are action sheets whose reading order starts at their title; core’s dialog focuses the safe action first.\n- The portable config has no field group, icon or one-tap (`empty`) operator: Add filter lists every field under “General” with a chevron.\n- A filter whose field or operator the config no longer has lists with its raw keys, but its value step draws no “This filter is no longer available” state.\n- tokenOverflowBehavior \"unfocusedInline\" and \"unfocusedLayer\" keep the tokens on one line that scrolls sideways while the field is not focused; no overflow count and no layer.\n- No arrow-key highlight or Enter-to-pick in the field list (core’s hardware-keyboard model).\n- Without a LayerProvider the panel is drawn in place under the field: no flip, no clamp, no outside-tap dismissal.",
    bestPractices: [
      {
        guidance: true,
        description: "Define clear, descriptive field names and aliases so users can quickly find the filter they need.",
      },
      {
        guidance: true,
        description: "Provide a result count to give users feedback on how their filters affect the data set.",
      },
      {
        guidance: false,
        description: "Use PowerSearch for simple keyword searches; a standard text input is more appropriate for single-field lookups.",
      },
      {
        guidance: false,
        description: "Wrap a disabled PowerSearch in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "config",
      type: "PowerSearchConfig",
      description: "Configuration defining available fields, operators, and their value types.",
      required: true,
    },
    {
      name: "filters",
      type: "ReadonlyArray<PowerSearchFilter>",
      description: "Currently active filters.",
      required: true,
    },
    {
      name: "onChange",
      type: "(filters: ReadonlyArray<PowerSearchFilter>, changeType: 'add' | 'edit' | 'remove', index: number) => void",
      description: "Called when filters change. changeType is 'add', 'edit', or 'remove'. index is the affected filter's position.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the search input.",
      default: "'Search'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible.",
      default: "true",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when no filters are selected.",
      default: "'Search...'",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Auto-focus the input on mount.",
      default: "false",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Show a clear-all button that removes every editable filter. Read-only filters stay.",
      default: "true",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Prevent adding, editing, or removing filters.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the entire component.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the search is disabled. With isDisabled, shows a tooltip and keeps the input focusable (input stays blocked). Use this instead of wrapping a disabled PowerSearch in Tooltip.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Validation status object with type and optional message.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon to display at the start of the input, before any filter tokens. Forwarded to the internal Tokenizer. Accepts a semantic icon name, an SVG icon component, or a ReactNode directly.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing.",
      default: "'attached'",
    },
    {
      name: "maxTokenLength",
      type: "number",
      description: "Max character length for filter value display in tokens.",
      default: "40",
    },
    {
      name: "maxOperatorMenuItems",
      type: "number",
      description: "Maximum number of items displayed in the operator dropdown.",
      default: "10",
    },
    {
      name: "maxSearchResults",
      type: "number",
      description: "Max ranked results for a non-empty query. Does not affect a field value editor. Browsing with an empty query shows up to 1,000 fields.",
      default: "10",
    },
    {
      name: "menuWidth",
      type: "number",
      description: "Maximum width for the operator/value dropdown menu in dp.",
    },
    {
      name: "popoverSaveButtonLabel",
      type: "string",
      description: "Label for the save button in the edit popover.",
      default: "'Apply'",
    },
    {
      name: "timezoneID",
      type: "string",
      description: "IANA zone a date-only date_absolute value, and each absolute part of a date_range, is read and written in: the day shows, edits and stores (as that midnight) in it; unset, a day is its UTC day. A date_absolute with isDateOnly: false shows and edits its date and time in it; unset, in the viewer's zone. E.g. \"America/New_York\". Date values are written in the InternationalizationProvider calendar, such as calendar=\"persian\"; filter values stay Unix seconds.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content to display at the end of the input row. Useful for action buttons or other controls.",
    },
    {
      name: "resultCount",
      type: "string",
      description: "Number of results matching the current filters. When a number, formatted as \"N results\". When a string, displayed as-is. Changes are announced to screen readers via a polite live region.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the search input and tokens.",
      default: "'md'",
    },
    {
      name: "tokenOverflowBehavior",
      type: "'none' | 'unfocusedInline' | 'unfocusedLayer'",
      description: "Controls how tokens overflow when the container is too narrow. Forwarded to Tokenizer.",
      default: "'none'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "How the field presents filter editing. adaptive (the default) uses the bottom sheet on compact touch screens and the popover otherwise, resolved the same way Selector resolves it; the server render and the hydrating render are the popover. popover is the tokenizer field with its typeahead and the editor popover on every device. bottom-sheet makes the whole field, on every device, one trigger showing display-only filter tokens: it opens a Filters sheet listing the filters as rows that edit or remove a filter, with Add filter, Done, and Clear all (which asks first and keeps read-only filters); an Add filter sheet with the fields (or the content search with inline suggestions) opens above it, and a value step that stages operator → value and confirms from its footer opens above that. Dismissing a step reveals the one beneath. The flow edits a draft: adding, editing and removing filters and Clear all change the draft, and onChange is called when Done applies it, once per edit in order; dismissing the flow with a changed draft asks before discarding it. List values edit through the Tokenizer's own sheet. In the sheet presentation menuWidth and tokenOverflowBehavior have no surface to act on and warn in development. Pass presentation=\"popover\" to keep the tokenizer field and the editor popover on every device.",
      default: "'adaptive'",
    },
  ],
  examples: [
    {
      label: "Filter bar",
      code: `
import {PowerSearch} from '@astryxdesign/react-native';

<PowerSearch
  config={ISSUE_CONFIG}
  filters={[
    {
      field: "status",
      operator: "is",
      value: {type: "enum", value: "open"},
    },
  ]}
  onChange={handleChange}
/>
`,
    },
    {
      label: "End content and save label",
      code: `
import {IconButton, PowerSearch} from '@astryxdesign/react-native';

<PowerSearch
  config={ISSUE_CONFIG}
  filters={[
    {
      field: "status",
      operator: "is",
      value: {type: "enum", value: "open"},
    },
  ]}
  popoverSaveButtonLabel="Save filter"
  resultCount="3 issues"
  onChange={handleChange}
  endContent={
    <IconButton
      label="Saved searches"
      icon="funnel"
      variant="ghost"
      size="sm"
    />
  }
/>
`,
    },
    {
      label: "Touch sheet and anchored popover",
      code: `
import {PowerSearch} from '@astryxdesign/react-native';

<PowerSearch
  config={ISSUE_CONFIG}
  filters={[
    {
      field: "status",
      operator: "is",
      value: {type: "enum", value: "open"},
    },
    {
      field: "priority",
      operator: "is_not",
      value: {type: "enum", value: "low"},
    },
  ]}
  resultCount="8 issues"
  presentation="bottom-sheet"
  onChange={handleChange}
/>
`,
    },
  ],
};
