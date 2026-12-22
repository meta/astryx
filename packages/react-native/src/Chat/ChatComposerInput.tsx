// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerInput — the multi-line message field of the chat composer (core ChatComposerInput).
 * @input value + onChange (else ChatComposer's draft, else its own), placeholder, maxRows, label, isDisabled, onSubmit,
 *   enterKeyHint; id/isHidden on the RN TextInput; ref → InputHandle (focus, blur, isFocused)
 * @output a multi-line RN TextInput one body line tall, growing to `maxRows` lines and then scrolling, in B07's field
 *   control box (bordered standalone; borderless inside ChatComposer, which draws the frame and focus look)
 * @position ChatComposer's input slot (its default input) or a standalone message field
 * RN/system control: RN `TextInput` (multiline). Built on B07: Field's ControlBox (tap-to-focus, floor, audit), the
 *   field styles, TextArea's row-height rule and TextInput's InputHandle hook; B07 TextArea itself is not mounted
 *   because it never joins a group (it always draws its own border inside the composer) and exposes no submit-on-Return.
 *   Return submits (`submitBehavior="submit"`, Send key by default); with enterKeyHint="enter" Return inserts a line break.
 * Accessibility: the TextInput is the one element, named by `label` ("Message input"); disabled state.
 * Composition: ChatComposerContext (draft, submit, disabled, focus registration) and InputGroupContext's focus report, through which ChatComposer learns the field's focus.
 */
import React from 'react';
import {TextInput as RNTextInput, View} from 'react-native';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {useFieldStyles} from '../Field/Field.styles';
import {ControlBox} from '../Field/internal/ControlBox';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {
  useInputGroup,
  useInputGroupFocusReport,
} from '../InputGroup/internal/context';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {textAreaRowsHeight} from '../TextArea/TextArea.styles';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {useAstryx} from '../theme/useAstryx';
import {
  CHAT_COMPOSER_INPUT_CONTRACT,
  type ChatComposerInputCoreProps,
} from './ChatComposerInput.contract';
import {chatComposerCapsuleLines} from './ChatComposer.styles';
import {useChatComposerInputStyles} from './ChatComposerInput.styles';
import {useChatComposerContextValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect, withInspectRef} from '../platform/inspect/registry';

export type ChatComposerInputProps = ChatComposerInputCoreProps & RNBaseProps;

const DEFAULT_PLACEHOLDER = String(
  CHAT_COMPOSER_INPUT_CONTRACT.core.placeholder?.default ?? '',
);
const DEFAULT_LABEL = String(
  CHAT_COMPOSER_INPUT_CONTRACT.core.label?.default ?? '',
);

export const ChatComposerInput = React.forwardRef<
  InputHandle,
  ChatComposerInputProps
>(function ChatComposerInputField(props, ref) {
  useInspectable('ChatComposerInput', props);
  const {
    value,
    onChange,
    placeholder,
    maxRows = 8,
    label,
    isDisabled,
    onSubmit,
    enterKeyHint = 'send',
    id,
    isHidden,
  } = props;
  const a = useAstryx();
  const s = useFieldStyles();
  const own = useChatComposerInputStyles();
  const form = useFormInteraction();
  const composer = useChatComposerContextValue();
  const group = useInputGroup();
  useControlledWarning('ChatComposerInput', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const inner = React.useRef<TextInputInstance>(null);
  useInputHandle(ref, inner);
  const [ownValue, setOwnValue] = React.useState('');
  const [isFocused, setFocused] = React.useState(false);
  useInputGroupFocusReport(group, isFocused);

  // The draft: the caller's value, else the composer's, else this field's own.
  const isOwnDraft = value === undefined && composer === null;
  const text = value ?? composer?.value ?? ownValue;
  const disabled = isDisabled ?? composer?.isDisabled ?? false;
  const name = label !== undefined && label !== '' ? label : DEFAULT_LABEL;
  const shownPlaceholder =
    placeholder ?? composer?.placeholder ?? DEFAULT_PLACEHOLDER;
  const named = useEditableTextName(name);

  const inputControlRef = composer?.inputControlRef;
  React.useEffect(() => {
    if (!inputControlRef) {
      return undefined;
    }
    inputControlRef.current = {
      focus: () => inner.current?.focus(),
      blur: () => inner.current?.blur(),
      isFocused: () => inner.current?.isFocused() ?? false,
    };
    return () => {
      inputControlRef.current = null;
    };
  }, [inputControlRef]);

  // One send per Return. On Android a hardware Enter (a keyboard, or `adb shell input keyevent 66`) reaches
  // onSubmitEditing twice: TextView calls the OnEditorActionListener on key down and again on key up, and React Native's
  // listener (ReactTextInputManager, RN 0.88) submits on both, each with the field's native text. A render can commit
  // between the two (a slower frame: the app's send cleared the draft), so neither "before any render" nor "the rendered
  // draft" tells the key up apart: the key up carried the text just sent while the field still showed it natively, and
  // sent it again (1 in 40 hardware Enters with 3-button navigation). So after a send, `sent` holds the sent text, and a
  // submit of that same text is ignored until the field changes by typing (onChangeText) or renders that text again (the
  // app kept or restored it: a stopped stream, a failed send), whatever renders come between. The ignored key up does
  // not reach the draft either (the cleared field stays clear). A different text still sends (an app-set value), touch
  // keyboards' Send key (one editor action) and iOS submit once and are unaffected, and Shift+Enter still inserts a line
  // break (TextView skips the listener when a modifier is held).
  //
  // Submit sends the latest text, not the rendered one. A fast Return reaches JavaScript before React renders the last
  // keystroke (its onChangeText ran, its render has not): "m1" + Return sent "m", and a one-character message never
  // sent. `latest` takes each keystroke at once and the submit event's own text when that is further ahead (a keystroke
  // whose change event has not arrived); every commit resets it to the rendered text, so a value the caller sets, or a
  // change a controlling caller did not take, wins once rendered (a controlled change schedules a render here too).
  const sent = React.useRef<string | null>(null);
  const latest = React.useRef(text);
  const [, rerender] = React.useReducer((n: number) => n + 1, 0);
  React.useLayoutEffect(() => {
    latest.current = text;
    if (sent.current !== null && text === sent.current) {
      sent.current = null;
    }
  });
  const takeChange = (next: string) => {
    latest.current = next;
    form.markInteracted();
    if (isOwnDraft) {
      setOwnValue(next);
    } else {
      rerender();
    }
    if (value === undefined) {
      composer?.onChange(next);
    }
    onChange?.(next);
  };
  const onChangeText = (next: string) => {
    if (disabled) {
      return;
    }
    sent.current = null;
    takeChange(next);
  };
  const submit = (event?: {nativeEvent?: {text?: unknown}}) => {
    if (disabled) {
      return;
    }
    const eventText = event?.nativeEvent?.text;
    const candidate =
      typeof eventText === 'string' ? eventText : latest.current;
    if (sent.current !== null && candidate === sent.current) {
      return;
    }
    if (candidate !== latest.current) {
      takeChange(candidate);
    }
    const draft = latest.current;
    if (onSubmit) {
      if (draft.trim() === '') {
        return;
      }
      sent.current = draft;
      onSubmit(draft);
      if (isOwnDraft) {
        latest.current = '';
        setOwnValue('');
      }
      return;
    }
    if (draft.trim() !== '') {
      sent.current = draft;
    }
    composer?.onSubmit();
  };

  // An empty draft is one row tall. A multi-line TextInput measures its height from its native text, which a value
  // cleared from JavaScript (a send) does not update on iOS: the empty field kept the sent message's height (QA-5).
  // In ChatComposerCapsule on iOS the lines are Messages' (20 pt, not the body's): the first line's box fills the field's
  // one row, and each added line grows the field 20 pt as Messages' does (chatComposerCapsuleLines).
  const capsuleLines =
    composer?.shape === 'capsule'
      ? chatComposerCapsuleLines(
          a,
          group?.size === 'sm'
            ? a.tokens.size.elementSm
            : a.tokens.size.elementMd,
        )
      : null;
  const oneRow = textAreaRowsHeight(a, 1);
  const rows = capsuleLines
    ? {
        lineHeight: capsuleLines.line,
        paddingVertical: capsuleLines.inset,
        minHeight: capsuleLines.first,
        maxHeight:
          capsuleLines.line * Math.max(1, maxRows) + 2 * capsuleLines.inset,
      }
    : {minHeight: oneRow, maxHeight: textAreaRowsHeight(a, maxRows)};
  const emptyHeight = {height: capsuleLines?.first ?? oneRow};
  const control = baseTargetProps(
    carryInspect(props, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  return (
    <ControlBox
      component="ChatComposerInput"
      size={group?.size ?? 'md'}
      isMultiline
      isGrouped={group !== null}
      isFocused={group === null && isFocused}
      isDisabled={disabled}
      isLoading={false}
      statusVariant="attached"
      onBoxTap={() => inner.current?.focus()}>
      <View style={own.column}>
        <RNTextInput
          {...control}
          ref={withInspectRef(control, inner)}
          accessible
          multiline
          style={[
            s.input,
            s.inputMultiline,
            rows,
            text === '' && emptyHeight,
            disabled && s.inputDisabled,
            control.style,
          ]}
          value={text}
          onChangeText={onChangeText}
          editable={!disabled}
          placeholder={shownPlaceholder}
          placeholderTextColor={s.placeholder.color}
          enterKeyHint={enterKeyHint}
          submitBehavior={enterKeyHint === 'enter' ? 'newline' : 'submit'}
          onSubmitEditing={submit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={name}
          {...named.inputProps}
          accessibilityState={{disabled}}
        />
        {named.element}
      </View>
    </ControlBox>
  );
});
