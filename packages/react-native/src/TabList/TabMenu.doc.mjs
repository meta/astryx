// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TabMenu",
  displayName: "Tab Menu",
  import: "@astryxdesign/react-native",
  group: "Tabs",
  category: "Navigation",
  usage: {
    description: "Overflow menu trigger that opens a dropdown of additional tab options, showing the selected option's label as the trigger text.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- TabMenuOption carries value and label only (the fields core’s doc shows).\n- The label heading is the menu’s name and the bottom sheet’s title; the anchored menu draws no visible heading divider.\n- No controlled open prop (core has none): the doc site cannot show it open without a press, so there is no open state.\n- The menu is DropdownMenu’s and shares its gaps (press-drag-release, keyboard navigation, light dismiss needs a LayerProvider).",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label for the trigger button (shown when no option is selected) and the dropdown heading divider.",
      required: true,
    },
    {
      name: "options",
      type: "ReadonlyArray<TabMenuOption>",
      description: "Array of menu options rendered in the dropdown.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Overflow tab options",
      code: `
import {Tab, TabList, TabMenu, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="overview"
    onChange={setValue}
    hasDivider={false}
  >
    <Tab value="overview" label="Overview" />
    <TabMenu
      label="More"
      options={[
        {value: "settings", label: "Settings"},
        {value: "integrations", label: "Integrations"},
        {value: "billing", label: "Billing"},
      ]}
    />
  </TabList>
</VStack>
`,
    },
    {
      label: "An option selected",
      code: `
import {Tab, TabList, TabMenu, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="billing"
    onChange={setValue}
    hasDivider
  >
    <Tab value="overview" label="Overview" />
    <TabMenu
      label="More"
      options={[
        {value: "settings", label: "Settings"},
        {value: "billing", label: "Billing"},
      ]}
    />
  </TabList>
</VStack>
`,
    },
  ],
};
