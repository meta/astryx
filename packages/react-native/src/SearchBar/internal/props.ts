// Copyright (c) Meta Platforms, Inc. and affiliates.

// SearchBar's props, which the library's own components draw with.
import type {Animated, TextInputProps} from 'react-native';
import type {AstryxSharedBaseProps} from '../../contract/base';

/** SearchBar core contract: shared by iOS and Android. */
export interface SearchBarCoreProps extends AstryxSharedBaseProps {
  /** The placeholder, and the field's name for screen readers unless `accessibilityLabel` is given ("Search files"). */
  placeholder: string;
  /** The spoken name when it differs from the placeholder (a short placeholder at large text sizes: "Search" shown, "Search files" said). */
  accessibilityLabel?: string;
  /** A starter: the bar is a button that starts the search (the app shows its search UI). Also the collapsed circle's press. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** A field: the text (with `onChange`). Without it the bar is a starter. */
  value?: string;
  onChange?: (value: string) => void;
  /** The return key's search. */
  onSubmit?: (value: string) => void;
  /** A field: it took focus (the keyboard is up). */
  onFocus?: () => void;
  /** A field: it lost focus. */
  onBlur?: () => void;
  /**
   * A field: while it has focus, a Cancel control ends the search: the field blurs and this is called (the app clears
   * its `value`). iOS: the word Cancel as a text button beside the capsule (UISearchBar's); Android: Material's back
   * arrow in place of the magnifier, named Cancel (the system Back does the same once the keyboard is down). The trailing
   * × is not Cancel: on Android every field shows it while it has a query, with or without this and focused or not, and
   * it only clears the query. Without it there is no Cancel control.
   */
  onCancel?: () => void;
  /** A field: the keyboard's capitalization. Default `sentences`, as the system search bars (and SearchField). */
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  /** A field: the content type for the system's suggestions (TextInput `textContentType`, iOS). Default `none`: no AutoFill bar over a search. */
  textContentType?: TextInputProps['textContentType'];
  /** A field: the autofill hint (TextInput `autoComplete`). Default `off`. */
  autoComplete?: TextInputProps['autoComplete'];
  /** A field: Cancel's words (iOS's text button; Android's back arrow's spoken name). Default the translated "Cancel". */
  cancelLabel?: string;
  /** A field: focuses it when it mounts (the keyboard comes up), never on a later render; not while a screen reader runs (its focus stays where the screen put it). Default false. */
  hasAutoFocus?: boolean;
  /** Drawn as the collapsed 44 pt circle. Default false. */
  isCollapsed?: boolean;
  /** 0 the capsule → 1 the circle, continuously (a scroll's interpolation, on the native driver). Wins over `isCollapsed`. */
  collapseProgress?: Animated.Value | Animated.AnimatedInterpolation<number>;
  /** Which end the collapsed circle sits at. Default `end`. */
  collapseEdge?: 'start' | 'end';
}
