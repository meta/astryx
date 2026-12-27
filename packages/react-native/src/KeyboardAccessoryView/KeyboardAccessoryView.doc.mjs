// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "KeyboardAccessoryView",
  displayName: "Keyboard Accessory View",
  import: "@astryxdesign/react-native",
  usage: {
    description: "The container of a composer docked at a screen's bottom, riding the software keyboard. Not React Native's deprecated `InputAccessoryView`: the content stays in the app's view hierarchy and window.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core has no keyboard-docked container (ChatLayout docks its composer itself on the web); not React Native’s deprecated InputAccessoryView — the content stays in the app’s hierarchy.\n- iOS: the content follows the keyboard frame by frame during an interactive dismissal through the platform’s keyboard dock; Android moves it at the start and end of a keyboard change (the per-frame IME inset host is a later release).\n- Inside a drawn bottom sheet: a tall sheet’s footer is a KeyboardAccessoryView (it rides the keyboard; the sheet keeps its place); a hug sheet’s footer moves with the panel, on the keyboard’s curve on iOS.\n- chrome=\"glass\" is the library’s chrome glass (the platform’s glass view where present); it paints solid while the keyboard is up and inside a sheet, never glass on another material.\n- On a tabbed screen with a floating TabBar the app wraps the accessory in a View whose bottom margin is the bar’s height (TabBar onHeightChange); the accessory does not read the tab bar itself.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "The composer (or any bottom-docked content). Laid out at the frame's top; the frame pads below it.",
      required: true,
    },
    {
      name: "restsAboveSafeArea",
      type: "boolean",
      description: "With the keyboard hidden, whether the content rests above the window's bottom inset (the home indicator, the app-fed bottom inset) and the chrome floating over that edge beyond it (a navigator's tab bar the screen runs under; default) or flush with the bottom (a sheet's footer that pads itself). The keyboard, when it shows, covers both: the content sits on the keyboard.",
      default: "true",
    },
    {
      name: "chrome",
      type: "'glass' | 'solid' | 'none'",
      description: "A bar behind the composer, filling the frame down to the keyboard or the screen's edge: the chrome glass (the platform's glass where present), a solid surface, or none (default; the composer draws its own background). Solid under Reduce Transparency and Increase Contrast, and inside a sheet (never glass on another material).",
      default: "'none'",
    },
    {
      name: "transcriptId",
      type: "string",
      description: "The `nativeID` of a view in the accessory's layout (an ancestor's descendant: a chat transcript's container) whose first scroll view rides the keyboard with the content on iOS, through the platform's keyboard dock: its bottom content inset follows how far the content has risen above its rest, frame by frame, and a list at its end stays at its end — the newest row glued to the composer. For an accessory laid over the list (ChatLayout's), not one in flow above it. Without the dock the layout moves the list. On Android (the platform's keyboard dock) that scroll view rides nothing; a finger dragging it down hides the keyboard instead, once per drag, and the focused field keeps its focus (Google Messages' rule; ChatLayout passes it for a ChatMessageList with `keyboardDismissMode=\"interactive\"`).",
    },
    {
      name: "keyboardGap",
      type: "number",
      description: "Space in pt kept between the content and the keyboard's top while a docked keyboard covers the frame (default 0: the content sits on the keyboard). It is part of the frame's bottom padding, never of the content: it lands in the keyboard change's own padding commit, which the platform's keyboard dock compensates on iOS, so a composer floated higher above the keyboard than above its rest (Messages' 16 pt) changes size on no keyboard event. The keyboard-hidden rest is unchanged. iOS (and without the platform's dock); not applied with Android's native dock yet.",
      default: "0",
    },
  ],
  examples: [
    {
      label: "A composer docked above the keyboard",
      code: `
import {ChatComposer, KeyboardAccessoryView} from '@astryxdesign/react-native';

<KeyboardAccessoryView>
  <ChatComposer value={draft} onChange={setDraft} onSubmit={send} />
</KeyboardAccessoryView>
`,
    },
    {
      label: "On a glass bar down to the keyboard",
      code: `
import {ChatComposer, KeyboardAccessoryView} from '@astryxdesign/react-native';

<KeyboardAccessoryView chrome="glass">
  <ChatComposer value={draft} onChange={setDraft} onSubmit={send} />
</KeyboardAccessoryView>
`,
    },
  ],
};
