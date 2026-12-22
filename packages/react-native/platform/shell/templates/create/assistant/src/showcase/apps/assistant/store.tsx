// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The assistant app's session store: the saved chats, the open chat, the one reply being written (the stream driver
 * below reveals it on timers), the model and mode pickers, the settings, and the last deleted chat (Undo). In memory
 * for the session; deterministic from data.ts.
 */
import React from 'react';
import {
  familyFor,
  finishedVersion,
  nextVariant,
  savedConversations,
  titleFor,
} from './data';
import type {
  AssistantMessage,
  Attachment,
  Conversation,
  Message,
  ModeId,
  ModelId,
  ScriptId,
  Version,
} from './data';
import {NOW} from './data';
import {scriptTokens, STREAM_TIMING, thinkingMs} from './stream';

export interface Settings {
  readonly suggestions: boolean;
  readonly streaming: boolean;
  readonly haptics: boolean;
  readonly history: boolean;
  readonly style: 'concise' | 'balanced' | 'detailed';
}
export const DEFAULT_SETTINGS: Settings = {
  suggestions: true,
  streaming: true,
  haptics: true,
  history: true,
  style: 'balanced',
};

export interface StreamTarget {
  readonly conversationId: string;
  readonly messageId: string;
}

export interface AssistantState {
  readonly conversations: readonly Conversation[];
  /** Chats left out of History (sent while "Save chat history" was off). */
  readonly unsaved: readonly string[];
  /** The open chat; null is a new chat with nothing sent yet. */
  readonly activeId: string | null;
  readonly streaming: StreamTarget | null;
  readonly model: ModelId;
  readonly mode: ModeId;
  readonly settings: Settings;
  readonly removed: {
    readonly conversation: Conversation;
    readonly index: number;
  } | null;
  /** The last reply that finished or was stopped (ChatMessageList's announcement reads it), with a serial per finish. */
  readonly finished: (StreamTarget & {readonly serial: number}) | null;
  /** The next id suffix (ids stay deterministic). */
  readonly serial: number;
}

export function initialAssistantState(): AssistantState {
  return {
    conversations: savedConversations(scriptTokens),
    unsaved: [],
    activeId: null,
    streaming: null,
    model: 'standard',
    mode: 'quick',
    settings: DEFAULT_SETTINGS,
    removed: null,
    finished: null,
    serial: 0,
  };
}

export type AssistantAction =
  | {type: 'newChat'}
  | {type: 'open'; id: string}
  | {type: 'send'; text: string; attachments: readonly Attachment[]}
  | {type: 'begin'}
  | {type: 'tick'}
  | {type: 'stop'}
  | {type: 'regenerate'; conversationId: string; messageId: string}
  | {type: 'version'; conversationId: string; messageId: string; index: number}
  | {
      type: 'feedback';
      conversationId: string;
      messageId: string;
      value: 'good' | 'bad';
    }
  | {type: 'edit'; conversationId: string; messageId: string; text: string}
  | {type: 'pin'; id: string}
  | {type: 'remove'; id: string}
  | {type: 'undo'}
  | {type: 'forgetRemoved'}
  | {type: 'clearAll'}
  | {type: 'model'; model: ModelId}
  | {type: 'mode'; mode: ModeId}
  | {type: 'settings'; patch: Partial<Settings>};

/** A reply's first version: thinking (streamed), or finished at once when streaming is off. */
function replyVersion(state: AssistantState, script: ScriptId): Version {
  if (!state.settings.streaming) {
    return finishedVersion(script, scriptTokens(script));
  }
  return {
    script,
    revealed: 0,
    status: 'thinking',
    thoughtMs: thinkingMs(state.mode),
  };
}

/** The stream target for a new reply, or (streaming off) its finish record. */
function started(
  state: AssistantState,
  target: StreamTarget,
  isStreamed: boolean,
): Pick<AssistantState, 'streaming' | 'finished'> {
  return isStreamed
    ? {streaming: target, finished: state.finished}
    : {
        streaming: null,
        finished: {...target, serial: (state.finished?.serial ?? 0) + 1},
      };
}

function mapConversation(
  state: AssistantState,
  id: string,
  run: (conversation: Conversation) => Conversation,
): AssistantState {
  return {
    ...state,
    conversations: state.conversations.map(conversation =>
      conversation.id === id ? run(conversation) : conversation,
    ),
  };
}

