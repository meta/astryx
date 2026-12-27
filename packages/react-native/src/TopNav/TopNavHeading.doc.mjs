// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavHeading",
  displayName: "Top Nav Heading",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "The product / suite / account heading in TopNav's heading slot.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No controlled open prop (core has none): the doc site cannot show the menu open without a press, so there is no open state.\n- Links inside a word line are whole lines: superheading, heading and subheading each become one link, not inline spans inside a sentence.\n- as (a custom link element) is web-only: routing goes through LinkProvider’s opener.\n- The menu is DropdownMenu’s surface and shares its gaps (press-drag-release, hardware-keyboard navigation, light dismiss needs a LayerProvider).",
  },
  props: [
    {
      name: "logo",
      type: "React.ReactNode",
      description: "logo.",
    },
    {
      name: "heading",
      type: "string",
      description: "heading.",
    },
    {
      name: "headingHref",
      type: "string",
      description: "When no menu is present and this is the only href, the whole heading becomes one pressable link.",
    },
    {
      name: "superheading",
      type: "string",
      description: "superheading.",
    },
    {
      name: "superheadingHref",
      type: "string",
      description: "superheadingHref.",
    },
    {
      name: "subheading",
      type: "string",
      description: "subheading.",
    },
    {
      name: "subheadingHref",
      type: "string",
      description: "subheadingHref.",
    },
    {
      name: "headerEndContent",
      type: "React.ReactNode",
      description: "headerEndContent.",
    },
    {
      name: "menu",
      type: "React.ReactNode",
      description: "menu.",
    },
  ],
  examples: [
    {
      label: "One link to the product home",
      code: `
import {TopNavHeading} from '@astryxdesign/react-native';

<TopNavHeading heading="Acme Console" headingHref="https://example.com" />
`,
    },
    {
      label: "The whole heading opens the menu",
      code: `
import {TopNavHeading} from '@astryxdesign/react-native';

<TopNavHeading superheading="Acme Suite" heading="Acme Console" />
`,
    },
    {
      label: "Independent links and a chevron trigger",
      code: `
import {TopNavHeading} from '@astryxdesign/react-native';

<TopNavHeading
  superheading="Acme Suite"
  superheadingHref="https://example.com/suite"
  heading="Acme Console"
  headingHref="https://example.com/console"
  subheading="Production account"
/>
`,
    },
  ],
};
