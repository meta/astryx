// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/helpers/internal/announce.ts
 * @input A message (and its politeness) a caller wants spoken now
 * @output `useAnnounce()`: core's imperative hook (core `hooks/useAnnounce`), returning `announce(message, politeness?)`
 * @position Root API (src/helpers: core's shape under core's name). React Native has no live
 *   regions, so `announce` asks the screen reader directly (AccessibilityInfo, through src/internal/a11y, the only file
 *   that calls it): `polite` queues behind current speech (iOS honours the queue; Android ignores it), `assertive`
 *   interrupts. Core routes an announcement into an open dialog's region; on native the screen reader speaks it from
 *   wherever it is called, so there is no routing. The library's own declarative hook is `useAnnounceOnChange`.
 *   Native limits against core: no routing into a modal; `hasReplace` is accepted and does nothing (speech already
 *   queued cannot be withdrawn); an empty message does not cancel queued speech; no same-frame de-duplication; a
 *   whitespace-only message is not spoken; Android ignores the queue flag.
 */
import React from 'react';
import {announce as speak} from '../../internal/a11y';

/** How an announcement queues: `polite` after current speech (default), `assertive` at once (core's words). */
export type AnnouncePoliteness = 'polite' | 'assertive';

/** Speaks `message` now. Blank messages say nothing. */
export type AnnounceFn = (
  message: string,
  politeness?: AnnouncePoliteness,
) => void;

/** Core's `useAnnounce` options. */
export interface UseAnnounceOptions {
  /**
   * Core: a new announcement replaces the one still waiting instead of queuing behind it. Accepted for core code; a
   * no-op on native: speech already handed to VoiceOver or TalkBack cannot be withdrawn.
   */
  readonly hasReplace?: boolean;
}

/**
 * Core's `useAnnounce`: a stable `announce(message, politeness?)` that asks the screen reader to speak `message` now.
 * Use it for outcomes of an action (a removed token, a search's result count); for words that should be spoken when
 * they change, use `useAnnounceOnChange`. `options` is core's (`hasReplace` does nothing on native).
 *
 *   const strings = useStrings();
 *   const announce = useAnnounce();
 *   onRemove={() => { remove(token); announce(formatMessage(strings.tokenRemoved, {label: token.label})); }}
 *
 * @since 0.1.0
 */
export function useAnnounce(options?: UseAnnounceOptions): AnnounceFn {
  void options;
  return React.useCallback<AnnounceFn>((message, politeness = 'polite') => {
    if (message.trim() === '') {
      return;
    }
    speak(message, politeness);
  }, []);
}
