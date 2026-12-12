// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Chat app's own words (owned by this folder's builder). Templates fill with the library's
// `formatMessage` ({name}-style placeholders). Mock message text lives in data.ts; these are the app's UI words.
export const STRINGS = {
  name: 'Chat',
  description: 'Conversations, message bubbles and a composer',

  // Conversations (the stack root)
  title: 'Chat',
  searchPlaceholder: 'Search',
  filters: 'Filters',
  filtersLabel: 'Filters, {summary}',
  filterAll: 'All messages',
  filterUnread: 'Unread only',
  filterUnknown: 'Unknown senders',
  filterTransactions: 'Transactions',
  filterPromotions: 'Promotions',
  filtersCustom: 'Filtered',
  compose: 'New message',
  composeShort: 'New',
  pinned: 'Pinned',
  messages: 'Messages',
  searchConversations: 'Conversations',
  searchMessages: 'Messages',
  noResultsTitle: 'No results',
  noResultsBody: 'Nothing matches “{query}”.',
  emptyFilterTitle: 'No conversations',
  emptyFilterBody: 'No conversations match these filters.',
  clearFilters: 'Show all messages',
  unreadCount: '{count} unread',
  unreadDot: 'Unread',
  muted: 'Muted',
  typingPreview: '{name} is typing…',
  typingPreviewMany: 'Several people are typing…',
  photoPreview: 'Photo',
  youPrefix: 'You: {text}',
  pin: 'Pin',
  unpin: 'Unpin',
  mute: 'Hide alerts',
  unmute: 'Show alerts',
  delete: 'Delete',
  markRead: 'Mark as read',
  markUnread: 'Mark as unread',
  rowMenuLabel: 'Conversation actions',
  deleted: 'Conversation deleted',
  undo: 'Undo',
  rowHint: 'Opens the conversation',

  // Thread
  detailsHint: 'Double-tap for conversation details',
  titleLabel: '{name}, conversation details',
  memberCount: '{count} people',
  info: 'Details',
  more: 'More options',
  today: 'Today',
  yesterday: 'Yesterday',
  dividerTime: '{day} {time}',
  unreadDivider: '{count} unread messages',
  unreadDividerOne: '1 unread message',
  typingOne: '{name} is typing',
  typingTwo: '{first} and {second} are typing',
  typingMany: '{count} people are typing',
  typingShort: '{count} typing',
  readAt: 'Read {time}',
  reactionLabel: '{label} by {who}',
  reactionsLabel: 'Reactions: {list}',
  you: 'You',
  messageMenuLabel: 'Message actions',
  react: 'React',
  reply: 'Reply',
  copy: 'Copy',
  deleteMessage: 'Delete',
  showTime: 'Show time',
  hideTime: 'Hide time',
  replyingTo: 'Replying to {name}',
  cancelReply: 'Cancel reply',
  composerPlaceholder: 'Message',
  attach: 'Add attachment',
  attachHint: 'Opens photos and other things to add',
  attachmentsLabel: 'Attachments',
  removeAttachment: 'Remove photo {index}',
  attachmentSheet: 'Add to message',
  photos: 'Photos',
  photoTile: 'Photo {index}',
  photoSelected: 'Selected',
  addPhotos: 'Add {count}',
  addPhotosNone: 'Add',
  done: 'Done',

  // Reactions (labels for the emoji; the emoji are content)
  reactionLove: 'Love',
  reactionLike: 'Like',
  reactionDislike: 'Dislike',
  reactionLaugh: 'Ha ha',
  reactionEmphasize: 'Emphasize',
  reactionQuestion: 'Question',

  // Details
  detailsTitle: 'Details',
  hideAlerts: 'Hide alerts',
  hideAlertsDescription: 'No notifications for this conversation',
  pinConversation: 'Pin conversation',
  readReceipts: 'Send read receipts',
  readReceiptsDescription: 'People can see when you have read their messages',
  people: 'People',
  deleteConversation: 'Delete conversation',
  online: 'Online',

  // New message sheet
  newMessage: 'New Message',
  cancel: 'Cancel',
  to: 'To',
  toPlaceholder: 'Name',
  suggestions: 'Suggestions',
  sendToNobody: 'Add someone to send',
  discardTitle: 'Discard this message?',
  discard: 'Discard message',
  keepEditing: 'Keep editing',

  // Honesty
  dictationNote:
    'Dictation needs a speech runtime React Native does not have; use the keyboard’s dictation key.',
} as const;

/** Reaction choices, in tapback order: the emoji (content) and its spoken name. */
export const REACTIONS = [
  {emoji: '❤️', label: STRINGS.reactionLove},
  {emoji: '👍', label: STRINGS.reactionLike},
  {emoji: '👎', label: STRINGS.reactionDislike},
  {emoji: '😂', label: STRINGS.reactionLaugh},
  {emoji: '‼️', label: STRINGS.reactionEmphasize},
  {emoji: '❓', label: STRINGS.reactionQuestion},
] as const;

export function reactionLabel(emoji: string): string {
  return REACTIONS.find(item => item.emoji === emoji)?.label ?? emoji;
}
