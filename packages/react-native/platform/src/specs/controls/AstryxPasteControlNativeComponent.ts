// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the system paste control (ios/controls/AstryxPasteControl.mm: UIPasteControl, iOS 16+). The library's
 * PasteButton renders it on iOS 16+ in the app's own runtime (src/controls/NativePasteControl.tsx maps the props).
 * Because the person tapped the system's own control, iOS shows no paste prompt; what was pasted reaches JavaScript only
 * through `onPaste`, never through a read call.
 *
 * - `acceptedTypes`: what the control pastes, a subset of `text`, `url`, `image` (an empty list: `text`). UIKit enables
 *   the control only while the pasteboard holds one of them (`UIPasteConfiguration.acceptableTypeIdentifiers`).
 * - `onPaste`: one event per paste, the most specific accepted kind first (`url`, then `image`, then `text`):
 *   `{type: 'text', text}`, `{type: 'url', text: <the URL>}`, or `{type: 'image', uri, width, height}` (`uri` a PNG file
 *   the view wrote under the app's temporary folder, valid until the next launch; the app copies what it keeps). Other fields are '' / 0.
 * - Appearance (UIPasteControl.Configuration, only what UIKit allows): `foregroundTint` / `backgroundTint` (the base
 *   colours; UIKit's own when not sent), `cornerRadius` (≥ 0: a fixed radius; < 0: UIKit's capsule), `displayMode`
 *   (`iconAndLabel`, or '' and any other value: the system's glyph and word; `label`: the word only — the words and
 *   glyph are always the system's), `appearance.colorScheme` (`light`, `dark`; '' the system's) as
 *   overrideUserInterfaceStyle. UIKit's configuration is read-only, so a change of any of these builds a new control
 *   (and measures it again: `onIntrinsicSize`).
 * - `enabled`: false hides the system control's tap (UIKit's disabled look); no paste is delivered.
 * - Accessibility: the UIPasteControl is the element and its spoken name is the system's ("Paste", so a VoiceOver user
 *   knows what the tap grants; no label override); `axHint` sets its hint. The host view is not an element.
 * - Preview boundary: the view is not served to Preview projects (the library renders its clipboard-reading fallback
 *   there, which asks for `clipboard-read` consent); inside a project's window it would deliver nothing (fail-closed).
 * - Image files: `astryx-paste/` under the temporary folder is emptied on the first image paste of each launch, so a
 *   file stays valid until the app's next launch; an app copies what it keeps.
 * - `onIntrinsicSize`: the control's fitting size, reported whenever it changes (also after a `displayMode` change: the
 *   word-only control is narrower), with the `displayMode` it was measured for (`iconAndLabel` or `label`; a revision 1
 *   binary sends none, and draws icon and label whatever was asked).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-12. Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type PasteEvent = Readonly<{
  type: string;
  text: string;
  uri: string;
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
}>;
export type IntrinsicSizeEvent = Readonly<{
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
  displayMode: string;
}>;

export interface NativeProps extends ViewProps {
  acceptedTypes?: ReadonlyArray<string>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  foregroundTint?: ColorValue;
  backgroundTint?: ColorValue;
  cornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, -1>;
  displayMode?: string;
  appearance?: Readonly<{
    colorScheme?: string;
  }>;
  axHint?: string;
  onPaste?: CodegenTypes.DirectEventHandler<PasteEvent>;
  onIntrinsicSize?: CodegenTypes.DirectEventHandler<IntrinsicSizeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxPasteControl',
) as HostComponent<NativeProps>;
