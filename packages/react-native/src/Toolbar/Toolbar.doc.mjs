// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Toolbar",
  displayName: "Toolbar",
  import: "@astryxdesign/react-native",
  category: "Action",
  keywords: [
    "toolbar",
    "nav",
    "bar",
    "actions",
    "buttonbar",
    "header",
    "footer",
    "action-bar",
    "control-bar",
  ],
  usage: {
    description: "Toolbar.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No roving focus or arrow-key movement between members (core’s keyboard model); orientation is web-only. Touch and screen-reader order follow the layout.\n- The name is a leading VisuallyHidden element; it is not also set as the Android pane title.",
    bestPractices: [
      {
        guidance: true,
        description: "Use Toolbar as a card header when the header has interactive actions like filter or add; it gives you slot layout and size cascading.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label for the toolbar, applied as the accessibility label.",
      required: true,
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "startContent.",
    },
    {
      name: "centerContent",
      type: "React.ReactNode",
      description: "Centered content, between equal start and end sides.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "gap.",
      default: "1",
    },
    {
      name: "variant",
      type: "'section' | 'transparent' | 'muted'",
      description: "variant.",
      default: "'transparent'",
    },
    {
      name: "dividers",
      type: "ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>",
      description: "dividers.",
    },
  ],
  examples: [
    {
      label: "Start and end slots",
      code: `
import {Button, Text, Toolbar} from '@astryxdesign/react-native';

<Toolbar
  label="Table actions"
  size="sm"
  dividers={["bottom"]}
  startContent={<Text weight="bold">Issues</Text>}
  endContent={
    <>
      <Button label="Filter" variant="ghost" icon="funnel" />
      <Button label="New item" variant="primary" />
    </>
  }
/>
`,
    },
    {
      label: "Centered title between back and actions",
      code: `
import {Badge, IconButton, Text, Toolbar} from '@astryxdesign/react-native';

<Toolbar
  label="Document toolbar"
  variant="section"
  dividers={["bottom"]}
  startContent={
    <IconButton
      label="Back"
      icon="chevronLeft"
      variant="ghost"
    />
  }
  centerContent={<Text weight="bold">Draft</Text>}
  endContent={
    <>
      <Badge label="3" />
      <IconButton
        label="More"
        icon="moreHorizontal"
        variant="ghost"
      />
    </>
  }
/>
`,
    },
    {
      label: "Wider gap between members",
      code: `
import {Button, Toolbar, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Toolbar
    label="Formatting, default gap"
    size="sm"
    startContent={
      <>
        <Button label="Bold" variant="ghost" />
        <Button label="Italic" variant="ghost" />
        <Button label="Link" variant="ghost" />
      </>
    }
  />
  <Toolbar
    label="Formatting"
    gap={3}
    size="sm"
    startContent={
      <>
        <Button label="Bold" variant="ghost" />
        <Button label="Italic" variant="ghost" />
        <Button label="Link" variant="ghost" />
      </>
    }
  />
</VStack>
`,
    },
  ],
};
