// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MultiSelector",
  displayName: "Multi Selector",
  import: "@astryxdesign/react-native",
  group: "Selector",
  category: "Form Controls",
  keywords: [
    "multiselect",
    "checkbox",
    "dropdown",
    "multi",
    "picker",
    "checklist",
    "facet",
    "filter",
    "select",
  ],
  usage: {
    description: "A dropdown with checkboxes for choosing several values.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- options take option objects only: core’s plain strings, dividers, sections and the per-option `action` node have no portable form.\n- formatValue, changeAction, renderOption, renderTrigger and handleRef are web-only (they return values, promises or web UI, or reference web elements).\n- No arrow-key or grid keyboard model in the panel (core’s hardware-keyboard behaviour).\n- Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.\n- disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the popover panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.",
    bestPractices: [
      {
        guidance: true,
        description: "Rows show the option label with MultiSelector’s own checkbox: core’s renderOption, for custom option rows, is web-only.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "options",
      type: "ReadonlyArray<MultiSelectorOption>",
      description: "Array of options: objects with value, label? and disabled?.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>, change: MultiSelectorChangeArg) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select...'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "variant.",
      default: "'input'",
    },
    {
      name: "triggerDisplay",
      type: "'count' | 'labels' | 'badges'",
      description: "triggerDisplay.",
      default: "'count'",
    },
    {
      name: "maxBadges",
      type: "number",
      description: "maxBadges.",
      default: "3",
    },
    {
      name: "hasSelectAll",
      type: "boolean",
      description: "hasSelectAll.",
    },
    {
      name: "selectAllLabel",
      type: "string",
      description: "selectAllLabel.",
      default: "'Select all'",
    },
    {
      name: "hasSearch",
      type: "boolean",
      description: "hasSearch.",
    },
    {
      name: "searchPlaceholder",
      type: "string",
      description: "searchPlaceholder.",
      default: "'Search...'",
    },
    {
      name: "emptyText",
      type: "string",
      description: "Text shown in the dropdown panel when there are no options to show, and announced when the panel opens.",
      default: "'No options'",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Text shown in the dropdown panel when a search query matches no options, and announced at the same time.",
      default: "'No results found'",
    },
    {
      name: "hasCreate",
      type: "boolean",
      description: "hasCreate.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows the reason as a tooltip, which stays focusable like every disabled selector; activation stays blocked.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
    },
    {
      name: "indicatorPosition",
      type: "'start' | 'end'",
      description: "indicatorPosition.",
      default: "'start'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "presentation.",
      default: "'popover'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "startIcon.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "false",
    },
    {
      name: "isDefaultOpen",
      type: "boolean",
      description: "isDefaultOpen.",
      default: "false",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called whenever the panel opens or closes, however it happened: the trigger, a light dismiss, Android back or the VoiceOver escape gesture, or the handle.",
    },
  ],
  examples: [
    {
      label: "Select all and search",
      code: `
import {MultiSelector} from '@astryxdesign/react-native';

// MultiSelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the MultiSelector.
<>
  <MultiSelector
    label="Fruit"
    options={[
      {value: "apple", label: "Apple"},
      {value: "orange", label: "Orange"},
      {value: "banana", label: "Banana"},
      {value: "cherry", label: "Cherry"},
      {value: "kiwi", label: "Kiwi", disabled: true},
    ]}
    value={["apple"]}
    hasSelectAll
    hasSearch
    indicatorPosition="end"
    onChange={handleChange}
  />
  <MultiSelectorListPreview
    label="Fruit"
    options={[
      {value: "apple", label: "Apple"},
      {value: "orange", label: "Orange"},
      {value: "banana", label: "Banana"},
      {value: "cherry", label: "Cherry"},
      {value: "kiwi", label: "Kiwi", disabled: true},
    ]}
    value={["apple"]}
    onChange={handleChange}
    hasSelectAll
    hasSearch
    indicatorPosition="end"
  />
</>
`,
    },
    {
      label: "Create from search",
      code: `
import {MultiSelector} from '@astryxdesign/react-native';

// MultiSelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the MultiSelector.
<>
  <MultiSelector
    label="Tags"
    options={[
      {value: "bug", label: "bug"},
      {value: "docs", label: "docs"},
    ]}
    value={["bug"]}
    hasSearch
    hasCreate
    triggerDisplay="labels"
    onChange={handleChange}
  />
  <MultiSelectorListPreview
    label="Tags"
    options={[
      {value: "bug", label: "bug"},
      {value: "docs", label: "docs"},
    ]}
    value={["bug"]}
    hasSearch
    hasCreate
    query="design"
    onChange={handleChange}
  />
</>
`,
    },
  ],
};
