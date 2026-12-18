// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Tab",
  displayName: "Tab",
  import: "@astryxdesign/react-native",
  group: "Tabs",
  category: "Navigation",
  usage: {
    description: "Individual tab item that renders as a button or an anchor link, with selected-state styling and optional icons.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "Unique value for this tab, matched against TabListContext.value.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for this tab. Used as visible text by default, or as the accessibility label when isLabelHidden is true.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether the label is visually hidden. When true, only the icon and endContent are displayed, and label is used as the accessibility label for accessibility.",
      default: "false",
    },
    {
      name: "href",
      type: "string",
      description: "URL to navigate to; when provided, the tab renders as an anchor element. Ignored in a TabList given an explicit role=\"tablist\".",
    },
    {
      name: "icon",
      type: "React.ReactNode",
      description: "Icon element shown when the tab is not selected.",
    },
    {
      name: "selectedIcon",
      type: "React.ReactNode",
      description: "Icon element shown when the tab is selected; falls back to icon if not provided.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered after the label, such as a badge count or status dot. The tab is one button, so endContent holds only non-interactive content: no button, link, InfoTip, or other focusable control. To explain a tab, anchor a Tooltip on the Tab through its ref, render it after the TabList, and put a decorative info Icon here.",
    },
  ],
  examples: [
    {
      label: "A tab in its strip",
      code: `
import {Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="tab-1"
    onChange={setValue}
    hasDivider={false}
  >
    <Tab value="tab-1" label="Tab" />
    <Tab value="tab-2" label="Other" />
  </TabList>
</VStack>
`,
    },
    {
      label: "Icon, selected icon and end content",
      code: `
import {Badge, Icon, Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="inbox"
    onChange={setValue}
    hasDivider
  >
    <Tab
      value="inbox"
      label="Inbox"
      icon={<Icon icon="check" />}
      selectedIcon={<Icon icon="checkDouble" />}
      endContent={<Badge label="3" />}
    />
    <Tab
      value="archive"
      label="Archive"
      icon={<Icon icon="check" />}
      selectedIcon={<Icon icon="checkDouble" />}
    />
  </TabList>
</VStack>
`,
    },
    {
      label: "Icon-only tabs",
      code: `
import {Icon, Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="search"
    onChange={setValue}
    hasDivider={false}
  >
    <Tab
      value="search"
      label="Search"
      isLabelHidden
      icon={<Icon icon="search" />}
    />
    <Tab
      value="calendar"
      label="Calendar"
      isLabelHidden
      icon={<Icon icon="calendar" />}
    />
    <Tab
      value="clock"
      label="Recent"
      isLabelHidden
      icon={<Icon icon="clock" />}
    />
  </TabList>
</VStack>
`,
    },
    {
      label: "A link tab",
      code: `
import {Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList
    value="home"
    onChange={setValue}
    hasDivider={false}
  >
    <Tab value="home" label="Home" />
    <Tab
      value="docs"
      label="Docs"
      href="https://example.com/docs"
    />
  </TabList>
</VStack>
`,
    },
  ],
};
