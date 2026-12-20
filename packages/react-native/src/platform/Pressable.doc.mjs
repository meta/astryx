// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Pressable",
  displayName: "Pressable",
  import: "@astryxdesign/react-native",
  group: "platform",
  usage: {
    description: "The library's Pressable: React Native's Pressable driven by the shared press controller. Every library press target renders this one, never React Native's directly (a library test fails on a raw import), so a moving press, a press that slid off and back, a touch a scroll or a gesture owner took, or a hold a long-press affordance consumed never activates — and its highlight goes with it. - Same props as React Native's Pressable, plus `onPressCancel(reason)`: the press was cancelled (the row press model hides its fill at once). The caller's `onPressOut` runs once for each press-in it saw, at the cancel or at the release, never twice; a re-armed press-in after a cancel is not delivered. - Pressed state: `children` and `style` functions see `pressed: false` from the cancel until the touch is over, and the Android ripple is withdrawn for that time (React Native keeps its own press state until its own press-out). - `pressRetentionOffset` is PRESS_RETENTION_OFFSET (0): the press rect is the frame + hitSlop, so leaving the element is an exit, which the controller turns into a cancel. - With `onLongPress`, the long-press delay makes the whole hold LONG_PRESS_MS whatever `unstable_pressDelay` is. - iOS: VoiceOver's double-tap and Full Keyboard Access's Space run `onPress`, as a tap does, unless the caller gives its own activation; a disabled target runs nothing. Without this, iOS taps the element's centre, and another control there can take that touch. Responder-model facts only; nothing here is device feel.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "onPressCancel",
      type: "((reason: PressCancelReason) => void) | undefined",
      description: "The shared controller cancelled the press (travel, exit, claim or hold); called before the owed press-out.",
    },
  ],
};
