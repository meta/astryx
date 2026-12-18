// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavMenu",
  displayName: "Top Nav Menu",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Navigation item that displays a popover menu, opened by a press, with rich items containing an icon, title, and optional description.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Opens on a press: touch screens send no hover. Hover opening (delay / hideDelay) follows React Native pointer events and was not observed on a device; it does nothing on a compact window, where the menu is a bottom sheet.\n- No controlled open prop (core has none): the doc site cannot show the menu open without a press, so there is no open state.\n- Item shape reduced from the doc (title, description, icon, href): core’s TopNavMenuItemData source is not vendored, so other item fields are not offered.\n- The menu is DropdownMenu’s and shares its gaps (press-drag-release, hardware-keyboard navigation and typeahead, light dismiss needs a LayerProvider).",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Visible label for the trigger button.",
      required: true,
    },
    {
      name: "items",
      type: "ReadonlyArray<TopNavMenuItemData>",
      description: "Menu items to display in the hover popover. Item href values follow the shared navigation rule described on Link; rejected destinations remain visible without navigation. Picking an item with the keyboard, a finger or a pen closes the menu and returns focus to the trigger (a mouse pick leaves it open); set the item's `hasCloseOnSelect` to false to keep the menu open for an action that reports its result on the item.",
      required: true,
    },
    {
      name: "delay",
      type: "number",
      description: "Delay in milliseconds before showing the menu on hover.",
      default: "150",
    },
    {
      name: "hideDelay",
      type: "number",
      description: "Delay in milliseconds before hiding the menu after the mouse leaves.",
      default: "200",
    },
  ],
  examples: [
    {
      label: "Beside bar items, with icons",
      code: `
import {TopNavItem, TopNavMenu} from '@astryxdesign/react-native';

<>
  <TopNavItem
    label="Overview"
    href="https://example.com"
    isSelected
  />
  <TopNavMenu
    label="Resources"
    items={[
      {
        title: "Documentation",
        description: "Guides and references",
        icon: "info",
        href: "https://example.com/docs",
      },
      {
        title: "Status",
        description: "Service health",
        icon: "success",
        href: "https://example.com/status",
      },
      {
        title: "Changelog",
        icon: "clock",
        href: "https://example.com/changes",
      },
    ]}
  />
</>
`,
    },
    {
      label: "Longer open and close delays",
      code: `
import {TopNavMenu} from '@astryxdesign/react-native';

<TopNavMenu
  label="Teams"
  items={[
    {title: "Design"},
    {title: "Engineering"},
    {title: "Research"},
  ]}
  delay={400}
  hideDelay={600}
/>
`,
    },
  ],
};
