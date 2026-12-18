// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "DropdownMenuRadioItem",
  displayName: "Dropdown Menu Radio Item",
  import: "@astryxdesign/react-native",
  group: "DropdownMenu",
  category: "Action",
  usage: {
    description: "A single option in a DropdownMenuRadioGroup. Must be used inside a DropdownMenuRadioGroup.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "The value this item represents within its group. The group's value matches against this to determine the checked state.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Primary label text identifying the option.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon to display before the label. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether this individual radio item is disabled. A disabled item stays in the accessibility tree as disabled, and the arrow keys and typeahead reach it so keyboard users find it. The pointer highlight skips it, and selection is blocked.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content to render after the label and description, such as a badge or metadata.",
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
