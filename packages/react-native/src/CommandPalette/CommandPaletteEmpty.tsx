// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteEmpty — the message shown when there are no results (core CommandPaletteEmpty).
 * @input children (words or content); id/isHidden
 * @output a View that is a polite live region (`accessibilityLiveRegion="polite"`); words make it one text element
 * @position in the results area; CommandPalette renders it when a search finds nothing (emptySearchText) or no query has
 *   bootstrap results (emptyBootstrapText)
 * RN/system control: none fits (no empty-state view in RN core): View + RN Text.
 * Announcements: standalone, a change of its words after mount is announced once, politely (`useAnnounceOnChange`; never at
 *   mount). Inside a CommandPalette it stays quiet: the palette announces each search's outcome, so nothing is read
 *   twice. Android's live region may also speak changed words; what TalkBack reads is not measured.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import type {CommandPaletteEmptyCoreProps} from './CommandPaletteEmpty.contract';
import {useCommandPaletteEmptyStyles} from './CommandPaletteEmpty.styles';
import {useCommandPalette} from './internal/context';
import {SlotContent, wordsOf} from './internal/slotContent';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type CommandPaletteEmptyProps = CommandPaletteEmptyCoreProps &
  RNBaseProps;

export function CommandPaletteEmpty({
  children,
  id,
  isHidden,
}: CommandPaletteEmptyProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPaletteEmpty', inspectBase);
  const s = useCommandPaletteEmptyStyles();
  const palette = useCommandPalette();
  const words = wordsOf(children);
  useAnnounceOnChange(palette === null ? words : undefined);
  const base = baseTargetProps(inspectBase);
  return (
    <View
      {...base}
      accessibilityLiveRegion="polite"
      {...(words !== undefined
        ? {
            ...screenReaderElementProps(),
            accessibilityRole: 'text' as const,
            accessibilityLabel: words,
          }
        : null)}
      style={[s.root, base.style]}>
      <SlotContent style={s.words} type="supporting">
        {children}
      </SlotContent>
    </View>
  );
}
CommandPaletteEmpty.astryxPart = 'CommandPaletteEmpty';
