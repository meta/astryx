// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteItem — one option in a command palette's results (core CommandPaletteItem).
 * @input value, children (non-interactive content), onSelect, isHighlighted, isSelected, isDisabled; id/isHidden
 * @output one press element (role button, selected/disabled state) drawn with B06 Item's row table, a check in picker
 *   mode; words children name it, other content is read as its descendants' words
 * @position in CommandPaletteList or CommandPaletteGroup; in a CommandPalette a tap reports `onSelect(value)`, then the
 *   palette's onValueChange, and closes it; the palette supplies highlight (hover moves it) and selection
 * RN/system control: React Native `Pressable`. B06 Item was considered: its words are a required `label` string while
 *   this content is any node, so the row draws Item's style table around the node. RN has no option role: a button
 *   with `selected` (B13's picker rows). Highlight is a fill, never selection; disabled is colour, never opacity.
 */
import React from 'react';
import {View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAstryx} from '../theme/useAstryx';
import type {CommandPaletteItemCoreProps} from './CommandPaletteItem.contract';
import {
  COMMAND_PALETTE_CHECK_SIZE,
  useCommandPaletteItemFrame,
  useCommandPaletteItemStyles,
} from './CommandPaletteItem.styles';
import {useCommandPalette} from './internal/context';
import {SlotContent, wordsOf} from './internal/slotContent';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type CommandPaletteItemProps = CommandPaletteItemCoreProps & RNBaseProps;

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function CommandPaletteItem({
  value,
  children,
  onSelect,
  isHighlighted,
  isSelected,
  isDisabled = false,
  id,
  isHidden,
}: CommandPaletteItemProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPaletteItem', inspectBase);
  const palette = useCommandPalette();
  const frame = useCommandPaletteItemFrame();
  const s = useCommandPaletteItemStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'CommandPaletteItem'});
  // The row's own corner (CommandPaletteItem.styles `root`: `radius.inner`), so the fill matches the selected and
  // highlighted fills it sits over.
  const feedback = usePressFeedback(a.tokens.radius.inner);
  const [isFocused, setFocused] = React.useState(false);
  const highlighted = isHighlighted ?? palette?.highlighted === value;
  const selected =
    isSelected ??
    (palette?.selectedValue !== undefined && palette.selectedValue === value);
  const base = baseTargetProps(inspectBase);
  const words = wordsOf(children);

  const onPress = () => {
    if (isDisabled) {
      return;
    }
    onSelect?.(value);
    palette?.select(value);
  };
  const wordsStyle = isDisabled
    ? {...frame.label, ...s.words, ...frame.disabledWords}
    : {...frame.label, ...s.words};
  return (
    <Pressable
      {...base}
      ref={withInspectRef(base, ref)}
      onPress={onPress}
      onHoverIn={() => {
        if (!isDisabled) {
          palette?.setHighlighted(value);
        }
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole="button"
      {...(words !== undefined ? {accessibilityLabel: words} : null)}
      accessibilityState={{selected, disabled: isDisabled}}
      style={[
        frame.root,
        frame.density.balanced,
        s.root,
        selected && frame.selected,
        highlighted && frame.highlighted,
        feedback.clip,
        isFocused && frame.focusRing,
        base.style,
      ]}>
      {state => (
        <>
          <View style={s.content}>
            <SlotContent style={wordsStyle} type="label">
              {children}
            </SlotContent>
          </View>
          {selected ? (
            <View style={s.check} {...DECORATIVE}>
              <Icon
                icon="check"
                size={COMMAND_PALETTE_CHECK_SIZE}
                color={isDisabled ? 'disabled' : 'accent'}
              />
            </View>
          ) : null}
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
CommandPaletteItem.astryxPart = 'CommandPaletteItem';
