// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "OverflowList",
  displayName: "Overflow List",
  import: "@astryxdesign/react-native",
  category: "Table & List",
  keywords: [
    "overflow",
    "truncate",
    "collapse",
    "breadcrumb",
    "toolbar",
    "tag-list",
    "pill-list",
    "more",
    "clamp",
    "responsive",
  ],
  usage: {
    description: "A horizontal list that automatically hides items when they exceed the available width. Use OverflowList for breadcrumbs, toolbars, tag lists, or any row that needs to collapse gracefully at smaller sizes.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- overflowRenderer returns React Native content (a \"+N\" badge, a custom menu), drawn in place of the default indicator, a MoreMenu named \"<n> more\", and measured the same way; core’s returns web UI.\n- The indicator’s rows are built from each collapsed child’s label, icon, onClick, href and isDisabled props; a child without a string label is listed as \"1 more\".\n- Widths are read from an invisible copy of the items, so each item is rendered twice; until the first layout every item up to maxVisibleItems is shown.\n- maxRows assumes rows of equal height (as core does); items are not re-measured when only their height changes.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a meaningful overflowRenderer when the default indicator (a MoreMenu named \"<n> more\") does not fit: a \"+N\" badge or a custom menu.",
      },
      {
        guidance: true,
        description: "When the row already has its own menu, use onOverflowChange to feed the collapsed items into it instead of adding a second menu.",
      },
      {
        guidance: true,
        description: "Set minVisibleItems to keep key items visible, and maxVisibleItems to cap the row at a fixed count regardless of available width.",
      },
      {
        guidance: true,
        description: "Use maxRows to let items wrap onto a bounded number of rows (e.g. a two-row tag cloud) before collapsing the rest into the indicator.",
      },
      {
        guidance: false,
        description: "Use OverflowList for a vertical stack; horizontal multi-row wrap is supported via maxRows, but items still flow left-to-right, not top-to-bottom.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Items to render. Each child should be a single element.",
      required: true,
    },
    {
      name: "overflowRenderer",
      type: "OverflowRenderer",
      description: "Render function for the overflow indicator. Receives the list of hidden items (each with child and index). Only called when items are overflowing.",
    },
    {
      name: "onOverflowChange",
      type: "(overflowItems: ReadonlyArray<OverflowItem>) => void",
      description: "Called whenever the collapsed set changes: with the collapsed items once something collapses, and with an empty array once the row widens back out. Membership and order changes report even when the count stays the same; unrelated re-renders and callback identity changes do not. Silent while nothing overflows, including on mount. Use stable React keys for dynamic items.",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Gap between items as a spacing token step (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10).",
      default: "2",
    },
    {
      name: "minVisibleItems",
      type: "number",
      description: "Minimum number of items to always show, even when overflowing.",
      default: "0",
    },
    {
      name: "maxVisibleItems",
      type: "number",
      description: "Maximum number of items to ever show, even when they all fit. The ceiling partner to minVisibleItems; extra items collapse into the overflow indicator. If less than minVisibleItems, the floor wins.",
    },
    {
      name: "maxRows",
      type: "number",
      description: "Wrap items across up to this many rows before collapsing the rest into the overflow indicator. A number, not a boolean. Leave undefined (or set 1) for single-line behavior. Assumes uniform row height.",
    },
    {
      name: "collapseFrom",
      type: "'start' | 'end'",
      description: "Which end to collapse items from when overflow occurs.",
      default: "'end'",
    },
    {
      name: "behavior",
      type: "'observeSelf' | 'observeParent'",
      description: "Controls which element is measured for available width. 'observeSelf' uses the container's own width. 'observeParent' observes the parent element, useful when the list should stay content-sized while still detecting available space.",
      default: "'observeSelf'",
    },
  ],
  examples: [
    {
      label: "At least two, at most four visible",
      code: `
import {OverflowList, Token} from '@astryxdesign/react-native';

<OverflowList
  minVisibleItems={2}
  maxVisibleItems={4}
  gap={1}
>
  <Token label="iOS" />
  <Token label="Android" />
  <Token label="Web" />
  {/* …and 4 more Token like these */}
</OverflowList>
`,
    },
    {
      label: "Wrap across two rows before collapsing",
      code: `
import {Button, OverflowList} from '@astryxdesign/react-native';

<OverflowList
  maxRows={2}
>
  <Button label="Overview" variant="secondary" />
  <Button label="Activity" variant="secondary" />
  <Button label="Settings" variant="secondary" />
  {/* …and 4 more Button like these */}
</OverflowList>
`,
    },
  ],
};
