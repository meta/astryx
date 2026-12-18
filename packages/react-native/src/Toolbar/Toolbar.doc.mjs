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
    description: "Toolbar is a horizontal bar with left, center, and right areas. Use it for contextual actions within a content area (above a table, inside a card, or in a panel), not as a page-level header. Set the size once on the toolbar and all buttons, inputs, and tabs inside it match automatically.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No roving focus or arrow-key movement between members (core’s keyboard model); orientation is web-only. Touch and screen-reader order follow the layout.\n- The name is a leading VisuallyHidden element; it is not also set as the Android pane title.",
    bestPractices: [
      {
        guidance: true,
        description: "Put secondary actions like \"Back\" on the left, and primary actions like \"Save\" on the right.",
      },
      {
        guidance: true,
        description: "Make temporary toolbars like bulk selection visually distinct so users can tell they're contextual, for example with a background color or border.",
      },
      {
        guidance: true,
        description: "Visually separate the toolbar from the content below it, with a divider, a background variant, or both.",
      },
      {
        guidance: true,
        description: "Use Toolbar as a card header when the header has interactive actions like filter or add; it gives you slot layout and size cascading. If the header is just a title with no actions, a LayoutHeader or Section is enough.",
      },
      {
        guidance: false,
        description: "Put too many actions in one toolbar; move less common items into a MoreMenu.",
      },
      {
        guidance: false,
        description: "Set size on individual child buttons; set it once on the toolbar and it cascades automatically.",
      },
      {
        guidance: false,
        description: "Use Toolbar for app-wide navigation like main menu links or sign out; use TopNav or LayoutHeader for that.",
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
      description: "Content aligned to the start (left in LTR).",
    },
    {
      name: "centerContent",
      type: "React.ReactNode",
      description: "Centered content, between equal start and end sides.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content aligned to the end (right in LTR).",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the toolbar. Controls minimum height and coordinates with Button, TextInput, TabList, and Selector; children inherit this size as their default via SizeContext.",
      default: "'md'",
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Gap between items within each slot.",
      default: "1",
    },
    {
      name: "variant",
      type: "'section' | 'transparent' | 'muted'",
      description: "Visual variant passed to Section.",
      default: "'transparent'",
    },
    {
      name: "dividers",
      type: "ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>",
      description: "Borders/dividers rendered around the toolbar.",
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
