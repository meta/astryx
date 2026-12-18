// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuRadioGroup",
  displayName: "Dropdown Menu Radio Group",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "Use DropdownMenuRadioGroup inside compound-mode DropdownMenu when several commands represent one mutually exclusive choice. Keep value in caller state, provide a concise accessible label, and render each choice as DropdownMenuRadioItem.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- value cannot be undefined (the portable contract keeps string): pass \"\" (or a value no row has) for nothing selected yet.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep value controlled and update it from onChange so checked state follows caller data.",
      },
      {
        guidance: true,
        description: "Provide a concise label even when visible text already names the group; label remains required.",
      },
      {
        guidance: true,
        description: "Set hasCloseOnSelect=false only when the menu must stay open to show another selection or an in-place result.",
      },
      {
        guidance: false,
        description: "Place buttons, links, checkboxes, or arbitrary menu rows inside the radio group.",
      },
      {
        guidance: false,
        description: "Add your own focus handling; DropdownMenu owns opening, closing and focus.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "The currently selected value in the group. Pass undefined when nothing is selected yet.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the selected value changes.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible name for the group, applied as the accessibility label so screen readers announce the radios as a named set, e.g. \"Sort by\". Required even when aria-labelledby (via base props) points to visible text; that visible reference becomes the computed name while label remains the fallback.",
      required: true,
    },
    {
      name: "hasCloseOnSelect",
      type: "boolean",
      description: "Whether selecting a value closes the menu. Radio items default to closing on selection (a single-choice commit).",
      default: "true",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "The DropdownMenuRadioItems that make up the group.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Single choice",
      code: `
import {DropdownMenuRadioGroup, DropdownMenuRadioItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Sort"
>
  <DropdownMenuRadioGroup
    label="Sort by"
    value="newest"
    onChange={setValue}
  >
    <DropdownMenuRadioItem value="newest" label="Newest" />
    <DropdownMenuRadioItem value="oldest" label="Oldest" />
  </DropdownMenuRadioGroup>
</MenuPreview>
`,
    },
  ],
};
