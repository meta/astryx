// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The chat demo's in-memory store for the session: conversations, threads, unread counts, typing, reactions, pins,
 * mutes and deletes (with undo), plus the simulated other side — delivery advancing `sending → delivered → read` on
 * timers and the scripted conversations typing and replying after you send. Nothing leaves the device.
 */
import React from 'react';
import {
  conversationTitle,
  GROUP_REPLIES,
  generateConversations,
  generateThread,
  ME_ID,
  NOW,
  SAM_REPLIES,
} from './data';
import type {Conversation, Message} from './data';

/** Delays of the simulated other side (ms): delivered, read, typing starts, the reply lands. */
export const TIMING = {
  delivered: 500,
  read: 1500,
  typingStarts: 700,
  reply: 2400,
  secondReply: 1800,
} as const;

export interface ChatState {
  readonly conversations: readonly Conversation[];
  readonly threads: Readonly<Record<string, readonly Message[]>>;
  readonly unread: Readonly<Record<string, number>>;
  readonly typing: Readonly<Record<string, readonly string[]>>;
  readonly readReceipts: Readonly<Record<string, boolean>>;
  /** The conversation whose thread is on screen (arrivals there are read at once). */
  readonly active: string | null;
  /** The last deleted conversation, kept for Undo. */
  readonly removed: {
    readonly conversation: Conversation;
    readonly messages: readonly Message[];
    readonly unread: number;
    readonly index: number;
  } | null;
}

type Action =
  | {type: 'add'; conversationId: string; message: Message}
  | {
      type: 'status';
      conversationId: string;
      messageId: string;
      status: 'delivered' | 'read';
      at: number;
    }
  | {type: 'typing'; conversationId: string; people: readonly string[]}
  | {type: 'react'; conversationId: string; messageId: string; emoji: string}
  | {type: 'deleteMessage'; conversationId: string; messageId: string}
  | {type: 'read'; conversationId: string}
  | {type: 'unread'; conversationId: string}
  | {type: 'pin'; conversationId: string}
  | {type: 'mute'; conversationId: string}
  | {type: 'receipts'; conversationId: string}
  | {type: 'remove'; conversationId: string}
  | {type: 'undo'}
  | {type: 'forget'}
  | {type: 'active'; conversationId: string | null}
  | {type: 'create'; conversation: Conversation};

export function initialChatState(): ChatState {
  const conversations = generateConversations();
  const threads: Record<string, Message[]> = {};
  const unread: Record<string, number> = {};
  conversations.forEach((conversation, index) => {
    const thread = generateThread(conversation, index);
    threads[conversation.id] = thread.messages;
    unread[conversation.id] = thread.unread;
  });
  return {
    conversations,
    threads,
    unread,
    typing: {},
    readReceipts: {},
    active: null,
    removed: null,
  };
}

function updateConversation(
  state: ChatState,
  id: string,
  change: (conversation: Conversation) => Conversation,
): ChatState {
  return {
    ...state,
    conversations: state.conversations.map(conversation =>
      conversation.id === id ? change(conversation) : conversation,
    ),
  };
}

function updateMessage(
  state: ChatState,
  conversationId: string,
  messageId: string,
  change: (message: Message) => Message,
): ChatState {
  const thread = state.threads[conversationId];
  if (!thread) {
    return state;
  }
  return {
    ...state,
    threads: {
      ...state.threads,
      [conversationId]: thread.map(message =>
        message.id === messageId ? change(message) : message,
      ),
    },
  };
}

