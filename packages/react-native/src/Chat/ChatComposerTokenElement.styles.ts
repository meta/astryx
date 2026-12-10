// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatComposerTokenElement styles (rn-library.md section 4; proposal B §2.2). The chip is B03 Badge, which owns every
// token-bound value; the token record's omitted variant draws Badge's neutral colour, as core's badge config does.
import {createStyles} from '../styles/createStyles';

/** core: a badge-config token without `variant` uses the neutral Badge. */
export const CHAT_TOKEN_DEFAULT_VARIANT = 'neutral' as const;

export const useChatComposerTokenElementStyles = createStyles(a => ({
  /** Spacing between chips when callers lay several out (examples). */
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: a.tokens.space.s1},
}));
