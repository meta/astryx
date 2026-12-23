// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "One input with prefix/suffix addons in a single bordered unit.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- TextInput, NumberInput, TimeInput, DateInput, DateRangeInput, Typeahead, Selector, MultiSelector and ComplexSelector join the group. The selectors and DateRangeInput report focus while their picker is open (their trigger takes no keyboard focus of its own), so the ring follows the open picker, not a keyboard focus on the trigger.",
    bestPractices: [],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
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
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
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
