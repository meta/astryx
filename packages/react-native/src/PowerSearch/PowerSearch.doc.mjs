// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A structured filter bar: each token is a field, operator and value.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Value types are the portable ones only: free text (string) and a single choice (enum); core’s number, date, entity, list and nested values, aliases and inline content search are not offered, so maxOperatorMenuItems (value typeahead suggestions) and timezoneID (date formatting) have nothing to act on.\n- resultCount takes words (its string arm); core’s number arm (formatted as \"N results\") has no portable union.\n- handleRef, onFocus and onBlur are web-only (an element reference and DOM events).\n- presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.\n- HIG R15 (Sheets: one sheet at a time): the touch flow’s steps — Filters, Add filter, the value step — are pages pushed inside one sheet with Back, instead of core’s sheets stacked above one another; Back, Android back, the VoiceOver escape and a swipe on a later step step back, as a dismissal in core reveals the sheet beneath.\n- HIG R18 (Sheets: pair Done with Cancel or Back in the top toolbar): Cancel/Back lead and Done, Add filter or Apply trail the top toolbar; core puts Done beside Clear all in the Filters footer and Cancel beside the confirm action in the value step’s footer, so here the Filters footer holds Clear all alone, the value step has no footer, and Add filter is a trailing (+) under the toolbar.\n- HIG R21 and R45: the Clear all and discard confirmations are action sheets whose reading order starts at their title; core’s dialog focuses the safe action first.\n- The portable config has no field group, icon or one-tap (`empty`) operator: Add filter lists every field under “General” with a chevron.\n- A filter whose field or operator the config no longer has lists with its raw keys, but its value step draws no “This filter is no longer available” state.\n- tokenOverflowBehavior \"unfocusedInline\" and \"unfocusedLayer\" keep the tokens on one line that scrolls sideways while the field is not focused; no overflow count and no layer.\n- No arrow-key highlight or Enter-to-pick in the field list (core’s hardware-keyboard model).\n- Without a LayerProvider the panel is drawn in place under the field: no flip, no clamp, no outside-tap dismissal.",
    bestPractices: [],
  },
  props: [
    {
      name: "config",
      type: "PowerSearchConfig",
      description: "config.",
      required: true,
    },
    {
      name: "filters",
      type: "ReadonlyArray<PowerSearchFilter>",
      description: "filters.",
      required: true,
    },
    {
      name: "onChange",
      type: "(filters: ReadonlyArray<PowerSearchFilter>, changeType: 'add' | 'edit' | 'remove', index: number) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      default: "'Search'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "true",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Search...'",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
      default: "false",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "true",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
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
      name: "startIcon",
      type: "IconName",
      description: "Takes a semantic icon name.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached'",
      description: "statusVariant.",
      default: "'attached'",
    },
    {
      name: "maxTokenLength",
      type: "number",
      description: "maxTokenLength.",
      default: "40",
    },
    {
      name: "maxOperatorMenuItems",
      type: "number",
      description: "Accepted and has nothing to act on here: the value typeahead suggestions it caps are not offered.",
      default: "10",
    },
    {
      name: "maxSearchResults",
      type: "number",
      description: "maxSearchResults.",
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
      description: "popoverSaveButtonLabel.",
      default: "'Apply'",
    },
    {
      name: "timezoneID",
      type: "string",
      description: "Accepted and has nothing to act on here: date values are not offered.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "resultCount",
      type: "string",
      description: "Shown as given (for example \"12 results\").",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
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
      description: "presentation.",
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
