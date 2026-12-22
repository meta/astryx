// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NavHeadingMenuItem",
  displayName: "Nav Heading Menu Item",
  import: "@astryxdesign/react-native",
  group: "NavMenu",
  usage: {
    description: "One action or destination row of a NavHeadingMenu (core NavHeadingMenuItem).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- label and description are words: core also accepts other content (drawn as given); the hand-written contract narrows them.\n- icon takes a shared icon name, not a free-form node or icon component.",
  },
  props: [
    {
      name: "icon",
      type: "IconName",
      description: "Icon to display before the label.",
    },
    {
      name: "label",
      type: "string",
      description: "Primary label text.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "href",
      type: "string",
      description: "URL to navigate to. The row then opens it through the app's link opener.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback when the item is selected.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the item is disabled.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Destination row",
      code: `
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Products"
>
  <NavHeadingMenu>
    <NavHeadingMenuItem
      label="Dashboard"
      href="https://example.com/dashboard"
    />
  </NavHeadingMenu>
</MenuPreview>
`,
    },
    {
      label: "With an icon and a description",
      code: `
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Products"
>
  <NavHeadingMenu>
    <NavHeadingMenuItem
      label="Acme Docs"
      description="Guides and references"
      icon="info"
      onClick={handleClick}
    />
  </NavHeadingMenu>
</MenuPreview>
`,
    },
  ],
};
