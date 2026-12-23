// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The new chat's empty state, in ChatLayout's `emptyState` slot (shown until the first message): the greeting as the
 * screen's one heading (time of day from the demo's fixed clock), centred with a line under it, and — just above the
 * composer, where a thumb is — the suggestion prompts as library assist Chips (outlined, with a leading glyph) in a
 * scrolling TokenGroup on the page gutter, as native assistant apps lay out a new chat. A chip fills the composer with
 * its prompt (it does not send), so the person can edit before sending; the chips go once the chat has a message.
 * Settings can turn the chips off. M4: the greeting sat on an 8 pt inset with flat suggestion chips (Neutral's muted
 * fill is its body's, so they read as plain words).
 *
 * The greeting is never drawn under the chips. At the accessibility text sizes the chips join the greeting's scroll
 * view, after its last line, and wrap one per row (iOS AX5: with the chips docked below, the greeting's end ran on
 * under the row and could not be read); at the other sizes the scroll view clips to its frame, so a greeting taller
 * than its space scrolls instead of spilling past the row.
 */
import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {
  Token,
  TokenGroup,
  Heading,
  Text,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {SUGGESTIONS} from '../data';
import type {Suggestion} from '../data';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';
import {useScreenContentStyle} from '../../../../nav';

/** A suggestion's leading glyph. */
const SUGGESTION_ICONS: Readonly<Record<string, IconName>> = {
  trip: 'location',
  debounce: 'clock',
  logo: 'create',
  tides: 'info',
};

export function NewChat({
  hasSuggestions,
  onSuggestion,
}: {
  hasSuggestions: boolean;
  onSuggestion: (suggestion: Suggestion) => void;
}): React.JSX.Element {
  const s = useAssistantStyles();
  // Accessibility text sizes: the chips flow after the greeting in its scroll view (never docked over its end).
  const isStacked = useStackAtLargeText();
  // The screen's drawn top chrome (Android's drawn header lies over the scroll view's top; on iOS the system bar is in
  // the automatic inset instead): the greeting's first line starts below it, as a screen list's would.
  const chromeTop =
    Number(StyleSheet.flatten(useScreenContentStyle())?.paddingTop ?? 0) || 0;
  const words = React.useMemo(
    () => [
      isStacked ? s.greetingWordsStacked : s.greetingWords,
      chromeTop > 0
        ? {
            paddingTop:
              (isStacked ? s.greetingWordsStacked.paddingTop : 0) + chromeTop,
          }
        : null,
    ],
    [isStacked, chromeTop, s],
  );
  const suggestions = hasSuggestions ? (
    <View
      style={isStacked ? s.suggestionsInline : s.suggestions}
      testID="assistant-suggestions-row">
      <TokenGroup
        label={STRINGS.suggestions}
        layout={isStacked ? 'wrap' : 'scroll'}
        id="assistant-suggestions">
        {SUGGESTIONS.map(suggestion => (
          <Token
            key={suggestion.id}
            id={`assistant-suggestion-${suggestion.id}`}
            variant="assist"
            icon={SUGGESTION_ICONS[suggestion.id]}
            label={suggestion.label}
            description={suggestion.prompt}
            onClick={() => onSuggestion(suggestion)}
          />
        ))}
      </TokenGroup>
    </View>
  ) : null;
  return (
    <View style={s.greeting} testID="assistant-new-chat">
      {/* Centred while it fits; at the largest text sizes it scrolls from its top instead of spilling up under the bar. */}
      <ScrollView
        style={s.greetingScroll}
        contentContainerStyle={words}
        // iOS insets it by the bar it runs under, so its first line starts below the title, not under it (AX5).
        contentInsetAdjustmentBehavior="automatic"
        testID="assistant-greeting-scroll">
        <Heading level={1} type="display-3" justify="center">
          {STRINGS.greeting}
        </Heading>
        <Text color="secondary" justify="center">
          {STRINGS.greetingBody}
        </Text>
        {isStacked ? suggestions : null}
      </ScrollView>
      {isStacked ? null : suggestions}
    </View>
  );
}
