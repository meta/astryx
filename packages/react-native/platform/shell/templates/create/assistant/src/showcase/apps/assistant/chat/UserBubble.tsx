// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * One message of yours: the library ChatMessage (`sender="user"`, the name "You" read first but not drawn) with its
 * attachments above the bubble — photos as the library PlaceholderArt, files as library input Chips — and the words in
 * a ChatMessageBubble as library ExpandableText (a long prompt folds to eight lines with an inline "more").
 * Long press → the library ContextMenu: Copy (the clipboard capability; left out when there is no engine) and Edit
 * (fills the composer for edit-and-resend; left out while a reply is being written, R23). Describable rows, so iOS lifts
 * the bubble as the system preview. The ContextMenu adds its own "Message actions" button while a screen reader runs.
 */
import React from 'react';
import {View} from 'react-native';
import {
  ChatMessage,
  ChatMessageBubble,
  Token,
  ContextMenu,
  VisuallyHidden,
  useCopy,
} from '@astryxdesign/react-native';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import type {UserMessage} from '../data';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

const COLLAPSED_LINES = 8;

export const UserBubble = React.memo(function UserBubbleView({
  message,
  canEdit,
  onEdit,
}: {
  message: UserMessage;
  canEdit: boolean;
  onEdit: (message: UserMessage) => void;
}): React.JSX.Element {
  const s = useAssistantStyles();
  const copy = useCopy();
  const items: ContextMenuOption[] = [
    ...(copy.isAvailable && message.text
      ? [
          {
            label: STRINGS.copy,
            icon: 'copy' as const,
            onClick: () => copy.copy(message.text),
          },
        ]
      : []),
    ...(canEdit && message.text
      ? [
          {
            label: STRINGS.edit,
            icon: 'compose' as const,
            onClick: () => onEdit(message),
          },
        ]
      : []),
  ];
  let photo = 0;
  const attachments =
    message.attachments.length > 0 ? (
      <View
        style={s.userAttachments}
        testID={`assistant-user-attachments-${message.id}`}>
        {message.attachments.map(item => {
          if (item.kind === 'file') {
            return (
              <Token
                key={item.id}
                variant="input"
                label={item.name}
                size="sm"
              />
            );
          }
          photo += 1;
          return (
            <View key={item.id} style={s.userPhoto}>
              <PlaceholderArt
                seed={item.seed}
                ratio={1}
                alt={formatMessage(STRINGS.photoAttachment, {
                  index: String(photo),
                })}
              />
            </View>
          );
        })}
      </View>
    ) : null;
  const bubble = message.text ? (
    <ChatMessageBubble id={`assistant-user-${message.id}`}>
      <ExpandableText
        maxLines={COLLAPSED_LINES}
        moreLabel={STRINGS.showMore}
        lessLabel={STRINGS.showLess}>
        {message.text}
      </ExpandableText>
    </ChatMessageBubble>
  ) : null;
  return (
    <ChatMessage
      sender="user"
      name={<VisuallyHidden>{STRINGS.you}</VisuallyHidden>}>
      <View style={s.userLane}>
        {attachments}
        {bubble && items.length > 0 ? (
          <ContextMenu
            id={`assistant-user-menu-${message.id}`}
            label={STRINGS.messageActions}
            items={items}>
            {bubble}
          </ContextMenu>
        ) : (
          bubble
        )}
      </View>
    </ChatMessage>
  );
});
