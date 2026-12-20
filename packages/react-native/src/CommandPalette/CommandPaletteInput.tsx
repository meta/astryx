// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteInput — the palette's query field (core CommandPaletteInput).
 * @input placeholder, label, hasAutoFocus, endContent, value + onValueChange; id/isHidden on the RN TextInput;
 *   ref → InputHandle (DECISIONS A6)
 * @output B07's control box: decorative search glyph, the RN TextInput, a delayed spinner while the palette's search is
 *   pending, then endContent
 * @position the palette's `input` slot (its default), or standalone as a search field
 * RN/system control: React Native `TextInput` (IME, caret and keyboard are the platform's; no key event is intercepted).
 *   In a palette: a combobox (expanded/busy), Enter (`onSubmitEditing`) selects the highlighted result, an inline palette
 *   never autofocuses. Standalone: a search field. Named by `label` or "Search commands", never the placeholder.
 * Value: `value`, else the palette's query, else its own words; with no `value` an edit is written to the palette.
 */
import React from 'react';
import {TextInput as RNTextInput} from 'react-native';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {ControlBox} from '../Field/internal/ControlBox';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {
  COMMAND_PALETTE_INPUT_CONTRACT,
  type CommandPaletteInputCoreProps,
} from './CommandPaletteInput.contract';
import {
  COMMAND_PALETTE_INPUT_SIZE,
  COMMAND_PALETTE_SPINNER_DELAY_MS,
  useCommandPaletteInputStyles,
} from './CommandPaletteInput.styles';
import {useCommandPalette} from './internal/context';
import {SlotContent, isRenderable} from './internal/slotContent';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type CommandPaletteInputProps = CommandPaletteInputCoreProps &
  RNBaseProps;

const core = COMMAND_PALETTE_INPUT_CONTRACT.core;
const DEFAULT_PLACEHOLDER = String(core.placeholder?.default ?? '');
const DEFAULT_AUTO_FOCUS = core.hasAutoFocus?.default !== false;

/** True once `active` has held for `delayMs`; false again at once when it ends. */
function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    if (!active) {
      setShown(false);
      return undefined;
    }
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);
  return active && shown;
}

export const CommandPaletteInput: React.ForwardRefExoticComponent<
  CommandPaletteInputProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, CommandPaletteInputProps>(
  function CommandPaletteQuery(
    {
      placeholder = DEFAULT_PLACEHOLDER,
      label,
      hasAutoFocus = DEFAULT_AUTO_FOCUS,
      endContent,
      value,
      onValueChange,
      id,
      isHidden,
    },
    ref,
  ) {
    const inspectBase = {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    };
    useInspectable('CommandPaletteInput', inspectBase);
    const palette = useCommandPalette();
    const strings = useStrings();
    const s = useCommandPaletteInputStyles();
    const inner = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, inner);
    const [ownWords, setOwnWords] = React.useState('');
    const [isFocused, setFocused] = React.useState(false);
    const isPending = useDelayedFlag(
      palette?.isPending === true,
      COMMAND_PALETTE_SPINNER_DELAY_MS,
    );
    const base = baseTargetProps(inspectBase);
    const text = value ?? palette?.query ?? ownWords;
    const named = useEditableTextName(label ?? strings.searchCommands);

    const onChangeText = (next: string) => {
      onValueChange?.(next);
      if (value !== undefined) {
        return;
      }
      if (palette) {
        palette.setQuery(next);
      } else {
        setOwnWords(next);
      }
    };
    const end = isRenderable(endContent) ? (
      <SlotContent style={s.adornment} type="body">
        {endContent}
      </SlotContent>
    ) : null;

    return (
      <ControlBox
        component="CommandPaletteInput"
        size={COMMAND_PALETTE_INPUT_SIZE}
        // Core draws the query as a bare input in a padded row (no border, fill, radius or ring): the box's grouped look.
        isGrouped
        isFocused={isFocused}
        isDisabled={false}
        isLoading={isPending}
        statusVariant="attached"
        startIcon="search"
        end={end}
        onBoxTap={() => inner.current?.focus()}>
        <RNTextInput
          {...base}
          ref={withInspectRef(base, inner)}
          style={[s.input, base.style]}
          value={text}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={s.placeholder.color}
          autoFocus={hasAutoFocus && palette?.isInline !== true}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          {...(palette
            ? {
                submitBehavior: 'submit' as const,
                onSubmitEditing: palette.submit,
              }
            : null)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessible
          accessibilityRole={palette ? 'combobox' : 'search'}
          accessibilityLabel={label ?? strings.searchCommands}
          {...named.inputProps}
          {...(palette
            ? {
                accessibilityState: {
                  expanded: palette.hasResults,
                  busy: palette.isPending,
                },
              }
            : null)}
        />
        {named.element}
      </ControlBox>
    );
  },
);
(CommandPaletteInput as unknown as {astryxPart: string}).astryxPart =
  'CommandPaletteInput';
