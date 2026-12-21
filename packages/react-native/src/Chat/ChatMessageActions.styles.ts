// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatMessageActions styles (gap wave 4, LIBRARY ADDITION). No table of its own: the row is core Toolbar and its actions
// are ghost IconButtons, so every colour and size comes from their tables. These are the row's choices among them: the
// toolbar's `sm` size (which the IconButtons take as their slot size) and a `space.s1` gap between the actions.
export const CHAT_MESSAGE_ACTIONS_ROW = {size: 'sm', gap: 1} as const;
