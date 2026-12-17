// Copyright (c) Meta Platforms, Inc. and affiliates.

// SearchField's props, which the library's own components draw with.
import type * as React from 'react';
import type {AstryxSharedBaseProps} from '../../contract/base';
import type {TextInputProps} from 'react-native';

/** SearchField core contract: shared by iOS and Android. */
export interface SearchFieldCoreProps extends AstryxSharedBaseProps {
  /** The field's name for screen readers (core TextInput `label`); never drawn: the placeholder and the magnifier say what it is. */
  label: string;
  /** The query (core TextInput, controlled). */
  value: string;
  /** Called with the new query as the person types, clears or cancels (core TextInput). */
  onChange?: (value: string) => void;
  /** Words shown while the field is empty (core TextInput). Default: the label. */
  placeholder?: string;
  /** Called when the person presses the keyboard's Search key (core TextInput `onEnter`). */
  onEnter?: () => void;
  /** Called when the field gains focus, however it came (the library's TextInput `onFocus`). */
  onFocus?: () => void;
  /** Called when the field loses focus (the library's TextInput `onBlur`). */
  onBlur?: () => void;
  /** Called after Cancel (iOS) or Back (Android) cleared the query and dismissed the keyboard. */
  onCancel?: () => void;
  /** Drawn at the trailing end while the field is not being edited (an Avatar); Cancel (iOS) or the clear button takes its place while editing. */
  trailing?: React.ReactNode;
  /** Disables the field (core TextInput). */
  isDisabled?: boolean;
  /** Focuses the field when it mounts (core TextInput). */
  hasAutoFocus?: boolean;
  /**
   * Keeps the way out shown while the field is not focused (UISearchBar `showsCancelButton`): Cancel stays beside the
   * field on iOS (in place of `trailing`), Back stays at the leading edge on Android. Cancel or Back then clears the
   * query and calls `onCancel` whether or not the field is focused, and stays enabled while unfocused (as SwiftUI's
   * `.searchable` keeps it; a plain UISearchBar dims it). Default: shown only while editing.
   */
  hasPersistentCancel?: boolean;
  /**
   * Whether the field offers its way out at all: iOS's Cancel beside the field, Android's Back in place of the
   * magnifier. Default true. False: neither, ever (`hasPersistentCancel` is then ignored), and the capsule keeps the
   * full width while editing, for a screen that offers its own way out (Photos' Search tab: a round close button beside
   * the field, the field's inline clear inside it).
   */
  hasCancel?: boolean;
  /**
   * How the keyboard capitalizes what is typed (React Native TextInput `autoCapitalize`; UISearchBar
   * `autocapitalizationType`). Default `sentences`, as the system search bars (Photos, Mail).
   */
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  /**
   * The field's content type for the system's suggestions (React Native TextInput `textContentType`, iOS). Default
   * `none`: a search, not a credential or a contact detail, so iOS offers no AutoFill bar above the keyboard.
   */
  textContentType?: TextInputProps['textContentType'];
  /**
   * The autofill hint (React Native TextInput `autoComplete`). Default `off`: no password or address suggestions.
   */
  autoComplete?: TextInputProps['autoComplete'];
  /**
   * The words on the way out: Cancel's label on iOS, Back's spoken name on Android (UISearchBar's cancel button title).
   * Default: the translated "Cancel" (iOS 26+: the glass ×, default the translated "Close").
   */
  cancelLabel?: string;
  /**
   * The field's fill. `muted`: `backgroundMuted`, the in-content look. `surface`: `backgroundSurface`. `auto`: on the
   * page (a navigation header's search), whichever of the two differs from `backgroundBody` — muted first, else surface —
   * since a theme's muted or surface colour can equal its page (Neutral's muted, Chocolate light's and Gothic's surface); a
   * hairline edge when that fill is still faint on the page (a small lightness step, as Neutral dark's surface on its
   * page). On a sheet, presented dialog or popover (the nearest elevated surface, whose dark level can match the muted
   * fill), `auto` paints a translucent, edge-less fill on that surface instead, iOS's tertiarySystemFill model: the theme's
   * `overlayPressed`, its alpha raised where needed so the field keeps a lightness step of at least three quarters of
   * iOS's own search field's from the surface; with the iOS Default theme on iOS 26+ (glass sheets), Apple's sheet search
   * field instead: a fill lighter than the sheet with a 1 pt rim. Unset: `auto` on such a surface, else `muted`. Under
   * Increase Contrast every fill has a 1 pt edge.
   */
  fill?: 'muted' | 'surface' | 'auto';
}
