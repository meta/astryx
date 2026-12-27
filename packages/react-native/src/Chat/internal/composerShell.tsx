// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shell ChatComposer and ChatComposerCapsule share: the draft (controlled or its own), ChatComposerContext and the
 * InputGroup grouping, the status, the ref, the body's tap-to-focus and touch target, and the leading accessory. Each
 * part passes its shape: `stacked` (ChatComposer: core's body, the input above the footer row) or `capsule`
 * (ChatComposerCapsule: one row in a field that grows; the drawer and header row stack inside it above the row).
 * Same slots, same context, same semantics: the part decides only the arrangement.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {InputHandle, RNBaseProps} from '../../contract/base';
import {FieldStatus} from '../../FieldStatus/FieldStatus';
import {
  FieldStatusAnnouncerContext,
  statusPriority,
} from '../../FieldStatus/internal/announce';
import {
  InputGroupContext,
  type InputGroupValue,
} from '../../InputGroup/internal/context';
import {useAnnounceOnChange, useTargetAudit} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {useControlledWarning} from '../../internal/controlled';
import {SlotSizeContext} from '../../internal/size';
import {useHitSlop} from '../../platform/hitTarget';
import {withInspectRef} from '../../platform/inspect/registry';
import {GlassCircleFitContext} from '../../IconButton/internal/glass';
import type {ChatComposerCoreProps} from '../ChatComposer.contract';
import {
  CHAT_COMPOSER_ACTION_SLOT,
  CHAT_COMPOSER_CAPSULE_SEND_SIZE,
  useChatComposerStyles,
} from '../ChatComposer.styles';
import {ChatComposerInput} from '../ChatComposerInput';
import {CHAT_COMPOSER_INPUT_CONTRACT} from '../ChatComposerInput.contract';
import {ChatSendButton} from '../ChatSendButton';
import {
  ChatComposerContext,
  isRenderable,
  type ChatComposerContextValue,
  type ChatComposerInputControl,
} from './context';

/**
 * The props both parts take (every core slot and option, plus the library's leadingAccessory), base props apart; each
 * part forwards what it destructured, so an absent prop arrives as `undefined`.
 */
export type ChatComposerShellProps = {
  [K in keyof Omit<ChatComposerCoreProps, 'id' | 'isHidden'>]:
    ChatComposerCoreProps[K] | undefined;
} & Pick<ChatComposerCoreProps, 'onSubmit'>;

/** `stacked`: ChatComposer (core's body). `capsule`: ChatComposerCapsule (Messages' one-row field). */
export type ChatComposerShape = 'stacked' | 'capsule';

const GROUP_LABEL = String(
  CHAT_COMPOSER_INPUT_CONTRACT.core.label?.default ?? '',
);

/**
 * Renders a composer of the given shape. `part` names the public component in development warnings and audits; `base`
 * is the part's base props, already given to `useInspectable` (the inspector's ref lands on the body).
 */
export function useChatComposerShell(
  shape: ChatComposerShape,
  part: string,
  {
    onSubmit,
    onStop,
    isStopShown = false,
    value,
    onChange,
    placeholder,
    isDisabled = false,
    density = 'balanced',
    elevation = 'low',
    drawer,
    headerActions,
    headerContext,
    input,
    footerActions,
    sendActions,
    sendButton,
    status,
    statusPosition = 'bottom',
    leadingAccessory,
  }: ChatComposerShellProps,
  base: RNBaseProps,
  ref: React.Ref<InputHandle> | undefined,
): React.JSX.Element {
  const s = useChatComposerStyles();
  useControlledWarning(part, {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const [ownValue, setOwnValue] = React.useState('');
  const draft = value ?? ownValue;
  const canSend = !isDisabled && !isStopShown && draft.trim() !== '';
  const inputControlRef = React.useRef<ChatComposerInputControl | null>(null);
  React.useImperativeHandle(
    ref,
    (): InputHandle => ({
      focus: () => inputControlRef.current?.focus(),
      blur: () => inputControlRef.current?.blur?.(),
      isFocused: () => inputControlRef.current?.isFocused?.() ?? false,
    }),
    [],
  );
  const [isFocused, setFocused] = React.useState(false);

  // The latest draft, for submit. A fast Return reaches JavaScript before React renders the last keystroke (its
  // onChangeText ran, its render has not), so the rendered `draft` is one keystroke behind: "m1" + Return sent "m", and a
  // one-character draft could not send at all. `change` records each keystroke here at once; every commit resets it to
  // the rendered draft, so a value the app sets, or a change a controlling app did not take, wins once rendered. A
  // controlled change also schedules a render of the shell (batched with the app's own update), so a change the app
  // drops is undone before the next event.
  const latest = React.useRef(draft);
  const [, rerender] = React.useReducer((n: number) => n + 1, 0);
  React.useLayoutEffect(() => {
    latest.current = draft;
  });
  const change = React.useCallback(
    (next: string) => {
      latest.current = next;
      if (value === undefined) {
        setOwnValue(next);
      } else {
        rerender();
      }
      onChange?.(next);
    },
    [value, onChange],
  );
  const submit = React.useCallback(() => {
    const text = latest.current;
    if (isDisabled || isStopShown || text.trim() === '') {
      return;
    }
    onSubmit(text);
    if (value === undefined) {
      latest.current = '';
      setOwnValue('');
    }
  }, [isDisabled, isStopShown, onSubmit, value]);

  const context = React.useMemo<ChatComposerContextValue>(
    () => ({
      value: draft,
      onChange: change,
      onSubmit: submit,
      onStop,
      canSend,
      isDisabled,
      isStopShown,
      placeholder,
      density,
      shape,
      inputControlRef,
    }),
    [
      draft,
      change,
      submit,
      onStop,
      canSend,
      isDisabled,
      isStopShown,
      placeholder,
      density,
      shape,
    ],
  );
  const group = React.useMemo<InputGroupValue>(
    () => ({
      label: GROUP_LABEL,
      size: density === 'compact' ? 'sm' : 'md',
      isDisabled,
      isRequired: false,
      setFocused,
    }),
    [density, isDisabled],
  );

  const message =
    status?.message !== undefined && status.message !== ''
      ? status.message
      : undefined;
  useAnnounceOnChange(message, {
    priority: statusPriority(status?.type ?? 'warning'),
  });
  const statusView =
    status !== undefined && message !== undefined ? (
      <FieldStatusAnnouncerContext.Provider value={true}>
        <FieldStatus type={status.type} message={message} variant="detached" />
      </FieldStatusAnnouncerContext.Provider>
    ) : null;

  const bodyRef = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(bodyRef);
  useTargetAudit(bodyRef, {component: part, part: 'body', hitSlop});
  const hasHeader = isRenderable(headerActions) || isRenderable(headerContext);
  const baseProps = baseTargetProps(base);
  // isHidden also removes the status beside the body (the body carries id/testID).
  const rootProps = baseTargetProps(
    base.isHidden !== undefined ? {isHidden: base.isHidden} : {},
  );
  const isCapsule = shape === 'capsule';
  const flat = elevation === 'none';
  const metrics = (flat ? s.capsuleFlat : s.capsule)[density];
  // The capsule's one-row height (the leading slot's height): taller than that once laid out, the body is expanded.
  const rowHeight = Number(
    StyleSheet.flatten(s.capsule[density].leading)?.height ?? 0,
  );
  const [bodyHeight, setBodyHeight] = React.useState(0);
  const onBodyLayout = React.useCallback((event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    setBodyHeight(current => (current === height ? current : height));
  }, []);
  const isExpanded = isCapsule && bodyHeight > rowHeight + 0.5;
  const sendControl = isRenderable(sendButton) ? (
    sendButton
  ) : (
    <ChatSendButton
      size={
        isCapsule
          ? CHAT_COMPOSER_CAPSULE_SEND_SIZE
          : density === 'compact'
            ? 'sm'
            : 'md'
      }
    />
  );
  // The capsule looks the same focused and at rest (Messages changes nothing): web ChatComposer's ring is for keyboard
  // focus only and React Native cannot tell keyboard from touch focus, so a flat capsule keeps its resting hairline and a
  // raised one its low shadow (the med raise drew a brighter edge in dark mode). The stacked body keeps its focus looks.
  const elevationStyle = isCapsule
    ? flat
      ? s.capsuleFlatEdge
      : s.low
    : flat
      ? [s.flat, s.flatPad[density], isFocused && s.flatFocused]
      : isFocused
        ? s.med
        : s.low;
  const headerRow = hasHeader ? (
    <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
      <View style={s.row}>
        <View style={s.start}>{headerActions}</View>
        {isRenderable(headerContext) ? (
          <View style={s.context}>{headerContext}</View>
        ) : null}
      </View>
    </SlotSizeContext.Provider>
  ) : null;
  const inputElement = isRenderable(input) ? input : <ChatComposerInput />;

  const body = isCapsule ? (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, bodyRef)}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onPress={() => inputControlRef.current?.focus()}
      onLayout={onBodyLayout}
      style={[
        s.capsuleBody,
        isExpanded ? metrics.expanded : s.capsuleOneRow,
        elevationStyle,
        isDisabled && s.disabled,
        baseProps.style,
      ]}>
      {isRenderable(drawer) || hasHeader ? (
        <View style={s.capsuleTop}>
          {isRenderable(drawer) ? (
            <View style={s.innerRadius[density]}>{drawer}</View>
          ) : null}
          {headerRow}
        </View>
      ) : null}
      <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
        <View style={[s.capsuleRow, metrics.row]}>
          {isRenderable(footerActions) ? (
            <View style={[s.capsuleSlot, metrics.slot]}>{footerActions}</View>
          ) : null}
          <View style={s.capsuleInput}>{inputElement}</View>
          <View style={[s.capsuleSlot, metrics.slot]}>
            {sendActions}
            {sendControl}
          </View>
        </View>
      </SlotSizeContext.Provider>
    </Pressable>
  ) : (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, bodyRef)}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onPress={() => inputControlRef.current?.focus()}
      style={[
        s.body,
        s.pad[density],
        elevationStyle,
        isDisabled && s.disabled,
        baseProps.style,
      ]}>
      {isRenderable(drawer) ? (
        <View style={s.innerRadius[density]}>{drawer}</View>
      ) : null}
      {headerRow}
      <View style={s.input}>{inputElement}</View>
      <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
        <View style={s.row}>
          <View style={s.start}>{footerActions}</View>
          <View style={s.actions}>
            {sendActions}
            {sendControl}
          </View>
        </View>
      </SlotSizeContext.Provider>
    </Pressable>
  );

  return (
    <View {...rootProps} style={[s.root, rootProps.style]}>
      {statusPosition === 'top' ? statusView : null}
      <ChatComposerContext.Provider value={context}>
        <InputGroupContext.Provider value={group}>
          {isRenderable(leadingAccessory) ? (
            <View
              style={
                isCapsule
                  ? [s.capsuleFrame, s.capsuleLeadingGap]
                  : s.capsuleFrame
              }>
              {isCapsule ? (
                // A glass IconButton (Messages' +) draws at the row's height, centred on it; its hitSlop keeps the touch target.
                <GlassCircleFitContext.Provider value={rowHeight}>
                  <View style={[s.capsuleLeading, metrics.leading]}>
                    {leadingAccessory}
                  </View>
                </GlassCircleFitContext.Provider>
              ) : (
                <View style={s.stackedLeading[density]}>
                  {leadingAccessory}
                </View>
              )}
              {isCapsule ? body : <View style={s.stackedBody}>{body}</View>}
            </View>
          ) : (
            body
          )}
        </InputGroupContext.Provider>
      </ChatComposerContext.Provider>
      {statusPosition === 'bottom' ? statusView : null}
    </View>
  );
}
