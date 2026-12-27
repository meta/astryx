// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Banner — a persistent message at the top of a page or section (core Banner).
 * @input status, title, description, icon, isDismissable, onDismiss, dismissLabel, endContent, container, elevation,
 *   children, collapsible; id/isHidden
 * @output a frame: the status surface (status icon, title, description, endContent, collapse toggle, dismiss button)
 *   and, with children, a content surface below it (behind the toggle unless collapsible={false})
 * @position page or section top: form errors, maintenance notices, confirmations (Toast for short-lived messages)
 * RN/system control: none fits — no platform banner view; Views and RN `Text`, the library's IconButton for dismiss
 *   and a `Pressable` for the collapse toggle (it carries the expanded state IconButton cannot).
 * Accessibility: the icon, title and description are one text element named "<status word>, title, description" (the
 *   status word from the strings catalog, since colour and icon do not reach a screen reader); the collapse toggle,
 *   end content and dismiss button are elements of their own after it.
 * Composition: the status words and icon colour reach Text/Icon/Spinner parts through SurroundingText. Banner never
 *   announces itself and is not a live region (core): callers announce outcomes with their own useAnnounceOnChange.
 */
import React from 'react';
import {Text as RNText, View, useWindowDimensions} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings, type Strings} from '../i18n/strings';
import type {IconName} from '../icons/registry';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useComponentOverrides} from '../theme/componentOverrides';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {BannerCoreProps} from './Banner.contract';
import {useBannerStyles, type BannerStatus} from './Banner.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type BannerProps = BannerCoreProps & RNBaseProps;

/** The catalog word each status leads its message with (strings.ts, A11Y-LIB block). */
const STATUS_WORD = {
  info: 'statusInfo',
  success: 'statusSuccess',
  warning: 'statusWarning',
  error: 'statusError',
} as const satisfies Record<BannerStatus, keyof Strings>;

const STATUS_ICON: Readonly<Record<BannerStatus, IconName>> = {
  info: 'info',
  warning: 'warning',
  error: 'error',
  success: 'success',
};
const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

/** Below this width (dp) a Banner's endContent sits on its own row under the words (a phone-width card). */
export const BANNER_COMPACT_DP = 480;

