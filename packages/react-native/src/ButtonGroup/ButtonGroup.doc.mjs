// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ButtonGroup",
  displayName: "Button Group",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "button-group",
    "connected",
    "split",
    "toolbar",
    "actions",
    "grouped",
    "buttons",
  ],
  usage: {
    description: "Related buttons joined into one connected control.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The group is not a single focus stop with arrow-key movement between members (core roving focus); each member is its own element and focus stop.\n- On iOS the group root is a container named by the label (role group), but React Native 0.88 sets no UIAccessibility container type, so VoiceOver is not expected to announce a container’s name on entry; the label stays reachable as the hidden text element read before the first member. Not heard on a device.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep related actions in one group, so they read as one set.",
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
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "orientation.",
      default: "'horizontal'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "elevation.",
      default: "'none'",
    },
  ],
  examples: [
    {
      label: "Button group",
      code: `
import {Button, ButtonGroup} from '@astryxdesign/react-native';

<ButtonGroup
  label="Actions"
>
  <Button label="Copy" />
  <Button label="Cut" />
  <Button label="Paste" />
</ButtonGroup>
`,
    },
    {
      label: "Icon buttons",
      code: `
import {ButtonGroup, IconButton} from '@astryxdesign/react-native';

<ButtonGroup
  label="History"
>
  <IconButton label="Previous" icon="chevronLeft" />
  <IconButton label="Next" icon="chevronRight" />
</ButtonGroup>
`,
    },
    {
      label: "A member keeps its own size",
      code: `
import {ButtonGroup, IconButton} from '@astryxdesign/react-native';

<ButtonGroup
  label="Playback"
  size="sm"
>
  <IconButton label="Previous" icon="previous" />
  <IconButton label="Play" icon="play" size="lg" />
  <IconButton label="Next" icon="next" />
</ButtonGroup>
`,
    },
  ],
};