export function chatReducer(state: ChatState, action: Action): ChatState {
  switch (action.type) {
    case 'add': {
      const thread = state.threads[action.conversationId] ?? [];
      const incoming = action.message.senderId !== ME_ID;
      const unread =
        incoming && state.active !== action.conversationId
          ? (state.unread[action.conversationId] ?? 0) + 1
          : (state.unread[action.conversationId] ?? 0);
      return {
        ...state,
        threads: {
          ...state.threads,
          [action.conversationId]: [...thread, action.message],
        },
        unread: {
          ...state.unread,
          [action.conversationId]: incoming ? unread : 0,
        },
      };
    }
    case 'status':
      return updateMessage(
        state,
        action.conversationId,
        action.messageId,
        message => ({
          ...message,
          status: action.status,
          ...(action.status === 'read' ? {readAt: action.at} : null),
        }),
      );
    case 'typing':
      return {
        ...state,
        typing: {...state.typing, [action.conversationId]: action.people},
      };
    case 'react':
      return updateMessage(
        state,
        action.conversationId,
        action.messageId,
        message => {
          const mine = message.reactions.find(
            reaction => reaction.by === ME_ID,
          );
          const others = message.reactions.filter(
            reaction => reaction.by !== ME_ID,
          );
          // One reaction of yours per message (tapback): the same one again takes it back.
          return {
            ...message,
            reactions:
              mine?.emoji === action.emoji
                ? others
                : [...others, {emoji: action.emoji, by: ME_ID}],
          };
        },
      );
    case 'deleteMessage': {
      const thread = state.threads[action.conversationId];
      if (!thread) {
        return state;
      }
      return {
        ...state,
        threads: {
          ...state.threads,
          [action.conversationId]: thread.filter(
            message => message.id !== action.messageId,
          ),
        },
      };
    }
    case 'read':
      return state.unread[action.conversationId]
        ? {...state, unread: {...state.unread, [action.conversationId]: 0}}
        : state;
    case 'unread':
      return {
        ...state,
        unread: {
          ...state.unread,
          [action.conversationId]: Math.max(
            1,
            state.unread[action.conversationId] ?? 0,
          ),
        },
      };
    case 'pin':
      return updateConversation(state, action.conversationId, conversation => ({
        ...conversation,
        isPinned: !conversation.isPinned,
      }));
    case 'mute':
      return updateConversation(state, action.conversationId, conversation => ({
        ...conversation,
        isMuted: !conversation.isMuted,
      }));
    case 'receipts':
      return {
        ...state,
        readReceipts: {
          ...state.readReceipts,
          [action.conversationId]: !(
            state.readReceipts[action.conversationId] ?? true
          ),
        },
      };
    case 'remove': {
      const index = state.conversations.findIndex(
        conversation => conversation.id === action.conversationId,
      );
      if (index < 0) {
        return state;
      }
      const conversation = state.conversations[index]!;
      return {
        ...state,
        conversations: state.conversations.filter(
          item => item.id !== action.conversationId,
        ),
        removed: {
          conversation,
          messages: state.threads[conversation.id] ?? [],
          unread: state.unread[conversation.id] ?? 0,
          index,
        },
      };
    }
    case 'undo': {
      const removed = state.removed;
      if (!removed) {
        return state;
      }
      const conversations = state.conversations.slice();
      conversations.splice(
        Math.min(removed.index, conversations.length),
        0,
        removed.conversation,
      );
      return {
        ...state,
        conversations,
        threads: {
          ...state.threads,
          [removed.conversation.id]: removed.messages,
        },
        unread: {...state.unread, [removed.conversation.id]: removed.unread},
        removed: null,
      };
    }
    case 'forget':
      return state.removed ? {...state, removed: null} : state;
    case 'active':
      return {
        ...state,
        active: action.conversationId,
        ...(action.conversationId
          ? {unread: {...state.unread, [action.conversationId]: 0}}
          : null),
      };
    case 'create':
      return {
        ...state,
        conversations: [action.conversation, ...state.conversations],
        threads: {...state.threads, [action.conversation.id]: []},
        unread: {...state.unread, [action.conversation.id]: 0},
      };
  }
}

export interface SendInput {
  readonly text: string;
  readonly artSeeds?: readonly number[];
  readonly replyToId?: string;
}

