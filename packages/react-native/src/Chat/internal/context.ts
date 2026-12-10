// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/context.ts
 * @input The Chat parts' shared state: layout scroll reports, list density/streaming, the row's position, the
 *   message's sender, and the composer's draft contract
 * @output The Chat group's contexts and their reading hooks (never exported from the root barrel)
 * @position Chat-folder only: ChatLayout ↔ ChatMessageList (scrolling), ChatMessageList → ChatMessage →
 *   ChatMessageBubble/ChatMessageMetadata (density, sender, streaming), ChatComposer → ChatComposerInput /
 *   ChatSendButton (draft, submit, stop). No other batch reads or provides these.
 */
import React from 'react';

export type ChatDensity = 'compact' | 'balanced' | 'spacious';
export type ChatSender = 'user' | 'assistant' | 'system';

/** What a ChatMessageList hands its ChatLayout so the layout's scroll button can act on it. */
export interface ChatListHandle {
  scrollToLatest(): void;
}

/** ChatLayout → ChatMessageList: the list registers itself and reports where it is scrolled. */
export interface ChatLayoutValue {
  readonly density: ChatDensity;
  /**
   * With the composer dock laid OVER the transcript (iOS with the platform's keyboard dock: the list no longer shrinks
   * for the keyboard; the native dock sets the list's bottom content inset to what the composer covers, the keyboard
   * included, frame by frame): the content padding the list adds below its last row — the gap the in-flow layout keeps
   * above the dock — and the `nativeID` the list's container carries so the dock finds the scroll view. Absent with the
   * dock in flow above the list.
   */
  readonly overlay?: {
    readonly bottomPadding: number;
    readonly transcriptId: string;
    /** The dock's measured height (the composer, what it rests on, the keyboard's overlap while it shows): the bottom content inset it writes to the list's scroll view. */
    readonly dockHeight: number;
  };
  registerList(handle: ChatListHandle | null): void;
  /** `isAtLatest`: scrolled to the newest message; `addedWhileAway`: messages arrived since the reader scrolled up. */
  reportScroll(isAtLatest: boolean): void;
  reportAdded(): void;
  /**
   * Android: the list asks for the transcript's drag-down rule (its `keyboardDismissMode` is `interactive`, which React
   * Native's Android scroll view does not offer): the layout names its transcript to the native keyboard dock, which hides
   * the IME when a finger drags the transcript down, keeping the composer's focus. Absent on a layout that has no dock.
   */
  reportDragDismiss?(on: boolean): void;
}

export const ChatLayoutContext = React.createContext<ChatLayoutValue | null>(
  null,
);
ChatLayoutContext.displayName = 'AstryxChatLayoutContext';
export function useChatLayout(): ChatLayoutValue | null {
  return React.useContext(ChatLayoutContext);
}

/** ChatMessageList → its rows: density and whether an assistant message is streaming. */
/** What an input registers with its composer: focus, and optionally blur and isFocused (DECISIONS A6's InputHandle). */
export interface ChatComposerInputControl {
  focus(): void;
  blur?(): void;
  isFocused?(): boolean;
}

export interface ChatListValue {
  readonly density: ChatDensity;
  readonly isStreaming: boolean;
  /**
   * A ChatMessage in the newest cell reports itself when it mounts (sender and the words its props spell out), so the
   * list can announce a reply that arrives already complete (`announceOnComplete`, library addition).
   */
  readonly reportArrival?: (sender: string, words: string) => void;
}
export const ChatListContext = React.createContext<ChatListValue | null>(null);
ChatListContext.displayName = 'AstryxChatListContext';
export function useChatList(): ChatListValue | null {
  return React.useContext(ChatListContext);
}

/** One FlatList cell: true for the newest row (the one a streaming reply grows in). */
export const ChatRowContext = React.createContext<{
  readonly isLatest: boolean;
} | null>(null);
ChatRowContext.displayName = 'AstryxChatRowContext';
export function useChatRow(): {readonly isLatest: boolean} | null {
  return React.useContext(ChatRowContext);
}

/** ChatMessage → its bubbles and metadata: sender (alignment, corners, row direction) and density. */
export interface ChatMessageValue {
  readonly sender: ChatSender;
  readonly density: ChatDensity;
  /** The widest a bubble may grow: core's max(80%, 280px) of the message column, in dp (null before layout). */
  readonly bubbleMaxWidth: number | null;
}
export const ChatMessageContext = React.createContext<ChatMessageValue | null>(
  null,
);
ChatMessageContext.displayName = 'AstryxChatMessageContext';
export function useChatMessage(): ChatMessageValue | null {
  return React.useContext(ChatMessageContext);
}

/** The composition contract core documents as useChatComposerContext(): a custom input or send control joins it. */
export interface ChatComposerContextValue {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onStop: (() => void) | undefined;
  readonly canSend: boolean;
  readonly isDisabled: boolean;
  readonly isStopShown: boolean;
  readonly placeholder: string | undefined;
  readonly density: ChatDensity;
  /** Which part provides the context: `capsule` (ChatComposerCapsule) sets the input on Messages' iOS line; absent = stacked. */
  readonly shape?: 'stacked' | 'capsule';
  /**
   * A custom input registers its focus here so a tap on the composer body focuses it (core's inputControlRef); `blur`
   * and `isFocused` (optional) serve the composer's ref (library addition).
   */
  readonly inputControlRef: React.RefObject<ChatComposerInputControl | null>;
}
export const ChatComposerContext =
  React.createContext<ChatComposerContextValue | null>(null);
ChatComposerContext.displayName = 'AstryxChatComposerContext';
export function useChatComposerContextValue(): ChatComposerContextValue | null {
  return React.useContext(ChatComposerContext);
}

/** core's "non-rendering scalar values (null, undefined, booleans, and the empty string)"; numeric 0 renders. */
export function isRenderable(node: React.ReactNode): boolean {
  return (
    node !== null &&
    node !== undefined &&
    typeof node !== 'boolean' &&
    node !== ''
  );
}
