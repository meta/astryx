// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Timer",
  displayName: "Timer",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "timer",
    "elapsed",
    "duration",
    "seconds",
    "minutes",
    "hours",
    "stopwatch",
    "waiting",
    "loading",
    "processing",
  ],
  usage: {
    description: "The elapsed time of active work.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: false,
        description: "Do not announce every tick unless hearing it is appropriate for the specific task.",
      },
    ],
  },
  props: [
    {
      name: "startTime",
      type: "number",
      description: "startTime.",
    },
    {
      name: "format",
      type: "'elapsed' | 'clock'",
      description: "format.",
      default: "'elapsed'",
    },
    {
      name: "type",
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description: "type.",
      default: "'supporting'",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "size.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "color.",
      default: "'secondary'",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "weight.",
    },
  ],
  examples: [
    {
      label: "Stopwatch clock",
      code: `
import {Timer} from '@astryxdesign/react-native';

<Timer format="clock" startTime={Date.now() - 3_725_000} />
`,
    },
    {
      label: "Operation that started before mount",
      code: `
import {Timer} from '@astryxdesign/react-native';

<Timer startTime={Date.now() - 3_725_000} />
`,
    },
    {
      label: "Match surrounding text",
      code: `
import {HStack, Spinner, Text, Timer} from '@astryxdesign/react-native';

<HStack
  gap={1}
  vAlign="center"
>
  <Spinner size="sm" />
  <Text>Processing for</Text>
  <Timer type="inherit" color="inherit" />
</HStack>
`,
    },
    {
      label: "Prominent elapsed time",
      code: `
import {Timer} from '@astryxdesign/react-native';

<Timer type="body" size="lg" color="primary" weight="semibold" />
`,
    },
  ],
};
