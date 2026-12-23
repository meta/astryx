// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteFooter — the palette's footer: default keyboard guidance or the caller's content (core
 * CommandPaletteFooter).
 * @input children (custom content); id/isHidden
 * @output with children: a bordered footer row holding them (words drawn in supporting text). Without children: core's
 *   default hints (↑↓ to navigate, ↵ to select, Esc to close, drawn with B06 Kbd), each read as one element
 * @position the palette renders one by default (its `footer` slot); pass one only to replace the guidance
 * Touch form (the brief's rule for web-flavoured key hints): the default hints describe hardware keys, so they are not
 *   drawn on touch and show only when React Native reports a hardware keyboard. React Native 0.88 core reports none, so a footer without children draws nothing on a device; caller content always shows.
 * RN/system control: none fits (no footer view in RN core): View + B06 Kbd + RN Text.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {parseKeys} from '../Kbd/internal/keys';
import {Kbd} from '../Kbd/Kbd';
import {textRamp} from '../theme/typography';
import type {CommandPaletteFooterCoreProps} from './CommandPaletteFooter.contract';
import {useCommandPaletteFooterStyles} from './CommandPaletteFooter.styles';
import {useHasHardwareKeyboard} from './internal/hardwareKeyboard';
import {SlotContent, isRenderable} from './internal/slotContent';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type CommandPaletteFooterProps = CommandPaletteFooterCoreProps &
  RNBaseProps;

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function DefaultHints(): React.JSX.Element {
  const s = useCommandPaletteFooterStyles();
  const strings = useStrings();
  const hints = [
    {keys: 'up+down', words: strings.commandPaletteNavigate},
    {keys: 'enter', words: strings.commandPaletteSelect},
    {keys: 'esc', words: strings.commandPaletteClose},
  ];
  return (
    <View style={s.hints}>
      {hints.map(hint => (
        <View
          key={hint.keys}
          {...screenReaderElementProps()}
          accessibilityRole="text"
          accessibilityLabel={composeLabel(strings, [
            ...parseKeys(hint.keys, undefined, strings).map(key => key.spoken),
            hint.words,
          ])}
          style={s.hint}>
          <View {...DECORATIVE}>
            <Kbd keys={hint.keys} />
          </View>
          <RNText style={s.words} {...textRamp('supporting')} {...DECORATIVE}>
            {hint.words}
          </RNText>
        </View>
      ))}
    </View>
  );
}

export function CommandPaletteFooter({
  children,
  id,
  isHidden,
}: CommandPaletteFooterProps): React.JSX.Element | null {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPaletteFooter', inspectBase);
  const s = useCommandPaletteFooterStyles();
  const hasKeyboard = useHasHardwareKeyboard();
  const hasContent = isRenderable(children);
  if (!hasContent && !hasKeyboard) {
    return null;
  }
  const base = baseTargetProps(inspectBase);
  return (
    <View {...base} style={[s.root, base.style]}>
      {hasContent ? (
        <SlotContent style={s.words} type="supporting">
          {children}
        </SlotContent>
      ) : (
        <DefaultHints />
      )}
    </View>
  );
}
CommandPaletteFooter.astryxPart = 'CommandPaletteFooter';
