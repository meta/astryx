// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TabList",
  displayName: "Tab List",
  import: "@astryxdesign/react-native",
  group: "Tabs",
  category: "Navigation",
  keywords: [
    "tabs",
    "tabbar",
    "tabstrip",
    "navigation",
    "tabpanel",
    "tabgroup",
    "segmented",
    "navtabs",
    "tab",
  ],
  usage: {
    description: "TabList provides tab-style navigation for organizing content into categorized sections. Use it to let users switch between related views without leaving the page. A strip narrower than its tabs scrolls horizontally and keeps the selected tab in view.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- role is web-only: the strip is always a tab list of tabs with their selected state (React Native has no nav landmark or aria-current, and no aria-controls for panelId).\n- React Native 0.88 gives the tab and tablist roles no iOS trait, and the tab-bar trait on the row makes UIKit treat its tabs unevenly (the selected one a tab button, the others plain buttons), so on iOS every tab is a button with the selected state and VoiceOver does not say “tab”. React Native gives a plain view no collection position, so the place (“2 of 3”) is words in the value on both platforms; tabs passed inside a fragment count as one item and get no place. Not heard on a device.\n- A scrolling strip draws no edge fades or arrow buttons (core shows fades, and arrows for pointers that hover); it shows no scroll indicator.\n- overflow=\"auto\" keeps a fill strip to its width (tabs share it equally, labels truncate) instead of scrolling it.\n- The underline and scroll-into-view use the row’s onLayout geometry; right-to-left placement follows the measured row width and was not checked on a device.\n- No arrow-key roving focus between tabs (hardware keyboards).",
    bestPractices: [
      {
        guidance: true,
        description: "Keep tab labels short and descriptive so users can quickly scan available sections.",
      },
      {
        guidance: true,
        description: "Leave overflow handling on: a strip narrower than its tabs scrolls, and the selected tab is kept in view. Use TabMenu when you want a curated group of extra options rather than a scrolling strip.",
      },
      {
        guidance: true,
        description: "When using hasDivider with action buttons alongside tabs, match the Button size to the TabList size (both md, both sm); the divided tab strip reserves space so tabs and same-size buttons align to a shared baseline above the rail.",
      },
      {
        guidance: true,
        description: "Switch views with value and onChange: core’s panel tabs (TabList’s `role` with each tab’s `panelId`) are web-only.",
      },
      {
        guidance: true,
        description: "Set isFullBleed to stretch a tab bar inside a padded LayoutHeader, Card, or Section to the container's inline content edges, instead of reaching for negative margins.",
      },
      {
        guidance: false,
        description: "Use tabs for sequential steps or workflows; use a stepper or wizard pattern instead.",
      },
      {
        guidance: false,
        description: "Place more than 6–8 visible tabs before the overflow menu; prioritize the most important categories.",
      },
      {
        guidance: false,
        description: "Confuse TabList with SegmentedControl or ToggleButton. TabList is for navigation between views. SegmentedControl and ToggleButton are input controls: SegmentedControl always has exactly one selected option, while ToggleButton can be toggled on or off.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "The currently selected tab value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when a tab is selected.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant applied to all child tabs.",
      default: "'md'",
    },
    {
      name: "layout",
      type: "'hug' | 'fill'",
      description: "Layout mode for tab sizing. 'hug': each tab hugs its content width. 'fill': tabs stretch equally to fill the container width.",
      default: "'hug'",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Whether to show a bottom border divider under the tab list.",
      default: "false",
    },
    {
      name: "isFullBleed",
      type: "boolean",
      description: "Makes the tab strip escape its parent's container padding, extending to the container's content edges (cancels the nearest padded Layout container’s padding). The inner strip pads back by the portion of the container inset that is not already supplied by the first or last tab, keeping edge labels aligned while a hasDivider underline spans the full content width. Matches Divider's isFullBleed: inline (start/end) edges only; block-edge docking stays with the surrounding layout.",
      default: "false",
    },
    {
      name: "overflow",
      type: "'auto' | 'scroll' | 'visible' | 'menu'",
      description: "What happens when the tabs are wider than the strip. 'auto' lets the component choose, which today always scrolls. 'scroll' scrolls the tabs horizontally. 'visible' turns overflow handling off and lets the tabs spill out of the strip. The selected tab is always scrolled back into view.",
      default: "'auto'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Tab and TabMenu items to render inside the strip.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Tabs",
      code: `
import {Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList value="tab-1" onChange={setValue}>
    <Tab value="tab-1" label="Overview" />
    <Tab value="tab-2" label="Activity" />
    <Tab value="tab-3" label="Settings" />
  </TabList>
</VStack>
`,
    },
    {
      label: "A bottom tab bar",
      code: `
import {Icon, Tab, TabList} from '@astryxdesign/react-native';

<TabList
  layout="fill"
  value="browse"
  onChange={setValue}
>
  <Tab
    value="browse"
    label="Browse"
    icon={<Icon icon="viewColumns" />}
  />
  <Tab
    value="search"
    label="Search"
    icon={<Icon icon="search" />}
  />
  <Tab
    value="profile"
    label="Profile"
    icon={<Icon icon="person" />}
  />
</TabList>
`,
    },
    {
      label: "More tabs than fit",
      code: `
import {Tab, TabList, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList value="Billing" hasDivider onChange={setValue}>
    <Tab value="Overview" label="Overview" />
    <Tab value="Activity" label="Activity" />
    <Tab value="Members" label="Members" />
    {/* …and 4 more Tab like these */}
  </TabList>
</VStack>
`,
    },
    {
      label: "With a tab menu",
      code: `
import {Tab, TabList, TabMenu, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <TabList value="home" hasDivider onChange={setValue}>
    <Tab value="home" label="Home" />
    <Tab value="feed" label="Feed" />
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
  ],
};
