// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuTrigger.tsx
 * @input The trigger's label (and an optional spoken label), look (variant, size, icon, chevron, icon-only, target-sized), state (disabled, loading, expanded),
 *   tooltip, press handler and base props
 * @output The button a menu hangs off: role button with the expanded state, B03 Button's look, a trailing chevron
 * @position DropdownMenu (labelled, chevron) and MoreMenu (icon-only, label as tooltip). Not exported.
 * RN/system control: React Native `Pressable`. B03's Button/IconButton were considered and not used: their contracts
 *   have no trailing chevron and no expanded state, and a component exposes no ref (DECISIONS A6) to measure the
 *   anchor or return focus to. The look reads Button's own tables (useButtonStyles / useIconButtonStyles), so a
 *   trigger and a Button of the same variant and size match. Disabled is drawn by colour; loading blocks presses.
 */
import React from 'react';
import {Text as RNText, useWindowDimensions, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {AccessibilityActionEvent, HostInstance} from 'react-native';
import {
  BUTTON_ICON_SLOT,
  BUTTON_SPINNER_SIZE,
  useButtonStyles,
} from '../../Button/Button.styles';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import {useIconButtonStyles} from '../../IconButton/IconButton.styles';
import {useGlassSurface} from '../../IconButton/internal/glass';
import type {IconName} from '../../icons/registry';
import {
  composeLabel,
  useAnnounceOnChange,
  useTargetAudit,
} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useTooltipTrigger} from '../../internal/tooltip';
import {useStrings} from '../../i18n/strings';
import {isIOS, MIN_TOUCH_TARGET} from '../../platform/constants';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {Spinner} from '../../Spinner/Spinner';
import {atDefaultTextSize, textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useDropdownMenuStyles} from '../DropdownMenu.styles';
import {withInspectRef} from '../../platform/inspect/registry';
import {
  LargeContentGlyph,
  LargeContentIcon,
  largeContentProps,
} from '../../internal/largeContent';
import {activateTapProps} from '../../internal/accessibility/activateTap';

export interface MenuTriggerProps {
  component: string;
  label: string;
  variant: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size: 'sm' | 'md' | 'lg';
  icon?: IconName | undefined;
  isIconOnly?: boolean;
  /** MoreMenu `surface="glass"` (library addition): the icon-only trigger as IconButton's glass circle. */
  isGlass?: boolean;
  hasChevron: boolean;
  isDisabled: boolean;
  isLoading?: boolean | undefined;
  tooltip?: string | undefined;
  /** The trigger's spoken name when its drawn words are only a value (PlaybackRateMenu: "1.25×" → "Playback speed, 1.25×"). */
  spokenLabel?: string | undefined;
  /** The spoken result of activating (DropdownMenu `button.accessibilityHint`), in place of the tooltip's or the menu word. */
  spokenHint?: string | undefined;
  /** The trigger's spoken value (FloatingHeader: a menu button's badge words, "2 kinds"). */
  spokenValue?: string | undefined;
  /** Drawn in place of `icon` (FloatingHeader: the glyph with its badge and selected tint); `icon` stays the identity. */
  glyph?: React.ReactNode;
  /** A fixed square side at every text size (FloatingHeader's 44 pt circles: the trigger must not outgrow its slot). */
  fixedSide?: number | undefined;
  /** iOS: the Large Content Viewer's words for a trigger that keeps its size at every text size (a bar's circle). */
  largeContentTitle?: string | undefined;
  /** Draws the frame at least the platform's touch target (44 pt iOS, 48 dp Android), for a trigger in a media control row. */
  isTargetSized?: boolean | undefined;
  isExpanded: boolean;
  /** `title-inline` / `title-large`: TitleMenu's navigation-title look (DropdownMenu.styles `titleTrigger`) instead of Button's. */
  look?: 'button' | 'title-inline' | 'title-large';
  onActivate: () => void;
  base: RNBaseProps;
  triggerRef: React.RefObject<HostInstance | null>;
}

