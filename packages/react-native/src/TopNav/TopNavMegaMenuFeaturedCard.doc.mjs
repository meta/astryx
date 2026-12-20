// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavMegaMenuFeaturedCard",
  displayName: "Top Nav Mega Menu Featured Card",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "The standard card for TopNavMegaMenu's featured slot.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "title.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "image",
      type: "string",
      description: "image.",
    },
    {
      name: "imageAlt",
      type: "string",
      description: "When omitted, the image is decorative and hidden from screen readers, usually correct since the card already has a visible title.",
    },
    {
      name: "linkLabel",
      type: "string",
      description: "linkLabel.",
    },
    {
      name: "linkHref",
      type: "string",
      description: "linkHref.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Featured release",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard
  title="New in Analytics"
  description="Funnels now compare cohorts side by side."
  image={SAMPLE_SKY}
  linkLabel="Read the release notes"
  linkHref="https://example.com/notes"
/>
`,
    },
    {
      label: "Words only, with custom content",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard title="Webinar" description="Thursday at 10:00" />
`,
    },
    {
      label: "An image that carries information",
      code: `
import {TopNavMegaMenuFeaturedCard} from '@astryxdesign/react-native';

<TopNavMegaMenuFeaturedCard
  title="Uptime this month"
  image={SAMPLE_SKY}
  imageAlt="Uptime chart: no incidents this month"
/>
`,
    },
  ],
};
