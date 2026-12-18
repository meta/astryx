// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "VisuallyHidden",
  displayName: "VisuallyHidden",
  import: "@astryxdesign/react-native",
  category: "Utility",
  keywords: [
    "visually hidden",
    "sr-only",
    "screen reader",
    "accessibility",
    "a11y",
    "aria-live",
    "hidden label",
    "assistive technology",
  ],
  usage: {
    description: "Renders content in the accessibility tree while hiding it visually. Use for accessible names beside icon-only controls and supplementary screen-reader context (it is not a live region here: announcements go through useAnnounce). Deliberately has no styling props; the whole point is to stay invisible. `xstyle` is still accepted and ignored, only so code written against 0.7.2 keeps compiling; a planned minor removes it.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Inside a parent Text it is a span of that Text: read with the parent’s words rather than as its own element, and laid out at its words’ width (painted transparent), not with zero layout. Place it beside Text, not inside it.",
    bestPractices: [
      {
        guidance: true,
        description: "Use to give icon-only buttons and controls an accessible name that screen readers announce.",
      },
      {
        guidance: true,
        description: "Announce dynamic updates such as result counts with useAnnounce: here VisuallyHidden is not a live region (core’s as and aria-live are web-only).",
      },
      {
        guidance: false,
        description: "Use it to hide content from everyone; it stays in the accessibility tree; use conditional rendering or `hidden` to remove content entirely.",
      },
      {
        guidance: false,
        description: "Put interactive controls inside it; the content is not visible and cannot be tapped.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content exposed to assistive technology while hidden from sight.",
    },
    {
      name: "isHeading",
      type: "boolean",
      description: "The words are a heading (a screen's or a region's name): screen readers announce them as a heading and the headings rotor lands on them. The platform heading trait on the hidden Text itself; a Heading nested inside is dropped from the iOS accessibility tree.",
    },
  ],
  examples: [
    {
      label: "Names a group whose items stay separate",
      code: `
import {Text, VStack, VisuallyHidden} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <VisuallyHidden>Filters</VisuallyHidden>
  <Text type="label">Open</Text>
  <Text type="label">Assigned to me</Text>
  <Text type="label">This week</Text>
  <Text type="supporting" color="secondary">
    Read aloud: “Filters”, then each filter
  </Text>
</VStack>
`,
    },
    {
      label: "Supplementary words beside visible text",
      code: `
import {Text, VStack, VisuallyHidden} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Text color="secondary">4.5 ★</Text>
  <VisuallyHidden>
    out of 5 stars, from 120 reviews
  </VisuallyHidden>
  <Text type="supporting" color="secondary">
    Read aloud: “4.5 out of 5 stars, from 120 reviews”
  </Text>
</VStack>
`,
    },
  ],
};
