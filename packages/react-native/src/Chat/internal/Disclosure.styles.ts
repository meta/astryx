// Copyright (c) Meta Platforms, Inc. and affiliates.

// Styles of the Chat folder's disclosure press target (internal/Disclosure.tsx): a row with the content and a chevron
// in core's `textSecondary` (ChatToolCalls `chevron`), `space.s0_5` above and below (`groupHeader`), the shared focus ring, `radius.inner` press feedback. The chevron turns when expanded.
import {createStyles} from '../../styles/createStyles';

/** The disclosure glyph (core: a chevron that turns when open). */
export const DISCLOSURE_ICON = 'chevronDown' as const;

export const useDisclosureStyles = createStyles(a => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: a.tokens.space.s1_5,
    paddingVertical: a.tokens.space.s0_5,
    borderRadius: a.tokens.radius.inner,
    alignSelf: 'flex-start',
  },
  focusRing: {
    outlineWidth: a.tokens.focus.outlineWidth,
    outlineOffset: a.tokens.focus.outlineOffset,
    outlineColor: a.tokens.focus.outlineColor,
    outlineStyle: 'solid',
  },
  chevron: {color: a.tokens.color.textSecondary},
  chevronOpen: {transform: [{rotate: '180deg'}]},
  radius: {borderRadius: a.tokens.radius.inner},
}));
