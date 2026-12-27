// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NavigationRoot",
  displayName: "Navigation Root",
  import: "@astryxdesign/react-native/navigation",
  group: "core",
  usage: {
    description: "Holds the state tree for every navigator below it, emits focus/blur after each change, reports `onStateChange`/`onReady`, and answers the navigation ref; it also owns linking, persistence and Android back. A root nested in another root's screen is isolated: its navigators never see the outer screen, and the outer navigation is not reachable through it. No `theme` prop: navigators take every visual from the Astryx theme.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "initialState",
      type: "PartialNavigatorState | NavigatorState",
      description: "A saved or built tree to start from (partial state is fine: keys are generated).",
    },
    {
      name: "onStateChange",
      type: "(state: NavigatorState | undefined) => void",
      description: "Every committed change after the first state.",
    },
    {
      name: "onReady",
      type: "() => void",
      description: "Once the root navigator has its first state.",
    },
    {
      name: "onUnhandledAction",
      type: "(action: NavigationAction) => void",
      description: "An action no navigator handled (default: a development error).",
    },
    {
      name: "linking",
      type: "LinkingOptions<RootParamList>",
      description: "Deep links and in-app hrefs. The initial URL wins over restored and initial state. A URL the config fails on (a\n`parse` or override throws) opens nothing and goes to `linking.onLinkError`: launch then uses the restored or\ninitial state, never hangs on `fallback`.",
    },
    {
      name: "persistence",
      type: "PersistenceOptions",
      description: "Save the state and restore it on the next cold start.",
    },
    {
      name: "fallback",
      type: "React.ReactNode",
      description: "Rendered while the initial URL or the saved state is being read (default nothing).",
    },
    {
      name: "handlesBack",
      type: "boolean",
      description: "false: the root does not take Android's back press (default true).",
    },
    {
      name: "ref",
      type: "React.Ref<NavigationRootHandle<any>>",
      description: "ref.",
    },
  ],
};
