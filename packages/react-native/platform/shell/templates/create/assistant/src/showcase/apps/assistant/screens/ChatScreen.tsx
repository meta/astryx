// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Chat: the app's stack root. The header (native stack, compact) carries
 * - leading: History (the theme's `clock` glyph on iOS; `menu` on Android, as Material's navigation-drawer button) → the
 *   history panel (history/HistoryPanel.tsx);
 * - the title: the model picker. iOS: a library DropdownMenu in the system bar's title slot whose button is the model's
 *   name with a chevron and whose rows are a radio group (a native pull-down UIMenu through the system menu host);
 *   Android: the drawn header's title menu with the same rows. A change plays `select`;
 * - trailing: New chat (`compose`) and More (a header menu: Voice mode and Settings…, a form sheet route).
 * The page is the library ChatLayout (composer docked, scroll-to-latest pill) around the library ChatMessageList
 * (a plain list in document order resting at its end — not inverted; `isStreaming` while a reply is written), or — before the first message — the new
 * chat's greeting and suggestion chips in ChatLayout's `emptyState`. A finished or stopped reply is announced once by
 * the list (`announceOnComplete`, with the app's words: "Reply finished. …"), streamed or shown at once; the list is
 * keyed by the chat so leaving a chat mid-reply announces nothing. The library docks the composer (ChatLayout's
 * KeyboardAccessoryView rides the keyboard's own curve on iOS).
 * Header (M4): the navigation tier's chat options (`chatScreenOptions`) and the shared transcript scroll component
 * (`transcriptScrollComponent`: the legacy marker on Android; on iOS the screen's scroll target, so the system bar's soft
 * edge follows the list's top — what the earlier inverted transcript could not give it: UIKit laid the bar's effect over
 * its whole frame, the "white veil" (iOS 26+), and an opaque bar was the workaround).
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {
  AppHeader,
  ChatLayout,
  ChatMessageList,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  IconButton,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import type {DropdownMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {AssistantReply} from '../chat/AssistantReply';
import {Composer} from '../chat/Composer';
import {NewChat} from '../chat/NewChat';
import {UserBubble} from '../chat/UserBubble';
import {FILE_NAMES, MODELS, modelById, SCRIPTS} from '../data';
import type {
  Attachment,
  ModeId,
  ModelId,
  Suggestion,
  UserMessage,
} from '../data';
import {HistoryPanel} from '../history/HistoryPanel';
import type {AssistantScreenProps} from '../nav';
import {activeConversation, useAssistant} from '../store';
import type {AssistantState} from '../store';
import {revealParts, spokenText} from '../stream';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';
import {
  StackHeaderButton,
  chatScreenOptions,
  stackHeaderOptions,
} from '../../../../nav';
import {transcriptScrollComponent} from '../../../shared/transcriptScroll';

/** The header title: the model picker (made outside any component; `onChange` from the screen). */
export function ModelPicker({
  model,
  onChange,
}: {
  model: ModelId;
  onChange: (model: ModelId) => void;
}): React.JSX.Element {
  const name = modelById(model).name;
  return (
    <DropdownMenu
      id="assistant-model"
      items={[]}
      button={{label: name, variant: 'ghost', size: 'sm'}}
      alignment="center"
      placement="below">
      <DropdownMenuRadioGroup
        label={STRINGS.model}
        value={model}
        onChange={next => onChange(next as ModelId)}>
        {MODELS.map(item => (
          <DropdownMenuRadioItem
            key={item.id}
            value={item.id}
            label={item.name}
            description={item.description}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}

function modelTitle(
  model: ModelId,
  onChange: (model: ModelId) => void,
): () => React.JSX.Element {
  return () => <ModelPicker model={model} onChange={onChange} />;
}

/**
 * The model picker as the drawn header's title menu (Android): the model's name is the title, and the menu, under its
 * Model heading, checks the current model. iOS shows ModelPicker in the system bar's title slot.
 */
function modelTitleMenu(
  model: ModelId,
  onChange: (model: ModelId) => void,
): DropdownMenuOption[] {
  return [
    {
      type: 'section',
      title: STRINGS.model,
      items: MODELS.map(item => ({
        id: item.id,
        label: item.name,
        description: item.description,
        isChecked: item.id === model,
        onClick: () => onChange(item.id),
      })),
    },
  ];
}

/**
 * The chat's header, the screen's AppHeader (a menu on a bar item and Android's title menu are beyond the composed
 * header's buttons): New chat and the More menu trailing (the theme's glyphs, drawn as SF Symbols and tinted by the bar
 * on iOS); History leading on Android. iOS keeps ModelPicker in the system bar's title slot (`headerTitle`) and History in
 * the composed header (`historyButton`), whose bar button keeps its hint.
 */
function ChatHeader({
  model,
  onModel,
  onHistory,
  onNew,
  onVoice,
  onSettings,
}: {
  model: ModelId;
  onModel: (model: ModelId) => void;
  onHistory: () => void;
  onNew: () => void;
  onVoice: () => void;
  onSettings: () => void;
}): React.JSX.Element {
  const isIOS = Platform.OS === 'ios';
  const more = (
    <DropdownMenu
      key="more"
      id="assistant-more"
      items={[
        {
          id: 'voice',
          label: STRINGS.voiceMode,
          icon: isIOS ? 'audioLines' : 'speakerWave',
          onClick: onVoice,
        },
        {
          id: 'settings',
          label: STRINGS.settingsMenu,
          icon: 'settings',
          onClick: onSettings,
        },
      ]}
      renderTrigger={trigger => (
        <IconButton
          icon={isIOS ? 'moreHorizontal' : 'moreVertical'}
          label={STRINGS.more}
          onClick={trigger.onClick}
        />
      )}
    />
  );
  const newChat = (
    <IconButton
      key="new"
      id="assistant-new-chat-button"
      icon="compose"
      label={STRINGS.newChat}
      onClick={onNew}
    />
  );
  return (
    <AppHeader
      id="assistant-chat-header"
      title={isIOS ? STRINGS.chatTitle : modelById(model).name}
      {...(isIOS ? null : {titleMenu: modelTitleMenu(model, onModel)})}
      {...(isIOS
        ? null
        : {
            startContent: (
              <IconButton
                id="assistant-history-button"
                icon="menu"
                label={STRINGS.history}
                onClick={onHistory}
              />
            ),
          })}
      // Leading to trailing. iOS: More, then New chat at the trailing edge; Android: New chat, then the overflow menu at the
      // trailing edge (Material's order).
      endContent={isIOS ? [more, newChat] : [newChat, more]}
    />
  );
}

/** iOS: History leading, in the system bar (the composed header's button, with its hint). */
function historyButton(onHistory: () => void): React.JSX.Element {
  return (
    <StackHeaderButton
      id="assistant-history-button"
      label={STRINGS.history}
      icon={{glyph: 'clock'}}
      accessibilityLabel={STRINGS.history}
      accessibilityHint={STRINGS.historyHint}
      onClick={onHistory}
    />
  );
}

/** The words to announce for the last finished reply (keyed by its finish, so a repeat reply still announces). */
export interface ReplyAnnouncement {
  readonly key: string;
  readonly text: string;
}

/** The announcement for the last finished reply in the open chat ("Reply finished. …"), or null. */
export function replyAnnouncement(
  state: AssistantState,
): ReplyAnnouncement | null {
  const finished = state.finished;
  if (!finished || finished.conversationId !== state.activeId) {
    return null;
  }
  const message = state.conversations
    .find(item => item.id === finished.conversationId)
    ?.messages.find(item => item.id === finished.messageId);
  if (!message || message.role !== 'assistant') {
    return null;
  }
  const version = message.versions[message.versionIndex]!;
  const words = spokenText(
    version.status === 'done'
      ? SCRIPTS[version.script]
      : revealParts(SCRIPTS[version.script], version.revealed),
  );
  return {
    key: `${finished.serial}`,
    text: formatMessage(
      version.status === 'stopped'
        ? STRINGS.replyStopped
        : STRINGS.replyFinished,
      {text: words},
    ),
  };
}

export function ChatScreen({
  navigation,
}: AssistantScreenProps<'Chat'>): React.JSX.Element {
  const a = useAstryx();
  const s = useAssistantStyles();
  const haptics = useHaptics();
  const {state, actions} = useAssistant();
  const active = activeConversation(state);
  const [draft, setDraft] = React.useState('');
  const [attachments, setAttachments] = React.useState<Attachment[]>([]);
  const [editing, setEditing] = React.useState<UserMessage | null>(null);
  const [isHistoryOpen, setHistoryOpen] = React.useState(false);
  const counter = React.useRef({photo: 0, file: 0, id: 0});
  const hapticsOn = state.settings.haptics;
  const isStreaming = state.streaming !== null;

  // Switching chats (History, New chat) starts a clean composer.
  React.useEffect(() => {
    setEditing(null);
    setAttachments([]);
    setDraft('');
  }, [state.activeId]);

  const onModel = React.useCallback(
    (model: ModelId) => {
      if (model === state.model) {
        return;
      }
      actions.setModel(model);
      if (hapticsOn) {
        haptics.select();
      }
    },
    [actions, haptics, hapticsOn, state.model],
  );
  const onMode = (mode: ModeId) => {
    if (mode === state.mode) {
      return;
    }
    actions.setMode(mode);
    if (hapticsOn) {
      haptics.select();
    }
  };
  const openHistory = React.useCallback(() => setHistoryOpen(true), []);
  const newChat = React.useCallback(() => actions.newChat(), [actions]);
  const openVoice = React.useCallback(
    () => navigation.navigate('Voice'),
    [navigation],
  );
  const openSettings = React.useCallback(
    () => navigation.navigate('Settings'),
    [navigation],
  );

  React.useLayoutEffect(() => {
    navigation.setOptions({
      ...chatScreenOptions(a),
      ...(Platform.OS === 'ios'
        ? {
            headerTitle: modelTitle(state.model, onModel),
            ...stackHeaderOptions({startContent: historyButton(openHistory)}),
          }
        : null),
    });
  }, [navigation, a, state.model, onModel, openHistory]);

  const attach = (kind: 'photo' | 'file') => {
    const next = counter.current;
    next.id += 1;
    if (kind === 'photo') {
      next.photo += 1;
      setAttachments(current => [
        ...current,
        {
          kind: 'photo',
          id: `a${next.id}`,
          seed: `assistant-photo-${next.photo}`,
        },
      ]);
    } else {
      const name = FILE_NAMES[next.file % FILE_NAMES.length]!;
      next.file += 1;
      setAttachments(current => [
        ...current,
        {kind: 'file', id: `a${next.id}`, name},
      ]);
    }
  };
  const send = () => {
    if (isStreaming) {
      return;
    }
    if (editing && active) {
      if (draft.trim() === '') {
        return;
      }
      actions.edit(active.id, editing.id, draft);
      setEditing(null);
      setDraft('');
      return;
    }
    if (draft.trim() === '' && attachments.length === 0) {
      return;
    }
    actions.send(draft, attachments);
    setDraft('');
    setAttachments([]);
  };
  const onEdit = React.useCallback((message: UserMessage) => {
    setEditing(message);
    setDraft(message.text);
  }, []);
  const onSuggestion = (suggestion: Suggestion) => setDraft(suggestion.prompt);

  const streamingHere =
    state.streaming !== null && state.streaming.conversationId === active?.id;
  const messages = active?.messages ?? [];
  return (
    <View style={s.screen} testID="assistant-chat">
      <ChatHeader
        model={state.model}
        onModel={onModel}
        onHistory={openHistory}
        onNew={newChat}
        onVoice={openVoice}
        onSettings={openSettings}
      />
      <ChatLayout
        density="balanced"
        emptyState={
          <NewChat
            hasSuggestions={state.settings.suggestions}
            onSuggestion={onSuggestion}
          />
        }
        composer={
          <Composer
            value={draft}
            onChange={setDraft}
            onSend={send}
            onStop={actions.stop}
            isStreaming={isStreaming}
            attachments={editing ? [] : attachments}
            onAttach={attach}
            onRemoveAttachment={id =>
              setAttachments(current => current.filter(item => item.id !== id))
            }
            isEditing={editing !== null}
            onCancelEdit={() => {
              setEditing(null);
              setDraft('');
            }}
            onVoice={openVoice}
            mode={state.mode}
            onMode={onMode}
          />
        }>
        {active && messages.length > 0 ? (
          <ChatMessageList
            key={active.id}
            id="assistant-list"
            density="balanced"
            isStreaming={streamingHere}
            announceOnComplete={replyAnnouncement(state)?.text ?? true}
            {...(transcriptScrollComponent
              ? {renderScrollComponent: transcriptScrollComponent}
              : null)}>
            {messages.map(message =>
              message.role === 'user' ? (
                <UserBubble
                  key={message.id}
                  message={message}
                  canEdit={!isStreaming}
                  onEdit={onEdit}
                />
              ) : (
                <AssistantReply
                  key={message.id}
                  conversationId={active.id}
                  message={message}
                  isBusy={isStreaming}
                />
              ),
            )}
          </ChatMessageList>
        ) : null}
      </ChatLayout>
      <HistoryPanel isOpen={isHistoryOpen} onOpenChange={setHistoryOpen} />
    </View>
  );
}
