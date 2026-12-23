// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Grid",
  displayName: "Grid",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "grid",
    "columns",
    "responsive",
    "auto-fill",
    "auto-fit",
    "masonry",
    "tiles",
    "row",
    "col",
    "simplegrid",
    "responsive grid",
    "card grid",
  ],
  usage: {
    description: "Children in rows of equal columns with token gaps.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Responsive columns ({minWidth, max, repeat}) are the component's own GridColumns type: the portable contract keeps only the numeric arm (exactly N equal tracks), and Grid also takes core's object, reflowing by its measured width.\n- A child's minimum content does not widen its track (core's 1fr tracks can grow to fit); a cell is exactly its share of the width and its content wraps or overflows inside it.\n- align='stretch' (and unset) stretches each cell to the row height, but only a GridSpan grows with it; any other child keeps its own height, because a parent cannot size its child without cloning.\n- No two-dimensional placement: a GridSpan with rows grows to that many row tracks (with rowHeight) but the items after it do not flow into the space beside it in later rows.",
    bestPractices: [
      {
        guidance: true,
        description: "Pair `minWidth` with `max` to cap the count on wide screens; one column always takes the container's width, with or without `max`.",
      },
      {
        guidance: false,
        description: "Hand-build rows and columns; Grid handles spacing for you.",
      },
      {
        guidance: true,
        description: "Set the column count with the columns prop (core’s xstyle track overrides are web-only).",
      },
    ],
  },
  props: [
    {
      name: "columns",
      type: "number | GridColumns",
      description: "A number creates exactly N equal-width columns at every width and never reflows (e.g. `columns={3}`). Use an object for responsive columns: `minWidth` sets the minimum column width in dp, `repeat` controls track behavior (`\"fill\"` preserves empty tracks for consistent widths, `\"fit\"` collapses empty tracks so items stretch; defaults to `\"fill\"`), and `max` caps the maximum number of columns.",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "gap.",
    },
    {
      name: "rowGap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "rowGap.",
    },
    {
      name: "columnGap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "columnGap.",
    },
    {
      name: "rowHeight",
      type: "number",
      description: "Height of each implicit row track in dp.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Unset stretches each cell to the row height.",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end' | 'stretch'",
      description: "Unset stretches items across their track.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Three columns",
      code: `
import {Grid} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Grid
  columns={3}
  gap={2}
>
  <SampleTile label="1" />
  <SampleTile label="2" isTall />
  <SampleTile label="3" />
  <SampleTile label="4" />
  <SampleTile label="5" isTall />
</Grid>
`,
    },
    {
      label: "Fixed seven-day row",
      code: `
import {Grid} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Grid
  columns={7}
  gap={1}
  justify="center"
>
  <SampleTile label="S" />
  <SampleTile label="M" />
  <SampleTile label="T" />
  {/* …and 4 more SampleTile like these */}
</Grid>
`,
    },
    {
      label: "An item spanning two columns",
      code: `
import {Grid, GridSpan} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
// SampleBlock is a placeholder box the doc site draws, not a library component.
<Grid
  columns={3}
  gap={2}
>
  <GridSpan columns={2}>
    <SampleBlock label="Spans 2" />
  </GridSpan>
  <SampleTile label="One" />
  <SampleTile label="Two" />
  <SampleTile label="Three" />
  <SampleTile label="Four" />
</Grid>
`,
    },
    {
      label: "Fixed row height with a tall item",
      code: `
import {Grid, GridSpan} from '@astryxdesign/react-native';

// SampleBlock is a placeholder box the doc site draws, not a library component.
<Grid
  columns={3}
  gap={2}
  rowHeight={48}
>
  <GridSpan rows={2}>
    <SampleBlock label="2 rows" />
  </GridSpan>
  <GridSpan><SampleBlock label="A" /></GridSpan>
  <GridSpan><SampleBlock label="B" /></GridSpan>
</Grid>
`,
    },
    {
      label: "Separate row and column gaps",
      code: `
import {Grid} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Grid
  columns={2}
  rowGap={4}
  columnGap={1}
  align="start"
>
  <SampleTile label="North" />
  <SampleTile label="East" isTall />
  <SampleTile label="South" isTall />
  <SampleTile label="West" />
</Grid>
`,
    },
  ],
};
