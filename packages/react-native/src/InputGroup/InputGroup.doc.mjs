// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InputGroup",
  displayName: "Input Group",
  import: "@astryxdesign/react-native",
  group: "Field",
  category: "Form Controls",
  keywords: [
    "inputgroup",
    "addon",
    "prefix",
    "suffix",
    "connected",
    "grouped",
    "input",
  ],
  usage: {
    description: "InputGroup connects an input with prefix/suffix addons in a single visual unit. Use it for URL fields, currency inputs, search fields with action buttons, or any input that needs contextual decorations.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- TextInput, NumberInput, TimeInput, DateInput, DateRangeInput, Typeahead, Selector, MultiSelector and ComplexSelector join the group. The selectors and DateRangeInput report focus while their picker is open (their trigger takes no keyboard focus of its own), so the ring follows the open picker, not a keyboard focus on the trigger.",
    bestPractices: [
      {
        guidance: true,
        description: "Use text addons to show units, prefixes, or suffixes that clarify the input format (e.g., \"$\", \"kg\", \"https://\").",
      },
      {
        guidance: true,
        description: "Use InputGroupText for static prefixes/suffixes like \"$\", \"kg\", or \"https://\".",
      },
      {
        guidance: true,
        description: "Use Button for an action attached to the input; InputGroup connects its corners automatically.",
      },
      {
        guidance: true,
        description: "Use InputGroup with compatible single-line inputs: TextInput, NumberInput, TimeInput, DateInput, Typeahead, Tokenizer, Selector, and MultiSelector.",
      },
      {
        guidance: true,
        description: "Keep each inner input's label specific; grouped inputs automatically combine the group label with their own label and inherit the group description/status context.",
      },
      {
        guidance: true,
        description: "Keep multi-value controls (Tokenizer, MultiSelector) short inside a group — the group is a fixed-height single-line surface, so cap or summarize selections instead of letting them fill the row.",
      },
      {
        guidance: false,
        description: "Don't put multiple text inputs in one group; use separate fields instead.",
      },
      {
        guidance: false,
        description: "Don't use InputGroup for unrelated inputs; it's for a single input with decorations.",
      },
      {
        guidance: false,
        description: "Don't use InputGroup with TextArea, Slider, Switch, CheckboxInput, or RadioList.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "InputGroupText, Button addons, and compatible input children: TextInput, NumberInput, TimeInput, DateInput, Typeahead, Tokenizer, Selector, or MultiSelector.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the group.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text between label and input group.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disable the entire group.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Show the \"Optional\" indicator after the label.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Mark the field as required.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Default size for inputs in the group.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Validation status. Its message shows below the group. The group border does not change.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text at the end of the label.",
    },
  ],
  examples: [
    {
      label: "URL with a prefix",
      code: `
import {InputGroup, InputGroupText, TextInput} from '@astryxdesign/react-native';

<InputGroup
  label="Website"
>
  <InputGroupText>https://</InputGroupText>
  <TextInput
    label="Address"
    value="example.com"
    onChange={setValue}
  />
</InputGroup>
`,
    },
    {
      label: "Currency with prefix and suffix",
      code: `
import {InputGroup, InputGroupText, NumberInput} from '@astryxdesign/react-native';

<InputGroup
  label="Price"
>
  <InputGroupText>$</InputGroupText>
  <NumberInput
    label="Amount"
    value={25}
    onChange={setValue}
    min={0}
    step={0.5}
  />
  <InputGroupText>USD</InputGroupText>
</InputGroup>
`,
    },
    {
      label: "Search with an action button",
      code: `
import {Button, InputGroup, TextInput} from '@astryxdesign/react-native';

<InputGroup
  label="Search projects"
  isLabelHidden
>
  <TextInput
    label="Query"
    value=""
    onChange={setValue}
    placeholder="Find a project"
    startIcon="search"
  />
  <Button label="Go" variant="primary" onClick={handleClick} />
</InputGroup>
`,
    },
  ],
};
