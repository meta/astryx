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
    description: "A layout container that arranges form fields with consistent spacing and direction. FormLayout handles where fields go, not state or submission. Keep state and submission in your screen. Supports vertical (default), horizontal, and horizontal-labels directions, and can be nested to mix them.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- horizontal-labels: each library field draws its label in a column a third of its row wide beside the control (core aligns every label in one CSS grid column sized to the longest label); it collapses to labels on top under the large-text setting and on windows 480 dp wide or narrower. Switch keeps its own label beside the switch.",
    bestPractices: [
      {
        guidance: true,
        description: "Stack fields vertically for most forms. It's the easiest to scan top to bottom.",
      },
      {
        guidance: true,
        description: "Nest a horizontal FormLayout inside a vertical one when fields naturally pair up, like First Name + Last Name or City + State + ZIP.",
      },
      {
        guidance: true,
        description: "Use horizontal-labels for settings pages where labels sit beside their inputs.",
      },
      {
        guidance: false,
        description: "Use FormLayout for form state or submission. It's just layout; keep state and submission in your screen.",
      },
      {
        guidance: false,
        description: "Put unrelated fields side by side in a horizontal layout. Save it for fields that belong together.",
      },
      {
        guidance: false,
        description: "Nest horizontal-labels inside another FormLayout. It needs to be the outermost container.",
      },
    ],
  },
  props: [
    {
      name: "direction",
      type: "'vertical' | 'horizontal' | 'horizontal-labels'",
      description: "Controls field arrangement. Vertical stacks top-to-bottom, horizontal uses one fractional grid track per field in logical inline order, and horizontal-labels uses CSS Grid with labels beside inputs on the inline-start side (collapsing to vertical when the viewport is <=480 dp).",
      default: "'vertical'",
    },
    {
      name: "defaultOptionality",
      type: "'optional' | 'required'",
      description: "The state the form treats as its default, so only the exception shows an optional/required indicator. With \"optional\", only fields marked isRequired show an indicator; with \"required\", only fields marked isOptional do. A field that restates the default shows nothing. Under \"required\" the unmarked fields also expose aria-required so screen readers match the visual default; aria-required only, never the native required attribute. CheckboxInput, Switch and CheckboxList are the exception: an unchecked box, an off switch or an empty group is an answer, so they take no required state from the default. A CheckboxInput or Switch is required only through its own isRequired. Leave unset for today's per-field behavior.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Form fields to arrange. Accepts Astryx inputs (TextInput, Selector, etc.) and Field-wrapped custom controls.",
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
