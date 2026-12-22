// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Typeahead",
  displayName: "Typeahead",
  import: "@astryxdesign/react-native",
  group: "Typeahead",
  category: "Form Controls",
  keywords: [
    "typeahead",
    "autocomplete",
    "combobox",
    "searchbox",
    "autosuggest",
    "select",
    "dropdown",
    "lookup",
    "searchable",
    "suggestion",
    "picker",
  ],
  usage: {
    description: "A search field for picking one item from a large or remote list.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- The selected item shows as the input’s text (editing it clears the selection); core shows a selected-value token.\n- renderItem and width are web-only: rows show the item label and auxiliaryData.description.\n- No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model); the touch keyboard props of TextInput are not offered.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the panel is drawn in place under the field and closes only on a pick, clearing or Android back.",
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
    },
    {
      name: "hasEntriesOnFocus",
      type: "boolean",
      description: "hasEntriesOnFocus.",
      default: "false",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "hasClear.",
      default: "true",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "The field stays focusable: it is announced as disabled, is read-only, and opens and picks nothing.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip, and the reason describes the field (activation stays blocked).",
    },
    {
      name: "maxMenuItems",
      type: "number",
      description: "maxMenuItems.",
      default: "10",
    },
    {
      name: "minQueryLength",
      type: "number",
      description: "minQueryLength.",
      default: "1",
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
      name: "startIcon",
      type: "IconName",
      description: "Icon name drawn at the start of the input.",
    },
  ],
  examples: [
    {
      label: "Entries on focus",
      code: `
import {Typeahead, VStack} from '@astryxdesign/react-native';

// ResultsPreview is the doc site’s drawing of the open results panel; in an app it floats under the field while it is open.
<VStack>
  <Typeahead
    label="Owner"
    searchSource={{search, bootstrap}}
    value={null}
    placeholder="Search people"
    hasEntriesOnFocus
    debounceMs={0}
    onChange={setValue}
  />
  <ResultsPreview
    label="Owner"
    items={[
      {
        id: "ada",
        label: "Ada Lovelace",
        auxiliaryData: {group: "Engineering", description: "Analyst"},
      },
      {
        id: "alan",
        label: "Alan Turing",
        auxiliaryData: {group: "Engineering", description: "Cryptanalyst"},
      },
      {
        id: "grace",
        label: "Grace Hopper",
        auxiliaryData: {
          group: "Engineering",
          description: "Compiler pioneer",
        },
      },
    ]}
    value={null}
    onPick={setValue}
  />
</VStack>
`,
    },
    {
      label: "Sizes",
      code: `
import {Typeahead, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Typeahead
    searchSource={{search, bootstrap}}
    value={null}
    onChange={setValue}
    debounceMs={0}
    size="sm"
    label="Small"
  />
  <Typeahead
    searchSource={{search, bootstrap}}
    value={null}
    onChange={setValue}
    debounceMs={0}
    size="md"
    label="Medium"
  />
  <Typeahead
    searchSource={{search, bootstrap}}
    value={null}
    onChange={setValue}
    debounceMs={0}
    size="lg"
    label="Large"
  />
</VStack>
`,
    },
    {
      label: "In a bottom sheet",
      code: `
import {BottomSheet, Button, Typeahead} from '@astryxdesign/react-native';

<>
  <Button
    label="Assign owner"
    onClick={handleClick}
  />
  <BottomSheet
    isOpen={false}
    onOpenChange={setIsOpen}
    label="Assign owner"
  >
    <Typeahead
      label="Owner"
      searchSource={{search, bootstrap}}
      value={null}
      placeholder="Search people"
      hasEntriesOnFocus
      debounceMs={0}
      onChange={setValue}
    />
  </BottomSheet>
</>
`,
    },
  ],
};
