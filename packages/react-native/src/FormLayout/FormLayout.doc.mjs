// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FormLayout",
  displayName: "Form Layout",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "formlayout",
    "form",
    "fieldset",
    "formgroup",
    "formcontainer",
    "fields",
    "vertical",
    "horizontal",
  ],
  usage: {
    description: "Keep state and submission in your screen.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- horizontal-labels: each library field draws its label in a column a third of its row wide beside the control (core aligns every label in one CSS grid column sized to the longest label); it collapses to labels on top under the large-text setting and on windows 480 dp wide or narrower. Switch keeps its own label beside the switch.",
    bestPractices: [
      {
        guidance: false,
        description: "It's just layout; keep state and submission in your screen.",
      },
      {
        guidance: false,
        description: "It needs to be the outermost container.",
      },
    ],
  },
  props: [
    {
      name: "direction",
      type: "'vertical' | 'horizontal' | 'horizontal-labels'",
      description: "Vertical stacks top-to-bottom, horizontal uses one fractional grid track per field in logical inline order, and horizontal-labels puts labels beside inputs on the inline-start side (collapsing to vertical when the viewport is <=480 dp).",
      default: "'vertical'",
    },
    {
      name: "defaultOptionality",
      type: "'optional' | 'required'",
      description: "Under \"required\" the unmarked fields are also announced as required, so screen readers match the visual default.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Stacked fields",
      code: `
import {FormLayout, Heading, VStack} from '@astryxdesign/react-native';

// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.
<VStack
  padding={4}
  gap={4}
>
  <Heading level={3}>Shipping address</Heading>
  <FormLayout>
    <FieldSample label="Name" isRequired />
    <FieldSample label="Street" />
    <FieldSample label="Unit" isOptional />
  </FormLayout>
</VStack>
`,
    },
    {
      label: "Paired fields in a nested horizontal layout",
      code: `
import {FormLayout, VStack} from '@astryxdesign/react-native';

// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.
<VStack
  padding={4}
>
  <FormLayout direction="vertical">
    <FieldSample label="Street" />
    <FormLayout direction="horizontal">
      <FieldSample label="City" />
      <FieldSample label="State" />
      <FieldSample label="ZIP" />
    </FormLayout>
  </FormLayout>
</VStack>
`,
    },
    {
      label: "Labels beside inputs on wide windows",
      code: `
import {FormLayout, VStack} from '@astryxdesign/react-native';

// FieldSample is the doc site’s stand-in field that reads FormLayout’s settings the way a Field does, not a library component.
<VStack
  padding={4}
>
  <FormLayout
    direction="horizontal-labels"
    defaultOptionality="optional"
  >
    <FieldSample label="Display name" isRequired />
    <FieldSample label="Website" />
    <FieldSample label="Location" />
  </FormLayout>
</VStack>
`,
    },
  ],
};
