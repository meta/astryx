// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The new chat's empty state, in ChatLayout's `emptyState` slot (shown until the first message): the greeting as the
 * screen's one heading (time of day from the demo's fixed clock), centred with a line under it, and — just above the
 * composer, where a thumb is — the suggestion prompts as library assist Chips (outlined, with a leading glyph) in a
 * scrolling TokenGroup on the page gutter, as native assistant apps lay out a new chat. A chip fills the composer with
 * its prompt (it does not send), so the person can edit before sending; the chips go once the chat has a message.
 * Settings can turn the chips off. M4: the greeting sat on an 8 pt inset with flat suggestion chips (Neutral's muted
 * fill is its body's, so they read as plain words).
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import {Token, TokenGroup, Heading, Text} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {SUGGESTIONS} from '../data';
import type {Suggestion} from '../data';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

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
  return (
    <View style={s.greeting} testID="assistant-new-chat">
      {/* Centred while it fits; at the largest text sizes it scrolls from its top instead of spilling up under the bar. */}
      <ScrollView
        style={s.greetingScroll}
        contentContainerStyle={s.greetingWords}
        // iOS insets it by the bar it runs under, so its first line starts below the title, not under it (AX5).
        contentInsetAdjustmentBehavior="automatic"
        testID="assistant-greeting-scroll">
        <Heading level={1} type="display-3" justify="center">
          {STRINGS.greeting}
        </Heading>
        <Text color="secondary" justify="center">
          {STRINGS.greetingBody}
        </Text>
      </ScrollView>
      {hasSuggestions ? (
        <View style={s.suggestions}>
          <TokenGroup
            label={STRINGS.suggestions}
            layout="scroll"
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
      ) : null}
    </View>
  );
}