function mapAssistant(
  conversation: Conversation,
  id: string,
  run: (message: AssistantMessage) => AssistantMessage,
): Conversation {
  return {
    ...conversation,
    messages: conversation.messages.map(message =>
      message.id === id && message.role === 'assistant'
        ? run(message)
        : message,
    ),
  };
}

function currentVersion(message: AssistantMessage): Version {
  return message.versions[message.versionIndex]!;
}

function findMessage(
  state: AssistantState,
  target: StreamTarget | null,
): AssistantMessage | undefined {
  if (!target) {
    return undefined;
  }
  const message = state.conversations
    .find(item => item.id === target.conversationId)
    ?.messages.find(item => item.id === target.messageId);
  return message?.role === 'assistant' ? message : undefined;
}

/** The version the stream driver is writing, if any. */
export function streamingVersion(state: AssistantState): Version | undefined {
  const message = findMessage(state, state.streaming);
  return message ? currentVersion(message) : undefined;
}

/** Advances the written version and ends the stream when the script is all shown or `status` is final. */
function advance(
  state: AssistantState,
  run: (version: Version) => Version,
): AssistantState {
  const target = state.streaming;
  if (!target) {
    return state;
  }
  let finished = false;
  const next = mapConversation(state, target.conversationId, conversation =>
    mapAssistant(conversation, target.messageId, message => {
      const versions = message.versions.map((version, index) => {
        if (index !== message.versionIndex) {
          return version;
        }
        const updated = run(version);
        finished = updated.status === 'done' || updated.status === 'stopped';
        return updated;
      });
      return {...message, versions};
    }),
  );
  return finished
    ? {
        ...next,
        streaming: null,
        finished: {...target, serial: (state.finished?.serial ?? 0) + 1},
      }
    : next;
}