export function MenuTrigger({
  component,
  label,
  variant,
  size,
  icon,
  isIconOnly = false,
  isGlass = false,
  hasChevron,
  isDisabled,
  isLoading = false,
  tooltip,
  spokenLabel,
  spokenHint,
  spokenValue,
  glyph,
  fixedSide,
  largeContentTitle,
  isTargetSized = false,
  isExpanded,
  look = 'button',
  onActivate,
  base,
  triggerRef,
}: MenuTriggerProps): React.JSX.Element {
  const s = useButtonStyles();
  const square = useIconButtonStyles();
  const m = useDropdownMenuStyles();
  const a = useAstryx();
  const {fontScale} = useWindowDimensions();
  // iOS: a navigation bar's inline title menu keeps its size at every text size (UINavigationBar's title; the large
  // content viewer shows it). The large title and Android's grow.
  const fixedTitle = look === 'title-inline' && isIOS();
  const strings = useStrings();
  const hitSlop = useHitSlop(triggerRef);
  useTargetAudit(triggerRef, {
    component,
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const tooltipTrigger = useTooltipTrigger(tooltip, triggerRef, {
    hasAction: !(isDisabled || isLoading),
  });
  useAnnounceOnChange(isLoading ? strings.loading : undefined);
  const glass = useGlassSurface(isIconOnly && isGlass, variant, size, base.id);
  const feedback = usePressFeedback(
    glass !== undefined ? glass.radius : a.tokens.radius.element,
  );
  const [isFocused, setFocused] = React.useState(false);
  const isBlocked = isDisabled || isLoading;
  // React Native's iOS view says "expanded" and nothing while closed, so the closed state is said as the value there;
  // Android's view says both states itself.
  const valueWords = [
    spokenValue,
    !isExpanded && isIOS() ? strings.collapsed : undefined,
  ].filter(words => words !== undefined && words !== '');
  const accessibilityValue =
    valueWords.length > 0 ? {text: valueWords.join(', ')} : undefined;
  const ink = isDisabled
    ? s.disabledWords.color
    : glass !== undefined
      ? glass.ink
      : s.words[variant].color;
  const baseProps = baseTargetProps(base);
  const ring = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Spinner size={BUTTON_SPINNER_SIZE[size]} shade="inherit" />
    </View>
  );
  // A fixed-size trigger's glyph is also its Large Content Viewer image (iOS): the drawn Icon, or, under a caller's own
  // glyph (a bare one over a face drawn elsewhere), an undrawn Icon of `icon` (src/internal/largeContent.tsx).
  const hasLargeContent = largeContentTitle !== undefined;
  const leading = isLoading ? (
    ring
  ) : glyph !== undefined ? (
    hasLargeContent && icon !== undefined ? (
      <>
        {glyph}
        <LargeContentIcon icon={icon} />
      </>
    ) : (
      glyph
    )
  ) : icon !== undefined ? (
    hasLargeContent ? (
      <LargeContentGlyph>
        <Icon icon={icon} />
      </LargeContentGlyph>
    ) : (
      <Icon icon={icon} />
    )
  ) : null;
  const isTitle = look !== 'button';
  const titleWords =
    look === 'title-large' ? m.titleWords.large : m.titleWords.inline;
  const rootStyle = isTitle
    ? m.titleTrigger
    : [
        s.root,
        glass !== undefined
          ? glass.sizeStyle
          : isIconOnly
            ? square.size[size]
            : s.size[size],
        glass !== undefined
          ? glass.fill
          : isDisabled
            ? s.disabledFill[variant]
            : s.fill[variant],
        isTargetSized && {
          minWidth: MIN_TOUCH_TARGET,
          minHeight: MIN_TOUCH_TARGET,
        },
        fixedSide !== undefined && {
          width: fixedSide,
          height: fixedSide,
          minWidth: fixedSide,
          minHeight: fixedSide,
          maxWidth: fixedSide,
          maxHeight: fixedSide,
          padding: 0,
        },
      ];
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, triggerRef)}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isBlocked) {
          onActivate();
        }
      }}
      onLongPress={tooltipTrigger.onLongPress}
      onPressOut={tooltipTrigger.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled && tooltip === undefined ? {disabled: true} : null)}
      {...(isBlocked ? null : {android_ripple: feedback.androidRipple})}
      // A title look is the screen's heading (VoiceOver's headings rotor, TalkBack's headings navigation): React Native
      // gives an element one role, so it is the header role, and the rest of a button stays — the expanded state, the
      // activate action (a screen reader's double tap opens the menu) and the catalog's menu word as the hint.
      accessibilityRole={isTitle ? 'header' : 'button'}
      accessibilityLabel={composeLabel(strings, [spokenLabel ?? label])}
      // The hint says what activating opens: the caller's words, the tooltip's when it says more than the label, else
      // the menu word (web: aria-haspopup="menu").
      accessibilityHint={
        spokenHint ??
        (tooltip !== undefined && tooltip !== label
          ? tooltipTrigger.accessibilityHint
          : strings.menu)
      }
      accessibilityState={{
        disabled: isBlocked,
        busy: isLoading,
        expanded: isExpanded,
      }}
      {...(accessibilityValue !== undefined ? {accessibilityValue} : null)}
      {...(largeContentTitle !== undefined
        ? largeContentProps(largeContentTitle)
        : fixedTitle
          ? largeContentProps(label)
          : null)}
      {...(isTitle
        ? {
            accessibilityActions: [{name: 'activate' as const}],
            onAccessibilityAction: (event: AccessibilityActionEvent) => {
              if (event.nativeEvent.actionName === 'activate' && !isBlocked) {
                onActivate();
              }
            },
            ...activateTapProps(() => {
              if (!isBlocked) {
                onActivate();
              }
            }),
          }
        : null)}
      style={[
        rootStyle,
        !isTitle && feedback.clip,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state =>
        isTitle ? (
          <SlotSizeContext.Provider value="sm">
            <RNText
              style={[
                titleWords,
                fixedTitle ? atDefaultTextSize(a, titleWords, fontScale) : null,
                isDisabled && {color: s.disabledWords.color},
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
              {...(fixedTitle
                ? null
                : textRamp({heading: look === 'title-large' ? 1 : 4}))}>
              {label}
            </RNText>
            {hasChevron ? (
              <SurroundingText color={m.titleChevron.color}>
                <View style={m.chevron}>
                  <Icon icon="chevronDown" size="sm" color="inherit" />
                </View>
              </SurroundingText>
            ) : null}
            {isBlocked ? null : feedback.overlay(state)}
          </SlotSizeContext.Provider>
        ) : (
          <SlotSizeContext.Provider
            value={glass !== undefined ? 'md' : BUTTON_ICON_SLOT[size]}>
            <SurroundingText color={ink} textStyle={s.label}>
              {glass?.wrap !== undefined
                ? glass.wrap(leading)
                : glass?.backdrop}
              {glass?.wrap !== undefined ? null : leading}
              {isIconOnly ? null : (
                <RNText
                  style={[s.label, {color: ink}]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  {...textRamp('label')}>
                  {label}
                </RNText>
              )}
              {hasChevron && !isIconOnly ? (
                <View style={m.chevron}>
                  <Icon icon="chevronDown" />
                </View>
              ) : null}
              {isBlocked || glass?.wrap !== undefined
                ? null
                : feedback.overlay(state)}
            </SurroundingText>
          </SlotSizeContext.Provider>
        )
      }
    </Pressable>
  );
}
