// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A searchable input for selecting a single item from a large or dynamic dataset. Results appear as the user types, with support for async data sources, debounced search, and custom item rendering. Use it when the option list is too large for a Selector dropdown.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- The selected item shows as the input’s text (editing it clears the selection); core shows a selected-value token.\n- renderItem and width are web-only: rows show the item label and auxiliaryData.description.\n- No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model); the touch keyboard props of TextInput are not offered.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the panel is drawn in place under the field and closes only on a pick, clearing or Android back.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide descriptive placeholder text that hints at what users can search for.",
      },
      {
        guidance: true,
        description: "Show suggestions on focus when users benefit from seeing popular or recent options before typing.",
      },
      {
        guidance: true,
        description: "Add a search delay for remote data sources to avoid excessive network requests.",
      },
      {
        guidance: true,
        description: "For a remote source, show the matches the page already has at once: call `context.update(local)` in `search`, pass `debounceMs={0}`, delay the server request in the source, and return the server answer with the shown rows first.",
      },
      {
        guidance: true,
        description: "Use inside InputGroup when the typeahead needs a single-line prefix or suffix addon.",
      },
      {
        guidance: false,
        description: "Use for short, static option lists; use Selector for better discoverability.",
      },
      {
        guidance: false,
        description: "Use for multi-selection; use Tokenizer instead.",
      },
      {
        guidance: false,
        description: "Place multiple Typeaheads adjacent to each other without clear labels differentiating them.",
      },
      {
        guidance: false,
        description: "Wrap a disabled Typeahead in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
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
      type: "SearchSource",
      description: "Data source providing search and bootstrap methods. `search(query, context)` may call `context.update(items)` to show matches it already has before it returns; the value it returns is the final list, and every list after the first for a query keeps the shown rows first and adds new rows after them.",
      required: true,
    },
    {
      name: "value",
      type: "TypeaheadValue",
      description: "Currently selected item, or null if nothing is selected.",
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
    },
    {
      name: "hasEntriesOnFocus",
      type: "boolean",
      description: "Show bootstrap results on focus before typing.",
      default: "false",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Show clear button to deselect the current value.",
      default: "true",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input. The field stays focusable: it is announced as disabled, is read-only, and opens and picks nothing.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip, and the reason describes the field (activation stays blocked). Use this instead of wrapping a disabled Typeahead in Tooltip, so the reason is attached to the field itself.",
    },
    {
      name: "maxMenuItems",
      type: "number",
      description: "Maximum number of dropdown items to display.",
      default: "10",
    },
    {
      name: "minQueryLength",
      type: "number",
      description: "Minimum query length before the search source is queried. Below it no search runs and the menu stays closed.",
      default: "1",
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
      name: "emptySearchText",
      type: "string",
      description: "Content shown when the query matched nothing. Takes a ReactNode, so the dead end can carry a link or a create row. Announced as the text it renders. null counts as not given, like undefined, and falls through to the default; pass an empty string to render nothing.",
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
      description: "Input and token size.",
      default: "'md'",
    },
    {
      name: "debounceMs",
      type: "number",
      description: "Debounce delay in ms before triggering search. Set to 0 for synchronous sources, and for a source that shows local matches through `context.update` and delays its own server request.",
      default: "150",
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
      name: "startIcon",
      type: "IconName",
      description: "SVG icon component displayed at the start of the input.",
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
