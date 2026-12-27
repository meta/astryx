// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatToolCalls — the tool or function calls an assistant made, inline or as a collapsible group (core ChatToolCalls).
 * @input calls (name, status, target, duration, additions/deletions, errorMessage, resultDetail, key), label,
 *   isExpanded + onExpandedChange (or defaultIsExpanded); id/isHidden on the block
 * @output one call: a row (status glyph or spinner · name · target · duration · +a −d) with its error message and a
 *   "Details" disclosure for resultDetail; several: a summary disclosure (label or "N tool calls") with the latest call
 *   visible while collapsed and every call when expanded
 * @position inside an assistant ChatMessage (usually a ghost ChatMessageBubble)
 * RN/system control: none fits (no system activity log); `View`/`Text`, B03 Spinner/Icon, and RN `Pressable`
 *   disclosures (role button, expanded state, floor via useHitSlop, audited).
 * Accessibility: each call is one text element ("read_file, Button.tsx, Complete, 120ms, 12 lines added"); glyphs are
 *   decorative; the disclosures carry the expanded state. Rows keep their identity (key or index) while streaming.
 * Composition: resultDetail content is drawn as given (a B08 CodeBlock) when its disclosure is open.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {formatCountMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {Icon} from '../Icon/Icon';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {Spinner} from '../Spinner/Spinner';
import {textRamp} from '../theme/typography';
import type {
  ChatToolCallItem,
  ChatToolCallsCoreProps,
} from './ChatToolCalls.contract';
import {
  CHAT_TOOL_ADDED_PREFIX,
  CHAT_TOOL_ICON_SLOT,
  CHAT_TOOL_REMOVED_PREFIX,
  CHAT_TOOL_STATUS_ICONS,
  useChatToolCallsStyles,
} from './ChatToolCalls.styles';
import {Disclosure} from './internal/Disclosure';
import {isRenderable} from './internal/context';
import {toolCallWord} from './internal/status';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ChatToolCallsProps = ChatToolCallsCoreProps & RNBaseProps;

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function CallRow({call}: {call: ChatToolCallItem}): React.JSX.Element {
  const s = useChatToolCallsStyles();
  const strings = useStrings();
  const status = call.status ?? 'complete';
  const [isDetailOpen, setDetailOpen] = React.useState(false);
  const added =
    call.additions !== undefined
      ? formatCountMessage(
          strings,
          strings.chatLinesAdded,
          call.additions,
          strings.chatLinesAddedOne,
        )
      : undefined;
  const removed =
    call.deletions !== undefined
      ? formatCountMessage(
          strings,
          strings.chatLinesRemoved,
          call.deletions,
          strings.chatLinesRemovedOne,
        )
      : undefined;
  const label = composeLabel(strings, [
    call.name,
    call.target,
    toolCallWord(strings, status),
    call.duration,
    added,
    removed,
    status === 'error' ? call.errorMessage : undefined,
  ]);
  return (
    <View style={s.call}>
      <View
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={label}
        style={s.row}>
        <View {...HIDDEN} style={s.glyph}>
          <SlotSizeContext.Provider value={CHAT_TOOL_ICON_SLOT}>
            {status === 'running' ? (
              <Spinner size="sm" />
            ) : (
              <SurroundingText color={s.status[status].color}>
                <Icon icon={CHAT_TOOL_STATUS_ICONS[status]} />
              </SurroundingText>
            )}
          </SlotSizeContext.Provider>
        </View>
        <Text style={s.name} {...textRamp('supporting')}>
          {call.name}
        </Text>
        {call.target !== undefined && call.target !== '' ? (
          <Text
            style={s.target}
            numberOfLines={1}
            ellipsizeMode="middle"
            {...textRamp('supporting')}>
            {call.target}
          </Text>
        ) : null}
        {call.duration !== undefined && call.duration !== '' ? (
          <Text style={s.words} {...textRamp('supporting')}>
            {call.duration}
          </Text>
        ) : null}
        {call.additions !== undefined ? (
          <Text style={s.added} {...textRamp('supporting')}>
            {CHAT_TOOL_ADDED_PREFIX}
            {formatNumber(strings, call.additions)}
          </Text>
        ) : null}
        {call.deletions !== undefined ? (
          <Text style={s.removed} {...textRamp('supporting')}>
            {CHAT_TOOL_REMOVED_PREFIX}
            {formatNumber(strings, call.deletions)}
          </Text>
        ) : null}
      </View>
      {status === 'error' &&
      call.errorMessage !== undefined &&
      call.errorMessage !== '' ? (
        <Text
          style={[s.errorMessage, s.labelColumn]}
          {...HIDDEN}
          {...textRamp('supporting')}>
          {call.errorMessage}
        </Text>
      ) : null}
      {isRenderable(call.resultDetail) ? (
        <>
          <View style={s.labelColumn}>
            <Disclosure
              label={composeLabel(strings, [
                strings.chatToolDetails,
                call.name,
              ])}
              isExpanded={isDetailOpen}
              onToggle={() => setDetailOpen(open => !open)}
              component="ChatToolCalls"
              part="detail">
              <Text style={s.words} {...textRamp('supporting')}>
                {strings.chatToolDetails}
              </Text>
            </Disclosure>
          </View>
          {isDetailOpen ? (
            <View style={s.detail}>{call.resultDetail}</View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export function ChatToolCalls({
  calls,
  label,
  isExpanded,
  defaultIsExpanded = false,
  onExpandedChange,
  ...base
}: ChatToolCallsProps): React.JSX.Element | null {
  useInspectable('ChatToolCalls', base);
  const s = useChatToolCallsStyles();
  const strings = useStrings();
  useControlledWarning('ChatToolCalls', {
    value: isExpanded,
    onChange: onExpandedChange,
    valueName: 'isExpanded',
    onChangeName: 'onExpandedChange',
  });
  const [ownExpanded, setOwnExpanded] = React.useState(defaultIsExpanded);
  const expanded = isExpanded ?? ownExpanded;
  const baseProps = baseTargetProps(base);
  if (calls.length === 0) {
    return null;
  }
  const keyOf = (call: ChatToolCallItem, index: number) =>
    call.key ?? String(index);
  if (calls.length === 1) {
    const call = calls[0]!;
    return (
      <View {...baseProps} style={[s.root, baseProps.style]}>
        <CallRow key={keyOf(call, 0)} call={call} />
      </View>
    );
  }
  const toggle = () => {
    const next = !expanded;
    if (isExpanded === undefined) {
      setOwnExpanded(next);
    }
    onExpandedChange?.(next);
  };
  const summary =
    label !== undefined && label !== ''
      ? label
      : formatCountMessage(
          strings,
          strings.chatToolCallCount,
          calls.length,
          strings.chatToolCallCountOne,
        );
  const latestIndex = calls.length - 1;
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <Disclosure
        label={summary}
        isExpanded={expanded}
        onToggle={toggle}
        component="ChatToolCalls"
        part="summary">
        <Text style={s.summary} {...textRamp('supporting')}>
          {summary}
        </Text>
      </Disclosure>
      <View style={s.rows}>
        {expanded
          ? calls.map((call, index) => (
              <CallRow key={keyOf(call, index)} call={call} />
            ))
          : [
              <CallRow
                key={keyOf(calls[latestIndex]!, latestIndex)}
                call={calls[latestIndex]!}
              />,
            ]}
      </View>
    </View>
  );
}

ChatToolCalls.astryxPart = 'ChatToolCalls';