export interface ChatActions {
  send(conversationId: string, input: SendInput): void;
  react(conversationId: string, messageId: string, emoji: string): void;
  deleteMessage(conversationId: string, messageId: string): void;
  markRead(conversationId: string): void;
  markUnread(conversationId: string): void;
  togglePin(conversationId: string): void;
  toggleMute(conversationId: string): void;
  toggleReceipts(conversationId: string): void;
  remove(conversationId: string): void;
  undoRemove(): void;
  forgetRemoved(): void;
  setActive(conversationId: string | null): void;
  /** The 1:1 conversation with one person (created when there is none), or a new group of several. */
  openWith(memberIds: readonly string[]): string;
  /** The session clock: NOW plus the time since the store was made (sent messages get increasing times). */
  now(): number;
}

interface ChatContextValue {
  readonly state: ChatState;
  readonly actions: ChatActions;
}

const ChatContext = React.createContext<ChatContextValue | null>(null);

/**
 * Re-provides a chat session to a subtree mounted outside the provider: a modal route presented by the drawn sheet
 * renders in the sheet's host, away from the navigator's ancestors (index.ios.tsx wraps every screen with it).
 */
export function ChatScope({
  value,
  children,
}: {
  value: ChatContextValue;
  children: React.ReactNode;
}): React.JSX.Element {
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const value = React.useContext(ChatContext);
  if (!value) {
    throw new Error('useChat must be used inside ChatProvider');
  }
  return value;
}

/** The newest message of a conversation, or undefined for an empty one. */
export function lastMessage(
  state: ChatState,
  conversationId: string,
): Message | undefined {
  const thread = state.threads[conversationId];
  return thread && thread.length > 0 ? thread[thread.length - 1] : undefined;
}

/** Conversations newest first (by their newest message). */
export function sortedConversations(state: ChatState): Conversation[] {
  return state.conversations
    .slice()
    .sort(
      (a, b) =>
        (lastMessage(state, b.id)?.sentAt ?? 0) -
        (lastMessage(state, a.id)?.sentAt ?? 0),
    );
}

