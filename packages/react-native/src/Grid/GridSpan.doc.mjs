// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "GridSpan",
  displayName: "Grid Span",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Makes one Grid item span several columns or rows.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- columns='full' is not offered (core's number | 'full' mixes kinds); pass the Grid's column count instead.\n- A span wider than the Grid's columns is clamped to them; core's CSS grid would add implicit tracks.\n- rows reserves row tracks only with a Grid rowHeight, and later items do not flow beside a row span (no two-dimensional placement).",
  },
  props: [
    {
      name: "columns",
      type: "number",
      description: "columns.",
    },
    {
      name: "rows",
      type: "number",
      description: "rows.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Spans two of three columns",
      code: `
import {Grid, GridSpan} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
<Grid
  columns={3}
  gap={2}
>
  <GridSpan columns={2}>Spans 2 columns</GridSpan>
  <SampleTile label="One" />
  <SampleTile label="Two" />
</Grid>
`,
    },
    {
      label: "Spans two rows of a fixed row height",
      code: `
import {Grid, GridSpan} from '@astryxdesign/react-native';

// SampleTile is a placeholder box the doc site draws, not a library component.
// SampleBlock is a placeholder box the doc site draws, not a library component.
<Grid
  columns={2}
  gap={2}
  rowHeight={40}
>
  <GridSpan rows={2}>
    <SampleBlock label="2 rows" />
  </GridSpan>
  <SampleTile label="Beside" />
</Grid>
`,
    },
  ],
};