export function Banner({
  status,
  title,
  description,
  icon,
  isDismissable = false,
  onDismiss,
  dismissLabel,
  endContent,
  container = 'card',
  elevation = 'none',
  children,
  collapsible = true,
  ...base
}: BannerProps): React.JSX.Element | null {
  useInspectable('Banner', base);
  const s = useBannerStyles();
  const strings = useStrings();
  const [isDismissed, setDismissed] = React.useState(false);
  const [isOpen, setOpen] = React.useState(false);
  // Compact width (demo-board gap): endContent moves to its own row under the words, as AstryxKit's
  // banner on a phone, instead of squeezing the words beside it.
  const [width, setWidth] = React.useState<number | null>(null);
  const windowWidth = useWindowDimensions().width;
  const toggleRef = React.useRef<HostInstance>(null);
  const toggleHitSlop = useHitSlop(toggleRef);
  const hasContent =
    children !== undefined && children !== null && children !== false;
  const hasToggle = hasContent && collapsible;
  useTargetAudit(hasToggle ? toggleRef : NO_TARGET, {
    component: 'Banner',
    part: 'toggle',
    hitSlop: toggleHitSlop,
  });
  const feedback = usePressFeedback(useAstryx().tokens.radius.element);
  // Theme component overrides (DECISIONS I13): the status surface and words; a themed radius shapes the card container.
  const o = useComponentOverrides('Banner', {status, container});
  if (isDismissed) {
    return null;
  }

  const words =
    o.text?.color !== undefined
      ? {...s.status.words[status], color: o.text.color}
      : s.status.words[status];
  const statusWord = strings[STATUS_WORD[status]];
  const showsContent = hasContent && (!collapsible || isOpen);
  const isCard = container === 'card';
  const hasEnd = endContent !== undefined && endContent !== null;
  // Before the frame is measured, the window width is the estimate (a phone draws the compact form from the start).
  const estimate = width ?? windowWidth;
  const endBelow = hasEnd && estimate < BANNER_COMPACT_DP;
  const baseProps = baseTargetProps(base);
  const {borderRadius: themedRadius, ...themedSurface} = o.root ?? {};
  const cardRadius =
    isCard && themedRadius !== undefined ? {borderRadius: themedRadius} : null;

  return (
    <View
      {...baseProps}
      style={[
        s.frame,
        isCard && s.frameCard,
        cardRadius,
        s.elevation[elevation],
        baseProps.style,
      ]}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View
        style={[
          s.statusSurface,
          s.status.surface[status],
          isCard ? s.surfaceCard : s.surfaceSection,
          themedSurface,
          cardRadius,
          isCard && showsContent && s.surfaceCardWithContent,
        ]}>
        <SurroundingText color={words.color} textStyle={s.title}>
          <View style={s.header}>
            {/* The status icon, title and description are one element that leads with the status word (A §4.2): the
                colour and icon carry the status to sight only. Controls beside it stay elements of their own. */}
            <View
              style={s.lead}
              {...screenReaderElementProps()}
              accessibilityRole="text"
              accessibilityLabel={composeLabel(strings, [
                statusWord,
                title,
                description,
              ])}
              {...(base.id !== undefined
                ? {testID: `${base.id}-message`}
                : null)}>
              <View style={s.iconBox}>
                <SurroundingText color={s.status.icon[status].color}>
                  <Icon icon={icon ?? STATUS_ICON[status]} size="md" />
                </SurroundingText>
              </View>
              <View style={s.text}>
                <RNText style={[s.title, words]} {...textRamp('label')}>
                  {title}
                </RNText>
                {description ? (
                  <RNText
                    style={[s.description, words]}
                    {...textRamp('supporting')}>
                    {description}
                  </RNText>
                ) : null}
              </View>
            </View>
            {(hasEnd && !endBelow) || hasToggle || isDismissable ? (
              <SlotSizeContext.Provider value="sm">
                <View style={s.controls}>
                  {endBelow ? null : endContent}
                  {hasToggle ? (
                    <Pressable
                      ref={toggleRef}
                      hitSlop={toggleHitSlop}
                      onPress={() => setOpen(open => !open)}
                      android_ripple={feedback.androidRipple}
                      accessibilityRole="button"
                      accessibilityLabel={composeLabel(strings, [
                        strings.more,
                        title,
                      ])}
                      accessibilityState={{expanded: isOpen}}
                      style={s.toggle}>
                      {state => (
                        <>
                          <Icon
                            icon={isOpen ? 'chevronDown' : 'chevronRight'}
                            size="sm"
                          />
                          {feedback.overlay(state)}
                        </>
                      )}
                    </Pressable>
                  ) : null}
                  {isDismissable ? (
                    <IconButton
                      icon="close"
                      variant="ghost"
                      size="sm"
                      label={dismissLabel ?? `${strings.dismiss} ${title}`}
                      tooltip={dismissLabel ?? `${strings.dismiss} ${title}`}
                      onClick={() => {
                        setDismissed(true);
                        onDismiss?.();
                      }}
                    />
                  ) : null}
                </View>
              </SlotSizeContext.Provider>
            ) : null}
          </View>
          {endBelow ? (
            <SlotSizeContext.Provider value="sm">
              <View
                style={s.endBelow}
                {...(base.id !== undefined
                  ? {testID: `${base.id}-end-below`}
                  : null)}>
                {endContent}
              </View>
            </SlotSizeContext.Provider>
          ) : null}
        </SurroundingText>
      </View>
      {showsContent ? (
        <View
          style={[
            s.content,
            isCard ? s.contentCard : s.contentSection,
            cardRadius && {
              borderBottomStartRadius: themedRadius,
              borderBottomEndRadius: themedRadius,
            },
          ]}>
          <SurroundingText
            color={s.contentWords.color}
            textStyle={s.contentWords}>
            {typeof children === 'string' ? (
              <RNText style={s.contentWords} {...textRamp('body')}>
                {children}
              </RNText>
            ) : (
              children
            )}
          </SurroundingText>
        </View>
      ) : null}
    </View>
  );
}
