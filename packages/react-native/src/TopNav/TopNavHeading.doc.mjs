// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavHeading",
  displayName: "Top Nav Heading",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Product/suite/account heading for the TopNav heading slot. Supports smart interaction boundary logic: logo, heading text, superheading/subheading with independent links, and an optional menu popover with automatic chevron indicator.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No controlled open prop (core has none): the doc site cannot show the menu open without a press, so there is no open state.\n- Links inside a word line are whole lines: superheading, heading and subheading each become one link, not inline spans inside a sentence.\n- as (a custom link element) is web-only: routing goes through LinkProvider’s opener.\n- The menu is DropdownMenu’s surface and shares its gaps (press-drag-release, hardware-keyboard navigation, light dismiss needs a LayerProvider).",
  },
  props: [
    {
      name: "logo",
      type: "React.ReactNode",
      description: "Logo element to display before the heading text. Can be an image, NavIcon, or any ReactNode.",
    },
    {
      name: "heading",
      type: "string",
      description: "Product/app name displayed as the primary heading text.",
    },
    {
      name: "headingHref",
      type: "string",
      description: "Link for the heading text (e.g. product home). When no menu is present and this is the only href, the whole heading becomes one pressable link.",
    },
    {
      name: "superheading",
      type: "string",
      description: "Text above the heading (e.g. suite name). Rendered in a smaller secondary style.",
    },
    {
      name: "superheadingHref",
      type: "string",
      description: "Link for the superheading text (e.g. suite home). When provided alongside a menu, renders as an independent inline link.",
    },
    {
      name: "subheading",
      type: "string",
      description: "Text below the heading (e.g. account context). Rendered in a smaller secondary style.",
    },
    {
      name: "subheadingHref",
      type: "string",
      description: "Link for the subheading text. When provided alongside a menu, renders as an independent inline link.",
    },
    {
      name: "headerEndContent",
      type: "React.ReactNode",
      description: "Content rendered at the trailing edge of the heading row (e.g. a badge or status indicator).",
    },
    {
      name: "menu",
      type: "React.ReactNode",
      description: "Menu content shown in a popover dropdown. When provided, a chevron indicator appears automatically. Interaction boundary is determined by the presence of hrefs: no hrefs means the whole header is the trigger; with hrefs, links are independent and the chevron area is the trigger.",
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
