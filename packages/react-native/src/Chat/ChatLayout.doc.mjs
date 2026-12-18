// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatLayout",
  displayName: "Chat Layout",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Chat Layout.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No frosted-glass dock: React Native core has no blur view, so the dock is an opaque body-colour surface.\n- scrollRef is web-only: the ChatMessageList FlatList is always the scroll container (core can delegate scrolling to a parent or the document).\n- The dock follows the keyboard by its overlap from RN Keyboard events, without matching the keyboard’s animation curve.\n\nNative additions: keyboard dock.",
    bestPractices: [
      {
        guidance: true,
        description: "The message list is always the scroll container here: core’s scrollRef, which hands scrolling to a parent, is not offered.",
      },
      {
        guidance: true,
        description: "Give a full-screen ChatLayout the screen's full height (fillsScreen when it sits in a scrolling page), so the composer docks at the bottom of the screen.",
      },
      {
        guidance: true,
        description: "To give a reply one right edge, let its Markdown fill the message column.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "composer",
      type: "React.ReactNode",
      description: "composer.",
      required: true,
    },
    {
      name: "emptyState",
      type: "React.ReactNode",
      description: "emptyState.",
    },
    {
      name: "scrollButton",
      type: "React.ReactNode",
      description: "scrollButton.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
    {
      name: "dockInset",
      type: "number",
      description: "The dock's side inset in pt: the space between the screen's (or the frame's) leading and trailing edges and the docked composer (16 for Messages' composer). Default by density, unchanged: 8 compact, 12 balanced, 16 spacious. The bottom padding and the keyboard's rest margin do not change.",
    },
    {
      name: "restingDockInset",
      type: "number",
      description: "The dock's side inset in pt while the keyboard does not cover the dock (28 for Messages' composer at rest, with `dockInset={16}` under the keyboard). Default `dockInset` (or the density's side inset): one inset in both states, unchanged. The switch lands in the dock's own keyboard padding commit (the same branch as its bottom padding: at a show's start, and at a hide's start — after an interactive drag's release, never during the drag), so only the composer's width changes and the transcript is never laid out for it. On iOS with the native keyboard dock that width change animates natively with Messages' timing (on the keyboard's curve during a show or hide, a short spring after an interactive dismissal; none with Reduce Motion). Not applied with Android's native keyboard dock yet (`dockInset` in both states).",
    },
    {
      name: "keyboardGap",
      type: "number",
      description: "Extra space in pt between the docked composer and the keyboard's top while the keyboard is up (KeyboardAccessoryView's `keyboardGap`; default 0: the density's dock padding alone, 8 pt compact). Part of the dock's keyboard padding, so it moves with the keyboard and never re-lays the composer or the transcript; the keyboard-hidden rest is unchanged (8 for Messages' 16 pt over a compact dock on iOS). Not applied with Android's native keyboard dock yet.",
    },
    {
      name: "fillsScreen",
      type: "boolean",
      description: "Sizes the layout to the rest of the screen below its measured top (window height minus its window top), for a chat placed in a scrolling page under a header of unknown height; the composer docks at the bottom of the screen. Without it the layout fills its flex container.",
    },
    {
      name: "dockChrome",
      type: "'glass' | 'solid' | 'none'",
      description: "The bar behind the docked composer, filling the dock down to the keyboard or the screen's edge (KeyboardAccessoryView's `chrome`): the chrome glass (the platform's glass where present), a solid surface, or none (default: the dock's body colour). Solid under Reduce Transparency and Increase Contrast.",
    },
  ],
  examples: [
    {
      label: "Full chat screen",
      code: `
import {ChatComposer, ChatLayout, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<ChatLayout
  composer={
    <ChatComposer
      onSubmit={send}
      isStopShown={false}
      onStop={handleStop}
      placeholder="Message the assistant"
    />
  }
>
  <ChatMessageList>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 1: what changed in the theme tokens?
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="assistant">
      <ChatMessageBubble>
        The theme tokens moved to shared values and **two flaky tests were fixed**.
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 2: what changed in the icon set?
      </ChatMessageBubble>
    </ChatMessage>
    {/* …and 11 more ChatMessage like these */}
  </ChatMessageList>
</ChatLayout>
`,
    },
    {
      label: "New conversation",
      code: `
import {ChatComposer, ChatLayout, EmptyState} from '@astryxdesign/react-native';

<ChatLayout
  emptyState={
    <EmptyState
      title="How can I help?"
      description="Ask about your builds, tests or releases."
    />
  }
  composer={
    <ChatComposer
      onSubmit={send}
      isStopShown={false}
      onStop={handleStop}
      placeholder="Message the assistant"
    />
  }
>
  {null}
</ChatLayout>
`,
    },
    {
      label: "Without the scroll button",
      code: `
import {ChatComposer, ChatLayout, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/react-native';

<ChatLayout
  scrollButton={null}
  composer={
    <ChatComposer
      onSubmit={send}
      isStopShown={false}
      onStop={handleStop}
      placeholder="Message the assistant"
    />
  }
>
  <ChatMessageList>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 1: what changed in the theme tokens?
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="assistant">
      <ChatMessageBubble>
        The theme tokens moved to shared values and **two flaky tests were fixed**.
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 2: what changed in the icon set?
      </ChatMessageBubble>
    </ChatMessage>
    {/* …and 11 more ChatMessage like these */}
  </ChatMessageList>
</ChatLayout>
`,
    },
    {
      label: "Messages-style composer",
      code: `
import {ChatComposerCapsule, ChatLayout, ChatMessage, ChatMessageBubble, ChatMessageList, IconButton} from '@astryxdesign/react-native';

<ChatLayout
  dockInset={16}
  composer={
    <ChatComposerCapsule
      onSubmit={handleSubmit}
      placeholder="Message"
      leadingAccessory={
        <IconButton
          icon="plus"
          label="Add attachment"
          accessibilityHint="Opens photos and files to attach"
          surface="glass"
          variant="secondary"
          onClick={handleClick}
        />
      }
    />
  }
>
  <ChatMessageList>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 1: what changed in the theme tokens?
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="assistant">
      <ChatMessageBubble>
        The theme tokens moved to shared values and **two flaky tests were fixed**.
      </ChatMessageBubble>
    </ChatMessage>
    <ChatMessage sender="user">
      <ChatMessageBubble>
        Question 2: what changed in the icon set?
      </ChatMessageBubble>
    </ChatMessage>
    {/* …and 11 more ChatMessage like these */}
  </ChatMessageList>
</ChatLayout>
`,
    },
  ],
};
