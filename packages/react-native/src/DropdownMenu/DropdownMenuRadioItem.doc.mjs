// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuRadioItem",
  displayName: "Dropdown Menu Radio Item",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "One option of a DropdownMenuRadioGroup.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "A disabled item stays in the accessibility tree as disabled, and the arrow keys and typeahead reach it so keyboard users find it.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
  ],
  examples: [
    {
      label: "An option in its group",
      code: `
import {DropdownMenuRadioGroup, DropdownMenuRadioItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Density"
>
  <DropdownMenuRadioGroup
    label="Density"
    value="option-1"
    onChange={setValue}
  >
    <DropdownMenuRadioItem
      value="option-1"
      label="Option 1"
    />
    <DropdownMenuRadioItem
      value="option-2"
      label="Option 2"
    />
  </DropdownMenuRadioGroup>
</MenuPreview>
`,
    },
    {
      label: "Icon and description",
      code: `
import {DropdownMenuRadioGroup, DropdownMenuRadioItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Density"
>
  <DropdownMenuRadioGroup
    label="Density"
    value="option-2"
    onChange={setValue}
  >
    <DropdownMenuRadioItem
      value="option-1"
      label="Compact"
      icon="viewColumns"
      description="Fits more rows"
    />
    <DropdownMenuRadioItem
      value="option-2"
      label="Option 2"
    />
  </DropdownMenuRadioGroup>
</MenuPreview>
`,
    },
  ],
};
