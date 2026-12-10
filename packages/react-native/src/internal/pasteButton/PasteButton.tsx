// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PasteButton — a paste action whose content reaches the app only through `onPaste`.
 * @input onPaste, acceptedTypes, variant, size, width, isDisabled, display, shape, accessibilityLabel, accessibilityHint;
 *   id/isHidden
 * @output iOS 16+: the system's paste control (UIPasteControl through the platform's AstryxPasteControl view), drawn
 *   with the Button variant's fill, words and the theme's element radius (or a capsule, `shape="capsule"`) where UIKit
 *   allows, with its glyph and word or the word only (`display`); elsewhere the library Button with the word "Paste"
 *   (and the paste glyph unless `display="label"`), which reads the clipboard on the tap
 * @position anywhere a paste is offered: beside a field (an address, a code), in a toolbar or an empty state
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: iOS's UIPasteControl — the person's tap on the system's own control is the permission, so iOS
 *   pastes without its "Allow Paste" prompt; nothing reads the pasteboard before the tap. React Native core has no paste
 *   control. Android has no system paste control (and shows no paste prompt for a read on a tap), so it draws the
 *   library Button; so does iOS before 16 (no UIPasteControl; iOS shows its prompt on that read).
 * Preview projects (non-app runtimes): never the system control; the fallback's read follows the clipboard's policy —
 *   `clipboard-read` asks the person first (the platform's consent sheet), and a refused read pastes nothing.
 * Composition: Button (fallback); the native view through the controls package (`nativePasteControl`). The words and glyph are the system's ("Paste"): no `label`, no `icon`. `display` offers the
 *   system's labelled forms only: an icon-only paste control would be its own component (the contract's rule).
 * Older binaries: a platform binary before AstryxPasteControl revision 2 ignores `display` and keeps icon and label
 *   (NativePasteControl sizes the view by that binary's own report, so it stays valid); `shape` needs no new binary.
 */
import React from 'react';
import type {ViewStyle} from 'react-native';
import {StyleSheet, View} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Button} from '../../Button/Button';
import {ButtonCapsuleContext} from '../../Button/internal/capsule';
import {baseTargetProps} from '../base';
import {opaqueOver} from '../paint';
import {useSlotSize} from '../size';
import {useStrings} from '../../i18n/strings';
import {probe, usePlatformEnabled} from '../../platform/capabilities/context';
import {nativePasteControl} from '../../platform/hosts/controls';
import {useInspectable} from '../../platform/inspect/InspectProvider';
import {withInspectRef} from '../../platform/inspect/registry';
import {useParentStack} from '../../Stack/internal/StackFrame';
import {parentStretches} from '../../Stack/internal/selfAlign';
import {useAstryxContextValue} from '../../theme/internal/state';
import {useAstryx} from '../../theme/useAstryx';
import {AstryxClipboard} from '../../../platform/src/clipboard/clipboard';
import type {NativePasteValue} from '../../../platform/src/index';
import type {PasteButtonCoreProps, PasteType, PasteValue} from './props';
import {useButtonStyles as usePasteButtonStyles} from '../../Button/Button.styles';

/** @deprecated PasteButton leaves the package: keep a copy in your app (the native paste control stays in the platform layer). Removed in 0.2.0. */
export type PasteButtonProps = PasteButtonCoreProps & RNBaseProps;

const DEFAULT_TYPES: ReadonlyArray<PasteType> = ['text'];
/** An absolute URL with an authority (`https://…`, `myapp://…`) and no whitespace: the fallback's URL test. */
const URL_PATTERN = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

/** The fallback's paste: the clipboard's text as a URL (when accepted and it is one) or as text (when accepted). */
export function pasteValueFromText(
  text: string,
  accepted: ReadonlyArray<PasteType>,
): PasteValue | null {
  const trimmed = text.trim();
  if (accepted.includes('url') && URL_PATTERN.test(trimmed))
    return {type: 'url', url: trimmed};
  if (accepted.includes('text')) return {type: 'text', text};
  return null;
}

let warnedImageOnly = false;

/** @internal Lets the image-only fallback warning fire again (tests). */
export function resetPasteButtonWarningsForTesting(): void {
  warnedImageOnly = false;
}

