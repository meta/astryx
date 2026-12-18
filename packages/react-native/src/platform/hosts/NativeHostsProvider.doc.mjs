// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NativeHostsProvider",
  displayName: "Native Hosts Provider",
  import: "@astryxdesign/react-native/host",
  group: "hosts",
  usage: {
    description: "The platform's native hosts under the library's seams, in one provider: the gesture owner (library drags keep their touches against the iOS 26+ content pop), the library's platform preferences (`AstryxCapabilitiesProvider`: the platform switch, haptics, icon source, surface material, native presentation, the haptic call log), the presentation host (UIKit sheets and popovers), the system menu (UIMenu with the Astryx icon table) and the action sheet. `AstryxAppRoot` renders it by default; a tree that mounts `AstryxProvider` itself adds it where the native hosts should take over. Every host is replaceable or removable (`null`: the library draws), and where the native views are absent each reports unavailable and the library draws anyway, so this is safe in Jest, on the web and in an app without the pod. The components call the platform's objects and views themselves (`AstryxHaptics`, `SymbolView`, the controls package, …); `isPlatformEnabled={false}` makes every one of them take its fallback.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "isPlatformEnabled",
      type: "boolean",
      description: "`false`: every component takes its JavaScript fallback as if the platform were absent. Default: true.",
    },
    {
      name: "isHapticsEnabled",
      type: "boolean",
      description: "`false` turns every haptic moment off.",
    },
    {
      name: "iconSource",
      type: "IconSourcePreference",
      description: "Icon glyph source (`theme` masks or `platform` symbols).",
    },
    {
      name: "surfaceMaterial",
      type: "SurfaceMaterial",
      description: "Paint of the library's floating surfaces.",
    },
    {
      name: "nativePresentation",
      type: "NativePresentationPreference",
      description: "Inline controls' presentation when they omit it: `'all'`, `'none'` or a map (`{Button: 'adaptive-native'}`).",
    },
    {
      name: "onHaptic",
      type: "(event: HapticEvent) => void",
      description: "Called with each haptic event the library sends to the platform (a call log).",
    },
    {
      name: "presentationHost",
      type: "PresentationHost | null",
      description: "Presentation host. Default: the platform's; `null`: the library draws every surface.",
    },
    {
      name: "systemMenuHost",
      type: "SystemMenuHost | null",
      description: "System menu host. Default: the platform's with the Astryx icon table; `null`: the library draws every menu.",
    },
    {
      name: "actionSheetHost",
      type: "ActionSheetHost | null",
      description: "Action sheet host. Default: the platform's; `null`: ActionSheet always draws.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
};
