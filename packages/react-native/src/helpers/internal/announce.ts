// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/helpers/internal/announce.ts
 * @input A message (and its politeness) a caller wants spoken now
 * @output `useAnnounce()`: core's imperative hook (core `hooks/useAnnounce`), returning `announce(message, politeness?)`
 * @position Root API (src/helpers: core's shape under core's name). `announce` speaks through src/internal/a11y:
 *   `polite` queues behind current speech (React Native's announcement), `assertive` interrupts it (iOS: the
 *   announcement without the queue; Android: the nearest LayerProvider's assertive live region, as core's assertive
 *   region, else the queued announcement). Core routes an announcement into an open dialog's region; on native a
 *   polite message is spoken from wherever it is called, and an Android assertive message goes to the region of the
 *   window on top. The library's own declarative hook is `useAnnounceOnChange`. Native limits against core:
 *   `hasReplace` is accepted and does nothing (speech already queued cannot be withdrawn); an empty message does not
 *   cancel queued speech; polite messages have no same-frame de-duplication; a whitespace-only message is not spoken;
 *   Android reports no signal when TalkBack has finished speaking.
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
