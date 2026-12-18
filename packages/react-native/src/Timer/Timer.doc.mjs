// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Displays a standardized elapsed duration for active work without scheduling a React render on every tick. Elapsed format updates by second below one hour and by minute after one hour; clock format remains second-precise.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use elapsed for compact duration text that may span seconds, minutes, or hours.",
      },
      {
        guidance: true,
        description: "Use clock for stopwatch-like surfaces where seconds remain meaningful after an hour.",
      },
      {
        guidance: true,
        description: "Pass startTime when the operation began before Timer mounted so the display reflects the complete wait.",
      },
      {
        guidance: false,
        description: "Do not use Timer for dates, time zones, or relative calendar language; use Timestamp instead.",
      },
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
      description: "Unix time in milliseconds when the measured operation began. Omit it to start from this Timer's mount.",
    },
    {
      name: "format",
      type: "'elapsed' | 'clock'",
      description: "Standard duration representation. Elapsed uses compact units and drops seconds after one hour; clock uses m:ss or h:mm:ss.",
      default: "'elapsed'",
    },
    {
      name: "type",
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description: "Semantic text type. Uses the same typography behavior as Timestamp.",
      default: "'supporting'",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "Explicit font size override. Overrides the size from type.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "Text color.",
      default: "'secondary'",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "Font weight override.",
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
