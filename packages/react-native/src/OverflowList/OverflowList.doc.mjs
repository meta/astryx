// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A row that shows as many items as fit and collapses the rest into a \"more\" menu.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- overflowRenderer returns React Native content (a \"+N\" badge, a custom menu), drawn in place of the default indicator, a MoreMenu named \"<n> more\", and measured the same way; core’s returns web UI.\n- The indicator’s rows are built from each collapsed child’s label, icon, onClick, href and isDisabled props; a child without a string label is listed as \"1 more\".\n- Widths are read from an invisible copy of the items, so each item is rendered twice; until the first layout every item up to maxVisibleItems is shown.\n- maxRows assumes rows of equal height (as core does); items are not re-measured when only their height changes.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a meaningful overflowRenderer when the default indicator (a MoreMenu named \"<n> more\") does not fit: a \"+N\" badge or a custom menu.",
      },
      {
        guidance: true,
        description: "When the row already has its own menu, use onOverflowChange to feed the collapsed items into it instead of adding a second menu.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "overflowRenderer",
      type: "OverflowRenderer",
      description: "overflowRenderer.",
    },
    {
      name: "onOverflowChange",
      type: "(overflowItems: ReadonlyArray<OverflowItem>) => void",
      description: "onOverflowChange.",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "gap.",
      default: "2",
    },
    {
      name: "minVisibleItems",
      type: "number",
      description: "minVisibleItems.",
      default: "0",
    },
    {
      name: "maxVisibleItems",
      type: "number",
      description: "maxVisibleItems.",
    },
    {
      name: "maxRows",
      type: "number",
      description: "maxRows.",
    },
    {
      name: "collapseFrom",
      type: "'start' | 'end'",
      description: "collapseFrom.",
      default: "'end'",
    },
    {
      name: "behavior",
      type: "'observeSelf' | 'observeParent'",
      description: "behavior.",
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