/** @deprecated PasteButton leaves the package: keep a copy in your app (the native paste control stays in the platform layer). Removed in 0.2.0. */
export function PasteButton({
  onPaste,
  acceptedTypes,
  variant = 'secondary',
  size,
  width,
  isDisabled = false,
  display = 'iconAndLabel',
  shape = 'theme',
  accessibilityLabel,
  accessibilityHint,
  ...base
}: PasteButtonProps): React.JSX.Element {
  useInspectable('PasteButton', base, variant, size);
  const a = useAstryx();
  const s = usePasteButtonStyles();
  const strings = useStrings();
  // accessibilityLabel names the fallback only: the system control's spoken "Paste" is the secure control's own.
  const stack = useParentStack();
  const isPlatformEnabled = usePlatformEnabled();
  const buttonShape =
    useAstryxContextValue().inputs.theme.native?.buttonShape ?? 'theme';
  const resolvedSize = useSlotSize(size, 'md');
  const accepted =
    acceptedTypes !== undefined && acceptedTypes.length > 0
      ? acceptedTypes
      : DEFAULT_TYPES;
  const latest = React.useRef(onPaste);
  latest.current = onPaste;
  const Native = isPlatformEnabled ? nativePasteControl() : null;

  if (Native !== null) {
    const inRow = stack?.flow === 'row';
    const placement =
      width === 'fill'
        ? inRow
          ? s.placement.rowFill
          : s.placement.columnFill
        : inRow
          ? s.placement.rowContent
          : parentStretches(stack)
            ? s.placement.columnContent
            : s.placement.columnContentAligned;
    const control = baseTargetProps(base);
    const sizeStyle = StyleSheet.flatten(s.size[resolvedSize]) as ViewStyle;
    const fill = StyleSheet.flatten(s.fill[variant]) as ViewStyle;
    // A secure control must be visibly filled and opaque (iOS refuses a silent paste from one it judges unreadable or
    // partly transparent), so a clear fill (ghost) keeps UIKit's own, and a translucent token (Neutral's secondary fill,
    // 6% black) is sent composited over the page colour: UIKit drops a fill's alpha, which drew Neutral light's
    // secondary as black under dark words. The words are composited over that fill the same way.
    const backdrop = a.tokens.color.backgroundBody;
    const token =
      fill.backgroundColor !== undefined &&
      fill.backgroundColor !== 'transparent'
        ? fill.backgroundColor
        : undefined;
    const background =
      token !== undefined
        ? ((opaqueOver(token, backdrop) ?? token) as typeof token)
        : undefined;
    const foreground = (opaqueOver(
      s.words[variant].color,
      background ?? backdrop,
    ) ?? s.words[variant].color) as typeof s.words.secondary.color;
    // The base props and the inspector's ref sit on a wrapper (the native control takes neither).
    return (
      <View
        {...control}
        ref={withInspectRef(control, undefined)}
        style={[placement, control.style]}>
        <Native
          onPaste={(value: NativePasteValue) => latest.current(value)}
          acceptedTypes={accepted}
          isDisabled={isDisabled}
          foregroundTint={foreground}
          {...(background !== undefined ? {backgroundTint: background} : null)}
          // A capsule (shape="capsule", or a theme whose native buttons keep the system's corners) sends no radius: UIKit's capsule.
          {...(shape === 'theme' && buttonShape === 'theme'
            ? {cornerRadius: a.tokens.radius.element}
            : null)}
          displayMode={display}
          colorScheme={a.mode}
          {...(accessibilityHint !== undefined && accessibilityHint !== ''
            ? {accessibilityHint}
            : null)}
          {...(control.testID !== undefined
            ? {testID: `${control.testID}-native`}
            : null)}
          // The size token's height; NativePasteControl raises it to the control's own fitting height where that is
          // taller (sm, and larger text sizes): UIKit draws nothing and ignores taps on a smaller paste control.
          style={
            width === 'fill'
              ? {alignSelf: 'stretch', height: sizeStyle.minHeight}
              : {height: sizeStyle.minHeight}
          }
        />
      </View>
    );
  }

  // The fallback: the library Button reads the clipboard's text on the tap (Android and iOS before 16 pass no image).
  // It reads AstryxClipboard itself, not the provider-gated useClipboard(): a paste is the person's own action, so it
  // stays usable under isPlatformEnabled={false} (which turns off native views and copy affordances); it needs only the
  // AstryxClipboard module (absent: disabled), whose own policy still applies (a Preview project's read asks first).
  const isClipboardAvailable = probe(() => AstryxClipboard.isAvailable());
  const canPasteHere = accepted.includes('text') || accepted.includes('url');
  if (!canPasteHere && __DEV__ && !warnedImageOnly) {
    warnedImageOnly = true;
    console.warn(
      "Astryx PasteButton: acceptedTypes={['image']} needs iOS 16's system paste control; here (Android, older iOS, a Preview project) the button reads text only, so it is disabled.",
    );
  }
  const onPress = () => {
    void AstryxClipboard.getString().then(
      result => {
        if (!result.ok || result.value === null) return;
        const value = pasteValueFromText(result.value, accepted);
        if (value !== null) latest.current(value);
      },
      () => undefined,
    );
  };
  const button = (
    <Button
      label={strings.paste}
      variant={variant}
      size={resolvedSize}
      {...(display === 'iconAndLabel' ? {icon: 'paste' as const} : null)}
      {...(width !== undefined ? {width} : null)}
      // A capsule draws the Astryx button (its frame takes the capsule; the system button keeps its own corners).
      {...(shape === 'capsule' ? {presentation: 'default' as const} : null)}
      isDisabled={isDisabled || !canPasteHere || !isClipboardAvailable}
      onPress={onPress}
      {...(accessibilityLabel !== undefined ? {accessibilityLabel} : null)}
      {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
      {...base}
    />
  );
  return shape === 'capsule' ? (
    <ButtonCapsuleContext.Provider value>
      {button}
    </ButtonCapsuleContext.Provider>
  ) : (
    button
  );
}
