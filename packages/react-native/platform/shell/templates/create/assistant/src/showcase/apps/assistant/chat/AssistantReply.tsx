// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * One assistant reply, in the library ChatMessage (`sender="assistant"`) around a ghost, full-width
 * ChatMessageBubble (an assistant answer reads as a document, not a balloon):
 * - thinking: the Thinking row (Spinner + Skeleton lines);
 * - then the revealed parts (stream.ts): Markdown prose (`isStreaming` on the part being written, so later blocks
 *   fade in), a RichText line (links pressable), a CodeBlock with Copy (drawn by the library when a clipboard engine
 *   is present: it copies, shows a check and announces "Copied"; the app adds the `outcome` haptic), and an image card
 *   (library Card + PlaceholderArt + caption);
 * - Think longer: a library Collapsible "Thought for N s" row above the answer, its steps inside;
 * - finished or stopped: the library ChatMessageActions row under it (ChatMessage `metadata`): Copy (the clipboard
 *   capability; a check while copied; the app adds the `outcome` haptic), Good / Bad (thumbs toggles: the library plays
 *   the `toggle` moment), Regenerate, Share (React Native's system share sheet) and, after a regenerate, the
 *   "‹ 2 / 2 ›" version pager (stand-in) as its own child. "Stopped" says why a reply is short (R39).
 * - long press → the library ContextMenu with rows that describe as data (Copy, Regenerate, Share…, then a Feedback
 *   group with Good / Bad checkable rows), so iOS shows the system context menu with the reply lifted as its preview,
 *   the rest dimmed and the system haptic (R10); the drawn menu elsewhere. Every row is also in the action bar (R11).
 *   Rows that cannot run now are left out (R23); the menu is off while the reply is being written.
 */
import React from 'react';
import {View} from 'react-native';
import {
  Card,
  ChatMessage,
  ChatMessageActions,
  ChatMessageBubble,
  CodeBlock,
  Collapsible,
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuGroup,
  ContextMenuItem,
  Markdown,
  Text,
  useCopy,
  useHaptics,
  useHostServices,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {RichText} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {VersionPager} from '../_standins/VersionPager';
import {SCRIPTS} from '../data';
import type {AssistantMessage, Part} from '../data';
import {useAssistant} from '../store';
import {copyText, revealParts, STREAM_TIMING} from '../stream';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';
import {Thinking} from './Thinking';

function PartView({
  part,
  isWriting,
  onCopied,
  id,
}: {
  part: Part;
  isWriting: boolean;
  onCopied: () => void;
  id: string;
}): React.JSX.Element {
  const s = useAssistantStyles();
  switch (part.kind) {
    case 'markdown':
      return (
        <Markdown
          density="compact"
          headingLevelStart={2}
          isStreaming={isWriting}>
          {part.text}
        </Markdown>
      );
    case 'text':
      return <RichText entities={['link']}>{part.text}</RichText>;
    case 'code':
      return (
        <CodeBlock
          id={id}
          code={part.code}
          language={part.language}
          {...(part.title ? {title: part.title} : null)}
          hasLanguageLabel
          hasCopyButton
          isWrapped
          width="fill"
          onCopy={onCopied}
        />
      );
    case 'image':
      return (
        <Card padding={2} id={id}>
          <View style={s.imageCard}>
            <View style={s.imageArt}>
              <PlaceholderArt
                seed={part.seed}
                ratio={1}
                alt={formatMessage(STRINGS.imageCard, {caption: part.caption})}
              />
            </View>
            <Text type="supporting" color="secondary">
              {part.caption}
            </Text>
          </View>
        </Card>
      );
  }
}

export interface AssistantReplyProps {
  readonly conversationId: string;
  readonly message: AssistantMessage;
  /** Another reply is being written somewhere (regenerate waits). */
  readonly isBusy: boolean;
}

export const AssistantReply = React.memo(function AssistantReplyView({
  conversationId,
  message,
  isBusy,
}: AssistantReplyProps): React.JSX.Element {
  const hostServices = useHostServices();
  const s = useAssistantStyles();
  const {state, actions} = useAssistant();
  const haptics = useHaptics();
  const hapticsOn = state.settings.haptics;
  const onCopied = React.useCallback(() => {
    if (hapticsOn) {
      haptics.outcome('success');
    }
  }, [haptics, hapticsOn]);
  const copy = useCopy({onCopied});
  const version = message.versions[message.versionIndex]!;
  const script = SCRIPTS[version.script];
  const isWriting =
    version.status === 'thinking' || version.status === 'streaming';
  const parts =
    version.status === 'done' ? script : revealParts(script, version.revealed);
  const whole = copyText(script);
  const shown = copyText(parts);
  const idBase = `assistant-reply-${message.id}`;
  const canRegenerate = !isBusy;
  const share = () => {
    hostServices.share.share({
      message: version.status === 'done' ? whole : shown,
    });
  };
  const regenerate = () => actions.regenerate(conversationId, message.id);
  const feedback = (value: 'good' | 'bad') =>
    actions.feedback(conversationId, message.id, value);
  const isThought =
    version.thoughtMs >= STREAM_TIMING.thinkLongMs &&
    version.status !== 'thinking';

  const menu = (
    <>
      {copy.isAvailable ? (
        <ContextMenuItem
          label={STRINGS.copy}
          icon="copy"
          onClick={() => copy.copy(shown)}
        />
      ) : null}
      {canRegenerate ? (
        <ContextMenuItem
          label={STRINGS.regenerate}
          icon="repeat"
          onClick={regenerate}
        />
      ) : null}
      <ContextMenuItem label={STRINGS.share} icon="share" onClick={share} />
      <ContextMenuGroup title={STRINGS.feedback}>
        <ContextMenuCheckboxItem
          label={STRINGS.good}
          value={message.feedback === 'good'}
          hasCloseOnSelect
          onChange={() => feedback('good')}
        />
        <ContextMenuCheckboxItem
          label={STRINGS.bad}
          value={message.feedback === 'bad'}
          hasCloseOnSelect
          onChange={() => feedback('bad')}
        />
      </ContextMenuGroup>
    </>
  );

  const actionBar = isWriting ? undefined : (
    <ChatMessageActions
      id={`${idBase}-actions`}
      copyText={shown}
      onCopy={onCopied}
      feedback={message.feedback}
      onFeedbackChange={next => feedback(next ?? message.feedback ?? 'good')}
      {...(canRegenerate ? {onRegenerate: regenerate} : null)}
      onShare={share}>
      {message.versions.length > 1 ? (
        <VersionPager
          id={`${idBase}-versions`}
          index={message.versionIndex}
          count={message.versions.length}
          isDisabled={isBusy}
          onChange={index =>
            actions.setVersion(conversationId, message.id, index)
          }
        />
      ) : null}
      {version.status === 'stopped' ? (
        <View style={s.stoppedNote}>
          <Text type="supporting" color="secondary">
            {STRINGS.stopped}
          </Text>
        </View>
      ) : null}
    </ChatMessageActions>
  );

  return (
    <ChatMessage sender="assistant" metadata={actionBar}>
      <ContextMenu
        id={`${idBase}-menu`}
        label={STRINGS.messageActions}
        isDisabled={isWriting}
        menuContent={menu}>
        <View style={s.replyBubble}>
          <ChatMessageBubble variant="ghost" width="fill" id={idBase}>
            {version.status === 'thinking' ? (
              <View testID={`${idBase}-thinking`}>
                <Thinking id={`${idBase}-thinking-row`} />
              </View>
            ) : (
              <View style={s.replyParts}>
                {isThought ? (
                  <Collapsible
                    trigger={
                      <Text type="supporting" color="secondary">
                        {formatMessage(STRINGS.thoughtFor, {
                          seconds: String(Math.round(version.thoughtMs / 1000)),
                        })}
                      </Text>
                    }
                    id={`${idBase}-thought`}>
                    <Markdown density="compact">
                      {STRINGS.thoughtSteps
                        .split('\n')
                        .map(step => `- ${step}`)
                        .join('\n')}
                    </Markdown>
                  </Collapsible>
                ) : null}
                {parts.map((part, index) => (
                  <PartView
                    key={index}
                    id={`${idBase}-part-${index}`}
                    part={part}
                    isWriting={
                      version.status === 'streaming' &&
                      index === parts.length - 1
                    }
                    onCopied={onCopied}
                  />
                ))}
              </View>
            )}
          </ChatMessageBubble>
        </View>
      </ContextMenu>
    </ChatMessage>
  );
});
