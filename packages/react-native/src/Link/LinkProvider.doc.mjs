// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LinkProvider",
  displayName: "Link Provider",
  import: "@astryxdesign/react-native",
  group: "Utilities",
  category: "Utility",
  keywords: [
    "link",
    "provider",
    "router",
    "nextjs",
    "client-side-routing",
  ],
  usage: {
    description: "Wraps your app to route every Astryx link through your own opener (for example your navigation library) instead of the default system link opener.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "component",
      type: "(href: string) => void",
      description: "Called with each accepted `href` in the subtree to open it (an app's router navigation, say). Each `href` follows the shared navigation rule described on the Link `href` prop. A rejected `href` renders inert content without calling it.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Astryx links in it, such as Link and Button with `href`, use `component`, unless a nearer LinkProvider sets another component.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Links through the app router",
      code: `
import {Button, VStack} from '@astryxdesign/react-native';

// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.
<RouterSample>
  <VStack gap={2}>
    <Button label="Settings" href="/settings" />
    <Button label="Project 42" href="/projects/42" />
    <Button
      label="Rejected destination"
      href="javascript:alert(1)"
    />
  </VStack>
</RouterSample>
`,
    },
  ],
};
