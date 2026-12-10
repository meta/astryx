// Copyright (c) Meta Platforms, Inc. and affiliates.

// PasteButton's props (deprecated: the designed component leaves the package's public set in 0.2.0; the native paste
// control stays in the platform layer). A paste action whose content reaches the app only through `onPaste`: on iOS 16+
// the system's paste control (UIPasteControl), elsewhere the library Button, which reads the clipboard on the tap.
import type {AstryxSharedBaseProps} from '../../contract/base';

/**
 * What a PasteButton pastes.
 * @deprecated PasteButton leaves the package: keep a copy in your app. Removed in 0.2.0.
 */
export type PasteType = 'text' | 'url' | 'image';

/**
 * One paste: `text` (plain text), `url` (an absolute URL, as a string) or `image` (`uri` a PNG file the platform wrote
 * under the app's temporary folder, valid until the app's next launch: copy what you keep; `width` and `height` in pixels; iOS 16+ only).
 * @deprecated PasteButton leaves the package: keep a copy in your app. Removed in 0.2.0.
 */
export type PasteValue =
  | {readonly type: 'text'; readonly text: string}
  | {readonly type: 'url'; readonly url: string}
  | {
      readonly type: 'image';
      readonly uri: string;
      readonly width: number;
      readonly height: number;
    };

/** PasteButton props: shared by iOS and Android. */
export interface PasteButtonCoreProps extends AstryxSharedBaseProps {
  /** Called with what the person pasted: the only way pasted content reaches the app (there is no read call). */
  onPaste: (value: PasteValue) => void;
  /** What it pastes, most specific first when several apply (a URL, then an image, then text). Default `['text']`. iOS's system control is enabled only while the pasteboard holds one of them; the fallback button reads text only (a URL when the text is one; an image never). */
  acceptedTypes?: ReadonlyArray<PasteType>;
  /** Button's variant: the fill and words (on iOS, the system control's base colours where UIKit allows). Default `secondary`. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Button's size: the control's height. Default `md` (or the owner's slot size). */
  size?: 'sm' | 'md' | 'lg';
  /** Button's width: `content` (default) sizes to the control, `fill` takes the line. */
  width?: 'content' | 'fill';
  /** Disables it. */
  isDisabled?: boolean;
  /** What it shows: `iconAndLabel` (default) the paste glyph and the word "Paste", `label` the word only. iOS 16+: the system control's display mode (a platform binary older than the paste control's revision 2 keeps icon and label); elsewhere the Button with or without the glyph. */
  display?: 'iconAndLabel' | 'label';
  /** Its corners: `theme` (default) the theme's button corners (the element radius; UIKit's capsule under a theme whose native buttons keep the system's), `capsule` fully rounded ends whatever the theme. */
  shape?: 'theme' | 'capsule';
  /** The spoken name of the fallback button, in place of "Paste" (keep the word in it). iOS's system control keeps its own "Paste": a secure control's words tell the person what the tap grants. */
  accessibilityLabel?: string;
  /** What pasting does, spoken after the name ("Pastes the link into the address"). */
  accessibilityHint?: string;
}