export function assistantReducer(
  state: AssistantState,
  action: AssistantAction,
): AssistantState {
  switch (action.type) {
    case 'newChat':
      return {...state, activeId: null};
    case 'open':
      return {...state, activeId: action.id};
    case 'send': {
      const text = action.text.trim();
      if ((text === '' && action.attachments.length === 0) || state.streaming) {
        return state;
      }
      const serial = state.serial + 1;
      const script = familyFor(text).variants[0]!;
      const user: Message = {
        id: `m${serial}-u`,
        role: 'user',
        text,
        attachments: action.attachments,
      };
      const reply: AssistantMessage = {
        id: `m${serial}-a`,
        role: 'assistant',
        versions: [replyVersion(state, script)],
        versionIndex: 0,
        feedback: null,
      };
      const isStreamed = reply.versions[0]!.status === 'thinking';
      const existing = state.activeId
        ? state.conversations.find(item => item.id === state.activeId)
        : undefined;
      if (existing) {
        const next = mapConversation(state, existing.id, conversation => ({
          ...conversation,
          updatedAt: NOW,
          messages: [...conversation.messages, user, reply],
        }));
        return {
          ...next,
          serial,
          ...started(
            state,
            {conversationId: existing.id, messageId: reply.id},
            isStreamed,
          ),
        };
      }
      const id = `n${serial}`;
      const conversation: Conversation = {
        id,
        title: titleFor(
          text ||
            action.attachments
              .map(item => (item.kind === 'file' ? item.name : ''))
              .join(' '),
        ),
        updatedAt: NOW,
        isPinned: false,
        messages: [user, reply],
      };
      return {
        ...state,
        serial,
        conversations: [conversation, ...state.conversations],
        unsaved: state.settings.history
          ? state.unsaved
          : [...state.unsaved, id],
        activeId: id,
        ...started(
          state,
          {conversationId: id, messageId: reply.id},
          isStreamed,
        ),
      };
    }
    case 'begin':
      return advance(state, version =>
        version.status === 'thinking'
          ? {...version, status: 'streaming'}
          : version,
      );
    case 'tick':
      return advance(state, version => {
        if (version.status !== 'streaming') {
          return version;
        }
        const total = scriptTokens(version.script);
        const revealed = Math.min(
          total,
          version.revealed + STREAM_TIMING.tokensPerTick,
        );
        return {
          ...version,
          revealed,
          status: revealed >= total ? 'done' : 'streaming',
        };
      });
    case 'stop':
      return advance(state, version => ({...version, status: 'stopped'}));
    case 'regenerate': {
      if (state.streaming) {
        return state;
      }
      const next = mapConversation(state, action.conversationId, conversation =>
        mapAssistant(conversation, action.messageId, message => {
          const script = nextVariant(currentVersion(message).script);
          const versions = [...message.versions, replyVersion(state, script)];
          return {
            ...message,
            versions,
            versionIndex: versions.length - 1,
            feedback: null,
          };
        }),
      );
      const message = findMessage(next, {
        conversationId: action.conversationId,
        messageId: action.messageId,
      });
      const isStreamed = message
        ? currentVersion(message).status === 'thinking'
        : false;
      return {
        ...next,
        ...started(
          state,
          {conversationId: action.conversationId, messageId: action.messageId},
          isStreamed,
        ),
      };
    }
    case 'version': {
      if (state.streaming?.messageId === action.messageId) {
        return state;
      }
      return mapConversation(state, action.conversationId, conversation =>
        mapAssistant(conversation, action.messageId, message => ({
          ...message,
          versionIndex: Math.max(
            0,
            Math.min(message.versions.length - 1, action.index),
          ),
        })),
      );
    }
    case 'feedback':
      return mapConversation(state, action.conversationId, conversation =>
        mapAssistant(conversation, action.messageId, message => ({
          ...message,
          feedback: message.feedback === action.value ? null : action.value,
        })),
      );
    case 'edit': {
      const text = action.text.trim();
      if (text === '' || state.streaming) {
        return state;
      }
      const serial = state.serial + 1;
      const script = familyFor(text).variants[0]!;
      const reply: AssistantMessage = {
        id: `m${serial}-a`,
        role: 'assistant',
        versions: [replyVersion(state, script)],
        versionIndex: 0,
        feedback: null,
      };
      let found = false;
      const next = mapConversation(
        state,
        action.conversationId,
        conversation => {
          const index = conversation.messages.findIndex(
            message =>
              message.id === action.messageId && message.role === 'user',
          );
          if (index < 0) {
            return conversation;
          }
          found = true;
          const edited = {
            ...(conversation.messages[index] as Extract<
              Message,
              {role: 'user'}
            >),
            text,
          };
          return {
            ...conversation,
            updatedAt: NOW,
            messages: [...conversation.messages.slice(0, index), edited, reply],
          };
        },
      );
      if (!found) {
        return state;
      }
      const isStreamed = reply.versions[0]!.status === 'thinking';
      return {
        ...next,
        serial,
        ...started(
          state,
          {conversationId: action.conversationId, messageId: reply.id},
          isStreamed,
        ),
      };
    }
    case 'pin':
      return mapConversation(state, action.id, conversation => ({
        ...conversation,
        isPinned: !conversation.isPinned,
      }));
    case 'remove': {
      const index = state.conversations.findIndex(
        conversation => conversation.id === action.id,
      );
      if (index < 0) {
        return state;
      }
      const conversation = state.conversations[index]!;
      return {
        ...state,
        conversations: state.conversations.filter(
          item => item.id !== action.id,
        ),
        activeId: state.activeId === action.id ? null : state.activeId,
        streaming:
          state.streaming?.conversationId === action.id
            ? null
            : state.streaming,
        removed: {conversation, index},
      };
    }
    case 'undo': {
      if (!state.removed) {
        return state;
      }
      const conversations = [...state.conversations];
      conversations.splice(state.removed.index, 0, state.removed.conversation);
      return {...state, conversations, removed: null};
    }
    case 'forgetRemoved':
      return state.removed ? {...state, removed: null} : state;
    case 'clearAll':
      return {
        ...state,
        conversations: [],
        unsaved: [],
        activeId: null,
        streaming: null,
        removed: null,
        finished: null,
      };
    case 'model':
      return {...state, model: action.model};
    case 'mode':
      return {...state, mode: action.mode};
    case 'settings':
      return {...state, settings: {...state.settings, ...action.patch}};
  }
}

