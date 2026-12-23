// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The thread's rows from a conversation's messages, oldest first: day dividers (a new day or an hour's pause), the
 * unread divider before the first unread message (counted when the thread opened), and each message's run position
 * (first · middle · last, or alone) against its neighbours from the same sender within five minutes.
 */
import type {ChatMessageBubbleProps} from '@astryxdesign/react-native';
import {ME_ID, personById} from '../data';
import type {Conversation, Message} from '../data';
import {STRINGS} from '../strings';
import {DIVIDER_GAP, dividerWords, GROUP_GAP, daysBetween} from '../time';
import type {RowModel} from './MessageRow';

/** A bubble's place in its sender's run (the library ChatMessageBubble's `group`). */
export type BubbleGroup = NonNullable<ChatMessageBubbleProps['group']>;

/** The run positions that draw a tail: the last bubble of a run, or a lone bubble. */
export function hasTail(group: BubbleGroup | undefined): boolean {
  return group === undefined || group === 'last';
}

export type ThreadRow =
  | {readonly kind: 'divider'; readonly key: string; readonly label: string}
  | {readonly kind: 'unread'; readonly key: string; readonly count: number}
  | {readonly kind: 'message'; readonly key: string; readonly model: RowModel};

function breaksBetween(
  previous: Message | undefined,
  message: Message,
): boolean {
  if (!previous) {
    return true;
  }
  return (
    message.sentAt - previous.sentAt > DIVIDER_GAP ||
    daysBetween(previous.sentAt, message.sentAt) !== 0
  );
}

function joins(a: Message | undefined, b: Message | undefined): boolean {
  if (!a || !b) {
    return false;
  }
  return (
    a.senderId === b.senderId &&
    Math.abs(b.sentAt - a.sentAt) <= GROUP_GAP &&
    !breaksBetween(a, b)
  );
}

export function buildThreadRows(
  messages: readonly Message[],
  conversation: Conversation,
  now: number,
  unreadAtOpen: number,
): ThreadRow[] {
  const rows: ThreadRow[] = [];
  const firstUnread = unreadAtOpen > 0 ? messages.length - unreadAtOpen : -1;
  let lastOwn = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]!.senderId === ME_ID) {
      lastOwn = index;
      break;
    }
  }
  const byId = new Map(messages.map(message => [message.id, message]));
  messages.forEach((message, index) => {
    const previous = messages[index - 1];
    const next = messages[index + 1];
    if (breaksBetween(previous, message)) {
      rows.push({
        kind: 'divider',
        key: `divider-${message.id}`,
        label: dividerWords(message.sentAt, now),
      });
    }
    if (index === firstUnread) {
      rows.push({kind: 'unread', key: 'unread-divider', count: unreadAtOpen});
    }
    const withPrevious = joins(previous, message) && index !== firstUnread;
    const withNext = joins(message, next) && index + 1 !== firstUnread;
    const group: BubbleGroup | undefined =
      withPrevious && withNext
        ? 'middle'
        : withPrevious
          ? 'last'
          : withNext
            ? 'first'
            : undefined;
    const isMine = message.senderId === ME_ID;
    const sender = isMine ? undefined : personById(message.senderId);
    const quoted = message.replyToId ? byId.get(message.replyToId) : undefined;
    rows.push({
      kind: 'message',
      key: message.id,
      model: {
        message,
        sender,
        isMine,
        group,
        isNameShown: conversation.isGroup && !isMine && !withPrevious,
        gutter:
          conversation.isGroup && !isMine
            ? withNext
              ? 'space'
              : 'avatar'
            : 'none',
        isRunStart: !withPrevious,
        isReceiptShown: index === lastOwn,
        replyTo: quoted
          ? {
              name:
                quoted.senderId === ME_ID
                  ? STRINGS.you
                  : (personById(quoted.senderId)?.name ?? ''),
              text:
                quoted.kind === 'image'
                  ? STRINGS.photoPreview
                  : (quoted.text ?? ''),
            }
          : undefined,
      },
    });
  });
  return rows;
}
