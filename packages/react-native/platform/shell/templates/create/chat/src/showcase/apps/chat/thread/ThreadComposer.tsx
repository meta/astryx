// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The thread's composer: the library ChatComposerCapsule (its input grows to its row limit; Return sends) with
 * - Messages' one-row capsule (no elevation) with the attachment "+" outside it as the leading
 *   accessory (a glass library IconButton with a regular-weight `plus`: primary and large on iOS as Messages' thread draws it, grey on Android), opening the attachment sheet;
 * - its drawer (ChatComposerDrawer) holding the quoted reply (library Blockquote, at most two lines, cancellable; the
 *   whole drawer line, since the drawer wraps its items in a row) and the picked photos;
 * - the send morph: an unavailable dictation microphone (ChatDictationButton, shown disabled: React Native has no
 *   speech runtime) while there is nothing to send, cross-fading and scaling into the library ChatSendButton once
 *   there is text or a photo (Animated, the theme's fast duration; a jump under Reduce Motion).
 * ChatLayout's KeyboardAccessoryView docks it: the move rides the keyboard's own duration and curve on iOS, and an
 * interactive dismissal of the transcript carries it down with the keyboard. On iOS, while the keyboard is up, the
 * composer floats 16 pt above its top edge as Messages' capsule does: the dock's 8 pt plus ThreadScreen's ChatLayout
 * `keyboardGap`, part of the dock's own keyboard padding, so nothing here re-lays out at the keyboard's show or hide.
 */
import React from 'react';
import {Animated, Platform, View} from 'react-native';
import {
  Blockquote,
  ChatComposerCapsule,
  ChatComposerDrawer,
  ChatDictationButton,
  ChatSendButton,
  Icon,
  IconButton,
  Text,
  VStack,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useMotion} from '@astryxdesign/react-native';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';

/** The attachment +: on iOS Messages' thread draws it in the primary colour at a large glyph (a ~15 pt cross, regular stroke); Android keeps a grey one. */
const PLUS_ICON =
  Platform.OS === 'ios' ? (
    <Icon icon="plus" color="primary" size="lg" weight="regular" />
  ) : (
    <Icon icon="plus" color="secondary" weight="regular" />
  );

/** The send button's resting scale while hidden (and the mic's while the send button shows). */
const MORPH_SCALE = 0.6;

export function SendMorph({
  hasContent,
  onSend,
}: {
  hasContent: boolean;
  onSend: () => void;
}): React.JSX.Element {
  const s = useChatStyles();
  const motion = useMotion();
  const [progress] = React.useState(
    () => new Animated.Value(hasContent ? 1 : 0),
  );
  React.useEffect(() => {
    if (motion.reduced) {
      progress.setValue(hasContent ? 1 : 0);
    } else {
      Animated.timing(progress, {
        toValue: hasContent ? 1 : 0,
        duration: motion.fast,
        easing: motion.easing,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  }, [hasContent, progress, motion.reduced, motion.fast, motion.easing]);
  const micStyle = {
    opacity: progress.interpolate({inputRange: [0, 1], outputRange: [1, 0]}),
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, MORPH_SCALE],
        }),
      },
    ],
  };
  const sendStyle = {
    opacity: progress,
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [MORPH_SCALE, 1],
        }),
      },
    ],
  };
  return (
    <View style={s.morph} testID="messages-send-morph">
      <Animated.View
        style={[s.morphLayer, micStyle]}
        pointerEvents={hasContent ? 'none' : 'auto'}
        accessibilityElementsHidden={hasContent}
        importantForAccessibility={hasContent ? 'no-hide-descendants' : 'auto'}>
        {/* In a library stack, so the mic centres on the send button's spot: on its own it sits at the start (alignSelf). */}
        <VStack hAlign="center">
          <ChatDictationButton
            isHiddenWhenUnsupported={false}
            size="sm"
            id="messages-dictation"
          />
        </VStack>
      </Animated.View>
      <Animated.View
        style={[s.morphLayer, sendStyle]}
        pointerEvents={hasContent ? 'auto' : 'none'}
        accessibilityElementsHidden={!hasContent}
        importantForAccessibility={hasContent ? 'auto' : 'no-hide-descendants'}>
        <ChatSendButton
          size="sm"
          onSend={onSend}
          isDisabled={!hasContent}
          id="messages-send"
        />
      </Animated.View>
    </View>
  );
}

export interface ThreadComposerProps {
  readonly value: string;
  onChange(value: string): void;
  readonly replyTo: {readonly name: string; readonly text: string} | null;
  onCancelReply(): void;
  readonly attachments: readonly number[];
  onRemoveAttachment(seed: number): void;
  onAttach(): void;
  onSend(): void;
}

export function ThreadComposer({
  value,
  onChange,
  replyTo,
  onCancelReply,
  attachments,
  onRemoveAttachment,
  onAttach,
  onSend,
}: ThreadComposerProps): React.JSX.Element {
  const s = useChatStyles();
  const hasContent = value.trim() !== '' || attachments.length > 0;
  const hasDrawer = replyTo !== null || attachments.length > 0;
  return (
    <ChatComposerCapsule
      id="messages-composer"
      value={value}
      onChange={onChange}
      onSubmit={onSend}
      placeholder={STRINGS.composerPlaceholder}
      density="compact"
      elevation="none"
      drawer={
        hasDrawer ? (
          <ChatComposerDrawer label={STRINGS.attachmentsLabel}>
            {replyTo ? (
              <View style={s.quote} testID="messages-reply-quote">
                <View style={s.quoteText}>
                  {/* The quoted words in Blockquote's look, at most two lines (Messages' compact quote). */}
                  <Blockquote
                    cite={formatMessage(STRINGS.replyingTo, {
                      name: replyTo.name,
                    })}>
                    <Text type="body" color="inherit" maxLines={2}>
                      {replyTo.text}
                    </Text>
                  </Blockquote>
                </View>
                <IconButton
                  icon="close"
                  label={STRINGS.cancelReply}
                  size="sm"
                  variant="ghost"
                  onClick={onCancelReply}
                  id="messages-cancel-reply"
                />
              </View>
            ) : null}
            {attachments.length > 0 ? (
              <View style={s.drawerRow}>
                {attachments.map((seed, index) => (
                  <View key={seed} style={s.drawerThumbFrame}>
                    <View style={s.drawerThumb}>
                      <PlaceholderArt
                        seed={`messages-${seed}`}
                        ratio={1}
                        alt={formatMessage(STRINGS.photoTile, {
                          index: String(index + 1),
                        })}
                      />
                    </View>
                    <View style={s.drawerRemove}>
                      <IconButton
                        icon="close"
                        label={formatMessage(STRINGS.removeAttachment, {
                          index: String(index + 1),
                        })}
                        size="sm"
                        variant="secondary"
                        onClick={() => onRemoveAttachment(seed)}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </ChatComposerDrawer>
        ) : undefined
      }
      leadingAccessory={
        <IconButton
          icon={PLUS_ICON}
          label={STRINGS.attach}
          hint={STRINGS.attachHint}
          surface="glass"
          variant="secondary"
          onClick={onAttach}
          id="messages-attach"
        />
      }
      sendButton={<SendMorph hasContent={hasContent} onSend={onSend} />}
    />
  );
}