export function ChatProvider({
  children,
  initial,
}: {
  children: React.ReactNode;
  initial?: ChatState;
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(
    chatReducer,
    initial,
    value => value ?? initialChatState(),
  );
  const live = React.useRef(state);
  live.current = state;
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>());
  const counter = React.useRef(0);
  const scriptStep = React.useRef<Record<string, number>>({});
  const startedAt = React.useRef(Date.now());
  React.useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const actions = React.useMemo<ChatActions>(() => {
    const now = () => NOW + Math.max(0, Date.now() - startedAt.current);
    const later = (ms: number, run: () => void) => {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        run();
      }, ms);
      timers.current.add(timer);
    };
    const nextId = (conversationId: string) => {
      counter.current += 1;
      return `${conversationId}-s${counter.current}`;
    };
    const reply = (conversationId: string, senderId: string, text: string) =>
      dispatch({
        type: 'add',
        conversationId,
        message: {
          id: nextId(conversationId),
          conversationId,
          senderId,
          kind: 'text',
          text,
          sentAt: now(),
          reactions: [],
        },
      });
    const runScript = (conversation: Conversation) => {
      const step = scriptStep.current[conversation.id] ?? 0;
      scriptStep.current[conversation.id] = step + 1;
      if (conversation.script === 'sam') {
        later(TIMING.typingStarts, () =>
          dispatch({
            type: 'typing',
            conversationId: conversation.id,
            people: [conversation.memberIds[0]!],
          }),
        );
        later(TIMING.typingStarts + TIMING.reply, () => {
          dispatch({
            type: 'typing',
            conversationId: conversation.id,
            people: [],
          });
          reply(
            conversation.id,
            conversation.memberIds[0]!,
            SAM_REPLIES[step % SAM_REPLIES.length]!,
          );
        });
      } else if (conversation.script === 'group') {
        const [first, second] = conversation.memberIds;
        if (!first || !second) {
          return;
        }
        later(TIMING.typingStarts, () =>
          dispatch({
            type: 'typing',
            conversationId: conversation.id,
            people: [first, second],
          }),
        );
        later(TIMING.typingStarts + TIMING.reply, () => {
          dispatch({
            type: 'typing',
            conversationId: conversation.id,
            people: [second],
          });
          reply(
            conversation.id,
            first,
            GROUP_REPLIES[(step * 2) % GROUP_REPLIES.length]!,
          );
        });
        later(TIMING.typingStarts + TIMING.reply + TIMING.secondReply, () => {
          dispatch({
            type: 'typing',
            conversationId: conversation.id,
            people: [],
          });
          reply(
            conversation.id,
            second,
            GROUP_REPLIES[(step * 2 + 1) % GROUP_REPLIES.length]!,
          );
        });
      }
    };
    return {
      now,
      send(conversationId, {text, artSeeds = [], replyToId}) {
        const trimmed = text.trim();
        const outgoing: Message[] = [];
        const base = now();
        artSeeds.forEach(seed =>
          outgoing.push({
            id: nextId(conversationId),
            conversationId,
            senderId: ME_ID,
            kind: 'image',
            artSeed: seed,
            sentAt: base,
            status: 'sending',
            reactions: [],
            ...(replyToId ? {replyToId} : null),
          }),
        );
        if (trimmed !== '') {
          outgoing.push({
            id: nextId(conversationId),
            conversationId,
            senderId: ME_ID,
            kind: 'text',
            text: trimmed,
            sentAt: base,
            status: 'sending',
            reactions: [],
            ...(replyToId ? {replyToId} : null),
          });
        }
        if (outgoing.length === 0) {
          return;
        }
        outgoing.forEach(message =>
          dispatch({type: 'add', conversationId, message}),
        );
        outgoing.forEach(message => {
          later(TIMING.delivered, () =>
            dispatch({
              type: 'status',
              conversationId,
              messageId: message.id,
              status: 'delivered',
              at: now(),
            }),
          );
          later(TIMING.read, () =>
            dispatch({
              type: 'status',
              conversationId,
              messageId: message.id,
              status: 'read',
              at: now(),
            }),
          );
        });
        const conversation = live.current.conversations.find(
          item => item.id === conversationId,
        );
        if (conversation?.script) {
          later(TIMING.read, () => runScript(conversation));
        }
      },
      react: (conversationId, messageId, emoji) =>
        dispatch({type: 'react', conversationId, messageId, emoji}),
      deleteMessage: (conversationId, messageId) =>
        dispatch({type: 'deleteMessage', conversationId, messageId}),
      markRead: conversationId => dispatch({type: 'read', conversationId}),
      markUnread: conversationId => dispatch({type: 'unread', conversationId}),
      togglePin: conversationId => dispatch({type: 'pin', conversationId}),
      toggleMute: conversationId => dispatch({type: 'mute', conversationId}),
      toggleReceipts: conversationId =>
        dispatch({type: 'receipts', conversationId}),
      remove: conversationId => dispatch({type: 'remove', conversationId}),
      undoRemove: () => dispatch({type: 'undo'}),
      forgetRemoved: () => dispatch({type: 'forget'}),
      setActive: conversationId => dispatch({type: 'active', conversationId}),
      openWith(memberIds) {
        const ids = Array.from(new Set(memberIds));
        const existing = live.current.conversations.find(
          conversation =>
            conversation.memberIds.length === ids.length &&
            ids.every(id => conversation.memberIds.includes(id)) &&
            (ids.length > 1 || !conversation.isGroup),
        );
        if (existing) {
          return existing.id;
        }
        counter.current += 1;
        const conversation: Conversation = {
          id: `new${counter.current}`,
          memberIds: ids,
          isGroup: ids.length > 1,
          isPinned: false,
          isMuted: false,
          category: 'known',
        };
        dispatch({type: 'create', conversation});
        return conversation.id;
      },
    };
  }, []);

  const value = React.useMemo(() => ({state, actions}), [state, actions]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export {conversationTitle};
