// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A checkbox dropdown for selecting multiple values from a list. Selected items can display as a count, labels, or badges. Use it for filtering or when presenting a finite set of options where multiple choices are needed.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- options take option objects only: core’s plain strings, dividers, sections and the per-option `action` node have no portable form.\n- formatValue, changeAction, renderOption, renderTrigger and handleRef are web-only (they return values, promises or web UI, or reference web elements).\n- No arrow-key or grid keyboard model in the panel (core’s hardware-keyboard behaviour).\n- Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.\n- disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the popover panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for a moderate, finite set of options where multiple choices are needed.",
      },
      {
        guidance: true,
        description: "Enable search filtering when the list exceeds ~15 options.",
      },
      {
        guidance: true,
        description: "Rows show the option label with MultiSelector’s own checkbox: core’s renderOption, for custom option rows, is web-only.",
      },
      {
        guidance: true,
        description: "Enable select-all when most users will want all or nearly all options selected.",
      },
      {
        guidance: true,
        description: "Use inside InputGroup only when the control needs a short prefix or suffix addon as part of one decorated input surface; prefer count or labels trigger display so the group stays single-line.",
      },
      {
        guidance: true,
        description: "Use variant=\"secondary\" when a multi-selector sits beside secondary buttons or segmented controls, and variant=\"ghost\" when it sits beside ghost buttons. If validation status is needed there, prefer statusVariant=\"tooltip\" so the toolbar height stays compact.",
      },
      {
        guidance: true,
        description: "Use presentation=\"adaptive\" when the multi-selector should become a bottom sheet on compact touch screens.",
      },
      {
        guidance: false,
        description: "Use for single-value selection; use Selector instead.",
      },
      {
        guidance: false,
        description: "Show more than ~20 options without enabling search.",
      },
      {
        guidance: false,
        description: "Wrap a disabled MultiSelector in Tooltip to explain why it is disabled. Use the disabledMessage prop, which attaches the reason to the trigger itself.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for accessibility.",
      required: true,
    },
    {
      name: "options",
      type: "ReadonlyArray<MultiSelectorOption>",
      description: "Array of items: strings, objects with value/label/icon/disabled, dividers, or sections. An option may carry `action`: one node — an IconButton, a Button, a menu trigger — the caller renders and names. Once any option does, each row pairs the option with its action: a press on the action fires it and never changes the selection.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "Currently selected values.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>, change: MultiSelectorChangeArg) => void",
      description: "Called when the selection changes. A creation (hasCreate) arrives with `{type: \"create\", query}` as the second argument and the query appended to value; the caller adds the matching option in that same update. Every other change passes no descriptor, so a one-argument handler keeps working.",
      required: true,
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when no value is selected.",
      default: "'Select...'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant for the selector.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "Visual trigger style. input is the bordered input treatment for forms; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default) for navs and toolbars; ghost is borderless and transparent, matching ghost buttons for toolbar usage.",
      default: "'input'",
    },
    {
      name: "triggerDisplay",
      type: "'count' | 'labels' | 'badges'",
      description: "How to display selected items in the trigger.",
      default: "'count'",
    },
    {
      name: "maxBadges",
      type: "number",
      description: "Maximum badges to show before \"+N\". Only for triggerDisplay=\"badges\".",
      default: "3",
    },
    {
      name: "hasSelectAll",
      type: "boolean",
      description: "Whether to show a select-all checkbox.",
    },
    {
      name: "selectAllLabel",
      type: "string",
      description: "Label for the select-all checkbox.",
      default: "'Select all'",
    },
    {
      name: "hasSearch",
      type: "boolean",
      description: "Whether to show a search input for filtering options. As the user types, the match count (or \"No results found\") is announced to screen readers via a polite live region. The search field has built-in affordances: a leading magnifier icon and, once a query is typed, a trailing clear (✕) button that resets the query and returns focus to the input.",
    },
    {
      name: "searchPlaceholder",
      type: "string",
      description: "Placeholder text for the search input.",
      default: "'Search...'",
    },
    {
      name: "emptyText",
      type: "string",
      description: "Content shown in the dropdown panel when there are no options to show, and announced when the panel opens. Not shown while isLoading.",
      default: "'No options'",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Content shown in the dropdown panel when a search query matches no options, and announced at the same time.",
      default: "'No results found'",
    },
    {
      name: "hasCreate",
      type: "boolean",
      description: "With hasSearch, offers a `Create \"<query>\"` row first in the list when the typed text equals no option label under the search’s case-insensitive matching. Picking it, or Enter with nothing highlighted, calls onChange with the query appended to value and a `{type: \"create\", query}` descriptor, then clears the search; the caller must add an option for the new value in that update. Nothing is offered while isLoading. Without hasSearch it warns in development and offers nothing.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the selector.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Makes the selector read-only: the selected values stay visible, focusable, and included in form submission. The selection surface, clear action, and disclosure indicator are removed. Unlike isDisabled, the control is not dimmed. isDisabled takes precedence when both are set.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the selector is disabled. With isDisabled, shows the reason as a tooltip, which stays focusable like every disabled selector; activation stays blocked. Use this instead of wrapping a disabled MultiSelector in Tooltip.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible.",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text displayed below the label.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Marks the field as optional.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Marks the field as required.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows a loading spinner in the trigger.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "Validation status with an optional message.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the bordered input and is only valid for the input variant; secondary and ghost selectors detach attached status messages by default. Use tooltip for compact toolbar controls.",
    },
    {
      name: "indicatorPosition",
      type: "'start' | 'end'",
      description: "Which edge of the option row carries the checkbox. end pushes it to the far edge of the row, including on the select-all row.",
      default: "'start'",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "How the option list is presented. adaptive uses a bottom sheet on compact touch screens and an anchored popover otherwise.",
      default: "'popover'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon displayed at the start of the selector trigger.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear button when values are selected.",
      default: "false",
    },
    {
      name: "isDefaultOpen",
      type: "boolean",
      description: "Whether the dropdown starts open on mount.",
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
