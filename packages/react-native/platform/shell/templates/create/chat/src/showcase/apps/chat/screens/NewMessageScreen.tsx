// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * New message: a full-height form-sheet route (HIG: compose sheets take the large detent), topped by the library
 * AppHeader's inline bar as iOS Messages' compose sheet is: the title centred at the bar-title size (it fits whole: the
 * display type cut it to "New messa…" between two fixed side columns) and a glass close button trailing, an
 * IconButton in the AppHeader's endContent (the bar's look: the Large Content Viewer, the narrow-bar title placement). The library Tokenizer as the "To" field
 * (people as tokens, matches on typing, suggestions on focus), the people as tappable suggestions below it, and the
 * library ChatComposer docked at the bottom (ChatLayout). As Messages, the sheet opens without a warning: Send stays
 * disabled until there is a recipient, and "Add someone to send" shows only if a send is tried without one (the
 * keyboard's Send key). Sending opens (or creates) the conversation with those
 * people and replaces the sheet with that thread. With a recipient or words entered, leaving (the close button, swipe
 * down, Android back) is held (`usePreventRemove`, the native sheet's dismiss prevented on iOS) and an action sheet
 * (library BottomSheet) asks: Discard message / Keep editing (HIG › Sheets, Action sheets). The library's ChatLayout
 * docks the composer, riding the keyboard's own curve on iOS.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import {
  BottomSheet,
  Button,
  ChatComposer,
  ChatLayout,
  ChatSendButton,
  AppHeader,
  IconButton,
  Item,
  LayerProvider,
  Text,
  Tokenizer,
  VStack,
} from '@astryxdesign/react-native';
import type {
  TokenizerItem,
  TokenizerSearchSource,
} from '@astryxdesign/react-native';
import {ToneAvatar} from '../_standins/ToneAvatar';
import {PEOPLE} from '../data';
import type {ChatScreenProps} from '../nav';
import {useChat} from '../store';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';
import {usePreventRemove} from '../../../../nav';
import type {NavigationAction} from '../../../../nav';
import {headerEnd} from '../../../../sdk-transition/root';

const SOURCE: TokenizerSearchSource = {
  search: query => {
    const q = query.trim().toLocaleLowerCase();
    return PEOPLE.filter(person =>
      person.name.toLocaleLowerCase().includes(q),
    ).map(person => ({id: person.id, label: person.name}));
  },
  bootstrap: () =>
    PEOPLE.slice(0, 8).map(person => ({id: person.id, label: person.name})),
};

export function NewMessageScreen({
  navigation,
}: ChatScreenProps<'NewMessage'>): React.JSX.Element {
  const s = useChatStyles();
  const {actions} = useChat();
  const [to, setTo] = React.useState<ReadonlyArray<TokenizerItem>>([]);
  const [draft, setDraft] = React.useState('');
  const [held, setHeld] = React.useState<NavigationAction | null>(null);
  const [leave, setLeave] = React.useState<NavigationAction | null>(null);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  // A send tried with nobody in "To" (the keyboard's Send key: the Send button stays disabled until a recipient exists).
  const [triedWithoutRecipient, setTriedWithoutRecipient] =
    React.useState(false);
  const isDirty =
    (to.length > 0 || draft.trim() !== '') && leave === null && sentTo === null;
  usePreventRemove(isDirty, ({data}) => setHeld(data.action));
  // Once the hold is lifted (a re-render later), carry out the leave or the switch to the thread.
  React.useEffect(() => {
    if (leave) {
      navigation.dispatch(leave);
    }
  }, [leave, navigation]);
  React.useEffect(() => {
    // The sheet becomes the conversation (as iOS Messages' compose does): one replace, so the stack is list → thread.
    if (sentTo) {
      navigation.replace('Thread', {id: sentTo});
    }
  }, [sentTo, navigation]);
  // A recipient answers the warning: removing them later does not bring it back without a new attempt.
  React.useEffect(() => {
    if (to.length > 0) {
      setTriedWithoutRecipient(false);
    }
  }, [to.length]);
  const add = (id: string, label: string) =>
    setTo(current =>
      current.some(item => item.id === id)
        ? current
        : [...current, {id, label}],
    );
  // The composer submits its newest text, even when the Return runs before the last keystroke's render.
  const send = (text: string) => {
    if (to.length === 0) {
      setTriedWithoutRecipient(true);
      return;
    }
    if (text.trim() === '') {
      return;
    }
    const id = actions.openWith(to.map(item => item.id));
    actions.send(id, {text});
    setDraft('');
    setSentTo(id);
  };
  const suggestions = PEOPLE.filter(
    person => !to.some(item => item.id === person.id),
  );
  // A form sheet is its own native view controller above the app's layer host, so it hosts its own layers (the
  // Tokenizer's suggestions menu would otherwise open under the sheet).
  return (
    <LayerProvider>
      <View style={s.sheetFrame} testID="messages-new">
        <AppHeader
          id="messages-new-header"
          titleDisplayMode="inline"
          placement="inline"
          scrollEdge="none"
          title={STRINGS.newMessage}
          {...headerEnd(
            <IconButton
              id="messages-new-cancel"
              label={STRINGS.cancel}
              icon="close"
              onClick={() => navigation.goBack()}
            />,
            {
              id: 'messages-new-cancel',
              label: STRINGS.cancel,
              icon: 'close',
              onClick: () => navigation.goBack(),
            },
          )}
        />
        <View style={s.toField}>
          <Tokenizer
            id="messages-new-to"
            label={STRINGS.to}
            searchSource={SOURCE}
            value={to}
            onChange={setTo}
            placeholder={STRINGS.toPlaceholder}
            hasEntriesOnFocus
            debounceMs={0}
          />
        </View>
        <ChatLayout
          density="compact"
          composer={
            <ChatComposer
              id="messages-new-composer"
              value={draft}
              onChange={setDraft}
              onSubmit={send}
              placeholder={STRINGS.composerPlaceholder}
              density="compact"
              // Typing is allowed before choosing people (as Messages); only Send waits for a recipient.
              {...(to.length === 0
                ? {
                    // VoiceOver says why Send is dimmed.
                    sendButton: (
                      <ChatSendButton
                        size="sm"
                        isDisabled
                        accessibilityHint={STRINGS.sendToNobody}
                      />
                    ),
                  }
                : null)}
              {...(to.length === 0 && triedWithoutRecipient
                ? {
                    status: {
                      type: 'warning' as const,
                      message: STRINGS.sendToNobody,
                    },
                  }
                : null)}
            />
          }>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.suggestions}>
            <View style={s.sectionLabel}>
              <Text type="supporting" color="secondary" weight="semibold">
                {STRINGS.suggestions}
              </Text>
            </View>
            {suggestions.map(person => (
              <Item
                key={person.id}
                id={`messages-suggest-${person.id}`}
                label={person.name}
                startContent={<ToneAvatar person={person} size="md" />}
                onClick={() => add(person.id, person.name)}
              />
            ))}
          </ScrollView>
        </ChatLayout>
        <BottomSheet
          isOpen={held !== null}
          onOpenChange={open => (open ? null : setHeld(null))}
          label={STRINGS.discardTitle}
          height="hug"
          closeButton="hidden"
          id="messages-discard-sheet">
          <VStack gap={2}>
            <Text type="label" weight="semibold" justify="center">
              {STRINGS.discardTitle}
            </Text>
            <Button
              id="messages-discard"
              label={STRINGS.discard}
              variant="destructive"
              width="fill"
              onClick={() => {
                setLeave(held);
                setHeld(null);
              }}
            />
            <Button
              id="messages-keep-editing"
              label={STRINGS.keepEditing}
              variant="secondary"
              width="fill"
              onClick={() => setHeld(null)}
            />
          </VStack>
        </BottomSheet>
      </View>
    </LayerProvider>
  );
}