export interface AssistantActions {
  newChat(): void;
  open(id: string): void;
  send(text: string, attachments: readonly Attachment[]): void;
  stop(): void;
  regenerate(conversationId: string, messageId: string): void;
  setVersion(conversationId: string, messageId: string, index: number): void;
  feedback(
    conversationId: string,
    messageId: string,
    value: 'good' | 'bad',
  ): void;
  edit(conversationId: string, messageId: string, text: string): void;
  togglePin(id: string): void;
  remove(id: string): void;
  undo(): void;
  forgetRemoved(): void;
  clearAll(): void;
  setModel(model: ModelId): void;
  setMode(mode: ModeId): void;
  setSettings(patch: Partial<Settings>): void;
}

interface AssistantContextValue {
  readonly state: AssistantState;
  readonly actions: AssistantActions;
}

const AssistantContext = React.createContext<AssistantContextValue | null>(
  null,
);

/**
 * The stream driver: while a reply is thinking it waits out the thinking phase, then reveals tokens on an interval
 * until the script is shown (or Stop ends it). One reply at a time; it keeps running when the chat is not on screen.
 */
function useStreamDriver(
  state: AssistantState,
  dispatch: React.Dispatch<AssistantAction>,
): void {
  const version = streamingVersion(state);
  const phase = version?.status;
  const key = state.streaming
    ? `${state.streaming.messageId}:${version?.script ?? ''}`
    : null;
  const thoughtMs = version?.thoughtMs ?? 0;
  React.useEffect(() => {
    if (key === null) {
      return undefined;
    }
    if (phase === 'thinking') {
      const timer = setTimeout(() => dispatch({type: 'begin'}), thoughtMs);
      return () => clearTimeout(timer);
    }
    if (phase === 'streaming') {
      const timer = setInterval(
        () => dispatch({type: 'tick'}),
        STREAM_TIMING.tickMs,
      );
      return () => clearInterval(timer);
    }
    return undefined;
  }, [key, phase, thoughtMs, dispatch]);
}

export function AssistantProvider({
  children,
  initialState,
}: {
  children: React.ReactNode;
  initialState?: AssistantState;
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(
    assistantReducer,
    initialState ?? null,
    seed => seed ?? initialAssistantState(),
  );
  useStreamDriver(state, dispatch);
  const actions = React.useMemo<AssistantActions>(
    () => ({
      newChat: () => dispatch({type: 'newChat'}),
      open: id => dispatch({type: 'open', id}),
      send: (text, attachments) => dispatch({type: 'send', text, attachments}),
      stop: () => dispatch({type: 'stop'}),
      regenerate: (conversationId, messageId) =>
        dispatch({type: 'regenerate', conversationId, messageId}),
      setVersion: (conversationId, messageId, index) =>
        dispatch({type: 'version', conversationId, messageId, index}),
      feedback: (conversationId, messageId, value) =>
        dispatch({type: 'feedback', conversationId, messageId, value}),
      edit: (conversationId, messageId, text) =>
        dispatch({type: 'edit', conversationId, messageId, text}),
      togglePin: id => dispatch({type: 'pin', id}),
      remove: id => dispatch({type: 'remove', id}),
      undo: () => dispatch({type: 'undo'}),
      forgetRemoved: () => dispatch({type: 'forgetRemoved'}),
      clearAll: () => dispatch({type: 'clearAll'}),
      setModel: model => dispatch({type: 'model', model}),
      setMode: mode => dispatch({type: 'mode', mode}),
      setSettings: patch => dispatch({type: 'settings', patch}),
    }),
    [],
  );
  const value = React.useMemo(() => ({state, actions}), [state, actions]);
  return (
    <AssistantContext.Provider value={value}>
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant(): AssistantContextValue {
  const value = React.useContext(AssistantContext);
  if (!value) {
    throw new Error('useAssistant needs an AssistantProvider');
  }
  return value;
}

/** The open chat, if any. */
export function activeConversation(
  state: AssistantState,
): Conversation | undefined {
  return state.activeId
    ? state.conversations.find(
        conversation => conversation.id === state.activeId,
      )
    : undefined;
}

/** The chats History lists (saved ones), newest first. */
export function listedConversations(state: AssistantState): Conversation[] {
  return state.conversations
    .filter(conversation => !state.unsaved.includes(conversation.id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
